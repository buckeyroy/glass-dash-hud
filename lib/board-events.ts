"use client";

export const COLLAPSE_TILE_EVENT = "hud:collapse-tile";
export const RESTORE_TILE_EVENT = "hud:restore-tile";
export const RESTORE_ALL_EVENT = "hud:restore-all";
export const DOCK_PULSE_EVENT = "hud:closed-dock-pulse";
export const DOCK_DEPART_EVENT = "hud:closed-dock-depart";

export type DockDepartDetail = {
  durationMs: number;
};

export type CollapseTileDetail = {
  id: string;
};

export type RestoreTileDetail = {
  id: string;
};

/**
 * Ask the mounted board to collapse a tile with its fly-to-dock animation.
 * Returns true when a board handled the request so the caller can skip an
 * immediate store update (the board unpins the tile once the animation ends).
 */
export function requestTileCollapse(id: string): boolean {
  if (typeof window === "undefined") return false;
  const event = new CustomEvent<CollapseTileDetail>(COLLAPSE_TILE_EVENT, {
    detail: { id },
    cancelable: true,
  });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

/**
 * Ask the mounted board to restore a closed tile onto the grid so existing
 * tiles reflow inside one shared View Transition.
 */
export function requestTileRestore(id: string): boolean {
  if (typeof window === "undefined") return false;
  const event = new CustomEvent<RestoreTileDetail>(RESTORE_TILE_EVENT, {
    detail: { id },
    cancelable: true,
  });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

/** Ask the mounted board to restore every closed tile at once. */
export function requestBoardRestoreAll(): boolean {
  if (typeof window === "undefined") return false;
  const event = new Event(RESTORE_ALL_EVENT, { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

/** Pulse the collapsed-tiles dock when a tile lands in it. */
export function pulseClosedDock() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(DOCK_PULSE_EVENT));
}

/** Outline the collapsed-tiles dock while a collapsed ghost is in flight. */
export function signalDockInFlight(durationMs: number) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<DockDepartDetail>(DOCK_DEPART_EVENT, {
      detail: { durationMs },
    })
  );
}
