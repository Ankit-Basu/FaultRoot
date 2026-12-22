import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CoverageStatus, Incident, Investigation, ServiceSummary, Suspect } from '@/api/types';
import { IncidentVitals } from '@/features/incidents/IncidentVitals';
import { useElementWidth } from '@/hooks/useElementWidth';
import { gsap, prefersReducedMotion, useGSAP } from '@/lib/motion';
import { CauseTrace } from './CauseTrace';
import { DayBefore } from './DayBefore';
import { Lantern } from './Lantern';
import { ServiceNode } from './ServiceNode';
import { Soil } from './Soil';
import { layoutTree, type TreeLayout, type TreeNode, type TreeService } from './treeLayout';
import { cn } from 'cn';

interface Props {
  incident: Incident;
  investigation: Investigation;
  selected: Suspect | undefined;
  onSelect: (suspect: Suspect) => void;
  /** Adds the chart that takes the tree back through the day before. */
  showDayBefore?: boolean;
  /** Shown beside the roots, below ground level. */
  children: ReactNode;
}

const ROOT_WIDTHS = [0, 8, 5.5, 4, 3];
const CANOPY_WIDTHS = [0, 5, 3.5, 2.5];
const INTRO_SECONDS = 1.5;

/** The failing service with what it affects growing above it and what could have broken it below. */
export function InvestigationView(props: Props) {
  const { incident, investigation, selected, onSelect, showDayBefore, children } = props;
  const canvas = useRef<HTMLDivElement>(null);
  const width = useElementWidth(canvas);
  const tree = useMemo(
    () =>
      width && layoutTree({ width, services: toTree(investigation), links: investigation.links }),
    [width, investigation],
  );

  // On a narrow screen the tree is wider than its box, so start with the failing service in view.
  useLayoutEffect(() => {
    if (canvas.current && tree) canvas.current.scrollLeft = (tree.width - width!) / 2;
  }, [tree, width]);

  // See DayBefore: null means now, and anything else is a moment before the failure.
  const [newestChange, setNewestChange] = useState<number | null>(null);
  const isBefore = newestChange !== null;
  const suspects = isBefore
    ? investigation.suspects.filter(({ minutesBefore }) => minutesBefore >= newestChange)
    : investigation.suspects;

  const suspected = tree && tree.nodes.find(({ id }) => id === selected?.change.service.id);

  return (
    <section
      aria-label="Investigation"
      className="relative isolate overflow-hidden"
      style={{ minHeight: 480, '--ground': `${tree ? tree.groundY : 0}px` } as React.CSSProperties}
    >
      {tree && (
        <>
          <div
            aria-hidden
            className={cn(
              'horizon absolute inset-x-0 top-0 -z-10 h-(--ground) transition-colors duration-500',
              isBefore ? 'text-leaf' : glowOf(incident),
            )}
          />
          <Soil groundY={tree.groundY} levelGap={tree.levelGap} levels={levelsBelow(tree.nodes)}>
            {suspected && (
              <div className={cn('transition-opacity duration-500', isBefore && 'opacity-0')}>
                <Lantern canvas={canvas} x={suspected.x} y={suspected.y - tree.groundY} />
              </div>
            )}
          </Soil>
        </>
      )}
      <div className="mx-auto grid max-w-7xl gap-x-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_25rem] lg:grid-rows-[var(--ground)_1fr]">
        <div className="min-w-0 lg:row-span-2">
          <div ref={canvas} className="overflow-x-auto overflow-y-hidden max-sm:-mx-4">
            {tree && (
              <Tree
                key={incident.id}
                {...props}
                tree={tree}
                suspects={suspects}
                isBefore={isBefore}
              />
            )}
          </div>
          {showDayBefore && investigation.suspects.length > 0 && (
            <DayBefore
              investigation={investigation}
              selected={selected}
              onSelect={onSelect}
              onRewind={setNewestChange}
            />
          )}
        </div>
        {tree && (
          <>
            <div className="hidden self-end pb-7 lg:block">
              <IncidentVitals incident={incident} investigation={investigation} />
            </div>
            <div className="pb-12 lg:pt-7">
              <div className="glass glass-soil rounded-2xl p-5 text-soil-foreground sm:p-6">
                {children}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

interface TreeProps extends Props {
  tree: TreeLayout;
  /** The changes made by the moment being shown. */
  suspects: Suspect[];
  isBefore: boolean;
}

function Tree(props: TreeProps) {
  const { incident, investigation, selected, onSelect, tree, suspects, isBefore } = props;
  const scope = useRef<HTMLDivElement>(null);
  const [isIntroDone, setIsIntroDone] = useState(prefersReducedMotion);
  const { nodes, edges, width, height } = tree;

  const services = useMemo(
    () =>
      new Map<string, { service: ServiceSummary; status: CoverageStatus | null }>([
        ...investigation.affected.map((a) => [a.service.id, { ...a, status: null }] as const),
        ...investigation.coverage.map((c) => [c.service.id, c] as const),
      ]),
    [investigation],
  );
  const suspectsOf = (serviceId: string) =>
    suspects.filter(({ change }) => change.service.id === serviceId);

  const idOf = new Map(investigation.coverage.map(({ service }) => [service.name, service.id]));
  const tracedIds = selected?.path.flatMap((name) => idOf.get(name) ?? []) ?? [];
  const base = nodes.find((node) => node.distance === 0);

  // Everything grows outward from the failing service, one level at a time.
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const timeline = gsap.timeline({
        defaults: { ease: 'power2.out' },
        onComplete: () => setIsIntroDone(true),
      });
      timeline.from('.level-0', { scale: 0, duration: 0.5, ease: 'back.out(2.2)' }, 0.25);
      for (const level of [1, 2, 3, 4, 5, 6]) {
        const start = 0.45 + (level - 1) * 0.26;
        const lines = gsap.utils.toArray(`.edge-${level}`, scope.current);
        const tips = gsap.utils.toArray(`.level-${level}`, scope.current);
        if (lines.length > 0) {
          timeline.from(lines, { drawSVG: '0%', duration: 0.6, stagger: 0.04 }, start);
        }
        if (tips.length > 0) {
          timeline.from(
            tips,
            { scale: 0, opacity: 0, duration: 0.4, stagger: 0.05, ease: 'back.out(1.8)' },
            start + 0.3,
          );
        }
      }
    },
    { scope },
  );

  return (
    <div ref={scope} className="relative" style={{ width, height }}>
      <svg
        aria-hidden
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="absolute inset-0 overflow-visible"
        fill="none"
        strokeLinecap="round"
      >
        {edges.map((edge) => (
          <path
            key={edge.id}
            d={edge.path}
            className={`edge-${edge.distance} ${edge.side === 'root' ? 'stroke-root' : 'stroke-leaf'}`}
            strokeWidth={edge.primary ? widthOf(edge.side, edge.distance) : 1.5}
            opacity={edge.primary ? 0.85 : 0.45}
          />
        ))}
        {base && selected && !isBefore && (
          <CauseTrace
            key={`${selected.change.id}-${width}`}
            path={tree.trace(tracedIds)}
            end={base}
            delay={isIntroDone ? 0 : INTRO_SECONDS}
          />
        )}
      </svg>
      {nodes.map((node) => {
        const details = services.get(node.id);
        if (!details) return null;
        return (
          <div key={node.id} className={`level-${node.distance}`} style={originAt(node)}>
            <ServiceNode
              node={node}
              {...details}
              suspects={suspectsOf(node.id)}
              isBefore={isBefore}
              incident={incident}
              isSelected={selected?.change.service.id === node.id}
              onSelect={onSelect}
            />
          </div>
        );
      })}
    </div>
  );
}

/** Scales a node around its own position rather than the corner of the drawing. */
const originAt = ({ x, y }: { x: number; y: number }) => ({ transformOrigin: `${x}px ${y}px` });

const levelsBelow = (nodes: TreeNode[]) =>
  Math.max(...nodes.filter(({ side }) => side === 'root').map(({ distance }) => distance));

/** The colour of the sky near the ground, which says how things stand before anything is read. */
function glowOf({ status, severity }: Incident) {
  if (status === 'resolved') return 'text-leaf';
  return severity === 'critical' ? 'text-destructive' : 'text-marigold';
}

const widthOf = (side: 'root' | 'canopy', distance: number) =>
  (side === 'root' ? ROOT_WIDTHS : CANOPY_WIDTHS)[distance] ?? 2;

/** With circular dependencies a service can be on both sides. It is drawn once, as a root. */
function toTree({ coverage, affected }: Investigation): TreeService[] {
  const roots = new Set(coverage.map(({ service }) => service.id));
  return [
    ...coverage.map(({ service, distance }) => ({
      id: service.id,
      distance,
      side: 'root' as const,
    })),
    ...affected
      .filter(({ service }) => !roots.has(service.id))
      .map(({ service, distance }) => ({ id: service.id, distance, side: 'canopy' as const })),
  ];
}
