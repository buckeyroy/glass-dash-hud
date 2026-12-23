export type SystemView =
  | "home"
  | "cpu"
  | "gpu"
  | "ram"
  | "disk"
  | "network"
  | "processes"
  | "uptime";

export type SystemMonitorMeta = {
  id: Exclude<SystemView, "home">;
  label: string;
  blurb: string;
};

export const SYSTEM_MONITORS: SystemMonitorMeta[] = [
  { id: "cpu", label: "CPU", blurb: "Load, clock, and temperature" },
  { id: "gpu", label: "GPU", blurb: "Core load, VRAM, temp, and clock" },
  { id: "ram", label: "Memory", blurb: "RAM usage and top consumers" },
  { id: "disk", label: "Disk", blurb: "Per-drive storage" },
  { id: "network", label: "Network", blurb: "Download and upload" },
  { id: "processes", label: "Processes", blurb: "Top running processes" },
  { id: "uptime", label: "Uptime", blurb: "Session timer" },
];
