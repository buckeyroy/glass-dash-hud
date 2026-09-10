import type { BoardId, WidgetInstance, WidgetType } from "@/lib/types";

export const WIDGET_CATALOG: Record<
  WidgetType,
  { title: string; accent: string; defaultBoard: BoardId }
> = {
  cpu: { title: "CPU", accent: "bg-cyan-400", defaultBoard: "system" },
  ram: { title: "Memory", accent: "bg-violet-400", defaultBoard: "system" },
  disk: { title: "Disk", accent: "bg-emerald-400", defaultBoard: "system" },
  network: { title: "Network", accent: "bg-emerald-400", defaultBoard: "system" },
  processes: {
    title: "Top processes",
    accent: "bg-rose-400",
    defaultBoard: "system",
  },
  email: { title: "Email", accent: "bg-sky-400", defaultBoard: "overview" },
  chat: { title: "Chat", accent: "bg-lime-400", defaultBoard: "overview" },
  tasks: { title: "Tasks", accent: "bg-fuchsia-400", defaultBoard: "overview" },
  activity: {
    title: "Activity",
    accent: "bg-cyan-300",
    defaultBoard: "overview",
  },
  uptime: { title: "Uptime", accent: "bg-emerald-300", defaultBoard: "system" },
};

export const INITIAL_WIDGETS: WidgetInstance[] = [
  { id: "w-email", type: "email", board: "overview", pinned: true, collapsed: false, removed: false },
  { id: "w-chat", type: "chat", board: "overview", pinned: true, collapsed: false, removed: false },
  { id: "w-tasks", type: "tasks", board: "overview", pinned: false, collapsed: false, removed: false },
  { id: "w-activity", type: "activity", board: "overview", pinned: true, collapsed: false, removed: false },
  { id: "w-cpu", type: "cpu", board: "system", pinned: true, collapsed: false, removed: false },
  { id: "w-ram", type: "ram", board: "system", pinned: true, collapsed: false, removed: false },
  { id: "w-disk", type: "disk", board: "system", pinned: true, collapsed: false, removed: false },
  { id: "w-net", type: "network", board: "system", pinned: true, collapsed: false, removed: false },
  { id: "w-proc", type: "processes", board: "system", pinned: false, collapsed: false, removed: false },
  { id: "w-up", type: "uptime", board: "system", pinned: true, collapsed: false, removed: false },
];
