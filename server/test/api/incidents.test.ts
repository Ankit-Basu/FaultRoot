import { afterEach, describe, expect, it, vi } from 'vitest';
import { IncidentModel } from '../../src/models/incident.js';
import {
  api,
  createService,
  fireAlert,
  minutesAgo,
  recordChange,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
afterEach(() => vi.restoreAllMocks());

/** web -> checkout -> payments -> payments-db */
async function createShop() {
  const database = await createService('payments-db');
  const payments = await createService('payments', [database.id]);
  const checkout = await createService('checkout', [payments.id]);
  await createService('web', [checkout.id]);
}

interface Reached {
  service: { name: string };
  distance: number;
  status?: string;
}

describe('POST /api/alerts', () => {
  it('opens an incident for a new alert', async () => {
    await createShop();

    const response = await api.post('/api/alerts').send({
      service: 'checkout',
      title: 'High error rate',
      message: '5xx above 4%',
      severity: 'critical',
    });

    expect(response.status).toBe(201);
    expect(response.body.deduplicated).toBe(false);
    expect(response.body.incident).toMatchObject({
      reference: expect.stringMatching(/^INC-[0-9A-F]{6}$/),
      title: 'High error rate',
      service: { name: 'checkout' },
      severity: 'critical',
      status: 'open',
      alertCount: 1,
    });
  });

  it('folds a repeated alert into the incident that is already active', async () => {
    await createShop();
    const first = await fireAlert('checkout');

    const response = await api
      .post('/api/alerts')
      .send({ service: 'checkout', title: '  high ERROR rate ', severity: 'critical' });

    expect(response.status).toBe(200);
    expect(response.body.deduplicated).toBe(true);
    expect(response.body.incident).toMatchObject({ id: first.id, alertCount: 2 });
  });

  it('counts every alert when the same one arrives many times at once', async () => {
    await createShop();

    await Promise.all(Array.from({ length: 20 }, () => fireAlert('checkout')));

    const incidents = (await api.get('/api/incidents')).body;
    expect(incidents.map((i: { alertCount: number }) => i.alertCount)).toEqual([20]);
  });

  it('is backed by a database rule against two active incidents for one alert', async () => {
    await createShop();
    await fireAlert('checkout');
    const copy = await IncidentModel.findOne().select('-_id').orFail().lean();

    await expect(IncidentModel.create(copy)).rejects.toThrow(/duplicate key/);
  });

  it('joins the other incident when it loses a race to open one', async () => {
    await createShop();
    const winner = await fireAlert('checkout');
    // The race is too short to hit reliably, so the first attempt is made to lose it.
    vi.spyOn(IncidentModel, 'findOneAndUpdate').mockReturnValueOnce({
      lean: () => Promise.reject(Object.assign(new Error('duplicate key'), { code: 11000 })),
    } as never);

    const loser = await fireAlert('checkout');

    expect(loser).toMatchObject({ id: winner.id, alertCount: 2 });
  });

  it('raises the severity on a worse repeat but never lowers it', async () => {
    await createShop();
    const incident = await fireAlert('checkout', { severity: 'warning' });

    await fireAlert('checkout', { severity: 'critical' });
    await fireAlert('checkout', { severity: 'warning' });

    const response = await api.get(`/api/incidents/${incident.id}`);
    expect(response.body.severity).toBe('critical');
  });

  it('opens a new incident when the same alert returns after being resolved', async () => {
    await createShop();
    const first = await fireAlert('checkout');
    await api
      .post(`/api/incidents/${first.id}/resolve`)
      .send({ resolvedBy: 'ankit', resolution: 'Restarted' });

    const second = await fireAlert('checkout');

    expect(second.id).not.toBe(first.id);
  });
});

describe('GET /api/incidents', () => {
  it('filters by status', async () => {
    await createShop();
    const acknowledged = await fireAlert('checkout');
    await fireAlert('web');
    await api.post(`/api/incidents/${acknowledged.id}/acknowledge`).send({ actor: 'ankit' });

    const response = await api.get('/api/incidents?status=acknowledged');

    expect(response.body.map((i: { id: string }) => i.id)).toEqual([acknowledged.id]);
  });
});

describe('GET /api/incidents/:id/investigation', () => {
  it('ranks changes on the service and its dependencies, with the evidence', async () => {
    await createShop();
    const culprit = await recordChange('payments', {
      type: 'migration',
      summary: 'Drop index',
      occurredAt: minutesAgo(8),
    });
    await recordChange('checkout', { occurredAt: minutesAgo(600) });
    await recordChange('web', { occurredAt: minutesAgo(1) });
    const incident = await fireAlert('checkout');

    const response = await api.get(`/api/incidents/${incident.id}/investigation`);

    expect(response.status).toBe(200);
    expect(response.body.suspects).toHaveLength(2);
    expect(response.body.suspects[0]).toMatchObject({
      change: { id: culprit.id, summary: 'Drop index', service: { name: 'payments' } },
      distance: 1,
      minutesBefore: 8,
      path: ['checkout', 'payments'],
    });
  });

  it('separates services that did not change from services it knows nothing about', async () => {
    await createShop();
    await recordChange('payments', { occurredAt: minutesAgo(60 * 24 * 10) });
    const incident = await fireAlert('checkout');

    const { coverage } = (await api.get(`/api/incidents/${incident.id}/investigation`)).body;

    expect(Object.fromEntries(coverage.map((c: Reached) => [c.service.name, c.status]))).toEqual({
      checkout: 'unknown',
      payments: 'quiet',
      'payments-db': 'unknown',
    });
  });

  it('lists the services that rely on the failing one', async () => {
    await createShop();
    const incident = await fireAlert('payments');

    const { affected } = (await api.get(`/api/incidents/${incident.id}/investigation`)).body;

    expect(affected.map((a: Reached) => [a.service.name, a.distance])).toEqual([
      ['checkout', 1],
      ['web', 2],
    ]);
  });
});

describe('working an incident', () => {
  it('acknowledges once, and tells the second person who got there first', async () => {
    await createShop();
    const incident = await fireAlert('checkout');

    const first = await api
      .post(`/api/incidents/${incident.id}/acknowledge`)
      .send({ actor: 'ankit' });
    const second = await api
      .post(`/api/incidents/${incident.id}/acknowledge`)
      .send({ actor: 'priya' });

    expect(first.body).toMatchObject({ status: 'acknowledged', acknowledgedBy: 'ankit' });
    expect(second.status).toBe(409);
    expect(second.body.error.message).toContain('ankit');
  });

  it('adds notes to the timeline', async () => {
    await createShop();
    const incident = await fireAlert('checkout');

    const response = await api
      .post(`/api/incidents/${incident.id}/notes`)
      .send({ actor: 'ankit', message: 'Checking the database' });

    expect(response.status).toBe(201);
    expect(response.body.timeline.map((entry: { kind: string }) => entry.kind)).toEqual([
      'opened',
      'note',
    ]);
    expect(response.body.timeline[1]).toMatchObject({ message: 'Checking the database' });
  });

  it('resolves with a confirmed root cause and records how it was ranked', async () => {
    await createShop();
    const change = await recordChange('payments', { occurredAt: minutesAgo(8) });
    const incident = await fireAlert('checkout');

    const response = await api.post(`/api/incidents/${incident.id}/resolve`).send({
      resolvedBy: 'ankit',
      resolution: 'Rolled back',
      rootCauseChangeId: change.id,
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'resolved',
      resolvedBy: 'ankit',
      rootCause: { changeId: change.id, rank: 1, path: ['checkout', 'payments'] },
    });
  });

  it('refuses a root cause that happened after the incident began', async () => {
    await createShop();
    const incident = await fireAlert('checkout', { firedAt: minutesAgo(30) });
    const change = await recordChange('checkout', { occurredAt: minutesAgo(5) });

    const response = await api.post(`/api/incidents/${incident.id}/resolve`).send({
      resolvedBy: 'ankit',
      resolution: 'Rolled back',
      rootCauseChangeId: change.id,
    });

    expect(response.status).toBe(422);
  });

  it('refuses to resolve or annotate an incident that is already resolved', async () => {
    await createShop();
    const incident = await fireAlert('checkout');
    const body = { resolvedBy: 'ankit', resolution: 'Restarted' };
    await api.post(`/api/incidents/${incident.id}/resolve`).send(body);

    const again = await api.post(`/api/incidents/${incident.id}/resolve`).send(body);
    const note = await api
      .post(`/api/incidents/${incident.id}/notes`)
      .send({ actor: 'ankit', message: 'late' });

    expect(again.status).toBe(409);
    expect(note.status).toBe(409);
  });
});

describe('GET /api/incidents/:id/postmortem', () => {
  it('is not available until the incident is resolved', async () => {
    await createShop();
    const incident = await fireAlert('checkout');

    expect((await api.get(`/api/incidents/${incident.id}/postmortem`)).status).toBe(409);
  });

  it('does not change when the dependency map is edited later', async () => {
    await createShop();
    const change = await recordChange('payments', { occurredAt: minutesAgo(8) });
    const incident = await fireAlert('checkout');
    await api.post(`/api/incidents/${incident.id}/resolve`).send({
      resolvedBy: 'ankit',
      resolution: 'Rolled back',
      rootCauseChangeId: change.id,
    });
    const before = await api.get(`/api/incidents/${incident.id}/postmortem`);

    const services = (await api.get('/api/services')).body;
    const checkout = services.find((s: { name: string }) => s.name === 'checkout');
    await api.patch(`/api/services/${checkout.id}`).send({ dependsOn: [] });
    const after = await api.get(`/api/incidents/${incident.id}/postmortem`);

    expect(before.headers['content-type']).toContain('text/markdown');
    expect(before.text).toContain('payments broke checkout.');
    expect(after.text).toBe(before.text);
  });
});
