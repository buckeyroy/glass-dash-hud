"use client";

import { useState } from "react";
import { ExternalLink, Globe } from "lucide-react";
import { useRemoteJson } from "@/hooks/use-remote-json";
import { RowList, StatusLine } from "@/components/apps/shared";
import type { BrowserTarget } from "@/lib/browser";

type SearchResponse = {
  query: string;
  results?: { title: string; href: string; snippet: string }[];
  note?: string;
  error?: string;
};

export function BrowserPanel({
  target,
  onVisit,
}: {
  target: BrowserTarget | null;
  onVisit: (href: string) => void;
}) {
  if (!target) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-[28px] bg-white/4 px-6 text-center">
        <Globe className="mb-3 h-8 w-8 text-white/50" />
        <p className="text-lg font-semibold">Quick search</p>
        <p className="mt-2 max-w-md text-sm text-white/70">
          Use the address bar up top. Type a search or a URL, or tap a chip to
          scope the query.
        </p>
      </div>
    );
  }

  if (target.kind === "search") {
    return <SearchPane query={target.query} onVisit={onVisit} pageHref={target.href} />;
  }

  return <UrlPane href={target.href} />;
}

function SearchPane({
  query,
  pageHref,
  onVisit,
}: {
  query: string;
  pageHref: string;
  onVisit: (href: string) => void;
}) {
  const { data, error, loading } = useRemoteJson<SearchResponse>(
    `/api/web-search?q=${encodeURIComponent(query)}`
  );

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-[28px] bg-[#16151f] p-5 ring-1 ring-white/8">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-white/50">
            Search results
          </p>
          <h2 className="mt-1 text-xl font-semibold">{query}</h2>
        </div>
        <a
          href={pageHref}
          target="_blank"
          rel="noreferrer"
          className="liquid-btn inline-flex items-center gap-2 rounded-full bg-white/8 px-3 py-1.5 text-sm text-white/80 hover:bg-white/12"
        >
          Open search page
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </header>
      {loading ? <StatusLine>Searching…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.error ? <StatusLine>{data.error}</StatusLine> : null}
      {data?.note ? <StatusLine>{data.note}</StatusLine> : null}
      {data?.results?.length ? (
        <RowList>
          {data.results.map((hit) => (
            <li key={hit.href}>
              <button
                type="button"
                onClick={() => onVisit(hit.href)}
                className="liquid-btn glass-subtle w-full rounded-2xl px-4 py-3.5 text-left transition hover:bg-white/10"
              >
                <p className="text-base font-medium leading-snug">{hit.title}</p>
                <p className="mt-1 line-clamp-2 text-sm text-white/70">
                  {hit.snippet || hit.href}
                </p>
              </button>
            </li>
          ))}
        </RowList>
      ) : null}
    </section>
  );
}

function UrlPane({ href }: { href: string }) {
  const [blocked, setBlocked] = useState(false);

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] bg-[#0c0b12] ring-1 ring-white/8">
      <div className="flex items-center justify-between gap-3 border-b border-white/8 px-4 py-2 text-xs text-white/55">
        <span className="truncate">{href}</span>
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-white/80 hover:text-white"
        >
          New tab
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
      {blocked ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <StatusLine>
            This site will not load inside the panel. Open it in a new tab.
          </StatusLine>
        </div>
      ) : (
        <iframe
          title="Browser panel"
          src={href}
          className="min-h-[480px] w-full flex-1 border-0 bg-white"
          onError={() => setBlocked(true)}
        />
      )}
    </section>
  );
}
