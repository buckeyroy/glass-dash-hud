"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import {
  Columns2,
  GripVertical,
  Maximize2,
  Minimize2,
  RefreshCw,
  WifiOff,
  X,
} from "lucide-react";
import { useMotionEnabled } from "@/hooks/use-motion-enabled";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useWidgetSizes, type WidgetSize } from "@/hooks/use-widget-sizes";
import { assertNever } from "@/lib/types";
import { isViewTransitionCapturing, withViewTransition } from "@/lib/view-transition";

const AUTO_REFRESH_MS = 5 * 60 * 1000;
const BOARD_SCOPE = "hud-board";
const FLIP_MS = 340;
const FLIP_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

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
  onReorderPinned: (activeId: string, beforeId: string | null) => void;
  onUnpin: (id: string) => void;
};

function isClosedTileDrag(event: React.DragEvent) {
  return event.dataTransfer.types.includes("application/x-hud-closed-tile");
}

export function ExpandingBoard({
  cards,
  sizesKey,
  pinnedIds,
  onReorderPinned,
  onUnpin,
}: ExpandingBoardProps) {
  const online = useOnlineStatus();
  const motionEnabled = useMotionEnabled();
  const { sizes, setSize, toggleSize } = useWidgetSizes(sizesKey);
  const [dragId, setDragId] = useState<string | null>(null);
  const [refreshKeys, setRefreshKeys] = useState<Record<string, number>>({});
  const [refreshedAt, setRefreshedAt] = useState<Record<string, string>>({});
  const [exiting, setExiting] = useState<string[]>([]);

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
  const boardRef = useRef<HTMLDivElement>(null);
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

  // Reordering and layout changes stay inside one named View Transition group
  // so neighbouring tiles and the resized tile itself morph together.
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    board.style.viewTransitionName = hasPinnedTiles ? BOARD_SCOPE : "";
    return () => {
      board.style.viewTransitionName = "";
    };
  }, [hasPinnedTiles]);

  function moveTile(id: string, beforeId: string | null) {
    withViewTransition(() => {
      flushSync(() => onReorderPinned(id, beforeId));
      setDragId(null);
    }, motionEnabled);
  }

  function resizeTile(id: string, target: "wide" | "full") {
    withViewTransition(() => {
      flushSync(() => toggleSize(id, target));
    }, motionEnabled);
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

    // A View Transition already morphs the named tiles from their old snapshot.
    const skip = !motionEnabled || isViewTransitionCapturing();
    if (!skip) {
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
          el.style.transition = `transform ${FLIP_MS}ms ${FLIP_EASING}`;
          el.style.transform = "";
          if (scaled && card) {
            card.style.transition = `transform ${FLIP_MS}ms ${FLIP_EASING}`;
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

  function handleUnpin(id: string) {
    if (!motionEnabled) {
      onUnpin(id);
      return;
    }
    setExiting((current) =>
      current.includes(id) ? current : [...current, id]
    );
    schedule(() => {
      onUnpin(id);
      setExiting((current) => current.filter((x) => x !== id));
    }, 280);
  }

  const pinnedRef = useRef(pinnedIds);
  pinnedRef.current = pinnedIds;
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
  const seenScope = seenForScope(sizesKey);
  const enteringIds = new Set(
    pinned.filter((card) => !seenScope.has(card.id)).map((card) => card.id)
  );
  useEffect(() => {
    pinnedIds.forEach((id) => seenScope.add(id));
    const pinnedSet = new Set(pinnedIds);
    for (const id of [...seenScope]) {
      if (!pinnedSet.has(id)) seenScope.delete(id);
    }
  }, [pinnedIds, seenScope]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-8">
      <section aria-labelledby="at-a-glance">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="at-a-glance" className="text-lg font-semibold">
              At a glance
            </h2>
            <p className="mt-1 text-sm text-white/55">
              Drag to reorder. Use the tile controls to widen, go full screen,
              or close a tile into the side panel.
            </p>
          </div>
        </div>

        <div
          ref={boardRef}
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
            const entered = enteringIds.has(card.id);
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
                  entering={entered && motionEnabled}
                  exiting={exiting.includes(card.id)}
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
      </section>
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
        gridSize === "wide" ? "min-[760px]:col-span-2" : ""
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
  exiting,
  online,
  refreshKey,
  refreshedAt,
  onRefresh,
  onToggleWide,
  onToggleFull,
  onUnpin,
  cardRef,
  draggable,
  onDragStart,
  onDragEnd,
}: {
  card: BoardCard;
  size: WidgetSize;
  entering?: boolean;
  exiting?: boolean;
  online: boolean;
  refreshKey: number;
  refreshedAt?: string;
  onRefresh: (id: string) => void;
  onToggleWide: (id: string) => void;
  onToggleFull: (id: string) => void;
  onUnpin: (id: string) => void;
  cardRef?: (el: HTMLElement | null) => void;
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
      draggable={draggable}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", card.id);
        event.dataTransfer.effectAllowed = "move";
        onDragStart?.(card.id);
      }}
      onDragEnd={() => onDragEnd?.()}
      style={{ "--card-accent": card.accent } as CSSProperties}
      className={`expand-card${entering ? " is-entering" : ""}${
        exiting ? " is-exiting" : ""
      }${isWide ? " expand-card-wide" : ""}${isFull ? " expand-card-full" : ""}`}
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
            title={`Close ${card.title} into the side panel`}
            aria-label={`Close ${card.title} into the side panel`}
            className="liquid-btn flex h-8 w-8 items-center justify-center rounded-full bg-white/6 text-white/45 hover:bg-white/10 hover:text-white"
            onClick={() => onUnpin(card.id)}
          >
            <X className="h-3.5 w-3.5" />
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
