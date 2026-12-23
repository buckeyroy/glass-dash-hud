"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { APPS, type AppId } from "@/lib/apps";
import { APP_MARK, APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { AI_TOOLS, type AiToolId, type PanelId } from "@/lib/ai-tools";
import { AppStage } from "@/components/apps/app-stage";
import { AiHome, AppsHome } from "@/components/apps/home-lists";
import { AiStage } from "@/components/ai/ai-stage";
import { AddressBar } from "@/components/browser/address-bar";
import { BrowserPanel } from "@/components/browser/browser-panel";
import { LiquidFX } from "@/components/dashboard/liquid-fx";
import { SystemCountsBridge, SystemHome } from "@/components/system/system-home";
import { useAppearance } from "@/hooks/use-appearance";
import { useWorkspacePreferences } from "@/hooks/use-workspace-preferences";
import {
  CommandPalette,
  type CommandAction,
} from "@/components/command-palette";
import { useWidgetCounts } from "@/components/widget-counts";
import { Badge } from "@/components/ui/badge";
import {
  DashIcon,
  dashAiIcon,
  dashAppIcon,
  dashBrowserIcon,
  dashPanelIcon,
  dashSystemIcon,
  type DashIconName,
} from "@/components/dashboard/dash-icon";
import { SYSTEM_MONITORS, type SystemView } from "@/lib/system-monitors";
import {
  BROWSER_BOOKMARKS,
  panelLabel,
  resolveAddress,
  type BrowserTarget,
  type QuickSearchId,
} from "@/lib/browser";
import { assertNever } from "@/lib/types";

const WORKSPACES: { id: PanelId; label: string }[] = [
  { id: "apps", label: "Apps" },
  { id: "ai", label: "AI tools" },
  { id: "browser", label: "Browser" },
  { id: "system", label: "System" },
];

function panelTitle(panel: PanelId) {
  switch (panel) {
    case "apps":
      return "Apps";
    case "ai":
      return "AI tools";
    case "browser":
      return "Browser";
    case "system":
      return "System";
    default:
      return assertNever(panel);
  }
}

export function ControlPanel() {
  const [address, setAddress] = useState("");
  const [quick, setQuick] = useState<QuickSearchId>("web");
  const [browserTarget, setBrowserTarget] = useState<BrowserTarget | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { appearance, update: updateAppearance } = useAppearance();
  const { counts } = useWidgetCounts();
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const resizeStart = useRef<{ x: number; w: number } | null>(null);

  function onResizePointerDown(event: React.PointerEvent) {
    event.preventDefault();
    resizeStart.current = { x: event.clientX, w: appearance.addressBarWidth };
    setDragWidth(appearance.addressBarWidth);
    const clampWidth = (clientX: number) => {
      const start = resizeStart.current;
      if (!start) return appearance.addressBarWidth;
      const max = Math.min(1100, window.innerWidth - 24);
      return Math.max(360, Math.min(max, start.w + (clientX - start.x) * 2));
    };
    const onMove = (moveEvent: PointerEvent) => {
      if (!resizeStart.current) return;
      setDragWidth(clampWidth(moveEvent.clientX));
    };
    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (resizeStart.current) {
        updateAppearance({ addressBarWidth: Math.round(clampWidth(upEvent.clientX)) });
      }
      resizeStart.current = null;
      setDragWidth(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  const [sidebarDragWidth, setSidebarDragWidth] = useState<number | null>(null);
  const sidebarResizeStart = useRef<{ x: number; w: number } | null>(null);

  function onSidebarResizePointerDown(event: React.PointerEvent) {
    event.preventDefault();
    sidebarResizeStart.current = { x: event.clientX, w: appearance.sidebarWidth };
    setSidebarDragWidth(appearance.sidebarWidth);
    const clampWidth = (clientX: number) => {
      const start = sidebarResizeStart.current;
      if (!start) return appearance.sidebarWidth;
      return Math.max(190, Math.min(420, start.w + (clientX - start.x)));
    };
    const onMove = (moveEvent: PointerEvent) => {
      if (!sidebarResizeStart.current) return;
      setSidebarDragWidth(clampWidth(moveEvent.clientX));
    };
    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (sidebarResizeStart.current) {
        updateAppearance({
          sidebarWidth: Math.round(clampWidth(upEvent.clientX)),
        });
      }
      sidebarResizeStart.current = null;
      setSidebarDragWidth(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }
  const {
    preferences: { panel, appView, aiView, systemView, sidebarCollapsed },
    update: updateWorkspace,
  } = useWorkspacePreferences();
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());

  function openPanel(next: PanelId) {
    updateWorkspace({ panel: next });
  }

  function setAppView(next: AppId) {
    updateWorkspace({ appView: next });
  }

  function setAiView(next: AiToolId) {
    updateWorkspace({ aiView: next });
  }

  function setSystemView(next: SystemView) {
    updateWorkspace({ systemView: next });
  }

  function runAddress(nextQuick: QuickSearchId = quick) {
    const target = resolveAddress(address, nextQuick);
    if (!target) return;
    setBrowserTarget(target);
    updateWorkspace({ panel: "browser" });
  }

  function visitUrl(href: string) {
    const target = resolveAddress(href, "web");
    if (!target) return;
    setAddress(href);
    setQuick("web");
    setBrowserTarget(target);
    updateWorkspace({ panel: "browser" });
  }

  function handleCommandAction(action: CommandAction) {
    switch (action.type) {
      case "panel":
        openPanel(action.panel);
        return;
      case "app":
        setAppView(action.id);
        openPanel("apps");
        return;
      case "ai":
        setAiView(action.id);
        openPanel("ai");
        return;
      case "system":
        setSystemView(action.id);
        openPanel("system");
        return;
      case "visit":
        visitUrl(action.href);
        return;
      case "search":
        setAddress(action.query);
        setQuick("web");
        runAddress("web");
        return;
      default:
        return assertNever(action);
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const sidebar =
    panel === "apps"
      ? [{ id: "home" as const, label: "Home" }, ...APPS]
      : panel === "ai"
        ? [{ id: "home" as const, label: "Home" }, ...AI_TOOLS]
        : panel === "system"
          ? [{ id: "home" as const, label: "Home" }, ...SYSTEM_MONITORS]
          : [{ id: "home" as const, label: "Start" }, ...BROWSER_BOOKMARKS];

  const floatSidebar = appearance.floatingSidebar;
  const floatBar = appearance.floatingAddressBar;
  const effectiveBarWidth = dragWidth ?? appearance.addressBarWidth;
  const effectiveSidebarWidth = sidebarDragWidth ?? appearance.sidebarWidth;
  const shellMinH = floatBar
    ? "min-h-[min(760px,calc(100vh-120px))]"
    : "min-h-[min(840px,calc(100vh-32px))]";
  const shellBase = `${shellMinH} w-full max-w-[1440px]`;
  const shellClass = floatSidebar
    ? `flex ${shellBase} gap-3 sm:gap-4`
    : `glass-panel flex ${shellBase} overflow-hidden rounded-[30px] shadow-[0_30px_90px_rgba(0,0,0,0.4)]`;
  const outerClass = `relative flex min-h-screen w-full justify-center px-3 py-4 sm:px-8 ${
    floatBar ? "items-center lg:items-start lg:pt-24" : "items-center"
  }`;
  const addressBarEl = (
    <AddressBar
      value={address}
      quick={quick}
      onValue={setAddress}
      onQuick={(id) => {
        setQuick(id);
        if (address.trim()) runAddress(id);
      }}
      onSubmit={() => runAddress()}
      appearance={appearance}
      onAppearance={updateAppearance}
    />
  );

  return (
    <div className={outerClass}>
      <LiquidFX />
      <SystemCountsBridge />
      <div className="desk-wallpaper pointer-events-none fixed inset-0 -z-10" />

      {floatBar ? (
        <div
          className="fixed left-1/2 top-4 z-40 hidden -translate-x-1/2 lg:block"
          style={{ width: effectiveBarWidth, maxWidth: "calc(100vw - 24px)" }}
        >
          <div className="relative">
            {addressBarEl}
            <span
              role="separator"
              aria-orientation="vertical"
              title="Drag to resize"
              onPointerDown={onResizePointerDown}
              className="absolute -right-1.5 top-1/2 h-9 w-2.5 -translate-y-1/2 cursor-ew-resize rounded-full bg-white/25 transition hover:bg-white/50"
            />
          </div>
        </div>
      ) : null}

      <div className={shellClass}>
        <aside
          className={`relative hidden shrink-0 flex-col py-6 transition-[width,padding] duration-300 lg:flex ${
            floatSidebar
              ? "glass-panel rounded-[26px] shadow-[0_24px_70px_rgba(0,0,0,0.42)] "
              : "liquid-menu border-r border-white/8 bg-black/12 "
          }${sidebarCollapsed ? "px-3" : "px-4"}`}
          style={{
            width: sidebarCollapsed ? 76 : effectiveSidebarWidth,
            transition: sidebarDragWidth !== null ? "none" : undefined,
          }}
        >
          <div
            className={`flex items-center ${
              sidebarCollapsed ? "flex-col gap-3" : "gap-3 px-2"
            }`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400 text-xs font-bold tracking-tight text-emerald-950 shadow-[0_8px_24px_rgba(52,211,153,0.24)]">
              {APP_MARK}
            </span>
            <div className={sidebarCollapsed ? "hidden" : ""}>
              <p className="font-semibold">{APP_NAME}</p>
              <p className="text-xs text-white/45">{APP_TAGLINE}</p>
            </div>
            <button
              type="button"
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!sidebarCollapsed}
              onClick={() =>
                updateWorkspace({ sidebarCollapsed: !sidebarCollapsed })
              }
              className={`flex h-8 w-8 items-center justify-center rounded-xl text-white/45 hover:bg-white/8 hover:text-white ${
                sidebarCollapsed ? "" : "ml-auto"
              }`}
            >
              {sidebarCollapsed ? (
                <DashIcon name="ui:expand" className="h-4 w-4" />
              ) : (
                <DashIcon name="ui:collapse" className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="mt-8" aria-label="Workspaces">
            <p
              className={`px-3 text-[11px] font-medium uppercase tracking-[0.16em] text-white/35 ${
                sidebarCollapsed ? "sr-only" : ""
              }`}
            >
              Workspaces
            </p>
            <div className="mt-2 space-y-1">
              {WORKSPACES.map((workspace) => (
                <button
                  key={workspace.id}
                  type="button"
                  title={workspace.label}
                  onClick={() => openPanel(workspace.id)}
                  aria-current={panel === workspace.id ? "page" : undefined}
                  className={`liquid-btn flex w-full items-center rounded-xl py-2.5 text-sm transition ${
                    sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"
                  } ${
                    panel === workspace.id
                      ? "bg-emerald-400/12 text-emerald-200 ring-1 ring-emerald-300/20"
                      : "text-white/55 hover:bg-white/6 hover:text-white"
                  }`}
                >
                  <DashIcon name={dashPanelIcon(workspace.id)} className="h-4 w-4" />
                  <span className={sidebarCollapsed ? "sr-only" : ""}>
                    {workspace.label}
                  </span>
                </button>
              ))}
            </div>
          </nav>

          <nav className="mt-7 min-h-0 flex-1 overflow-y-auto" aria-label={panelTitle(panel)}>
            <p
              className={`px-3 text-[11px] font-medium uppercase tracking-[0.16em] text-white/35 ${
                sidebarCollapsed ? "sr-only" : ""
              }`}
            >
              {panelTitle(panel)}
            </p>
            <div className="mt-2 space-y-1">
              {sidebar.map((item) => {
                const iconName = sidebarIcon(panel, item.id);
                const active = isSidebarActive(
                  panel,
                  item.id,
                  appView,
                  aiView,
                  systemView,
                  browserTarget
                );
                const count = counts[item.id];
                return (
                  <button
                    key={`${panel}-${item.id}`}
                    type="button"
                    title={item.label}
                    onClick={() =>
                      onSidebarClick(
                        panel,
                        item,
                        setAppView,
                        setAiView,
                        setSystemView,
                        visitUrl,
                        () => setBrowserTarget(null)
                      )
                    }
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={`liquid-btn relative flex w-full items-center rounded-xl py-2.5 text-left text-sm transition ${
                      sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"
                    } ${
                      active
                        ? "bg-emerald-400 text-emerald-950"
                        : "text-white/55 hover:bg-white/6 hover:text-white"
                    }`}
                  >
                    <DashIcon name={iconName} className="h-4 w-4" />
                    <span
                      className={
                        sidebarCollapsed ? "sr-only" : "truncate flex-1"
                      }
                    >
                      {item.label}
                    </span>
                    {!sidebarCollapsed && count ? (
                      <Badge
                        variant="secondary"
                        className={`ml-auto shrink-0 ${
                          active
                            ? "bg-emerald-950/15 text-emerald-950"
                            : "bg-emerald-400/15 text-emerald-200"
                        }`}
                      >
                        {count > 99 ? "99+" : count}
                      </Badge>
                    ) : null}
                    {sidebarCollapsed && count ? (
                      <span
                        aria-hidden="true"
                        className="absolute right-1 top-1 h-2 w-2 rounded-full bg-emerald-400"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </nav>

          <div
            className={`mt-6 flex items-center border-t border-white/8 pt-5 ${
              sidebarCollapsed ? "justify-center" : "gap-3 px-2"
            }`}
          >
            <Avatar className="h-9 w-9 border border-white/15">
              <AvatarFallback className="bg-white/10 text-xs font-semibold text-white">
                AM
              </AvatarFallback>
            </Avatar>
            <div className={sidebarCollapsed ? "hidden" : ""}>
              <p className="text-sm font-medium">Alex Morgan</p>
              <p className="text-xs text-white/40">Local workspace</p>
            </div>
          </div>

          {!sidebarCollapsed ? (
            <span
              role="separator"
              aria-orientation="vertical"
              title="Drag to resize sidebar"
              onPointerDown={onSidebarResizePointerDown}
              className="absolute right-0 top-0 hidden h-full w-1.5 cursor-ew-resize bg-transparent transition hover:bg-emerald-400/30 lg:block"
            />
          ) : null}
        </aside>

        <div
          className={`flex min-w-0 flex-1 flex-col ${
            floatSidebar
              ? "glass-panel overflow-hidden rounded-[26px] shadow-[0_24px_70px_rgba(0,0,0,0.42)]"
              : ""
          }`}
        >
          <header
            className={`border-b border-white/8 p-4 sm:px-7 sm:py-5 ${
              floatBar ? "lg:hidden" : ""
            }`}
          >
            {addressBarEl}
          </header>

          <main className="min-h-0 flex-1 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24 lg:p-9">
            <header className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/45">
                  {panelLabel(panel)}
                </p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                  {panelTitle(panel)}
                </h1>
                <p className="mt-1 text-sm text-white/55">{today}</p>
              </div>
            </header>

            <nav className="mt-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">
              {sidebar.map((item) => {
                const iconName = sidebarIcon(panel, item.id);
                const active = isSidebarActive(
                  panel,
                  item.id,
                  appView,
                  aiView,
                  systemView,
                  browserTarget
                );
                const count = counts[item.id];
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
                        setSystemView,
                        visitUrl,
                        () => setBrowserTarget(null)
                      )
                    }
                    className={`relative flex shrink-0 items-center gap-2 rounded-2xl px-3 py-2 text-sm ${
                      active
                        ? "bg-emerald-400 text-emerald-950"
                        : "glass-subtle text-white/80"
                    }`}
                  >
                    <DashIcon name={iconName} className="h-4 w-4" />
                    {item.label}
                    {count ? (
                      <span
                        className={`ml-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${
                          active
                            ? "bg-emerald-950/15 text-emerald-950"
                            : "bg-emerald-400/15 text-emerald-200"
                        }`}
                      >
                        {count > 99 ? "99+" : count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            <div key={panel} className="board-slide mt-6 flex min-h-0 flex-1 flex-col lg:mt-8">
              {renderPanelBody({
                panel,
                appView,
                aiView,
                systemView,
                appTiles: APPS,
                aiTiles: AI_TOOLS,
                browserTarget,
                onVisit: visitUrl,
                onSystemFocus: (id) =>
                  setSystemView((id as SystemView | null) ?? "home"),
              })}
            </div>
          </main>
        </div>
      </div>

      <nav
        aria-label="Workspaces"
        className="liquid-bar fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-black/40 p-1.5 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.45)] lg:hidden"
      >
        {WORKSPACES.map((workspace) => (
          <button
            key={workspace.id}
            type="button"
            title={workspace.label}
            onClick={() => openPanel(workspace.id)}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
              panel === workspace.id
                ? "bg-emerald-400 text-emerald-950 shadow-[0_4px_16px_rgba(52,211,153,0.35)]"
                : "text-white/65 hover:bg-white/8 hover:text-white"
            }`}
          >
            <DashIcon name={dashPanelIcon(workspace.id)} className="h-5 w-5" />
            <span className="sr-only">{workspace.label}</span>
          </button>
        ))}
      </nav>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onAction={handleCommandAction}
      />
    </div>
  );
}

function sidebarIcon(panel: PanelId, id: string): DashIconName {
  switch (panel) {
    case "apps":
      return dashAppIcon(id);
    case "ai":
      return dashAiIcon(id);
    case "browser":
      return dashBrowserIcon(id);
    case "system":
      return dashSystemIcon(id);
    default:
      return assertNever(panel);
  }
}

function isSidebarActive(
  panel: PanelId,
  id: string,
  appView: AppId,
  aiView: AiToolId,
  systemView: SystemView,
  browserTarget: BrowserTarget | null
) {
  switch (panel) {
    case "apps":
      return appView === id;
    case "ai":
      return aiView === id;
    case "system":
      return systemView === id;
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
  setSystemView: (id: SystemView) => void,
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
    case "system":
      setSystemView(item.id as SystemView);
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
  systemView,
  appTiles,
  aiTiles,
  browserTarget,
  onVisit,
  onSystemFocus,
}: {
  panel: PanelId;
  appView: AppId;
  aiView: AiToolId;
  systemView: SystemView;
  appTiles: typeof APPS;
  aiTiles: typeof AI_TOOLS;
  browserTarget: BrowserTarget | null;
  onVisit: (href: string) => void;
  onSystemFocus: (id: string | null) => void;
}) {
  switch (panel) {
    case "apps":
      return appView === "home" ? (
        <AppsHome tiles={appTiles} />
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
    case "system":
      return (
        <SystemHome
          focus={systemView === "home" ? null : systemView}
          onFocus={onSystemFocus}
        />
      );
    default:
      return assertNever(panel);
  }
}
