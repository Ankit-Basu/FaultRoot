import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkAllServices } from '../../src/operations/checks.js';
import { api, createService, minutesAgo, recordChange, useTestDatabase } from './helpers.js';

useTestDatabase();

/** A real website that answers with each status in turn, then keeps repeating the last one. */
let site: Server;
let address: string;
let statuses: number[];

beforeEach(async () => {
  statuses = [200];
  site = createServer((_req, res) => {
    res.statusCode = statuses.length > 1 ? statuses.shift()! : statuses[0]!;
    res.end('hello');
  });
  await new Promise<void>((resolve) => site.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${(site.address() as AddressInfo).port}/`;
});
afterEach(() => new Promise((resolve) => site.close(resolve)));

const watch = async (name: string) => {
  const { id } = await createService(name);
  await api.patch(`/api/services/${id}`).send({ address });
  return id;
};
const check = () => checkAllServices({ retryAfterMs: 0 });
const lastCheck = async () => (await api.get('/api/services')).body[0].lastCheck;
const incidents = async () => (await api.get('/api/incidents')).body;

describe('health checks', () => {
  it('notes that a service answered, and opens nothing', async () => {
    await watch('shop');
    expect(await lastCheck()).toBeNull();

    await check();

    expect(await lastCheck()).toEqual({
      ok: true,
      at: expect.any(String),
      message: expect.stringMatching(/^Answered in \d+ ms$/),
    });
    expect(await incidents()).toEqual([]);
  });

  it('opens an incident when a service fails, and ranks its latest change first', async () => {
    await watch('shop');
    await recordChange('shop', { summary: 'Old release', occurredAt: minutesAgo(600) });
    await recordChange('shop', { summary: 'Risky release', occurredAt: minutesAgo(2) });
    statuses = [500];

    await check();

    const [incident] = await incidents();
    expect(incident).toMatchObject({
      title: 'Health check failing',
      message: `Answered with error 500: ${address}`,
      severity: 'critical',
      status: 'open',
      service: { name: 'shop' },
    });
    const { body } = await api.get(`/api/incidents/${incident.id}/investigation`);
    expect(body.suspects[0].change.summary).toBe('Risky release');
  });

  it('checks again before believing a failure', async () => {
    await watch('shop');
    statuses = [500, 200];

    await check();

    expect((await lastCheck()).ok).toBe(true);
    expect(await incidents()).toEqual([]);
  });

  it('keeps one incident while the service stays down, and notes when it is back', async () => {
    await watch('shop');
    statuses = [503];
    await check();
    await check();
    statuses = [200];
    await check();
    await check();

    const all = await incidents();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ status: 'open', alertCount: 2 });
    expect(all[0].timeline.map((entry: { message: string }) => entry.message)).toEqual([
      'Health check failing on shop',
      'shop is answering again.',
    ]);
  });

  it('treats an address where nothing listens as a failure', async () => {
    const id = await watch('shop');
    await api.patch(`/api/services/${id}`).send({ address: 'http://127.0.0.1:9/' });

    await check();

    expect((await incidents())[0].message).toBe('Could not be reached: http://127.0.0.1:9/');
  });

  it('forgets the last result when the address changes', async () => {
    const id = await watch('shop');
    await check();

    await api.patch(`/api/services/${id}`).send({ address: `${address}other` });

    expect(await lastCheck()).toBeNull();
  });
});
