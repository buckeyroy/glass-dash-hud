"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useRemoteJson } from "@/hooks/use-remote-json";
import { AppShell, RowLink, RowList, StatusLine } from "@/components/apps/shared";

type HnResponse = {
  stories: { id: number; title: string; url: string; score: number; by: string }[];
};

type RssResponse = {
  items: { title: string; link: string; source: string }[];
  source: string;
};

type HfResponse = {
  query: string;
  models: { id: string; likes: number; pipeline: string; url: string }[];
};

export function HackerNewsApp() {
  const { data, error, loading } = useRemoteJson<HnResponse>("/api/hacker-news");
  return (
    <AppShell title="Hacker News" meta="news.ycombinator.com">
      {loading ? <StatusLine>Loading top stories…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.stories.length === 0 ? (
        <StatusLine>No stories right now.</StatusLine>
      ) : null}
      {data?.stories.length ? (
        <RowList>
          {data.stories.map((story) => (
            <RowLink
              key={story.id}
              href={story.url}
              title={story.title}
              meta={`${story.score} points · ${story.by}`}
            />
          ))}
        </RowList>
      ) : null}
    </AppShell>
  );
}

export function RssApp() {
  const { data, error, loading } = useRemoteJson<RssResponse>("/api/rss");
  return (
    <AppShell title="News RSS" meta={data?.source ?? "BBC World"}>
      {loading ? <StatusLine>Loading headlines…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.items.length === 0 ? (
        <StatusLine>The feed is empty.</StatusLine>
      ) : null}
      {data?.items.length ? (
        <RowList>
          {data.items.map((item) => (
            <RowLink
              key={item.link}
              href={item.link}
              title={item.title}
              meta={item.source}
            />
          ))}
        </RowList>
      ) : null}
    </AppShell>
  );
}

export function HuggingFaceApp() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const url = `/api/huggingface${query ? `?q=${encodeURIComponent(query)}` : ""}`;
  const { data, error, loading } = useRemoteJson<HfResponse>(url);

  return (
    <AppShell title="Hugging Face" meta="Hub browser">
      <form
        className="mb-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(draft.trim());
        }}
      >
        <div className="glass-subtle flex h-10 flex-1 items-center rounded-full px-3">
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
          className="rounded-full bg-orange-400 px-4 text-sm font-medium text-slate-950"
        >
          Go
        </button>
      </form>
      {loading ? <StatusLine>Loading Hub…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data && data.models.length === 0 ? (
        <StatusLine>No models match that search.</StatusLine>
      ) : null}
      {data?.models.length ? (
        <RowList>
          {data.models.map((model) => (
            <RowLink
              key={model.id}
              href={model.url}
              title={model.id}
              meta={`${model.pipeline} · ${model.likes} likes`}
            />
          ))}
        </RowList>
      ) : null}
    </AppShell>
  );
}
