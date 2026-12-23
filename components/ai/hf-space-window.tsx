"use client";

import { useState } from "react";
import {
  AppWindow,
  ExternalLink,
  RotateCw,
  Star,
} from "lucide-react";
import { FloatingWindow } from "@/components/floating/floating-window";
import { useFavoriteSpaces } from "@/hooks/use-favorite-spaces";
import { useHfWindow } from "@/hooks/use-hf-window";

export function spaceUrl(spaceId: string) {
  return `https://huggingface.co/spaces/${spaceId
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

export function spaceEmbedUrl(spaceId: string) {
  return `${spaceUrl(spaceId)}/embed`;
}

const HEADER_BUTTON =
  "liquid-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white";

export function SpaceRow({
  spaceId,
  title,
  meta,
}: {
  spaceId: string;
  title: string;
  meta: string;
}) {
  const { open } = useHfWindow();
  const { isFavorite, toggle } = useFavoriteSpaces();
  const favorite = isFavorite(spaceId);
  const href = spaceUrl(spaceId);

  return (
    <li className="glass-subtle flex items-center gap-2 rounded-2xl transition hover:bg-white/10">
      <button
        type="button"
        title={`Open ${title} in a floating window`}
        onClick={() => open(spaceId)}
        className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3.5 text-left"
      >
        <AppWindow className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
        <span className="min-w-0">
          <span className="block text-base font-medium leading-snug">
            {title}
          </span>
          <span className="mt-1 block text-sm text-white/70">{meta}</span>
        </span>
      </button>
      <button
        type="button"
        title={favorite ? "Remove from favorites" : "Add to favorites"}
        aria-label={
          favorite
            ? `Remove ${title} from favorites`
            : `Add ${title} to favorites`
        }
        aria-pressed={favorite}
        onClick={() => toggle({ id: spaceId, title, meta })}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition hover:bg-white/10 ${
          favorite ? "text-amber-300" : "text-white/40 hover:text-amber-200"
        }`}
      >
        <Star className={`h-4 w-4 ${favorite ? "fill-current" : ""}`} />
      </button>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        title="Open on Hugging Face"
        aria-label={`Open ${title} on Hugging Face`}
        className="mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/40 transition hover:bg-white/10 hover:text-white"
      >
        <ExternalLink className="h-4 w-4" />
      </a>
    </li>
  );
}

export function HfSpaceWindow() {
  const { spaceId, close } = useHfWindow();
  if (!spaceId) return null;
  return <SpaceWindow key={spaceId} spaceId={spaceId} onClose={close} />;
}

function SpaceWindow({
  spaceId,
  onClose,
}: {
  spaceId: string;
  onClose: () => void;
}) {
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const embedUrl = spaceEmbedUrl(spaceId);
  const hfUrl = spaceUrl(spaceId);

  return (
    <FloatingWindow
      storageKey="hud-hf-window-geo-v1"
      title={spaceId}
      subtitle="Hugging Face Space · drag header to move"
      icon={<AppWindow className="h-4 w-4 shrink-0 text-emerald-300" />}
      ariaLabel={`Hugging Face Space ${spaceId}`}
      defaultWidth={820}
      defaultHeight={620}
      bodyClassName="relative min-h-0 flex-1 bg-slate-950/40"
      onClose={onClose}
      headerActions={
        <>
          <button
            type="button"
            title="Reload Space"
            aria-label="Reload Space"
            onClick={() => {
              setLoaded(false);
              setReloadKey((key) => key + 1);
            }}
            className={HEADER_BUTTON}
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <a
            href={hfUrl}
            target="_blank"
            rel="noreferrer"
            title="Open on Hugging Face"
            aria-label="Open on Hugging Face"
            className={HEADER_BUTTON}
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </>
      }
    >
      <iframe
        key={`${spaceId}-${reloadKey}`}
        title={`Hugging Face Space ${spaceId}`}
        src={embedUrl}
        className="h-full w-full border-0 bg-white/5"
        allow="clipboard-read; clipboard-write; microphone; camera; autoplay; fullscreen"
        allowFullScreen
        onLoad={() => setLoaded(true)}
      />
      {!loaded ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/50 p-4 text-center text-sm text-white/65">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-emerald-300" />
          <span>Connecting to {spaceId}…</span>
          <span className="max-w-xs text-xs text-white/40">
            Spaces can take a few seconds to wake up. If this stays blank, the
            Space may block embedding — open it on Hugging Face instead.
          </span>
        </div>
      ) : null}
    </FloatingWindow>
  );
}
