import type { PipelineStage } from 'mongoose';
import type { ChangeType } from '../domain/settings.js';
import { IncidentModel } from '../models/incident.js';

interface Totals {
  resolved: number;
  acknowledgeMs: number | null;
  resolveMs: number | null;
  confirmed: number;
  rankedFirst: number;
}

/** Averages are null when there is nothing to average: "no data" must not read as "instant". */
export async function getMetrics(days: number) {
  const since = new Date(Date.now() - days * 24 * 3_600_000);
  const resolvedInPeriod: PipelineStage.Match = {
    $match: { status: 'resolved', startedAt: { $gte: since } },
  };

  const [active, [totals], byType] = await Promise.all([
    IncidentModel.countDocuments({ status: { $in: ['open', 'acknowledged'] } }),
    IncidentModel.aggregate<Totals>([
      resolvedInPeriod,
      {
        $group: {
          _id: null,
          resolved: { $sum: 1 },
          acknowledgeMs: { $avg: { $subtract: ['$acknowledgedAt', '$startedAt'] } },
          resolveMs: { $avg: { $subtract: ['$resolvedAt', '$startedAt'] } },
          confirmed: { $sum: { $cond: [{ $ifNull: ['$rootCause', false] }, 1, 0] } },
          rankedFirst: { $sum: { $cond: [{ $eq: ['$rootCause.rank', 1] }, 1, 0] } },
        },
      },
    ]),
    IncidentModel.aggregate<{ type: ChangeType; count: number }>([
      resolvedInPeriod,
      { $match: { rootCause: { $ne: null } } },
      { $group: { _id: '$rootCause.type', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $project: { _id: 0, type: '$_id', count: 1 } },
    ]),
  ]);

  return {
    days,
    active,
    resolved: totals?.resolved ?? 0,
    meanMinutesToAcknowledge: toMinutes(totals?.acknowledgeMs),
    meanMinutesToResolve: toMinutes(totals?.resolveMs),
    rootCauses: {
      confirmed: totals?.confirmed ?? 0,
      rankedFirst: totals?.rankedFirst ?? 0,
      byType,
    },
  };
}

const toMinutes = (ms: number | null | undefined) =>
  ms == null ? null : Math.round(ms / 6_000) / 10;
