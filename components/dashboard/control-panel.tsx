"use client";

import { useMemo, useState, type ComponentType } from "react";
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
  Cpu,
  AudioLines,
  AppWindow,
  Wrench,
  Bot,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { APPS, type AppId } from "@/lib/apps";
import { AI_TOOLS, type AiToolId, type PanelId } from "@/lib/ai-tools";
import { AppStage } from "@/components/apps/app-stage";
import { AiStage } from "@/components/ai/ai-stage";
import { assertNever } from "@/lib/types";

const APP_ICONS: Record<AppId, ComponentType<{ className?: string }>> = {
  home: LayoutDashboard,
  email: Mail,
  gcloud: Cloud,
  dropbox: Box,
  whatsapp: MessageCircle,
  huggingface: Sparkles,
  rss: Rss,
  hackernews: Newspaper,
};

const AI_ICONS: Record<AiToolId, ComponentType<{ className?: string }>> = {
  home: LayoutDashboard,
  webllm: Bot,
  hfnews: Newspaper,
  spaces: AppWindow,
  tools: Wrench,
  tts: AudioLines,
};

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
      return APP_ICONS[id];
    default:
      return assertNever(id);
  }
}

function aiIcon(id: AiToolId) {
  switch (id) {
    case "home":
    case "webllm":
    case "hfnews":
    case "spaces":
    case "tools":
    case "tts":
      return AI_ICONS[id];
    default:
      return assertNever(id);
  }
}

export function ControlPanel() {
  const [panel, setPanel] = useState<PanelId>("apps");
  const [appView, setAppView] = useState<AppId>("home");
  const [aiView, setAiView] = useState<AiToolId>("home");
  const [query, setQuery] = useState("");
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());

  const appTiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return APPS;
    return APPS.filter(
      (app) =>
        app.label.toLowerCase().includes(q) ||
        app.blurb.toLowerCase().includes(q)
    );
  }, [query]);

  const aiTiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return AI_TOOLS;
    return AI_TOOLS.filter(
      (tool) =>
        tool.label.toLowerCase().includes(q) ||
        tool.blurb.toLowerCase().includes(q)
    );
  }, [query]);

  function openPanel(next: PanelId) {
    setPanel(next);
    setQuery("");
    if (next === "apps") setAppView("home");
    if (next === "ai") setAiView("home");
  }

  const sidebar =
    panel === "apps"
      ? [{ id: "home" as const, label: "Home" }, ...APPS]
      : [{ id: "home" as const, label: "Home" }, ...AI_TOOLS];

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
            <button
              type="button"
              onClick={() => openPanel(panel === "apps" ? "ai" : "apps")}
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-400 text-sm font-bold text-slate-950"
              aria-label="Switch panel"
            >
              {panel === "apps" ? "A" : <Cpu className="h-4 w-4" />}
            </button>
            <nav className="flex flex-col gap-2">
              {sidebar.map((item) => {
                const Icon =
                  panel === "apps"
                    ? appIcon(item.id as AppId)
                    : aiIcon(item.id as AiToolId);
                const active =
                  panel === "apps"
                    ? appView === item.id
                    : aiView === item.id;
                return (
                  <button
                    key={`${panel}-${item.id}`}
                    type="button"
                    onClick={() => {
                      if (panel === "apps") setAppView(item.id as AppId);
                      else setAiView(item.id as AiToolId);
                    }}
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
              <p className="mt-1 text-sm text-white/70">
                {today} · {panel === "apps" ? "Apps panel" : "AI tools panel"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full bg-white/8 p-1">
                <button
                  type="button"
                  onClick={() => openPanel("apps")}
                  className={`rounded-full px-3 py-1.5 text-sm ${
                    panel === "apps"
                      ? "bg-orange-400 text-slate-950"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  Apps
                </button>
                <button
                  type="button"
                  onClick={() => openPanel("ai")}
                  className={`rounded-full px-3 py-1.5 text-sm ${
                    panel === "ai"
                      ? "bg-orange-400 text-slate-950"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  AI
                </button>
              </div>
              <div className="glass-subtle flex h-10 w-[180px] items-center gap-2 rounded-full px-3">
                <Search className="h-4 w-4 text-white/70" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={panel === "apps" ? "Search apps" : "Search tools"}
                  className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
                />
              </div>
              <button
                type="button"
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
              >
                <Bell className="h-4 w-4" />
              </button>
            </div>
          </header>

          <nav className="mt-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {sidebar.map((item) => {
              const Icon =
                panel === "apps"
                  ? appIcon(item.id as AppId)
                  : aiIcon(item.id as AiToolId);
              const active =
                panel === "apps" ? appView === item.id : aiView === item.id;
              return (
                <button
                  key={`m-${panel}-${item.id}`}
                  type="button"
                  onClick={() => {
                    if (panel === "apps") setAppView(item.id as AppId);
                    else setAiView(item.id as AiToolId);
                  }}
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

          <div key={panel} className="board-slide mt-8 flex min-h-0 flex-1 flex-col">
            {panel === "apps" ? (
              appView === "home" ? (
                <TileGrid
                  items={appTiles.map((app) => ({
                    id: app.id,
                    label: app.label,
                    blurb: app.blurb,
                    icon: appIcon(app.id),
                    onOpen: () => setAppView(app.id),
                  }))}
                  empty="No apps match that search."
                />
              ) : (
                <AppStage id={appView} />
              )
            ) : aiView === "home" ? (
              <TileGrid
                items={aiTiles.map((tool) => ({
                  id: tool.id,
                  label: tool.label,
                  blurb: tool.blurb,
                  icon: aiIcon(tool.id),
                  onOpen: () => setAiView(tool.id),
                }))}
                empty="No tools match that search."
              />
            ) : (
              <AiStage id={aiView} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function TileGrid({
  items,
  empty,
}: {
  items: {
    id: string;
    label: string;
    blurb: string;
    icon: ComponentType<{ className?: string }>;
    onOpen: () => void;
  }[];
  empty: string;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-white/70">{empty}</p>;
  }
  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={item.onOpen}
          className="glass flex items-start gap-3 rounded-3xl p-4 text-left transition hover:bg-white/10"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/8">
            <item.icon className="h-4 w-4 text-orange-300" />
          </span>
          <span>
            <span className="block font-semibold">{item.label}</span>
            <span className="mt-1 block text-sm text-white/70">{item.blurb}</span>
          </span>
        </button>
      ))}
    </section>
  );
}
