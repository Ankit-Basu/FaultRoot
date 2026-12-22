import { describe, expect, it } from 'vitest';
import { walkDependencies, walkDependents } from '../../src/domain/graph.js';

// web -> checkout -> payments -> payments-db
//                 -> pricing  -> payments-db
const services = [
  { id: 'web', dependsOn: ['checkout'] },
  { id: 'checkout', dependsOn: ['payments', 'pricing'] },
  { id: 'payments', dependsOn: ['payments-db'] },
  { id: 'pricing', dependsOn: ['payments-db'] },
  { id: 'payments-db', dependsOn: [] },
  { id: 'unrelated', dependsOn: [] },
];

describe('walkDependencies', () => {
  it('starts with the service itself at distance 0', () => {
    expect(walkDependencies('payments-db', services)).toEqual([
      { id: 'payments-db', distance: 0, path: ['payments-db'] },
    ]);
  });

  it('reaches indirect dependencies and records the path taken', () => {
    const reached = walkDependencies('web', services);

    expect(reached.find((node) => node.id === 'payments')).toEqual({
      id: 'payments',
      distance: 2,
      path: ['web', 'checkout', 'payments'],
    });
  });

  it('visits a shared dependency once, by its shortest path', () => {
    const withShortcut = [...services, { id: 'admin', dependsOn: ['checkout', 'payments-db'] }];

    const visits = walkDependencies('admin', withShortcut).filter((n) => n.id === 'payments-db');

    expect(visits).toEqual([{ id: 'payments-db', distance: 1, path: ['admin', 'payments-db'] }]);
  });

  it('leaves out services that are not dependencies', () => {
    const ids = walkDependencies('checkout', services).map((node) => node.id);

    expect(ids).not.toContain('web');
    expect(ids).not.toContain('unrelated');
  });

  it('terminates when services depend on each other in a cycle', () => {
    const cyclic = [
      { id: 'a', dependsOn: ['b'] },
      { id: 'b', dependsOn: ['a'] },
    ];

    expect(walkDependencies('a', cyclic).map((node) => node.id)).toEqual(['a', 'b']);
  });

  it('ignores a dependency that no longer exists', () => {
    const dangling = [{ id: 'a', dependsOn: ['deleted'] }];

    expect(walkDependencies('a', dangling).map((node) => node.id)).toEqual(['a']);
  });
});

describe('walkDependents', () => {
  it('finds everything that relies on a service, nearest first', () => {
    const reached = walkDependents('payments', services);

    expect(reached.map((node) => [node.id, node.distance])).toEqual([
      ['payments', 0],
      ['checkout', 1],
      ['web', 2],
    ]);
  });
});
