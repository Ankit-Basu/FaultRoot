import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useChanges, useIncidents, useServices } from '@/api/queries';
import { changeTypes, type Change, type ChangeType, type Incident } from '@/api/types';
import { ChangeReference } from '@/components/ChangeReference';
import { ChangeTypeIcon } from '@/components/ChangeTypeIcon';
import { useOpenDialog } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState, ErrorState } from '@/components/PageState';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { MonthStrip } from '@/features/changes/MonthStrip';
import { useFetchCommits } from '@/features/changes/useFetchCommits';
import { isPublicDemo } from '@/lib/demo';
import { changeTypeLabel, formatDay, formatTime, incidentHeading } from '@/lib/format';
import { cn } from 'cn';

const ANY = 'any';

export function ChangesPage() {
  const openDialog = useOpenDialog();
  const [service, setService] = useState(ANY);
  const [type, setType] = useState<ChangeType | typeof ANY>(ANY);
  const { data: services = [] } = useServices();
  const changes = useChanges({
    ...(service !== ANY && { service }),
    ...(type !== ANY && { type }),
  });
  const fetchCommits = useFetchCommits();
  const canFetch = !isPublicDemo() && services.some(({ repository }) => repository);
  const isFiltered = service !== ANY || type !== ANY;

  const { data: incidents = [] } = useIncidents();
  const causedBy = new Map(
    incidents.flatMap((i) => (i.rootCause ? [[i.rootCause.changeId, i] as const] : [])),
  );

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        <PageHeader
          title="Changes"
          description="What broke is above the ground, and what changed is below it. Confirmed causes are gold."
        >
          <div className="flex flex-wrap gap-3">
            {canFetch && (
              <Button
                size="lg"
                variant="secondary"
                disabled={fetchCommits.isPending}
                onClick={() => fetchCommits.mutate(undefined)}
              >
                {fetchCommits.isPending ? 'Asking GitHub' : 'Get latest commits'}
              </Button>
            )}
            <Button size="lg" onClick={() => openDialog('change')}>
              Record a change
            </Button>
          </div>
        </PageHeader>
      </div>

      <MonthStrip changes={changes.data ?? []} incidents={incidents} causedBy={causedBy} />

      <div className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6">
        <div className="flex flex-wrap gap-3">
          <Select value={service} onValueChange={setService}>
            <SelectTrigger aria-label="Service" className="w-48 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Every service</SelectItem>
              {services.map(({ id, name }) => (
                <SelectItem key={id} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={type} onValueChange={(value) => setType(value as ChangeType)}>
            <SelectTrigger aria-label="Kind of change" className="w-52 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Every kind of change</SelectItem>
              {changeTypes.map((option) => (
                <SelectItem key={option} value={option}>
                  {changeTypeLabel[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="mt-8">
          {changes.error && (
            <ErrorState error={changes.error} onRetry={() => void changes.refetch()} />
          )}
          {changes.isPending && <Skeleton className="h-96" />}
          {changes.data?.length === 0 && (
            <EmptyState title={isFiltered ? 'No changes match' : 'No changes yet'}>
              {isFiltered
                ? 'Try another service or kind of change.'
                : 'Record one here, link a service to its GitHub repository, or send them from your pipeline.'}
            </EmptyState>
          )}
          {changes.data && <ChangeLog changes={changes.data} causedBy={causedBy} />}
        </div>
      </div>
    </>
  );
}

interface LogProps {
  changes: Change[];
  causedBy: Map<string, Incident>;
}

function ChangeLog({ changes, causedBy }: LogProps) {
  // Not the :target style, because browsers do not update it for links that the router handles.
  const { hash } = useLocation();
  const days = Map.groupBy(changes, ({ occurredAt }) => formatDay(occurredAt));
  return (
    <div className="space-y-8">
      {[...days].map(([day, entries]) => (
        <section key={day} className="grid gap-x-8 gap-y-3 lg:grid-cols-[13rem_1fr]">
          <h2 className="text-lg font-semibold lg:sticky lg:top-24 lg:self-start lg:pt-4">{day}</h2>
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card/60">
            {entries.map((change) => (
              <ChangeRow
                key={change.id}
                change={change}
                caused={causedBy.get(change.id)}
                isChosen={hash === `#${change.id}`}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

interface RowProps {
  change: Change;
  caused: Incident | undefined;
  /** The address points at this change. */
  isChosen: boolean;
}

function ChangeRow({ change, caused, isChosen }: RowProps) {
  return (
    <li
      id={change.id}
      aria-current={isChosen || undefined}
      className="grid scroll-mt-28 grid-cols-[auto_1fr] items-center gap-x-4 px-4 py-3.5 transition-colors duration-700 aria-[current]:bg-marigold/20 sm:grid-cols-[auto_1fr_auto]"
    >
      <span
        className={cn(
          'grid size-10 place-items-center rounded-xl',
          caused
            ? 'bg-marigold text-marigold-foreground'
            : 'bg-secondary text-secondary-foreground',
        )}
      >
        <ChangeTypeIcon type={change.type} className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold">{change.summary}</p>
        <p className="text-[0.95rem] text-muted-foreground">
          {changeTypeLabel[change.type]} by {change.author}
          {change.reference && change.reference !== change.summary && (
            <>
              , <ChangeReference change={change} />
            </>
          )}
        </p>
        {caused && (
          <p className="text-[0.95rem]">
            Caused{' '}
            <Link
              to={`/incidents/${caused.id}`}
              viewTransition
              className="font-medium underline decoration-marigold decoration-2 underline-offset-3"
            >
              {incidentHeading(caused)}
            </Link>
          </p>
        )}
      </div>
      <p className="col-start-2 leading-tight sm:col-start-3 sm:text-right">
        <span className="font-medium">{change.service.name}</span>
        <time
          dateTime={change.occurredAt}
          className="text-sm text-muted-foreground tabular-nums max-sm:ml-2 sm:block"
        >
          {formatTime(change.occurredAt)}
        </time>
      </p>
    </li>
  );
}
