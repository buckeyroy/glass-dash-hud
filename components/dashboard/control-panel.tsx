"use client";

import { useMemo, useState } from "react";
import {
  Bell,
  Box,
  Cloud,
  LayoutDashboard,
  Mail,
  MessageCircle,
  Newspaper,
  Rss,
  Search,
  Sparkles,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { APPS, type AppId } from "@/lib/apps";
import { AppStage } from "@/components/apps/app-stage";
import { assertNever } from "@/lib/types";

const ICONS = {
  home: LayoutDashboard,
  email: Mail,
  gcloud: Cloud,
  dropbox: Box,
  whatsapp: MessageCircle,
  huggingface: Sparkles,
  rss: Rss,
  hackernews: Newspaper,
} as const;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function appIcon(id: AppId) {
  switch (id) {
    case "home":
    case "email":
    case "gcloud":
    case "dropbox":
    case "whatsapp":
    case "huggingface":
    case "rss":
    case "hackernews":
      return ICONS[id];
    default:
      return assertNever(id);
  }
}

export function ControlPanel() {
  const [view, setView] = useState<AppId>("home");
  const [query, setQuery] = useState("");
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());

  const tiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return APPS;
    return APPS.filter(
      (app) =>
        app.label.toLowerCase().includes(q) ||
        app.blurb.toLowerCase().includes(q)
    );
  }, [query]);

  const nav = [{ id: "home" as const, label: "Home" }, ...APPS];

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-3 py-6 sm:px-8">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,#3b1d6e_0%,transparent_42%),radial-gradient(circle_at_82%_12%,#0e7490_0%,transparent_38%),linear-gradient(165deg,#0a0714_0%,#0b1224_50%,#071820_100%)]" />
        <div className="absolute left-24 top-28 h-96 w-96 rounded-full bg-fuchsia-500/20 blur-[110px]" />
        <div className="absolute bottom-16 right-16 h-80 w-80 rounded-full bg-cyan-400/18 blur-[110px]" />
      </div>

      <div className="flex w-full max-w-[1180px] items-stretch gap-4">
        <aside className="glass hidden w-[72px] shrink-0 flex-col items-center justify-between rounded-[28px] py-5 lg:flex">
          <div className="flex flex-col items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-400 text-sm font-bold text-slate-950">
              A
            </div>
            <nav className="flex flex-col gap-2">
              {nav.map((item) => {
                const Icon = appIcon(item.id);
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-10 w-10 items-center justify-center rounded-2xl transition ${
                      active
                        ? "bg-orange-400 text-slate-950 shadow-[0_0_22px_rgba(251,146,60,0.35)]"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                );
              })}
            </nav>
          </div>
          <Avatar className="h-9 w-9 border border-white/20">
            <AvatarFallback className="bg-sky-200 text-xs font-semibold text-slate-900">
              AM
            </AvatarFallback>
          </Avatar>
        </aside>

        <main className="glass-strong flex min-h-[min(760px,calc(100vh-48px))] min-w-0 flex-1 flex-col rounded-[32px] p-5 sm:p-8">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {greeting()}, Alex
              </h1>
              <p className="mt-1 text-sm text-white/70">{today}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="glass-subtle flex h-10 w-[200px] items-center gap-2 rounded-full px-3">
                <Search className="h-4 w-4 text-white/70" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search apps"
                  className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
                />
              </div>
              <button
                type="button"
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-orange-400" />
              </button>
            </div>
          </header>

          <nav className="mt-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {nav.map((item) => {
              const Icon = appIcon(item.id);
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-2xl px-3 py-2 text-sm ${
                    active
                      ? "bg-orange-400 text-slate-950"
                      : "glass-subtle text-white/80"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {view === "home" ? (
            <section className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {tiles.length === 0 ? (
                <p className="text-sm text-white/70">No apps match that search.</p>
              ) : (
                tiles.map((app) => {
                  const Icon = appIcon(app.id);
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setView(app.id)}
                      className="glass flex items-start gap-3 rounded-3xl p-4 text-left transition hover:bg-white/10"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/8">
                        <Icon className="h-4 w-4 text-orange-300" />
                      </span>
                      <span>
                        <span className="block font-semibold">{app.label}</span>
                        <span className="mt-1 block text-sm text-white/70">
                          {app.blurb}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </section>
          ) : (
            <section className="mt-8 flex min-h-0 flex-1">
              <AppStage id={view} />
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
