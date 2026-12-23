"use client";

import { useCallback, useMemo } from "react";
import {
  createPersistentStore,
  usePersistentStore,
  type PersistentStore,
} from "@/lib/persistent-store";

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

function defaultOrder(allIds: string[], defaultPinned: string[]): WidgetOrder {
  return {
    pinned: defaultPinned,
    unpinned: allIds.filter((id) => !defaultPinned.includes(id)),
  };
}

function parseStoredOrder(
  raw: string | null,
  allIds: string[],
  defaultPinned: string[]
): WidgetOrder {
  if (!raw) return defaultOrder(allIds, defaultPinned);
  try {
    return normalizeOrder(
      JSON.parse(raw) as Partial<WidgetOrder>,
      allIds,
      defaultPinned
    );
  } catch {
    return defaultOrder(allIds, defaultPinned);
  }
}

function areOrdersEqual(a: WidgetOrder, b: WidgetOrder): boolean {
  return (
    a.pinned.length === b.pinned.length &&
    a.unpinned.length === b.unpinned.length &&
    a.pinned.every((id, i) => id === b.pinned[i]) &&
    a.unpinned.every((id, i) => id === b.unpinned[i])
  );
}

type OrderStore = PersistentStore<WidgetOrder> & {
  setOrder: (next: Partial<WidgetOrder>) => void;
};

const stores = new Map<string, OrderStore>();

function getStore(
  key: string,
  allIds: string[],
  defaultPinned: string[]
): OrderStore {
  const existing = stores.get(key);
  if (existing) return existing;

  const base = createPersistentStore<WidgetOrder>({
    key,
    parse: (raw) => parseStoredOrder(raw, allIds, defaultPinned),
    equals: areOrdersEqual,
  });
  const store: OrderStore = {
    ...base,
    setOrder(next) {
      base.set(normalizeOrder(next, allIds, defaultPinned));
    },
  };
  stores.set(key, store);
  return store;
}

export function useWidgetOrder(
  key: string,
  allIds: string[],
  defaultPinned: string[]
) {
  const serverSnapshot = useMemo(
    () => defaultOrder(allIds, defaultPinned),
    [allIds, defaultPinned]
  );
  const order = usePersistentStore(
    useMemo(
      () => getStore(key, allIds, defaultPinned),
      [key, allIds, defaultPinned]
    ),
    serverSnapshot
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
      const isPinning = !current.pinned.includes(activeId);
      const pinned = current.pinned.filter((id) => id !== activeId);
      const insertAt = beforeId ? pinned.indexOf(beforeId) : pinned.length;
      const nextPinned =
        insertAt === -1
          ? [...pinned, activeId]
          : [...pinned.slice(0, insertAt), activeId, ...pinned.slice(insertAt)];

      if (isPinning) {
        const unpinned = current.unpinned.filter((id) => id !== activeId);
        store.setOrder({ pinned: nextPinned, unpinned });
        return;
      }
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

  const unpinMany = useCallback(
    (activeIds: string[]) => {
      if (activeIds.length === 0) return;
      const store = getStore(key, allIds, defaultPinned);
      const current = store.getSnapshot();
      const moving = new Set(
        current.pinned.filter((id) => activeIds.includes(id))
      );
      if (moving.size === 0) return;
      const pinned = current.pinned.filter((id) => !moving.has(id));
      const moved = current.pinned.filter((id) => moving.has(id));
      const unpinned = [
        ...current.unpinned.filter((id) => !moving.has(id)),
        ...moved,
      ];
      store.setOrder({ pinned, unpinned });
    },
    [key, allIds, defaultPinned]
  );

  const restoreAll = useCallback(() => {
    const store = getStore(key, allIds, defaultPinned);
    const current = store.getSnapshot();
    if (current.unpinned.length === 0) return;
    store.setOrder({
      pinned: [...current.pinned, ...current.unpinned],
      unpinned: [],
    });
  }, [key, allIds, defaultPinned]);

  const togglePinned = useCallback(
    (activeId: string) => {
      const store = getStore(key, allIds, defaultPinned);
      const current = store.getSnapshot();
      if (current.pinned.includes(activeId)) {
        const pinned = current.pinned.filter((id) => id !== activeId);
        const unpinned = [
          ...current.unpinned.filter((id) => id !== activeId),
          activeId,
        ];
        store.setOrder({ pinned, unpinned });
        return;
      }
      const unpinned = current.unpinned.filter((id) => id !== activeId);
      store.setOrder({ pinned: [...current.pinned, activeId], unpinned });
    },
    [key, allIds, defaultPinned]
  );

  return {
    order,
    reorderPinned,
    unpin,
    unpinMany,
    restoreAll,
    togglePinned,
    update,
  };
}
