"use client";

import { Globe, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { QUICK_SEARCHES_LIST, type QuickSearchId } from "@/lib/browser";

export function AddressBar({
  value,
  quick,
  onValue,
  onQuick,
  onSubmit,
}: {
  value: string;
  quick: QuickSearchId;
  onValue: (value: string) => void;
  onQuick: (id: QuickSearchId) => void;
  onSubmit: () => void;
}) {
  return (
    <form
      className="mt-4 flex w-full flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex h-12 items-center gap-3 rounded-full bg-white/8 px-4 ring-1 ring-white/10">
        <Globe className="h-4 w-4 shrink-0 text-white/55" />
        <Input
          value={value}
          onChange={(event) => onValue(event.target.value)}
          placeholder="Search the web or type a URL"
          className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/50 focus-visible:ring-0"
          aria-label="Address bar"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-orange-400 px-3 py-1.5 text-sm font-medium text-slate-950"
        >
          <Search className="h-3.5 w-3.5" />
          Go
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {QUICK_SEARCHES_LIST.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onQuick(item.id)}
            className={`rounded-full px-3 py-1 text-xs ${
              quick === item.id
                ? "bg-orange-400 text-slate-950"
                : "bg-white/8 text-white/70 hover:bg-white/12 hover:text-white"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </form>
  );
}
