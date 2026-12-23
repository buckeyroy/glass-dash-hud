"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  APPEARANCE_KEY,
  applyAppearance,
  clampAppearance,
  DEFAULT_APPEARANCE,
  persistAppearance,
  readAppearance,
  type Appearance,
} from "@/lib/appearance";
import { readStoredValue } from "@/lib/storage";

const CHANGE_EVENT = "hud-appearance";

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
  };
}

function getSnapshot() {
  return (
    readStoredValue(APPEARANCE_KEY) ?? JSON.stringify(DEFAULT_APPEARANCE)
  );
}

function getServerSnapshot() {
  return JSON.stringify(DEFAULT_APPEARANCE);
}

export function useAppearance() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const appearance = clampAppearance(JSON.parse(raw) as Partial<Appearance>);

  useEffect(() => {
    applyAppearance(appearance);
  }, [appearance]);

  function update(partial: Partial<Appearance>) {
    persistAppearance(clampAppearance({ ...readAppearance(), ...partial }));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return { appearance, update };
}
