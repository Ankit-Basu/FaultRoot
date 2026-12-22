import type { ReachedService } from './graph.js';
import { MAX_DEPTH } from './settings.js';
import { isInWindow } from './window.js';

/**
 * What we can honestly say about a service's recent changes:
 * - changed: it changed inside the lookback window
 * - quiet: it reports its changes, and there were none in the window
 * - unknown: it was not reporting changes yet, so silence proves nothing
 * - out_of_scope: it is too many hops away to have been checked
 */
export type CoverageStatus = 'changed' | 'quiet' | 'unknown' | 'out_of_scope';

export interface Coverage {
  serviceId: string;
  distance: number;
  status: CoverageStatus;
}

interface CoverageInput {
  startedAt: Date;
  reached: ReachedService[];
  changes: { serviceId: string; occurredAt: Date }[];
  /** When each service recorded its first ever change. Absent if it never has. */
  firstChangeAt: Map<string, Date>;
}

export function describeCoverage(input: CoverageInput): Coverage[] {
  const { startedAt, reached, changes, firstChangeAt } = input;
  const changed = new Set(
    changes.filter((c) => isInWindow(c.occurredAt, startedAt)).map((c) => c.serviceId),
  );

  const statusOf = ({ id, distance }: ReachedService): CoverageStatus => {
    if (distance > MAX_DEPTH) return 'out_of_scope';
    if (changed.has(id)) return 'changed';
    const reportingSince = firstChangeAt.get(id);
    return reportingSince && reportingSince <= startedAt ? 'quiet' : 'unknown';
  };

  return reached.map((service) => ({
    serviceId: service.id,
    distance: service.distance,
    status: statusOf(service),
  }));
}
