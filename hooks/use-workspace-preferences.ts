"use client";

import { useSyncExternalStore } from "react";
import { readStoredValue } from "@/lib/storage";
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  parseWorkspacePreferences,
  persistWorkspacePreferences,
  readWorkspacePreferences,
  WORKSPACE_PREFERENCES_KEY,
  type WorkspacePreferences,
} from "@/lib/workspace-preferences";

const CHANGE_EVENT = "hud-workspace";
const DEFAULT_SNAPSHOT = JSON.stringify(DEFAULT_WORKSPACE_PREFERENCES);

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
  };
}

function getSnapshot() {
  return readStoredValue(WORKSPACE_PREFERENCES_KEY) ?? DEFAULT_SNAPSHOT;
}

function getServerSnapshot() {
  return DEFAULT_SNAPSHOT;
}

export function useWorkspacePreferences() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = DEFAULT_WORKSPACE_PREFERENCES;
  }
  const preferences = parseWorkspacePreferences(parsed);

  function update(partial: Partial<WorkspacePreferences>) {
    persistWorkspacePreferences(
      parseWorkspacePreferences({ ...readWorkspacePreferences(), ...partial })
    );
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return { preferences, update };
}
