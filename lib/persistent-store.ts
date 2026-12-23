"use client";

import { useCallback, useSyncExternalStore } from "react";
import { readStoredValue, writeStoredValue } from "@/lib/storage";

/**
 * Shared localStorage-backed store used by the preferences/data hooks.
 *
 * The store keeps one in-memory snapshot, persists JSON on every accepted
 * change, and syncs across tabs via the `storage` event. Components subscribe
 * through `usePersistentStore` so each hook only owns its parsing, equality,
 * and domain actions instead of duplicating listener plumbing.
 */
export type PersistentStore<T> = {
  readonly key: string;
  getSnapshot: () => T;
  set: (next: T) => void;
  refreshFromStorage: () => void;
  subscribe: (listener: () => void) => () => void;
};

export type PersistentStoreOptions<T> = {
  key: string;
  /** Parse the raw stored string (null when absent) into a valid snapshot. */
  parse: (raw: string | null) => T;
  serialize?: (value: T) => string;
  equals?: (a: T, b: T) => boolean;
};

export function createPersistentStore<T>({
  key,
  parse,
  serialize = (value) => JSON.stringify(value),
  equals = (a, b) => Object.is(a, b),
}: PersistentStoreOptions<T>): PersistentStore<T> {
  const listeners = new Set<() => void>();
  let value = parse(readStoredValue(key));

  function notify() {
    listeners.forEach((listener) => listener());
  }

  return {
    key,
    getSnapshot: () => value,
    set(next) {
      if (equals(value, next)) return;
      value = next;
      writeStoredValue(key, serialize(next));
      notify();
    },
    refreshFromStorage() {
      const next = parse(readStoredValue(key));
      if (equals(value, next)) return;
      value = next;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Subscribe a component to a persistent store. `serverSnapshot` must be a
 * stable value (constant or memoized) for hydration to settle cleanly.
 */
export function usePersistentStore<T>(
  store: PersistentStore<T>,
  serverSnapshot: T
): T {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const unsubscribe = store.subscribe(onChange);
      function onStorage(event: StorageEvent) {
        if (event.key === store.key) store.refreshFromStorage();
      }
      if (typeof window !== "undefined") {
        window.addEventListener("storage", onStorage);
      }
      return () => {
        unsubscribe();
        if (typeof window !== "undefined") {
          window.removeEventListener("storage", onStorage);
        }
      };
    },
    [store]
  );

  return useSyncExternalStore(
    subscribe,
    store.getSnapshot,
    () => serverSnapshot
  );
}
