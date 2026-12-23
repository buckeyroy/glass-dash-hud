export type WidgetType =
  | "cpu"
  | "ram"
  | "gpu"
  | "disk"
  | "network"
  | "processes"
  | "uptime";

export type ProcessRow = {
  pid: number;
  name: string;
  cpu: number;
  ram: number;
};

export type DriveRow = {
  id: string;
  label: string;
  filesystem: string;
  used: number;
  total: number;
};

export type GpuMetrics = {
  name: string;
  usage: number;
  memoryUsed: number;
  memoryTotal: number;
  /** Null when the local collector/OS does not expose the sensor. */
  temp: number | null;
  clock: number | null;
  power: number | null;
  fan: number | null;
  /** Unit for the fan reading ("rpm" or "%"). */
  fanUnit?: "rpm" | "percent";
};

export type MetricsSnapshot = {
  /** True when the values came from the local OS telemetry collector. */
  live?: boolean;
  hostLabel?: string;
  cpuName: string;
  cpu: number;
  cpuFreq: number;
  cpuTemp: number | null;
  ramUsed: number;
  ramTotal: number;
  gpu: GpuMetrics;
  drives: DriveRow[];
  netUp: number;
  netDown: number;
  uptimeSec: number;
  processes: ProcessRow[];
  history: number[];
  ramHistory: number[];
  gpuHistory: number[];
  netDownHistory: number[];
  netUpHistory: number[];
};

export function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${String(value)}`);
}
