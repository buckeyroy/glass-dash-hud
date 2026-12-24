"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  Columns2,
  GripVertical,
  Layers,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  Plus,
  RefreshCw,
  RotateCcw,
  WifiOff,
} from "lucide-react";
import {
  COLLAPSE_TILE_EVENT,
  pulseClosedDock,
  signalDockInFlight,
  RESTORE_ALL_EVENT,
  RESTORE_TILE_EVENT,
  type CollapseTileDetail,
  type RestoreTileDetail,
} from "@/lib/board-events";
import { useMotionEnabled } from "@/hooks/use-motion-enabled";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useWidgetSizes, type WidgetSize } from "@/hooks/use-widget-sizes";
import { assertNever } from "@/lib/types";

const AUTO_REFRESH_MS = 5 * 60 * 1000;
const FLIP_MS = 340;
const FLIP_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const FLIP_SPRING_EASING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
// Longest exit animation (Motion: Cinematic) is 420ms, so keep ghost portals
// mounted until the final staggered tile has finished flying to the dock.
const EXIT_CLEANUP_MS = 460;
const EXIT_STAGGER_MS = 28;
// Restored tiles cascade in with a short per-index delay.
const ENTER_ANIM_MS = 380;
const ENTER_STAGGER_STEP_MS = 42;
const ENTER_STAGGER_MAX_INDEX = 8;
const ENTER_STAGGER_WINDOW_MS = 480;

export type WidgetMode = "preview" | "expanded";

export type BoardCard = {
  id: string;
  title: string;
  kicker: string;
  accent: string;
  render: (mode: WidgetMode, refreshKey: number) => ReactNode;
};

type ExpandingBoardProps = {
  cards: BoardCard[];
  sizesKey: string;
  pinnedIds: string[];
  unpinnedIds?: string[];
  onReorderPinned: (activeId: string, beforeId: string | null) => void;
  onUnpin: (id: string) => void;
  onUnpinMany?: (ids: string[]) => void;
  onRestoreAll?: () => void;
};

type ExitMotion = {
  dx: number;
  dy: number;
  scale: number;
  delay: number;
  title: string;
  accent: string;
  rect: { left: number; top: number; width: number; height: number };
};

function isClosedTileDrag(event: React.DragEvent) {
  return event.dataTransfer.types.includes("application/x-hud-closed-tile");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Fluid / Cinematic settle with a subtle overshoot; Subtle stays linear-ish. */
function currentFlipEasing() {
  const motion = document.documentElement.dataset.motion;
  return motion === "fluid" || motion === "cinematic"
    ? FLIP_SPRING_EASING
    : FLIP_EASING;
}

/** Find the visible "Closed tiles" dock (desktop rail or mobile chips). */
function measureDockTarget(): DOMRect | null {
  const candidates = document.querySelectorAll<HTMLElement>(
    '[data-closed-dock="true"], [data-closed-dock-mobile="true"]'
  );
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return rect;
  }
  return null;
}

function measureExitMotion(
  ids: string[],
  slots: Map<string, HTMLDivElement>,
  cards: Map<string, HTMLElement>,
  meta: Map<string, BoardCard>
): Record<string, ExitMotion> {
  const dock = measureDockTarget();
  const viewportHeight = window.innerHeight;
  const motion: Record<string, ExitMotion> = {};
  ids.forEach((id, index) => {
    const el = slots.get(id) ?? cards.get(id);
    const card = meta.get(id);
    if (!el || !card) return;
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const targetX = dock ? dock.left + dock.width / 2 : 32;
    const targetY = dock
      ? dock.top + dock.height / 2
      : clamp(centerY, 96, viewportHeight - 96);
    const scale = dock
      ? clamp(
          Math.max(dock.width / rect.width, dock.height / rect.height) * 0.7,
          0.14,
          0.42
        )
      : 0.16;
    motion[id] = {
      dx: Math.round(targetX - centerX),
      dy: Math.round(targetY - centerY),
      scale: Number(scale.toFixed(3)),
      delay: index * EXIT_STAGGER_MS,
      title: card.title,
      accent: card.accent,
      rect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    };
  });
  return motion;
}

export function ExpandingBoard({
  cards,
  sizesKey,
  pinnedIds,
  unpinnedIds = [],
  onReorderPinned,
  onUnpin,
  onUnpinMany,
  onRestoreAll,
}: ExpandingBoardProps) {
  const online = useOnlineStatus();
  const motionEnabled = useMotionEnabled();
  const { sizes, setSize, toggleSize } = useWidgetSizes(sizesKey);
  const [dragId, setDragId] = useState<string | null>(null);
  const [refreshKeys, setRefreshKeys] = useState<Record<string, number>>({});
  const [refreshedAt, setRefreshedAt] = useState<Record<string, string>>({});
  const [exiting, setExiting] = useState<string[]>([]);
  const [exitMotion, setExitMotion] = useState<Record<string, ExitMotion>>({});
  const enterBatchRef = useRef<{ startedAt: number; nextIndex: number } | null>(
    null
  );
  const enteringRef = useRef<Map<string, { index: number; expiresAt: number }>>(
    new Map()
  );

  const byId = new Map(cards.map((card) => [card.id, card]));
  const pinned = pinnedIds
    .map((id) => byId.get(id))
    .filter(Boolean) as BoardCard[];
  const hasPinnedTiles = pinned.length > 0;

  // FLIP: keep refs to each grid slot and its last measured rect so reorder /
  // pin / unpin / resize animate neighbouring tiles sliding and the tile that
  // changed size scaling into its new footprint.
  const flipRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const flipCards = useRef<Map<string, HTMLElement>>(new Map());
  const prevRects = useRef<Map<string, DOMRect>>(new Map());
  const timers = useRef<number[]>([]);
  const draggingClosedTile = dragId?.startsWith("closed:") ?? false;

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  function schedule(callback: () => void, ms: number) {
    const timer = window.setTimeout(callback, ms);
    timers.current.push(timer);
  }

  // Sidebar and dock clicks route through the board so they share the same
  // fly-out / restore choreography as the tile header controls.
  const actionsRef = useRef<{
    collapse: (id: string) => void;
    restore: (id: string) => void;
    restoreAll: () => void;
  }>({
    collapse: () => {},
    restore: () => {},
    restoreAll: () => {},
  });

  useEffect(() => {
    function onCollapse(event: Event) {
      const id = (event as CustomEvent<CollapseTileDetail>).detail?.id;
      if (!id || !pinnedRef.current.includes(id)) return;
      event.preventDefault();
      actionsRef.current.collapse(id);
    }
    function onRestore(event: Event) {
      const id = (event as CustomEvent<RestoreTileDetail>).detail?.id;
      if (!id) return;
      event.preventDefault();
      actionsRef.current.restore(id);
    }
    function onRestoreAll(event: Event) {
      event.preventDefault();
      actionsRef.current.restoreAll();
    }
    window.addEventListener(COLLAPSE_TILE_EVENT, onCollapse);
    window.addEventListener(RESTORE_TILE_EVENT, onRestore);
    window.addEventListener(RESTORE_ALL_EVENT, onRestoreAll);
    return () => {
      window.removeEventListener(COLLAPSE_TILE_EVENT, onCollapse);
      window.removeEventListener(RESTORE_TILE_EVENT, onRestore);
      window.removeEventListener(RESTORE_ALL_EVENT, onRestoreAll);
    };
  }, []);

  function moveTile(id: string, beforeId: string | null) {
    onReorderPinned(id, beforeId);
    setDragId(null);
  }

  function restoreTile(id: string) {
    if (!byId.has(id) || pinnedRef.current.includes(id)) return;
    onReorderPinned(id, null);
  }

  function restoreAllTiles() {
    if (!onRestoreAll) return;
    onRestoreAll();
  }

  function resizeTile(id: string, target: "wide" | "full") {
    toggleSize(id, target);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      const fullId = Object.entries(sizes).find(([, size]) => size === "full")?.[0];
      if (fullId) resizeTile(fullId, "full");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // resizeTile is intentionally read fresh from closure state each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sizes, setSize, motionEnabled]);

  useLayoutEffect(() => {
    const next = new Map<string, DOMRect>();
    flipRefs.current.forEach((el, id) => next.set(id, el.getBoundingClientRect()));

    if (motionEnabled) {
      next.forEach((rect, id) => {
        const old = prevRects.current.get(id);
        if (!old) return;
        const dx = old.left - rect.left;
        const dy = old.top - rect.top;
        const sx = old.width > 0 ? old.width / rect.width : 1;
        const sy = old.height > 0 ? old.height / rect.height : 1;
        const translated = dx !== 0 || dy !== 0;
        const scaled = Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01;
        if (!translated && !scaled) return;

        const el = flipRefs.current.get(id);
        const card = flipCards.current.get(id);
        if (!el) return;

        // Tiles that appear or disappear in this pass would otherwise capture
        // the placeholder frame and animate from a zero-size ghost.
        if (el.style.transition) {
          el.style.transition = "";
          el.style.transform = "";
        }

        const parts: string[] = [];
        if (translated) parts.push(`translate(${dx}px, ${dy}px)`);
        if (scaled && card) parts.push(`scale(${sx}, ${sy})`);
        if (!parts.length) return;
        el.style.transition = "transform 0s";
        el.style.transform = parts.join(" ");
        if (scaled && card) {
          card.style.transition = "transform 0s";
          card.style.transformOrigin = "top left";
        }
        requestAnimationFrame(() => {
          const easing = currentFlipEasing();
          el.style.transition = `transform ${FLIP_MS}ms ${easing}`;
          el.style.transform = "";
          if (scaled && card) {
            card.style.transition = `transform ${FLIP_MS}ms ${easing}`;
            card.style.transform = "";
          }
        });

        let finished = false;
        const clear = () => {
          if (finished) return;
          finished = true;
          el.style.transition = "";
          el.removeEventListener("transitionend", clear);
          if (scaled && card) {
            card.style.transition = "";
            card.style.transformOrigin = "";
            card.removeEventListener("transitionend", clear);
          }
        };
        schedule(clear, FLIP_MS + 120);
        el.addEventListener("transitionend", clear);
        if (scaled && card) card.addEventListener("transitionend", clear);
      });
    }
    prevRects.current = next;
  }, [pinnedIds, sizes, motionEnabled]);

  // Collapse animates fixed-position ghost tiles toward the dock while the
  // real tiles leave the grid immediately, so the remaining tiles reflow via
  // FLIP and the ghosts fly across the scroll container edge.
  function collapseTiles(ids: string[]) {
    const unique = ids.filter(
      (id, index) =>
        ids.indexOf(id) === index &&
        pinnedRef.current.includes(id) &&
        !exitingRef.current.includes(id)
    );
    if (unique.length === 0) return;
    if (!motionEnabled) {
      if (onUnpinMany) onUnpinMany(unique);
      else unique.forEach((id) => onUnpin(id));
      pulseClosedDock();
      return;
    }
    const motion = measureExitMotion(
      unique,
      flipRefs.current,
      flipCards.current,
      byId
    );
    const maxDelay = Math.max(
      0,
      ...Object.values(motion).map((item) => item.delay)
    );
    setExitMotion((current) => ({ ...current, ...motion }));
    setExiting((current) => [...current, ...unique]);
    if (measureDockTarget()) {
      signalDockInFlight(maxDelay + EXIT_CLEANUP_MS);
    }
    if (onUnpinMany) onUnpinMany(unique);
    else unique.forEach((id) => onUnpin(id));
    schedule(() => {
      setExiting((current) => current.filter((id) => !unique.includes(id)));
      setExitMotion((current) => {
        const next = { ...current };
        for (const id of unique) delete next[id];
        return next;
      });
      pulseClosedDock();
    }, maxDelay + EXIT_CLEANUP_MS);
  }

  function handleUnpin(id: string) {
    collapseTiles([id]);
  }

  function handleUnpinAll() {
    collapseTiles(pinnedRef.current);
  }

  const pinnedRef = useRef(pinnedIds);
  pinnedRef.current = pinnedIds;
  const exitingRef = useRef(exiting);
  exitingRef.current = exiting;
  actionsRef.current = {
    collapse: handleUnpin,
    restore: restoreTile,
    restoreAll: restoreAllTiles,
  };
  useEffect(() => {
    const interval = setInterval(() => {
      pinnedRef.current.forEach((id) => refreshWidget(id));
    }, AUTO_REFRESH_MS);
    return () => clearInterval(interval);
  }, []);

  function refreshWidget(id: string) {
    setRefreshKeys((current) => ({
      ...current,
      [id]: (current[id] ?? 0) + 1,
    }));
    setRefreshedAt((current) => ({
      ...current,
      [id]: new Intl.DateTimeFormat("en", {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date()),
    }));
  }

  // Tiles that were already on screen when this board mounted stay quiet on
  // re-renders and workspace switches; only freshly pinned tiles get is-entering.
  // Restores that land within the same short window are batched so their
  // fly-in delays cascade instead of all firing at index 0.
  const seenScope = seenForScope(sizesKey);
  const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
  for (const [id, info] of enteringRef.current) {
    if (info.expiresAt <= nowMs || !pinnedIds.includes(id)) {
      enteringRef.current.delete(id);
    }
  }
  const enteringIds = new Map<string, number>();
  for (const card of pinned) {
    const active = enteringRef.current.get(card.id);
    if (active) {
      enteringIds.set(card.id, active.index);
      continue;
    }
    if (seenScope.has(card.id)) continue;
    const batch = enterBatchRef.current;
    if (!batch || nowMs - batch.startedAt > ENTER_STAGGER_WINDOW_MS) {
      enterBatchRef.current = { startedAt: nowMs, nextIndex: 0 };
    }
    const currentBatch = enterBatchRef.current!;
    const index = Math.min(currentBatch.nextIndex, ENTER_STAGGER_MAX_INDEX);
    currentBatch.nextIndex += 1;
    enteringRef.current.set(card.id, {
      index,
      expiresAt: nowMs + ENTER_ANIM_MS + index * ENTER_STAGGER_STEP_MS + 120,
    });
    enteringIds.set(card.id, index);
  }
  useEffect(() => {
    pinnedIds.forEach((id) => seenScope.add(id));
    const pinnedSet = new Set(pinnedIds);
    for (const id of [...seenScope]) {
      if (!pinnedSet.has(id)) seenScope.delete(id);
    }
  }, [pinnedIds, seenScope]);

  const closedCount = unpinnedIds.filter((id) => byId.has(id)).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-8">
      <section aria-labelledby="at-a-glance">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="at-a-glance" className="text-lg font-semibold">
              At a glance
            </h2>
            <p className="mt-1 text-sm text-white/55">
              Drag to reorder. Collapse tiles into the side panel, then bring
              back only the ones you want to focus on.
            </p>
          </div>
          {hasPinnedTiles ? (
            <button
              type="button"
              onClick={handleUnpinAll}
              title="Collapse every tile into the side panel"
              className="liquid-btn flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-3.5 py-2 text-xs font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
              Collapse all
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-white/60">
                {pinned.length}
              </span>
            </button>
          ) : null}
        </div>

        {hasPinnedTiles ? (
          <div
            className={`primary-widget-grid${
              dragId !== null || draggingClosedTile ? " is-dragging" : ""
            }${draggingClosedTile ? " is-closed-drag" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              if (isClosedTileDrag(event)) setDragId((current) =>
                current?.startsWith("closed:") ? current : "closed:"
              );
            }}
            onDrop={(event) => {
              event.preventDefault();
              // Restore a tile dragged in from the sidebar's Closed tiles dock.
              if (isClosedTileDrag(event)) {
                const id = event.dataTransfer.getData("application/x-hud-closed-tile");
                if (id) moveTile(id, null);
              }
              setDragId(null);
            }}
            onDragLeave={(event) => {
              if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
                return;
              }
              if (draggingClosedTile) setDragId(null);
            }}
          >
          {pinned.map((card) => {
            const size: WidgetSize = sizes[card.id] ?? "normal";
            const enterIndex = enteringIds.get(card.id);
            return (
              <DropTarget
                key={card.id}
                active={dragId !== null && !draggingClosedTile && dragId !== card.id}
                beforeId={card.id}
                gridSize={size}
                onDropBefore={moveTile}
                innerRef={(el) => {
                  if (el) flipRefs.current.set(card.id, el);
                  else flipRefs.current.delete(card.id);
                }}
              >
                <BoardCardView
                  card={card}
                  size={size}
                  entering={enterIndex !== undefined && motionEnabled}
                  enterIndex={enterIndex}
                  online={online}
                  refreshKey={refreshKeys[card.id] ?? 0}
                  refreshedAt={refreshedAt[card.id]}
                  onRefresh={refreshWidget}
                  onToggleWide={(id) => resizeTile(id, "wide")}
                  onToggleFull={(id) => resizeTile(id, "full")}
                  onUnpin={handleUnpin}
                  cardRef={(el) => {
                    if (el) flipCards.current.set(card.id, el);
                    else flipCards.current.delete(card.id);
                  }}
                  dragging={dragId === card.id && !draggingClosedTile}
                  draggable
                  onDragStart={(id) => setDragId(id)}
                  onDragEnd={() => setDragId(null)}
                />
              </DropTarget>
            );
          })}
          {draggingClosedTile ? (
            <div
              data-drop-restore="true"
              className="col-span-full flex h-16 items-center justify-center rounded-2xl border border-dashed border-emerald-400/60 bg-emerald-400/10 text-xs text-emerald-200"
            >
              Drop here to restore the tile
            </div>
          ) : dragId !== null && pinned.length > 0 ? (
            <EndDropZone onReorderPinned={moveTile} onDone={() => setDragId(null)} />
          ) : null}
          </div>
        ) : (
          <EmptyBoard
            cards={cards}
            unpinnedIds={unpinnedIds}
            closedCount={closedCount}
            onRestoreAll={restoreAllTiles}
            onRestore={restoreTile}
          />
        )}
      </section>
      {typeof document !== "undefined" && exiting.length > 0
        ? createPortal(
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
            >
              {exiting.map((id) => {
                const motion = exitMotion[id];
                if (!motion) return null;
                return (
                  <div
                    key={`exit-${id}`}
                    className="exit-ghost"
                    style={
                      {
                        "--card-accent": motion.accent,
                        left: `${motion.rect.left}px`,
                        top: `${motion.rect.top}px`,
                        width: `${motion.rect.width}px`,
                        height: `${motion.rect.height}px`,
                        "--exit-x": `${motion.dx}px`,
                        "--exit-y": `${motion.dy}px`,
                        "--exit-scale": String(motion.scale),
                        "--exit-delay": `${motion.delay}ms`,
                      } as CSSProperties
                    }
                  >
                    <span className="exit-ghost-label">{motion.title}</span>
                  </div>
                );
              })}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}

function EmptyBoard({
  cards,
  unpinnedIds,
  closedCount,
  onRestoreAll,
  onRestore,
}: {
  cards: BoardCard[];
  unpinnedIds: string[];
  closedCount: number;
  onRestoreAll: () => void;
  onRestore: (id: string) => void;
}) {
  const closed = unpinnedIds
    .map((id) => cards.find((card) => card.id === id))
    .filter((card): card is BoardCard => Boolean(card));

  return (
    <div className="primary-widget-grid is-empty">
      <div
        className="col-span-full rounded-[24px] border border-dashed border-white/14 bg-white/[0.035] px-5 py-8 text-center sm:px-8 sm:py-10"
        onDragOver={(event) => {
          event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          if (isClosedTileDrag(event)) {
            const id = event.dataTransfer.getData("application/x-hud-closed-tile");
            if (id) onRestore(id);
          }
        }}
      >
        <span
          aria-hidden
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-400/12 text-emerald-200 ring-1 ring-emerald-300/20"
        >
          <Layers className="h-5 w-5" />
        </span>
        <h3 className="mt-4 text-lg font-semibold">Board is empty</h3>
        <p className="mx-auto mt-1 max-w-md text-sm text-white/55">
          {closedCount > 0
            ? "Focus mode is on. Bring back one tile — or all of them — from the side panel, or tap a tile below to add it to the board."
            : "All tiles are already on the board. Collapse a tile from its header to tuck it into the side panel."}
        </p>
        {closedCount > 0 ? (
          <button
            type="button"
            onClick={onRestoreAll}
            className="liquid-btn mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-emerald-950 shadow-[0_10px_28px_rgba(52,211,153,0.24)] transition hover:bg-emerald-300"
          >
            <RotateCcw className="h-4 w-4" />
            Restore all {closedCount} tiles
          </button>
        ) : null}
        {closed.length > 0 ? (
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {closed.map((card) => (
              <button
                key={card.id}
                type="button"
                draggable
                title={`Add ${card.title} back to the board`}
                onDragStart={(event) => {
                  event.dataTransfer.setData(
                    "application/x-hud-closed-tile",
                    card.id
                  );
                  event.dataTransfer.effectAllowed = "move";
                }}
                onClick={() => onRestore(card.id)}
                className="liquid-btn glass-subtle flex w-full max-w-[230px] items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm text-white/75 transition hover:bg-white/10 hover:text-white sm:w-auto"
              >
                <span
                  aria-hidden
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/8 text-white/70"
                >
                  <Plus className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-white">
                    {card.title}
                  </span>
                  <span className="block truncate text-xs text-white/45">
                    {card.kicker}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function EndDropZone({
  onReorderPinned,
  onDone,
}: {
  onReorderPinned: (activeId: string, beforeId: string | null) => void;
  onDone: () => void;
}) {
  const [hover, setHover] = useState(false);
  return (
    <div
      data-drop-end="true"
      aria-hidden="true"
      className={`col-span-full flex h-16 items-center justify-center rounded-2xl border border-dashed text-xs transition duration-200 ease-out ${
        hover
          ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-200"
          : "border-white/12 bg-transparent text-white/35"
      }`}
      onDragOver={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setHover(true);
      }}
      onDragLeave={(event) => {
        event.stopPropagation();
        setHover(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const id = event.dataTransfer.getData("text/plain");
        if (id) onReorderPinned(id, null);
        setHover(false);
        onDone();
      }}
    >
      Drop here to move to the end
    </div>
  );
}

function DropTarget({
  children,
  active,
  beforeId,
  gridSize,
  onDropBefore,
  innerRef,
}: {
  children: React.ReactNode;
  active: boolean;
  beforeId: string;
  gridSize: WidgetSize;
  onDropBefore: (activeId: string, beforeId: string | null) => void;
  innerRef?: (el: HTMLDivElement | null) => void;
}) {
  const [hover, setHover] = useState(false);
  const enterDepth = useRef(0);

  return (
    <div
      ref={innerRef}
      data-grid-size={gridSize}
      className={`relative transition-[box-shadow,transform] duration-200 ease-out ${
        gridSize === "full" ? "col-span-full" : ""
      } ${
        hover && active
          ? "rounded-[22px] shadow-[0_0_0_2px_rgba(52,211,153,0.5),0_0_0_6px_rgba(52,211,153,0.12)]"
          : "shadow-[0_0_0_0px_rgba(52,211,153,0),0_0_0_0px_rgba(52,211,153,0)]"
      }`}
      onDragEnter={(event) => {
        event.stopPropagation();
        if (!active) return;
        enterDepth.current += 1;
        setHover(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (active) setHover(true);
      }}
      onDragLeave={(event) => {
        event.stopPropagation();
        enterDepth.current = Math.max(0, enterDepth.current - 1);
        if (enterDepth.current === 0) setHover(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const id = event.dataTransfer.getData("text/plain");
        if (id) onDropBefore(id, beforeId);
        enterDepth.current = 0;
        setHover(false);
      }}
    >
      {hover && active ? (
        <div className="absolute -top-3 left-0 right-0 h-1 rounded-full bg-emerald-400/70 transition-opacity duration-200 ease-out" />
      ) : null}
      {children}
    </div>
  );
}

function sizeLabel(size: WidgetSize) {
  switch (size) {
    case "normal":
      return "standard tile";
    case "wide":
      return "wide tile";
    case "full":
      return "full screen";
    default:
      return assertNever(size);
  }
}

function BoardCardView({
  card,
  size,
  entering,
  enterIndex,
  online,
  refreshKey,
  refreshedAt,
  onRefresh,
  onToggleWide,
  onToggleFull,
  onUnpin,
  cardRef,
  dragging,
  draggable,
  onDragStart,
  onDragEnd,
}: {
  card: BoardCard;
  size: WidgetSize;
  entering?: boolean;
  enterIndex?: number;
  online: boolean;
  refreshKey: number;
  refreshedAt?: string;
  onRefresh: (id: string) => void;
  onToggleWide: (id: string) => void;
  onToggleFull: (id: string) => void;
  onUnpin: (id: string) => void;
  cardRef?: (el: HTMLElement | null) => void;
  dragging?: boolean;
  draggable?: boolean;
  onDragStart?: (id: string) => void;
  onDragEnd?: () => void;
}) {
  const isWide = size === "wide";
  const isFull = size === "full";
  const mode: WidgetMode = isWide || isFull ? "expanded" : "preview";

  return (
    <article
      ref={cardRef}
      data-state={isFull ? "front" : "idle"}
      data-size={size}
      data-dragging={dragging ? "true" : undefined}
      draggable={draggable}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", card.id);
        event.dataTransfer.effectAllowed = "move";
        onDragStart?.(card.id);
      }}
      onDragEnd={() => onDragEnd?.()}
      style={
        {
          "--card-accent": card.accent,
          "--enter-index": String(enterIndex ?? 0),
        } as CSSProperties
      }
      className={`expand-card${entering ? " is-entering" : ""}${
        isWide ? " expand-card-wide" : ""
      }${isFull ? " expand-card-full" : ""}`}
    >
      <header className="expand-card-header">
        <div className="flex min-w-0 items-center gap-2">
          {draggable && !isFull ? (
            <span
              className="cursor-grab text-white/25 hover:text-white/55 active:cursor-grabbing"
              title="Drag to reorder or unpin"
            >
              <GripVertical className="h-4 w-4" />
            </span>
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-xs text-white/50">{card.kicker}</p>
            <h3 className="mt-1 text-lg font-semibold tracking-tight">
              {card.title}
            </h3>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title={
              isWide
                ? `Return ${card.title} to ${sizeLabel("normal")}`
                : `Make ${card.title} a ${sizeLabel("wide")} sharing the grid`
            }
            aria-label={
              isWide
                ? `Return ${card.title} to standard size`
                : `Make ${card.title} wide`
            }
            aria-pressed={isWide}
            onClick={() => onToggleWide(card.id)}
            className={`liquid-btn flex h-8 w-8 items-center justify-center rounded-full ${
              isWide
                ? "bg-emerald-400/20 text-emerald-200"
                : "bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title={
              isFull
                ? `Return ${card.title} to board`
                : `Open ${card.title} full screen`
            }
            aria-label={
              isFull
                ? `Return ${card.title} to board`
                : `Open ${card.title} full screen`
            }
            aria-pressed={isFull}
            onClick={() => onToggleFull(card.id)}
            className={`liquid-btn flex h-8 w-8 items-center justify-center rounded-full ${
              isFull
                ? "bg-emerald-400/20 text-emerald-200"
                : "bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
            }`}
          >
            {isFull ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            title={`Collapse ${card.title} into the side panel`}
            aria-label={`Collapse ${card.title} into the side panel`}
            className="liquid-btn flex h-8 w-8 items-center justify-center rounded-full bg-white/6 text-white/45 hover:bg-white/10 hover:text-white"
            onClick={() => onUnpin(card.id)}
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Refresh ${card.title}`}
            title={`Refresh ${card.title}`}
            disabled={!online}
            className="liquid-btn flex h-8 w-8 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            onClick={() => onRefresh(card.id)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>
      <div className="widget-runtime-line">
        {online ? (
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>
              {isFull ? "Active · full screen" : isWide ? "Wide tile" : "Live preview"}
            </span>
            {refreshedAt ? <span>· refreshed {refreshedAt}</span> : null}
          </>
        ) : (
          <>
            <WifiOff className="h-3 w-3" />
            <span>Offline · cached content</span>
          </>
        )}
      </div>
      <div className="expand-card-body">{card.render(mode, refreshKey)}</div>
    </article>
  );
}

// Enter/exit animations only apply to tiles that change membership while the
// board is already on screen; initial board mount still animates as a whole.
function seenForScope(sizesKey: string) {
  let seen = seenScopes.get(sizesKey);
  if (!seen) {
    seen = new Set<string>();
    seenScopes.set(sizesKey, seen);
  }
  return seen;
}

const seenScopes = new Map<string, Set<string>>();
