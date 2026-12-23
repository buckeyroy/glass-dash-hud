"use client";

import { useEffect, useMemo } from "react";
import { ExpandingBoard, type BoardCard } from "@/components/apps/expanding-board";
import { reportWidgetCount } from "@/components/widget-counts";
import { SystemWidgetBody } from "@/components/widgets/system-widgets";
import { useMetrics } from "@/hooks/use-metrics";
import { useWidgetOrder } from "@/hooks/use-widget-order";
import { SYSTEM_MONITORS, type SystemView } from "@/lib/system-monitors";
import { WIDGET_CATALOG } from "@/lib/widgets";

const SYSTEM_ACCENTS: Record<Exclude<SystemView, "home">, string> = {
  cpu: "#67e8f9",
  ram: "#c084fc",
  disk: "#4ade80",
  network: "#34d399",
  processes: "#fb7185",
  uptime: "#86efac",
};

const DEFAULT_PINNED = ["cpu", "ram", "disk", "network"];

function reportSystemCounts(metrics: ReturnType<typeof useMetrics>) {
  reportWidgetCount("cpu", Math.round(metrics.cpu));
  reportWidgetCount(
    "ram",
    Math.round((metrics.ramUsed / metrics.ramTotal) * 100)
  );
  reportWidgetCount(
    "disk",
    Math.round((metrics.diskUsed / metrics.diskTotal) * 100)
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

export function SystemHome({
  focus,
  onFocus,
}: {
  focus: string | null;
  onFocus: (id: string | null) => void;
}) {
  const metrics = useMetrics(1000);
  const allIds = useMemo(() => SYSTEM_MONITORS.map((monitor) => monitor.id), []);
  const { order, reorderPinned, unpin } = useWidgetOrder(
    "apex-system-widgets-v1",
    allIds,
    DEFAULT_PINNED
  );

  useEffect(() => {
    reportSystemCounts(metrics);
  }, [metrics]);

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
      focus={focus}
      onFocus={onFocus}
      pinnedIds={order.pinned}
      unpinnedIds={order.unpinned}
      onReorderPinned={reorderPinned}
      onUnpin={unpin}
      secondaryLabel="More monitors"
    />
  );
}
