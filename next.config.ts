import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  // Host telemetry collectors are spawned at runtime by /api/system-metrics.
  outputFileTracingIncludes: {
    "/api/system-metrics": ["./scripts/system-telemetry.ps1", "./scripts/system-telemetry-portable.mjs"],
  },
};

initOpenNextCloudflareForDev();

export default nextConfig;
