"use client";

import {
  createPersistentStore,
  usePersistentStore,
} from "@/lib/persistent-store";
import {
  DEFAULT_ACTIVE_SOURCE_IDS,
  NEWS_SOURCES,
} from "@/lib/news-sources";

const ACTIVE_SOURCES_KEY = "hud-news-active-sources-v1";

function parseActiveIds(raw: string | null): string[] {
  if (!raw) return DEFAULT_ACTIVE_SOURCE_IDS;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_ACTIVE_SOURCE_IDS;
    const valid = new Set(NEWS_SOURCES.map((s) => s.id));
    const filtered = parsed.filter(
      (id): id is string => typeof id === "string" && valid.has(id)
    );
    return filtered.length > 0 ? filtered : DEFAULT_ACTIVE_SOURCE_IDS;
  } catch {
    return DEFAULT_ACTIVE_SOURCE_IDS;
  }
}

function areIdsEqual(a: string[], b: string[]) {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

const store = createPersistentStore<string[]>({
  key: ACTIVE_SOURCES_KEY,
  parse: parseActiveIds,
  equals: areIdsEqual,
});

export function useNewsSources() {
  const activeIds = usePersistentStore(store, DEFAULT_ACTIVE_SOURCE_IDS);

  const activeSet = new Set(activeIds);
  const activeSources = NEWS_SOURCES.filter((source) => activeSet.has(source.id));

  function set(ids: string[]) {
    const valid = new Set(NEWS_SOURCES.map((s) => s.id));
    const filtered = ids.filter((id) => valid.has(id));
    store.set(filtered.length > 0 ? filtered : DEFAULT_ACTIVE_SOURCE_IDS);
  }

  function toggle(id: string) {
    set(
      activeSet.has(id)
        ? activeIds.filter((active) => active !== id)
        : [...activeIds, id]
    );
  }

  function reset() {
    store.set(DEFAULT_ACTIVE_SOURCE_IDS);
  }

  function selectAll() {
    store.set(NEWS_SOURCES.map((s) => s.id));
  }

  return {
    activeIds,
    activeSources,
    allSources: NEWS_SOURCES,
    isActive: (id: string) => activeSet.has(id),
    toggle,
    setActive: set,
    reset,
    selectAll,
  };
}
