import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import type { Change, Incident } from '@/api/types';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Soil } from '@/features/investigation/Soil';
import { changeTypeLabel, formatTime, incidentHeading, plural } from '@/lib/format';
import { cn } from 'cn';
import { lastDays } from './lastDays';

const DAYS = 30;
const DAYS_ON_A_PHONE = 12;
const MOST_SHOWN = 5;
const SKY = 148;
const GROUND = 176;

const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });

interface Props {
  changes: Change[];
  incidents: Incident[];
  /** The incident each change was confirmed as the cause of. */
  causedBy: Map<string, Incident>;
}

/**
 * A month at a glance: what broke grows above the ground, and what changed lies below it. The marks
 * are shortcuts for the mouse. Keyboards and screen readers get a summary, and the list below.
 */
export function MonthStrip({ changes, incidents, causedBy }: Props) {
  const days = lastDays(DAYS, { changes, incidents });
  const count = (kind: 'changes' | 'incidents') =>
    days.reduce((sum, day) => sum + day[kind].length, 0);
  return (
    <section
      aria-label={`The last ${DAYS} days`}
      className="relative isolate"
      style={{ height: SKY + GROUND }}
    >
      <p className="sr-only">
        {plural(count('incidents'), 'incident')} and {plural(count('changes'), 'change')}.
      </p>
      <Soil groundY={SKY} levelGap={58} levels={0} />
      <ol aria-hidden className="mx-auto flex h-full max-w-7xl px-4 sm:px-6">
        {days.map(({ key, date, ...day }, i) => (
          <li
            key={key}
            style={{ '--delay': `${i * 18}ms` } as CSSProperties}
            className={cn('relative min-w-0 flex-1', i < DAYS - DAYS_ON_A_PHONE && 'max-sm:hidden')}
          >
            <Stack side="above" height={SKY} total={day.incidents.length}>
              {thatFit(day.incidents).map((incident) => (
                <Mark
                  key={incident.id}
                  to={`/incidents/${incident.id}`}
                  title={incidentHeading(incident)}
                  detail={`Broke at ${formatTime(incident.startedAt)}`}
                  className={incident.status === 'resolved' ? 'bg-leaf' : 'bg-destructive'}
                />
              ))}
            </Stack>
            <Stack side="below" height={GROUND - 48} total={day.changes.length}>
              {thatFit(day.changes).map((change) => (
                <Mark
                  key={change.id}
                  to={`#${change.id}`}
                  title={`${change.summary} on ${change.service.name}`}
                  detail={`${changeTypeLabel[change.type]} at ${formatTime(change.occurredAt)}`}
                  className={causedBy.has(change.id) ? 'bg-marigold' : 'bg-root'}
                />
              ))}
            </Stack>
            {(DAYS - 1 - i) % 4 === 0 && (
              <span className="absolute bottom-7 left-1/2 -translate-x-1/2 text-sm whitespace-nowrap text-soil-muted">
                {i === DAYS - 1 ? 'Today' : shortDate.format(date)}
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** On a busy day, the last place is for the number of marks left out. */
const thatFit = <T,>(marks: T[]) =>
  marks.length > MOST_SHOWN ? marks.slice(0, MOST_SHOWN - 1) : marks;

interface StackProps {
  side: 'above' | 'below';
  height: number;
  total: number;
  children: ReactNode;
}

/** The marks for one day, starting at the ground line and growing away from it. */
function Stack({ side, height, total, children }: StackProps) {
  if (total === 0) return <div style={{ height }} />;
  return (
    <div
      style={{ height }}
      className={cn('flex items-center', side === 'above' ? 'flex-col-reverse' : 'flex-col')}
    >
      <span className={cn('h-3 w-0.5 shrink-0', side === 'above' ? 'bg-leaf' : 'bg-root')} />
      {children}
      {total > MOST_SHOWN && (
        <span
          className={cn('text-xs', side === 'above' ? 'text-muted-foreground' : 'text-soil-muted')}
        >
          +{total - MOST_SHOWN + 1}
        </span>
      )}
    </div>
  );
}

function Mark(props: { to: string; title: string; detail: string; className: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={props.to}
          tabIndex={-1}
          viewTransition={!props.to.startsWith('#')}
          className="grid h-6 w-7 max-w-full shrink-0 place-items-center rounded-full transition-transform hover:scale-130"
        >
          <span
            className={cn(
              'orb size-4.5 animate-in rounded-full delay-(--delay) duration-300 fill-mode-backwards zoom-in-0',
              props.className,
            )}
          />
        </Link>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        <p className="font-semibold">{props.title}</p>
        <p>{props.detail}</p>
      </TooltipContent>
    </Tooltip>
  );
}
