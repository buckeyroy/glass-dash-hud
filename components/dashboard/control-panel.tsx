"use client";

import { useState } from "react";
import {
  Bell,
  Cpu,
  LayoutDashboard,
  Mail,
  MemoryStick,
  MessageSquare,
  Search,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useMetrics } from "@/hooks/use-metrics";
import { CommsWidgetBody } from "@/components/widgets/comms-widgets";
import type { WidgetType } from "@/lib/types";
import { assertNever } from "@/lib/types";

type View = "home" | "email" | "chat";

const NAV: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "home", label: "Home", icon: LayoutDashboard },
  { id: "email", label: "Email", icon: Mail },
  { id: "chat", label: "Chat", icon: MessageSquare },
];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function ControlPanel() {
  const metrics = useMetrics();
  const [view, setView] = useState<View>("home");
  const [query, setQuery] = useState("");
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());

  const showEmail = view === "home" || view === "email";
  const showChat = view === "home" || view === "chat";

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-3 py-6 sm:px-8">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,#3b1d6e_0%,transparent_42%),radial-gradient(circle_at_82%_12%,#0e7490_0%,transparent_38%),linear-gradient(165deg,#0a0714_0%,#0b1224_50%,#071820_100%)]" />
        <div className="absolute left-24 top-28 h-96 w-96 rounded-full bg-fuchsia-500/20 blur-[110px]" />
        <div className="absolute bottom-16 right-16 h-80 w-80 rounded-full bg-cyan-400/18 blur-[110px]" />
      </div>

      <div className="flex w-full max-w-[1180px] items-stretch gap-4">
        <aside className="glass hidden w-[72px] shrink-0 flex-col items-center justify-between rounded-[28px] py-6 lg:flex">
          <div className="flex flex-col items-center gap-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-400 text-sm font-bold text-slate-950">
              A
            </div>
            <nav className="flex flex-col gap-3">
              {NAV.map((item) => {
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl transition ${
                      active
                        ? "bg-orange-400 text-slate-950 shadow-[0_0_22px_rgba(251,146,60,0.35)]"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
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
                  placeholder="Search"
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

          <nav className="mt-5 flex gap-2 lg:hidden">
            {NAV.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm ${
                    active
                      ? "bg-orange-400 text-slate-950"
                      : "glass-subtle text-white/80"
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatChip
              icon={Cpu}
              label="CPU"
              value={`${metrics.cpu.toFixed(0)}%`}
              meta={`${metrics.cpuTemp.toFixed(0)}°C`}
            />
            <StatChip
              icon={MemoryStick}
              label="Memory"
              value={`${metrics.ramUsed.toFixed(1)} GB`}
              meta={`of ${metrics.ramTotal} GB`}
            />
            <StatChip
              icon={Mail}
              label="Unread"
              value="3"
              meta="Email"
            />
          </div>

          <section className="mt-8 grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-2">
            {showEmail ? (
              <AppCard
                type="email"
                title="Email"
                query={query}
                emptyLabel="No matching mail"
              />
            ) : null}
            {showChat ? (
              <AppCard
                type="chat"
                title="Chat"
                query={query}
                emptyLabel="No matching chats"
              />
            ) : null}
          </section>
        </main>
      </div>
    </div>
  );
}

function StatChip({
  icon: Icon,
  label,
  value,
  meta,
}: {
  icon: typeof Cpu;
  label: string;
  value: string;
  meta: string;
}) {
  return (
    <div className="glass-subtle flex items-center gap-3 rounded-2xl px-4 py-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/8">
        <Icon className="h-4 w-4 text-orange-300" />
      </div>
      <div>
        <p className="text-xs text-white/70">{label}</p>
        <p className="text-lg font-semibold leading-tight">{value}</p>
        <p className="text-xs text-white/65">{meta}</p>
      </div>
    </div>
  );
}

function AppCard({
  type,
  title,
  query,
  emptyLabel,
}: {
  type: WidgetType;
  title: string;
  query: string;
  emptyLabel: string;
}) {
  switch (type) {
    case "email":
    case "chat":
      break;
    case "cpu":
    case "ram":
    case "disk":
    case "network":
    case "processes":
    case "tasks":
    case "activity":
    case "uptime":
      throw new Error(`AppCard is only for email and chat, got ${type}`);
    default:
      return assertNever(type);
  }

  const filtered = filterRows(type, query);

  return (
    <article className="glass flex min-h-[280px] flex-col rounded-3xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        <span className="text-xs text-white/65">
          {type === "email" ? "Inbox" : "Active"}
        </span>
      </div>
      {filtered ? (
        <CommsWidgetBody type={type} />
      ) : (
        <p className="text-sm text-white/70">{emptyLabel}</p>
      )}
    </article>
  );
}

function filterRows(type: "email" | "chat", query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (type === "email") {
    return ["design", "sarah", "stripe", "invoice", "figma", "board"].some(
      (word) => word.includes(q) || q.includes(word)
    );
  }
  return ["product", "liam", "emma", "pr", "squad"].some(
    (word) => word.includes(q) || q.includes(word)
  );
}
