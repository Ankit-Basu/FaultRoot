import { ArrowDownIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useIncidents, useInvestigation } from '@/api/queries';
import type { Incident, Suspect } from '@/api/types';
import { useOpenDialog } from '@/components/layout/AppShell';
import { ErrorState } from '@/components/PageState';
import SplitText from '@/components/react-bits/SplitText';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { IncidentList } from '@/features/incidents/IncidentList';
import { MetricsPanel } from '@/features/incidents/MetricsPanel';
import { LiveChecks } from '@/features/services/LiveChecks';
import { InvestigationView } from '@/features/investigation/InvestigationView';
import { changeTypeLabel, describeState, formatBefore, incidentHeading } from '@/lib/format';

const HEADLINE = 'type-wide text-4xl leading-[1.05] font-extrabold sm:text-6xl';

/** Critical before warning, unclaimed before acknowledged, then the longest running. */
function mostUrgent(incidents: Incident[]): Incident | undefined {
  const urgency = (i: Incident) =>
    (i.severity === 'critical' ? 2 : 0) + (i.status === 'open' ? 1 : 0);
  return incidents
    .filter(({ status }) => status !== 'resolved')
    .toSorted((a, b) => urgency(b) - urgency(a) || a.startedAt.localeCompare(b.startedAt))[0];
}

export function OverviewPage() {
  const incidents = useIncidents();
  if (incidents.error) {
    return <ErrorState error={incidents.error} onRetry={() => void incidents.refetch()} />;
  }
  if (!incidents.data) return <OverviewSkeleton />;

  const urgent = mostUrgent(incidents.data);
  const active = incidents.data.filter(({ status }) => status !== 'resolved').length;

  return (
    <>
      <title>FaultRoot</title>
      {urgent ? <UrgentIncident incident={urgent} active={active} /> : <AllQuiet />}
      <div className="mx-auto grid max-w-7xl gap-x-16 gap-y-12 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <IncidentList incidents={incidents.data} />
        <div className="space-y-12">
          <LiveChecks />
          <MetricsPanel />
        </div>
      </div>
    </>
  );
}

function UrgentIncident({ incident, active }: { incident: Incident; active: number }) {
  const { data: investigation, error, refetch } = useInvestigation(incident.id);
  const [chosen, setChosen] = useState<Suspect>();
  const suspect = chosen ?? investigation?.suspects[0];

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-4 sm:px-6 sm:pt-16">
        <SplitText
          tag="h1"
          text={
            active === 1
              ? 'Something broke. What changed?'
              : `${active} things broke. What changed?`
          }
          splitType="words"
          effect="rise"
          trigger="load"
          delay={60}
          textAlign="left"
          className={HEADLINE}
        />
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          Most urgent:{' '}
          <Link
            to={`/incidents/${incident.id}`}
            viewTransition
            className="font-semibold text-foreground underline decoration-2 underline-offset-4 hover:decoration-marigold"
          >
            {incidentHeading(incident)}
          </Link>
          . {describeState(incident)}.
        </p>
      </div>
      {error && <ErrorState error={error} onRetry={() => void refetch()} />}
      {!error && !investigation && <Skeleton className="h-[30rem] rounded-none" />}
      {investigation && (
        <InvestigationView
          incident={incident}
          investigation={investigation}
          selected={suspect}
          onSelect={setChosen}
        >
          {suspect ? (
            <TopSuspect incident={incident} suspect={suspect} isFirst={chosen === undefined} />
          ) : (
            <NoSuspect incident={incident} />
          )}
        </InvestigationView>
      )}
    </>
  );
}

function TopSuspect(props: { incident: Incident; suspect: Suspect; isFirst: boolean }) {
  const { incident, suspect, isFirst } = props;
  const { change, minutesBefore } = suspect;
  return (
    <div>
      <h2 className="text-lg text-soil-muted">
        {isFirst ? 'Most likely cause' : 'Another possible cause'}
      </h2>
      <p className="type-wide mt-1 text-3xl leading-tight font-bold text-marigold">
        {change.summary}
      </p>
      <p className="mt-3 text-lg leading-snug">
        {changeTypeLabel[change.type]} on {change.service.name} by {change.author},{' '}
        {formatBefore(minutesBefore)} {incident.service.name} started failing.
      </p>
      <InvestigateLink incident={incident} />
    </div>
  );
}

function NoSuspect({ incident }: { incident: Incident }) {
  return (
    <div>
      <p className="type-wide text-2xl leading-tight font-bold">No recorded change explains this</p>
      <p className="mt-3 text-soil-muted">
        Nothing was recorded on {incident.service.name} or what it relies on in the 24 hours before.
      </p>
      <InvestigateLink incident={incident} />
    </div>
  );
}

function InvestigateLink({ incident }: { incident: Incident }) {
  return (
    <Button
      asChild
      size="lg"
      className="mt-6 bg-marigold text-base font-semibold text-marigold-foreground hover:bg-marigold/90"
    >
      <Link to={`/incidents/${incident.id}`} viewTransition>
        Investigate
      </Link>
    </Button>
  );
}

function AllQuiet() {
  const openDialog = useOpenDialog();
  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 pb-6 sm:px-6 sm:pt-16">
      <SplitText
        tag="h1"
        text="Nothing is broken"
        splitType="words"
        effect="rise"
        trigger="load"
        textAlign="left"
        className={HEADLINE}
      />
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
        When an alert arrives, FaultRoot ranks the recent changes that could have caused it. Send a
        test alert to see how that works.
      </p>
      <Button size="lg" className="mt-6 text-base" onClick={() => openDialog('alert')}>
        <ArrowDownIcon /> Send a test alert
      </Button>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading incidents">
      <div className="mx-auto max-w-7xl space-y-4 px-4 pt-16 pb-6 sm:px-6">
        <Skeleton className="h-14 w-3/4" />
        <Skeleton className="h-6 w-1/2" />
      </div>
      <Skeleton className="h-[30rem] rounded-none" />
    </div>
  );
}
