"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RefreshCw, Rss } from "lucide-react";
import { useNewsSources } from "@/hooks/use-news-sources";
import { useRemoteJson } from "@/hooks/use-remote-json";

type TickerResponse = {
  items: { title: string; link: string; source: string; domain: string }[];
};

export function NewsTicker() {
  const { activeIds } = useNewsSources();
  const [paused, setPaused] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const url = activeIds.length
    ? `/api/news-sources?sources=${encodeURIComponent(activeIds.join(","))}`
    : "/api/news-sources";
  const { data } = useRemoteJson<TickerResponse>(url, refreshKey);
  const items = data?.items ?? [];

  useEffect(() => {
    const interval = setInterval(() => {
      setRefreshKey((value) => value + 1);
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="news-ticker liquid-bar mb-5 flex h-10 items-center overflow-hidden rounded-2xl border border-white/8 bg-black/20">
      <div className="flex shrink-0 items-center gap-2 border-r border-white/10 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200">
        <Rss className="h-3.5 w-3.5" />
        News
      </div>
      <div className="min-w-0 flex-1 overflow-hidden">
        {items.length ? (
          <div
            className="news-ticker-track flex w-max animate-[ticker-scroll_linear_infinite]"
            style={{
              animationDuration: `${Math.max(35, items.length * 6)}s`,
              animationPlayState: paused ? "paused" : "running",
            }}
          >
            {[0, 1].map((copy) => (
              <div
                key={copy}
                aria-hidden={copy === 1 || undefined}
                className="flex shrink-0 items-center gap-8 pr-8"
              >
                {items.map((item) => (
                  <a
                    key={`${copy}-${item.link}`}
                    href={item.link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-2 text-xs text-white/80 transition hover:text-white"
                  >
                    <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200">
                      {item.source}
                    </span>
                    <span className="whitespace-nowrap">{item.title}</span>
                  </a>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <span className="px-4 text-xs text-white/50">
            Loading headlines…
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1 border-l border-white/10 px-2">
        <button
          type="button"
          title={paused ? "Play ticker" : "Pause ticker"}
          aria-label={paused ? "Play ticker" : "Pause ticker"}
          onClick={() => setPaused((value) => !value)}
          className="liquid-btn flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
        >
          {paused ? (
            <Play className="h-3.5 w-3.5" />
          ) : (
            <Pause className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          title="Refresh headlines"
          aria-label="Refresh headlines"
          onClick={() => setRefreshKey((value) => value + 1)}
          className="liquid-btn flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
