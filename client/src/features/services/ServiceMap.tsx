import { PencilIcon } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Service } from '@/api/types';
import { Lantern } from '@/features/investigation/Lantern';
import { Soil } from '@/features/investigation/Soil';
import { useElementWidth } from '@/hooks/useElementWidth';
import { listOf, plural } from '@/lib/format';
import { gsap, prefersReducedMotion, useGSAP } from '@/lib/motion';
import { cn } from 'cn';
import { layoutMap, LEVEL_GAP, reach, type MapLink, type MapNode } from './mapLayout';

/** What a service is to the one that was chosen. */
type Role = 'failing' | 'affected' | 'possible cause' | 'unrelated';

interface Props {
  services: Service[];
  onEdit: (service: Service) => void;
}

/** Every service and what it relies on. Choosing one shows what would happen if it failed. */
export function ServiceMap({ services, onEdit }: Props) {
  const canvas = useRef<HTMLDivElement>(null);
  const width = useElementWidth(canvas);
  const map = useMemo(() => width && layoutMap({ width, services }), [width, services]);

  const byId = new Map(services.map((service) => [service.id, service]));
  const reliedOnBy = (id: string) =>
    services.filter(({ dependsOn }) => dependsOn.includes(id)).map((service) => service.id);

  const [chosenId, setChosenId] = useState<string>();
  const chosen = byId.get(chosenId ?? '') ?? mostConnected(services, reliedOnBy);
  const affected = reach(chosen.id, reliedOnBy);
  const causes = reach(chosen.id, (id) => byId.get(id)?.dependsOn ?? []);
  const roleOf = (id: string): Role => {
    if (id === chosen.id) return 'failing';
    if (affected.has(id)) return 'affected';
    return causes.has(id) ? 'possible cause' : 'unrelated';
  };

  // On a narrow screen the map is wider than its box, so start in the middle.
  const mapWidth = map ? map.width : 0;
  useLayoutEffect(() => {
    if (canvas.current && width) canvas.current.scrollLeft = (mapWidth - width) / 2;
  }, [mapWidth, width]);

  const position = map && map.nodes.find(({ id }) => id === chosen.id);

  return (
    <section
      aria-label="Service map"
      className="relative isolate overflow-hidden"
      style={{ minHeight: 480 }}
    >
      {map && (
        <Soil groundY={map.groundY} levelGap={LEVEL_GAP} levels={0}>
          {position && <Lantern canvas={canvas} x={position.x} y={position.y - map.groundY} />}
        </Soil>
      )}
      <div className="mx-auto grid max-w-7xl gap-x-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div ref={canvas} className="overflow-x-auto overflow-y-hidden max-sm:-mx-4">
          {map && (
            <div className="relative" style={{ width: map.width, height: map.height }}>
              <svg
                aria-hidden
                viewBox={`0 0 ${map.width} ${map.height}`}
                width={map.width}
                height={map.height}
                className="absolute inset-0 overflow-visible"
                fill="none"
                strokeLinecap="round"
              >
                {map.links.map(({ from, to, path }) => (
                  <path
                    key={`${from}>${to}`}
                    d={path}
                    className="stroke-root"
                    strokeWidth={3}
                    opacity={0.45}
                  />
                ))}
                <Spread key={chosen.id} links={map.links} {...{ chosen, affected, causes }} />
              </svg>
              {map.nodes.map((node) => (
                <Node
                  key={node.id}
                  node={node}
                  role={roleOf(node.id)}
                  steps={affected.get(node.id) ?? causes.get(node.id) ?? 0}
                  onChoose={() => setChosenId(node.id)}
                />
              ))}
            </div>
          )}
        </div>
        {map && (
          <div className="pb-12" style={{ '--ground': `${map.groundY}px` } as React.CSSProperties}>
            <div className="glass glass-soil rounded-2xl p-5 text-soil-foreground sm:p-6 lg:mt-[calc(var(--ground)+1.75rem)]">
              <IfItFails
                service={chosen}
                affected={[...affected.keys()].flatMap((id) => byId.get(id)?.name ?? [])}
                causes={[...causes.keys()].flatMap((id) => byId.get(id)?.name ?? [])}
                onEdit={() => onEdit(chosen)}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/** A useful first choice: the service with the most others above and below it. */
function mostConnected(services: Service[], reliedOnBy: (id: string) => string[]): Service {
  const dependsOn = new Map(services.map((service) => [service.id, service.dependsOn]));
  const connections = ({ id }: Service) =>
    reach(id, reliedOnBy).size + reach(id, (next) => dependsOn.get(next) ?? []).size;
  return services.toSorted((a, b) => connections(b) - connections(a))[0]!;
}

interface SpreadProps {
  links: MapLink[];
  chosen: Service;
  affected: Map<string, number>;
  causes: Map<string, number>;
}

/** Lights the links around the chosen service, one step at a time: red upward, gold downward. */
function Spread({ links, chosen, affected, causes }: SpreadProps) {
  const group = useRef<SVGGElement>(null);
  const within = (reached: Map<string, number>, id: string) => id === chosen.id || reached.has(id);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const delay = (_: number, line: SVGPathElement) => Number(line.dataset.step) * 0.16;
      const timing = { duration: 0.45, ease: 'power2.out', delay };
      const lines = (name: string) => gsap.utils.toArray<SVGPathElement>(name, group.current);
      const [up, down] = [lines('.spread-up'), lines('.spread-down')];
      if (up.length > 0) gsap.from(up, { drawSVG: '100% 100%', ...timing });
      if (down.length > 0) gsap.from(down, { drawSVG: '0% 0%', ...timing });
    },
    { scope: group },
  );

  return (
    <g ref={group} strokeWidth={4.5}>
      {links.map(({ from, to, path }) => {
        const isUp = within(affected, from) && within(affected, to);
        if (!isUp && !(within(causes, from) && within(causes, to))) return null;
        return (
          <path
            key={`${from}>${to}`}
            d={path}
            data-step={(isUp ? affected.get(to) : causes.get(from)) ?? 0}
            className={isUp ? 'spread-up stroke-destructive' : 'spread-down stroke-marigold'}
          />
        );
      })}
    </g>
  );
}

const MARKERS: Record<Role, string> = {
  failing: 'size-9 bg-destructive',
  affected: 'size-5.5 bg-destructive',
  'possible cause': 'size-5.5 bg-marigold',
  unrelated: 'size-4.5 bg-[color-mix(in_oklab,var(--root)_55%,var(--soil-2))]',
};
const STATES: Record<Role, string> = {
  failing: 'Fails',
  affected: 'Affected',
  'possible cause': 'Possible cause',
  unrelated: '',
};

interface NodeProps {
  node: MapNode;
  role: Role;
  steps: number;
  onChoose: () => void;
}

function Node({ node, role, steps, onChoose }: NodeProps) {
  const isTop = node.level === 0;
  const isEnd = node.dependsOn.length === 0;
  return (
    <button
      type="button"
      onClick={onChoose}
      aria-pressed={role === 'failing'}
      style={{ left: node.x, top: node.y }}
      className="group absolute grid size-9 -translate-1/2 place-items-center rounded-full outline-offset-2 outline-marigold focus-visible:outline-3"
    >
      <span
        aria-hidden
        className={cn(
          'orb rounded-full transition-all duration-300 group-hover:scale-125',
          MARKERS[role],
        )}
        style={{ transitionDelay: `${steps * 160}ms` }}
      />
      <span
        className={cn(
          'absolute leading-tight',
          !isTop && 'text-soil-foreground',
          isTop && 'bottom-full left-1/2 w-32 -translate-x-1/2 text-center',
          !isTop && isEnd && 'top-full left-1/2 w-32 -translate-x-1/2 text-center',
          !isTop && !isEnd && 'top-1/2 left-full ml-1.5 w-max max-w-26 -translate-y-1/2 text-left',
        )}
      >
        <span className="type-narrow block truncate text-[0.95rem] font-semibold group-hover:underline">
          {node.name}
        </span>{' '}
        <span className={cn('block text-sm', isTop ? 'text-muted-foreground' : 'text-soil-muted')}>
          {STATES[role] || node.owner}
        </span>
      </span>
    </button>
  );
}

interface IfItFailsProps {
  service: Service;
  affected: string[];
  causes: string[];
  onEdit: () => void;
}

function IfItFails({ service, affected, causes, onEdit }: IfItFailsProps) {
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-lg text-soil-muted">If {service.name} fails</h2>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-white/20 bg-white/8 px-2.5 text-sm font-semibold outline-offset-2 outline-marigold transition-colors hover:bg-white/15 focus-visible:outline-3"
        >
          <PencilIcon aria-hidden className="size-3.5" /> Edit
        </button>
      </div>
      <p className="type-wide mt-1 text-3xl leading-tight font-bold">
        {affected.length === 0
          ? 'Nothing else is affected'
          : `${plural(affected.length, 'other service is', 'other services are')} affected`}
      </p>
      <dl className="mt-5 space-y-4">
        {affected.length > 0 && (
          <Group title="Affected" dot="bg-destructive">
            {listOf(affected)}. They rely on it, directly or through another service.
          </Group>
        )}
        <Group title="Where the cause could be" dot="bg-marigold">
          {causes.length === 0
            ? `Only ${service.name} itself. It relies on nothing else.`
            : `${service.name} itself, or ${listOf(causes, 'or')}.`}
        </Group>
        <Group title="Who to call" dot="bg-root">
          {service.owner}
        </Group>
      </dl>
    </>
  );
}

function Group(props: { title: string; dot: string; children: React.ReactNode }) {
  return (
    <div className="relative pl-6">
      <dt className="font-semibold">
        <span
          aria-hidden
          className={cn('absolute top-1.5 left-0 size-3 rounded-full', props.dot)}
        />
        {props.title}
      </dt>
      <dd className="text-pretty text-soil-muted">{props.children}</dd>
    </div>
  );
}
