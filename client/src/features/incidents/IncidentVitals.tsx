import type { Incident, Investigation } from '@/api/types';
import { useNow } from '@/hooks/useNow';
import { formatClock, plural } from '@/lib/format';

interface Props {
  incident: Incident;
  investigation: Investigation;
}

/** What someone joining late asks first: how long, who owns it, how far it has spread. */
export function IncidentVitals({ incident, investigation }: Props) {
  const failing = investigation.coverage.find(({ distance }) => distance === 0);
  return (
    <div className="glass rounded-2xl px-6 py-5">
      <p className="type-wide text-5xl leading-none font-extrabold tabular-nums">
        {incident.resolvedAt ? (
          clockBetween(incident.startedAt, Date.parse(incident.resolvedAt))
        ) : (
          <RunningClock since={incident.startedAt} />
        )}
      </p>
      <p className="mt-1.5 text-muted-foreground">
        {incident.resolvedAt ? 'from the first alert to the fix' : 'since it started failing'}
      </p>
      <dl className="mt-4 grid grid-cols-[1.2fr_1fr] gap-4">
        <div>
          <dt className="text-sm text-muted-foreground">Owned by</dt>
          <dd className="truncate font-semibold">{failing?.service.owner}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Also affects</dt>
          <dd className="font-semibold">{plural(investigation.affected.length, 'service')}</dd>
        </div>
      </dl>
    </div>
  );
}

const clockBetween = (from: string, to: number) => formatClock((to - Date.parse(from)) / 1_000);

/** On its own so that only the digits render again each second. */
function RunningClock({ since }: { since: string }) {
  return <time dateTime={since}>{clockBetween(since, useNow())}</time>;
}
