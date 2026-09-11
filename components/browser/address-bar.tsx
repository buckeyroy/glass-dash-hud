"use client";

import { Globe, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppearanceControls } from "@/components/dashboard/appearance-controls";
import type { Appearance } from "@/lib/appearance";
import { QUICK_SEARCHES_LIST, type QuickSearchId } from "@/lib/browser";

export function AddressBar({
  value,
  quick,
  onValue,
  onQuick,
  onSubmit,
  appearance,
  onAppearance,
}: {
  value: string;
  quick: QuickSearchId;
  onValue: (value: string) => void;
  onQuick: (id: QuickSearchId) => void;
  onSubmit: () => void;
  appearance: Appearance;
  onAppearance: (partial: Partial<Appearance>) => void;
}) {
  return (
    <form
      className="w-full"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="liquid-bar flex h-12 items-center gap-2 rounded-2xl border border-white/8 bg-black/15 px-3 sm:gap-3 sm:px-4">
        <div className="hidden items-center gap-1.5 pl-1 sm:flex" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        </div>
        <Globe className="h-4 w-4 shrink-0 text-white/50" />
        <select
          value={quick}
          onChange={(event) => onQuick(event.target.value as QuickSearchId)}
          aria-label="Search scope"
          className="hidden max-w-[130px] cursor-pointer appearance-none rounded-full border border-white/8 bg-white/6 px-3 py-1.5 text-xs text-white/70 outline-none sm:block"
        >
          {QUICK_SEARCHES_LIST.map((item) => (
            <option key={item.id} value={item.id} className="bg-[#19171d]">
              {item.label}
            </option>
          ))}
        </select>
        <Input
          value={value}
          onChange={(event) => onValue(event.target.value)}
          placeholder="Search the web or type a URL"
          className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/45 focus-visible:ring-0"
          aria-label="Address bar"
        />
        <button
          type="submit"
          className="liquid-btn inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-400 px-3 py-1.5 text-sm font-medium text-emerald-950 shadow-[0_6px_18px_rgba(52,211,153,0.2)]"
        >
          <Search className="h-3.5 w-3.5" />
          Go
        </button>
        <AppearanceControls appearance={appearance} onChange={onAppearance} />
      </div>
    </form>
  );
}
