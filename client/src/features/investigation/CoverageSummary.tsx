import type { CoverageStatus, Investigation } from '@/api/types';
import { formatDateTime } from '@/lib/format';
import { cn } from 'cn';

const EXPLANATIONS: { status: CoverageStatus; title: string; meaning: string; dot: string }[] = [
  {
    status: 'changed',
    title: 'Changed',
    meaning: 'Their changes are ranked above.',
    dot: 'bg-marigold',
  },
  {
    status: 'quiet',
    title: 'No changes',
    meaning: 'They report their changes, and there were none.',
    dot: 'bg-muted-foreground',
  },
  {
    status: 'unknown',
    title: 'No history',
    meaning: 'They have never reported a change, so they cannot be ruled out.',
    dot: 'border-2 border-dashed border-muted-foreground',
  },
  {
    status: 'out_of_scope',
    title: 'Not checked',
    meaning: 'They are more than three steps away.',
    dot: 'border-2 border-muted-foreground',
  },
];

/** Keeps "nothing changed" apart from "we do not know", which look the same in a plain list. */
export function CoverageSummary({ investigation }: { investigation: Investigation }) {
  const { coverage, window } = investigation;
  const groups = EXPLANATIONS.map((group) => ({
    ...group,
    services: coverage.filter(({ status }) => status === group.status),
  })).filter(({ services }) => services.length > 0);

  return (
    <section aria-labelledby="coverage-heading">
      <h2 id="coverage-heading" className="type-wide text-2xl font-bold">
        How much we could check
      </h2>
      <p className="mt-1 text-muted-foreground">
        Changes from {formatDateTime(window.from)} to {formatDateTime(window.to)}.
      </p>
      <dl className="mt-5 space-y-5">
        {groups.map(({ status, title, meaning, dot, services }) => (
          <div key={status} className="relative pl-7.5">
            <dt className="font-semibold">
              <span
                aria-hidden
                className={cn('absolute top-1.5 left-0 size-3.5 rounded-full', dot)}
              />
              {title} ({services.length})
            </dt>
            <dd>
              {services.map(({ service }) => service.name).join(', ')}
              <span className="block text-[0.95rem] text-muted-foreground">{meaning}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
