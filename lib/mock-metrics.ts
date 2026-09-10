import type { MetricsSnapshot, ProcessRow } from "@/lib/types";

const PROCESS_NAMES = [
  "node",
  "chrome",
  "cursor",
  "spotify",
  "explorer",
  "dwm",
  "powershell",
];

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function walk(prev: number, volatility: number, min: number, max: number) {
  return clamp(prev + (Math.random() - 0.48) * volatility, min, max);
}

export function createInitialMetrics(): MetricsSnapshot {
  return {
    cpu: 34,
    cpuFreq: 3.6,
    cpuTemp: 51,
    ramUsed: 9.4,
    ramTotal: 16,
    diskUsed: 412,
    diskTotal: 1024,
    netUp: 1.2,
    netDown: 8.4,
    uptimeSec: 60 * 60 * 14 + 42 * 60,
    processes: seedProcesses(),
    history: Array.from({ length: 24 }, () => 20 + Math.random() * 40),
  };
}

function seedProcesses(): ProcessRow[] {
  return PROCESS_NAMES.map((name) => ({
    name,
    cpu: Math.random() * 18,
    ram: 0.2 + Math.random() * 2.4,
  })).sort((a, b) => b.cpu - a.cpu);
}

export function nextMetrics(prev: MetricsSnapshot): MetricsSnapshot {
  const cpu = walk(prev.cpu, 8, 8, 96);
  const processes = prev.processes
    .map((row) => ({
      ...row,
      cpu: walk(row.cpu, 4, 0.2, 42),
      ram: walk(row.ram, 0.2, 0.1, 4.5),
    }))
    .sort((a, b) => b.cpu - a.cpu);

  return {
    cpu,
    cpuFreq: walk(prev.cpuFreq, 0.15, 2.4, 4.8),
    cpuTemp: walk(prev.cpuTemp, 1.6, 38, 86),
    ramUsed: walk(prev.ramUsed, 0.25, 4.2, 15.2),
    ramTotal: prev.ramTotal,
    diskUsed: prev.diskUsed,
    diskTotal: prev.diskTotal,
    netUp: walk(prev.netUp, 0.8, 0.1, 12),
    netDown: walk(prev.netDown, 2.2, 0.4, 48),
    uptimeSec: prev.uptimeSec + 1,
    processes,
    history: [...prev.history.slice(1), cpu],
  };
}

export function formatUptime(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}
