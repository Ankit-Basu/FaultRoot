import { useMetrics } from '@/api/queries';
import { ChangeTypeIcon } from '@/components/ChangeTypeIcon';
import CountUp from '@/components/react-bits/CountUp';
import SpotlightCard from '@/components/react-bits/SpotlightCard';
import { Skeleton } from '@/components/ui/skeleton';
import { changeTypeLabel, formatMinutes } from '@/lib/format';
import { cn } from 'cn';

export function MetricsPanel() {
  const { data: metrics, error } = useMetrics();
  if (error) return <p className="text-destructive">The figures could not be loaded.</p>;
  if (!metrics) return <Skeleton className="h-96" />;

  const { confirmed, rankedFirst, byType } = metrics.rootCauses;
  const largest = Math.max(...byType.map(({ count }) => count));

  return (
    <section aria-labelledby="metrics-heading" className="space-y-6">
      <h2 id="metrics-heading" className="type-wide text-2xl font-bold">
        Last {metrics.days} days
      </h2>
      <SpotlightCard
        className="!rounded-2xl !p-6 text-primary-foreground dark:text-foreground"
        style={
          {
            '--spotlight-card-surface': 'var(--accuracy-surface)',
            '--spotlight-card-shadow': 'none',
          } as React.CSSProperties
        }
        spotlightColor="#f3b33d"
        intensity={0.5}
      >
        {confirmed === 0 ? (
          <p>
            Confirm a root cause when you resolve an incident, and this will show how often the
            first suspect was right.
          </p>
        ) : (
          <>
            <p className="type-wide text-5xl leading-none font-bold">
              <CountUp to={rankedFirst} duration={1} /> of {confirmed}
            </p>
            <p className="mt-2 text-lg leading-snug">
              confirmed causes were already the first suspect
            </p>
            <div aria-hidden className="mt-4 flex flex-wrap gap-2">
              {Array.from({ length: confirmed }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    'size-4 rounded-full border-2 border-marigold',
                    i < rankedFirst && 'bg-marigold',
                  )}
                />
              ))}
            </div>
          </>
        )}
      </SpotlightCard>
      <dl className="grid grid-cols-2 gap-6">
        <Average label="To acknowledge" minutes={metrics.meanMinutesToAcknowledge} />
        <Average label="To resolve" minutes={metrics.meanMinutesToResolve} />
      </dl>
      {byType.length > 0 && (
        <div>
          <h3 className="font-semibold">What caused them</h3>
          <dl className="mt-3 space-y-2.5">
            {byType.map(({ type, count }) => (
              <div key={type} className="grid grid-cols-[11rem_1fr_1.5rem] items-center gap-3">
                <dt className="flex items-center gap-2 text-[0.95rem]">
                  <ChangeTypeIcon type={type} className="size-4 shrink-0" />
                  {changeTypeLabel[type]}
                </dt>
                <dd className="col-start-3 row-start-1 text-right font-semibold tabular-nums">
                  {count}
                </dd>
                <span aria-hidden className="col-start-2 row-start-1">
                  <span
                    className="block h-2.5 rounded-r-sm bg-leaf"
                    style={{ width: `${(count / largest) * 100}%` }}
                  />
                </span>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}

function Average({ label, minutes }: { label: string; minutes: number | null }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-[0.95rem] text-muted-foreground">{label}, on average</dt>
      <dd className="type-wide text-3xl font-bold">
        {minutes === null ? 'No data' : formatMinutes(minutes)}
      </dd>
    </div>
  );
}
