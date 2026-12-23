"use client";

import { useCallback, useSyncExternalStore } from "react";
import { readStoredValue, writeStoredValue } from "@/lib/storage";

export type WidgetSize = "normal" | "wide" | "full";
export type WidgetSizes = Record<string, Exclude<WidgetSize, "normal">>;

const EMPTY_SIZES: WidgetSizes = {};

function readSizes(key: string): WidgetSizes {
  const raw = readStoredValue(key);
  if (!raw) return EMPTY_SIZES;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return EMPTY_SIZES;
    const next: WidgetSizes = {};
    for (const [id, size] of Object.entries(parsed as Record<string, unknown>)) {
      if (size === "wide" || size === "full") next[id] = size;
    }
    return next;
  } catch {
    return EMPTY_SIZES;
  }
}

class SizeStore {
  private listeners = new Set<() => void>();
  private sizes: WidgetSizes;

  constructor(public readonly key: string) {
    this.sizes = readSizes(key);
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  getSnapshot() {
    return this.sizes;
  }

  refreshFromStorage() {
    const next = readSizes(this.key);
    if (this.isEqual(next)) return;
    this.sizes = next;
    this.notify();
  }

  setSize(id: string, size: WidgetSize) {
    if ((this.sizes[id] ?? "normal") === size) return;
    const next = { ...this.sizes };
    if (size === "normal") delete next[id];
    else {
      // Only one tile can be full screen at a time.
      if (size === "full") {
        for (const [otherId, otherSize] of Object.entries(next)) {
          if (otherId !== id && otherSize === "full") delete next[otherId];
        }
      }
      next[id] = size;
    }
    this.sizes = next;
    writeStoredValue(this.key, JSON.stringify(next));
    this.notify();
  }

  private isEqual(other: WidgetSizes) {
    const a = Object.entries(this.sizes);
    const b = Object.entries(other);
    return a.length === b.length && a.every(([id, size]) => other[id] === size);
  }
}

const stores = new Map<string, SizeStore>();

function getStore(key: string) {
  const existing = stores.get(key);
  if (existing) return existing;
  const store = new SizeStore(key);
  stores.set(key, store);
  return store;
}

function subscribeKey(key: string, onChange: () => void) {
  const store = getStore(key);
  const unsubscribe = store.subscribe(onChange);
  function onStorage(event: StorageEvent) {
    if (event.key === key) store.refreshFromStorage();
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
}

export function useWidgetSizes(key: string) {
  const sizes = useSyncExternalStore(
    useCallback((onChange: () => void) => subscribeKey(key, onChange), [key]),
    useCallback(() => getStore(key).getSnapshot(), [key]),
    () => EMPTY_SIZES
  );

  const setSize = useCallback(
    (id: string, size: WidgetSize) => {
      getStore(key).setSize(id, size);
    },
    [key]
  );

  const toggleSize = useCallback(
    (id: string, size: "wide" | "full") => {
      const store = getStore(key);
      store.setSize(id, store.getSnapshot()[id] === size ? "normal" : size);
    },
    [key]
  );

  return { sizes, setSize, toggleSize };
}
