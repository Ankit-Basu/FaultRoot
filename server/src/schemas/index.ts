import { z } from 'zod';
import { changeTypes } from '../domain/settings.js';
import { incidentStatuses, severities } from '../models/incident.js';
import { objectId, pastDate, repository, requiredText, serviceName, webAddress } from './common.js';

export { idParams } from './common.js';

const person = requiredText(80);

export const createServiceBody = z.object({
  name: serviceName,
  owner: requiredText(80),
  dependsOn: z.array(objectId).max(50).default([]),
  repository: repository.nullable().default(null),
  address: webAddress.nullable().default(null),
});
export type CreateService = z.infer<typeof createServiceBody>;

export const updateServiceBody = z.object({
  name: serviceName.optional(),
  owner: requiredText(80).optional(),
  dependsOn: z.array(objectId).max(50).optional(),
  repository: repository.nullish(),
  address: webAddress.nullish(),
});
export type UpdateService = z.infer<typeof updateServiceBody>;

export const recordChangeBody = z.object({
  service: serviceName,
  type: z.enum(changeTypes),
  summary: requiredText(200),
  author: person,
  reference: z.string().trim().max(200).optional(),
  occurredAt: pastDate.optional(),
});
export type RecordChange = z.infer<typeof recordChangeBody>;

/** Without a service, every linked repository is read. */
export const importBody = z.object({ service: serviceName.optional() });

export const alertBody = z.object({
  service: serviceName,
  title: requiredText(120),
  message: z.string().trim().max(500).default(''),
  severity: z.enum(severities),
  firedAt: pastDate.optional(),
});
export type Alert = z.infer<typeof alertBody>;

export const acknowledgeBody = z.object({ actor: person });

export const noteBody = z.object({ actor: person, message: requiredText(1000) });
export type Note = z.infer<typeof noteBody>;

export const resolveBody = z.object({
  resolvedBy: person,
  resolution: requiredText(2000),
  rootCauseChangeId: objectId.nullish(),
});
export type Resolve = z.infer<typeof resolveBody>;

// Strict, so an unexpected parameter such as `service[$ne]` is an error and not silently ignored.
export const changesQuery = z.strictObject({
  service: serviceName.optional(),
  type: z.enum(changeTypes).optional(),
});
export type ChangesQuery = z.infer<typeof changesQuery>;

export const incidentsQuery = z.strictObject({ status: z.enum(incidentStatuses).optional() });
export type IncidentsQuery = z.infer<typeof incidentsQuery>;

export const metricsQuery = z.strictObject({
  days: z.coerce.number().int().min(1).max(365).default(30),
});
