"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  Activity,
  Box,
  Cloud,
  Command,
  Cpu,
  Globe,
  HardDrive,
  LayoutDashboard,
  ListTodo,
  ListTree,
  Mail,
  MemoryStick,
  MessageCircle,
  Newspaper,
  Rss,
  Search,
  Sparkles,
  AudioLines,
  AppWindow,
  Timer,
  Wifi,
  Wrench,
  Bot,
  Clapperboard,
  PlayCircle,
  ShoppingCart,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import type { AiToolId, PanelId } from "@/lib/ai-tools";
import { AI_TOOLS } from "@/lib/ai-tools";
import { APPS, type AppId } from "@/lib/apps";
import { BROWSER_BOOKMARKS } from "@/lib/browser";
import { SYSTEM_MONITORS, type SystemView } from "@/lib/system-monitors";

export type CommandAction =
  | { type: "panel"; panel: PanelId }
  | { type: "app"; id: AppId }
  | { type: "ai"; id: AiToolId }
  | { type: "system"; id: SystemView }
  | { type: "visit"; href: string; display: string }
  | { type: "search"; query: string };

type CommandItem = {
  id: string;
  title: string;
  subtitle: string;
  icon: ComponentType<{ className?: string }>;
  action: CommandAction;
  keywords: string;
};

const APP_ICONS: Record<AppId, ComponentType<{ className?: string }>> = {
  home: LayoutDashboard,
  streaming: Clapperboard,
  youtube: PlayCircle,
  primeshopping: ShoppingCart,
  email: Mail,
  gcloud: Cloud,
  dropbox: Box,
  whatsapp: MessageCircle,
  rss: Rss,
  hackernews: Newspaper,
  tasks: ListTodo,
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

const PANEL_ICONS: Record<PanelId, ComponentType<{ className?: string }>> = {
  apps: LayoutDashboard,
  ai: Sparkles,
  browser: Globe,
  system: Activity,
};

const SYSTEM_ICONS: Record<Exclude<SystemView, "home">, ComponentType<{ className?: string }>> = {
  cpu: Cpu,
  ram: MemoryStick,
  disk: HardDrive,
  network: Wifi,
  processes: ListTree,
  uptime: Timer,
};

const BROWSER_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  ddg: Search,
  hn: Newspaper,
  wiki: Globe,
  hf: Sparkles,
};

export function useCommandPaletteItems(): CommandItem[] {
  return useMemo(() => {
    const items: CommandItem[] = [
      {
        id: "panel-apps",
        title: "Apps workspace",
        subtitle: "Switch to the Apps panel",
        icon: PANEL_ICONS.apps,
        action: { type: "panel", panel: "apps" },
        keywords: "apps home dashboard",
      },
      {
        id: "panel-ai",
        title: "AI tools workspace",
        subtitle: "Switch to the AI tools panel",
        icon: PANEL_ICONS.ai,
        action: { type: "panel", panel: "ai" },
        keywords: "ai tools llm models",
      },
      {
        id: "panel-browser",
        title: "Browser workspace",
        subtitle: "Switch to the Browser panel",
        icon: PANEL_ICONS.browser,
        action: { type: "panel", panel: "browser" },
        keywords: "browser web internet",
      },
      {
        id: "panel-system",
        title: "System workspace",
        subtitle: "CPU, memory, disk, and network monitors",
        icon: PANEL_ICONS.system,
        action: { type: "panel", panel: "system" },
        keywords: "system monitor cpu ram disk network uptime",
      },
      {
        id: "system-home",
        title: "System home",
        subtitle: "All host monitors on one board",
        icon: PANEL_ICONS.system,
        action: { type: "system", id: "home" },
        keywords: "system home monitors overview",
      },
    ];

    APPS.forEach((app) => {
      items.push({
        id: `app-${app.id}`,
        title: app.label,
        subtitle: app.blurb,
        icon: APP_ICONS[app.id],
        action: { type: "app", id: app.id },
        keywords: `app ${app.label.toLowerCase()} ${app.blurb.toLowerCase()}`,
      });
    });

    SYSTEM_MONITORS.forEach((monitor) => {
      items.push({
        id: `system-${monitor.id}`,
        title: monitor.label,
        subtitle: monitor.blurb,
        icon: SYSTEM_ICONS[monitor.id],
        action: { type: "system", id: monitor.id },
        keywords: `system ${monitor.label.toLowerCase()} ${monitor.blurb.toLowerCase()}`,
      });
    });

    AI_TOOLS.forEach((tool) => {
      items.push({
        id: `ai-${tool.id}`,
        title: tool.label,
        subtitle: tool.blurb,
        icon: AI_ICONS[tool.id],
        action: { type: "ai", id: tool.id },
        keywords: `ai ${tool.label.toLowerCase()} ${tool.blurb.toLowerCase()}`,
      });
    });

    BROWSER_BOOKMARKS.forEach((mark) => {
      items.push({
        id: `browser-${mark.id}`,
        title: mark.label,
        subtitle: mark.href,
        icon: BROWSER_ICONS[mark.id] ?? Globe,
        action: { type: "visit", href: mark.href, display: mark.label },
        keywords: `browser ${mark.label.toLowerCase()} ${mark.href}`,
      });
    });

    return items;
  }, []);
}

function score(query: string, item: CommandItem): number {
  const q = query.toLowerCase().trim();
  if (!q) return 1;
  const hay = `${item.title.toLowerCase()} ${item.subtitle.toLowerCase()} ${item.keywords}`;
  if (item.title.toLowerCase() === q) return 100;
  if (hay.startsWith(q)) return 80;
  if (item.title.toLowerCase().startsWith(q)) return 70;
  if (hay.includes(` ${q}`)) return 60;
  if (hay.includes(q)) return 50;
  return 0;
}

export function CommandPalette({
  open,
  onClose,
  onAction,
}: {
  open: boolean;
  onClose: () => void;
  onAction: (action: CommandAction) => void;
}) {
  const allItems = useCommandPaletteItems();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return allItems;
    const scored = allItems
      .map((item) => ({ item, score: score(q, item) }))
      .filter(({ score: s }) => s > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ item }) => item);
    if (scored.length) return scored;
    return [
      {
        id: "search-web",
        title: `Search the web for "${q}"`,
        subtitle: "Open the Browser workspace",
        icon: Search,
        action: { type: "search", query: q } as CommandAction,
        keywords: "",
      },
    ];
  }, [allItems, query]);

  const activeIndex = useMemo(() => {
    const id = selectedId ?? filtered[0]?.id ?? null;
    return Math.max(0, filtered.findIndex((item) => item.id === id));
  }, [filtered, selectedId]);

  function handleQueryChange(value: string) {
    setQuery(value);
    setSelectedId(null);
  }

  function move(delta: number) {
    const next = Math.max(0, Math.min(activeIndex + delta, filtered.length - 1));
    setSelectedId(filtered[next]?.id ?? null);
  }

  function activateCurrent() {
    const item = filtered[activeIndex];
    if (item) {
      onAction(item.action);
      onClose();
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      activateCurrent();
    }
  }

  useEffect(() => {
    if (!open) return;
    function onWindowKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onWindowKey);
    return () => window.removeEventListener("keydown", onWindowKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm pt-[14vh]"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="glass-strong w-full max-w-xl overflow-hidden rounded-[24px] shadow-[0_32px_80px_rgba(0,0,0,0.5)]">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <Command className="h-5 w-5 text-white/55" />
          <Input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search workspaces, apps, AI tools, or bookmarks"
            className="h-9 flex-1 border-0 bg-transparent p-0 text-base text-white placeholder:text-white/45 focus-visible:ring-0"
          />
          <kbd className="hidden rounded-md bg-white/8 px-2 py-1 text-xs text-white/50 sm:block">
            ESC
          </kbd>
        </div>

        <div
          ref={listRef}
          className="max-h-[min(420px,60vh)] overflow-y-auto py-2"
        >
          {filtered.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-white/50">
              No results. Type to search the web.
            </p>
          ) : (
            filtered.map((item, index) => {
              const Icon = item.icon;
              const active = index === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedId(item.id)}
                  onClick={() => {
                    onAction(item.action);
                    onClose();
                  }}
                  className={`liquid-btn flex w-full items-center gap-4 px-5 py-3 text-left transition ${
                    active ? "bg-white/10" : "hover:bg-white/6"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0 text-emerald-300" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-medium text-white">
                      {item.title}
                    </p>
                    <p className="truncate text-sm text-white/50">
                      {item.subtitle}
                    </p>
                  </div>
                  {active ? (
                    <kbd className="rounded-md bg-white/10 px-2 py-1 text-xs text-white/60">
                      ↵
                    </kbd>
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-5 py-2.5 text-xs text-white/40">
          <span>{filtered.length} results</span>
          <span className="flex items-center gap-3">
            <span>↑↓ to navigate</span>
            <span>↵ to select</span>
          </span>
        </div>
      </div>
    </div>
  );
}
