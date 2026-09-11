"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import {
  GRADIENT_PRESETS,
  ICON_SETS,
  MOTION_PRESETS,
  TINTS,
  type Appearance,
} from "@/lib/appearance";
import { DashIcon } from "@/components/dashboard/dash-icon";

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
  const isGradient = appearance.backdrop === "gradient";

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label="Glass, backdrop, motion, and icons"
        onClick={() => setOpen((value) => !value)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
      >
        <SlidersHorizontal className="h-4 w-4" />
      </button>
      {open ? (
        <div className="glass-panel absolute right-0 top-11 z-30 max-h-[min(72vh,640px)] w-[min(340px,calc(100vw-2rem))] overflow-y-auto rounded-3xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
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
            <p className="text-sm font-semibold">Backdrop</p>
            <p className="mt-1 text-xs text-white/60">
              Use the room photo or a custom color gradient.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-white/6 p-1 text-xs">
              <button
                type="button"
                onClick={() => onChange({ backdrop: "image" })}
                className={`rounded-full py-1.5 font-medium transition ${
                  isGradient
                    ? "text-white/60 hover:text-white"
                    : "bg-emerald-400 text-emerald-950"
                }`}
              >
                Photo
              </button>
              <button
                type="button"
                onClick={() => onChange({ backdrop: "gradient" })}
                className={`rounded-full py-1.5 font-medium transition ${
                  isGradient
                    ? "bg-emerald-400 text-emerald-950"
                    : "text-white/60 hover:text-white"
                }`}
              >
                Gradient
              </button>
            </div>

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
            <p className="text-sm font-semibold">Motion</p>
            <p className="mt-1 text-xs text-white/60">
              How panels, widgets, and the sidebar move.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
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
                        name="panel:browser"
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
        </div>
      ) : null}
    </div>
  );
}
