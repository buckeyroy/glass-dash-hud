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
  Globe,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { APPS, type AppId } from "@/lib/apps";
import { AI_TOOLS, type AiToolId, type PanelId } from "@/lib/ai-tools";
import { AppStage } from "@/components/apps/app-stage";
import { AiHome, AppsHome } from "@/components/apps/home-lists";
import { AiStage } from "@/components/ai/ai-stage";
import { AddressBar } from "@/components/browser/address-bar";
import { BrowserPanel } from "@/components/browser/browser-panel";
import {
  BROWSER_BOOKMARKS,
  panelLabel,
  resolveAddress,
  type BrowserTarget,
  type QuickSearchId,
} from "@/lib/browser";
import { assertNever } from "@/lib/types";

const APP_ICONS: Record<AppId, ComponentType<{ className?: string }>> = {
  home: LayoutDashboard,
  email: Mail,
  gcloud: Cloud,
  dropbox: Box,
  whatsapp: MessageCircle,
  rss: Rss,
  hackernews: Newspaper,
};

const AI_ICONS: Record<AiToolId, ComponentType<{ className?: string }>> = {
  home: LayoutDashboard,
  huggingface: Sparkles,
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
    case "huggingface":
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

function nextPanel(panel: PanelId): PanelId {
  switch (panel) {
    case "apps":
      return "ai";
    case "ai":
      return "browser";
    case "browser":
      return "apps";
    default:
      return assertNever(panel);
  }
}

function panelMark(panel: PanelId) {
  switch (panel) {
    case "apps":
      return "A";
    case "ai":
      return <Cpu className="h-4 w-4" />;
    case "browser":
      return <Globe className="h-4 w-4" />;
    default:
      return assertNever(panel);
  }
}

export function ControlPanel() {
  const [panel, setPanel] = useState<PanelId>("apps");
  const [appView, setAppView] = useState<AppId>("home");
  const [aiView, setAiView] = useState<AiToolId>("home");
  const [query, setQuery] = useState("");
  const [address, setAddress] = useState("");
  const [quick, setQuick] = useState<QuickSearchId>("web");
  const [browserTarget, setBrowserTarget] = useState<BrowserTarget | null>(null);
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
    switch (next) {
      case "apps":
        setAppView("home");
        return;
      case "ai":
        setAiView("home");
        return;
      case "browser":
        return;
      default:
        return assertNever(next);
    }
  }

  function runAddress(nextQuick: QuickSearchId = quick) {
    const target = resolveAddress(address, nextQuick);
    if (!target) return;
    setBrowserTarget(target);
    setPanel("browser");
  }

  function visitUrl(href: string) {
    const target = resolveAddress(href, "web");
    if (!target) return;
    setAddress(href);
    setQuick("web");
    setBrowserTarget(target);
    setPanel("browser");
  }

  const sidebar =
    panel === "apps"
      ? [{ id: "home" as const, label: "Home" }, ...APPS]
      : panel === "ai"
        ? [{ id: "home" as const, label: "Home" }, ...AI_TOOLS]
        : [{ id: "home" as const, label: "Start" }, ...BROWSER_BOOKMARKS];

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-3 py-6 sm:px-8">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,#3b1d6e_0%,transparent_42%),radial-gradient(circle_at_82%_12%,#0e7490_0%,transparent_38%),linear-gradient(165deg,#0a0714_0%,#0b1224_50%,#071820_100%)]" />
        <div className="absolute left-24 top-28 h-96 w-96 rounded-full bg-fuchsia-500/20 blur-[110px]" />
        <div className="absolute bottom-16 right-16 h-80 w-80 rounded-full bg-cyan-400/18 blur-[110px]" />
      </div>

      <div className="flex w-full max-w-[1360px] items-stretch gap-4">
        <aside className="glass hidden w-[72px] shrink-0 flex-col items-center justify-between rounded-[28px] py-5 lg:flex">
          <div className="flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={() => openPanel(nextPanel(panel))}
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-400 text-sm font-bold text-slate-950"
              aria-label="Switch panel"
            >
              {panelMark(panel)}
            </button>
            <nav className="flex flex-col gap-2">
              {sidebar.map((item) => {
                const Icon = sidebarIcon(panel, item.id);
                const active = isSidebarActive(
                  panel,
                  item.id,
                  appView,
                  aiView,
                  browserTarget
                );
                return (
                  <button
                    key={`${panel}-${item.id}`}
                    type="button"
                    onClick={() =>
                      onSidebarClick(panel, item, setAppView, setAiView, visitUrl, () =>
                        setBrowserTarget(null)
                      )
                    }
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

        <main className="flex min-h-[min(820px,calc(100vh-48px))] min-w-0 flex-1 flex-col rounded-[32px] bg-[#14131c]/88 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35)] ring-1 ring-white/8 sm:p-8">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {greeting()}, Alex
              </h1>
              <p className="mt-1 text-sm text-white/70">
                {today} · {panelLabel(panel)}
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
                <button
                  type="button"
                  onClick={() => openPanel("browser")}
                  className={`rounded-full px-3 py-1.5 text-sm ${
                    panel === "browser"
                      ? "bg-orange-400 text-slate-950"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  Browser
                </button>
              </div>
              {panel === "browser" ? null : (
                <div className="glass-subtle flex h-10 w-[160px] items-center gap-2 rounded-full px-3">
                  <Search className="h-4 w-4 text-white/70" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={panel === "apps" ? "Filter apps" : "Filter tools"}
                    className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
                  />
                </div>
              )}
              <button
                type="button"
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
              >
                <Bell className="h-4 w-4" />
              </button>
            </div>
          </header>

          <AddressBar
            value={address}
            quick={quick}
            onValue={setAddress}
            onQuick={(id) => {
              setQuick(id);
              if (address.trim()) runAddress(id);
            }}
            onSubmit={() => runAddress()}
          />

          <nav className="mt-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {sidebar.map((item) => {
              const Icon = sidebarIcon(panel, item.id);
              const active = isSidebarActive(
                panel,
                item.id,
                appView,
                aiView,
                browserTarget
              );
              return (
                <button
                  key={`m-${panel}-${item.id}`}
                  type="button"
                  onClick={() =>
                    onSidebarClick(
                      panel,
                      item,
                      setAppView,
                      setAiView,
                      visitUrl,
                      () => setBrowserTarget(null)
                    )
                  }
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

          <div key={panel} className="board-slide mt-5 flex min-h-0 flex-1 flex-col">
            {renderPanelBody({
              panel,
              appView,
              aiView,
              appTiles,
              aiTiles,
              query,
              browserTarget,
              onVisit: visitUrl,
            })}
          </div>
        </main>
      </div>
    </div>
  );
}

function browserIcon(id: string) {
  switch (id) {
    case "home":
      return LayoutDashboard;
    case "ddg":
      return Search;
    case "hn":
      return Newspaper;
    case "wiki":
      return Globe;
    case "hf":
      return Sparkles;
    default:
      return Globe;
  }
}

function sidebarIcon(panel: PanelId, id: string) {
  switch (panel) {
    case "apps":
      return appIcon(id as AppId);
    case "ai":
      return aiIcon(id as AiToolId);
    case "browser":
      return browserIcon(id);
    default:
      return assertNever(panel);
  }
}

function isSidebarActive(
  panel: PanelId,
  id: string,
  appView: AppId,
  aiView: AiToolId,
  browserTarget: BrowserTarget | null
) {
  switch (panel) {
    case "apps":
      return appView === id;
    case "ai":
      return aiView === id;
    case "browser": {
      if (id === "home") return browserTarget === null;
      const mark = BROWSER_BOOKMARKS.find((item) => item.id === id);
      return Boolean(mark && browserTarget?.href === mark.href);
    }
    default:
      return assertNever(panel);
  }
}

function onSidebarClick(
  panel: PanelId,
  item: { id: string; href?: string },
  setAppView: (id: AppId) => void,
  setAiView: (id: AiToolId) => void,
  visitUrl: (href: string) => void,
  clearBrowser: () => void
) {
  switch (panel) {
    case "apps":
      setAppView(item.id as AppId);
      return;
    case "ai":
      setAiView(item.id as AiToolId);
      return;
    case "browser":
      if (item.id === "home" || !item.href) {
        clearBrowser();
        return;
      }
      visitUrl(item.href);
      return;
    default:
      return assertNever(panel);
  }
}

function renderPanelBody({
  panel,
  appView,
  aiView,
  appTiles,
  aiTiles,
  query,
  browserTarget,
  onVisit,
}: {
  panel: PanelId;
  appView: AppId;
  aiView: AiToolId;
  appTiles: typeof APPS;
  aiTiles: typeof AI_TOOLS;
  query: string;
  browserTarget: BrowserTarget | null;
  onVisit: (href: string) => void;
}) {
  switch (panel) {
    case "apps":
      return appView === "home" ? (
        <AppsHome tiles={appTiles} query={query} />
      ) : (
        <div className="glass flex min-h-0 flex-1 flex-col rounded-[28px] p-6 sm:p-8">
          <AppStage id={appView} />
        </div>
      );
    case "ai":
      return aiView === "home" ? (
        <AiHome
          items={aiTiles.map((tool) => ({
            id: tool.id,
            label: tool.label,
            blurb: tool.blurb,
          }))}
          empty="No tools match that search."
        />
      ) : (
        <div className="glass flex min-h-0 flex-1 flex-col rounded-[28px] p-6 sm:p-8">
          <AiStage id={aiView} />
        </div>
      );
    case "browser":
      return <BrowserPanel target={browserTarget} onVisit={onVisit} />;
    default:
      return assertNever(panel);
  }
}

