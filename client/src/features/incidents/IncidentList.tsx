import { useState } from 'react';
import { Link } from 'react-router';
import type { Incident } from '@/api/types';
import { EmptyState } from '@/components/PageState';
import { describeState, timeAgo } from '@/lib/format';
import { cn } from 'cn';

const FILTERS = {
  all: { label: 'All', matches: () => true },
  active: { label: 'Active', matches: (i: Incident) => i.status !== 'resolved' },
  resolved: { label: 'Resolved', matches: (i: Incident) => i.status === 'resolved' },
} satisfies Record<string, { label: string; matches: (incident: Incident) => boolean }>;
type Filter = keyof typeof FILTERS;

const EMPTY: Record<Filter, { title: string; advice: string }> = {
  all: { title: 'No incidents yet', advice: 'The first alert to arrive opens one.' },
  active: {
    title: 'Nothing is broken',
    advice: 'New incidents appear here when an alert arrives.',
  },
  resolved: {
    title: 'Nothing resolved yet',
    advice: 'Incidents move here once someone resolves them.',
  },
};

export function IncidentList({ incidents }: { incidents: Incident[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const shown = incidents.filter(FILTERS[filter].matches);

  return (
    <section aria-labelledby="incidents-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="incidents-heading" className="type-wide text-2xl font-bold">
          Incidents
        </h2>
        <div role="group" aria-label="Show" className="flex rounded-md bg-secondary p-1">
          {(Object.keys(FILTERS) as Filter[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={cn(
                'rounded-sm px-3 py-1 text-sm font-medium transition-colors',
                filter === key
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {FILTERS[key].label} ({incidents.filter(FILTERS[key].matches).length})
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4">
        {shown.length === 0 ? (
          <EmptyState title={EMPTY[filter].title}>{EMPTY[filter].advice}</EmptyState>
        ) : (
          <ul className="divide-y border-y">
            {shown.map((incident) => (
              <IncidentRow key={incident.id} incident={incident} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function IncidentRow({ incident }: { incident: Incident }) {
  const { rootCause } = incident;
  return (
    <li>
      <Link
        to={`/incidents/${incident.id}`}
        viewTransition
        className="group grid grid-cols-[auto_1fr_auto] items-start gap-x-4 px-2 py-4 transition-colors hover:bg-accent/60 rounded-lg"
      >
        <span
          aria-hidden
          className={cn(
            'mt-1.5 size-3.5 rounded-full border-[3px]',
            incident.status === 'resolved' && 'border-leaf bg-leaf',
            incident.status !== 'resolved' && 'border-destructive',
            incident.status !== 'resolved' && incident.severity === 'critical' && 'bg-destructive',
          )}
        />
        <span className="min-w-0">
          <span className="block font-semibold group-hover:underline">
            {incident.title} on {incident.service.name}
          </span>
          <span className="block text-[0.95rem] text-muted-foreground">
            {describeState(incident)}
          </span>
          {rootCause && (
            <span className="block text-[0.95rem] text-muted-foreground">
              Caused by {rootCause.summary} ({rootCause.serviceName})
            </span>
          )}
        </span>
        <span className="pt-0.5 text-sm whitespace-nowrap text-muted-foreground">
          {timeAgo(incident.startedAt)}
        </span>
      </Link>
    </li>
  );
}
