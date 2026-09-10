"use client";

import { useEffect, useState } from "react";
import { createInitialMetrics, nextMetrics } from "@/lib/mock-metrics";
import type { MetricsSnapshot } from "@/lib/types";

export function useMetrics(intervalMs = 1000) {
  const [metrics, setMetrics] = useState<MetricsSnapshot>(createInitialMetrics);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ms = reduced ? intervalMs * 3 : intervalMs;
    const id = window.setInterval(() => {
      setMetrics((prev) => nextMetrics(prev));
    }, ms);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return metrics;
}
