"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useMediaWindow } from "@/hooks/use-media-window";
import { useRemoteJson } from "@/hooks/use-remote-json";
import { AppShell, StatusLine } from "@/components/apps/shared";
import { reportWidgetCount } from "@/components/widget-counts";
import type { YouTubeVideo } from "@/lib/youtube";

type YouTubeResponse = {
  videos: YouTubeVideo[];
  error?: string;
};

const QUICK_LINKS = [
  { label: "Trending", href: "https://www.youtube.com/feed/trending" },
  { label: "Music", href: "https://music.youtube.com" },
  { label: "Gaming", href: "https://www.youtube.com/gaming" },
  { label: "Subscriptions", href: "https://www.youtube.com/feed/subscriptions" },
];

function VideoRow({
  video,
  onPlay,
}: {
  video: YouTubeVideo;
  onPlay: (video: YouTubeVideo) => void;
}) {
  return (
    <li className="glass-subtle flex items-center gap-1 rounded-2xl pr-2 transition hover:bg-white/10">
      <button
        type="button"
        title="Play in floating window"
        onClick={() => onPlay(video)}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-2xl p-2.5 text-left"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={video.thumbnail}
          alt=""
          className="aspect-video w-28 shrink-0 rounded-lg object-cover"
          loading="lazy"
          onError={(event) => {
            (event.currentTarget as HTMLImageElement).style.visibility =
              "hidden";
          }}
        />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-medium leading-snug">
            {video.title}
          </span>
          <span className="mt-1 block truncate text-xs text-white/60">
            {video.channel}
          </span>
        </span>
      </button>
      <a
        href={video.url}
        target="_blank"
        rel="noreferrer"
        title="Open on YouTube"
        aria-label={`Open ${video.title} on YouTube`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/40 transition hover:bg-white/10 hover:text-white"
      >
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </li>
  );
}

export function YouTubeList({
  limit,
  refreshKey = 0,
}: {
  limit?: number;
  refreshKey?: number;
}) {
  const { data, error, loading } = useRemoteJson<YouTubeResponse>(
    "/api/youtube",
    refreshKey
  );
  const { open: openMediaWindow } = useMediaWindow();
  const videos = data?.videos.slice(0, limit ?? data.videos.length) ?? [];
  useEffect(() => {
    reportWidgetCount("youtube", videos.length);
  }, [videos.length]);

  function playFloating(video: YouTubeVideo) {
    openMediaWindow({
      videoId: video.id,
      title: video.title,
      channel: video.channel,
    });
  }

  return (
    <>
      {loading ? <StatusLine>Loading videos…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {!loading && !error && videos.length === 0 ? (
        <StatusLine>No videos right now.</StatusLine>
      ) : null}
      {videos.length ? (
        <ul className="space-y-2.5">
          {videos.map((video) => (
            <VideoRow key={video.id} video={video} onPlay={playFloating} />
          ))}
        </ul>
      ) : null}
    </>
  );
}

function YouTubeSearch() {
  const [query, setQuery] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const q = query.trim();
    const url = q
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
      : "https://www.youtube.com";
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <form className="mb-4 flex gap-2" onSubmit={submit}>
      <div className="glass-subtle flex h-11 flex-1 items-center rounded-full px-4">
        <span className="mr-2 text-xs text-white/50">youtube.com/</span>
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search videos"
          className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
        />
      </div>
      <button
        type="submit"
        className="liquid-btn inline-flex items-center gap-1.5 rounded-full bg-[#ff0033] px-4 text-sm font-semibold text-white"
      >
        <Search className="h-3.5 w-3.5" />
        Go
      </button>
    </form>
  );
}

export function YouTubeApp() {
  return (
    <AppShell title="YouTube" meta="Latest from top channels">
      <YouTubeSearch />
      <div className="mb-4 flex flex-wrap gap-2">
        {QUICK_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            {link.label}
          </a>
        ))}
      </div>
      <YouTubeList />
    </AppShell>
  );
}
