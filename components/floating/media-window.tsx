"use client";

import { ExternalLink, PlayCircle } from "lucide-react";
import { FloatingWindow } from "@/components/floating/floating-window";
import { useMediaWindow, type FloatingMedia } from "@/hooks/use-media-window";

const HEADER_BUTTON =
  "liquid-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white";

export function youtubeWatchUrl(videoId: string) {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

export function youtubeEmbedUrl(videoId: string) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
    videoId
  )}?autoplay=1&rel=0`;
}

export function MediaWindow() {
  const { media, close } = useMediaWindow();
  if (!media) return null;
  return <PlayerWindow key={media.videoId} media={media} onClose={close} />;
}

function PlayerWindow({
  media,
  onClose,
}: {
  media: FloatingMedia;
  onClose: () => void;
}) {
  return (
    <FloatingWindow
      storageKey="hud-media-window-geo-v1"
      title={media.title}
      subtitle={`${media.channel} · floating player · drag header to move`}
      icon={<PlayCircle className="h-4 w-4 shrink-0 text-rose-300" />}
      ariaLabel={`Floating video player: ${media.title}`}
      defaultWidth={720}
      defaultHeight={460}
      minWidth={340}
      minHeight={260}
      bodyClassName="min-h-0 flex-1 bg-black/50"
      onClose={onClose}
      headerActions={
        <a
          href={youtubeWatchUrl(media.videoId)}
          target="_blank"
          rel="noreferrer"
          title="Open on YouTube"
          aria-label="Open video on YouTube"
          className={HEADER_BUTTON}
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      }
    >
      <iframe
        key={media.videoId}
        title={media.title}
        src={youtubeEmbedUrl(media.videoId)}
        className="h-full w-full border-0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
        allowFullScreen
      />
    </FloatingWindow>
  );
}
