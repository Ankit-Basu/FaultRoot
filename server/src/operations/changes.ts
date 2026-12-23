import { ChangeModel, type ChangeRecord } from '../models/change.js';
import { ServiceModel } from '../models/service.js';
import type { ChangesQuery, RecordChange } from '../schemas/index.js';
import { requireServiceByName } from './services.js';

const LIST_LIMIT = 100;

export const toChangeDto = (change: ChangeRecord, serviceName: string) => ({
  id: change._id.toString(),
  service: { id: change.service.toString(), name: serviceName },
  type: change.type,
  summary: change.summary,
  author: change.author,
  reference: change.reference,
  url: change.url ?? null,
  occurredAt: change.occurredAt,
});

export async function recordChange(input: RecordChange) {
  const service = await requireServiceByName(input.service);
  const change = await ChangeModel.create({
    ...input,
    service: service._id,
    reference: input.reference || null,
    occurredAt: input.occurredAt ?? new Date(),
  });
  return toChangeDto(change, service.name);
}

export async function listChanges({ service, type }: ChangesQuery) {
  const services = await ServiceModel.find(service ? { name: service } : {}).lean();
  const names = new Map(services.map(({ _id, name }) => [_id.toString(), name]));

  const changes = await ChangeModel.find({
    service: { $in: services.map(({ _id }) => _id) },
    ...(type && { type }),
  })
    .sort({ occurredAt: -1 })
    .limit(LIST_LIMIT)
    .lean();

  return changes.map((change) => toChangeDto(change, names.get(change.service.toString()) ?? ''));
}
