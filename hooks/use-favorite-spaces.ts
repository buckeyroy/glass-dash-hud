"use client";

import { useSyncExternalStore } from "react";
import { readStoredValue, writeStoredValue } from "@/lib/storage";

export type FavoriteSpace = {
  id: string;
  title: string;
  meta: string;
};

const FAVORITES_KEY = "hud-hf-favorite-spaces-v1";
const SPACE_ID_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SERVER_SNAPSHOT: FavoriteSpace[] = [];

function isFavoriteSpace(value: unknown): value is FavoriteSpace {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<FavoriteSpace>;
  return (
    typeof candidate.id === "string" &&
    SPACE_ID_PATTERN.test(candidate.id) &&
    typeof candidate.title === "string" &&
    typeof candidate.meta === "string"
  );
}

function readFavorites(): FavoriteSpace[] {
  const raw = readStoredValue(FAVORITES_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: FavoriteSpace[] = [];
    for (const item of parsed) {
      if (!isFavoriteSpace(item) || seen.has(item.id)) continue;
      seen.add(item.id);
      result.push(item);
    }
    return result;
  } catch {
    return [];
  }
}

class FavoriteSpacesStore {
  private favorites: FavoriteSpace[] = readFavorites();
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
    return this.favorites;
  }

  refreshFromStorage() {
    const next = readFavorites();
    if (this.areEqual(next)) return;
    this.favorites = next;
    this.notify();
  }

  private persist(next: FavoriteSpace[]) {
    this.favorites = next;
    writeStoredValue(FAVORITES_KEY, JSON.stringify(next));
    this.notify();
  }

  add(space: FavoriteSpace) {
    if (!SPACE_ID_PATTERN.test(space.id)) return;
    if (this.favorites.some((item) => item.id === space.id)) return;
    this.persist([...this.favorites, space]);
  }

  addMany(spaces: FavoriteSpace[]) {
    const seen = new Set(this.favorites.map((item) => item.id));
    const additions = spaces.filter((space) => {
      if (!SPACE_ID_PATTERN.test(space.id) || seen.has(space.id)) return false;
      seen.add(space.id);
      return true;
    });
    if (additions.length === 0) return;
    this.persist([...this.favorites, ...additions]);
  }

  remove(id: string) {
    if (!this.favorites.some((item) => item.id === id)) return;
    this.persist(this.favorites.filter((item) => item.id !== id));
  }

  toggle(space: FavoriteSpace) {
    if (this.favorites.some((item) => item.id === space.id)) {
      this.remove(space.id);
    } else {
      this.add(space);
    }
  }

  private areEqual(next: FavoriteSpace[]) {
    if (next.length !== this.favorites.length) return false;
    return next.every(
      (item, index) =>
        item.id === this.favorites[index].id &&
        item.title === this.favorites[index].title &&
        item.meta === this.favorites[index].meta
    );
  }
}

const store = new FavoriteSpacesStore();

function subscribe(onChange: () => void) {
  const unsubscribe = store.subscribe(onChange);

  function onStorage(event: StorageEvent) {
    if (event.key === FAVORITES_KEY) {
      store.refreshFromStorage();
    }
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

export function useFavoriteSpaces() {
  const favorites = useSyncExternalStore(
    subscribe,
    () => store.getSnapshot(),
    () => SERVER_SNAPSHOT
  );

  const favoriteSet = new Set(favorites.map((item) => item.id));

  return {
    favorites,
    isFavorite: (id: string) => favoriteSet.has(id),
    add: (space: FavoriteSpace) => store.add(space),
    addMany: (spaces: FavoriteSpace[]) => store.addMany(spaces),
    remove: (id: string) => store.remove(id),
    toggle: (space: FavoriteSpace) => store.toggle(space),
  };
}
