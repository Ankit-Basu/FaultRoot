import { setTimeout as wait } from 'node:timers/promises';
import { IncidentModel } from '../models/incident.js';
import { ServiceModel, type ServiceRecord } from '../models/service.js';
import { importCommits } from './commits.js';
import { addNote, ingestAlert } from './incidents.js';

const TITLE = 'Health check failing';
const TIMEOUT_SECONDS = 10;

/** Visits every service that has an address, and opens an incident for each one that fails. */
export async function checkAllServices({ retryAfterMs = 5_000 } = {}): Promise<void> {
  const services = await ServiceModel.find({ address: { $ne: null } }).lean();
  await Promise.all(services.map((service) => checkService(service, retryAfterMs)));
}

async function checkService(service: ServiceRecord, retryAfterMs: number): Promise<void> {
  const { address, lastCheck } = service;
  if (!address) return;

  const firedAt = new Date();
  let result = await visit(address);
  if (!result.ok) {
    // One lost request is not an outage, so a failure has to happen twice.
    await wait(retryAfterMs);
    result = await visit(address);
  }
  await ServiceModel.updateOne(
    { _id: service._id },
    { $set: { lastCheck: { address, at: new Date(), ...result } } },
  );

  const wasFailing = lastCheck?.address === address && !lastCheck.ok;
  if (!result.ok) {
    // The newest commit is the one to suspect, so fetch it before the incident opens.
    if (!wasFailing) await importCommits();
    // While the service stays down, each check adds to the same incident, like any other alert.
    await ingestAlert({
      service: service.name,
      title: TITLE,
      message: `${result.message}: ${address}`,
      severity: 'critical',
      firedAt,
    });
  } else if (wasFailing) {
    await noteRecovery(service);
  }
}

async function visit(address: string): Promise<{ ok: boolean; message: string }> {
  const startedAt = performance.now();
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(TIMEOUT_SECONDS * 1_000) });
    await response.body?.cancel();
    return response.ok
      ? { ok: true, message: `Answered in ${Math.round(performance.now() - startedAt)} ms` }
      : { ok: false, message: `Answered with error ${response.status}` };
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'TimeoutError';
    return {
      ok: false,
      message: isTimeout ? `No answer within ${TIMEOUT_SECONDS} seconds` : 'Could not be reached',
    };
  }
}

/** Leaves the incident open: only a person can say what the cause was. */
async function noteRecovery({ _id, name }: ServiceRecord): Promise<void> {
  const incident = await IncidentModel.findOne({
    service: _id,
    title: TITLE,
    status: { $in: ['open', 'acknowledged'] },
  }).lean();
  if (!incident) return;
  await addNote(incident._id.toString(), {
    actor: 'Health check',
    message: `${name} is answering again.`,
  });
}
