import { PlayIcon, SquareIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Investigation, Suspect } from '@/api/types';
import { ChangeTypeIcon } from '@/components/ChangeTypeIcon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatBefore, minutesBetween } from '@/lib/format';
import { gsap, prefersReducedMotion } from '@/lib/motion';
import { cn } from 'cn';
import { MAX_TIMING_POINTS, minutesAt, positionOf, timingPoints } from './dayScale';

const REPLAY_SECONDS = 7;
const TICKS = [24, 12, 6, 3, 1];
const IT_BROKE = 1;

interface Props {
  investigation: Investigation;
  selected: Suspect | undefined;
  onSelect: (suspect: Suspect) => void;
  /**
   * Reports the point in time being shown, as the age in minutes of the newest change made by then.
   * That is Infinity before the first change, and null once the service has failed.
   */
  onRewind: (newestChange: number | null) => void;
}

/** The hours before the failure on one line, with a handle that takes the tree back through them. */
export function DayBefore({ investigation, selected, onSelect, onRewind }: Props) {
  const { suspects, window } = investigation;
  const total = minutesBetween(window.from, window.to);
  const [position, setPosition] = useState(IT_BROKE);
  const [isPlaying, setIsPlaying] = useState(false);
  const replay = useRef<gsap.core.Tween>(null);
  const minutesBefore = minutesAt(position, total);

  const moveTo = (next: number) => {
    const made = suspects
      .map((s) => s.minutesBefore)
      .filter((age) => age >= minutesAt(next, total));
    setPosition(next);
    onRewind(next === IT_BROKE ? null : Math.min(...made));
  };
  const stop = () => {
    replay.current?.kill();
    setIsPlaying(false);
  };
  const play = () => {
    const playhead = { position: 0 };
    setIsPlaying(true);
    replay.current = gsap.to(playhead, {
      position: IT_BROKE,
      duration: REPLAY_SECONDS,
      ease: 'none',
      onUpdate: () => moveTo(playhead.position),
      onComplete: stop,
    });
  };
  useEffect(() => () => void replay.current?.kill(), []);
  const ReplayIcon = isPlaying ? SquareIcon : PlayIcon;

  return (
    <div className="pb-12 text-soil-foreground">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="max-w-md">
          <h2 className="type-wide text-2xl font-bold">The day before</h2>
          <p className="mt-1 text-pretty text-soil-muted">
            Drag the handle back to see how things stood. The curve is what a change scores for its
            timing.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <output className="text-lg font-semibold tabular-nums">
            {position === IT_BROKE ? 'It broke' : formatBefore(minutesBefore)}
          </output>
          {/* Someone who asked for less motion can still use the handle. */}
          {!prefersReducedMotion() && (
            <button
              type="button"
              onClick={isPlaying ? stop : play}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-white/20 bg-white/8 px-3.5 text-sm font-semibold outline-offset-2 outline-marigold transition-colors hover:bg-white/15 focus-visible:outline-3"
            >
              <ReplayIcon aria-hidden className="size-3.5" />
              {isPlaying ? 'Stop' : 'Replay'}
            </button>
          )}
        </div>
      </div>

      <div className="relative mt-7 h-32">
        <TimingCurve total={total} className="opacity-30" />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ clipPath: `inset(-4px ${(1 - position) * 100}% -4px 0)` }}
        >
          <TimingCurve total={total} />
        </div>
        <span
          aria-hidden
          className="absolute -top-2 -bottom-6 w-0.5 -translate-x-1/2 bg-marigold/70"
          style={{ left: `${position * 100}%` }}
        />
        {suspects.map((suspect) => (
          <ChangeMark
            key={suspect.change.id}
            suspect={suspect}
            total={total}
            isMade={position === IT_BROKE || suspect.minutesBefore >= minutesBefore}
            isSelected={suspect.change.id === selected?.change.id}
            onSelect={() => onSelect(suspect)}
          />
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={IT_BROKE}
        step="any"
        value={position}
        onChange={(event) => {
          stop();
          moveTo(event.target.valueAsNumber);
        }}
        aria-label="Go back in time"
        aria-valuetext={position === IT_BROKE ? 'It broke' : formatBefore(minutesBefore)}
        className="time-handle mt-4"
        style={{ '--position': position } as React.CSSProperties}
      />
      <div aria-hidden className="relative mt-1.5 h-5 text-sm text-soil-muted">
        {TICKS.map((hours) => (
          <span
            key={hours}
            className="absolute -translate-x-1/2 first:translate-x-0"
            style={{ left: `${positionOf(hours * 60, total) * 100}%` }}
          >
            {hours} h
          </span>
        ))}
        <span className="absolute right-0 font-semibold text-soil-foreground">It broke</span>
      </div>
    </div>
  );
}

interface MarkProps {
  suspect: Suspect;
  total: number;
  isMade: boolean;
  isSelected: boolean;
  onSelect: () => void;
}

/**
 * One change, sitting on the curve at the height of its timing score. It is a shortcut for the mouse:
 * keyboards and screen readers have the same choice in the list of suspects.
 */
function ChangeMark({ suspect, total, isMade, isSelected, onSelect }: MarkProps) {
  const { change, minutesBefore, breakdown } = suspect;
  const when = `${change.summary}, ${formatBefore(minutesBefore)}`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onSelect}
          aria-hidden
          tabIndex={-1}
          style={{
            left: `${positionOf(minutesBefore, total) * 100}%`,
            bottom: `${(timingPoints(minutesBefore) / MAX_TIMING_POINTS) * 100}%`,
          }}
          className={cn(
            'orb absolute grid size-8 -translate-x-1/2 translate-y-1/2 place-items-center rounded-full outline-offset-3 outline-marigold transition-[scale,opacity,background-color] duration-300 hover:scale-115 focus-visible:outline-3',
            isSelected
              ? 'z-10 scale-115 bg-marigold text-marigold-foreground'
              : 'bg-root text-soil-4',
            !isMade && 'scale-75 opacity-40',
          )}
        >
          <ChangeTypeIcon type={change.type} className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={8}>
        <p className="font-semibold">{when}</p>
        <p>
          {breakdown.recency} of {MAX_TIMING_POINTS} points for timing
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

const STEPS = 80;

function TimingCurve({ total, className }: { total: number; className?: string }) {
  const points = Array.from({ length: STEPS + 1 }, (_, i) => {
    const x = i / STEPS;
    return `${x} ${MAX_TIMING_POINTS - timingPoints(minutesAt(x, total))}`;
  });
  const line = `M ${points.join(' L ')}`;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 1 ${MAX_TIMING_POINTS}`}
      preserveAspectRatio="none"
      className={cn('absolute inset-0 size-full overflow-visible', className)}
    >
      <path d={`${line} V ${MAX_TIMING_POINTS} H 0 Z`} className="fill-marigold/20" />
      <path
        d={line}
        fill="none"
        className="stroke-marigold"
        strokeWidth={2.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
