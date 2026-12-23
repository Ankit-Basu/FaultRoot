import mongoose, { type Types } from 'mongoose';
import { config } from '../config.js';
import { ChangeModel } from '../models/change.js';
import { IncidentModel } from '../models/incident.js';
import { ServiceModel } from '../models/service.js';
import { recordChange } from '../operations/changes.js';
import { acknowledgeIncident, ingestAlert } from '../operations/incidents.js';
import { investigate } from '../operations/investigation.js';
import { projects } from './projects.js';
import { activeAlerts, pastIncidents, recentChanges, services } from './shop.js';

/**
 * Fills an empty database with demo data. If there is already data it stops, unless it is run
 * with --reset, which deletes everything first.
 */
type ServiceIds = Map<string, Types.ObjectId>;

const minutesFrom = (date: Date, minutes: number) => new Date(date.getTime() + minutes * 60_000);
const minutesAgo = (minutes: number) => minutesFrom(new Date(), -minutes);

try {
  await mongoose.connect(config.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  await prepareDatabase(process.argv.includes('--reset'));
  const ids = await seedServices();
  await ServiceModel.create(projects);
  for (const past of pastIncidents) await seedPastIncident(past, ids);
  await seedToday();
  console.log(
    `Added ${await ServiceModel.countDocuments()} services, ${await ChangeModel.countDocuments()} changes and ` +
      `${await IncidentModel.countDocuments()} incidents to "${mongoose.connection.name}".`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

async function prepareDatabase(reset: boolean) {
  const models = [ServiceModel, ChangeModel, IncidentModel];
  const counts = await Promise.all([
    ServiceModel.countDocuments(),
    ChangeModel.countDocuments(),
    IncidentModel.countDocuments(),
  ]);
  if (counts.some((count) => count > 0) && !reset) {
    throw new Error(
      `"${mongoose.connection.name}" already has data. ` +
        'To delete it and start again, run: npm run seed:reset',
    );
  }
  await Promise.all([
    ServiceModel.deleteMany({}),
    ChangeModel.deleteMany({}),
    IncidentModel.deleteMany({}),
  ]);
  await Promise.all(models.map((model) => model.init()));
}

async function seedServices(): Promise<ServiceIds> {
  const ids: ServiceIds = new Map();
  for (const { dependsOn, ...service } of services) {
    const dependencies = dependsOn.map((name) => idOf(ids, name));
    const { _id } = await ServiceModel.create({ ...service, dependsOn: dependencies });
    ids.set(service.name, _id);
  }
  return ids;
}

/** Past incidents are written directly, because the API only records things as they happen. */
async function seedPastIncident(past: (typeof pastIncidents)[number], ids: ServiceIds) {
  const startedAt = minutesAgo(past.daysAgo * 24 * 60);
  const acknowledgedAt = minutesFrom(startedAt, past.acknowledgedAfter);
  const resolvedAt = minutesFrom(startedAt, past.resolvedAfter);
  const service = idOf(ids, past.service);

  let causeId: string | undefined;
  for (const { minutesBefore, cause, ...change } of past.changes) {
    const occurredAt = minutesFrom(startedAt, -minutesBefore);
    const { id } = await recordChange({ ...change, occurredAt });
    if (cause) causeId = id;
  }

  // The rank comes from the real ranking, so the accuracy figure in the demo is a real result.
  const findings = await investigate({ service, startedAt });
  const index = findings.suspects.findIndex(({ change }) => change.id === causeId);
  const suspect = findings.suspects[index];

  await IncidentModel.create({
    service,
    title: past.title,
    message: past.message,
    severity: past.severity,
    status: 'resolved',
    fingerprint: `${service}:${past.title.toLowerCase()}`,
    alertCount: past.alertCount,
    startedAt,
    lastAlertAt: minutesFrom(startedAt, Math.floor(past.resolvedAfter / 2)),
    acknowledgedAt,
    acknowledgedBy: past.resolvedBy,
    resolvedAt,
    resolvedBy: past.resolvedBy,
    resolution: past.resolution,
    rootCause: suspect
      ? {
          changeId: suspect.change.id,
          summary: suspect.change.summary,
          type: suspect.change.type,
          author: suspect.change.author,
          serviceName: suspect.change.service.name,
          minutesBefore: suspect.minutesBefore,
          path: suspect.path,
          rank: index + 1,
        }
      : null,
    affectedAtResolution: findings.affected.map((affected) => affected.service.name),
    unknownAtResolution: findings.coverage
      .filter(({ status }) => status === 'unknown')
      .map((coverage) => coverage.service.name),
    timeline: [
      {
        at: startedAt,
        kind: 'opened',
        actor: 'alert',
        message: `${past.title} on ${past.service}`,
      },
      { at: acknowledgedAt, kind: 'acknowledged', actor: past.resolvedBy, message: 'Acknowledged' },
      {
        at: resolvedAt,
        kind: 'resolved',
        actor: past.resolvedBy,
        message: suspect ? `Resolved. Root cause: ${suspect.change.summary}` : 'Resolved',
      },
    ],
  });
}

async function seedToday() {
  for (const { minutesAgo: ago, ...change } of recentChanges) {
    await recordChange({ ...change, occurredAt: minutesAgo(ago) });
  }
  for (const { minutesAgo: ago, repeats, acknowledgedBy, ...alert } of activeAlerts) {
    const alerts = Array.from({ length: repeats }, (_, i) => minutesAgo(ago - i));
    let incidentId = '';
    for (const firedAt of alerts) {
      incidentId = (await ingestAlert({ ...alert, firedAt })).incident.id;
    }
    if (acknowledgedBy) await acknowledgeIncident(incidentId, acknowledgedBy);
  }
}

function idOf(ids: ServiceIds, name: string): Types.ObjectId {
  const id = ids.get(name);
  if (!id) throw new Error(`The demo data refers to an unknown service: ${name}`);
  return id;
}
