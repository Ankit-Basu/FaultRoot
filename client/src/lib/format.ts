import type { ChangeType, CoverageStatus, Incident } from '@/api/types';

/** "4 min", "1 h 5 min", "3 days". Rounded more coarsely as the time gets longer. */
export function formatMinutes(total: number): string {
  const minutes = Math.max(0, Math.round(total));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.round(hours / 24)} days`;
  const rest = minutes % 60;
  return rest === 0 || hours >= 10 ? `${hours} h` : `${hours} h ${rest} min`;
}

export const formatBefore = (minutes: number) =>
  minutes < 1 ? 'just before' : `${formatMinutes(minutes)} before`;

/** A running clock: "17:42", "1:05:09". From two days on, only the days. */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3_600);
  if (hours >= 48) return `${Math.round(hours / 24)} days`;
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  const minutes = Math.floor(seconds / 60) % 60;
  return hours > 0
    ? `${hours}:${twoDigits(minutes)}:${twoDigits(seconds % 60)}`
    : `${minutes}:${twoDigits(seconds % 60)}`;
}

export const minutesBetween = (from: string, to: string | number = Date.now()) =>
  (new Date(to).getTime() - new Date(from).getTime()) / 60_000;

export const timeAgo = (date: string) => {
  const minutes = minutesBetween(date);
  return minutes < 1 ? 'just now' : `${formatMinutes(minutes)} ago`;
};

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** "a", "a and b", "a, b and c". */
export const listOf = (names: string[], word: 'and' | 'or' = 'and') =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${word} ${names.at(-1)}`;

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const time = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const day = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

export const formatDateTime = (date: string) => dateTime.format(new Date(date));
export const formatTime = (date: string) => time.format(new Date(date));
export const formatDay = (date: string) => day.format(new Date(date));

export const changeTypeLabel: Record<ChangeType, string> = {
  deploy: 'Deploy',
  config: 'Config change',
  migration: 'Database migration',
  infrastructure: 'Infrastructure change',
  feature_flag: 'Feature flag',
};

export const coverageLabel: Record<CoverageStatus, string> = {
  changed: 'Changed',
  quiet: 'No changes',
  unknown: 'No history',
  out_of_scope: 'Not checked',
};

export const incidentHeading = (incident: Incident) =>
  `${incident.title} on ${incident.service.name}`;

/** "Critical, open for 14 min" or "Critical, resolved in 34 min". */
export function describeState(incident: Incident): string {
  const severity = incident.severity === 'critical' ? 'Critical' : 'Warning';
  if (incident.resolvedAt) {
    const duration = formatMinutes(minutesBetween(incident.startedAt, incident.resolvedAt));
    return `${severity}, resolved in ${duration}`;
  }
  const duration = formatMinutes(minutesBetween(incident.startedAt));
  return incident.acknowledgedBy
    ? `${severity}, open for ${duration}, ${incident.acknowledgedBy} is on it`
    : `${severity}, open for ${duration}`;
}
