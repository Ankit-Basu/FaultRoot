import type { QueryFilter } from 'mongoose';
import { renderPostmortem } from '../domain/postmortem.js';
import { conflict, isDuplicateKeyError, notFound, unprocessable } from '../http/errors.js';
import { ChangeModel } from '../models/change.js';
import { IncidentModel, type IncidentRecord, type RootCause } from '../models/incident.js';
import { ServiceModel } from '../models/service.js';
import type { Alert, IncidentsQuery, Note, Resolve } from '../schemas/index.js';
import { investigate, type Investigation } from './investigation.js';
import { requireServiceByName } from './services.js';

const LIST_LIMIT = 100;

/** A short code people can say out loud, taken from the end of the id. */
const referenceOf = (incident: IncidentRecord) =>
  `INC-${incident._id.toString().slice(-6).toUpperCase()}`;

const toDto = (incident: IncidentRecord, serviceName: string) => ({
  id: incident._id.toString(),
  reference: referenceOf(incident),
  service: { id: incident.service.toString(), name: serviceName },
  title: incident.title,
  message: incident.message,
  severity: incident.severity,
  status: incident.status,
  alertCount: incident.alertCount,
  startedAt: incident.startedAt,
  lastAlertAt: incident.lastAlertAt,
  acknowledgedAt: incident.acknowledgedAt,
  acknowledgedBy: incident.acknowledgedBy,
  resolvedAt: incident.resolvedAt,
  resolvedBy: incident.resolvedBy,
  resolution: incident.resolution,
  rootCause: incident.rootCause,
  timeline: incident.timeline,
});

const withServiceName = async (incident: IncidentRecord) => {
  const service = await ServiceModel.findById(incident.service).lean();
  return toDto(incident, service?.name ?? 'deleted service');
};

async function requireIncident(id: string): Promise<IncidentRecord> {
  const incident = await IncidentModel.findById(id).lean();
  if (!incident) throw notFound('Incident');
  return incident;
}

export async function listIncidents({ status }: IncidentsQuery) {
  const filter: QueryFilter<IncidentRecord> = status ? { status } : {};
  const [incidents, services] = await Promise.all([
    IncidentModel.find(filter).sort({ startedAt: -1 }).limit(LIST_LIMIT).lean(),
    ServiceModel.find().lean(),
  ]);
  const names = new Map(services.map(({ _id, name }) => [_id.toString(), name]));
  return incidents.map((i) => toDto(i, names.get(i.service.toString()) ?? 'deleted service'));
}

export async function getIncident(id: string) {
  return withServiceName(await requireIncident(id));
}

export async function investigateIncident(id: string) {
  return investigate(await requireIncident(id));
}

/** Opens an incident, or counts the alert towards the one already active for the same problem. */
export async function ingestAlert(alert: Alert) {
  const service = await requireServiceByName(alert.service);
  const firedAt = alert.firedAt ?? new Date();
  const fingerprint = `${service._id}:${alert.title.toLowerCase().replace(/\s+/g, ' ')}`;

  const openOrCount = () =>
    IncidentModel.findOneAndUpdate(
      { fingerprint, status: { $in: ['open', 'acknowledged'] } },
      {
        $inc: { alertCount: 1 },
        $max: { lastAlertAt: firedAt },
        // A repeat can raise the severity but never lower it.
        ...(alert.severity === 'critical' && { $set: { severity: 'critical' } }),
        $setOnInsert: {
          ...(alert.severity !== 'critical' && { severity: alert.severity }),
          service: service._id,
          title: alert.title,
          message: alert.message,
          status: 'open',
          startedAt: firedAt,
          timeline: [
            {
              at: firedAt,
              kind: 'opened',
              actor: 'alert',
              message: `${alert.title} on ${service.name}`,
            },
          ],
        },
      },
      { upsert: true, returnDocument: 'after' },
    ).lean();

  // When identical alerts arrive together, both can try to insert. The unique index lets one
  // through, and the other retries and finds the incident the first one opened.
  const incident = await openOrCount().catch((error: unknown) => {
    if (isDuplicateKeyError(error)) return openOrCount();
    throw error;
  });

  return { incident: toDto(incident, service.name), deduplicated: incident.alertCount > 1 };
}

export async function acknowledgeIncident(id: string, actor: string) {
  const at = new Date();
  const incident = await IncidentModel.findOneAndUpdate(
    { _id: id, status: 'open' },
    {
      $set: { status: 'acknowledged', acknowledgedAt: at, acknowledgedBy: actor },
      $push: { timeline: { at, kind: 'acknowledged', actor, message: 'Acknowledged' } },
    },
    { returnDocument: 'after' },
  ).lean();
  if (incident) return withServiceName(incident);

  const existing = await requireIncident(id);
  throw conflict(
    existing.status === 'resolved'
      ? 'This incident is already resolved.'
      : `${existing.acknowledgedBy} already acknowledged this incident.`,
  );
}

export async function addNote(id: string, { actor, message }: Note) {
  return updateActive(id, {
    $push: { timeline: { at: new Date(), kind: 'note', actor, message } },
  });
}

export async function resolveIncident(id: string, input: Resolve) {
  const incident = await requireIncident(id);
  if (incident.status === 'resolved') throw conflict('This incident is already resolved.');

  // The evidence is saved as it stands now, so editing services later cannot change the record.
  const findings = await investigate(incident);
  const rootCause = input.rootCauseChangeId
    ? await confirmRootCause(input.rootCauseChangeId, incident, findings)
    : null;

  const at = new Date();
  return updateActive(id, {
    $set: {
      status: 'resolved',
      resolvedAt: at,
      resolvedBy: input.resolvedBy,
      resolution: input.resolution,
      rootCause,
      affectedAtResolution: findings.affected.map(({ service }) => service.name),
      unknownAtResolution: findings.coverage
        .filter(({ status }) => status === 'unknown')
        .map(({ service }) => service.name),
    },
    $push: {
      timeline: {
        at,
        kind: 'resolved',
        actor: input.resolvedBy,
        message: rootCause ? `Resolved. Root cause: ${rootCause.summary}` : 'Resolved',
      },
    },
  });
}

export async function writePostmortem(id: string): Promise<string> {
  const incident = await requireIncident(id);
  if (!incident.resolvedAt) {
    throw conflict('The post-mortem is available once the incident is resolved.');
  }
  const { service } = await withServiceName(incident);
  return renderPostmortem({
    ...incident,
    reference: referenceOf(incident),
    serviceName: service.name,
    resolvedAt: incident.resolvedAt,
    resolution: incident.resolution ?? '',
    affected: incident.affectedAtResolution,
    unknown: incident.unknownAtResolution,
  });
}

/** Checks and updates in one step, so two people cannot both resolve the same incident. */
async function updateActive(id: string, update: Parameters<typeof IncidentModel.updateOne>[1]) {
  const incident = await IncidentModel.findOneAndUpdate(
    { _id: id, status: { $in: ['open', 'acknowledged'] } },
    update,
    { returnDocument: 'after' },
  ).lean();
  if (incident) return withServiceName(incident);

  await requireIncident(id);
  throw conflict('This incident is already resolved.');
}

async function confirmRootCause(
  changeId: string,
  incident: IncidentRecord,
  { suspects }: Investigation,
): Promise<RootCause> {
  const change = await ChangeModel.findById(changeId).lean();
  if (!change) throw unprocessable('The chosen root cause is not a recorded change.');
  if (change.occurredAt > incident.startedAt) {
    throw unprocessable('A change made after the incident began cannot be its root cause.');
  }

  const index = suspects.findIndex((suspect) => suspect.change.id === changeId);
  const service = await ServiceModel.findById(change.service).lean();
  const serviceName = service?.name ?? 'deleted service';

  return {
    changeId: change._id,
    summary: change.summary,
    type: change.type,
    author: change.author,
    serviceName,
    minutesBefore: Math.round(
      (incident.startedAt.getTime() - change.occurredAt.getTime()) / 60_000,
    ),
    path: suspects[index]?.path ?? [serviceName],
    rank: index === -1 ? null : index + 1,
  };
}
