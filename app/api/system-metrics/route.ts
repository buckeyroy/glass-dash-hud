import { NextResponse } from "next/server";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { MetricsSnapshot } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SNAPSHOT_MAX_AGE_MS = 5000;
const COLLECTOR_START_TIMEOUT_MS = 15000;
const NO_STORE = { "Cache-Control": "no-store" };

type CollectorState = {
  child: ChildProcess | null;
  startedAt: number;
  snapshotPath: string;
};

type SnapshotFile = {
  available?: boolean;
  metrics?: MetricsSnapshot;
};

function getState(): CollectorState {
  const scope = globalThis as typeof globalThis & {
    __hudSystemMetrics?: CollectorState;
  };
  if (!scope.__hudSystemMetrics) {
    scope.__hudSystemMetrics = {
      child: null,
      startedAt: 0,
      snapshotPath: path.join(
        os.tmpdir(),
        `hud-dash-telemetry-${process.pid}.json`
      ),
    };
  }
  return scope.__hudSystemMetrics;
}

function supportedPlatform() {
  return (
    process.platform === "win32" ||
    process.platform === "darwin" ||
    process.platform === "linux"
  );
}

function spawnCollector(state: CollectorState) {
  const scriptsDir = path.join(process.cwd(), "scripts");
  let child: ChildProcess | null = null;

  if (process.platform === "win32") {
    const scriptPath = path.join(scriptsDir, "system-telemetry.ps1");
    if (!existsSync(scriptPath)) return;
    child = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        scriptPath,
        "-OutFile",
        state.snapshotPath,
        "-ParentPid",
        String(process.pid),
      ],
      { windowsHide: true, stdio: "ignore" }
    );
  } else {
    const scriptPath = path.join(scriptsDir, "system-telemetry-portable.mjs");
    if (!existsSync(scriptPath)) return;
    child = spawn(
      process.execPath,
      [
        scriptPath,
        "--out",
        state.snapshotPath,
        "--parent",
        String(process.pid),
      ],
      { stdio: "ignore" }
    );
  }

  if (!child) return;
  state.child = child;
  state.startedAt = Date.now();
  child.on("error", () => {
    if (state.child === child) state.child = null;
  });
  child.on("exit", () => {
    if (state.child === child) state.child = null;
  });
  child.unref();
}

function ensureCollector(state: CollectorState) {
  if (state.child && state.child.exitCode === null && !state.child.killed) {
    return;
  }
  spawnCollector(state);
}

async function readFreshSnapshot(
  filePath: string
): Promise<MetricsSnapshot | null> {
  try {
    const info = await stat(filePath);
    if (Date.now() - info.mtimeMs > SNAPSHOT_MAX_AGE_MS) return null;
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as SnapshotFile;
    if (parsed.available && parsed.metrics) return parsed.metrics;
    return null;
  } catch {
    return null;
  }
}

export async function GET() {
  if (!supportedPlatform()) {
    return NextResponse.json(
      { available: false, reason: "unsupported" },
      { headers: NO_STORE }
    );
  }

  const state = getState();
  ensureCollector(state);

  const snapshot = await readFreshSnapshot(state.snapshotPath);
  if (snapshot) {
    return NextResponse.json(
      { available: true, metrics: snapshot },
      { headers: NO_STORE }
    );
  }

  if (
    state.child &&
    Date.now() - state.startedAt > COLLECTOR_START_TIMEOUT_MS
  ) {
    try {
      state.child.kill();
    } catch {}
    state.child = null;
    ensureCollector(state);
  }

  return NextResponse.json(
    { available: false, starting: true },
    { headers: NO_STORE }
  );
}
