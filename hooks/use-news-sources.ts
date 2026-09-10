"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_ACTIVE_SOURCE_IDS,
  NEWS_SOURCES,
} from "@/lib/news-sources";

const ACTIVE_SOURCES_KEY = "apex-news-active-sources-v1";
const CHANGE_EVENT = "apex-news-active-sources-change";

function readActiveIds(): string[] {
  if (typeof window === "undefined") return DEFAULT_ACTIVE_SOURCE_IDS;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SOURCES_KEY);
    if (!raw) return DEFAULT_ACTIVE_SOURCE_IDS;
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

class ActiveSourcesStore {
  private ids: string[] = readActiveIds();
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

  getSnapshot() {
    return this.ids;
  }

  refreshFromStorage() {
    const next = readActiveIds();
    if (this.areEqual(next)) return;
    this.ids = next;
    this.notify();
  }

  set(ids: string[]) {
    const valid = new Set(NEWS_SOURCES.map((s) => s.id));
    const filtered = ids.filter((id) => valid.has(id));
    const next = filtered.length > 0 ? filtered : DEFAULT_ACTIVE_SOURCE_IDS;
    if (this.areEqual(next)) return;
    this.ids = next;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACTIVE_SOURCES_KEY, JSON.stringify(next));
    }
    this.notify();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(CHANGE_EVENT));
    }
  }

  private areEqual(next: string[]) {
    if (next.length !== this.ids.length) return false;
    return next.every((id, i) => id === this.ids[i]);
  }
}

const store = new ActiveSourcesStore();

function subscribe(onChange: () => void) {
  const unsubscribe = store.subscribe(onChange);

  function onStorage(event: StorageEvent) {
    if (event.key === ACTIVE_SOURCES_KEY) {
      store.refreshFromStorage();
    }
  }

  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, onChange);
  }
  return () => {
    unsubscribe();
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGE_EVENT, onChange);
    }
  };
}

export function useNewsSources() {
  const activeIds = useSyncExternalStore(
    subscribe,
    () => store.getSnapshot(),
    () => DEFAULT_ACTIVE_SOURCE_IDS
  );

  const activeSet = new Set(activeIds);
  const activeSources = NEWS_SOURCES.filter((source) => activeSet.has(source.id));

  function toggle(id: string) {
    store.set(
      activeSet.has(id)
        ? activeIds.filter((active) => active !== id)
        : [...activeIds, id]
    );
  }

  function setActive(ids: string[]) {
    store.set(ids);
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
    setActive,
    reset,
    selectAll,
  };
}
