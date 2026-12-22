/**
 * The scale of the "day before" chart. Positions run from 0, the start of the window, to 1, the
 * moment it broke. Likely causes crowd into the last hour or two, so that part gets more room.
 */

export const positionOf = (minutesBefore: number, windowMinutes: number) =>
  1 - Math.sqrt(minutesBefore / windowMinutes);

export const minutesAt = (position: number, windowMinutes: number) =>
  windowMinutes * (1 - position) ** 2;

export const MAX_TIMING_POINTS = 50;
const HALF_LIFE_MINUTES = 60;

/** The rule the server scores timing with, in `server/src/domain/suspects.ts`, before rounding. */
export const timingPoints = (minutesBefore: number) =>
  MAX_TIMING_POINTS * 0.5 ** (minutesBefore / HALF_LIFE_MINUTES);
