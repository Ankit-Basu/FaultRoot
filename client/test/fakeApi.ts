import { vi } from 'vitest';
import type { Incident, Investigation } from '@/api/types';

type Reply = { status?: number; body: unknown };
type Handler = (body: unknown) => Reply | Promise<Reply>;

/**
 * Stands in for the server at the network boundary, so the tests run the real components, hooks and
 * API client. Keys look like "GET /incidents". A route that is not listed fails the test loudly.
 */
export function fakeApi(routes: Record<string, Handler>) {
  const calls: { route: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = url.replace(/^\/api/, '').replace(/\?.*$/, '');
    const route = `${init?.method ?? 'GET'} ${path}`;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ route, body });

    const handler = routes[route];
    if (!handler) throw new Error(`The test has no reply for ${route}`);
    const reply = await handler(body);
    const content = typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body);
    return new Response(content, { status: reply.status ?? 200 });
  });
  return calls;
}

export const invalid = (field: string, message: string): Reply => ({
  status: 400,
  body: {
    error: { code: 'VALIDATION', message: 'Check the form.', details: [{ field, message }] },
  },
});

export function openIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: 'inc1',
    reference: 'INC-1',
    service: { id: 'checkout', name: 'checkout' },
    title: 'High error rate',
    message: '',
    severity: 'critical',
    status: 'open',
    alertCount: 1,
    startedAt: '2026-12-23T10:00:00.000Z',
    lastAlertAt: '2026-12-23T10:00:00.000Z',
    acknowledgedAt: null,
    acknowledgedBy: null,
    resolvedAt: null,
    resolvedBy: null,
    resolution: null,
    rootCause: null,
    timeline: [
      { at: '2026-12-23T10:00:00.000Z', kind: 'opened', actor: 'alert', message: 'It broke' },
    ],
    ...overrides,
  };
}

const service = (name: string) => ({ id: name, name, owner: 'Team' });

/** checkout relies on payments. Both changed, and payments ranks first. */
export const investigation: Investigation = {
  window: { from: '2026-12-22T10:00:00.000Z', to: '2026-12-23T10:00:00.000Z' },
  suspects: [
    {
      change: {
        id: 'chg1',
        service: { id: 'payments', name: 'payments' },
        type: 'migration',
        summary: 'Drop unused index',
        author: 'Rohan',
        reference: null,
        url: null,
        occurredAt: '2026-12-23T09:51:00.000Z',
      },
      score: 72,
      breakdown: { recency: 45, proximity: 12, type: 15 },
      minutesBefore: 9,
      distance: 1,
      path: ['checkout', 'payments'],
    },
    {
      change: {
        id: 'chg2',
        service: { id: 'checkout', name: 'checkout' },
        type: 'feature_flag',
        summary: 'Turn on one-tap checkout',
        author: 'Isha',
        reference: null,
        url: null,
        occurredAt: '2026-12-23T07:00:00.000Z',
      },
      score: 48,
      breakdown: { recency: 5, proximity: 35, type: 8 },
      minutesBefore: 180,
      distance: 0,
      path: ['checkout'],
    },
  ],
  coverage: [
    { service: service('checkout'), distance: 0, status: 'changed' },
    { service: service('payments'), distance: 1, status: 'changed' },
  ],
  affected: [{ service: service('web-store'), distance: 1 }],
  links: [
    { from: 'checkout', to: 'payments' },
    { from: 'web-store', to: 'checkout' },
  ],
};
