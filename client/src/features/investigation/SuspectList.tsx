import { ArrowUpIcon } from 'lucide-react';
import { useState } from 'react';
import type { Investigation, Suspect } from '@/api/types';
import { ChangeReference } from '@/components/ChangeReference';
import CountUp from '@/components/react-bits/CountUp';
import { changeTypeLabel, formatBefore, plural } from '@/lib/format';
import { cn } from 'cn';

const PARTS = [
  { key: 'recency', label: 'Timing', max: 50, className: 'bg-marigold' },
  { key: 'proximity', label: 'Closeness', max: 35, className: 'bg-root' },
  { key: 'type', label: 'Kind of change', max: 15, className: 'bg-[oklch(0.68_0.09_158)]' },
] as const;

/** A busy repository can have dozens of commits in a day, so the unlikely ones wait. */
const SHOWN_AT_FIRST = 5;

interface Props {
  investigation: Investigation;
  selected: Suspect | undefined;
  onSelect: (suspect: Suspect) => void;
  /** Absent once the incident is resolved. */
  onConfirm?: (suspect: Suspect) => void;
}

/** The ranked changes. Choosing one opens its evidence and traces it in the tree. */
export function SuspectList({ investigation, selected, onSelect, onConfirm }: Props) {
  const { suspects, coverage } = investigation;
  const [showsAll, setShowsAll] = useState(false);
  const isFurtherDown = suspects.findIndex((suspect) => suspect === selected) >= SHOWN_AT_FIRST;
  const shown = showsAll || isFurtherDown ? suspects : suspects.slice(0, SHOWN_AT_FIRST);
  const unknown = coverage.filter(({ status }) => status === 'unknown').length;

  return (
    <div>
      <h2 className="type-wide text-2xl font-bold">Likely causes</h2>
      {suspects.length === 0 ? (
        <p className="mt-2 text-soil-muted">
          No change was recorded on this service or anything it relies on in the 24 hours before.
          {unknown > 0 &&
            ` ${plural(unknown, 'service has', 'services have')} no change history, so the cause may be hidden there.`}
        </p>
      ) : (
        <>
          <p className="mt-1 text-soil-muted">
            Changes from the 24 hours before it began. A higher score is more likely, but it is not
            a percentage chance.
          </p>
          <ol className="mt-4 space-y-2">
            {shown.map((suspect) => (
              <SuspectItem
                key={suspect.change.id}
                suspect={suspect}
                isSelected={suspect.change.id === selected?.change.id}
                onSelect={() => onSelect(suspect)}
                onConfirm={onConfirm && (() => onConfirm(suspect))}
              />
            ))}
          </ol>
          {shown.length < suspects.length && (
            <button
              type="button"
              onClick={() => setShowsAll(true)}
              className="mt-3 h-9 rounded-md border border-white/20 bg-white/8 px-3.5 text-sm font-semibold outline-offset-2 outline-marigold transition-colors hover:bg-white/15 focus-visible:outline-3"
            >
              Show {suspects.length - shown.length} more
            </button>
          )}
        </>
      )}
    </div>
  );
}

interface ItemProps {
  suspect: Suspect;
  isSelected: boolean;
  onSelect: () => void;
  onConfirm: (() => void) | undefined;
}

function SuspectItem({ suspect, isSelected, onSelect, onConfirm }: ItemProps) {
  const { change, score, minutesBefore } = suspect;
  return (
    <li
      className={cn(
        'rounded-lg border transition-colors',
        isSelected
          ? 'border-marigold/50 bg-marigold/8'
          : 'border-white/10 bg-white/4 hover:bg-white/8',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-expanded={isSelected}
        className="flex w-full items-start gap-4 rounded-lg p-3.5 text-left outline-marigold focus-visible:outline-3"
      >
        <span
          className={cn(
            'type-wide w-11 shrink-0 pt-0.5 text-3xl leading-none font-bold tabular-nums',
            isSelected ? 'text-marigold' : 'text-soil-foreground',
          )}
        >
          <CountUp to={score} duration={1} trigger="load" />
        </span>
        <span className="min-w-0">
          <span className="block leading-snug font-semibold">{change.summary}</span>
          <span className="block text-[0.95rem] leading-snug text-pretty text-soil-muted">
            {changeTypeLabel[change.type]} on{' '}
            <span className="whitespace-nowrap">{change.service.name}</span>,{' '}
            <span className="whitespace-nowrap">{formatBefore(minutesBefore)}</span>
          </span>
        </span>
      </button>
      <div
        inert={!isSelected}
        className={cn(
          'grid transition-[grid-template-rows] duration-300 ease-out',
          isSelected ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="overflow-hidden">
          <Evidence suspect={suspect} onConfirm={onConfirm} />
        </div>
      </div>
    </li>
  );
}

/** "payments-db broke payments, which broke checkout, if this is the cause." */
function describePath(path: string[]): string {
  const [changed, firstBroken, ...rest] = path.toReversed();
  if (!firstBroken) return 'The change was made on the failing service itself.';
  const chain = [`${changed} broke ${firstBroken}`, ...rest.map((name) => `which broke ${name}`)];
  return `${chain.join(', ')}, if this is the cause.`;
}

function Evidence({ suspect, onConfirm }: Pick<ItemProps, 'suspect' | 'onConfirm'>) {
  const { breakdown, path, change } = suspect;
  return (
    <div className="space-y-4 px-3.5 pb-4">
      <dl className="space-y-1.5 text-sm">
        {PARTS.map(({ key, label, max, className }) => (
          <div key={key} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3">
            <dt className="text-soil-muted">{label}</dt>
            <dd className="col-start-3 row-start-1 text-right tabular-nums">
              {breakdown[key]} of {max}
            </dd>
            <span
              aria-hidden
              className="col-start-2 row-start-1 h-2 overflow-hidden rounded-full bg-white/12"
            >
              <span
                className={cn('block h-full rounded-full', className)}
                style={{ width: `${(breakdown[key] / max) * 100}%` }}
              />
            </span>
          </div>
        ))}
      </dl>
      <p className="text-[0.95rem]">
        {describePath(path)}
        <span className="block text-soil-muted">
          By {change.author}
          {change.reference && (
            <>
              , <ChangeReference change={change} />
            </>
          )}
        </span>
      </p>
      {onConfirm && (
        <button
          type="button"
          onClick={onConfirm}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-marigold px-3.5 text-sm font-semibold text-marigold-foreground outline-offset-2 outline-marigold transition-[filter] hover:brightness-110 focus-visible:outline-3"
        >
          <ArrowUpIcon aria-hidden className="size-4" />
          This was the cause
        </button>
      )}
    </div>
  );
}
