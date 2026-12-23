"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Droplets, GripHorizontal, Magnet, Pin, X } from "lucide-react";
import {
  MAX_FLOATING_TRANSPARENCY,
  useFloatingChrome,
} from "@/hooks/use-floating-chrome";
import {
  useFloatingGeometry,
  type FloatingCorner,
} from "@/hooks/use-floating-geometry";

const HEADER_BUTTON =
  "liquid-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white";

const CORNERS: { id: FloatingCorner; label: string }[] = [
  { id: "top-left", label: "Snap top left" },
  { id: "top-right", label: "Snap top right" },
  { id: "bottom-left", label: "Snap bottom left" },
  { id: "bottom-right", label: "Snap bottom right" },
];

type FloatingWindowProps = {
  /** Geometry storage key; the chrome state is saved beside it. */
  storageKey: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
  ariaLabel: string;
  defaultWidth: number;
  defaultHeight: number;
  minWidth?: number;
  minHeight?: number;
  headerActions?: ReactNode;
  bodyClassName?: string;
  onClose: () => void;
  children: ReactNode;
};

export function FloatingWindow({
  storageKey,
  title,
  subtitle,
  icon,
  ariaLabel,
  defaultWidth,
  defaultHeight,
  minWidth,
  minHeight,
  headerActions,
  bodyClassName = "min-h-0 flex-1",
  onClose,
  children,
}: FloatingWindowProps) {
  const {
    geo,
    rootRef,
    beginMove,
    beginResize,
    snapToCorner,
    interacting,
  } = useFloatingGeometry({
    storageKey,
    defaultWidth,
    defaultHeight,
    minWidth,
    minHeight,
    onEscape: onClose,
  });
  const chromeKey = storageKey.replace("-geo-", "-chrome-");
  const {
    transparency,
    pinned,
    panelAlpha,
    setTransparency,
    togglePinned,
  } = useFloatingChrome(chromeKey);
  const [showTransparency, setShowTransparency] = useState(false);
  const [showSnap, setShowSnap] = useState(false);
  const maxTransparency = Math.round(MAX_FLOATING_TRANSPARENCY * 100);
  const transparencyPercent = Math.round(transparency * 100);

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="false"
      aria-label={ariaLabel}
      tabIndex={-1}
      data-pinned={pinned ? "true" : undefined}
      className={`glass-panel hf-window fixed flex flex-col overflow-hidden rounded-[26px] outline-none ${
        pinned
          ? "z-[48] shadow-[0_34px_100px_rgba(0,0,0,0.65)]"
          : "z-[45] shadow-[0_30px_90px_rgba(0,0,0,0.55)]"
      }`}
      style={
        {
          left: geo.x,
          top: geo.y,
          width: geo.width,
          height: geo.height,
          transition: interacting ? "none" : "left 260ms cubic-bezier(0.22, 1, 0.36, 1), top 260ms cubic-bezier(0.22, 1, 0.36, 1)",
          "--panel-alpha": String(panelAlpha),
        } as CSSProperties
      }
    >
      <header
        className="flex touch-none cursor-grab select-none flex-col border-b border-white/10 bg-black/15 px-4 py-3 active:cursor-grabbing"
        onPointerDown={beginMove}
      >
        <div className="flex items-center gap-2.5">
          <GripHorizontal className="h-4 w-4 shrink-0 text-white/30" />
          {icon}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{title}</p>
            <p className="truncate text-[11px] text-white/45">{subtitle}</p>
          </div>
          {headerActions}
          <button
            type="button"
            title={pinned ? "Unpin window" : "Pin window always on top"}
            aria-label={
              pinned ? "Unpin window from always on top" : "Pin window always on top"
            }
            aria-pressed={pinned}
            onClick={togglePinned}
            className={`${HEADER_BUTTON} ${
              pinned
                ? "bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/35 hover:bg-emerald-400/25 hover:text-emerald-100"
                : ""
            }`}
          >
            <Pin className={`h-3.5 w-3.5 ${pinned ? "fill-current" : ""}`} />
          </button>
          <button
            type="button"
            title="Snap window to a corner"
            aria-label="Toggle corner snap controls"
            aria-expanded={showSnap}
            onClick={() => {
              setShowSnap((value) => !value);
              setShowTransparency(false);
            }}
            className={`${HEADER_BUTTON} ${
              showSnap ? "bg-white/12 text-white" : ""
            }`}
          >
            <Magnet className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Window transparency"
            aria-label="Toggle window transparency slider"
            aria-expanded={showTransparency}
            onClick={() => {
              setShowTransparency((value) => !value);
              setShowSnap(false);
            }}
            className={`${HEADER_BUTTON} ${
              showTransparency ? "bg-white/12 text-white" : ""
            }`}
          >
            <Droplets className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Close floating window"
            aria-label="Close floating window"
            onClick={onClose}
            className={HEADER_BUTTON}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {showSnap ? (
          <div
            data-no-drag="true"
            className="mt-2.5 flex cursor-default touch-auto items-center gap-1.5 rounded-xl border border-white/10 bg-black/20 px-2.5 py-1.5"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <Magnet className="mr-1 h-3.5 w-3.5 shrink-0 text-white/45" />
            <span className="mr-1 shrink-0 text-[11px] text-white/60">
              Snap to
            </span>
            {CORNERS.map((corner) => (
              <button
                key={corner.id}
                type="button"
                title={corner.label}
                aria-label={corner.label}
                onClick={() => snapToCorner(corner.id)}
                className="liquid-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/6 text-white/55 hover:bg-emerald-400/20 hover:text-emerald-100"
              >
                <span
                  aria-hidden="true"
                  className={`block h-3 w-3 rounded-[3px] border border-current ${
                    corner.id === "top-left"
                      ? "border-t-2 border-l-2"
                      : corner.id === "top-right"
                        ? "border-t-2 border-r-2"
                        : corner.id === "bottom-left"
                          ? "border-b-2 border-l-2"
                          : "border-b-2 border-r-2"
                  }`}
                />
              </button>
            ))}
          </div>
        ) : null}

        {showTransparency ? (
          <div
            data-no-drag="true"
            className="mt-2.5 flex cursor-default touch-auto items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-2.5 py-1.5"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <Droplets className="h-3.5 w-3.5 shrink-0 text-white/45" />
            <span className="shrink-0 text-[11px] text-white/60">
              Transparency
            </span>
            <input
              type="range"
              min={0}
              max={maxTransparency}
              step={1}
              value={transparencyPercent}
              aria-label="Window transparency"
              onChange={(event) =>
                setTransparency(Number(event.target.value) / 100)
              }
              className="h-1.5 min-w-0 flex-1 cursor-pointer accent-emerald-400"
            />
            <span className="w-8 shrink-0 text-right text-[11px] tabular-nums text-white/65">
              {transparencyPercent}%
            </span>
          </div>
        ) : null}
      </header>

      <div className={bodyClassName}>{children}</div>

      <div
        role="separator"
        aria-label="Resize window"
        title="Drag to resize"
        className="absolute bottom-0 right-0 z-10 h-6 w-6 cursor-nwse-resize touch-none"
        onPointerDown={beginResize}
      >
        <span className="absolute bottom-2 right-1.5 h-2.5 w-2.5 rounded-br-md border-b-2 border-r-2 border-white/30" />
      </div>
    </div>,
    document.body
  );
}
