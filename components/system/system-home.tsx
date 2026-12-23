"use client";

import { useEffect, useMemo } from "react";
import { ExpandingBoard, type BoardCard } from "@/components/apps/expanding-board";
import { reportWidgetCount } from "@/components/widget-counts";
import { SystemWidgetBody } from "@/components/widgets/system-widgets";
import { useMetrics } from "@/hooks/use-metrics";
import { useWidgetOrder } from "@/hooks/use-widget-order";
import { BOARD_CONFIG } from "@/lib/boards";
import { SYSTEM_MONITORS, type SystemView } from "@/lib/system-monitors";
import { WIDGET_CATALOG } from "@/lib/widgets";

const SYSTEM_ACCENTS: Record<Exclude<SystemView, "home">, string> = {
  cpu: "#67e8f9",
  gpu: "#34d399",
  ram: "#c084fc",
  disk: "#4ade80",
  network: "#34d399",
  processes: "#fb7185",
  uptime: "#86efac",
};

function reportSystemCounts(metrics: ReturnType<typeof useMetrics>) {
  // The bridge is mounted once in ControlPanel; reporting lives here only.
  reportWidgetCount("cpu", Math.round(metrics.cpu));
  reportWidgetCount("gpu", Math.round(metrics.gpu.usage));
  reportWidgetCount(
    "ram",
    Math.round((metrics.ramUsed / metrics.ramTotal) * 100)
  );
  const diskUsed = metrics.drives.reduce((sum, drive) => sum + drive.used, 0);
  const diskTotal = metrics.drives.reduce((sum, drive) => sum + drive.total, 0);
  reportWidgetCount(
    "disk",
    diskTotal > 0 ? Math.round((diskUsed / diskTotal) * 100) : 0
  );
  reportWidgetCount("network", Math.round(metrics.netDown));
  reportWidgetCount("processes", metrics.processes.length);
  reportWidgetCount("uptime", Math.max(1, Math.floor(metrics.uptimeSec / 3600)));
}

export function SystemCountsBridge() {
  const metrics = useMetrics(1000);

  useEffect(() => {
    reportSystemCounts(metrics);
  }, [metrics]);

  return null;
}

export function SystemHome() {
  const metrics = useMetrics(1000);
  const allIds = useMemo(() => SYSTEM_MONITORS.map((monitor) => monitor.id), []);
  const { order, reorderPinned, unpin, unpinMany, restoreAll } =
    useWidgetOrder(
      BOARD_CONFIG.system.orderKey,
      allIds,
      BOARD_CONFIG.system.defaultPinned
    );

  const cards = useMemo<BoardCard[]>(() => {
    return SYSTEM_MONITORS.map((monitor) => ({
      id: monitor.id,
      title: WIDGET_CATALOG[monitor.id].title,
      kicker: monitor.blurb,
      accent: SYSTEM_ACCENTS[monitor.id],
      render: (_mode, refreshKey) => (
        <SystemWidgetBody
          key={refreshKey}
          type={monitor.id}
          metrics={metrics}
        />
      ),
    }));
  }, [metrics]);

  return (
    <ExpandingBoard
      cards={cards}
      sizesKey={BOARD_CONFIG.system.sizesKey}
      pinnedIds={order.pinned}
      unpinnedIds={order.unpinned}
      onReorderPinned={reorderPinned}
      onUnpin={unpin}
      onUnpinMany={unpinMany}
      onRestoreAll={restoreAll}
    />
  );
}
