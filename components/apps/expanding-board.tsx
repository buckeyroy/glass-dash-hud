"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";

export type BoardCard = {
  id: string;
  title: string;
  kicker: string;
  gradient: string;
  children: ReactNode;
};

export function ExpandingBoard({
  cards,
  focus,
  onFocus,
  banner,
}: {
  cards: BoardCard[];
  focus: string | null;
  onFocus: (id: string | null) => void;
  banner?: { title: string; subtitle: string };
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onFocus(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFocus]);

  if (cards.length === 0) {
    return <p className="text-sm text-white/70">Nothing matches that search.</p>;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      {banner && !focus ? (
        <div
          className="relative overflow-hidden rounded-[28px] px-8 py-8"
          style={{
            backgroundImage:
              "linear-gradient(90deg, #5b7cfa 0%, #8b6cf0 50%, #f3b6d8 100%)",
          }}
        >
          <div className="pointer-events-none absolute -right-6 top-2 h-28 w-28 rounded-full border border-white/30" />
          <div className="pointer-events-none absolute right-16 top-8 h-16 w-16 rounded-full border border-white/20" />
          <p className="max-w-md text-2xl font-semibold leading-tight text-white">
            {banner.title}
          </p>
          <p className="mt-2 max-w-lg text-sm text-white/80">{banner.subtitle}</p>
        </div>
      ) : null}

      <div
        className={`expand-board ${focus ? "is-focused" : ""}`}
        data-focus={focus ?? ""}
      >
        {cards.map((card, index) => {
          const state = !focus
            ? "idle"
            : focus === card.id
              ? "front"
              : "behind";
          return (
            <article
              key={card.id}
              data-state={state}
              style={{ "--i": index } as CSSProperties}
              className="expand-card"
              onClick={(event) => {
                if (state === "front") return;
                const target = event.target as HTMLElement;
                if (target.closest("a, button, input")) return;
                onFocus(card.id);
              }}
            >
              <div
                className="expand-card-hero"
                style={{ backgroundImage: card.gradient }}
              >
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/70">
                      {card.kicker}
                    </p>
                    <h2 className="mt-1 text-2xl font-semibold tracking-tight">
                      {card.title}
                    </h2>
                  </div>
                  {state === "front" ? (
                    <button
                      type="button"
                      className="rounded-full bg-white/16 px-3 py-1.5 text-sm text-white hover:bg-white/24"
                      onClick={(event) => {
                        event.stopPropagation();
                        onFocus(null);
                      }}
                    >
                      Close
                    </button>
                  ) : (
                    <span className="rounded-full bg-white/14 px-3 py-1 text-xs text-white/80">
                      Open
                    </span>
                  )}
                </div>
              </div>
              <div
                className="expand-card-body"
                onClick={(event) => {
                  if (state === "front") event.stopPropagation();
                }}
              >
                {card.children}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
