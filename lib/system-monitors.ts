export type SystemView =
  | "home"
  | "cpu"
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
  { id: "ram", label: "Memory", blurb: "Used and free RAM" },
  { id: "disk", label: "Disk", blurb: "Storage used" },
  { id: "network", label: "Network", blurb: "Download and upload" },
  { id: "processes", label: "Processes", blurb: "Top running processes" },
  { id: "uptime", label: "Uptime", blurb: "Session timer" },
];
