import type { Service } from '@/api/types';

/** Positions every service so that each one sits below everything that relies on it. */

export interface MapNode extends Service {
  /** 0 for services that nothing relies on, counting downward. */
  level: number;
  x: number;
  y: number;
}

export interface MapLink {
  /** The service that relies on the other. */
  from: string;
  to: string;
  path: string;
}

export const LEVEL_GAP = 104;
const TOP_MARGIN = 88;
const BOTTOM_MARGIN = 84;
const MIN_NODE_WIDTH = 128;
/** From the middle of a service to the end of the label on its right. */
const LABEL_ROOM = 128;

export function layoutMap({ width: available, services }: { width: number; services: Service[] }) {
  const levels = [...Map.groupBy(services, levelFinder(services))].sort(([a], [b]) => a - b);
  const widest = Math.max(1, ...levels.map(([, row]) => row.length));
  const width = Math.max(available, widest * MIN_NODE_WIDTH);
  const gap = width / widest;

  const placed = new Map<string, MapNode>();
  for (const [level, row] of levels) {
    // Each service would like to be below the middle of the services that rely on it.
    const wishes = (level === 0 ? linkedInTheMiddle(row) : row)
      .map((service) => {
        const above = [...placed.values()].filter(({ dependsOn }) =>
          dependsOn.includes(service.id),
        );
        return { service, wish: above.length > 0 ? mean(above.map(({ x }) => x)) : width / 2 };
      })
      .sort((a, b) => a.wish - b.wish);
    const positions = spread(
      wishes.map(({ wish }) => wish),
      gap,
      width,
    );
    wishes.forEach(({ service }, i) => {
      const y = TOP_MARGIN + level * LEVEL_GAP;
      placed.set(service.id, { ...service, level, x: positions[i]!, y });
    });
  }

  const links: MapLink[] = services.flatMap(({ id, dependsOn }) =>
    dependsOn.flatMap((to) => {
      const [upper, lower] = [placed.get(id), placed.get(to)];
      return upper && lower ? [{ from: id, to, path: curve(upper, lower) }] : [];
    }),
  );
  const deepest = Math.max(0, ...levels.map(([level]) => level));
  return {
    width,
    height: TOP_MARGIN + deepest * LEVEL_GAP + BOTTOM_MARGIN,
    /** Just below the services that nothing relies on, which are the ones customers use. */
    groundY: TOP_MARGIN + LEVEL_GAP * 0.5,
    nodes: [...placed.values()],
    links,
  };
}

/** Everything reached by following links from one service, with how many steps away it is. */
export function reach(start: string, next: (id: string) => string[]): Map<string, number> {
  const steps = new Map([[start, 0]]);
  // A Map can grow while it is being looped over, so this visits each new service in turn.
  for (const [id, distance] of steps) {
    for (const neighbour of next(id)) {
      if (!steps.has(neighbour)) steps.set(neighbour, distance + 1);
    }
  }
  steps.delete(start);
  return steps;
}

/** A service's level is the longest chain of services above it. */
function levelFinder(services: Service[]) {
  const levels = new Map<string, number>();
  const levelOf = (service: Service): number => {
    const known = levels.get(service.id);
    if (known !== undefined) return known;
    // Set before looking further, so services that rely on each other do not go round forever.
    levels.set(service.id, 0);
    const above = services.filter(({ dependsOn }) => dependsOn.includes(service.id));
    const level = Math.max(-1, ...above.map(levelOf)) + 1;
    levels.set(service.id, level);
    return level;
  };
  return levelOf;
}

/** Puts services without any links at both ends of the top row, so that the map stays centred. */
function linkedInTheMiddle(topRow: Service[]): Service[] {
  const alone = topRow.filter(({ dependsOn }) => dependsOn.length === 0);
  const linked = topRow.filter(({ dependsOn }) => dependsOn.length > 0);
  const half = Math.ceil(alone.length / 2);
  return [...alone.slice(0, half), ...linked, ...alone.slice(half)];
}

/** Moves positions apart until none are closer than `gap`, keeping the row as centred as it can. */
function spread(wishes: number[], gap: number, width: number): number[] {
  const positions: number[] = [];
  for (const wish of wishes) positions.push(Math.max(wish, (positions.at(-1) ?? -Infinity) + gap));

  const drift = mean(positions) - mean(wishes);
  const leftmost = gap / 2 - positions[0]!;
  // Labels sit on the right, so leave room for the last one unless the row needs the space itself.
  const spare = width - gap / 2 - (wishes.length - 1) * gap;
  const rightmost = width - Math.min(LABEL_ROOM, spare) - positions.at(-1)!;
  const shift = Math.min(Math.max(-drift, leftmost), rightmost);
  return positions.map((x) => x + shift);
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

function curve(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const dy = to.y - from.y;
  return `M ${from.x} ${from.y} C ${from.x} ${from.y + dy * 0.6} ${to.x} ${from.y + dy * 0.4} ${to.x} ${to.y}`;
}
