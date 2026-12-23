"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Columns2,
  GripVertical,
  Maximize2,
  Minimize2,
  Pin,
  RefreshCw,
  WifiOff,
  X,
} from "lucide-react";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useWidgetSizes, type WidgetSize } from "@/hooks/use-widget-sizes";
import { assertNever } from "@/lib/types";

const AUTO_REFRESH_MS = 5 * 60 * 1000;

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
  unpinnedIds: string[];
  onReorderPinned: (activeId: string, beforeId: string | null) => void;
  onUnpin: (id: string) => void;
  secondaryLabel: string;
};

export function ExpandingBoard({
  cards,
  sizesKey,
  pinnedIds,
  unpinnedIds,
  onReorderPinned,
  onUnpin,
  secondaryLabel,
}: ExpandingBoardProps) {
  const online = useOnlineStatus();
  const { sizes, setSize, toggleSize } = useWidgetSizes(sizesKey);
  const [dragId, setDragId] = useState<string | null>(null);
  const [refreshKeys, setRefreshKeys] = useState<Record<string, number>>({});
  const [refreshedAt, setRefreshedAt] = useState<Record<string, string>>({});
  const [exiting, setExiting] = useState<string[]>([]);

  const byId = new Map(cards.map((card) => [card.id, card]));
  const pinned = pinnedIds
    .map((id) => byId.get(id))
    .filter(Boolean) as BoardCard[];
  const secondary = unpinnedIds
    .map((id) => byId.get(id))
    .filter(Boolean) as BoardCard[];

  // FLIP: keep refs to each grid slot and its last measured position so
  // reorder / pin / unpin / resize animate cards sliding to their new spot.
  const flipRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevRects = useRef<Map<string, DOMRect>>(new Map());
  const reduceMotionRef = useRef(false);

  useEffect(() => {
    reduceMotionRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      const fullId = Object.entries(sizes).find(([, size]) => size === "full")?.[0];
      if (fullId) setSize(fullId, "normal");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sizes, setSize]);

  useLayoutEffect(() => {
    const next = new Map<string, DOMRect>();
    flipRefs.current.forEach((el, id) => next.set(id, el.getBoundingClientRect()));
    if (!reduceMotionRef.current) {
      next.forEach((rect, id) => {
        const old = prevRects.current.get(id);
        if (!old) return;
        const dx = old.left - rect.left;
        const dy = old.top - rect.top;
        if (dx === 0 && dy === 0) return;
        const el = flipRefs.current.get(id);
        if (!el) return;
        el.style.transition = "transform 0s";
        el.style.transform = `translate(${dx}px, ${dy}px)`;
        requestAnimationFrame(() => {
          el.style.transition = "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)";
          el.style.transform = "";
        });
      });
    }
    prevRects.current = next;
  }, [pinnedIds, sizes]);

  function handleUnpin(id: string) {
    if (reduceMotionRef.current) {
      onUnpin(id);
      return;
    }
    setExiting((current) =>
      current.includes(id) ? current : [...current, id]
    );
    window.setTimeout(() => {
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
          className="primary-widget-grid"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const id = event.dataTransfer.getData("text/plain");
            if (id) onReorderPinned(id, null);
            setDragId(null);
          }}
        >
          {pinned.map((card) => {
            const size: WidgetSize = sizes[card.id] ?? "normal";
            return (
              <DropTarget
                key={card.id}
                active={dragId !== null && dragId !== card.id}
                beforeId={card.id}
                gridSize={size}
                onDropBefore={onReorderPinned}
                innerRef={(el) => {
                  if (el) flipRefs.current.set(card.id, el);
                  else flipRefs.current.delete(card.id);
                }}
              >
                <BoardCardView
                  card={card}
                  size={size}
                  exiting={exiting.includes(card.id)}
                  online={online}
                  refreshKey={refreshKeys[card.id] ?? 0}
                  refreshedAt={refreshedAt[card.id]}
                  onRefresh={refreshWidget}
                  onToggleWide={(id) => toggleSize(id, "wide")}
                  onToggleFull={(id) => toggleSize(id, "full")}
                  onUnpin={handleUnpin}
                  draggable
                  onDragStart={(id) => setDragId(id)}
                  onDragEnd={() => setDragId(null)}
                />
              </DropTarget>
            );
          })}
        </div>
      </section>

      {secondary.length > 0 ? (
        <section aria-labelledby="secondary-widgets">
          <h2
            id="secondary-widgets"
            className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-white/45"
          >
            {secondaryLabel}
          </h2>
          <div
            className="launcher-strip"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const id = event.dataTransfer.getData("text/plain");
              if (id) handleUnpin(id);
              setDragId(null);
            }}
          >
            {secondary.map((card) => (
              <button
                key={card.id}
                type="button"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", card.id);
                  setDragId(card.id);
                }}
                onDragEnd={() => setDragId(null)}
                onClick={() => onReorderPinned(card.id, null)}
                className="launcher-item group liquid-btn"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: card.accent }}
                />
                <span className="min-w-0 flex-1 text-left">
                  <span className="flex items-center gap-2">
                    <span className="block text-sm font-medium">{card.title}</span>
                    <Pin className="h-3 w-3 shrink-0 text-white/30 group-hover:text-emerald-300" />
                  </span>
                  <span className="mt-0.5 block text-xs text-white/50">
                    {card.kicker}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}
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
  return (
    <div
      ref={innerRef}
      data-grid-size={gridSize}
      className={`relative ${gridSize === "full" ? "col-span-full" : ""} ${
        gridSize === "wide" ? "min-[760px]:col-span-2" : ""
      } ${hover && active ? "-translate-y-1" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        if (active) setHover(true);
      }}
      onDragLeave={() => setHover(false)}
      onDrop={(event) => {
        event.preventDefault();
        const id = event.dataTransfer.getData("text/plain");
        if (id) onDropBefore(id, beforeId);
        setHover(false);
      }}
    >
      {hover && active ? (
        <div className="absolute -top-3 left-0 right-0 h-1 rounded-full bg-emerald-400/60" />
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
  exiting,
  online,
  refreshKey,
  refreshedAt,
  onRefresh,
  onToggleWide,
  onToggleFull,
  onUnpin,
  draggable,
  onDragStart,
  onDragEnd,
}: {
  card: BoardCard;
  size: WidgetSize;
  exiting?: boolean;
  online: boolean;
  refreshKey: number;
  refreshedAt?: string;
  onRefresh: (id: string) => void;
  onToggleWide: (id: string) => void;
  onToggleFull: (id: string) => void;
  onUnpin: (id: string) => void;
  draggable?: boolean;
  onDragStart?: (id: string) => void;
  onDragEnd?: () => void;
}) {
  const isWide = size === "wide";
  const isFull = size === "full";
  const mode: WidgetMode = isWide || isFull ? "expanded" : "preview";

  return (
    <article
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
      className={`expand-card${exiting ? " is-exiting" : ""}${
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
