"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AppWindow,
  ExternalLink,
  GripHorizontal,
  RotateCw,
  X,
} from "lucide-react";
import { useHfWindow } from "@/hooks/use-hf-window";
import { readStoredValue, writeStoredValue } from "@/lib/storage";

type Geometry = { x: number; y: number; width: number; height: number };

type Interaction =
  | {
      kind: "move";
      startX: number;
      startY: number;
      originX: number;
      originY: number;
    }
  | {
      kind: "resize";
      startX: number;
      startY: number;
      originW: number;
      originH: number;
    };

const GEO_KEY = "hud-hf-window-geo-v1";
const MIN_W = 280;
const MIN_H = 220;
const DEFAULT_W = 820;
const DEFAULT_H = 620;
const EDGE = 12;

function defaultGeometry(): Geometry {
  if (typeof window === "undefined") {
    return { x: 32, y: 56, width: DEFAULT_W, height: DEFAULT_H };
  }
  const width = Math.min(DEFAULT_W, Math.max(MIN_W, window.innerWidth - EDGE * 2));
  const height = Math.min(DEFAULT_H, Math.max(MIN_H, window.innerHeight - 72));
  return {
    x: Math.max(EDGE, window.innerWidth - width - 32),
    y: 56,
    width,
    height,
  };
}

function clampGeometry(geo: Geometry): Geometry {
  if (typeof window === "undefined") return geo;
  const maxW = Math.max(MIN_W, window.innerWidth - EDGE * 2);
  const maxH = Math.max(MIN_H, window.innerHeight - EDGE * 2);
  const width = Math.min(Math.max(geo.width, MIN_W), maxW);
  const height = Math.min(Math.max(geo.height, MIN_H), maxH);
  const maxX = Math.max(EDGE, window.innerWidth - width - EDGE);
  const maxY = Math.max(EDGE, window.innerHeight - height - EDGE);
  return {
    width,
    height,
    x: Math.min(Math.max(geo.x, EDGE), maxX),
    y: Math.min(Math.max(geo.y, EDGE), maxY),
  };
}

function readGeometry(): Geometry {
  const raw = readStoredValue(GEO_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<Geometry>;
      if (
        typeof parsed.x === "number" &&
        typeof parsed.y === "number" &&
        typeof parsed.width === "number" &&
        typeof parsed.height === "number" &&
        [parsed.x, parsed.y, parsed.width, parsed.height].every(Number.isFinite)
      ) {
        return clampGeometry({
          x: parsed.x,
          y: parsed.y,
          width: parsed.width,
          height: parsed.height,
        });
      }
    } catch {
      // fall through to defaults
    }
  }
  return defaultGeometry();
}

function spaceUrl(spaceId: string) {
  return `https://huggingface.co/spaces/${spaceId
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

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
  const [geo, setGeo] = useState<Geometry>(() => readGeometry());
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const windowRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const geoRef = useRef(geo);
  const interactionRef = useRef<Interaction | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const applyGeometry = useCallback((next: Geometry) => {
    const clamped = clampGeometry(next);
    geoRef.current = clamped;
    setGeo(clamped);
  }, []);

  useEffect(() => {
    windowRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    function onResize() {
      applyGeometry(clampGeometry(geoRef.current));
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [applyGeometry]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const beginInteraction = useCallback(
    (event: React.PointerEvent, next: Interaction) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      cleanupRef.current?.();

      const iframe = iframeRef.current;
      const prevUserSelect = document.body.style.userSelect;
      const prevCursor = document.body.style.cursor;
      if (iframe) iframe.style.pointerEvents = "none";
      document.body.style.userSelect = "none";
      document.body.style.cursor =
        next.kind === "move" ? "grabbing" : "nwse-resize";

      function onMove(moveEvent: PointerEvent) {
        const current = interactionRef.current;
        if (!current) return;
        const dx = moveEvent.clientX - current.startX;
        const dy = moveEvent.clientY - current.startY;
        if (current.kind === "move") {
          applyGeometry({
            ...geoRef.current,
            x: current.originX + dx,
            y: current.originY + dy,
          });
        } else {
          const maxW = Math.max(MIN_W, window.innerWidth - geoRef.current.x - EDGE);
          const maxH = Math.max(MIN_H, window.innerHeight - geoRef.current.y - EDGE);
          applyGeometry({
            ...geoRef.current,
            width: Math.min(Math.max(current.originW + dx, MIN_W), maxW),
            height: Math.min(Math.max(current.originH + dy, MIN_H), maxH),
          });
        }
      }

      function cleanup() {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        window.removeEventListener("blur", onUp);
        if (iframe) iframe.style.pointerEvents = "";
        document.body.style.userSelect = prevUserSelect;
        document.body.style.cursor = prevCursor;
        interactionRef.current = null;
        cleanupRef.current = null;
      }

      function onUp() {
        cleanup();
        writeStoredValue(GEO_KEY, JSON.stringify(geoRef.current));
      }

      interactionRef.current = next;
      cleanupRef.current = cleanup;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      window.addEventListener("blur", onUp);
    },
    [applyGeometry]
  );

  const embedUrl = `${spaceUrl(spaceId)}/embed`;
  const hfUrl = spaceUrl(spaceId);

  return createPortal(
    <div
      ref={windowRef}
      role="dialog"
      aria-modal="false"
      aria-label={`Hugging Face Space ${spaceId}`}
      tabIndex={-1}
      className="glass-panel hf-window fixed z-[45] flex flex-col overflow-hidden rounded-[26px] shadow-[0_30px_90px_rgba(0,0,0,0.55)] outline-none"
      style={{
        left: geo.x,
        top: geo.y,
        width: geo.width,
        height: geo.height,
      }}
    >
      <header
        className="flex touch-none cursor-grab select-none items-center gap-2.5 border-b border-white/10 bg-black/15 px-4 py-3 active:cursor-grabbing"
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest("button, a")) return;
          beginInteraction(event, {
            kind: "move",
            startX: event.clientX,
            startY: event.clientY,
            originX: geoRef.current.x,
            originY: geoRef.current.y,
          });
        }}
      >
        <GripHorizontal className="h-4 w-4 shrink-0 text-white/30" />
        <AppWindow className="h-4 w-4 shrink-0 text-emerald-300" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{spaceId}</p>
          <p className="truncate text-[11px] text-white/45">
            Hugging Face Space · drag header to move
          </p>
        </div>
        <button
          type="button"
          title="Reload Space"
          aria-label="Reload Space"
          onClick={() => {
            setLoaded(false);
            setReloadKey((key) => key + 1);
          }}
          className="liquid-btn flex h-8 w-8 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
        <a
          href={hfUrl}
          target="_blank"
          rel="noreferrer"
          title="Open on Hugging Face"
          aria-label="Open on Hugging Face"
          className="liquid-btn flex h-8 w-8 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          title="Close floating window"
          aria-label="Close floating window"
          onClick={onClose}
          className="liquid-btn flex h-8 w-8 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </header>

      <div className="relative min-h-0 flex-1 bg-slate-950/40">
        <iframe
          key={`${spaceId}-${reloadKey}`}
          ref={iframeRef}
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
      </div>

      <div
        role="separator"
        aria-label="Resize window"
        title="Drag to resize"
        className="absolute bottom-0 right-0 z-10 h-6 w-6 cursor-nwse-resize touch-none"
        onPointerDown={(event) =>
          beginInteraction(event, {
            kind: "resize",
            startX: event.clientX,
            startY: event.clientY,
            originW: geoRef.current.width,
            originH: geoRef.current.height,
          })
        }
      >
        <span className="absolute bottom-2 right-1.5 h-2.5 w-2.5 rounded-br-md border-b-2 border-r-2 border-white/30" />
      </div>
    </div>,
    document.body
  );
}
