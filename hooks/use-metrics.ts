"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createInitialMetrics, nextMetrics } from "@/lib/mock-metrics";
import type { MetricsSnapshot } from "@/lib/types";

type SystemMetricsResponse = {
  available: boolean;
  reason?: string;
  starting?: boolean;
  metrics?: MetricsSnapshot;
};

type MetricsSource = "live" | "simulated";

type MetricsStore = {
  current: MetricsSnapshot;
  listeners: Set<() => void>;
  timer: number | null;
  polling: boolean;
  source: MetricsSource;
  unsupported: boolean;
  firstBootAt: number;
  lastRequestAt: number;
  inFlight: boolean;
  intervalMs: number;
};

/**
 * One shared telemetry store for every System workspace consumer.
 *
 * The store polls `/api/system-metrics` (backed by the local OS collector:
 * PowerShell on Windows, portable Node on macOS/Linux) and keeps the last
 * live reading. When the collector is unavailable it falls back to simulated
 * telemetry; the `live` flag on the snapshot lets widgets show which source
 * is active.
 */
let store: MetricsStore | null = null;

function getStore(): MetricsStore {
  if (!store) {
    store = {
      current: createInitialMetrics(),
      listeners: new Set(),
      timer: null,
      polling: false,
      source: "simulated",
      unsupported: false,
      firstBootAt: Date.now(),
      lastRequestAt: 0,
      inFlight: false,
      intervalMs: 1000,
    };
  }
  return store;
}

function publish(s: MetricsStore, next: MetricsSnapshot) {
  if (next === s.current) return;
  s.current = next;
  s.listeners.forEach((listener) => listener());
}

function mergeSnapshot(
  prev: MetricsSnapshot,
  incoming: MetricsSnapshot
): MetricsSnapshot {
  const history = incoming.history?.length
    ? incoming.history
    : [...prev.history.slice(1), incoming.cpu];
  const ramPct =
    incoming.ramTotal > 0 ? (incoming.ramUsed / incoming.ramTotal) * 100 : 0;
  const ramHistory = incoming.ramHistory?.length
    ? incoming.ramHistory
    : [...prev.ramHistory.slice(1), ramPct];
  const gpuHistory = incoming.gpuHistory?.length
    ? incoming.gpuHistory
    : [...prev.gpuHistory.slice(1), incoming.gpu.usage];
  const netDownHistory = incoming.netDownHistory?.length
    ? incoming.netDownHistory
    : [...prev.netDownHistory.slice(1), incoming.netDown];
  const netUpHistory = incoming.netUpHistory?.length
    ? incoming.netUpHistory
    : [...prev.netUpHistory.slice(1), incoming.netUp];

  return {
    ...incoming,
    live: true,
    history,
    ramHistory,
    gpuHistory,
    netDownHistory,
    netUpHistory,
  };
}

const COLLECTOR_BOOT_TIMEOUT_MS = 12000;

function schedule(s: MetricsStore) {
  if (s.timer !== null) return;
  s.timer = window.setInterval(() => tick(s), s.intervalMs);
}

function tick(s: MetricsStore) {
  if (s.listeners.size === 0) {
    if (s.timer !== null) {
      window.clearInterval(s.timer);
      s.timer = null;
    }
    return;
  }

  if (s.unsupported) {
    publish(s, nextMetrics(s.current));
    return;
  }

  if (s.source === "live") {
    void poll(s);
    return;
  }

  // No live snapshot yet: keep the simulated fallback moving between polls.
  publish(s, s.current.live ? s.current : nextMetrics(s.current));
  void poll(s);
}

async function poll(s: MetricsStore) {
  if (s.inFlight) return;
  const now = Date.now();
  if (now - s.lastRequestAt < s.intervalMs * 0.75) return;
  s.lastRequestAt = now;
  s.inFlight = true;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch("/api/system-metrics", {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) return;
    const payload = (await response.json()) as SystemMetricsResponse;
    if (s.listeners.size === 0) return;

    if (payload.available && payload.metrics) {
      const metrics = payload.metrics;
      s.source = "live";
      s.firstBootAt = Date.now();
      publish(s, mergeSnapshot(s.current, metrics));
      return;
    }

    if (payload.reason === "unsupported") {
      s.unsupported = true;
      s.source = "simulated";
      return;
    }

    // Collector still warming up; only fall back to simulated after the boot
    // timeout so a slow start doesn't flip the source prematurely.
    if (now - s.firstBootAt > COLLECTOR_BOOT_TIMEOUT_MS) {
      s.source = "simulated";
    }
  } catch {
    // Keep the current source; transient errors shouldn't thrash the UI.
  } finally {
    window.clearTimeout(timeout);
    s.inFlight = false;
  }
}

function subscribe(onStoreChange: () => void) {
  const s = getStore();
  s.listeners.add(onStoreChange);
  if (s.listeners.size === 1) {
    s.firstBootAt = Date.now();
    schedule(s);
    void poll(s);
  }
  return () => {
    s.listeners.delete(onStoreChange);
  };
}

function getSnapshot() {
  return getStore().current;
}

let serverSnapshot: MetricsSnapshot | null = null;
function getServerSnapshot() {
  if (!serverSnapshot) serverSnapshot = createInitialMetrics();
  return serverSnapshot;
}

export function useMetrics(_intervalMs = 1000) {
  void _intervalMs;
  useEffect(() => {
    const s = getStore();
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const desired = reduced ? 3000 : 1000;
    if (s.intervalMs !== desired) {
      s.intervalMs = desired;
      if (s.timer !== null) {
        window.clearInterval(s.timer);
        s.timer = null;
      }
      if (s.listeners.size > 0) schedule(s);
    }
  }, [_intervalMs]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
