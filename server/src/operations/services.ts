import type { Types } from 'mongoose';
import { conflict, isDuplicateKeyError, notFound, unprocessable } from '../http/errors.js';
import { ChangeModel } from '../models/change.js';
import { IncidentModel } from '../models/incident.js';
import { ServiceModel, type ServiceRecord } from '../models/service.js';
import type { CreateService, UpdateService } from '../schemas/index.js';

const toDto = (service: ServiceRecord) => ({
  id: service._id.toString(),
  name: service.name,
  owner: service.owner,
  dependsOn: service.dependsOn.map((id) => id.toString()),
  repository: service.repository ?? null,
  address: service.address ?? null,
  lastCheck: currentCheck(service),
});

/** The last result says nothing about an address that has not been visited yet. */
function currentCheck({ address, lastCheck }: ServiceRecord) {
  if (!lastCheck || lastCheck.address !== address) return null;
  return { ok: lastCheck.ok, at: lastCheck.at, message: lastCheck.message };
}

export async function listServices() {
  const services = await ServiceModel.find().sort({ name: 1 }).lean();
  return services.map(toDto);
}

/** Alerts and changes arrive from tools that know a service by name, not by our id. */
export async function requireServiceByName(name: string): Promise<ServiceRecord> {
  const service = await ServiceModel.findOne({ name }).lean();
  if (!service) throw unprocessable(`There is no service named "${name}". Add it first.`);
  return service;
}

export async function createService(input: CreateService) {
  await requireDependencies(input.dependsOn);
  const service = await rejectDuplicateName(input.name, () => ServiceModel.create(input));
  return toDto(service);
}

export async function updateService(id: string, input: UpdateService) {
  if (input.dependsOn?.includes(id)) throw unprocessable('A service cannot depend on itself.');
  if (input.dependsOn) await requireDependencies(input.dependsOn);

  const service = await rejectDuplicateName(input.name, () =>
    ServiceModel.findByIdAndUpdate(id, { $set: input }, { returnDocument: 'after' }).lean(),
  );
  if (!service) throw notFound('Service');
  return toDto(service);
}

/** Only unused services can go: deleting any other would leave gaps in past incidents. */
export async function deleteService(id: string): Promise<void> {
  const service = await ServiceModel.findById(id).lean();
  if (!service) throw notFound('Service');

  const [dependents, hasChanges, hasIncidents] = await Promise.all([
    ServiceModel.find({ dependsOn: id }).sort({ name: 1 }).lean(),
    ChangeModel.exists({ service: id }),
    IncidentModel.exists({ service: id }),
  ]);

  if (dependents.length > 0) {
    const names = dependents.map((dependent) => dependent.name).join(', ');
    throw conflict(`${service.name} cannot be deleted because these depend on it: ${names}.`);
  }
  if (hasChanges || hasIncidents) {
    throw conflict(`${service.name} cannot be deleted because it has recorded history.`);
  }
  await ServiceModel.deleteOne({ _id: id });
}

async function requireDependencies(ids: string[]): Promise<void> {
  const unique = [...new Set(ids)];
  const found: Types.ObjectId[] = await ServiceModel.find({ _id: { $in: unique } }).distinct('_id');
  if (found.length !== unique.length) {
    throw unprocessable('One of the chosen dependencies no longer exists.');
  }
}

async function rejectDuplicateName<T>(name: string | undefined, save: () => Promise<T>) {
  try {
    return await save();
  } catch (error) {
    if (isDuplicateKeyError(error)) throw conflict(`A service named "${name}" already exists.`);
    throw error;
  }
}
