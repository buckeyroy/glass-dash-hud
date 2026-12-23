import type { DriveRow, MetricsSnapshot, ProcessRow } from "@/lib/types";

const CPU_NAME = "11th Gen Intel(R) Core(TM) i7-11700K";
const GPU_NAME = "AMD Radeon RX 6900 XT";

const DRIVES: DriveRow[] = [
  { id: "C:", label: "Local Disk", filesystem: "NTFS", used: 718.4, total: 930.3 },
  { id: "D:", label: "Data", filesystem: "NTFS", used: 694.5, total: 931.5 },
];

const PROCESS_SEEDS: ProcessRow[] = [
  { pid: 4820, name: "chrome", cpu: 7.4, ram: 2.8 },
  { pid: 6124, name: "cursor", cpu: 4.6, ram: 1.9 },
  { pid: 7348, name: "node", cpu: 8.2, ram: 1.4 },
  { pid: 1520, name: "dwm", cpu: 3.1, ram: 0.9 },
  { pid: 2040, name: "explorer", cpu: 1.2, ram: 0.6 },
  { pid: 3860, name: "spotify", cpu: 2.3, ram: 1.1 },
  { pid: 4412, name: "discord", cpu: 1.8, ram: 0.8 },
  { pid: 5216, name: "msedge", cpu: 3.6, ram: 1.3 },
  { pid: 5920, name: "steam", cpu: 1.1, ram: 0.7 },
  { pid: 3184, name: "dropbox", cpu: 0.4, ram: 0.5 },
  { pid: 6620, name: "whatsapp", cpu: 0.6, ram: 0.4 },
  { pid: 2804, name: "powershell", cpu: 1.5, ram: 0.3 },
  { pid: 1944, name: "searchhost", cpu: 0.2, ram: 0.2 },
  { pid: 8140, name: "code", cpu: 2.9, ram: 1.6 },
];

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function walk(prev: number, volatility: number, min: number, max: number) {
  return clamp(prev + (Math.random() - 0.48) * volatility, min, max);
}

export function createInitialMetrics(): MetricsSnapshot {
  const ramUsed = 9.4;
  const ramTotal = 16;
  const gpuUsage = 24;

  return {
    live: false,
    hostLabel: "Simulated host",
    cpuName: CPU_NAME,
    cpu: 34,
    cpuFreq: 3.6,
    cpuTemp: 51,
    ramUsed,
    ramTotal,
    gpu: {
      name: GPU_NAME,
      usage: gpuUsage,
      memoryUsed: 4.8,
      memoryTotal: 16,
      temp: 49,
      clock: 1850,
      power: 86,
      fan: 940,
    },
    drives: DRIVES,
    netUp: 1.2,
    netDown: 8.4,
    uptimeSec: 60 * 60 * 14 + 42 * 60,
    processes: seedProcesses(),
    history: Array.from({ length: 24 }, () => 20 + Math.random() * 40),
    ramHistory: Array.from(
      { length: 24 },
      () => (ramUsed / ramTotal) * 100 + (Math.random() - 0.5) * 7
    ),
    gpuHistory: Array.from(
      { length: 24 },
      () => gpuUsage + (Math.random() - 0.5) * 16
    ),
    netDownHistory: Array.from(
      { length: 24 },
      () => 3 + Math.random() * 18
    ),
    netUpHistory: Array.from(
      { length: 24 },
      () => 0.4 + Math.random() * 3.5
    ),
  };
}

function seedProcesses(): ProcessRow[] {
  return PROCESS_SEEDS.map((seed) => ({
    ...seed,
    cpu: clamp(seed.cpu + (Math.random() - 0.5) * 4, 0.2, 42),
    ram: clamp(seed.ram + (Math.random() - 0.5) * 0.3, 0.1, 4.5),
  })).sort((a, b) => b.cpu - a.cpu);
}

export function nextMetrics(prev: MetricsSnapshot): MetricsSnapshot {
  const cpu = walk(prev.cpu, 8, 8, 96);
  const ramUsed = walk(prev.ramUsed, 0.25, 4.2, prev.ramTotal - 0.8);
  const ramPct = (ramUsed / prev.ramTotal) * 100;
  const gpuUsage = walk(prev.gpu.usage, 7, 0, 98);
  const netUp = walk(prev.netUp, 0.8, 0.1, 12);
  const netDown = walk(prev.netDown, 2.2, 0.4, 48);
  const processes = prev.processes
    .map((row) => ({
      ...row,
      cpu: walk(row.cpu, 4, 0.2, 42),
      ram: walk(row.ram, 0.2, 0.1, 4.5),
    }))
    .sort((a, b) => b.cpu - a.cpu);

  return {
    live: prev.live,
    hostLabel: prev.hostLabel,
    cpuName: prev.cpuName,
    cpu,
    cpuFreq: walk(prev.cpuFreq, 0.15, 2.4, 4.8),
    cpuTemp: walk(prev.cpuTemp ?? 51, 1.6, 38, 86),
    ramUsed,
    ramTotal: prev.ramTotal,
    gpu: {
      ...prev.gpu,
      usage: gpuUsage,
      memoryUsed: walk(prev.gpu.memoryUsed, 0.18, 0.4, prev.gpu.memoryTotal - 0.4),
      temp: walk(prev.gpu.temp ?? 49, 1.4, 34, 86),
      clock: walk(prev.gpu.clock ?? 1850, 40, 800, 2650),
      power: walk(prev.gpu.power ?? 86, 10, 20, 320),
      fan: walk(prev.gpu.fan ?? 940, 35, 0, 2200),
    },
    drives: prev.drives,
    netUp,
    netDown,
    uptimeSec: prev.uptimeSec + 1,
    processes,
    history: [...prev.history.slice(1), cpu],
    ramHistory: [...prev.ramHistory.slice(1), ramPct],
    gpuHistory: [...prev.gpuHistory.slice(1), gpuUsage],
    netDownHistory: [...prev.netDownHistory.slice(1), netDown],
    netUpHistory: [...prev.netUpHistory.slice(1), netUp],
  };
}

export function formatUptime(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}
