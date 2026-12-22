import { describe, expect, it } from 'vitest';
import { layoutTree, type TreeService } from '@/features/investigation/treeLayout';

const root = (id: string, distance: number): TreeService => ({ id, distance, side: 'root' });
const canopy = (id: string, distance: number): TreeService => ({ id, distance, side: 'canopy' });
const base = root('checkout', 0);

const services = [
  base,
  root('payments', 1),
  root('pricing', 1),
  root('payments-db', 2),
  root('fraud', 2),
  canopy('web', 1),
];
const links = [
  { from: 'checkout', to: 'payments' },
  { from: 'checkout', to: 'pricing' },
  { from: 'payments', to: 'payments-db' },
  { from: 'payments', to: 'fraud' },
  { from: 'web', to: 'checkout' },
];

const layout = (overrides: Partial<Parameters<typeof layoutTree>[0]> = {}) =>
  layoutTree({ width: 900, services, links, ...overrides });
const find = (tree: ReturnType<typeof layoutTree>, id: string) =>
  tree.nodes.find((node) => node.id === id)!;

describe('layoutTree', () => {
  it('puts the failing service on the ground line, in the centre', () => {
    const tree = layout();

    expect(find(tree, 'checkout')).toMatchObject({ x: 450, y: tree.groundY });
  });

  it('grows dependencies downward and dependents upward', () => {
    const tree = layout();

    expect(find(tree, 'payments').y).toBeGreaterThan(tree.groundY);
    expect(find(tree, 'payments-db').y).toBeGreaterThan(find(tree, 'payments').y);
    expect(find(tree, 'web').y).toBeLessThan(tree.groundY);
  });

  it('keeps everything inside the drawing', () => {
    const tree = layout();

    for (const { x, y } of tree.nodes) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(tree.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(tree.height);
    }
  });

  it('widens instead of squeezing labels together on a narrow screen', () => {
    const tree = layout({ width: 200 });
    const bottom = [find(tree, 'payments-db').x, find(tree, 'fraud').x, find(tree, 'pricing').x];

    expect(tree.width).toBeGreaterThan(200);
    bottom.sort((a, b) => a - b);
    expect(bottom[1]! - bottom[0]!).toBeGreaterThanOrEqual(100);
  });

  it('raises a trunk before the first branches, which leaves room for the name beside it', () => {
    const tree = layout();
    const [start, trunk] = tree.edges.find((edge) => edge.lower === 'web')!.path.split(' V ');

    expect(start).toBe(`M 450 ${tree.groundY}`);
    expect(tree.groundY - parseFloat(trunk!)).toBeGreaterThanOrEqual(48);
  });

  it('knows which services have more growing from them', () => {
    const tree = layout();

    expect(find(tree, 'payments').isLeaf).toBe(false);
    expect(find(tree, 'payments-db').isLeaf).toBe(true);
    expect(find(tree, 'web').isLeaf).toBe(true);
  });

  it('draws a shared dependency once and marks the extra link as secondary', () => {
    const tree = layout({ links: [...links, { from: 'pricing', to: 'payments-db' }] });

    expect(tree.nodes.filter((node) => node.id === 'payments-db')).toHaveLength(1);
    const incoming = tree.edges.filter((edge) => edge.lower === 'payments-db');
    expect(incoming.map((edge) => [edge.upper, edge.primary])).toEqual([
      ['payments', true],
      ['pricing', false],
    ]);
  });

  it('traces a cause up to the failing service as one continuous line', () => {
    const tree = layout();
    const trace = tree.trace(['checkout', 'payments', 'payments-db']);
    const start = find(tree, 'payments-db');

    expect(trace).toMatch(new RegExp(`^M ${start.x} ${start.y} `));
    expect(trace.match(/M/g)).toHaveLength(1);
    expect(trace.endsWith(`${find(tree, 'checkout').x} ${tree.groundY}`)).toBe(true);
  });

  it('has nothing to trace when the change was on the failing service itself', () => {
    expect(layout().trace(['checkout'])).toBe('');
  });
});
