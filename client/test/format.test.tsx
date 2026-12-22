import { describe, expect, it } from 'vitest';
import { formatBefore, formatClock, formatMinutes, listOf } from '@/lib/format';

describe('formatClock', () => {
  it.each([
    [0, '0:00'],
    [9, '0:09'],
    [65, '1:05'],
    [3_599, '59:59'],
    [3_661, '1:01:01'],
    [90_000, '25:00:00'],
  ])('shows %i seconds as %s', (seconds, expected) => {
    expect(formatClock(seconds)).toBe(expected);
  });

  it('switches to days when seconds stop mattering', () => {
    expect(formatClock(3 * 24 * 3_600)).toBe('3 days');
  });

  it('never runs backwards when the clocks of server and browser differ', () => {
    expect(formatClock(-4)).toBe('0:00');
  });
});

describe('formatMinutes', () => {
  it.each([
    [0.4, '0 min'],
    [59, '59 min'],
    [60, '1 h'],
    [65, '1 h 5 min'],
    [650, '10 h'],
    [4_320, '3 days'],
  ])('shows %d minutes as %s', (minutes, expected) => {
    expect(formatMinutes(minutes)).toBe(expected);
  });
});

describe('formatBefore', () => {
  it('says how long before the incident a change was made', () => {
    expect(formatBefore(9)).toBe('9 min before');
  });

  it('avoids "0 min before"', () => {
    expect(formatBefore(0.3)).toBe('just before');
  });
});

describe('listOf', () => {
  it('joins names the way a sentence would', () => {
    expect(listOf(['a'])).toBe('a');
    expect(listOf(['a', 'b'])).toBe('a and b');
    expect(listOf(['a', 'b', 'c'], 'or')).toBe('a, b or c');
  });
});
