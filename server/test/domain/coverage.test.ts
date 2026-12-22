import { describe, expect, it } from 'vitest';
import { describeCoverage } from '../../src/domain/coverage.js';

const startedAt = new Date('2026-12-01T12:00:00Z');
const hoursBefore = (hours: number) => new Date(startedAt.getTime() - hours * 3_600_000);

const statusOf = (options: { changes?: Date[]; firstChangeAt?: Date; distance?: number }) => {
  const [result] = describeCoverage({
    startedAt,
    reached: [{ id: 'payments', distance: options.distance ?? 1, path: ['checkout', 'payments'] }],
    changes: (options.changes ?? []).map((occurredAt) => ({ serviceId: 'payments', occurredAt })),
    firstChangeAt: new Map(options.firstChangeAt ? [['payments', options.firstChangeAt]] : []),
  });
  return result?.status;
};

describe('describeCoverage', () => {
  it('is "changed" when the service changed inside the lookback window', () => {
    expect(statusOf({ changes: [hoursBefore(2)], firstChangeAt: hoursBefore(500) })).toBe(
      'changed',
    );
  });

  it('is "quiet" when the service reports changes but had none in the window', () => {
    expect(statusOf({ changes: [hoursBefore(200)], firstChangeAt: hoursBefore(500) })).toBe(
      'quiet',
    );
  });

  it('is "unknown", not "quiet", when the service has never reported a change', () => {
    expect(statusOf({})).toBe('unknown');
  });

  it('is "unknown" when the service only began reporting after the incident', () => {
    expect(statusOf({ changes: [hoursBefore(-3)], firstChangeAt: hoursBefore(-3) })).toBe(
      'unknown',
    );
  });

  it('is "out_of_scope" when the service is past the depth limit, even if it changed', () => {
    expect(
      statusOf({ distance: 4, changes: [hoursBefore(1)], firstChangeAt: hoursBefore(9) }),
    ).toBe('out_of_scope');
  });
});
