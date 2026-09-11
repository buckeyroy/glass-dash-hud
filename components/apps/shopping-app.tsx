"use client";

import { useState } from "react";
import { ExternalLink, Search, ShoppingCart } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppShell } from "@/components/apps/shared";
import {
  SHOP_DEPARTMENTS,
  SHOP_QUICK_ACTIONS,
  amazonSearchUrl,
} from "@/lib/shopping";

export function PrimeShoppingList({ compact = false }: { compact?: boolean }) {
  const actions = compact ? SHOP_QUICK_ACTIONS.slice(0, 4) : SHOP_QUICK_ACTIONS;

  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-2 gap-2.5">
        {actions.map((action) => (
          <li key={action.href}>
            <a
              href={action.href}
              target="_blank"
              rel="noreferrer"
              className="liquid-btn glass-subtle flex h-full flex-col gap-0.5 rounded-xl px-3 py-2.5 transition hover:bg-white/10"
            >
              <span className="flex items-center justify-between gap-2 text-sm font-medium">
                <span className="truncate">{action.label}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-white/40" />
              </span>
              {action.hint ? (
                <span className="truncate text-xs text-white/55">
                  {action.hint}
                </span>
              ) : null}
            </a>
          </li>
        ))}
      </ul>

      {compact ? null : (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-white/45">
            Departments
          </p>
          <div className="flex flex-wrap gap-2">
            {SHOP_DEPARTMENTS.map((dept) => (
              <a
                key={dept.href}
                href={dept.href}
                target="_blank"
                rel="noreferrer"
                className="liquid-btn rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                {dept.label}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ShopSearch() {
  const [query, setQuery] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    window.open(amazonSearchUrl(query), "_blank", "noopener,noreferrer");
  }

  return (
    <form className="mb-5 flex gap-2" onSubmit={submit}>
      <div className="glass-subtle flex h-11 flex-1 items-center rounded-full px-4">
        <ShoppingCart className="mr-2 h-4 w-4 text-white/50" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search Amazon products"
          className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
        />
      </div>
      <button
        type="submit"
        className="liquid-btn inline-flex items-center gap-1.5 rounded-full bg-[#ff9900] px-4 text-sm font-semibold text-black"
      >
        <Search className="h-3.5 w-3.5" />
        Shop
      </button>
    </form>
  );
}

export function PrimeShoppingApp() {
  return (
    <AppShell title="Prime Shopping" meta="Amazon deals & quick shop">
      <ShopSearch />
      <PrimeShoppingList />
    </AppShell>
  );
}
