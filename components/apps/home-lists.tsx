"use client";

import type { ComponentType } from "react";
import { EmailInboxList } from "@/components/apps/mock-apps";
import {
  HackerNewsList,
  HuggingFaceList,
  RssHeadlineList,
} from "@/components/apps/live-apps";
import { WidgetShell } from "@/components/apps/shared";
import { HOME_LIST_APPS, type AppId, type AppMeta } from "@/lib/apps";

export function AppsHome({
  tiles,
  query,
  onOpen,
}: {
  tiles: AppMeta[];
  query: string;
  onOpen: (id: Exclude<AppId, "home">) => void;
}) {
  const q = query.trim().toLowerCase();
  const matches = (haystack: string) => !q || haystack.toLowerCase().includes(q);
  const showEmail = matches("email incoming mail inbox messages");
  const showHn = matches("hacker news stories headlines hackernews");
  const showRss = matches("news rss bbc headlines world");

  const extraTiles = tiles.filter((app) => !HOME_LIST_APPS.includes(app.id));

  if (q && !showEmail && !showHn && !showRss && extraTiles.length === 0) {
    return <p className="text-sm text-white/70">No apps match that search.</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {showEmail ? (
          <WidgetShell
            title="Incoming mail"
            meta="5 messages · 3 unread"
            onOpen={() => onOpen("email")}
          >
            <EmailInboxList />
          </WidgetShell>
        ) : null}
        {showHn ? (
          <WidgetShell
            title="Hacker News"
            meta="Top 5 stories"
            onOpen={() => onOpen("hackernews")}
          >
            <HackerNewsList />
          </WidgetShell>
        ) : null}
      </div>
      {showRss ? (
        <WidgetShell
          title="News RSS"
          meta="BBC World · 5 headlines"
          onOpen={() => onOpen("rss")}
        >
          <RssHeadlineList />
        </WidgetShell>
      ) : null}
      {extraTiles.length > 0 ? (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {extraTiles.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => onOpen(app.id)}
              className="glass rounded-3xl p-5 text-left transition hover:bg-white/10"
            >
              <span className="block font-semibold">{app.label}</span>
              <span className="mt-1 block text-sm text-white/70">{app.blurb}</span>
            </button>
          ))}
        </section>
      ) : null}
    </div>
  );
}

export function AiHome({
  items,
  empty,
}: {
  items: {
    id: string;
    label: string;
    blurb: string;
    icon: ComponentType<{ className?: string }>;
    onOpen: () => void;
    featured?: boolean;
  }[];
  empty: string;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-white/70">{empty}</p>;
  }

  const featured = items.find((item) => item.featured) ?? items[0];
  const rest = items.filter((item) => item.id !== featured.id);

  return (
    <div className="flex flex-col gap-5">
      {featured.id === "huggingface" ? (
        <WidgetShell
          title="Hugging Face"
          meta="Trending models on the Hub"
          onOpen={featured.onOpen}
        >
          <HuggingFaceList limit={5} />
        </WidgetShell>
      ) : (
        <button
          type="button"
          onClick={featured.onOpen}
          className="glass flex min-h-[180px] items-start gap-5 rounded-[28px] p-7 text-left transition hover:bg-white/10"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-orange-400 text-slate-950">
            <featured.icon className="h-7 w-7" />
          </span>
          <span>
            <span className="block text-2xl font-semibold tracking-tight">
              {featured.label}
            </span>
            <span className="mt-2 block text-base text-white/75">{featured.blurb}</span>
          </span>
        </button>
      )}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {rest.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onOpen}
            className="glass flex min-h-[120px] items-start gap-4 rounded-[28px] p-6 text-left transition hover:bg-white/10"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/8">
              <item.icon className="h-5 w-5 text-orange-300" />
            </span>
            <span>
              <span className="block text-lg font-semibold">{item.label}</span>
              <span className="mt-1 block text-sm text-white/70">{item.blurb}</span>
            </span>
          </button>
        ))}
      </section>
    </div>
  );
}
