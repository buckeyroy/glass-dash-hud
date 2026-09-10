"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { TINTS, type Appearance } from "@/lib/appearance";

export function AppearanceControls({
  appearance,
  onChange,
}: {
  appearance: Appearance;
  onChange: (partial: Partial<Appearance>) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label="Panel color and transparency"
        onClick={() => setOpen((value) => !value)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
      >
        <SlidersHorizontal className="h-4 w-4" />
      </button>
      {open ? (
        <div className="glass-panel absolute right-0 top-11 z-30 w-[280px] rounded-3xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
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
              min={8}
              max={82}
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
              min={4}
              max={48}
              value={appearance.blur}
              onChange={(event) => onChange({ blur: Number(event.target.value) })}
              className="mt-2 w-full accent-emerald-400"
            />
          </label>
          <label className="mt-3 block text-xs text-white/65">
            Desktop dim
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
      ) : null}
    </div>
  );
}
