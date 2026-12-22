import type { ReachedService } from './graph.js';
import {
  MAX_DEPTH,
  PROXIMITY_POINTS,
  RECENCY_HALF_LIFE_MINUTES,
  RECENCY_POINTS,
  TYPE_POINTS,
  type ChangeType,
} from './settings.js';
import { isInWindow } from './window.js';

export interface CandidateChange {
  id: string;
  serviceId: string;
  type: ChangeType;
  occurredAt: Date;
}

export interface Suspect {
  changeId: string;
  /** 0 to 100. It orders suspects against each other; it is not a probability. */
  score: number;
  breakdown: { recency: number; proximity: number; type: number };
  minutesBefore: number;
  distance: number;
  path: string[];
}

interface RankInput {
  startedAt: Date;
  /** The failing service and its dependencies, from `walkDependencies`. */
  reached: ReachedService[];
  changes: CandidateChange[];
}

/** Orders the changes that could have caused an incident, most likely first. */
export function rankSuspects({ startedAt, reached, changes }: RankInput): Suspect[] {
  const inScope = new Map(
    reached.filter((service) => service.distance <= MAX_DEPTH).map((s) => [s.id, s]),
  );

  return changes
    .flatMap((change) => {
      const service = inScope.get(change.serviceId);
      if (!service || !isInWindow(change.occurredAt, startedAt)) return [];
      return [scoreChange(change, service, startedAt)];
    })
    .sort((a, b) => b.score - a.score || a.minutesBefore - b.minutesBefore);
}

function scoreChange(change: CandidateChange, service: ReachedService, startedAt: Date): Suspect {
  const minutesBefore = (startedAt.getTime() - change.occurredAt.getTime()) / 60_000;

  // Each part is rounded before adding, so the parts a person sees always sum to the score.
  const breakdown = {
    recency: Math.round(RECENCY_POINTS * 0.5 ** (minutesBefore / RECENCY_HALF_LIFE_MINUTES)),
    proximity: Math.round(PROXIMITY_POINTS / (1 + service.distance)),
    type: TYPE_POINTS[change.type],
  };

  return {
    changeId: change.id,
    score: breakdown.recency + breakdown.proximity + breakdown.type,
    breakdown,
    minutesBefore: Math.round(minutesBefore),
    distance: service.distance,
    path: service.path,
  };
}
