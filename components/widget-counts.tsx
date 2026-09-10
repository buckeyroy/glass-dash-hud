"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

type Counts = Record<string, number>;

class CountsStore {
  private counts: Counts = {};
  private listeners = new Set<() => void>();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  set(id: string, count: number) {
    if (this.counts[id] === count) return;
    this.counts = { ...this.counts, [id]: count };
    this.notify();
  }

  clear(id: string) {
    if (this.counts[id] === undefined) return;
    const next = { ...this.counts };
    delete next[id];
    this.counts = next;
    this.notify();
  }

  getSnapshot() {
    return this.counts;
  }
}

const store = new CountsStore();
const EMPTY_COUNTS: Counts = {};

export function reportWidgetCount(id: string, count: number) {
  store.set(id, count);
}

function subscribeCounts(onChange: () => void) {
  return store.subscribe(onChange);
}

type WidgetCountsContextValue = {
  counts: Counts;
  reportCount: (id: string, count: number) => void;
  clearCount: (id: string) => void;
};

const WidgetCountsContext = createContext<WidgetCountsContextValue | null>(
  null
);

export function WidgetCountsProvider({ children }: { children: ReactNode }) {
  const counts = useSyncExternalStore(
    subscribeCounts,
    () => store.getSnapshot(),
    () => EMPTY_COUNTS
  );

  const value = useMemo(
    () => ({
      counts,
      reportCount: (id: string, count: number) => store.set(id, count),
      clearCount: (id: string) => store.clear(id),
    }),
    [counts]
  );

  return (
    <WidgetCountsContext.Provider value={value}>
      {children}
    </WidgetCountsContext.Provider>
  );
}

export function useWidgetCounts() {
  const ctx = useContext(WidgetCountsContext);
  if (!ctx) {
    throw new Error("useWidgetCounts must be used inside WidgetCountsProvider");
  }
  return ctx;
}
