import { describe, expect, it } from 'vitest';
import { rankSuspects, type CandidateChange } from '../../src/domain/suspects.js';

const startedAt = new Date('2026-12-01T12:00:00Z');
const minutesBefore = (minutes: number) => new Date(startedAt.getTime() - minutes * 60_000);

const reached = [
  { id: 'checkout', distance: 0, path: ['checkout'] },
  { id: 'payments', distance: 1, path: ['checkout', 'payments'] },
  { id: 'payments-db', distance: 2, path: ['checkout', 'payments', 'payments-db'] },
  { id: 'too-deep', distance: 4, path: ['checkout', 'a', 'b', 'c', 'too-deep'] },
];

const change = (overrides: Partial<CandidateChange>): CandidateChange => ({
  id: 'change',
  serviceId: 'checkout',
  type: 'deploy',
  occurredAt: minutesBefore(10),
  ...overrides,
});

const rank = (changes: CandidateChange[]) => rankSuspects({ startedAt, reached, changes });

describe('rankSuspects', () => {
  it('ranks a more recent change above an older one', () => {
    const suspects = rank([
      change({ id: 'old', occurredAt: minutesBefore(300) }),
      change({ id: 'new', occurredAt: minutesBefore(5) }),
    ]);

    expect(suspects.map((s) => s.changeId)).toEqual(['new', 'old']);
  });

  it('ranks a change on the failing service above the same change on a dependency', () => {
    const suspects = rank([
      change({ id: 'far', serviceId: 'payments-db' }),
      change({ id: 'near', serviceId: 'payments' }),
      change({ id: 'here', serviceId: 'checkout' }),
    ]);

    expect(suspects.map((s) => s.changeId)).toEqual(['here', 'near', 'far']);
  });

  it('ranks a database migration above a feature flag when all else is equal', () => {
    const suspects = rank([
      change({ id: 'flag', type: 'feature_flag' }),
      change({ id: 'migration', type: 'migration' }),
    ]);

    expect(suspects.map((s) => s.changeId)).toEqual(['migration', 'flag']);
  });

  it('gives a migration on the failing service at the moment of failure the maximum score', () => {
    const [suspect] = rank([change({ type: 'migration', occurredAt: startedAt })]);

    expect(suspect?.score).toBe(100);
  });

  it('halves the recency points for every hour that passes', () => {
    const [suspect] = rank([change({ occurredAt: minutesBefore(60) })]);

    expect(suspect?.breakdown.recency).toBe(25);
  });

  it('reports a breakdown that adds up to the score', () => {
    const [suspect] = rank([change({ serviceId: 'payments-db', occurredAt: minutesBefore(37) })]);
    const { recency, proximity, type } = suspect!.breakdown;

    expect(recency + proximity + type).toBe(suspect!.score);
  });

  it('explains each suspect with its dependency path and lead time', () => {
    const [suspect] = rank([change({ serviceId: 'payments', occurredAt: minutesBefore(6) })]);

    expect(suspect).toMatchObject({
      path: ['checkout', 'payments'],
      distance: 1,
      minutesBefore: 6,
    });
  });

  it('excludes changes made after the incident started', () => {
    expect(rank([change({ occurredAt: minutesBefore(-1) })])).toEqual([]);
  });

  it('includes a change exactly at the edge of the lookback window but not beyond it', () => {
    const suspects = rank([
      change({ id: 'edge', occurredAt: minutesBefore(24 * 60) }),
      change({ id: 'outside', occurredAt: minutesBefore(24 * 60 + 1) }),
    ]);

    expect(suspects.map((s) => s.changeId)).toEqual(['edge']);
  });

  it('excludes changes on unrelated services and on dependencies past the depth limit', () => {
    const suspects = rank([
      change({ id: 'unrelated', serviceId: 'blog' }),
      change({ id: 'deep', serviceId: 'too-deep' }),
    ]);

    expect(suspects).toEqual([]);
  });
});
