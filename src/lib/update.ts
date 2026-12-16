// « Nouvelle version disponible » : le service worker signale une mise à jour en attente.
import { useSyncExternalStore } from 'react';

let apply: (() => Promise<void>) | null = null;
const listeners = new Set<() => void>();

export function setUpdateReady(fn: () => Promise<void>): void {
  apply = fn;
  listeners.forEach((l) => l());
}

export function useUpdateReady(): (() => Promise<void>) | null {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => apply);
}
