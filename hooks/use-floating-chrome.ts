"use client";

import { useCallback, useRef, useState } from "react";
import { readStoredValue, writeStoredValue } from "@/lib/storage";

/** Fraction of the glass tint that is removed (0 = solid, 0.9 = very clear). */
export const DEFAULT_FLOATING_TRANSPARENCY = 0.58;
export const MAX_FLOATING_TRANSPARENCY = 0.9;
const MIN_PANEL_ALPHA = 0.06;

type FloatingChromeState = {
  transparency: number;
  pinned: boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function readChrome(storageKey: string): FloatingChromeState {
  const raw = readStoredValue(storageKey);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<FloatingChromeState>;
      const transparency =
        typeof parsed.transparency === "number" &&
        Number.isFinite(parsed.transparency)
          ? clamp(parsed.transparency, 0, MAX_FLOATING_TRANSPARENCY)
          : DEFAULT_FLOATING_TRANSPARENCY;
      return {
        transparency,
        pinned: parsed.pinned === true,
      };
    } catch {
      // fall through to defaults
    }
  }
  return {
    transparency: DEFAULT_FLOATING_TRANSPARENCY,
    pinned: false,
  };
}

function panelAlphaFor(transparency: number) {
  return Math.max(
    MIN_PANEL_ALPHA,
    1 - clamp(transparency, 0, MAX_FLOATING_TRANSPARENCY)
  );
}

export function useFloatingChrome(storageKey: string) {
  const [state, setState] = useState<FloatingChromeState>(() =>
    readChrome(storageKey)
  );
  const stateRef = useRef(state);

  const update = useCallback(
    (patch: Partial<FloatingChromeState>) => {
      const next = { ...stateRef.current, ...patch };
      stateRef.current = next;
      setState(next);
      writeStoredValue(storageKey, JSON.stringify(next));
    },
    [storageKey]
  );

  const setTransparency = useCallback(
    (transparency: number) => {
      update({
        transparency: clamp(transparency, 0, MAX_FLOATING_TRANSPARENCY),
      });
    },
    [update]
  );

  const togglePinned = useCallback(() => {
    update({ pinned: !stateRef.current.pinned });
  }, [update]);

  return {
    transparency: state.transparency,
    pinned: state.pinned,
    panelAlpha: panelAlphaFor(state.transparency),
    setTransparency,
    togglePinned,
  };
}
