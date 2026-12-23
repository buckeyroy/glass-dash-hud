"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal, Upload, X as XIcon } from "lucide-react";
import {
  BUTTON_SHAPES,
  FONTS,
  GRADIENT_PRESETS,
  ICON_SETS,
  ICON_WEIGHTS,
  MOTION_PRESETS,
  TINTS,
  clearBgImage,
  writeBgImage,
  type Appearance,
} from "@/lib/appearance";
import { DashIcon } from "@/components/dashboard/dash-icon";

async function fileToScaledDataUrl(file: File, maxDim = 1600): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("decode failed"));
    el.src = dataUrl;
  });
  const scale = Math.min(1, maxDim / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.82);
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
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const isGradient = appearance.backdrop === "gradient";

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (btnRef.current?.contains(target) || popRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function onPickImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const scaled = await fileToScaledDataUrl(file);
      if (writeBgImage(scaled)) {
        onChange({ backdrop: "custom" });
      } else {
        window.alert("That image is too large to store. Try a smaller one.");
      }
    } catch {
      window.alert("Could not load that image.");
    }
  }

  function onRemoveImage() {
    clearBgImage();
    onChange({ backdrop: "image" });
  }

  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-label="Glass, style, typography, backdrop, icons, and layout"
        onClick={() => setOpen((value) => !value)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
      >
        <SlidersHorizontal className="h-4 w-4" />
      </button>
      {open
        ? createPortal(
            <div
              ref={popRef}
              role="dialog"
              aria-label="Appearance settings"
              className="glass-panel appearance-drawer fixed inset-y-4 right-4 z-50 w-[min(320px,calc(100vw-2rem))] overflow-y-auto rounded-3xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
            >
              <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-white/8 text-white/75">
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Appearance</p>
                    <p className="mt-0.5 text-xs text-white/55">
                      Floating style drawer
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close appearance settings"
                  onClick={() => setOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white/55 hover:bg-white/10 hover:text-white"
                >
                  <XIcon />
                </button>
              </div>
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
                  Room photo, a color gradient, or your own image.
                </p>

                <div className="mt-3 grid grid-cols-3 gap-1 rounded-full bg-white/6 p-1 text-xs">
                  {(["image", "gradient", "custom"] as const).map((mode) => (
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
                      {mode === "image" ? "Photo" : mode === "custom" ? "Image" : "Gradient"}
                    </button>
                  ))}
                </div>

                {appearance.backdrop === "custom" ? (
                  <div className="mt-4 space-y-2">
                    <label className="liquid-btn flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/85 hover:bg-white/10">
                      <Upload className="h-4 w-4" />
                      Choose image
                      <input
                        type="file"
                        accept="image/*"
                        onChange={onPickImage}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={onRemoveImage}
                      className="liquid-btn w-full rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/60 transition hover:bg-white/10 hover:text-white"
                    >
                      Remove image
                    </button>
                    <p className="text-[11px] text-white/45">
                      Stored in your browser · large images are downscaled.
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
                    hint="Detached glass rail"
                    checked={appearance.floatingSidebar}
                    onChange={(value) => onChange({ floatingSidebar: value })}
                  />
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
