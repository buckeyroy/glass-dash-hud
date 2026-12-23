#!/usr/bin/env node
/**
 * Portable host telemetry collector for macOS and Linux.
 *
 * Runs with plain Node.js (no admin rights, no vendor SDKs) and writes the
 * same atomic JSON snapshot as the Windows PowerShell collector:
 *   { available: true, metrics: MetricsSnapshot }
 *
 * Each sample shells out to lightweight OS utilities (ps, vm_stat, top,
 * df, nvidia-smi, sensors) with no long-lived native addons.
 */
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

const outFile = readArg("--out");
const parentPid = Number(readArg("--parent") ?? "0");
const intervalMs = Number(readArg("--interval") ?? "1000");
const historyLength = Number(readArg("--history") ?? "24");

if (!outFile) {
  console.error("Missing --out <file>");
  process.exit(1);
}

function readArg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function run(cmd, args, timeoutMs = 2500) {
  return new Promise((resolve) => {
    execFile(
      cmd,
      args,
      { timeout: timeoutMs, maxBuffer: 1024 * 1024, windowsHide: true },
      (error, stdout) => {
        if (error) resolve("");
        else resolve(String(stdout));
      }
    );
  });
}

function parseNumber(raw) {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text || /n\/a|not supported|unknown/i.test(text)) return null;
  const match = text.match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

const isMac = process.platform === "darwin";
const isLinux = process.platform === "linux";

const hostLabel = isMac
  ? `macOS ${os.release()}`
  : `${os.type()} ${os.release()}`;

const cpuName = (os.cpus()[0]?.model ?? "CPU").replace(/\s+@.*$/, "").trim();
const logicalCount = os.cpus().length || 1;

const ramTotalGB = round(os.totalmem() / 1024 ** 3, 1);

// One-shot static probes (run in parallel, never block the tick loop).
async function detectGpu() {
  if (isMac) {
    const out = await run("system_profiler", ["SPDisplaysDataType"], 5000);
    const name = out.match(/Chipset Model:\s*(.+)/)?.[1]?.trim();
    const vram = parseNumber(out.match(/VRAM.*?:\s*(.+)/)?.[1]);
    return {
      name: name || "Apple GPU",
      vramTotalGB: vram ? round(vram / 1024, 1) : 0,
    };
  }
  // Linux: prefer NVIDIA via nvidia-smi, otherwise first drm card.
  const smi = await run(
    "nvidia-smi",
    [
      "--query-gpu=name,memory.total",
      "--format=csv,noheader,nounits",
    ],
    2500
  );
  if (smi.trim()) {
    const [name, total] = smi.trim().split(",");
    return {
      name: name.trim(),
      vramTotalGB: total ? round(Number(total) / 1024, 1) : 0,
    };
  }
  const lspci = await run("lspci", [], 2000);
  const line = lspci
    .split("\n")
    .find((row) => /VGA compatible controller|3D controller/i.test(row));
  const name = line?.replace(/^.*controller:\s*/, "").trim() || "GPU";
  return { name, vramTotalGB: 0 };
}

// ---- macOS samplers -------------------------------------------------------

async function macCpuUsage() {
  const out = await run("ps", ["-A", "-o", "%cpu="], 1500);
  const values = out
    .split("\n")
    .map((line) => Number(line.trim()))
    .filter((n) => Number.isFinite(n));
  // ps reports per-process CPU (can exceed 100 for multi-threaded); sum and
  // normalize by logical cores to approximate overall utilization.
  const total = values.reduce((sum, n) => sum + n, 0);
  return clamp(total / logicalCount, 0, 100);
}

async function macCpuUsageFromTop() {
  const out = await run("top", ["-l", "1", "-n", "0"], 1500);
  const match = out.match(/CPU usage:\s*([\d.]+)% user,\s*([\d.]+)% sys/);
  if (!match) return macCpuUsage();
  return clamp(Number(match[1]) + Number(match[2]), 0, 100);
}

async function macRamUsed() {
  const out = await run("vm_stat", [], 1200);
  const pageSize = Number(out.match(/page size of (\d+) bytes/)?.[1] ?? 4096);
  const get = (label) => {
    const match = out.match(new RegExp(`${label}:\\s+(\\d+)`));
    return match ? Number(match[1]) : 0;
  };
  const active = get("Pages active");
  const wired = get("Pages wired down");
  const compressed = get("Pages occupied by compressor");
  const usedBytes = (active + wired + compressed) * pageSize;
  return clamp(usedBytes / 1024 ** 3, 0.1, ramTotalGB);
}

async function macRates() {
  const out = await run("netstat", ["-ib"], 1200);
  let rx = 0;
  let tx = 0;
  for (const line of out.split("\n").slice(1)) {
    const cols = line.trim().split(/\s+/);
    if (cols.length < 10) continue;
    const name = cols[0];
    if (/^lo|utun|awdl|llw/i.test(name)) continue;
    const ibytes = Number(cols[6]);
    const obytes = Number(cols[9]);
    if (Number.isFinite(ibytes)) rx += ibytes;
    if (Number.isFinite(obytes)) tx += obytes;
  }
  return { rx, tx };
}

// ---- Linux samplers -------------------------------------------------------

async function linuxCpuUsage() {
  const raw = await fs.readFile("/proc/stat", "utf8").catch(() => "");
  const line = raw.split("\n").find((row) => row.startsWith("cpu "));
  if (!line) return 0;
  const parts = line
    .trim()
    .split(/\s+/)
    .slice(1)
    .map(Number);
  const idle = (parts[3] ?? 0) + (parts[4] ?? 0);
  const total = parts.reduce((sum, n) => sum + (n || 0), 0);
  return { idle, total };
}

async function linuxRamUsed() {
  const raw = await fs.readFile("/proc/meminfo", "utf8").catch(() => "");
  const totalKb = Number(raw.match(/MemTotal:\s+(\d+)/)?.[1] ?? 0);
  const availKb = Number(raw.match(/MemAvailable:\s+(\d+)/)?.[1] ?? 0);
  return clamp((totalKb - availKb) / 1024 / 1024, 0.1, ramTotalGB);
}

async function linuxRates() {
  const raw = await fs.readFile("/proc/net/dev", "utf8").catch(() => "");
  let rx = 0;
  let tx = 0;
  for (const line of raw.split("\n").slice(2)) {
    const [namePart, rest] = line.split(":");
    if (!namePart || !rest) continue;
    const name = namePart.trim();
    if (name === "lo") continue;
    const cols = rest.trim().split(/\s+/).map(Number);
    rx += cols[0] || 0;
    tx += cols[8] || 0;
  }
  return { rx, tx };
}

async function linuxGpuUsage() {
  const smi = await run(
    "nvidia-smi",
    [
      "--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu,clocks.gr,power.draw,fan.speed",
      "--format=csv,noheader,nounits",
    ],
    2000
  );
  if (smi.trim()) {
    const [usage, used, total, temp, clock, power, fan] = smi
      .trim()
      .split(",")
      .map(parseNumber);
    return {
      usage: clamp(usage ?? 0, 0, 100),
      memoryUsed: (used ?? 0) / 1024,
      memoryTotal: (total ?? 0) / 1024,
      temp,
      clock,
      power,
      fan,
    };
  }
  return null;
}

// ---- Shared samplers ------------------------------------------------------

async function diskInventory() {
  const out = await run("df", ["-kP"], 1500);
  const drives = [];
  for (const line of out.split("\n").slice(1)) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 6) continue;
    const fsName = parts[0];
    const mount = parts[5];
    const totalKb = Number(parts[1]);
    const usedKb = Number(parts[2]);
    if (!Number.isFinite(totalKb) || totalKb <= 0) continue;
    if (/^\/dev\/loop/.test(fsName)) continue;
    if (isLinux && !/^\/(dev|run\/media|media|mnt)/.test(mount) && mount !== "/") continue;
    const total = totalKb / 1024 / 1024;
    const used = usedKb / 1024 / 1024;
    if (total < 0.01) continue;
    const id = isMac
      ? mount === "/" ? "Macintosh HD" : mount.replace(/^\/Volumes\//, "")
      : fsName.replace(/^\/dev\//, "");
    drives.push({
      id: id || mount,
      label: mount === "/" ? "System" : mount,
      filesystem: isMac ? "APFS" : parts[0].includes("/dev/mapper") ? "LVM" : "ext4",
      used: round(used, 1),
      total: round(total, 1),
    });
  }
  return drives.slice(0, 6);
}

async function processList() {
  const args = isMac
    ? ["-A", "-o", "pid=,%cpu=,rss=,comm="]
    : ["-eo", "pid=,%cpu=,rss=,comm="];
  const out = await run("ps", args, 1500);
  const rows = [];
  for (const line of out.split("\n")) {
    const match = line.trim().match(/^(\d+)\s+([\d.]+)\s+(\d+)\s+(.+)$/);
    if (!match) continue;
    const pid = Number(match[1]);
    if (pid === process.pid) continue;
    const name = path.basename(match[4]).slice(0, 32);
    rows.push({
      pid,
      name,
      cpu: round(clamp(Number(match[2]), 0, 100), 1),
      ram: round(Number(match[3]) / 1024 / 1024, 2),
    });
  }
  rows.sort((a, b) => b.cpu - a.cpu);
  return rows.slice(0, 12);
}

async function cpuFreqGHz() {
  if (isMac) {
    const out = await run("sysctl", ["-n", "hw.cpufrequency_max"], 800);
    const hz = Number(out.trim());
    if (Number.isFinite(hz) && hz > 0) return round(hz / 1e9, 2);
    return 0;
  }
  const raw = await fs.readFile("/proc/cpuinfo", "utf8").catch(() => "");
  const match = raw.match(/cpu MHz\s*:\s*([\d.]+)/);
  if (match) return round(Number(match[1]) / 1000, 2);
  return 0;
}

async function cpuTemp() {
  if (isLinux) {
    // Try hwmon thermal zones (readable without admin on most distros).
    const zones = await run("sh", ["-c", "cat /sys/class/thermal/thermal_zone*/temp 2>/dev/null"], 800);
    const temps = zones
      .split(/\s+/)
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n) && n > 0)
      .map((n) => (n > 1000 ? n / 1000 : n))
      .filter((c) => c > 5 && c < 120);
    if (temps.length) return round(Math.max(...temps), 1);
  }
  return null;
}

// ---- Main loop ------------------------------------------------------------

const gpuInfo = await detectGpu();
const nvidiaAvailable = (await run("which", ["nvidia-smi"], 800)).trim() !== "";

const histCpu = [];
const histRam = [];
const histGpu = [];
const histNetDown = [];
const histNetUp = [];

let prevCpuSample = null;
let prevNetSample = null;

function pushHistory(list, value) {
  list.push(round(value, 2));
  while (list.length > historyLength) list.shift();
}

function seedHistories(cpu, ram, gpu, down, up) {
  if (histCpu.length > 0) return;
  for (let i = 0; i < historyLength; i++) {
    histCpu.push(round(cpu, 2));
    histRam.push(round(ram, 2));
    histGpu.push(round(gpu, 2));
    histNetDown.push(round(down, 2));
    histNetUp.push(round(up, 2));
  }
}

let writing = false;

async function sample() {
  const now = Date.now();

  let cpuPct = 0;
  if (isMac) {
    cpuPct = await macCpuUsageFromTop();
  } else {
    const sample = await linuxCpuUsage();
    if (typeof sample === "object" && prevCpuSample) {
      const totalDelta = sample.total - prevCpuSample.total;
      const idleDelta = sample.idle - prevCpuSample.idle;
      cpuPct = totalDelta > 0 ? clamp((1 - idleDelta / totalDelta) * 100, 0, 100) : 0;
    }
    prevCpuSample = sample;
  }

  const ramUsed = isMac ? await macRamUsed() : await linuxRamUsed();
  const ramPct = ramTotalGB > 0 ? (ramUsed / ramTotalGB) * 100 : 0;

  let gpu = {
    name: gpuInfo.name,
    usage: 0,
    memoryUsed: 0,
    memoryTotal: gpuInfo.vramTotalGB,
    temp: null,
    clock: null,
    power: null,
    fan: null,
    fanUnit: "percent",
  };
  if (isLinux) {
    const nv = await linuxGpuUsage();
    if (nv) {
      gpu = {
        ...gpu,
        usage: round(nv.usage, 1),
        memoryUsed: round(nv.memoryUsed, 1),
        memoryTotal: nv.memoryTotal || gpu.memoryTotal,
        temp: nv.temp,
        clock: nv.clock,
        power: nv.power,
        fan: nv.fan,
        fanUnit: "percent",
      };
    }
  } else if (nvidiaAvailable) {
    // eGPU users on macOS: nvidia-smi is not supported on modern macOS, skip.
  }

  const net = isMac ? await macRates() : await linuxRates();
  let netDownMbps = 0;
  let netUpMbps = 0;
  if (prevNetSample) {
    const elapsedSec = Math.max(0.1, (now - prevNetSample.at) / 1000);
    netDownMbps = Math.max(0, ((net.rx - prevNetSample.rx) * 8) / 1e6 / elapsedSec);
    netUpMbps = Math.max(0, ((net.tx - prevNetSample.tx) * 8) / 1e6 / elapsedSec);
  }
  prevNetSample = { at: now, rx: net.rx, tx: net.tx };

  const freq = await cpuFreqGHz();
  const temp = await cpuTemp();
  const drives = await diskInventory();
  const processes = await processList();

  if (histCpu.length === 0) {
    seedHistories(cpuPct, ramPct, gpu.usage, netDownMbps, netUpMbps);
  } else {
    pushHistory(histCpu, cpuPct);
    pushHistory(histRam, ramPct);
    pushHistory(histGpu, gpu.usage);
    pushHistory(histNetDown, netDownMbps);
    pushHistory(histNetUp, netUpMbps);
  }

  const snapshot = {
    available: true,
    metrics: {
      live: true,
      hostLabel,
      cpuName,
      cpu: round(cpuPct, 1),
      cpuFreq: freq,
      cpuTemp: temp,
      ramUsed: round(ramUsed, 1),
      ramTotal: ramTotalGB,
      gpu: {
        name: gpu.name,
        usage: round(gpu.usage, 1),
        memoryUsed: round(gpu.memoryUsed, 1),
        memoryTotal: round(gpu.memoryTotal ?? 0, 1),
        temp: gpu.temp,
        clock: gpu.clock,
        power: gpu.power,
        fan: gpu.fan,
        fanUnit: "percent",
      },
      drives,
      netUp: round(netUpMbps, 2),
      netDown: round(netDownMbps, 2),
      uptimeSec: Math.floor(os.uptime()),
      processes,
      history: histCpu,
      ramHistory: histRam,
      gpuHistory: histGpu,
      netDownHistory: histNetDown,
      netUpHistory: histNetUp,
    },
  };

  return JSON.stringify(snapshot);
}

async function writeSnapshot(json) {
  if (writing) return;
  writing = true;
  const tmp = `${outFile}.tmp`;
  try {
    await fs.writeFile(tmp, json, "utf8");
    try {
      await fs.rename(tmp, outFile);
    } catch {
      await fs.copyFile(tmp, outFile);
      await fs.unlink(tmp).catch(() => {});
    }
  } catch {
    // keep looping; a failed tick should not kill the collector
  } finally {
    writing = false;
  }
}

let stopped = false;
process.on("SIGTERM", () => {
  stopped = true;
  process.exit(0);
});
process.on("SIGINT", () => {
  stopped = true;
  process.exit(0);
});

async function loop() {
  let iteration = 0;
  while (!stopped) {
    const started = Date.now();
    iteration += 1;

    if (parentPid > 0 && iteration % 5 === 1) {
      try {
        process.kill(parentPid, 0);
      } catch {
        break;
      }
    }

    try {
      const json = await sample();
      await writeSnapshot(json);
    } catch {
      // Swallow per-tick errors so the collector stays alive.
    }

    const remaining = intervalMs - (Date.now() - started);
    if (remaining > 30) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }
  }
}

await loop();
