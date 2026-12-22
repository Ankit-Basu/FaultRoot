import { describe, expect, it } from 'vitest';
import { minutesAt, positionOf, timingPoints } from '@/features/investigation/dayScale';

const DAY = 1_440;

describe('the scale of the day before', () => {
  it('runs from the start of the window to the moment it broke', () => {
    expect(positionOf(DAY, DAY)).toBe(0);
    expect(positionOf(0, DAY)).toBe(1);
  });

  it('gives the last hours more room, because that is where the likely causes are', () => {
    const lastHour = positionOf(0, DAY) - positionOf(60, DAY);
    const firstHour = positionOf(DAY - 60, DAY) - positionOf(DAY, DAY);

    expect(lastHour).toBeGreaterThan(firstHour * 5);
  });

  it('turns a position back into the same time', () => {
    for (const minutes of [0, 9, 196, DAY]) {
      expect(minutesAt(positionOf(minutes, DAY), DAY)).toBeCloseTo(minutes);
    }
  });

  it('draws the same curve the server scores with: half the points for every hour', () => {
    expect([0, 60, 120].map(timingPoints)).toEqual([50, 25, 12.5]);
  });
});
