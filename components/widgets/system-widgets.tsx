"use client";

import { useMemo } from "react";
import { ChevronDown } from "lucide-react";
import { formatUptime } from "@/lib/mock-metrics";
import type { MetricsSnapshot, ProcessRow } from "@/lib/types";
import { assertNever } from "@/lib/types";
import { Meter } from "@/components/dashboard/meter";
import { Sparkline } from "@/components/charts/sparkline";
import { SpeedChart } from "@/components/charts/speed-chart";

type SystemWidgetType =
  | "cpu"
  | "gpu"
  | "ram"
  | "disk"
  | "network"
  | "processes"
  | "uptime";

function formatGb(value: number) {
  return value >= 1000 ? `${(value / 1000).toFixed(2)} TB` : `${value.toFixed(0)} GB`;
}

/**
 * Pick a percentage Y-domain that hugs the visible history instead of pinning
 * to 0–100. Without this, steady readings (e.g. RAM at ~50%) render as a flat
 * line because ±0.5% is sub-pixel on a 0–100 scale.
 */
function autoPercentDomain(
  data: number[],
  minSpan = 4
): [number, number] {
  if (data.length === 0) return [0, 100];
  const low = Math.min(...data);
  const high = Math.max(...data);
  const span = Math.max(high - low, minSpan);
  const mid = (low + high) / 2;
  const pad = span * 0.15;
  let lo = mid - span / 2 - pad;
  let hi = mid + span / 2 + pad;
  if (lo < 0) {
    hi += -lo;
    lo = 0;
  }
  if (hi > 100) {
    lo -= hi - 100;
    hi = 100;
  }
  return [Math.max(0, lo), Math.min(100, hi)];
}

function ProcessLines({
  rows,
  limit = 5,
  lead = "cpu",
}: {
  rows: ProcessRow[];
  limit?: number;
  lead?: "cpu" | "ram";
}) {
  return (
    <ul className="space-y-2">
      {rows.slice(0, limit).map((row) => (
        <li
          key={row.pid}
          className="flex items-center justify-between gap-3 text-sm"
        >
          <span className="min-w-0 truncate font-medium">
            {row.name}
            <span className="ml-1.5 text-[11px] font-normal text-white/40">
              #{row.pid}
            </span>
          </span>
          <span className="shrink-0 tabular-nums text-white/70">
            {lead === "ram"
              ? `${row.ram.toFixed(2)} GB · ${row.cpu.toFixed(1)}% CPU`
              : `${row.cpu.toFixed(1)}% · ${row.ram.toFixed(2)} GB`}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function SystemWidgetBody({
  type,
  metrics,
}: {
  type: SystemWidgetType;
  metrics: MetricsSnapshot;
}) {
  const topByMemory = useMemo(
    () => [...metrics.processes].sort((a, b) => b.ram - a.ram),
    [metrics.processes]
  );

  switch (type) {
    case "cpu":
      return (
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-2">
            <span className="text-3xl font-semibold tracking-tight">
              {metrics.cpu.toFixed(0)}%
            </span>
            <span className="text-xs text-white/70">
              {metrics.cpuFreq.toFixed(2)} GHz
              {metrics.cpuTemp !== null
                ? ` · ${metrics.cpuTemp.toFixed(0)}°C`
                : ""}
            </span>
          </div>
          <p
            className="truncate text-xs font-medium text-white/75"
            title={metrics.cpuName}
          >
            {metrics.cpuName}
          </p>
          <Meter value={metrics.cpu} />
          <Sparkline data={metrics.history} />
        </div>
      );
    case "gpu": {
      const gpu = metrics.gpu;
      const vramPct =
        gpu.memoryTotal > 0 ? (gpu.memoryUsed / gpu.memoryTotal) * 100 : 0;
      const hasThermals =
        gpu.temp !== null ||
        gpu.clock !== null ||
        gpu.power !== null ||
        gpu.fan !== null;
      return (
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-2">
            <span className="text-3xl font-semibold tracking-tight">
              {gpu.usage.toFixed(0)}%
            </span>
            <span className="text-xs text-white/70">GPU load</span>
          </div>
          <p
            className="truncate text-xs font-medium text-white/75"
            title={gpu.name}
          >
            {gpu.name}
          </p>
          <Meter value={gpu.usage} color="from-emerald-300 to-lime-400" />
          <Sparkline
            data={metrics.gpuHistory}
            color="#34d399"
            domain={autoPercentDomain(metrics.gpuHistory)}
          />
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="glass-subtle rounded-lg px-2.5 py-2">
              <p className="text-white/55">VRAM</p>
              <p className="mt-1 font-medium tabular-nums">
                {gpu.memoryUsed.toFixed(1)} / {gpu.memoryTotal} GB
              </p>
              <div className="mt-1.5">
                <Meter
                  value={vramPct}
                  color="from-emerald-300 to-teal-400"
                />
              </div>
            </div>
            <div className="glass-subtle rounded-lg px-2.5 py-2">
              <p className="text-white/55">Thermals</p>
              {hasThermals ? (
                <>
                  <p className="mt-1 font-medium tabular-nums">
                    {gpu.temp !== null ? `${gpu.temp.toFixed(0)}°C` : "—"}
                    {" · "}
                    {gpu.clock !== null ? `${gpu.clock.toFixed(0)} MHz` : "—"}
                  </p>
                  <p className="mt-1 text-[11px] text-white/45 tabular-nums">
                    {gpu.power !== null ? `${gpu.power.toFixed(0)} W` : "—"}
                    {" · "}
                    {gpu.fan !== null
                      ? `${gpu.fan.toFixed(0)} ${gpu.fanUnit === "percent" ? "%" : "RPM"}`
                      : "—"}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-[11px] leading-snug text-white/45">
                  Not exposed by {metrics.hostLabel ?? "this OS"}
                </p>
              )}
            </div>
          </div>
        </div>
      );
    }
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
              of {metrics.ramTotal} GB · {pct.toFixed(0)}%
            </span>
          </div>
          <Meter value={pct} color="from-violet-400 to-fuchsia-500" />
          <Sparkline
            data={metrics.ramHistory}
            color="#c084fc"
            domain={autoPercentDomain(metrics.ramHistory)}
          />
          <details className="group glass-subtle rounded-xl text-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-medium text-white/70 transition hover:text-white">
              Top processes by memory
              <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
            </summary>
            <div className="border-t border-white/8 px-3 py-2.5">
              <ProcessLines rows={topByMemory} limit={5} lead="ram" />
            </div>
          </details>
        </div>
      );
    }
    case "disk":
      return (
        <ul className="space-y-3">
          {metrics.drives.map((drive) => {
            const pct = (drive.used / drive.total) * 100;
            const free = drive.total - drive.used;
            return (
              <li key={drive.id} className="glass-subtle rounded-xl px-3 py-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium">
                    {drive.id}
                    <span className="ml-1.5 text-xs font-normal text-white/55">
                      {drive.label}
                    </span>
                  </span>
                  <span className="text-xs tabular-nums text-white/70">
                    {pct.toFixed(0)}% · {formatGb(free)} free
                  </span>
                </div>
                <div className="mt-2">
                  <Meter value={pct} color="from-sky-400 to-emerald-300" />
                </div>
                <p className="mt-1.5 text-[11px] tabular-nums text-white/50">
                  {formatGb(drive.used)} / {formatGb(drive.total)} ·{" "}
                  {drive.filesystem}
                </p>
              </li>
            );
          })}
        </ul>
      );
    case "network":
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="glass-subtle rounded-xl p-3">
              <p className="flex items-center gap-1.5 text-xs text-white/70">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Download
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {metrics.netDown.toFixed(1)}
                <span className="ml-1 text-xs text-white/70">Mb/s</span>
              </p>
            </div>
            <div className="glass-subtle rounded-xl p-3">
              <p className="flex items-center gap-1.5 text-xs text-white/70">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                Upload
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {metrics.netUp.toFixed(1)}
                <span className="ml-1 text-xs text-white/70">Mb/s</span>
              </p>
            </div>
          </div>
          <SpeedChart
            download={metrics.netDownHistory}
            upload={metrics.netUpHistory}
          />
        </div>
      );
    case "processes":
      return (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wide text-white/45">
            <span>Process · PID</span>
            <span>CPU · Memory</span>
          </div>
          <ProcessLines rows={metrics.processes} limit={10} />
        </div>
      );
    case "uptime":
      return (
        <div>
          <p className="text-3xl font-semibold tracking-tight">
            {formatUptime(metrics.uptimeSec)}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-white/70">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                metrics.live ? "bg-emerald-400" : "bg-amber-300"
              }`}
            />
            {metrics.live
              ? `${metrics.hostLabel ?? "Local host"} · live OS telemetry`
              : "Simulated host · live collector unavailable"}
          </p>
        </div>
      );
    default:
      return assertNever(type);
  }
}
