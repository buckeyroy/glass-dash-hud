"use client";

import { AppearanceControls } from "@/components/dashboard/appearance-controls";
import type { Appearance } from "@/lib/appearance";

export function AddressBar({
  appearance,
  onAppearance,
}: {
  appearance: Appearance;
  onAppearance: (partial: Partial<Appearance>) => void;
}) {
  return (
    <div className="flex h-12 items-center justify-between gap-3 rounded-2xl border border-white/8 bg-black/15 px-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="hidden items-center gap-1.5 sm:flex" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        </div>
        <p className="truncate text-sm text-white/70">
          At a glance — drag tiles to reorder, open the side rail to bring tiles
          back.
        </p>
      </div>
      <AppearanceControls appearance={appearance} onChange={onAppearance} />
    </div>
  );
}
