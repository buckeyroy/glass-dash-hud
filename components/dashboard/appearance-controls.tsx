"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import {
  Download,
  GripHorizontal,
  ImagePlus,
  Magnet,
  Pin,
  PinOff,
  SlidersHorizontal,
  Upload,
  X as XIcon,
} from "lucide-react";
import {
  BUILTIN_WALLPAPERS,
  BUTTON_SHAPES,
  FONTS,
  GRADIENT_PRESETS,
  ICON_SETS,
  ICON_WEIGHTS,
  MOTION_PRESETS,
  SOLID_PRESETS,
  TINTS,
  WALLPAPER_POSITIONS,
  applyCustomWallpaper,
  type Appearance,
  type Backdrop,
} from "@/lib/appearance";
import { DashIcon } from "@/components/dashboard/dash-icon";
import {
  useFloatingGeometry,
  type FloatingCorner,
} from "@/hooks/use-floating-geometry";
import {
  createPersistentStore,
  usePersistentStore,
} from "@/lib/persistent-store";
import { fileToWallpaperBlob, validateImageFile } from "@/lib/wallpaper-image";
import {
  clearWallpaper,
  hasWallpaper,
  loadWallpaperUrl,
  saveWallpaper,
} from "@/lib/wallpaper-store";

const DRAWER_STATE_KEY = "hud-appearance-drawer-v1";
const DRAWER_GEO_STORAGE_KEY = "hud-appearance-drawer-geo-v1";

/** Drawer chrome is kept to the viewport minus the 12px edge on each side. */
const DRAWER_MAX_HEIGHT_INSET = 24;
const DRAWER_DEFAULT_WIDTH = 320;

type DrawerState = { open: boolean; pinned: boolean };

const DEFAULT_DRAWER_STATE: DrawerState = { open: false, pinned: false };

const CORNERS: { id: FloatingCorner; label: string }[] = [
  { id: "top-left", label: "Snap top left" },
  { id: "top-right", label: "Snap top right" },
  { id: "bottom-left", label: "Snap bottom left" },
  { id: "bottom-right", label: "Snap bottom right" },
];

const BACKDROP_MODES: { id: Backdrop; label: string }[] = [
  { id: "image", label: "Room" },
  { id: "color", label: "Color" },
  { id: "gradient", label: "Grad" },
  { id: "preset", label: "Scenes" },
  { id: "custom", label: "Mine" },
];

const drawerStore = createPersistentStore<DrawerState>({
  key: DRAWER_STATE_KEY,
  parse: (raw) => {
    if (!raw) return DEFAULT_DRAWER_STATE;
    try {
      const parsed = JSON.parse(raw) as Partial<DrawerState>;
      return { open: parsed.open === true, pinned: parsed.pinned === true };
    } catch {
      return DEFAULT_DRAWER_STATE;
    }
  },
});

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition ${
        checked ? "bg-emerald-400" : "bg-white/15"
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
          checked ? "left-[18px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div
      className="flex items-center justify-between gap-3"
      title={hint}
    >
      <p className="min-w-0 truncate text-xs font-medium text-white/85">
        {label}
      </p>
      <ToggleSwitch checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

function CompactSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex h-[18px] items-center justify-between gap-3 text-[11px] leading-none text-white/65">
      <span className="min-w-0 truncate">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-4 w-28 shrink-0 accent-emerald-400"
      />
    </label>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <label className="flex h-5 items-center justify-between gap-2 text-[11px] text-white/65">
      {label}
      <span className="relative h-5 w-8 overflow-hidden rounded-md ring-1 ring-white/20">
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label={label}
        />
        <span
          className="block h-full w-full"
          style={{ backgroundColor: value }}
        />
      </span>
    </label>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = "",
}: {
  options: readonly { id: T; label: string; title?: string }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      className={`grid gap-0.5 rounded-full bg-white/6 p-0.5 text-[11px] ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            title={option.title}
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={`truncate rounded-full px-1 py-0.5 font-medium leading-tight transition ${
              active
                ? "bg-emerald-400 text-emerald-950"
                : "text-white/60 hover:text-white"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function AppearanceControls({
  appearance,
  onChange,
}: {
  appearance: Appearance;
  onChange: (partial: Partial<Appearance>) => void;
}) {
  const drawer = usePersistentStore(drawerStore, DEFAULT_DRAWER_STATE);
  const open = drawer.open;
  const pinned = drawer.pinned;
  const [wallpaperReady, setWallpaperReady] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [wallpaperError, setWallpaperError] = useState<string | null>(null);
  const [showSnap, setShowSnap] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const manualResizeRef = useRef(false);
  const interactHeightRef = useRef<number | null>(null);
  const isGradient = appearance.backdrop === "gradient";
  const isColor = appearance.backdrop === "color";
  const isCustom = appearance.backdrop === "custom";
  const isPreset = appearance.backdrop === "preset";

  const updateDrawer = useCallback(
    (patch: Partial<DrawerState>) => {
      drawerStore.set({ ...drawerStore.getSnapshot(), ...patch });
    },
    []
  );

  const {
    geo,
    rootRef,
    beginMove,
    beginResize,
    snapToCorner,
    resetGeometry,
    setGeometry,
    interacting,
  } = useFloatingGeometry<HTMLDivElement>({
    storageKey: DRAWER_GEO_STORAGE_KEY,
    defaultWidth: DRAWER_DEFAULT_WIDTH,
    defaultHeight:
      typeof window === "undefined"
        ? 900
        : Math.max(480, window.innerHeight - 32),
    minWidth: 280,
    minHeight: 320,
    defaultX:
      typeof window === "undefined"
        ? 32
        : Math.max(12, window.innerWidth - DRAWER_DEFAULT_WIDTH - 16),
    defaultY: 12,
    onEscape: () => updateDrawer({ open: false, pinned: false }),
  });

  // Track an explicit height resize so auto-fit never fights a drag or undoes
  // a size the user chose by hand.
  useEffect(() => {
    if (interacting) {
      if (interactHeightRef.current === null) {
        interactHeightRef.current = geo.height;
      }
      return;
    }
    if (interactHeightRef.current !== null) {
      if (Math.abs(geo.height - interactHeightRef.current) > 6) {
        manualResizeRef.current = true;
      }
      interactHeightRef.current = null;
    }
  }, [interacting, geo.height]);

  /** Grow or shrink the drawer so every setting fits exactly, up to the viewport. */
  const fitToContent = useCallback(() => {
    if (!open || interacting || manualResizeRef.current) return;
    if (typeof window === "undefined") return;
    const root = rootRef.current;
    const content = contentRef.current;
    const scroller = scrollerRef.current;
    if (!root || !content) return;
    const chrome =
      root.clientHeight -
      (scroller ? scroller.clientHeight : root.clientHeight);
    const needed = Math.ceil((chrome > 0 ? chrome : 36) + content.scrollHeight + 2);
    const viewportCap = Math.max(320, window.innerHeight - DRAWER_MAX_HEIGHT_INSET);
    const target = Math.min(viewportCap, Math.max(needed, 320));
    if (Math.abs(target - geo.height) > 2) {
      setGeometry({ height: target });
    }
  }, [geo.height, interacting, open, rootRef, setGeometry]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(fitToContent);
    return () => window.cancelAnimationFrame(frame);
  }, [
    open,
    appearance.backdrop,
    wallpaperReady,
    uploading,
    wallpaperError,
    showSnap,
    manualResizeRef,
    fitToContent,
  ]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", fitToContent);
    return () => window.removeEventListener("resize", fitToContent);
  }, [open, fitToContent]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void hasWallpaper().then((exists) => {
      if (!cancelled) setWallpaperReady(exists);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "a"
      ) {
        event.preventDefault();
        updateDrawer({ open: !drawerStore.getSnapshot().open });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [updateDrawer]);

  useEffect(() => {
    if (!open || pinned) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (btnRef.current?.contains(target) || rootRef.current?.contains(target)) {
        return;
      }
      updateDrawer({ open: false });
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open, pinned, rootRef, updateDrawer]);

  async function acceptWallpaperFile(file: File) {
    const invalid = validateImageFile(file);
    if (invalid) {
      setWallpaperError(invalid);
      return;
    }
    setWallpaperError(null);
    setUploading(true);
    try {
      const blob = await fileToWallpaperBlob(file);
      if (!(await saveWallpaper(blob))) {
        setWallpaperError("That image could not be stored. Try a smaller one.");
        return;
      }
      const url = await loadWallpaperUrl();
      applyCustomWallpaper(url);
      setWallpaperReady(true);
      onChange({ backdrop: "custom" });
    } catch {
      setWallpaperError("Could not decode that image.");
    } finally {
      setUploading(false);
    }
  }

  async function onPickImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) await acceptWallpaperFile(file);
  }

  useEffect(() => {
    if (!open) return;
    function onPaste(event: ClipboardEvent) {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void acceptWallpaperFile(file);
            return;
          }
        }
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // acceptWallpaperFile is stable per render for current appearance handler.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function onRemoveImage() {
    await clearWallpaper();
    applyCustomWallpaper(null);
    setWallpaperReady(false);
    setWallpaperError(null);
    onChange({ backdrop: "image" });
  }

  const activeMotion = MOTION_PRESETS.find(
    (preset) => preset.id === appearance.motion
  );

  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-label="Glass, style, typography, backdrop, icons, and layout"
        onClick={() => updateDrawer({ open: !open })}
        className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
      >
        <SlidersHorizontal className="h-4 w-4" />
      </button>
      {open
        ? createPortal(
            <div
              ref={rootRef}
              role="dialog"
              aria-label="Appearance settings"
              aria-modal="false"
              tabIndex={-1}
              data-pinned={pinned ? "true" : undefined}
              className={`glass-panel appearance-drawer fixed z-50 flex flex-col overflow-hidden rounded-3xl outline-none ${
                pinned
                  ? "shadow-[0_34px_100px_rgba(0,0,0,0.65)]"
                  : "shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
              }`}
              style={
                {
                  left: geo.x,
                  top: geo.y,
                  width: geo.width,
                  height: geo.height,
                  transition: interacting
                    ? "none"
                    : "left 260ms cubic-bezier(0.22, 1, 0.36, 1), top 260ms cubic-bezier(0.22, 1, 0.36, 1), width 260ms cubic-bezier(0.22, 1, 0.36, 1), height 260ms cubic-bezier(0.22, 1, 0.36, 1)",
                } as CSSProperties
              }
            >
              <div
                className="flex cursor-grab touch-none select-none items-center justify-between gap-2 border-b border-white/10 bg-black/15 px-3 py-2 active:cursor-grabbing"
                onPointerDown={beginMove}
                onDoubleClick={(event) => {
                  if (
                    (event.target as HTMLElement).closest(
                      "button, a, input, label, [data-no-drag]"
                    )
                  ) {
                    return;
                  }
                  manualResizeRef.current = false;
                  resetGeometry();
                }}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-white/30" />
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/8 text-white/75">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold leading-tight">
                      Appearance
                    </p>
                    <p className="truncate text-[10px] leading-tight text-white/50">
                      {pinned
                        ? "Pinned · double-click resets"
                        : "Drag · double-click resets"}
                    </p>
                  </div>
                </div>
                <div
                  className="flex shrink-0 items-center gap-1"
                  data-no-drag="true"
                >
                  <button
                    type="button"
                    title="Snap drawer to a corner"
                    aria-label="Toggle corner snap controls"
                    aria-expanded={showSnap}
                    onClick={() => setShowSnap((value) => !value)}
                    className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
                      showSnap
                        ? "bg-white/12 text-white"
                        : "bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Magnet className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title={pinned ? "Unpin drawer" : "Pin drawer open"}
                    aria-label={
                      pinned ? "Unpin appearance drawer" : "Pin appearance drawer open"
                    }
                    aria-pressed={pinned}
                    onClick={() => updateDrawer({ pinned: !pinned, open: true })}
                    className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
                      pinned
                        ? "bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/35 hover:bg-emerald-400/25 hover:text-emerald-100"
                        : "bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {pinned ? (
                      <Pin className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <PinOff className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Close appearance settings"
                    onClick={() => updateDrawer({ open: false, pinned: false })}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {showSnap ? (
                <div
                  data-no-drag="true"
                  className="flex items-center gap-1.5 border-b border-white/10 bg-black/20 px-3 py-1.5"
                >
                  <Magnet className="h-3 w-3 shrink-0 text-white/45" />
                  <span className="mr-0.5 shrink-0 text-[10px] text-white/60">
                    Snap to
                  </span>
                  {CORNERS.map((corner) => (
                    <button
                      key={corner.id}
                      type="button"
                      title={corner.label}
                      aria-label={corner.label}
                      onClick={() => snapToCorner(corner.id)}
                      className="liquid-btn flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/6 text-white/55 hover:bg-emerald-400/20 hover:text-emerald-100"
                    >
                      <span
                        aria-hidden="true"
                        className={`block h-2.5 w-2.5 rounded-[3px] border border-current ${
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
              <div
                ref={scrollerRef}
                className="min-h-0 flex-1 overflow-y-auto"
                data-no-drag="true"
              >
                <div ref={contentRef} className="p-2.5 pt-1.5">
                  <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-1.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">Liquid glass</p>
                      <p className="text-[10px] leading-tight text-white/50">
                        Reflective edges &amp; specular sheen
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={appearance.liquid}
                      onChange={(liquid) => onChange({ liquid })}
                      label="Toggle liquid glass"
                    />
                  </div>

                  <div className="mt-1.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold">Glass</p>
                      <div className="flex items-center gap-1.5">
                        {TINTS.map((tint) => (
                          <button
                            key={tint.id}
                            type="button"
                            title={tint.label}
                            aria-label={tint.label}
                            aria-pressed={
                              appearance.tint.toLowerCase() === tint.hex
                            }
                            onClick={() => onChange({ tint: tint.hex })}
                            className={`h-5 w-5 rounded-full ring-2 ${
                              appearance.tint.toLowerCase() === tint.hex
                                ? "ring-emerald-400"
                                : "ring-white/15"
                            }`}
                            style={{ backgroundColor: tint.hex }}
                          />
                        ))}
                        <label
                          title="Custom tint"
                          className="relative h-5 w-5 overflow-hidden rounded-full ring-2 ring-white/15"
                        >
                          <span className="sr-only">Custom tint</span>
                          <input
                            type="color"
                            value={appearance.tint}
                            onChange={(event) =>
                              onChange({ tint: event.target.value })
                            }
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                          />
                          <span
                            className="block h-full w-full"
                            style={{ backgroundColor: appearance.tint }}
                          />
                        </label>
                      </div>
                    </div>
                    <CompactSlider
                      label={`Panel see-through · ${Math.round(
                        appearance.opacity * 100
                      )}%`}
                      min={4}
                      max={85}
                      value={Math.round(appearance.opacity * 100)}
                      onChange={(value) =>
                        onChange({ opacity: value / 100 })
                      }
                    />
                    <CompactSlider
                      label={`Panel blur · ${appearance.blur}px`}
                      min={0}
                      max={48}
                      value={appearance.blur}
                      onChange={(value) => onChange({ blur: value })}
                    />
                  </div>

                  <section className="mt-1.5 border-t border-white/10 pt-1.5">
                    <p className="text-xs font-semibold">Style</p>
                    <div className="mt-1 space-y-1">
                      <div>
                        <p className="text-[11px] leading-tight text-white/45">
                          Motion
                        </p>
                        <div className="mt-0.5">
                          <Segmented
                            options={MOTION_PRESETS.map((preset) => ({
                              id: preset.id,
                              label: preset.label,
                              title: preset.blurb,
                            }))}
                            value={appearance.motion}
                            onChange={(motion) => onChange({ motion })}
                          />
                        </div>
                        {activeMotion ? (
                          <p className="mt-0.5 text-[10px] leading-tight text-white/40">
                            {activeMotion.blurb}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <p
                          className="text-[11px] leading-tight text-white/45"
                          title="How far tiles and buttons pop up, scale, and wobble under the pointer."
                        >
                          Hover motion
                        </p>
                        <div className="mt-0.5 space-y-0">
                          <CompactSlider
                            label={`Hover lift · ${appearance.hoverLift}px`}
                            min={0}
                            max={12}
                            step={0.5}
                            value={appearance.hoverLift}
                            onChange={(value) => onChange({ hoverLift: value })}
                          />
                          <CompactSlider
                            label={`Hover scale · ${Math.round(
                              appearance.hoverScale * 100
                            )}%`}
                            min={100}
                            max={108}
                            step={0.5}
                            value={Math.round(appearance.hoverScale * 100)}
                            onChange={(value) =>
                              onChange({ hoverScale: value / 100 })
                            }
                          />
                          <CompactSlider
                            label={`Press scale · ${Math.round(
                              appearance.pressScale * 100
                            )}%`}
                            min={85}
                            max={100}
                            step={0.5}
                            value={Math.round(appearance.pressScale * 100)}
                            onChange={(value) =>
                              onChange({ pressScale: value / 100 })
                            }
                          />
                          <CompactSlider
                            label={`Wobble · ${
                              appearance.hoverWobble === 0
                                ? "off"
                                : `${appearance.hoverWobble}°`
                            }`}
                            min={0}
                            max={6}
                            step={0.5}
                            value={appearance.hoverWobble}
                            onChange={(value) =>
                              onChange({ hoverWobble: value })
                            }
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="w-12 shrink-0 text-[11px] text-white/45">
                          Shape
                        </span>
                        <Segmented
                          className="flex-1"
                          options={BUTTON_SHAPES.map((shape) => ({
                            id: shape.id,
                            label: shape.label,
                            title: shape.blurb,
                          }))}
                          value={appearance.buttonShape}
                          onChange={(buttonShape) => onChange({ buttonShape })}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-12 shrink-0 text-[11px] text-white/45">
                          Weight
                        </span>
                        <Segmented
                          className="flex-1"
                          options={ICON_WEIGHTS.map((weight) => ({
                            id: weight.id,
                            label: weight.label,
                            title: weight.blurb,
                          }))}
                          value={appearance.iconWeight}
                          onChange={(iconWeight) => onChange({ iconWeight })}
                        />
                      </div>
                    </div>
                  </section>

                  <section className="mt-1.5 border-t border-white/10 pt-1.5">
                    <p className="text-xs font-semibold">Typography</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {FONTS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onChange({ fontFamily: f.id })}
                          style={{ fontFamily: f.stack }}
                          aria-pressed={appearance.fontFamily === f.id}
                          className={`liquid-btn rounded-full border px-2 py-0.5 text-[11px] leading-tight transition ${
                            appearance.fontFamily === f.id
                              ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-100"
                              : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <div className="mt-1.5 space-y-0.5">
                      <ColorField
                        label="Font color"
                        value={appearance.fontColor}
                        onChange={(fontColor) => onChange({ fontColor })}
                      />
                      <CompactSlider
                        label={`Font size · ${appearance.fontScale}px`}
                        min={13}
                        max={20}
                        value={appearance.fontScale}
                        onChange={(value) => onChange({ fontScale: value })}
                      />
                    </div>
                  </section>

                  <section className="mt-1.5 border-t border-white/10 pt-1.5">
                    <p className="text-xs font-semibold">Backdrop</p>
                    <div className="mt-1.5">
                      <Segmented
                        options={BACKDROP_MODES}
                        value={appearance.backdrop}
                        onChange={(backdrop) => onChange({ backdrop })}
                      />
                    </div>

                    {isPreset ? (
                      <div className="mt-2 space-y-1.5">
                        <div className="grid grid-cols-5 gap-1.5">
                          {BUILTIN_WALLPAPERS.map((wall) => {
                            const active = appearance.wallpaperPreset === wall.id;
                            return (
                              <button
                                key={wall.id}
                                type="button"
                                title={wall.label}
                                aria-label={wall.label}
                                aria-pressed={active}
                                onClick={() =>
                                  onChange({
                                    backdrop: "preset",
                                    wallpaperPreset: wall.id,
                                  })
                                }
                                className={`relative overflow-hidden rounded-lg ring-2 transition ${
                                  active
                                    ? "ring-emerald-400"
                                    : "ring-white/12 hover:ring-white/30"
                                }`}
                              >
                                <span
                                  className="block h-8 w-full"
                                  style={{
                                    backgroundImage: `url("${wall.url}")`,
                                    backgroundSize: "cover",
                                    backgroundPosition: "center",
                                  }}
                                />
                                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent pb-0.5 pt-2 text-center text-[9px] font-medium leading-tight text-white/90">
                                  {wall.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <Segmented
                          options={WALLPAPER_POSITIONS}
                          value={appearance.wallpaperPosition}
                          onChange={(wallpaperPosition) =>
                            onChange({ wallpaperPosition })
                          }
                        />
                      </div>
                    ) : null}

                    {isColor ? (
                      <div className="mt-2 space-y-1.5">
                        <div className="flex flex-wrap gap-1.5">
                          {SOLID_PRESETS.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              title={preset.label}
                              aria-label={preset.label}
                              aria-pressed={
                                appearance.bgColor.toLowerCase() === preset.hex
                              }
                              onClick={() => onChange({ bgColor: preset.hex })}
                              className={`h-6 w-6 rounded-full ring-2 ${
                                appearance.bgColor.toLowerCase() === preset.hex
                                  ? "ring-emerald-400"
                                  : "ring-white/15"
                              }`}
                              style={{ backgroundColor: preset.hex }}
                            />
                          ))}
                        </div>
                        <ColorField
                          label="Background color"
                          value={appearance.bgColor}
                          onChange={(bgColor) => onChange({ bgColor })}
                        />
                      </div>
                    ) : null}

                    {isCustom ? (
                      <div className="mt-2 space-y-1.5">
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/*"
                          onChange={onPickImage}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          disabled={uploading}
                          className="liquid-btn flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-white/85 hover:bg-white/10 disabled:cursor-wait disabled:opacity-60"
                        >
                          {wallpaperReady ? (
                            <ImagePlus className="h-3.5 w-3.5" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          {uploading
                            ? "Processing image…"
                            : wallpaperReady
                              ? "Replace image"
                              : "Choose image"}
                        </button>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => fileRef.current?.click()}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              fileRef.current?.click();
                            }
                          }}
                          onDragOver={(event) => {
                            event.preventDefault();
                            setDragOver(true);
                          }}
                          onDragLeave={() => setDragOver(false)}
                          onDrop={(event) => {
                            event.preventDefault();
                            setDragOver(false);
                            const file = event.dataTransfer.files?.[0];
                            if (file) void acceptWallpaperFile(file);
                          }}
                          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed px-2.5 py-2 text-center text-[11px] transition ${
                            dragOver
                              ? "border-emerald-400/70 bg-emerald-400/10 text-emerald-100"
                              : "border-white/15 text-white/45 hover:border-white/25 hover:text-white/65"
                          }`}
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          Drop or paste an image
                        </div>
                        {wallpaperReady ? (
                          <Segmented
                            options={WALLPAPER_POSITIONS}
                            value={appearance.wallpaperPosition}
                            onChange={(wallpaperPosition) =>
                              onChange({ wallpaperPosition })
                            }
                          />
                        ) : null}
                        {wallpaperError ? (
                          <p role="alert" className="text-[11px] text-rose-300">
                            {wallpaperError}
                          </p>
                        ) : null}
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className="min-w-0 truncate text-[10px] text-white/40"
                            title="Stored on this device in IndexedDB · downscaled to 2048px WebP."
                          >
                            IndexedDB · 2048px WebP
                          </p>
                          <button
                            type="button"
                            onClick={() => void onRemoveImage()}
                            disabled={!wallpaperReady || uploading}
                            className="liquid-btn shrink-0 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/60 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Remove image
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {isGradient ? (
                      <div className="mt-2 space-y-1.5">
                        <div className="flex flex-wrap gap-1.5">
                          {GRADIENT_PRESETS.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              title={preset.label}
                              aria-label={preset.label}
                              onClick={() =>
                                onChange({
                                  gradientFrom: preset.from,
                                  gradientTo: preset.to,
                                })
                              }
                              className="h-6 w-6 rounded-full ring-2 ring-white/15"
                              style={{
                                backgroundImage: `linear-gradient(135deg, ${preset.from}, ${preset.to})`,
                              }}
                            />
                          ))}
                        </div>
                        <div className="space-y-0.5">
                          <ColorField
                            label="From"
                            value={appearance.gradientFrom}
                            onChange={(gradientFrom) =>
                              onChange({ gradientFrom })
                            }
                          />
                          <ColorField
                            label="To"
                            value={appearance.gradientTo}
                            onChange={(gradientTo) => onChange({ gradientTo })}
                          />
                          <CompactSlider
                            label={`Angle · ${appearance.gradientAngle}°`}
                            min={0}
                            max={360}
                            value={appearance.gradientAngle}
                            onChange={(value) =>
                              onChange({ gradientAngle: value })
                            }
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-1.5 space-y-0.5 rounded-xl border border-white/10 bg-white/[0.03] p-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className="text-[11px] font-medium text-white/80"
                          title="Add a fine noise texture to any backdrop. Off is a clean solid."
                        >
                          Film grain
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            onChange({ grain: appearance.grain > 0 ? 0 : 0.14 })
                          }
                          className="liquid-btn shrink-0 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] leading-tight text-white/70 hover:bg-white/10 hover:text-white"
                        >
                          {appearance.grain > 0 ? "Off" : "Grainy"}
                        </button>
                      </div>
                      <CompactSlider
                        label={`Strength · ${Math.round(
                          (appearance.grain / 0.9) * 100
                        )}%`}
                        min={0}
                        max={90}
                        value={Math.round((appearance.grain / 0.9) * 100)}
                        onChange={(value) =>
                          onChange({
                            grain:
                              Math.round(((value / 100) * 0.9) * 100) / 100,
                          })
                        }
                      />
                    </div>

                    <div className="mt-1">
                      <CompactSlider
                        label={`Backdrop dim · ${Math.round(
                          appearance.deskDim * 100
                        )}%`}
                        min={0}
                        max={70}
                        value={Math.round(appearance.deskDim * 100)}
                        onChange={(value) =>
                          onChange({ deskDim: value / 100 })
                        }
                      />
                    </div>
                  </section>

                  <section className="mt-1.5 border-t border-white/10 pt-1.5">
                    <p className="text-xs font-semibold">Icons</p>
                    <div className="mt-1 grid grid-cols-2 gap-1.5">
                      {ICON_SETS.map((set) => {
                        const active = appearance.iconSet === set.id;
                        return (
                          <button
                            key={set.id}
                            type="button"
                            title={set.blurb}
                            aria-pressed={active}
                            onClick={() => onChange({ iconSet: set.id })}
                            className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 text-left transition ${
                              active
                                ? "border-emerald-400/50 bg-emerald-400/15"
                                : "border-white/10 bg-white/5 hover:bg-white/8"
                            }`}
                          >
                            <DashIcon
                              name="app:home"
                              iconSet={set.id}
                              className="h-3.5 w-3.5 shrink-0"
                            />
                            <DashIcon
                              name="app:tasks"
                              iconSet={set.id}
                              className="h-3.5 w-3.5 shrink-0"
                            />
                            <DashIcon
                              name="panel:system"
                              iconSet={set.id}
                              className="h-3.5 w-3.5 shrink-0"
                            />
                            <span className="ml-0.5 truncate text-[11px] font-semibold">
                              {set.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="mt-1.5 border-t border-white/10 pt-1.5">
                    <p className="text-xs font-semibold">Layout</p>
                    <div className="mt-1 space-y-1">
                      <ToggleRow
                        label="Floating sidebar"
                        hint="Detached glass rail (or drag it anywhere when on)"
                        checked={appearance.floatingSidebar}
                        onChange={(floatingSidebar) =>
                          onChange({ floatingSidebar })
                        }
                      />
                      <ToggleRow
                        label="Pinned icon rail"
                        hint="Left menu shrinks to icons and peeks open on hover"
                        checked={appearance.pinnedRail}
                        onChange={(pinnedRail) => onChange({ pinnedRail })}
                      />
                    </div>
                  </section>
                </div>
              </div>
              <div
                role="separator"
                aria-label="Resize appearance drawer"
                title="Drag to resize"
                className="absolute bottom-0 right-0 z-10 h-6 w-6 cursor-nwse-resize touch-none"
                onPointerDown={beginResize}
              >
                <span className="absolute bottom-2 right-1.5 h-2.5 w-2.5 rounded-br-md border-b-2 border-r-2 border-white/30" />
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
