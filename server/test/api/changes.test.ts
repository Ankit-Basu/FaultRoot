import { describe, expect, it } from 'vitest';
import { api, createService, minutesAgo, recordChange, useTestDatabase } from './helpers.js';

useTestDatabase();

describe('POST /api/changes', () => {
  it('records a change against a service by name', async () => {
    const service = await createService('payments');
    const occurredAt = minutesAgo(12);

    const response = await api.post('/api/changes').send({
      service: 'payments',
      type: 'migration',
      summary: 'Add index to charges',
      author: 'priya',
      reference: '9f3a21c',
      occurredAt,
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      service: { id: service.id, name: 'payments' },
      type: 'migration',
      summary: 'Add index to charges',
      author: 'priya',
      reference: '9f3a21c',
      url: null,
      occurredAt,
    });
  });

  it('assumes the change just happened when no time is given', async () => {
    await createService('payments');

    const response = await api
      .post('/api/changes')
      .send({ service: 'payments', type: 'deploy', summary: 'v2', author: 'priya' });

    expect(Date.now() - Date.parse(response.body.occurredAt)).toBeLessThan(5_000);
  });

  it('rejects a change dated in the future', async () => {
    await createService('payments');

    const response = await api.post('/api/changes').send({
      service: 'payments',
      type: 'deploy',
      summary: 'v2',
      author: 'priya',
      occurredAt: minutesAgo(-60),
    });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe('occurredAt');
  });

  it('says which service is unknown', async () => {
    const response = await api
      .post('/api/changes')
      .send({ service: 'ghost', type: 'deploy', summary: 'v2', author: 'priya' });

    expect(response.status).toBe(422);
    expect(response.body.error.message).toContain('ghost');
  });
});

describe('GET /api/changes', () => {
  it('lists the newest change first', async () => {
    await createService('payments');
    await recordChange('payments', { summary: 'older', occurredAt: minutesAgo(50) });
    await recordChange('payments', { summary: 'newer', occurredAt: minutesAgo(5) });

    const response = await api.get('/api/changes');

    expect(response.body.map((c: { summary: string }) => c.summary)).toEqual(['newer', 'older']);
  });

  it('filters by service and by type together', async () => {
    await createService('payments');
    await createService('pricing');
    await recordChange('payments', { type: 'deploy' });
    await recordChange('payments', { type: 'config' });
    await recordChange('pricing', { type: 'config' });

    const response = await api.get('/api/changes?service=payments&type=config');

    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({ service: { name: 'payments' }, type: 'config' });
  });
});
