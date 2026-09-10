"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { useRemoteJson } from "@/hooks/use-remote-json";
import { AppShell, RowLink, RowList, StatusLine } from "@/components/apps/shared";
import { reportWidgetCount } from "@/components/widget-counts";

function faviconUrl(domain: string) {
  if (!domain) return undefined;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "news.ycombinator.com";
  }
}

type HnStory = {
  id: number;
  title: string;
  url: string;
  score: number;
  by: string;
  domain?: string;
};

type HnResponse = {
  stories: HnStory[];
};

type RssResponse = {
  items: { title: string; link: string; source: string; domain: string }[];
  sources?: { id: string; label: string; domain: string }[];
};

type HfResponse = {
  query: string;
  models: { id: string; likes: number; pipeline: string; url: string }[];
};

export function HackerNewsList({
  limit,
  refreshKey = 0,
}: {
  limit?: number;
  refreshKey?: number;
}) {
  const { data, error, loading } = useRemoteJson<HnResponse>(
    "/api/hacker-news",
    refreshKey
  );
  const stories = data?.stories.slice(0, limit ?? data.stories.length) ?? [];
  useEffect(() => {
    reportWidgetCount("hackernews", stories.length);
  }, [stories.length]);

  return (
    <>
      {loading ? <StatusLine>Loading top stories…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.stories.length === 0 ? (
        <StatusLine>No stories right now.</StatusLine>
      ) : null}
      {stories.length ? (
        <RowList>
          {stories.map((story, index) => {
            const domain = story.domain || extractDomain(story.url);
            return (
              <RowLink
                key={story.id}
                rank={index + 1}
                href={story.url}
                title={story.title}
                meta={`${story.score} points · ${story.by} · ${domain}`}
                logo={faviconUrl(domain)}
              />
            );
          })}
        </RowList>
      ) : null}
    </>
  );
}

export function HackerNewsApp() {
  return (
    <AppShell title="Hacker News" meta="Top 5 · news.ycombinator.com">
      <HackerNewsList />
    </AppShell>
  );
}

export function RssHeadlineList({
  limit,
  refreshKey = 0,
}: {
  limit?: number;
  refreshKey?: number;
}) {
  const { data, error, loading } = useRemoteJson<RssResponse>(
    "/api/news-sources",
    refreshKey
  );
  const items = data?.items.slice(0, limit ?? data.items.length) ?? [];
  useEffect(() => {
    reportWidgetCount("rss", items.length);
  }, [items.length]);

  return (
    <>
      {loading ? <StatusLine>Loading headlines…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.items.length === 0 ? (
        <StatusLine>The feed is empty.</StatusLine>
      ) : null}
      {items.length ? (
        <RowList>
          {items.map((item, index) => (
            <RowLink
              key={item.link}
              rank={index + 1}
              href={item.link}
              title={item.title}
              meta={`${item.source}`}
              logo={faviconUrl(item.domain)}
            />
          ))}
        </RowList>
      ) : null}
    </>
  );
}

export function RssApp() {
  return (
    <AppShell title="News RSS" meta="World headlines · multiple sources">
      <RssHeadlineList />
    </AppShell>
  );
}

export function HuggingFaceList({
  query = "",
  limit,
  refreshKey = 0,
}: {
  query?: string;
  limit?: number;
  refreshKey?: number;
}) {
  const url = `/api/huggingface${query ? `?q=${encodeURIComponent(query)}` : ""}`;
  const { data, error, loading } = useRemoteJson<HfResponse>(url, refreshKey);
  const models = data?.models.slice(0, limit ?? data.models.length) ?? [];
  useEffect(() => {
    reportWidgetCount("huggingface", models.length);
  }, [models.length]);

  return (
    <>
      {loading ? <StatusLine>Loading Hub…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data && data.models.length === 0 ? (
        <StatusLine>No models match that search.</StatusLine>
      ) : null}
      {models.length ? (
        <RowList>
          {models.map((model) => (
            <RowLink
              key={model.id}
              href={model.url}
              title={model.id}
              meta={`${model.pipeline} · ${model.likes} likes`}
            />
          ))}
        </RowList>
      ) : null}
    </>
  );
}

export function HuggingFaceApp() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");

  return (
    <AppShell title="Hugging Face" meta="Hub browser">
      <form
        className="mb-5 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(draft.trim());
        }}
      >
        <div className="glass-subtle flex h-11 flex-1 items-center rounded-full px-4">
          <span className="mr-2 text-xs text-white/50">hf.co/</span>
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search models"
            className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
          />
        </div>
        <button
          type="submit"
          className="rounded-full bg-emerald-400 px-4 text-sm font-medium text-emerald-950"
        >
          Go
        </button>
      </form>
      <HuggingFaceList query={query} />
    </AppShell>
  );
}
