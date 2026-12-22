import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, inject } from 'vitest';
import { createApp } from '../../src/app.js';

export const api = request(createApp({ clientOrigin: 'http://localhost:5173' }));

/** Connects this test file to its own empty database. */
export function useTestDatabase() {
  beforeAll(async () => {
    // Connections are opened up front so that concurrent requests in a test really do overlap.
    await mongoose.connect(inject('mongoUri'), {
      dbName: `test-${randomUUID()}`,
      minPoolSize: 20,
    });
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  });

  beforeEach(async () => {
    await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}

export const minutesAgo = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();

export async function createService(name: string, dependsOn: string[] = []) {
  const response = await api.post('/api/services').send({ name, owner: 'platform', dependsOn });
  if (response.status !== 201) throw new Error(JSON.stringify(response.body));
  return response.body as { id: string; name: string };
}

export async function recordChange(service: string, overrides: Record<string, unknown> = {}) {
  const response = await api.post('/api/changes').send({
    service,
    type: 'deploy',
    summary: `Release ${service}`,
    author: 'priya',
    occurredAt: minutesAgo(30),
    ...overrides,
  });
  if (response.status !== 201) throw new Error(JSON.stringify(response.body));
  return response.body as { id: string };
}

export async function fireAlert(service: string, overrides: Record<string, unknown> = {}) {
  const response = await api
    .post('/api/alerts')
    .send({ service, title: 'High error rate', severity: 'critical', ...overrides });
  if (response.status >= 400) throw new Error(JSON.stringify(response.body));
  return response.body.incident as { id: string };
}
