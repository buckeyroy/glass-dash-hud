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
  Pin,
  PinOff,
  SlidersHorizontal,
  Upload,
  X as XIcon,
} from "lucide-react";
import {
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
} from "@/lib/appearance";
import { DashIcon } from "@/components/dashboard/dash-icon";
import { useFloatingGeometry } from "@/hooks/use-floating-geometry";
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

type DrawerState = { open: boolean; pinned: boolean };

const DEFAULT_DRAWER_STATE: DrawerState = { open: false, pinned: false };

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
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-white/85">{label}</p>
        {hint ? <p className="mt-0.5 text-[11px] text-white/50">{hint}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          checked ? "bg-emerald-400" : "bg-white/15"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
        />
      </button>
    </div>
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
    <label className="flex items-center justify-between gap-2 text-xs text-white/65">
      {label}
      <span className="relative h-7 w-10 overflow-hidden rounded-lg ring-1 ring-white/20">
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
  const btnRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const isGradient = appearance.backdrop === "gradient";
  const isColor = appearance.backdrop === "color";
  const isCustom = appearance.backdrop === "custom";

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
    interacting,
  } = useFloatingGeometry<HTMLDivElement>({
    storageKey: "hud-appearance-drawer-geo-v1",
    defaultWidth: 320,
    defaultHeight: 760,
    minWidth: 280,
    minHeight: 320,
    defaultX:
      typeof window === "undefined"
        ? 32
        : Math.max(12, window.innerWidth - 320 - 16),
    defaultY: 16,
    onEscape: () => updateDrawer({ open: false, pinned: false }),
  });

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
                className="flex cursor-grab touch-none select-none items-center justify-between gap-3 border-b border-white/10 bg-black/15 px-4 py-3 active:cursor-grabbing"
                onPointerDown={beginMove}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <GripHorizontal className="h-4 w-4 shrink-0 text-white/30" />
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-white/8 text-white/75">
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">Appearance</p>
                    <p className="mt-0.5 truncate text-xs text-white/55">
                      {pinned ? "Pinned drawer · drag to move" : "Drag to move, resize from the corner"}
                    </p>
                  </div>
                </div>
                <div
                  className="flex shrink-0 items-center gap-1.5"
                  data-no-drag="true"
                >
                  <button
                    type="button"
                    title={pinned ? "Unpin drawer" : "Pin drawer open"}
                    aria-label={pinned ? "Unpin appearance drawer" : "Pin appearance drawer open"}
                    aria-pressed={pinned}
                    onClick={() => updateDrawer({ pinned: !pinned, open: true })}
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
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
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
                  >
                    <XIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4" data-no-drag="true">
              <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <p className="text-sm font-semibold">Liquid glass</p>
                  <p className="mt-0.5 text-xs text-white/55">
                    Reflective edges &amp; specular sheen
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={appearance.liquid}
                  aria-label="Toggle liquid glass"
                  onClick={() => onChange({ liquid: !appearance.liquid })}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    appearance.liquid ? "bg-emerald-400" : "bg-white/15"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                      appearance.liquid ? "left-[22px]" : "left-0.5"
                    }`}
                  />
                </button>
              </div>

              <p className="text-sm font-semibold">Glass</p>
              <p className="mt-1 text-xs text-white/60">
                Tint the panel and how much of the room shows through.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {TINTS.map((tint) => (
                  <button
                    key={tint.id}
                    type="button"
                    title={tint.label}
                    onClick={() => onChange({ tint: tint.hex })}
                    className={`h-7 w-7 rounded-full ring-2 ${
                      appearance.tint.toLowerCase() === tint.hex
                        ? "ring-emerald-400"
                        : "ring-white/15"
                    }`}
                    style={{ backgroundColor: tint.hex }}
                  />
                ))}
                <label className="relative h-7 w-7 overflow-hidden rounded-full ring-2 ring-white/15">
                  <span className="sr-only">Custom tint</span>
                  <input
                    type="color"
                    value={appearance.tint}
                    onChange={(event) => onChange({ tint: event.target.value })}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                  <span
                    className="block h-full w-full"
                    style={{ backgroundColor: appearance.tint }}
                  />
                </label>
              </div>

              <label className="mt-4 block text-xs text-white/65">
                Panel see-through
                <input
                  type="range"
                  min={4}
                  max={85}
                  value={Math.round(appearance.opacity * 100)}
                  onChange={(event) =>
                    onChange({ opacity: Number(event.target.value) / 100 })
                  }
                  className="mt-2 w-full accent-emerald-400"
                />
              </label>
              <label className="mt-3 block text-xs text-white/65">
                Panel blur
                <input
                  type="range"
                  min={0}
                  max={48}
                  value={appearance.blur}
                  onChange={(event) => onChange({ blur: Number(event.target.value) })}
                  className="mt-2 w-full accent-emerald-400"
                />
              </label>

              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-sm font-semibold">Style</p>
                <p className="mt-1 text-xs text-white/60">
                  Motion, button shape, and icon stroke weight.
                </p>

                <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
                  Motion
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {MOTION_PRESETS.map((preset) => {
                    const active = appearance.motion === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onChange({ motion: preset.id })}
                        className={`rounded-2xl border px-3 py-2.5 text-left transition ${
                          active
                            ? "border-emerald-400/50 bg-emerald-400/15"
                            : "border-white/10 bg-white/5 hover:bg-white/8"
                        }`}
                      >
                        <span className="block text-xs font-semibold">
                          {preset.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-white/55">
                          {preset.blurb}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
                    Hover motion
                  </p>
                  <p className="mt-1 text-[11px] text-white/50">
                    How far tiles and buttons pop up, scale, and wobble under
                    the pointer. Motion preset “Off” and reduced-motion still
                    disable all of it.
                  </p>
                  <label className="mt-3 block text-xs text-white/65">
                    Hover lift · {appearance.hoverLift}px
                    <input
                      type="range"
                      min={0}
                      max={12}
                      step={0.5}
                      value={appearance.hoverLift}
                      onChange={(event) =>
                        onChange({ hoverLift: Number(event.target.value) })
                      }
                      className="mt-2 w-full accent-emerald-400"
                    />
                  </label>
                  <label className="mt-3 block text-xs text-white/65">
                    Hover scale · {Math.round(appearance.hoverScale * 100)}%
                    <input
                      type="range"
                      min={100}
                      max={108}
                      step={0.5}
                      value={Math.round(appearance.hoverScale * 100)}
                      onChange={(event) =>
                        onChange({
                          hoverScale: Number(event.target.value) / 100,
                        })
                      }
                      className="mt-2 w-full accent-emerald-400"
                    />
                  </label>
                  <label className="mt-3 block text-xs text-white/65">
                    Press scale · {Math.round(appearance.pressScale * 100)}%
                    <input
                      type="range"
                      min={85}
                      max={100}
                      step={0.5}
                      value={Math.round(appearance.pressScale * 100)}
                      onChange={(event) =>
                        onChange({
                          pressScale: Number(event.target.value) / 100,
                        })
                      }
                      className="mt-2 w-full accent-emerald-400"
                    />
                  </label>
                  <label className="mt-3 block text-xs text-white/65">
                    Wobble ·{" "}
                    {appearance.hoverWobble === 0
                      ? "off"
                      : `${appearance.hoverWobble}°`}
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.5}
                      value={appearance.hoverWobble}
                      onChange={(event) =>
                        onChange({ hoverWobble: Number(event.target.value) })
                      }
                      className="mt-2 w-full accent-emerald-400"
                    />
                  </label>
                </div>

                <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
                  Button shape
                </p>
                <div className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-white/6 p-1 text-xs">
                  {BUTTON_SHAPES.map((shape) => {
                    const active = appearance.buttonShape === shape.id;
                    return (
                      <button
                        key={shape.id}
                        type="button"
                        title={shape.blurb}
                        onClick={() => onChange({ buttonShape: shape.id })}
                        className={`rounded-full py-1.5 font-medium capitalize transition ${
                          active
                            ? "bg-emerald-400 text-emerald-950"
                            : "text-white/60 hover:text-white"
                        }`}
                      >
                        {shape.label}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
                  Icon weight
                </p>
                <div className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-white/6 p-1 text-xs">
                  {ICON_WEIGHTS.map((weight) => {
                    const active = appearance.iconWeight === weight.id;
                    return (
                      <button
                        key={weight.id}
                        type="button"
                        title={weight.blurb}
                        onClick={() => onChange({ iconWeight: weight.id })}
                        className={`rounded-full py-1.5 font-medium transition ${
                          active
                            ? "bg-emerald-400 text-emerald-950"
                            : "text-white/60 hover:text-white"
                        }`}
                      >
                        {weight.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-sm font-semibold">Typography</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {FONTS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onChange({ fontFamily: f.id })}
                      style={{ fontFamily: f.stack }}
                      className={`liquid-btn rounded-full border px-3 py-1.5 text-xs transition ${
                        appearance.fontFamily === f.id
                          ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-100"
                          : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="mt-3">
                  <ColorField
                    label="Font color"
                    value={appearance.fontColor}
                    onChange={(hex) => onChange({ fontColor: hex })}
                  />
                </div>
                <label className="mt-3 block text-xs text-white/65">
                  Font size · {appearance.fontScale}px
                  <input
                    type="range"
                    min={13}
                    max={20}
                    value={appearance.fontScale}
                    onChange={(event) =>
                      onChange({ fontScale: Number(event.target.value) })
                    }
                    className="mt-2 w-full accent-emerald-400"
                  />
                </label>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-sm font-semibold">Backdrop</p>
                <p className="mt-1 text-xs text-white/60">
                  Room photo, a solid color, a gradient, or your own image.
                </p>

                <div className="mt-3 grid grid-cols-4 gap-1 rounded-full bg-white/6 p-1 text-xs">
                  {(["image", "color", "gradient", "custom"] as const).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChange({ backdrop: mode })}
                        className={`liquid-btn rounded-full py-1.5 font-medium transition ${
                          appearance.backdrop === mode
                            ? "bg-emerald-400 text-emerald-950"
                            : "text-white/60 hover:text-white"
                        }`}
                      >
                        {mode === "image"
                          ? "Photo"
                          : mode === "color"
                            ? "Color"
                            : mode === "custom"
                              ? "Image"
                              : "Gradient"}
                      </button>
                    )
                  )}
                </div>

                {isColor ? (
                  <div className="mt-4 space-y-3">
                    <div
                      className="h-12 w-full rounded-xl ring-1 ring-white/15"
                      style={{
                        background: `radial-gradient(circle at 50% 18%, rgba(255,255,255,0.075), transparent 62%), ${appearance.bgColor}`,
                      }}
                      aria-hidden
                    />
                    <div className="flex flex-wrap gap-2">
                      {SOLID_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.label}
                          onClick={() => onChange({ bgColor: preset.hex })}
                          className={`h-7 w-7 rounded-full ring-2 ${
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
                      onChange={(hex) => onChange({ bgColor: hex })}
                    />
                  </div>
                ) : null}

                {isCustom ? (
                  <div className="mt-4 space-y-2">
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
                      className="liquid-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/85 hover:bg-white/10 disabled:cursor-wait disabled:opacity-60"
                    >
                      {wallpaperReady ? (
                        <ImagePlus className="h-4 w-4" />
                      ) : (
                        <Upload className="h-4 w-4" />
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
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed px-3 py-3 text-center text-[11px] transition ${
                        dragOver
                          ? "border-emerald-400/70 bg-emerald-400/10 text-emerald-100"
                          : "border-white/15 text-white/45 hover:border-white/25 hover:text-white/65"
                      }`}
                    >
                      <Download className="h-4 w-4" />
                      Drop an image here or paste from the clipboard
                    </div>
                    {wallpaperReady ? (
                      <div className="grid grid-cols-3 gap-1 rounded-full bg-white/6 p-1 text-[11px]">
                        {WALLPAPER_POSITIONS.map((position) => (
                          <button
                            key={position.id}
                            type="button"
                            onClick={() =>
                              onChange({ wallpaperPosition: position.id })
                            }
                            className={`rounded-full py-1.5 font-medium transition ${
                              appearance.wallpaperPosition === position.id
                                ? "bg-emerald-400 text-emerald-950"
                                : "text-white/60 hover:text-white"
                            }`}
                          >
                            {position.label}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    {wallpaperError ? (
                      <p role="alert" className="text-[11px] text-rose-300">
                        {wallpaperError}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void onRemoveImage()}
                      disabled={!wallpaperReady || uploading}
                      className="liquid-btn w-full rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/60 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Remove image
                    </button>
                    <p className="text-[11px] text-white/45">
                      Stored on this device in IndexedDB · downscaled to 2048px
                      WebP.
                    </p>
                  </div>
                ) : null}

                {isGradient ? (
                  <div className="mt-4 space-y-3">
                    <div
                      className="h-12 w-full rounded-xl ring-1 ring-white/15"
                      style={{
                        backgroundImage: `linear-gradient(${appearance.gradientAngle}deg, ${appearance.gradientFrom}, ${appearance.gradientTo})`,
                      }}
                      aria-hidden
                    />
                    <div className="flex flex-wrap gap-2">
                      {GRADIENT_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.label}
                          onClick={() =>
                            onChange({
                              gradientFrom: preset.from,
                              gradientTo: preset.to,
                            })
                          }
                          className="h-7 w-7 rounded-full ring-2 ring-white/15"
                          style={{
                            backgroundImage: `linear-gradient(135deg, ${preset.from}, ${preset.to})`,
                          }}
                        />
                      ))}
                    </div>
                    <ColorField
                      label="From"
                      value={appearance.gradientFrom}
                      onChange={(hex) => onChange({ gradientFrom: hex })}
                    />
                    <ColorField
                      label="To"
                      value={appearance.gradientTo}
                      onChange={(hex) => onChange({ gradientTo: hex })}
                    />
                    <label className="block text-xs text-white/65">
                      Angle · {appearance.gradientAngle}°
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={appearance.gradientAngle}
                        onChange={(event) =>
                          onChange({ gradientAngle: Number(event.target.value) })
                        }
                        className="mt-2 w-full accent-emerald-400"
                      />
                    </label>
                  </div>
                ) : null}

                <label className="mt-3 block text-xs text-white/65">
                  Backdrop dim
                  <input
                    type="range"
                    min={0}
                    max={70}
                    value={Math.round(appearance.deskDim * 100)}
                    onChange={(event) =>
                      onChange({ deskDim: Number(event.target.value) / 100 })
                    }
                    className="mt-2 w-full accent-emerald-400"
                  />
                </label>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-sm font-semibold">Icons</p>
                <p className="mt-1 text-xs text-white/60">
                  Pick a glyph set for workspaces and apps.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {ICON_SETS.map((set) => {
                    const active = appearance.iconSet === set.id;
                    return (
                      <button
                        key={set.id}
                        type="button"
                        onClick={() => onChange({ iconSet: set.id })}
                        className={`rounded-2xl border px-3 py-2.5 text-left transition ${
                          active
                            ? "border-emerald-400/50 bg-emerald-400/15"
                            : "border-white/10 bg-white/5 hover:bg-white/8"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <DashIcon
                            name="app:home"
                            iconSet={set.id}
                            className="h-3.5 w-3.5"
                          />
                          <DashIcon
                            name="app:tasks"
                            iconSet={set.id}
                            className="h-3.5 w-3.5"
                          />
                          <DashIcon
                            name="panel:system"
                            iconSet={set.id}
                            className="h-3.5 w-3.5"
                          />
                        </span>
                        <span className="mt-1.5 block text-xs font-semibold">
                          {set.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-white/55">
                          {set.blurb}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-sm font-semibold">Layout</p>
                <p className="mt-1 text-xs text-white/60">
                  Detach the sidebar so it floats as a glass rail (desktop).
                </p>
                <div className="mt-3 space-y-3">
                  <ToggleRow
                    label="Floating sidebar"
                    hint="Detached glass rail (or drag it anywhere when on)"
                    checked={appearance.floatingSidebar}
                    onChange={(value) => onChange({ floatingSidebar: value })}
                  />
                  <ToggleRow
                    label="Pinned icon rail"
                    hint="Left menu shrinks to icons and peeks open on hover"
                    checked={appearance.pinnedRail}
                    onChange={(value) => onChange({ pinnedRail: value })}
                  />
                </div>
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
