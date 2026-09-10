export type BoardId = "overview" | "system";

export type WidgetType =
  | "cpu"
  | "ram"
  | "disk"
  | "network"
  | "processes"
  | "email"
  | "chat"
  | "tasks"
  | "activity"
  | "uptime";

export type WidgetInstance = {
  id: string;
  type: WidgetType;
  board: BoardId;
  pinned: boolean;
  collapsed: boolean;
  removed: boolean;
};

export type ProcessRow = {
  name: string;
  cpu: number;
  ram: number;
};

export type MetricsSnapshot = {
  cpu: number;
  cpuFreq: number;
  cpuTemp: number;
  ramUsed: number;
  ramTotal: number;
  diskUsed: number;
  diskTotal: number;
  netUp: number;
  netDown: number;
  uptimeSec: number;
  processes: ProcessRow[];
  history: number[];
};

export function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${String(value)}`);
}
