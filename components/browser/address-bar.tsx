"use client";

import { Globe, Plus, Search } from "lucide-react";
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
      <div className="glass-panel flex h-12 items-center gap-3 rounded-full px-3 shadow-[0_18px_50px_rgba(0,0,0,0.35)] sm:px-4">
        <div className="hidden items-center gap-1.5 pl-1 sm:flex" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        </div>
        <Globe className="h-4 w-4 shrink-0 text-white/50" />
        <Input
          value={value}
          onChange={(event) => onValue(event.target.value)}
          placeholder="Search the web or type a URL"
          className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/45 focus-visible:ring-0"
          aria-label="Address bar"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-orange-400 px-3 py-1.5 text-sm font-medium text-slate-950"
        >
          <Search className="h-3.5 w-3.5" />
          Go
        </button>
        <AppearanceControls appearance={appearance} onChange={onAppearance} />
        <span className="hidden text-white/35 sm:inline" aria-hidden>
          <Plus className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {QUICK_SEARCHES_LIST.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onQuick(item.id)}
            className={`rounded-full px-3 py-1 text-xs ${
              quick === item.id
                ? "bg-orange-400 text-slate-950"
                : "glass-panel text-white/75 hover:text-white"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </form>
  );
}
