/** The shapes the API returns. Dates arrive as ISO 8601 strings. */

export const changeTypes = [
  'deploy',
  'config',
  'migration',
  'infrastructure',
  'feature_flag',
] as const;
export type ChangeType = (typeof changeTypes)[number];
export type Severity = 'warning' | 'critical';
export type IncidentStatus = 'open' | 'acknowledged' | 'resolved';
export type CoverageStatus = 'changed' | 'quiet' | 'unknown' | 'out_of_scope';

export interface Service {
  id: string;
  name: string;
  owner: string;
  dependsOn: string[];
  /** On GitHub, as "owner/name". */
  repository: string | null;
  /** Visited every minute, to notice when the service stops answering. */
  address: string | null;
  /** Null until the address has been visited. */
  lastCheck: { ok: boolean; at: string; message: string } | null;
}

export interface Change {
  id: string;
  service: { id: string; name: string };
  type: ChangeType;
  summary: string;
  author: string;
  reference: string | null;
  /** The commit's page on GitHub, if the change was imported from there. */
  url: string | null;
  occurredAt: string;
}

export interface TimelineEntry {
  at: string;
  kind: 'opened' | 'acknowledged' | 'note' | 'resolved';
  actor: string;
  message: string;
}

export interface Incident {
  id: string;
  reference: string;
  service: { id: string; name: string };
  title: string;
  message: string;
  severity: Severity;
  status: IncidentStatus;
  alertCount: number;
  startedAt: string;
  lastAlertAt: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
  resolution: string | null;
  rootCause: {
    changeId: string;
    summary: string;
    type: ChangeType;
    author: string;
    serviceName: string;
    minutesBefore: number;
    path: string[];
    rank: number | null;
  } | null;
  timeline: TimelineEntry[];
}

export interface Suspect {
  change: Change;
  score: number;
  breakdown: { recency: number; proximity: number; type: number };
  minutesBefore: number;
  distance: number;
  path: string[];
}

export interface ServiceSummary {
  id: string;
  name: string;
  owner: string;
}

export interface Coverage {
  service: ServiceSummary;
  distance: number;
  status: CoverageStatus;
}

export interface Investigation {
  window: { from: string; to: string };
  suspects: Suspect[];
  coverage: Coverage[];
  affected: { service: ServiceSummary; distance: number }[];
  links: { from: string; to: string }[];
}

export interface Metrics {
  days: number;
  active: number;
  resolved: number;
  meanMinutesToAcknowledge: number | null;
  meanMinutesToResolve: number | null;
  rootCauses: {
    confirmed: number;
    rankedFirst: number;
    byType: { type: ChangeType; count: number }[];
  };
}
