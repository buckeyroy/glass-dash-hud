"use client";

import { formatUptime } from "@/lib/mock-metrics";
import type { MetricsSnapshot } from "@/lib/types";
import { assertNever } from "@/lib/types";
import { Meter } from "@/components/dashboard/meter";
import { Sparkline } from "@/components/charts/sparkline";

type SystemWidgetType =
  | "cpu"
  | "ram"
  | "disk"
  | "network"
  | "processes"
  | "uptime";

export function SystemWidgetBody({
  type,
  metrics,
}: {
  type: SystemWidgetType;
  metrics: MetricsSnapshot;
}) {
  switch (type) {
    case "cpu":
      return (
        <div className="space-y-3">
          <div className="flex items-end justify-between">
            <span className="text-3xl font-semibold tracking-tight">
              {metrics.cpu.toFixed(0)}%
            </span>
            <span className="text-xs text-white/70">
              {metrics.cpuFreq.toFixed(2)} GHz · {metrics.cpuTemp.toFixed(0)}°C
            </span>
          </div>
          <Meter value={metrics.cpu} />
          <Sparkline data={metrics.history} />
        </div>
      );
    case "ram": {
      const pct = (metrics.ramUsed / metrics.ramTotal) * 100;
      return (
        <div className="space-y-3">
          <div className="flex items-end justify-between">
            <span className="text-3xl font-semibold tracking-tight">
              {metrics.ramUsed.toFixed(1)}
              <span className="ml-1 text-sm font-medium text-white/70">GB</span>
            </span>
            <span className="text-xs text-white/70">
              of {metrics.ramTotal} GB
            </span>
          </div>
          <Meter value={pct} color="from-violet-400 to-fuchsia-500" />
        </div>
      );
    }
    case "disk": {
      const pct = (metrics.diskUsed / metrics.diskTotal) * 100;
      return (
        <div className="space-y-3">
          <div className="flex items-end justify-between">
            <span className="text-3xl font-semibold tracking-tight">
              {pct.toFixed(0)}%
            </span>
            <span className="text-xs text-white/70">
              {metrics.diskUsed} / {metrics.diskTotal} GB
            </span>
          </div>
          <Meter value={pct} color="from-sky-400 to-emerald-300" />
        </div>
      );
    }
    case "network":
      return (
        <div className="grid grid-cols-2 gap-3">
          <div className="glass-subtle rounded-xl p-3">
            <p className="text-xs text-white/70">Download</p>
            <p className="mt-1 text-xl font-semibold">
              {metrics.netDown.toFixed(1)}
              <span className="ml-1 text-xs text-white/70">Mb/s</span>
            </p>
          </div>
          <div className="glass-subtle rounded-xl p-3">
            <p className="text-xs text-white/70">Upload</p>
            <p className="mt-1 text-xl font-semibold">
              {metrics.netUp.toFixed(1)}
              <span className="ml-1 text-xs text-white/70">Mb/s</span>
            </p>
          </div>
        </div>
      );
    case "processes":
      return (
        <ul className="space-y-2">
          {metrics.processes.slice(0, 5).map((row) => (
            <li
              key={row.name}
              className="flex items-center justify-between text-sm"
            >
              <span className="font-medium">{row.name}</span>
              <span className="text-white/70">
                {row.cpu.toFixed(1)}% · {row.ram.toFixed(1)} GB
              </span>
            </li>
          ))}
        </ul>
      );
    case "uptime":
      return (
        <div>
          <p className="text-3xl font-semibold tracking-tight">
            {formatUptime(metrics.uptimeSec)}
          </p>
          <p className="mt-2 text-sm text-white/70">
            Mock local host · USB/RAM-style session
          </p>
        </div>
      );
    default:
      return assertNever(type);
  }
}
