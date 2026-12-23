"use client";

import { createPersistentStore, usePersistentStore } from "@/lib/persistent-store";

const EMPTY_TOKEN = "";

const store = createPersistentStore<string>({
  key: "hud-hf-token-v1",
  parse: (raw) => (raw ?? "").trim(),
  serialize: (value) => value,
});

export function useHfToken() {
  const token = usePersistentStore(store, EMPTY_TOKEN);

  return {
    token,
    setToken: (value: string) => store.set(value.trim()),
    clearToken: () => store.set(EMPTY_TOKEN),
  };
}
