"use client";

import { useCallback } from "react";
import {
  createPersistentStore,
  usePersistentStore,
  type PersistentStore,
} from "@/lib/persistent-store";

export type WidgetSize = "normal" | "wide" | "full";
export type WidgetSizes = Record<string, Exclude<WidgetSize, "normal">>;

const EMPTY_SIZES: WidgetSizes = {};

function parseSizes(raw: string | null): WidgetSizes {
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

function areSizesEqual(a: WidgetSizes, b: WidgetSizes) {
  const entries = Object.entries(a);
  return (
    entries.length === Object.keys(b).length &&
    entries.every(([id, size]) => b[id] === size)
  );
}

const stores = new Map<string, PersistentStore<WidgetSizes>>();

function getStore(key: string) {
  const existing = stores.get(key);
  if (existing) return existing;
  const store = createPersistentStore<WidgetSizes>({
    key,
    parse: parseSizes,
    equals: areSizesEqual,
  });
  stores.set(key, store);
  return store;
}

export function useWidgetSizes(key: string) {
  const sizes = usePersistentStore(getStore(key), EMPTY_SIZES);

  const setSize = useCallback(
    (id: string, size: WidgetSize) => {
      const store = getStore(key);
      const current = store.getSnapshot();
      if ((current[id] ?? "normal") === size) return;
      const next = { ...current };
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
      store.set(next);
    },
    [key]
  );

  const toggleSize = useCallback(
    (id: string, size: "wide" | "full") => {
      const store = getStore(key);
      const current = store.getSnapshot();
      setSize(id, current[id] === size ? "normal" : size);
    },
    [key, setSize]
  );

  return { sizes, setSize, toggleSize };
}
