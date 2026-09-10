"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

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
  const pinned = (saved.pinned ?? [])
    .filter((id) => valid.has(id))
    .filter((id, i, arr) => arr.indexOf(id) === i);
  const unpinned = (saved.unpinned ?? [])
    .filter((id) => valid.has(id) && !pinned.includes(id))
    .filter((id, i, arr) => arr.indexOf(id) === i);
  const seen = new Set([...pinned, ...unpinned]);
  const missing = allIds.filter((id) => !seen.has(id));

  return {
    pinned: pinned.length ? pinned : defaultPinned,
    unpinned: [...unpinned, ...missing],
  };
}

function readOrder(
  key: string,
  allIds: string[],
  defaultPinned: string[]
): WidgetOrder {
  if (typeof window === "undefined") {
    return { pinned: defaultPinned, unpinned: allIds.filter((id) => !defaultPinned.includes(id)) };
  }
  try {
    const raw = window.localStorage.getItem(key);
    return normalizeOrder(raw ? (JSON.parse(raw) as Partial<WidgetOrder>) : {}, allIds, defaultPinned);
  } catch {
    return {
      pinned: defaultPinned,
      unpinned: allIds.filter((id) => !defaultPinned.includes(id)),
    };
  }
}

function writeOrder(key: string, order: WidgetOrder) {
  window.localStorage.setItem(key, JSON.stringify(order));
}

class OrderStore {
  private listeners = new Set<() => void>();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify() {
    this.listeners.forEach((listener) => listener());
  }
}

const store = new OrderStore();

export function useWidgetOrder(
  key: string,
  allIds: string[],
  defaultPinned: string[]
) {
  const params = useMemo(
    () => ({ key, allIds, defaultPinned }),
    [key, allIds, defaultPinned]
  );

  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(listener),
    []
  );

  const getSnapshot = useCallback(
    () => readOrder(params.key, params.allIds, params.defaultPinned),
    [params]
  );

  const getServerSnapshot = useMemo(
    () => ({
      pinned: params.defaultPinned,
      unpinned: params.allIds.filter((id) => !params.defaultPinned.includes(id)),
    }),
    [params]
  );

  const order = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => getServerSnapshot
  );

  const update = useCallback(
    (next: WidgetOrder) => {
      const normalized = normalizeOrder(next, params.allIds, params.defaultPinned);
      writeOrder(params.key, normalized);
      store.notify();
    },
    [params]
  );

  const reorderPinned = useCallback(
    (activeId: string, beforeId: string | null) => {
      const current = readOrder(params.key, params.allIds, params.defaultPinned);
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
        update({ pinned: nextPinned, unpinned });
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
      update({ ...current, pinned: nextPinned });
    },
    [params, update]
  );

  const unpin = useCallback(
    (activeId: string) => {
      const current = readOrder(params.key, params.allIds, params.defaultPinned);
      if (!current.pinned.includes(activeId)) return;
      const pinned = current.pinned.filter((id) => id !== activeId);
      const unpinned = [
        ...current.unpinned.filter((id) => id !== activeId),
        activeId,
      ];
      update({ pinned, unpinned });
    },
    [params, update]
  );

  return { order, reorderPinned, unpin, update };
}
