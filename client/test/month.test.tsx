import { describe, expect, it } from 'vitest';
import { lastDays } from '@/features/changes/lastDays';

const now = new Date(2026, 11, 23, 9, 30);
const on = (day: number, hour = 12) => new Date(2026, 11, day, hour).toISOString();

describe('lastDays', () => {
  it('ends today and has one entry for every day, including empty ones', () => {
    const days = lastDays(30, { changes: [], incidents: [] }, now);

    expect(days).toHaveLength(30);
    expect(days.at(-1)!.key).toBe('2026-12-23');
    expect(days[0]!.key).toBe('2026-11-24');
  });

  it('puts changes and incidents on the local day they happened', () => {
    const change = { id: 'c', occurredAt: on(20, 0) };
    const incident = { id: 'i', startedAt: on(20, 23) };
    const days = lastDays(30, { changes: [change], incidents: [incident] }, now);

    expect(days.filter((day) => day.changes.length + day.incidents.length > 0)).toMatchObject([
      { key: '2026-12-20', changes: [{ id: 'c' }], incidents: [{ id: 'i' }] },
    ]);
  });

  it('leaves out anything older', () => {
    const days = lastDays(7, { changes: [{ occurredAt: on(1) }], incidents: [] }, now);

    expect(days.flatMap((day) => day.changes)).toEqual([]);
  });
});
