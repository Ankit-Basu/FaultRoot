import { describe, expect, it } from 'vitest';
import { layoutMap, reach } from '@/features/services/mapLayout';

const service = (id: string, ...dependsOn: string[]) => ({
  id,
  name: id,
  owner: 'Team',
  dependsOn,
  repository: null,
  address: null,
  lastCheck: null,
});

const shop = [
  service('web', 'checkout'),
  service('mobile', 'checkout'),
  service('checkout', 'payments', 'pricing', 'identity'),
  service('payments', 'payments-db', 'fraud'),
  service('fraud', 'identity'),
  service('identity'),
  service('payments-db'),
  service('pricing'),
];
const at = (map: ReturnType<typeof layoutMap>, id: string) =>
  map.nodes.find((node) => node.id === id)!;

describe('layoutMap', () => {
  it('puts services that nothing relies on at the top', () => {
    const map = layoutMap({ width: 900, services: shop });
    const top = map.nodes.filter(({ level }) => level === 0).map(({ id }) => id);

    expect(top).toEqual(['web', 'mobile']);
  });

  it('puts each service below everything that relies on it, even through a longer route', () => {
    const map = layoutMap({ width: 900, services: shop });

    for (const { id, dependsOn } of shop) {
      for (const lower of dependsOn) expect(at(map, lower).y).toBeGreaterThan(at(map, id).y);
    }
  });

  it('keeps services on one level apart and inside the map', () => {
    const crowd = [
      service('hub', 'a', 'b', 'c', 'd', 'e', 'f'),
      ...[...'abcdef'].map((id) => service(id)),
    ];
    const map = layoutMap({ width: 300, services: crowd });
    const row = map.nodes.filter(({ level }) => level === 1).map(({ x }) => x);

    expect(row).toHaveLength(6);
    for (let i = 1; i < row.length; i++) expect(row[i]! - row[i - 1]!).toBeGreaterThanOrEqual(120);
    expect(Math.min(...row)).toBeGreaterThanOrEqual(60);
    expect(Math.max(...row)).toBeLessThanOrEqual(map.width - 60);
  });

  it('puts services without links at both ends, so the connected ones stay in the middle', () => {
    const map = layoutMap({ width: 900, services: [service('a'), service('b'), ...shop] });
    const top = map.nodes.filter(({ level }) => level === 0).toSorted((a, b) => a.x - b.x);

    expect(top.map(({ id }) => id)).toEqual(['a', 'web', 'mobile', 'b']);
  });

  it('leaves room for the label to the right of the last service in a row', () => {
    const services = [...'abcdef'].map((id) => service(id, id === 'f' ? 'x' : 'y'));
    const map = layoutMap({
      width: 780,
      services: [...services, service('x', 'z'), service('y', 'z'), service('z')],
    });

    expect(at(map, 'x').x).toBeLessThanOrEqual(map.width - 128);
  });

  it('draws every link once and finishes when services rely on each other', () => {
    const loop = [service('a', 'b'), service('b', 'c'), service('c', 'a')];
    const map = layoutMap({ width: 900, services: loop });

    expect(map.nodes).toHaveLength(3);
    expect(map.links.map(({ from, to }) => `${from}>${to}`)).toEqual(['a>b', 'b>c', 'c>a']);
  });
});

describe('reach', () => {
  const needs = (id: string) => shop.find((s) => s.id === id)!.dependsOn;

  it('follows links all the way and says how many steps away each service is', () => {
    expect([...reach('payments', needs)]).toEqual([
      ['payments-db', 1],
      ['fraud', 1],
      ['identity', 2],
    ]);
  });

  it('leaves out the starting service, even when a loop leads back to it', () => {
    const loop: Record<string, string[]> = { a: ['b'], b: ['a'] };

    expect([...reach('a', (id) => loop[id]!).keys()]).toEqual(['b']);
  });
});
