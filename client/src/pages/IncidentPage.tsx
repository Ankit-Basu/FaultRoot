import { ArrowLeftIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useIncident, useInvestigation } from '@/api/queries';
import type { Incident, Investigation, Suspect } from '@/api/types';
import { ErrorState } from '@/components/PageState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AcknowledgeButton } from '@/features/incidents/AcknowledgeButton';
import { Postmortem } from '@/features/incidents/Postmortem';
import { ResolveDialog } from '@/features/incidents/ResolveDialog';
import { Timeline } from '@/features/incidents/Timeline';
import { CoverageSummary } from '@/features/investigation/CoverageSummary';
import { InvestigationView } from '@/features/investigation/InvestigationView';
import { SuspectList } from '@/features/investigation/SuspectList';
import { describeState, incidentHeading, plural } from '@/lib/format';

export function IncidentPage() {
  const { id = '' } = useParams();
  const incident = useIncident(id);
  const investigation = useInvestigation(id);
  const error = incident.error ?? investigation.error;

  if (error) {
    const retry = () => {
      void incident.refetch();
      void investigation.refetch();
    };
    return <ErrorState error={error} onRetry={retry} />;
  }
  if (!incident.data || !investigation.data) {
    return (
      <div aria-busy="true" aria-label="Loading incident" className="pt-24">
        <Skeleton className="h-[36rem] rounded-none" />
      </div>
    );
  }
  // The key resets the chosen suspect when moving from one incident to another.
  return <IncidentDetails key={id} incident={incident.data} investigation={investigation.data} />;
}

interface DetailsProps {
  incident: Incident;
  investigation: Investigation;
}

function IncidentDetails({ incident, investigation }: DetailsProps) {
  const { suspects } = investigation;
  const isResolved = incident.status === 'resolved';
  const confirmedId = incident.rootCause?.changeId;

  const [selectedId, setSelectedId] = useState(confirmedId ?? suspects[0]?.change.id);
  const [resolvingWith, setResolvingWith] = useState<{ causeId: string | null } | null>(null);
  const selected = suspects.find(({ change }) => change.id === selectedId);
  const select = (suspect: Suspect) => setSelectedId(suspect.change.id);

  return (
    <>
      <title>{`${incidentHeading(incident)} | FaultRoot`}</title>
      <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-x-8 gap-y-5 px-4 pt-8 pb-2 sm:px-6">
        <div className="min-w-0">
          <Link
            to="/"
            viewTransition
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftIcon aria-hidden className="size-4" /> All incidents
          </Link>
          <h1 className="type-wide mt-3 text-3xl leading-tight font-extrabold sm:text-5xl">
            {incidentHeading(incident)}
          </h1>
          <p className="mt-2 max-w-3xl text-lg text-muted-foreground">
            {describeState(incident)}. {plural(incident.alertCount, 'alert')} received.
            {incident.message && ` ${incident.message}.`}
          </p>
        </div>
        {!isResolved && (
          <div className="flex gap-2.5">
            <AcknowledgeButton incident={incident} />
            <Button
              size="lg"
              onClick={() => setResolvingWith({ causeId: selected?.change.id ?? null })}
            >
              Resolve
            </Button>
          </div>
        )}
      </div>

      <InvestigationView
        incident={incident}
        investigation={investigation}
        selected={selected}
        onSelect={select}
        showDayBefore
      >
        <SuspectList
          investigation={investigation}
          selected={selected}
          onSelect={select}
          {...(!isResolved && {
            onConfirm: ({ change }: Suspect) => setResolvingWith({ causeId: change.id }),
          })}
        />
      </InvestigationView>

      <div className="mx-auto grid max-w-7xl gap-x-16 gap-y-12 px-4 py-14 sm:px-6 lg:grid-cols-2">
        {isResolved ? (
          <Postmortem incident={incident} />
        ) : (
          <CoverageSummary investigation={investigation} />
        )}
        <div className="space-y-12">
          <Timeline incident={incident} />
          {isResolved && <CoverageSummary investigation={investigation} />}
        </div>
      </div>

      <ResolveDialog
        incidentId={incident.id}
        suspects={suspects}
        initialCauseId={resolvingWith?.causeId ?? null}
        open={resolvingWith !== null}
        onOpenChange={(open) => !open && setResolvingWith(null)}
      />
    </>
  );
}
