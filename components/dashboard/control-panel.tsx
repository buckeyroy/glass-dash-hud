"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { APPS, type AppId } from "@/lib/apps";
import { APP_MARK, APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { AI_TOOLS, type AiToolId, type PanelId } from "@/lib/ai-tools";
import { AppStage } from "@/components/apps/app-stage";
import { AiHome, AppsHome } from "@/components/apps/home-lists";
import { AiStage } from "@/components/ai/ai-stage";
import { HfChatWindow } from "@/components/ai/hf-chat-window";
import { HfSpaceWindow } from "@/components/ai/hf-space-window";
import { MediaWindow } from "@/components/floating/media-window";
import { AddressBar } from "@/components/browser/address-bar";
import { NewsTicker } from "@/components/apps/news-ticker";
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
  dashPanelIcon,
  dashSystemIcon,
  type DashIconName,
} from "@/components/dashboard/dash-icon";
import { GripHorizontal, PanelLeftClose, Pin, PinOff, Plus } from "lucide-react";
import { useFloatingGeometry } from "@/hooks/use-floating-geometry";
import { SYSTEM_MONITORS } from "@/lib/system-monitors";
import { BOARD_CONFIG } from "@/lib/boards";
import { useWidgetOrder } from "@/hooks/use-widget-order";
import { assertNever } from "@/lib/types";
import {
  DOCK_DEPART_EVENT,
  DOCK_PULSE_EVENT,
  requestBoardRestoreAll,
  requestTileCollapse,
  requestTileRestore,
  type DockDepartDetail,
} from "@/lib/board-events";

const WORKSPACES: { id: PanelId; label: string }[] = [
  { id: "apps", label: "Apps" },
  { id: "ai", label: "AI tools" },
  { id: "system", label: "System" },
];

function panelTitle(panel: PanelId) {
  switch (panel) {
    case "apps":
      return "Apps";
    case "ai":
      return "AI tools";
    case "system":
      return "System";
    default:
      return assertNever(panel);
  }
}

function panelSummary(panel: PanelId) {
  switch (panel) {
    case "apps":
      return "Apps panel";
    case "ai":
      return "AI tools panel";
    case "system":
      return "System panel";
    default:
      return assertNever(panel);
  }
}

function boardIdFor(panel: PanelId) {
  switch (panel) {
    case "apps":
      return "apps" as const;
    case "ai":
      return "ai" as const;
    case "system":
      return "system" as const;
    default:
      return assertNever(panel);
  }
}

export function ControlPanel() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { appearance, update: updateAppearance } = useAppearance();
  const { counts } = useWidgetCounts();

  const [sidebarDragWidth, setSidebarDragWidth] = useState<number | null>(null);
  const sidebarResizeStart = useRef<{ x: number; w: number } | null>(null);
  const sidebarMoveRef = useRef(false);

  const {
    preferences: { panel, appView, aiView, sidebarCollapsed },
    update: updateWorkspace,
  } = useWorkspacePreferences();
  const pinRail = appearance.pinnedRail;
  const floatSidebar = appearance.floatingSidebar;
  const [railPeek, setRailPeek] = useState(false);
  const railIconOnly = pinRail ? !railPeek : sidebarCollapsed;

  const {
    geo: sidebarGeo,
    rootRef: sidebarFloatRef,
    beginMove: beginSidebarMove,
    setGeometry: setSidebarGeometry,
    interacting: sidebarInteracting,
  } = useFloatingGeometry<HTMLElement>({
    storageKey: "hud-floating-sidebar-geo-v1",
    defaultWidth: Math.max(220, appearance.sidebarWidth),
    defaultHeight:
      typeof window === "undefined"
        ? 720
        : Math.min(760, Math.max(420, window.innerHeight - 96)),
    minWidth: 76,
    minHeight: 320,
    defaultX: 24,
    defaultY: 48,
  });

  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());

  const boardId = boardIdFor(panel);
  const board = BOARD_CONFIG[boardId];
  const { order, reorderPinned, unpin, togglePinned } = useWidgetOrder(
    board.orderKey,
    board.allIds,
    board.defaultPinned
  );
  const [closedDockHover, setClosedDockHover] = useState(false);
  const [closedDockPulse, setClosedDockPulse] = useState(false);
  const [closedDockInFlight, setClosedDockInFlight] = useState(false);
  const closedDockDepth = useRef(0);

  useEffect(() => {
    let timer = 0;
    function onPulse() {
      setClosedDockPulse(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setClosedDockPulse(false), 420);
    }
    window.addEventListener(DOCK_PULSE_EVENT, onPulse);
    return () => {
      window.removeEventListener(DOCK_PULSE_EVENT, onPulse);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    let timer = 0;
    function onDepart(event: Event) {
      const duration = (event as CustomEvent<DockDepartDetail>).detail?.durationMs ?? 0;
      setClosedDockInFlight(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setClosedDockInFlight(false), Math.max(120, duration));
    }
    window.addEventListener(DOCK_DEPART_EVENT, onDepart);
    return () => {
      window.removeEventListener(DOCK_DEPART_EVENT, onDepart);
      window.clearTimeout(timer);
    };
  }, []);

  function onClosedDockDragEnter(event: React.DragEvent) {
    if (!event.dataTransfer.types.includes("text/plain")) return;
    closedDockDepth.current += 1;
    setClosedDockHover(true);
  }

  function onClosedDockDragLeave() {
    closedDockDepth.current = Math.max(0, closedDockDepth.current - 1);
    if (closedDockDepth.current === 0) setClosedDockHover(false);
  }

  function onClosedDockDrop(event: React.DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    const id = event.dataTransfer.getData("text/plain");
    closedDockDepth.current = 0;
    setClosedDockHover(false);
    if (id && board.labels[id]) unpin(id);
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

  function openPanel(next: PanelId) {
    updateWorkspace({ panel: next });
  }

  function setAppView(next: AppId) {
    updateWorkspace({ appView: next });
  }

  function setAiView(next: AiToolId) {
    updateWorkspace({ aiView: next });
  }

  function restoreClosedTile(id: string) {
    if (panel === "apps" && appView !== "home") updateWorkspace({ appView: "home" });
    if (panel === "ai" && aiView !== "home") updateWorkspace({ aiView: "home" });
    if (!requestTileRestore(id)) reorderPinned(id, null);
  }

  function restoreAllClosedTiles() {
    if (panel === "apps" && appView !== "home") updateWorkspace({ appView: "home" });
    if (panel === "ai" && aiView !== "home") updateWorkspace({ aiView: "home" });
    if (!requestBoardRestoreAll()) {
      order.unpinned.slice().forEach((id) => reorderPinned(id, null));
    }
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
        openPanel("system");
        return;
      case "visit":
        window.open(action.href, "_blank", "noreferrer");
        return;
      case "search":
        window.open(
          `https://duckduckgo.com/?q=${encodeURIComponent(action.query)}`,
          "_blank",
          "noreferrer"
        );
        return;
      default:
        return assertNever(action);
    }
  }

  const sidebarItems =
    panel === "apps"
      ? [{ id: "home" as const, label: "Home" }, ...APPS]
      : panel === "ai"
        ? [{ id: "home" as const, label: "Home" }, ...AI_TOOLS]
        : [{ id: "home" as const, label: "Home" }, ...SYSTEM_MONITORS];

  const closedTiles = order.unpinned
    .map((id) => ({ id, label: board.labels[id] }))
    .filter((item): item is { id: string; label: string } => Boolean(item.label));

  const effectiveSidebarWidth = sidebarDragWidth ?? appearance.sidebarWidth;
  const floatSidebarWidth = railIconOnly
    ? 76
    : floatSidebar
      ? sidebarGeo.width
      : effectiveSidebarWidth;
  const floatSidebarStyle: CSSProperties = {
    left: sidebarGeo.x,
    top: sidebarGeo.y,
    width: railIconOnly ? 76 : sidebarGeo.width,
    height: sidebarGeo.height,
    transition: sidebarInteracting || sidebarDragWidth !== null
      ? "none"
      : "left 240ms cubic-bezier(0.22, 1, 0.36, 1), top 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1)",
  };

  function onSidebarResizePointerDown(event: React.PointerEvent) {
    event.preventDefault();
    const startWidth = floatSidebar ? sidebarGeo.width : appearance.sidebarWidth;
    sidebarResizeStart.current = { x: event.clientX, w: startWidth };
    setSidebarDragWidth(startWidth);
    const clampWidth = (clientX: number) => {
      const start = sidebarResizeStart.current;
      if (!start) return startWidth;
      return Math.max(76, Math.min(420, start.w + (clientX - start.x)));
    };
    const onMove = (moveEvent: PointerEvent) => {
      if (!sidebarResizeStart.current) return;
      const next = clampWidth(moveEvent.clientX);
      setSidebarDragWidth(next);
      if (floatSidebar) setSidebarGeometry({ width: Math.max(190, next) });
    };
    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (sidebarResizeStart.current) {
        const next = Math.max(190, Math.round(clampWidth(upEvent.clientX)));
        if (floatSidebar) setSidebarGeometry({ width: next });
        updateAppearance({ sidebarWidth: next });
      }
      sidebarResizeStart.current = null;
      setSidebarDragWidth(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }
  const shellBase =
    "min-h-[min(840px,calc(100vh-32px))] w-full max-w-[1440px]";
  const shellClass = floatSidebar
    ? `flex ${shellBase} gap-3 sm:gap-4`
    : `glass-panel flex ${shellBase} overflow-hidden rounded-[30px] shadow-[0_30px_90px_rgba(0,0,0,0.4)]`;
  const outerClass =
    "relative flex min-h-screen w-full items-center justify-center px-3 py-4 sm:px-8";
  const floatSidebarReserve = (() => {
    if (!floatSidebar || typeof window === "undefined") return 0;
    const railLeft = sidebarGeo.x;
    const railRight = sidebarGeo.x + floatSidebarWidth;
    const viewport = window.innerWidth;
    if (railRight < viewport * 0.5) {
      return Math.max(0, railRight + 16);
    }
    if (railLeft > viewport * 0.5) {
      return Math.max(0, viewport - railLeft + 16);
    }
    return 0;
  })();
  const floatSidebarReserveRight = (() => {
    if (!floatSidebar || typeof window === "undefined") return 0;
    if (sidebarGeo.x <= window.innerWidth * 0.5) return 0;
    return floatSidebarReserve;
  })();
  const floatSidebarReserveLeft =
    floatSidebarReserve && !floatSidebarReserveRight ? floatSidebarReserve : 0;

  function onSidebarItemClick(id: string) {
    if (id === "home") {
      if (panel === "apps") updateWorkspace({ appView: "home" });
      if (panel === "ai") updateWorkspace({ aiView: "home" });
      return;
    }
    const onBoardHome =
      panel === "system" ||
      (panel === "apps" && appView === "home") ||
      (panel === "ai" && aiView === "home");
    if (panel === "apps" || panel === "ai" || panel === "system") {
      // Sidebar tile clicks always operate on the multi-tile board. If the
      // user is currently on a single full-page app stage, return to the board
      // first so tiles add/remove alongside one another instead of replacing
      // the stage.
      if (!onBoardHome) {
        updateWorkspace(
          panel === "apps" ? { appView: "home" } : { aiView: "home" }
        );
      }
      if (order.pinned.includes(id)) {
        if (!onBoardHome || !requestTileCollapse(id)) unpin(id);
        return;
      }
      if (order.unpinned.includes(id)) {
        if (!onBoardHome || !requestTileRestore(id)) togglePinned(id);
        return;
      }
      return;
    }
    updateWorkspace({ panel: "system" });
  }

  function isSidebarActive(id: string) {
    if (panel === "apps") return appView === id;
    if (panel === "ai") return aiView === id;
    return false;
  }

  function isSidebarPinned(id: string) {
    if (id === "home") return false;
    if (panel === "apps" || panel === "ai" || panel === "system") {
      return order.pinned.includes(id);
    }
    return false;
  }

  return (
    <div
      className={outerClass}
      style={
        floatSidebar
          ? {
              paddingLeft: floatSidebarReserveLeft,
              paddingRight: floatSidebarReserveRight,
            }
          : undefined
      }
    >
      <LiquidFX />
      <SystemCountsBridge />
      <div className="desk-wallpaper pointer-events-none fixed inset-0 -z-10" />

      <div className={shellClass}>
        <aside
          ref={floatSidebar ? sidebarFloatRef : undefined}
          className={`hidden shrink-0 flex-col py-6 lg:flex ${
            floatSidebar
              ? "glass-panel fixed z-30 overflow-hidden rounded-[26px] shadow-[0_24px_70px_rgba(0,0,0,0.52)]"
              : `relative ${
                  railIconOnly
                    ? "overflow-visible"
                    : "overflow-hidden"
                } liquid-menu border-r border-white/8 bg-black/12`
          }${railIconOnly ? " px-3" : " px-4"}`}
          style={
            floatSidebar
              ? floatSidebarStyle
              : {
                  width: railIconOnly ? 76 : effectiveSidebarWidth,
                  transition:
                    sidebarDragWidth !== null
                      ? "none"
                      : "width 240ms cubic-bezier(0.22, 1, 0.36, 1)",
                }
          }
          onPointerEnter={
            pinRail
              ? () => {
                  if (!sidebarInteracting && !sidebarMoveRef.current) {
                    setRailPeek(true);
                  }
                }
              : undefined
          }
          onPointerLeave={
            pinRail
              ? (event) => {
                  if (sidebarInteracting || sidebarMoveRef.current) return;
                  const next = event.relatedTarget as Node | null;
                  if (!next || !event.currentTarget.contains(next)) {
                    setRailPeek(false);
                  }
                }
              : undefined
          }
          onFocus={
            pinRail
              ? (event) => {
                  const target = event.target as HTMLElement | null;
                  if (target?.matches(":focus-visible")) setRailPeek(true);
                }
              : undefined
          }
          onBlur={
            pinRail
              ? (event) => {
                  if (sidebarInteracting || sidebarMoveRef.current) return;
                  const next = event.relatedTarget as Node | null;
                  if (!next || !event.currentTarget.contains(next)) {
                    setRailPeek(false);
                  }
                }
              : undefined
          }
        >
          {floatSidebar ? (
            <div
              role="separator"
              aria-label="Drag to move sidebar"
              title="Drag to move the floating sidebar"
              onPointerDown={(event) => {
                sidebarMoveRef.current = true;
                beginSidebarMove(event);
                const clear = () => {
                  sidebarMoveRef.current = false;
                  window.removeEventListener("pointerup", clear);
                  window.removeEventListener("pointercancel", clear);
                };
                window.addEventListener("pointerup", clear);
                window.addEventListener("pointercancel", clear);
              }}
              className={`mb-3 flex cursor-grab touch-none select-none items-center justify-center ${railIconOnly ? "py-1" : "gap-2 px-2 py-1"} rounded-xl bg-white/[0.04] active:cursor-grabbing`}
            >
              <GripHorizontal className="h-4 w-4 shrink-0 text-white/30" />
              {!railIconOnly ? (
                <span className="text-[11px] uppercase tracking-[0.16em] text-white/35">
                  Drag sidebar
                </span>
              ) : null}
            </div>
          ) : null}
          <div
            className={`flex items-center ${
              railIconOnly ? "flex-col gap-3" : "gap-3 px-2"
            }`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400 text-xs font-bold tracking-tight text-emerald-950 shadow-[0_8px_24px_rgba(52,211,153,0.24)]">
              {APP_MARK}
            </span>
            <div className={railIconOnly ? "hidden" : ""}>
              <p className="font-semibold">{APP_NAME}</p>
              <p className="text-xs text-white/45">{APP_TAGLINE}</p>
            </div>
            <div className={`flex items-center gap-1 ${railIconOnly ? "" : "ml-auto"}`}>
              <button
                type="button"
                title={pinRail ? "Unpin icon rail" : "Pin icon-only rail"}
                aria-label={pinRail ? "Unpin icon rail" : "Pin icon-only rail"}
                aria-pressed={pinRail}
                onClick={(event) => {
                  updateAppearance({ pinnedRail: !pinRail });
                  setRailPeek(false);
                  if (pinRail) event.currentTarget.blur();
                }}
                className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                  pinRail
                    ? "bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/30"
                    : "text-white/45 hover:bg-white/8 hover:text-white"
                }`}
              >
                {pinRail ? (
                  <Pin className="h-4 w-4 fill-current" />
                ) : (
                  <PinOff className="h-4 w-4" />
                )}
              </button>
              {!pinRail ? (
                <button
                  type="button"
                  title={railIconOnly ? "Expand sidebar" : "Collapse sidebar to icons"}
                  aria-label={
                    railIconOnly ? "Expand sidebar" : "Collapse sidebar to icons"
                  }
                  aria-expanded={!railIconOnly}
                  onClick={() =>
                    updateWorkspace({ sidebarCollapsed: !sidebarCollapsed })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-white/45 transition hover:bg-white/8 hover:text-white"
                >
                  {railIconOnly ? (
                    <DashIcon name="ui:expand" className="h-4 w-4" />
                  ) : (
                    <DashIcon name="ui:collapse" className="h-4 w-4" />
                  )}
                </button>
              ) : null}
            </div>
          </div>

          <nav className="mt-8" aria-label="Workspaces">
            <p
              className={`px-3 text-[11px] font-medium uppercase tracking-[0.16em] text-white/35 ${
                railIconOnly ? "sr-only" : ""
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
                    railIconOnly ? "justify-center px-0" : "gap-3 px-3"
                  } ${
                    panel === workspace.id
                      ? "bg-emerald-400/12 text-emerald-200 ring-1 ring-emerald-300/20"
                      : "text-white/55 hover:bg-white/6 hover:text-white"
                  }`}
                >
                  <DashIcon name={dashPanelIcon(workspace.id)} className="h-4 w-4" />
                  <span className={railIconOnly ? "sr-only" : ""}>
                    {workspace.label}
                  </span>
                </button>
              ))}
            </div>
          </nav>

          <nav
            className="mt-7 min-h-0 flex-1 overflow-y-auto"
            aria-label={panelTitle(panel)}
          >
            <p
              className={`px-3 text-[11px] font-medium uppercase tracking-[0.16em] text-white/35 ${
                railIconOnly ? "sr-only" : ""
              }`}
            >
              {panelTitle(panel)}
            </p>
            <div className="mt-2 space-y-1">
              {sidebarItems.map((item) => {
                const iconName = sidebarIcon(panel, item.id);
                const active = isSidebarActive(item.id);
                const pinned = isSidebarPinned(item.id);
                const isBoardTile =
                  panel === "apps" || panel === "ai" || panel === "system";
                const count = counts[item.id];
                const title =
                  item.id === "home"
                    ? item.label
                    : isBoardTile
                      ? pinned
                        ? `Collapse ${item.label} into the side panel`
                        : `Add ${item.label} to the board`
                      : item.label;
                return (
                  <button
                    key={`${panel}-${item.id}`}
                    type="button"
                    title={title}
                    onClick={() => onSidebarItemClick(item.id)}
                    aria-label={title}
                    aria-current={active ? "page" : undefined}
                    aria-pressed={isBoardTile && item.id !== "home" ? pinned : undefined}
                    className={`liquid-btn relative flex w-full items-center rounded-xl py-2.5 text-left text-sm transition ${
                      railIconOnly ? "justify-center px-0" : "gap-3 px-3"
                    } ${
                      active
                        ? "bg-emerald-400 text-emerald-950"
                        : pinned
                          ? "bg-emerald-400/10 text-emerald-100 ring-1 ring-emerald-300/20 hover:bg-emerald-400/16"
                          : "text-white/55 hover:bg-white/6 hover:text-white"
                    }`}
                  >
                    <DashIcon name={iconName} className="h-4 w-4" />
                    <span
                      className={
                        railIconOnly ? "sr-only" : "truncate flex-1"
                      }
                    >
                      {item.label}
                    </span>
                    {!railIconOnly && isBoardTile && item.id !== "home" ? (
                      <span
                        aria-hidden="true"
                        className={`shrink-0 rounded-full p-1 transition ${
                          pinned
                            ? "bg-emerald-400/20 text-emerald-200"
                            : "text-white/25 group-hover:text-white/60"
                        }`}
                      >
                        {pinned ? (
                          <PanelLeftClose className="h-3.5 w-3.5" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                      </span>
                    ) : null}
                    {!railIconOnly && count ? (
                      <Badge
                        variant="secondary"
                        className={`shrink-0 ${
                          active
                            ? "bg-emerald-950/15 text-emerald-950"
                            : pinned
                              ? "bg-emerald-400/15 text-emerald-200"
                              : "bg-white/8 text-white/60"
                        }`}
                      >
                        {count > 99 ? "99+" : count}
                      </Badge>
                    ) : null}
                    {railIconOnly && count ? (
                      <span
                        aria-hidden="true"
                        className={`absolute right-1 top-1 h-2 w-2 rounded-full ${
                          pinned ? "bg-emerald-400" : "bg-white/25"
                        }`}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div
              data-closed-dock="true"
              data-dock-in-flight={closedDockInFlight ? "true" : undefined}
              className={`mt-5 rounded-2xl border-t border-white/8 pt-4 transition ${
                closedDockHover
                  ? "bg-emerald-400/10 px-2 ring-2 ring-emerald-400/45"
                  : closedDockPulse
                    ? "bg-emerald-400/8 px-2 ring-1 ring-emerald-400/35"
                    : closedDockInFlight
                      ? "bg-emerald-400/[0.04] ring-1 ring-emerald-300/40"
                      : ""
              }`}
              onDragEnter={onClosedDockDragEnter}
              onDragOver={(event) => {
                event.preventDefault();
                if (event.dataTransfer.types.includes("text/plain")) {
                  setClosedDockHover(true);
                }
              }}
              onDragLeave={onClosedDockDragLeave}
              onDrop={onClosedDockDrop}
            >
              <div className="flex items-center justify-between gap-2 px-3">
                <p
                  className={`text-[11px] font-medium uppercase tracking-[0.16em] text-white/35 ${
                    railIconOnly ? "sr-only" : ""
                  }`}
                >
                  Closed tiles
                </p>
                {closedTiles.length > 1 && !railIconOnly ? (
                  <button
                    type="button"
                    onClick={restoreAllClosedTiles}
                    title="Restore every closed tile to the board"
                    className="liquid-btn rounded-full px-2 py-0.5 text-[11px] font-medium text-emerald-300/80 transition hover:bg-emerald-400/10 hover:text-emerald-200"
                  >
                    Restore all
                  </button>
                ) : null}
              </div>
              <div className="mt-2 space-y-1">
                {closedTiles.length === 0 ? (
                  <p
                    className={`px-3 py-2 text-xs text-white/35 ${
                      railIconOnly ? "hidden" : ""
                    }`}
                  >
                    Drag a tile here to close it.
                  </p>
                ) : (
                  closedTiles.map((tile) => (
                    <button
                      key={`closed-${tile.id}`}
                      type="button"
                      draggable
                      title={`Drag to the board or click to restore ${tile.label}`}
                      onDragStart={(event) => {
                        event.dataTransfer.setData("text/plain", tile.id);
                        event.dataTransfer.effectAllowed = "move";
                      }}
                      onClick={() => restoreClosedTile(tile.id)}
                      className={`liquid-btn flex w-full items-center rounded-xl py-2 text-left text-sm text-white/50 transition hover:bg-white/6 hover:text-white ${
                        railIconOnly ? "justify-center px-0" : "gap-3 px-3"
                      }`}
                    >
                      <DashIcon
                        name={sidebarIcon(panel, tile.id)}
                        className="h-4 w-4"
                      />
                      <span
                        className={
                          railIconOnly ? "sr-only" : "truncate flex-1"
                        }
                      >
                        {tile.label}
                      </span>
                      {!railIconOnly ? (
                        <span className="text-xs text-emerald-300/70">+</span>
                      ) : null}
                    </button>
                  ))
                )}
              </div>
            </div>
          </nav>

          <div
            className={`mt-6 flex items-center border-t border-white/8 pt-5 ${
              railIconOnly ? "justify-center" : "gap-3 px-2"
            }`}
          >
            <Avatar className="h-9 w-9 border border-white/15">
              <AvatarFallback className="bg-white/10 text-xs font-semibold text-white">
                AM
              </AvatarFallback>
            </Avatar>
            <div className={railIconOnly ? "hidden" : ""}>
              <p className="text-sm font-medium">Alex Morgan</p>
              <p className="text-xs text-white/40">Local workspace</p>
            </div>
          </div>

          {!railIconOnly ? (
            <span
              role="separator"
              aria-orientation="vertical"
              title="Drag to resize sidebar"
              onPointerDown={onSidebarResizePointerDown}
              className="absolute right-0 top-0 hidden h-full w-1.5 cursor-ew-resize bg-transparent transition hover:bg-emerald-400/30 lg:block"
            />
          ) : null}
          {floatSidebar ? (
            <div
              role="separator"
              aria-label="Resize floating sidebar"
              title="Drag to resize"
              className="absolute bottom-0 right-0 z-10 h-6 w-6 cursor-nwse-resize touch-none"
              onPointerDown={onSidebarResizePointerDown}
            >
              <span className="absolute bottom-2 right-1.5 h-2.5 w-2.5 rounded-br-md border-b-2 border-r-2 border-white/30" />
            </div>
          ) : null}
        </aside>

        <div
          className={`flex min-w-0 flex-1 flex-col ${
            floatSidebar
              ? "glass-panel overflow-hidden rounded-[26px] shadow-[0_24px_70px_rgba(0,0,0,0.42)]"
              : ""
          }`}
        >
          <header className="border-b border-white/8 p-4 sm:px-7 sm:py-5">
            <AddressBar
              appearance={appearance}
              onAppearance={updateAppearance}
            />
          </header>

          <main className="min-h-0 flex-1 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24 lg:p-9">
            <header className="flex flex-wrap items-end gap-x-6 gap-y-3">
              <div className="min-w-0 shrink-0">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/45">
                  {panelSummary(panel)}
                </p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                  {panelTitle(panel)}
                </h1>
                <p className="mt-1 text-sm text-white/55">{today}</p>
              </div>
              <div className="w-full min-w-0 sm:w-auto sm:flex-1 sm:basis-72">
                <NewsTicker />
              </div>
            </header>

            <nav className="mt-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">
              {sidebarItems.map((item) => {
                const iconName = sidebarIcon(panel, item.id);
                const active = isSidebarActive(item.id);
                const pinned = isSidebarPinned(item.id);
                const isBoardTile =
                  panel === "apps" || panel === "ai" || panel === "system";
                const count = counts[item.id];
                return (
                  <button
                    key={`m-${panel}-${item.id}`}
                    type="button"
                    onClick={() => onSidebarItemClick(item.id)}
                    className={`relative flex shrink-0 items-center gap-2 rounded-2xl px-3 py-2 text-sm ${
                      active
                        ? "bg-emerald-400 text-emerald-950"
                        : pinned
                          ? "glass-subtle text-emerald-100 ring-1 ring-emerald-300/25"
                          : "glass-subtle text-white/80"
                    }`}
                  >
                    <DashIcon name={iconName} className="h-4 w-4" />
                    {item.label}
                    {isBoardTile && item.id !== "home" ? (
                      <span
                        aria-hidden="true"
                        className={`rounded-full p-0.5 ${
                          pinned ? "text-emerald-200" : "text-white/40"
                        }`}
                      >
                        {pinned ? (
                          <PanelLeftClose className="h-3 w-3" />
                        ) : (
                          <Plus className="h-3 w-3" />
                        )}
                      </span>
                    ) : null}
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

            {closedTiles.length > 0 ? (
              <div
                data-closed-dock-mobile="true"
                data-dock-in-flight={closedDockInFlight ? "true" : undefined}
                className={`mt-4 flex flex-wrap items-center gap-2 transition lg:hidden ${
                  closedDockPulse
                    ? "rounded-2xl bg-emerald-400/8 p-2"
                    : closedDockInFlight
                      ? "rounded-2xl bg-emerald-400/[0.04] p-2 ring-1 ring-emerald-300/40"
                      : ""
                }`}
              >
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/35">
                  Closed tiles
                </span>
                {closedTiles.length > 1 ? (
                  <button
                    type="button"
                    onClick={restoreAllClosedTiles}
                    className="liquid-btn glass-subtle rounded-full px-3 py-1.5 text-xs text-emerald-200 hover:bg-emerald-400/15"
                  >
                    Restore all
                  </button>
                ) : null}
                {closedTiles.map((tile) => (
                  <button
                    key={`m-closed-${tile.id}`}
                    type="button"
                    onClick={() => restoreClosedTile(tile.id)}
                    className="liquid-btn glass-subtle rounded-full px-3 py-1.5 text-xs text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    {tile.label} +
                  </button>
                ))}
              </div>
            ) : null}

            <div
              key={panel}
              className="board-slide mt-6 flex min-h-0 flex-1 flex-col lg:mt-8"
            >
              {renderPanelBody({
                panel,
                appView,
                aiView,
                appTiles: APPS,
                aiTiles: AI_TOOLS,
              })}
            </div>
          </main>
        </div>
      </div>

      <nav
        aria-label="Workspaces"
        className="liquid-bar fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-black/40 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl lg:hidden"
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
      <HfSpaceWindow />
      <HfChatWindow />
      <MediaWindow />
    </div>
  );
}

function sidebarIcon(panel: PanelId, id: string): DashIconName {
  switch (panel) {
    case "apps":
      return dashAppIcon(id);
    case "ai":
      return dashAiIcon(id);
    case "system":
      return dashSystemIcon(id);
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
}: {
  panel: PanelId;
  appView: AppId;
  aiView: AiToolId;
  appTiles: typeof APPS;
  aiTiles: typeof AI_TOOLS;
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
    case "system":
      return <SystemHome />;
    default:
      return assertNever(panel);
  }
}
