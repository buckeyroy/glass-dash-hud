"use client";

import {
  Activity,
  Cpu,
  LayoutDashboard,
  Mail,
  MessageSquare,
  Plus,
  Search,
  Bell,
  CheckSquare,
  Layers,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMetrics } from "@/hooks/use-metrics";
import { useWorkspace } from "@/hooks/use-workspace";
import { WidgetFrame } from "@/components/dashboard/widget-frame";
import { WIDGET_CATALOG } from "@/lib/widgets";
import type { BoardId, WidgetType } from "@/lib/types";
import { assertNever } from "@/lib/types";

const NAV: { id: BoardId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "system", label: "System", icon: Cpu },
];

const ADDABLE: WidgetType[] = [
  "cpu",
  "ram",
  "disk",
  "network",
  "processes",
  "email",
  "chat",
  "tasks",
  "activity",
  "uptime",
];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function boardTitle(board: BoardId) {
  switch (board) {
    case "overview":
      return "Front board";
    case "system":
      return "System board";
    default:
      return assertNever(board);
  }
}

export function ControlPanel() {
  const metrics = useMetrics();
  const workspace = useWorkspace();
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());

  const openTasks = 2;
  const empty = workspace.docked.length === 0 && workspace.floating.length === 0;

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-3 py-4 sm:px-6">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,#3b1d6e_0%,transparent_45%),radial-gradient(circle_at_80%_10%,#0e7490_0%,transparent_40%),linear-gradient(160deg,#12081f_0%,#0b1224_55%,#062033_100%)]" />
        <div className="absolute left-16 top-24 h-80 w-80 rounded-full bg-fuchsia-500/25 blur-[90px]" />
        <div className="absolute bottom-10 right-10 h-72 w-72 rounded-full bg-cyan-400/20 blur-[90px]" />
      </div>

      <div className="glass-strong flex h-[min(900px,calc(100vh-32px))] w-full max-w-[1440px] overflow-hidden rounded-[32px]">
        <aside className="hidden w-[88px] shrink-0 flex-col items-center justify-between border-r border-white/10 py-6 lg:flex">
          <div className="flex flex-col items-center gap-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-400/20 text-sm font-bold text-cyan-100">
              A
            </div>
            <nav className="flex flex-col gap-2">
              {NAV.map((item) => {
                const active = workspace.board === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => workspace.setBoard(item.id)}
                    className={`flex h-12 w-12 flex-col items-center justify-center rounded-2xl text-[10px] transition ${
                      active
                        ? "bg-cyan-400/20 text-cyan-100 shadow-[0_0_20px_rgba(34,211,238,0.25)]"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                    aria-current={active ? "page" : undefined}
                  >
                    <item.icon className="mb-0.5 h-4 w-4" />
                    {item.label === "Overview" ? "Home" : "Sys"}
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

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-6">
            <div>
              <p className="text-lg font-semibold">
                {greeting()}, Alex
              </p>
              <p className="text-sm text-white/70">
                {today} · {openTasks} tasks remaining · {boardTitle(workspace.board)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="glass-subtle flex h-10 w-[180px] items-center gap-2 rounded-full px-3 sm:w-[220px]">
                <Search className="h-4 w-4 text-white/70" />
                <Input
                  value={workspace.query}
                  onChange={(event) => workspace.setQuery(event.target.value)}
                  placeholder="Filter widgets..."
                  className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="relative text-white/80 hover:bg-white/10"
                aria-label="Notifications"
              >
                <Bell />
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-400" />
              </Button>
              <div className="flex rounded-full bg-white/8 p-1">
                {NAV.map((item) => (
                  <Button
                    key={item.id}
                    size="sm"
                    variant={workspace.board === item.id ? "default" : "ghost"}
                    className={
                      workspace.board === item.id
                        ? "rounded-full bg-cyan-400/30 text-white hover:bg-cyan-400/40"
                        : "rounded-full text-white/70 hover:bg-white/10 hover:text-white"
                    }
                    onClick={() => workspace.setBoard(item.id)}
                  >
                    <item.icon />
                    {item.label}
                  </Button>
                ))}
              </div>
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <section className="relative min-w-0 flex-1 overflow-auto p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm text-white/70">
                  <Layers className="h-4 w-4" />
                  Slide the front board away to reach system monitors.
                </div>
                <div className="flex flex-wrap gap-1">
                  {ADDABLE.map((type) => (
                    <Button
                      key={type}
                      size="xs"
                      variant="ghost"
                      className="text-white/70 hover:bg-white/10 hover:text-white"
                      onClick={() => workspace.addWidget(type)}
                    >
                      <Plus />
                      {WIDGET_CATALOG[type].title}
                    </Button>
                  ))}
                </div>
              </div>

              <div
                key={workspace.board}
                className="board-slide grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
              >
                {workspace.docked.map((widget) => (
                  <WidgetFrame
                    key={widget.id}
                    widget={widget}
                    metrics={metrics}
                    onPin={() => workspace.togglePin(widget.id)}
                    onCollapse={() => workspace.toggleCollapse(widget.id)}
                    onRemove={() => workspace.removeWidget(widget.id)}
                  />
                ))}
              </div>

              {empty ? (
                <div className="glass mt-4 rounded-3xl p-8 text-center">
                  <p className="font-semibold">No widgets on this board</p>
                  <p className="mt-1 text-sm text-white/70">
                    {workspace.query
                      ? "Nothing matches that filter."
                      : "Restore a removed widget or add one from the catalog above."}
                  </p>
                  {workspace.removedOnBoard.length > 0 ? (
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      {workspace.removedOnBoard.map((widget) => (
                        <Button
                          key={widget.id}
                          size="sm"
                          variant="secondary"
                          onClick={() => workspace.restoreWidget(widget.id)}
                        >
                          Restore {WIDGET_CATALOG[widget.type].title}
                        </Button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {workspace.floating.length > 0 ? (
                <div className="pointer-events-none absolute inset-x-4 bottom-4 top-24 hidden md:block">
                  <div className="pointer-events-auto ml-auto flex max-w-md flex-col gap-3">
                    {workspace.floating.map((widget) => (
                      <WidgetFrame
                        key={widget.id}
                        widget={widget}
                        metrics={metrics}
                        floating
                        onPin={() => workspace.togglePin(widget.id)}
                        onCollapse={() => workspace.toggleCollapse(widget.id)}
                        onRemove={() => workspace.removeWidget(widget.id)}
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              {workspace.floating.length > 0 ? (
                <div className="mt-4 space-y-3 md:hidden">
                  <p className="text-xs uppercase tracking-wide text-white/55">
                    Detached
                  </p>
                  {workspace.floating.map((widget) => (
                    <WidgetFrame
                      key={`m-${widget.id}`}
                      widget={widget}
                      metrics={metrics}
                      floating
                      onPin={() => workspace.togglePin(widget.id)}
                      onCollapse={() => workspace.toggleCollapse(widget.id)}
                      onRemove={() => workspace.removeWidget(widget.id)}
                    />
                  ))}
                </div>
              ) : null}
            </section>

            <aside className="w-full shrink-0 border-t border-white/10 p-4 lg:w-[280px] lg:border-l lg:border-t-0 lg:p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Live feed</h2>
                <Badge variant="outline" className="border-white/15 text-white/80">
                  mock bus
                </Badge>
              </div>
              <div className="space-y-3">
                <FeedRow
                  icon={Activity}
                  title={`CPU ${metrics.cpu.toFixed(0)}%`}
                  meta={`${metrics.cpuTemp.toFixed(0)}°C`}
                />
                <FeedRow
                  icon={Mail}
                  title="3 unread on Email board"
                  meta="Design team"
                />
                <FeedRow
                  icon={MessageSquare}
                  title="Product squad is active"
                  meta="2m"
                />
                <FeedRow
                  icon={CheckSquare}
                  title={`${openTasks} open tasks`}
                  meta="Due today"
                />
              </div>
              <p className="mt-6 text-xs leading-relaxed text-white/65">
                Widgets talk to a mock localhost adapter. Swap this later for a
                Windows service WebSocket without changing the glass shell.
              </p>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}

function FeedRow({
  icon: Icon,
  title,
  meta,
}: {
  icon: typeof Activity;
  title: string;
  meta: string;
}) {
  return (
    <div className="glass-subtle flex items-start gap-3 rounded-2xl p-3">
      <Icon className="mt-0.5 h-4 w-4 text-cyan-200" />
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-white/70">{meta}</p>
      </div>
    </div>
  );
}
