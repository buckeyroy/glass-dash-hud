import type { WidgetType } from "@/lib/types";

export const WIDGET_CATALOG: Record<
  WidgetType,
  { title: string; accent: string }
> = {
  cpu: { title: "CPU", accent: "bg-cyan-400" },
  gpu: { title: "GPU", accent: "bg-emerald-400" },
  ram: { title: "Memory", accent: "bg-violet-400" },
  disk: { title: "Disk", accent: "bg-emerald-400" },
  network: { title: "Network", accent: "bg-emerald-400" },
  processes: { title: "Top processes", accent: "bg-rose-400" },
  uptime: { title: "Uptime", accent: "bg-emerald-300" },
};
