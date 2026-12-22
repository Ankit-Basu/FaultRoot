import { describe, expect, it } from 'vitest';
import {
  api,
  createService,
  fireAlert,
  minutesAgo,
  recordChange,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();

const resolve = (id: string, rootCauseChangeId?: string) =>
  api
    .post(`/api/incidents/${id}/resolve`)
    .send({ resolvedBy: 'ankit', resolution: 'Fixed', rootCauseChangeId });

describe('GET /api/metrics', () => {
  it('reports null, not zero, when there is nothing to average', async () => {
    const response = await api.get('/api/metrics');

    expect(response.body).toEqual({
      days: 30,
      active: 0,
      resolved: 0,
      meanMinutesToAcknowledge: null,
      meanMinutesToResolve: null,
      rootCauses: { confirmed: 0, rankedFirst: 0, byType: [] },
    });
  });

  it('averages time to acknowledge and resolve from when the incident started', async () => {
    await createService('payments');
    const incident = await fireAlert('payments', { firedAt: minutesAgo(40) });
    await api.post(`/api/incidents/${incident.id}/acknowledge`).send({ actor: 'ankit' });
    await resolve(incident.id);

    const { body } = await api.get('/api/metrics');

    expect(body.resolved).toBe(1);
    expect(body.meanMinutesToAcknowledge).toBeCloseTo(40, 0);
    expect(body.meanMinutesToResolve).toBeCloseTo(40, 0);
  });

  it('counts how often the confirmed cause was the top suspect', async () => {
    await createService('payments');
    const older = await recordChange('payments', { occurredAt: minutesAgo(300) });
    const newer = await recordChange('payments', { type: 'config', occurredAt: minutesAgo(5) });
    await resolve((await fireAlert('payments', { title: 'A' })).id, newer.id);
    await resolve((await fireAlert('payments', { title: 'B' })).id, older.id);
    await resolve((await fireAlert('payments', { title: 'C' })).id);

    const { rootCauses } = (await api.get('/api/metrics')).body;

    expect(rootCauses).toEqual({
      confirmed: 2,
      rankedFirst: 1,
      byType: [
        { type: 'config', count: 1 },
        { type: 'deploy', count: 1 },
      ],
    });
  });

  it('leaves out incidents older than the requested period', async () => {
    await createService('payments');
    await resolve((await fireAlert('payments', { firedAt: minutesAgo(60 * 24 * 10) })).id);

    expect((await api.get('/api/metrics?days=7')).body.resolved).toBe(0);
    expect((await api.get('/api/metrics?days=30')).body.resolved).toBe(1);
  });
});
