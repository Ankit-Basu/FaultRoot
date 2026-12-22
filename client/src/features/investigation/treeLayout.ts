/**
 * Positions the incident view. The failing service sits on the ground line. What relies on it
 * branches upward, and what it relies on grows downward like roots, one level per hop.
 */

export interface TreeService {
  id: string;
  distance: number;
  side: 'root' | 'canopy';
}

export interface TreeNode extends TreeService {
  x: number;
  y: number;
  /** Nothing grows from it, so the space beyond it is free. */
  isLeaf: boolean;
}

export interface TreeEdge {
  id: string;
  /** The end nearer the failing service. */
  upper: string;
  /** The end further from it. */
  lower: string;
  path: string;
  side: 'root' | 'canopy';
  distance: number;
  /** False for an extra link to a service that was already reached another way. */
  primary: boolean;
}

interface LayoutInput {
  width: number;
  services: TreeService[];
  /** `from` depends on `to`. */
  links: { from: string; to: string }[];
}

const ROOT_GAP = 116;
const CANOPY_GAP = 92;
/** The part above the ground before the first branches. The failing service's name sits beside it. */
const TRUNK = 56;
const TOP_MARGIN = 56;
/** Room above the ground for the details shown there, even when nothing relies on the service. */
const MIN_GROUND_Y = 236;
const BOTTOM_MARGIN = 84;
const MIN_NODE_WIDTH = 128;

type Point = { x: number; y: number };
type OrientedLink = Pick<TreeEdge, 'upper' | 'lower' | 'side' | 'distance'>;

export function layoutTree({ width: available, services, links }: LayoutInput) {
  const byId = new Map(services.map((service) => [service.id, service]));
  const edges = links.flatMap(({ from, to }) => orient(byId, from, to));

  // Each service hangs from the first one that reached it, which turns the graph into a tree.
  const parentOf = new Map<string, string>();
  for (const { upper, lower } of edges) if (!parentOf.has(lower)) parentOf.set(lower, upper);

  const childrenOf = (id: string, side: TreeService['side']) =>
    services.filter((s) => s.side === side && s.distance > 0 && parentOf.get(s.id) === id);
  const leafCount = (id: string, side: TreeService['side']): number =>
    childrenOf(id, side).reduce((sum, child) => sum + leafCount(child.id, side), 0) || 1;

  const base = services.find((service) => service.distance === 0);
  const leaves = base ? Math.max(leafCount(base.id, 'root'), leafCount(base.id, 'canopy')) : 1;
  const width = Math.max(available, leaves * MIN_NODE_WIDTH);

  const deepest = (side: TreeService['side']) =>
    Math.max(0, ...services.filter((s) => s.side === side).map((s) => s.distance));
  const canopyHeight = deepest('canopy') * CANOPY_GAP;
  const groundY = Math.max(MIN_GROUND_Y, TOP_MARGIN + TRUNK + canopyHeight);
  const height = groundY + deepest('root') * ROOT_GAP + BOTTOM_MARGIN;

  const nodes: TreeNode[] = [];
  /** Gives each child a share of its parent's width in proportion to the leaves below it. */
  const place = (service: TreeService, side: TreeService['side'], left: number, right: number) => {
    const children = childrenOf(service.id, side);
    if (service.distance > 0 || side === 'root') {
      const y =
        side === 'root'
          ? groundY + service.distance * ROOT_GAP
          : groundY - TRUNK - service.distance * CANOPY_GAP;
      nodes.push({ ...service, x: (left + right) / 2, y, isLeaf: children.length === 0 });
    }
    const unit = (right - left) / leafCount(service.id, side);
    let start = left;
    for (const child of children) {
      const end = start + unit * leafCount(child.id, side);
      place(child, side, start, end);
      start = end;
    }
  };
  if (base) {
    place(base, 'root', 0, width);
    place(base, 'canopy', 0, width);
  }

  const positions = new Map<string, Point>(nodes.map(({ id, x, y }) => [id, { x, y }]));
  const drawn: TreeEdge[] = edges.flatMap(({ upper, lower, side, distance }) => {
    const [from, to] = [positions.get(upper), positions.get(lower)];
    if (!from || !to) return [];
    const startsAtTrunk = side === 'canopy' && distance === 1;
    const fork = startsAtTrunk ? { x: from.x, y: from.y - TRUNK } : from;
    const trunk = startsAtTrunk ? `V ${fork.y} ` : '';
    return [
      {
        id: `${upper}>${lower}`,
        upper,
        lower,
        side,
        distance,
        path: `M ${from.x} ${from.y} ${trunk}${curve(fork, to)}`,
        primary: parentOf.get(lower) === upper,
      },
    ];
  });

  /** One line from the last service in a dependency path back up to the first. */
  const trace = (ids: string[]): string => {
    const points = ids.flatMap((id) => positions.get(id) ?? []).reverse();
    const [start, ...rest] = points;
    if (!start || rest.length === 0) return '';
    const segments = rest.map((point, i) => curveBack(points[i]!, point));
    return [`M ${start.x} ${start.y}`, ...segments].join(' ');
  };

  return { width, height, groundY, levelGap: ROOT_GAP, nodes, edges: drawn, trace };
}

export type TreeLayout = ReturnType<typeof layoutTree>;

/** Points a link away from the failing service, and drops links that stay on one level. */
function orient(byId: Map<string, TreeService>, from: string, to: string): OrientedLink[] {
  const [dependent, dependency] = [byId.get(from), byId.get(to)];
  if (!dependent || !dependency) return [];

  const isRoot = dependency.side === 'root' && dependency.distance === dependent.distance + 1;
  if (isRoot && dependent.side === 'root') {
    const { distance } = dependency;
    return [{ upper: from, lower: to, side: 'root', distance }];
  }
  const isCanopy = dependent.side === 'canopy' && dependent.distance === dependency.distance + 1;
  if (isCanopy && (dependency.side === 'canopy' || dependency.distance === 0)) {
    const { distance } = dependent;
    return [{ upper: to, lower: from, side: 'canopy', distance }];
  }
  return [];
}

/** Leaves the upper service straight down, swings across, then drops into the lower one. */
function curve(from: Point, to: Point): string {
  const dy = to.y - from.y;
  return `C ${from.x} ${from.y + dy * 0.62} ${to.x} ${from.y + dy * 0.34} ${to.x} ${to.y}`;
}

/** The same curve drawn from the lower end to the upper end. */
function curveBack(lower: Point, upper: Point): string {
  const dy = lower.y - upper.y;
  return `C ${lower.x} ${upper.y + dy * 0.34} ${upper.x} ${upper.y + dy * 0.62} ${upper.x} ${upper.y}`;
}
