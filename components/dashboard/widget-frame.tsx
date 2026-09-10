"use client";

import { Minus, Pin, PinOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WIDGET_CATALOG } from "@/lib/widgets";
import type { MetricsSnapshot, WidgetInstance } from "@/lib/types";
import { SystemWidgetBody } from "@/components/widgets/system-widgets";
import { CommsWidgetBody } from "@/components/widgets/comms-widgets";
import { ActivityChart } from "@/components/charts/activity-chart";

export function WidgetFrame({
  widget,
  metrics,
  floating = false,
  onPin,
  onCollapse,
  onRemove,
}: {
  widget: WidgetInstance;
  metrics: MetricsSnapshot;
  floating?: boolean;
  onPin: () => void;
  onCollapse: () => void;
  onRemove: () => void;
}) {
  const meta = WIDGET_CATALOG[widget.type];

  return (
    <article
      className={`glass flex flex-col rounded-3xl p-4 ${
        floating ? "min-w-[280px] max-w-[340px] shadow-[0_20px_60px_rgba(0,0,0,0.45)]" : ""
      }`}
    >
      <header className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${meta.accent}`} />
          <h3 className="text-sm font-semibold">{meta.title}</h3>
          {widget.pinned ? (
            <span className="text-[10px] uppercase tracking-wide text-white/55">
              pinned
            </span>
          ) : (
            <span className="text-[10px] uppercase tracking-wide text-cyan-200/80">
              detached
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={widget.pinned ? "Unpin widget" : "Pin widget"}
            onClick={onPin}
            className="text-white/70 hover:bg-white/10 hover:text-white"
          >
            {widget.pinned ? <Pin /> : <PinOff />}
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={widget.collapsed ? "Expand widget" : "Collapse widget"}
            onClick={onCollapse}
            className="text-white/70 hover:bg-white/10 hover:text-white"
          >
            <Minus />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Remove widget"
            onClick={onRemove}
            className="text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X />
          </Button>
        </div>
      </header>
      {!widget.collapsed ? (
        <div className="min-h-0">
          {widget.type === "activity" ? (
            <ActivityChart />
          ) : (
            <>
              <SystemWidgetBody type={widget.type} metrics={metrics} />
              <CommsWidgetBody type={widget.type} />
            </>
          )}
        </div>
      ) : (
        <p className="text-xs text-white/70">Collapsed · click expand to restore</p>
      )}
    </article>
  );
}
