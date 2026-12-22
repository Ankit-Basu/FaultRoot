export interface ServiceNode {
  id: string;
  dependsOn: string[];
}

export interface ReachedService {
  id: string;
  /** Hops from the starting service. The starting service itself is 0. */
  distance: number;
  /** Service ids from the starting service to this one, both included. */
  path: string[];
}

/** Everything `startId` relies on, directly or indirectly, nearest first. */
export function walkDependencies(startId: string, services: ServiceNode[]): ReachedService[] {
  const neighbours = new Map(services.map((service) => [service.id, service.dependsOn]));
  return breadthFirst(startId, neighbours);
}

/** Everything that relies on `startId`, directly or indirectly, nearest first. */
export function walkDependents(startId: string, services: ServiceNode[]): ReachedService[] {
  const neighbours = new Map<string, string[]>(services.map((service) => [service.id, []]));
  for (const service of services) {
    for (const dependency of service.dependsOn) neighbours.get(dependency)?.push(service.id);
  }
  return breadthFirst(startId, neighbours);
}

/**
 * Breadth-first, so the first time a service is reached is by its shortest path. Remembering
 * visited services is what makes circular dependencies safe.
 */
function breadthFirst(startId: string, neighbours: Map<string, string[]>): ReachedService[] {
  const reached: ReachedService[] = [{ id: startId, distance: 0, path: [startId] }];
  const visited = new Set([startId]);

  // `reached` doubles as the queue: the loop keeps going as services are appended to it.
  for (const current of reached) {
    for (const id of neighbours.get(current.id) ?? []) {
      if (visited.has(id) || !neighbours.has(id)) continue;
      visited.add(id);
      reached.push({ id, distance: current.distance + 1, path: [...current.path, id] });
    }
  }
  return reached;
}
