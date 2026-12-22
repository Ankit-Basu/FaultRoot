import { LOOKBACK_HOURS } from './settings.js';

/** The period before an incident in which a change could plausibly have caused it. */
export function lookbackWindow(startedAt: Date) {
  return { from: new Date(startedAt.getTime() - LOOKBACK_HOURS * 3_600_000), to: startedAt };
}

export function isInWindow(date: Date, startedAt: Date): boolean {
  const { from, to } = lookbackWindow(startedAt);
  return date >= from && date <= to;
}
