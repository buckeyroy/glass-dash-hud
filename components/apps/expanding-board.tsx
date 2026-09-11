"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { GripVertical, Pin, PinOff, RefreshCw, WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/use-online-status";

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
  focus: string | null;
  onFocus: (id: string | null) => void;
  pinnedIds: string[];
  unpinnedIds: string[];
  onReorderPinned: (activeId: string, beforeId: string | null) => void;
  onUnpin: (id: string) => void;
  secondaryLabel: string;
};

export function ExpandingBoard({
  cards,
  focus,
  onFocus,
  pinnedIds,
  unpinnedIds,
  onReorderPinned,
  onUnpin,
  secondaryLabel,
}: ExpandingBoardProps) {
  const online = useOnlineStatus();
  const [dragId, setDragId] = useState<string | null>(null);
  const [refreshKeys, setRefreshKeys] = useState<Record<string, number>>({});
  const [refreshedAt, setRefreshedAt] = useState<Record<string, string>>({});
  const [exiting, setExiting] = useState<string[]>([]);

  // FLIP: keep refs to each primary grid slot and its last measured position so
  // reorder / pin / unpin animate cards sliding to their new spot.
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
      if (event.key === "Escape") onFocus(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFocus]);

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
  }, [pinnedIds]);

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
    if (focus) return;
    const interval = setInterval(() => {
      pinnedRef.current.forEach((id) => refreshWidget(id));
    }, AUTO_REFRESH_MS);
    return () => clearInterval(interval);
  }, [focus]);

  const byId = new Map(cards.map((card) => [card.id, card]));
  const primary = pinnedIds.map((id) => byId.get(id)).filter(Boolean) as BoardCard[];
  const secondary = unpinnedIds.map((id) => byId.get(id)).filter(Boolean) as BoardCard[];

  const focusedCard = focus ? byId.get(focus) ?? null : null;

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

  if (focusedCard) {
    return (
      <div className="focused-workspace">
        <BoardCardView
          card={focusedCard}
          state="front"
          onFocus={onFocus}
          online={online}
          refreshKey={refreshKeys[focusedCard.id] ?? 0}
          refreshedAt={refreshedAt[focusedCard.id]}
          onRefresh={refreshWidget}
        />
      </div>
    );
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
              Drag to reorder. Drop on the launcher to unpin.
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
          {primary.map((card) => (
            <DropTarget
              key={card.id}
              active={dragId !== null && dragId !== card.id}
              beforeId={card.id}
              onDropBefore={onReorderPinned}
              innerRef={(el) => {
                if (el) flipRefs.current.set(card.id, el);
                else flipRefs.current.delete(card.id);
              }}
            >
              <BoardCardView
                card={card}
                state="idle"
                exiting={exiting.includes(card.id)}
                onFocus={onFocus}
                online={online}
                refreshKey={refreshKeys[card.id] ?? 0}
                refreshedAt={refreshedAt[card.id]}
                onRefresh={refreshWidget}
                draggable
                onDragStart={(id) => setDragId(id)}
                onDragEnd={() => setDragId(null)}
                action={
                  <button
                    type="button"
                    title={`Unpin ${card.title}`}
                    aria-label={`Unpin ${card.title}`}
                    className="liquid-btn flex h-8 w-8 items-center justify-center rounded-full bg-white/6 text-white/45 hover:bg-white/10 hover:text-white"
                    onClick={() => handleUnpin(card.id)}
                  >
                    <PinOff className="h-3.5 w-3.5" />
                  </button>
                }
              />
            </DropTarget>
          ))}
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
  onDropBefore,
  innerRef,
}: {
  children: React.ReactNode;
  active: boolean;
  beforeId: string;
  onDropBefore: (activeId: string, beforeId: string | null) => void;
  innerRef?: (el: HTMLDivElement | null) => void;
}) {
  const [hover, setHover] = useState(false);
  return (
    <div
      ref={innerRef}
      className={`relative ${hover && active ? "-translate-y-1" : ""}`}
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

function BoardCardView({
  card,
  state,
  exiting,
  onFocus,
  online,
  refreshKey,
  refreshedAt,
  onRefresh,
  draggable,
  onDragStart,
  onDragEnd,
  action,
}: {
  card: BoardCard;
  state: "idle" | "front";
  exiting?: boolean;
  onFocus: (id: string | null) => void;
  online: boolean;
  refreshKey: number;
  refreshedAt?: string;
  onRefresh: (id: string) => void;
  draggable?: boolean;
  onDragStart?: (id: string) => void;
  onDragEnd?: () => void;
  action?: React.ReactNode;
}) {
  const mode: WidgetMode = state === "front" ? "expanded" : "preview";
  return (
    <article
      data-state={state}
      draggable={draggable}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", card.id);
        event.dataTransfer.effectAllowed = "move";
        onDragStart?.(card.id);
      }}
      onDragEnd={() => onDragEnd?.()}
      style={{ "--card-accent": card.accent } as CSSProperties}
      className={`expand-card${exiting ? " is-exiting" : ""}`}
      onClick={(event) => {
        if (state === "front") return;
        const target = event.target as HTMLElement;
        if (target.closest("a, button, input")) return;
        onFocus(card.id);
      }}
    >
      <header className="expand-card-header">
        <div className="flex min-w-0 items-center gap-2">
          {draggable ? (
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
        <div className="flex items-center gap-2">
          {action}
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
          {state === "front" ? (
            <button
              type="button"
              className="liquid-btn rounded-full bg-white/8 px-3 py-1.5 text-sm text-white/70 hover:bg-white/12 hover:text-white"
              onClick={() => onFocus(null)}
            >
              Close
            </button>
          ) : (
            <button
              type="button"
              className="liquid-btn rounded-full bg-white/6 px-3 py-1.5 text-xs text-white/60 hover:bg-white/10 hover:text-white"
              onClick={() => onFocus(card.id)}
            >
              Expand
            </button>
          )}
        </div>
      </header>
      <div className="widget-runtime-line">
        {online ? (
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>{mode === "expanded" ? "Active" : "Live preview"}</span>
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
