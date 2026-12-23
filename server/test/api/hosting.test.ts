import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { useTestDatabase } from './helpers.js';

useTestDatabase();

const clientOrigin = 'http://localhost:5173';

describe('serving the built frontend', () => {
  let clientFolder: string;
  let site: ReturnType<typeof request>;

  beforeAll(async () => {
    clientFolder = await mkdtemp(join(tmpdir(), 'faultroot-client-'));
    await mkdir(join(clientFolder, 'assets'));
    await writeFile(join(clientFolder, 'index.html'), '<title>FaultRoot</title>');
    await writeFile(join(clientFolder, 'assets', 'index-abc123.js'), 'let built;'.repeat(500));
    site = request(createApp({ clientOrigin, clientFolder }));
  });
  afterAll(() => rm(clientFolder, { recursive: true }));

  it.each(['/', '/services', '/incidents/64b0c0ffee0c0ffee0c0ffee'])(
    'answers %s with the page',
    async (path) => {
      const response = await site.get(path);
      expect(response.status).toBe(200);
      expect(response.text).toContain('<title>FaultRoot</title>');
    },
  );

  it('lets browsers keep built files, whose names change with their content', async () => {
    const response = await site.get('/assets/index-abc123.js');
    expect(response.text).toContain('let built;');
    expect(response.headers['cache-control']).toContain('immutable');
  });

  it('sends files compressed', async () => {
    const response = await site.get('/assets/index-abc123.js').set('Accept-Encoding', 'gzip');
    expect(response.headers['content-encoding']).toBe('gzip');
  });

  it.each(['/assets/index-old.js', '/api/nothing'])(
    'answers %s with an error, not the page',
    async (path) => {
      const response = await site.get(path);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    },
  );
});

describe('limiting writes on a public demo', () => {
  const write = (app: ReturnType<typeof createApp>, visitor: string) =>
    request(app).post('/api/changes').set('X-Forwarded-For', visitor).send({});

  it('refuses more writes than allowed, but never reads', async () => {
    const app = createApp({ clientOrigin, writesPerMinute: 2 });
    expect((await write(app, '')).status).toBe(400);
    expect((await write(app, '')).status).toBe(400);

    const refused = await write(app, '');
    expect(refused.status).toBe(429);
    expect(refused.body.error).toEqual({
      code: 'TOO_MANY_REQUESTS',
      message: 'That is a lot of changes in one minute. Wait a moment, then try again.',
    });
    expect((await request(app).get('/api/services')).status).toBe(200);
  });

  it('counts each visitor separately, whichever proxies their requests come through', async () => {
    const app = createApp({
      clientOrigin,
      writesPerMinute: 1,
      visitorAddressHeader: 'cf-connecting-ip',
    });
    const writeAs = (visitor: string, proxies: string) =>
      write(app, proxies).set('CF-Connecting-IP', visitor);

    expect((await writeAs('203.0.113.1', '203.0.113.1, 10.0.0.1')).status).toBe(400);
    expect((await writeAs('203.0.113.1', '203.0.113.1, 10.0.0.2')).status).toBe(429);
    expect((await writeAs('203.0.113.2', '203.0.113.2, 10.0.0.1')).status).toBe(400);
  });

  it('ignores addresses that visitors claim for themselves', async () => {
    const app = createApp({ clientOrigin, writesPerMinute: 1 });
    expect((await write(app, '198.51.100.1').set('CF-Connecting-IP', '198.51.100.1')).status).toBe(
      400,
    );
    expect((await write(app, '198.51.100.2').set('CF-Connecting-IP', '198.51.100.2')).status).toBe(
      429,
    );
  });
});

describe('choosing what the server contacts', () => {
  const service = { name: 'shop', owner: 'me' };
  const linked = { ...service, address: 'http://169.254.169.254/' };

  it('is refused on a public demo, where anyone could choose', async () => {
    const demo = request(createApp({ clientOrigin, isPublicDemo: true }));

    for (const attempt of [
      demo.post('/api/services').send(linked),
      demo.post('/api/services').send({ ...service, repository: 'acme/shop' }),
      demo.patch('/api/services/64b0c0ffee0c0ffee0c0ffee').send({ address: null }),
      demo.post('/api/changes/import').send({}),
    ]) {
      const response = await attempt;
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('NOT_IN_DEMO');
    }
    expect((await demo.post('/api/services').send(service)).status).toBe(201);
  });

  it('is allowed everywhere else', async () => {
    const app = request(createApp({ clientOrigin }));
    expect((await app.post('/api/services').send(linked)).status).toBe(201);
  });
});
