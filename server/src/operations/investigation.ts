import type { Types } from 'mongoose';
import { describeCoverage } from '../domain/coverage.js';
import { walkDependencies, walkDependents } from '../domain/graph.js';
import { rankSuspects } from '../domain/suspects.js';
import { lookbackWindow } from '../domain/window.js';
import { ChangeModel } from '../models/change.js';
import type { IncidentRecord } from '../models/incident.js';
import { ServiceModel } from '../models/service.js';
import { toChangeDto } from './changes.js';

/** Loads what the ranking needs, runs it, and swaps ids for names in the result. */
export async function investigate(incident: Pick<IncidentRecord, 'service' | 'startedAt'>) {
  const { startedAt } = incident;
  const services = await ServiceModel.find().lean();
  const byId = new Map(services.map((service) => [service._id.toString(), service]));
  const nodes = services.map((service) => ({
    id: service._id.toString(),
    dependsOn: service.dependsOn.map((id) => id.toString()),
  }));

  const failingId = incident.service.toString();
  const reached = walkDependencies(failingId, nodes);
  const dependents = walkDependents(failingId, nodes).slice(1);

  const reachedIds = reached.flatMap(({ id }) => byId.get(id)?._id ?? []);
  const window = lookbackWindow(startedAt);
  const [records, firstChangeAt] = await Promise.all([
    ChangeModel.find({
      service: { $in: reachedIds },
      occurredAt: { $gte: window.from, $lte: window.to },
    }).lean(),
    findFirstChanges(reachedIds),
  ]);
  const changes = records.map((record) => ({
    id: record._id.toString(),
    serviceId: record.service.toString(),
    type: record.type,
    occurredAt: record.occurredAt,
  }));

  const nameOf = (id: string) => byId.get(id)?.name ?? 'deleted service';
  const describe = (id: string) => ({ id, name: nameOf(id), owner: byId.get(id)?.owner ?? '' });
  const recordById = new Map(records.map((record) => [record._id.toString(), record]));

  const included = new Set([...reached, ...dependents].map(({ id }) => id));

  return {
    window,
    suspects: rankSuspects({ startedAt, reached, changes }).flatMap(({ changeId, ...suspect }) => {
      const record = recordById.get(changeId);
      if (!record) return [];
      return [
        {
          ...suspect,
          change: toChangeDto(record, nameOf(record.service.toString())),
          path: suspect.path.map(nameOf),
        },
      ];
    }),
    coverage: describeCoverage({ startedAt, reached, changes, firstChangeAt }).map(
      ({ serviceId, ...coverage }) => ({ service: describe(serviceId), ...coverage }),
    ),
    affected: dependents.map(({ id, distance }) => ({ service: describe(id), distance })),
    /** Every dependency between the services above, for drawing the map. */
    links: nodes
      .filter(({ id }) => included.has(id))
      .flatMap(({ id, dependsOn }) =>
        dependsOn
          .filter((target) => included.has(target))
          .map((target) => ({ from: id, to: target })),
      ),
  };
}

export type Investigation = Awaited<ReturnType<typeof investigate>>;

async function findFirstChanges(serviceIds: Types.ObjectId[]): Promise<Map<string, Date>> {
  const rows = await ChangeModel.aggregate<{ _id: Types.ObjectId; at: Date }>([
    { $match: { service: { $in: serviceIds } } },
    { $group: { _id: '$service', at: { $min: '$occurredAt' } } },
  ]);
  return new Map(rows.map((row) => [row._id.toString(), row.at]));
}
