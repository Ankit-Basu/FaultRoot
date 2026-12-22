import { useState } from 'react';
import { useChanges, useServices } from '@/api/queries';
import { changeTypes, type Change, type ChangeType } from '@/api/types';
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
import { changeTypeLabel, formatDay, formatTime } from '@/lib/format';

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
  const isFiltered = service !== ANY || type !== ANY;

  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 pb-16 sm:px-6">
      <PageHeader
        title="Changes"
        description="Everything that could break something. When an incident opens, these are the suspects."
      >
        <Button size="lg" onClick={() => openDialog('change')}>
          Record a change
        </Button>
      </PageHeader>

      <div className="mt-8 flex flex-wrap gap-3">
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
              : 'Record one here, or send them from your pipeline to POST /api/changes.'}
          </EmptyState>
        )}
        {changes.data && <ChangeLog changes={changes.data} />}
      </div>
    </div>
  );
}

function ChangeLog({ changes }: { changes: Change[] }) {
  const days = Map.groupBy(changes, ({ occurredAt }) => formatDay(occurredAt));
  return (
    <div className="space-y-9">
      {[...days].map(([day, entries]) => (
        <section key={day}>
          <h2 className="text-lg font-semibold">{day}</h2>
          <ul className="mt-3 divide-y rounded-2xl border bg-card/60">
            {entries.map((change) => (
              <li
                key={change.id}
                className="grid grid-cols-[auto_1fr] items-center gap-x-4 px-4 py-3.5 sm:grid-cols-[auto_1fr_auto]"
              >
                <ChangeTypeIcon type={change.type} />
                <div className="min-w-0">
                  <p className="font-semibold">{change.summary}</p>
                  <p className="text-[0.95rem] text-muted-foreground">
                    {changeTypeLabel[change.type]} by {change.author}
                    {change.reference && change.reference !== change.summary && (
                      <>, {change.reference}</>
                    )}
                  </p>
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
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
