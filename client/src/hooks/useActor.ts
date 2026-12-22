import { useSyncExternalStore } from 'react';

const KEY = 'actor';
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const setActor = (name: string) => {
  localStorage.setItem(KEY, name);
  listeners.forEach((listener) => listener());
};

/** The person using this browser. There are no accounts, so the name is asked for once and kept. */
export function useActor() {
  const actor = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) ?? '');
  return [actor, setActor] as const;
}
