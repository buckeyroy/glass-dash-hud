"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { AppShell } from "@/components/apps/shared";
import { reportWidgetCount } from "@/components/widget-counts";
import {
  STREAMING_SERVICES,
  type StreamingService,
} from "@/lib/streaming";

function ServiceSwitch({
  active,
  onSelect,
}: {
  active: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Streaming services">
      {STREAMING_SERVICES.map((service) => {
        const selected = service.id === active;
        return (
          <button
            key={service.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(service.id)}
            className="liquid-btn flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition"
            style={
              selected
                ? {
                    backgroundColor: service.accent,
                    borderColor: service.accent,
                    color: "#fff",
                  }
                : {
                    backgroundColor: "rgba(255,255,255,0.06)",
                    borderColor: "rgba(255,255,255,0.12)",
                    color: "rgba(255,255,255,0.72)",
                  }
            }
          >
            <span
              aria-hidden
              className="flex h-4 w-4 items-center justify-center rounded-[5px] text-[10px] font-bold"
              style={{
                backgroundColor: selected ? "rgba(255,255,255,0.22)" : service.accent,
                color: "#fff",
              }}
            >
              {service.monogram}
            </span>
            {service.name}
          </button>
        );
      })}
    </div>
  );
}

function ServiceHero({
  service,
  compact,
}: {
  service: StreamingService;
  compact: boolean;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/10 p-4"
      style={{
        backgroundImage: `linear-gradient(135deg, ${service.gradient[0]}, ${service.gradient[1]})`,
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-white/70">
            Now streaming
          </p>
          <h3 className="mt-1 truncate text-xl font-semibold text-white drop-shadow">
            {service.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-white/80">
            {service.tagline}
          </p>
        </div>
        <span
          aria-hidden
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-lg font-bold text-white ring-1 ring-white/30"
        >
          {service.monogram}
        </span>
      </div>
      <a
        href={service.home}
        target="_blank"
        rel="noreferrer"
        className="liquid-btn mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-white/90"
      >
        <Play className="h-3.5 w-3.5 fill-current" />
        Open {service.name}
      </a>
      {compact ? null : (
        <span
          aria-hidden
          className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10 blur-2xl"
        />
      )}
    </div>
  );
}

export function StreamingList({ compact = false }: { compact?: boolean }) {
  const [activeId, setActiveId] = useState(STREAMING_SERVICES[0].id);
  const service =
    STREAMING_SERVICES.find((item) => item.id === activeId) ??
    STREAMING_SERVICES[0];

  useEffect(() => {
    reportWidgetCount("streaming", STREAMING_SERVICES.length);
  }, []);

  const links = compact ? service.links.slice(0, 4) : service.links;

  return (
    <div className="space-y-4">
      <ServiceSwitch active={activeId} onSelect={setActiveId} />
      <ServiceHero service={service} compact={compact} />
      <ul
        className={
          compact
            ? "grid grid-cols-2 gap-2"
            : "grid grid-cols-2 gap-2.5 sm:grid-cols-3"
        }
      >
        {links.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="liquid-btn glass-subtle flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm transition hover:bg-white/10"
            >
              <span className="truncate">{link.label}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-white/45" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StreamingApp() {
  return (
    <AppShell
      title="Streaming"
      meta={`${STREAMING_SERVICES.length} services · switch and launch`}
    >
      <StreamingList />
    </AppShell>
  );
}
