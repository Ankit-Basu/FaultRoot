import { describe, expect, it } from 'vitest';
import { api, createService, fireAlert, recordChange, useTestDatabase } from './helpers.js';

useTestDatabase();

describe('POST /api/services', () => {
  it('creates a service that depends on another', async () => {
    const database = await createService('payments-db');

    const response = await api
      .post('/api/services')
      .send({ name: 'payments', owner: 'payments team', dependsOn: [database.id] });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      name: 'payments',
      owner: 'payments team',
      dependsOn: [database.id],
      repository: null,
      address: null,
      lastCheck: null,
    });
  });

  it.each(['acme/shop', 'https://github.com/acme/shop', 'https://github.com/acme/shop.git'])(
    'accepts %s as a repository',
    async (repository) => {
      const response = await api
        .post('/api/services')
        .send({ name: 'shop', owner: 'me', repository, address: 'https://shop.example/health' });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        repository: 'acme/shop',
        address: 'https://shop.example/health',
      });
    },
  );

  it('rejects a repository or address in the wrong form', async () => {
    const response = await api
      .post('/api/services')
      .send({ name: 'shop', owner: 'me', repository: 'acme/..', address: 'file:///etc/passwd' });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'repository', message: 'Use the form owner/name, like "facebook/react".' },
      { field: 'address', message: 'Use a full web address, like "https://example.com".' },
    ]);
  });

  it('names every invalid field', async () => {
    const response = await api.post('/api/services').send({ name: 'Not A Slug', dependsOn: ['x'] });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.map((d: { field: string }) => d.field).sort()).toEqual([
      'dependsOn.0',
      'name',
      'owner',
    ]);
  });

  it('rejects a duplicate name', async () => {
    await createService('payments');

    const response = await api.post('/api/services').send({ name: 'payments', owner: 'me' });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe('A service named "payments" already exists.');
  });

  it('rejects a dependency that does not exist', async () => {
    const response = await api
      .post('/api/services')
      .send({ name: 'payments', owner: 'me', dependsOn: ['64b000000000000000000000'] });

    expect(response.status).toBe(422);
  });
});

describe('PATCH /api/services/:id', () => {
  it('updates only the fields it is given', async () => {
    const service = await createService('payments');

    const response = await api.patch(`/api/services/${service.id}`).send({ owner: 'new team' });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ name: 'payments', owner: 'new team' });
  });

  it('refuses to make a service depend on itself', async () => {
    const service = await createService('payments');

    const response = await api
      .patch(`/api/services/${service.id}`)
      .send({ dependsOn: [service.id] });

    expect(response.status).toBe(422);
    expect(response.body.error.message).toBe('A service cannot depend on itself.');
  });
});

describe('DELETE /api/services/:id', () => {
  it('deletes a service nothing refers to', async () => {
    const service = await createService('payments');

    expect((await api.delete(`/api/services/${service.id}`)).status).toBe(204);
    expect((await api.get('/api/services')).body).toEqual([]);
  });

  it('keeps a service that others depend on, and names them', async () => {
    const database = await createService('payments-db');
    await createService('payments', [database.id]);

    const response = await api.delete(`/api/services/${database.id}`);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toContain('payments');
  });

  it('keeps a service that has recorded changes or incidents', async () => {
    const changed = await createService('changed');
    const alerted = await createService('alerted');
    await recordChange('changed');
    await fireAlert('alerted');

    expect((await api.delete(`/api/services/${changed.id}`)).status).toBe(409);
    expect((await api.delete(`/api/services/${alerted.id}`)).status).toBe(409);
  });
});

describe('unusual requests', () => {
  it('answers 400 for an id that is not an id', async () => {
    expect((await api.delete('/api/services/nope')).status).toBe(400);
  });

  it('answers 404 for a service that does not exist', async () => {
    expect((await api.delete('/api/services/64b000000000000000000000')).status).toBe(404);
  });

  it('answers 400, not 500, for malformed JSON', async () => {
    const response = await api
      .post('/api/services')
      .set('Content-Type', 'application/json')
      .send('{"name": ');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });

  it('answers 404 in the same error format for an unknown route', async () => {
    const response = await api.get('/api/nope');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects a query operator where text is expected', async () => {
    await createService('payments');

    const response = await api.get('/api/changes?service[$ne]=x');

    expect(response.status).toBe(400);
  });
});
