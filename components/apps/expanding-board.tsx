"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";

export type BoardCard = {
  id: string;
  title: string;
  kicker: string;
  accent: string;
  children: ReactNode;
};

type ExpandingBoardProps = {
  cards: BoardCard[];
  focus: string | null;
  onFocus: (id: string | null) => void;
  primaryCount?: number;
  secondaryLabel: string;
};

export function ExpandingBoard({
  cards,
  focus,
  onFocus,
  primaryCount = 3,
  secondaryLabel,
}: ExpandingBoardProps) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onFocus(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFocus]);

  if (cards.length === 0) {
    return <p className="text-sm text-white/70">Nothing to show here.</p>;
  }

  const primary = cards.slice(0, primaryCount);
  const secondary = cards.slice(primaryCount);
  const focusedCard = focus
    ? cards.find((card) => card.id === focus) ?? null
    : null;

  if (focusedCard) {
    return (
      <div className="focused-workspace">
        <BoardCardView
          card={focusedCard}
          state="front"
          onFocus={onFocus}
        />
        <nav className="edge-tabs" aria-label="Other widgets">
          {cards
            .filter((card) => card.id !== focusedCard.id)
            .map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onFocus(card.id)}
                className="edge-tab"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: card.accent }}
                />
                {card.title}
              </button>
            ))}
        </nav>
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
              Select a widget to give it the full workspace.
            </p>
          </div>
        </div>
        <div className="primary-widget-grid">
          {primary.map((card) => (
            <BoardCardView
              key={card.id}
              card={card}
              state="idle"
              onFocus={onFocus}
            />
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
          <div className="launcher-strip">
            {secondary.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onFocus(card.id)}
                className="launcher-item"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: card.accent }}
                />
                <span>
                  <span className="block text-sm font-medium">{card.title}</span>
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

function BoardCardView({
  card,
  state,
  onFocus,
}: {
  card: BoardCard;
  state: "idle" | "front";
  onFocus: (id: string | null) => void;
}) {
  return (
    <article
      data-state={state}
      style={{ "--card-accent": card.accent } as CSSProperties}
      className="expand-card"
      onClick={(event) => {
        if (state === "front") return;
        const target = event.target as HTMLElement;
        if (target.closest("a, button, input")) return;
        onFocus(card.id);
      }}
    >
      <header className="expand-card-header">
        <div className="min-w-0">
          <p className="truncate text-xs text-white/50">{card.kicker}</p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight">
            {card.title}
          </h3>
        </div>
        {state === "front" ? (
          <button
            type="button"
            className="rounded-full bg-white/8 px-3 py-1.5 text-sm text-white/70 hover:bg-white/12 hover:text-white"
            onClick={() => onFocus(null)}
          >
            Close
          </button>
        ) : (
          <button
            type="button"
            className="rounded-full bg-white/6 px-3 py-1.5 text-xs text-white/60 hover:bg-white/10 hover:text-white"
            onClick={() => onFocus(card.id)}
          >
            Expand
          </button>
        )}
      </header>
      <div className="expand-card-body">{card.children}</div>
    </article>
  );
}
