"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { readStoredValue, writeStoredValue } from "@/lib/storage";

export type WidgetOrder = {
  pinned: string[];
  unpinned: string[];
};

function normalizeOrder(
  saved: Partial<WidgetOrder>,
  allIds: string[],
  defaultPinned: string[]
): WidgetOrder {
  const valid = new Set(allIds);
  const savedPinned = (saved.pinned ?? [])
    .filter((id) => valid.has(id))
    .filter((id, i, arr) => arr.indexOf(id) === i);
  const unpinned = (saved.unpinned ?? [])
    .filter((id) => valid.has(id) && !savedPinned.includes(id))
    .filter((id, i, arr) => arr.indexOf(id) === i);
  const pinned = savedPinned.length
    ? savedPinned
    : defaultPinned.filter((id) => valid.has(id) && !unpinned.includes(id));
  const seen = new Set([...pinned, ...unpinned]);
  const missing = allIds.filter((id) => !seen.has(id));

  return {
    pinned,
    unpinned: [...unpinned, ...missing],
  };
}

class OrderStore {
  private listeners = new Set<() => void>();
  private order: WidgetOrder;

  constructor(
    public readonly key: string,
    private allIds: string[],
    private defaultPinned: string[]
  ) {
    this.order = this.read();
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

  private read(): WidgetOrder {
    if (typeof window === "undefined") {
      return {
        pinned: this.defaultPinned,
        unpinned: this.allIds.filter((id) => !this.defaultPinned.includes(id)),
      };
    }
    const raw = readStoredValue(this.key);
    try {
      return normalizeOrder(
        raw ? (JSON.parse(raw) as Partial<WidgetOrder>) : {},
        this.allIds,
        this.defaultPinned
      );
    } catch {
      return {
        pinned: this.defaultPinned,
        unpinned: this.allIds.filter((id) => !this.defaultPinned.includes(id)),
      };
    }
  }

  getSnapshot() {
    return this.order;
  }

  setOrder(next: WidgetOrder) {
    const normalized = normalizeOrder(next, this.allIds, this.defaultPinned);
    if (this.isEqual(normalized)) return;
    this.order = normalized;
    writeStoredValue(this.key, JSON.stringify(normalized));
    this.notify();
  }

  refreshFromStorage() {
    const next = this.read();
    if (this.isEqual(next)) return;
    this.order = next;
    this.notify();
  }

  private isEqual(other: WidgetOrder): boolean {
    return (
      this.order.pinned.length === other.pinned.length &&
      this.order.unpinned.length === other.unpinned.length &&
      this.order.pinned.every((id, i) => id === other.pinned[i]) &&
      this.order.unpinned.every((id, i) => id === other.unpinned[i])
    );
  }
}

const stores = new Map<string, OrderStore>();

function getStore(
  key: string,
  allIds: string[],
  defaultPinned: string[]
): OrderStore {
  const existing = stores.get(key);
  if (existing) return existing;
  const store = new OrderStore(key, allIds, defaultPinned);
  stores.set(key, store);
  return store;
}

export function useWidgetOrder(
  key: string,
  allIds: string[],
  defaultPinned: string[]
) {
  const serverSnapshot = useMemo(
    () => ({
      pinned: defaultPinned,
      unpinned: allIds.filter((id) => !defaultPinned.includes(id)),
    }),
    [allIds, defaultPinned]
  );

  const order = useSyncExternalStore(
    useCallback(
      (listener: () => void) => {
        const store = getStore(key, allIds, defaultPinned);
        const unsubscribe = store.subscribe(listener);

        function onStorage(event: StorageEvent) {
          if (event.key === key) {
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
      },
      [key, allIds, defaultPinned]
    ),
    useCallback(
      () => getStore(key, allIds, defaultPinned).getSnapshot(),
      [key, allIds, defaultPinned]
    ),
    () => serverSnapshot
  );

  const update = useCallback(
    (next: WidgetOrder) => {
      getStore(key, allIds, defaultPinned).setOrder(next);
    },
    [key, allIds, defaultPinned]
  );

  const reorderPinned = useCallback(
    (activeId: string, beforeId: string | null) => {
      const store = getStore(key, allIds, defaultPinned);
      const current = store.getSnapshot();
      if (!current.pinned.includes(activeId)) {
        // Pinning from unpinned.
        const unpinned = current.unpinned.filter((id) => id !== activeId);
        const pinned = current.pinned.filter((id) => id !== activeId);
        const insertAt = beforeId ? pinned.indexOf(beforeId) : pinned.length;
        const nextPinned =
          insertAt === -1
            ? [...pinned, activeId]
            : [
                ...pinned.slice(0, insertAt),
                activeId,
                ...pinned.slice(insertAt),
              ];
        store.setOrder({ pinned: nextPinned, unpinned });
        return;
      }

      // Reordering within pinned.
      const pinned = current.pinned.filter((id) => id !== activeId);
      const insertAt = beforeId ? pinned.indexOf(beforeId) : pinned.length;
      const nextPinned =
        insertAt === -1
          ? [...pinned, activeId]
          : [
              ...pinned.slice(0, insertAt),
              activeId,
              ...pinned.slice(insertAt),
            ];
      store.setOrder({ ...current, pinned: nextPinned });
    },
    [key, allIds, defaultPinned]
  );

  const unpin = useCallback(
    (activeId: string) => {
      const store = getStore(key, allIds, defaultPinned);
      const current = store.getSnapshot();
      if (!current.pinned.includes(activeId)) return;
      const pinned = current.pinned.filter((id) => id !== activeId);
      const unpinned = [
        ...current.unpinned.filter((id) => id !== activeId),
        activeId,
      ];
      store.setOrder({ pinned, unpinned });
    },
    [key, allIds, defaultPinned]
  );

  return { order, reorderPinned, unpin, update };
}
