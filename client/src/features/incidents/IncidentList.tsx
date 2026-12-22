import { BellRingIcon, CheckIcon, ChevronRightIcon, UserCheckIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { Incident } from '@/api/types';
import { ChangeTypeIcon } from '@/components/ChangeTypeIcon';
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
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card/60">
            {shown.map((incident) => (
              <IncidentRow key={incident.id} incident={incident} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

const STATUS_ICONS = { open: BellRingIcon, acknowledged: UserCheckIcon, resolved: CheckIcon };

function IncidentRow({ incident }: { incident: Incident }) {
  const { rootCause, status } = incident;
  const Icon = STATUS_ICONS[status];
  return (
    <li>
      <Link
        to={`/incidents/${incident.id}`}
        viewTransition
        className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 px-4 py-3.5 -outline-offset-3 transition-colors hover:bg-accent/60"
      >
        <span
          aria-hidden
          className={cn(
            'grid size-10 place-items-center self-start rounded-xl',
            status === 'resolved' && 'bg-secondary text-secondary-foreground',
            status !== 'resolved' && 'border-2 border-destructive text-destructive',
            status !== 'resolved' &&
              incident.severity === 'critical' &&
              'bg-destructive text-destructive-foreground',
          )}
        >
          <Icon className="size-5" strokeWidth={1.9} />
        </span>
        <span className="min-w-0">
          <span className="block font-semibold group-hover:underline">
            {incident.title} on {incident.service.name}
          </span>
          <span className="block text-[0.95rem] text-muted-foreground">
            {describeState(incident)}
          </span>
          {rootCause && (
            <span className="flex items-start gap-1.5 text-[0.95rem]">
              <ChangeTypeIcon type={rootCause.type} className="mt-1 size-4 shrink-0" />
              Caused by {rootCause.summary} on {rootCause.serviceName}
            </span>
          )}
        </span>
        <span className="flex items-center gap-1.5 text-sm whitespace-nowrap text-muted-foreground">
          {timeAgo(incident.startedAt)}
          <ChevronRightIcon
            aria-hidden
            className="size-4 transition-transform group-hover:translate-x-1 max-sm:hidden"
          />
        </span>
      </Link>
    </li>
  );
}
