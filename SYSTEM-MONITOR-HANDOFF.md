# HUD Dash — System Monitor Handoff

This document is a complete handoff for rebuilding the **System** workspace of HUD Dash as a **separate, standalone screen widget**. The new implementation is free to use any visual style or framework — this document focuses on **what the widgets contain, how they behave, the data contract, and the API + collectors that feed them**.

Source repo: `glass-dash` (Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Recharts, `lucide-react`).  
Original panel is mounted at `components/system/system-home.tsx` → `components/widgets/system-widgets.tsx`, fed by `hooks/use-metrics.ts` → `GET /api/system-metrics` → local OS telemetry collectors in `scripts/`.

---

## 1. TL;DR

- **6 host monitors**: CPU, GPU, Memory (RAM), Disk, Network (includes uptime + live/simulated host status), Top processes.
- **Live source**: `GET /api/system-metrics` returns a `MetricsSnapshot` JSON object every ~1s. It is backed by a background OS collector:
  - Windows: `scripts/system-telemetry.ps1` (PDH performance counters + DXGI + `Get-Process` + WMI sensor bridge / `nvidia-smi`).
  - macOS / Linux: `scripts/system-telemetry-portable.mjs` (plain Node + `ps`, `df`, `vm_stat`/`/proc`, `top`, `nvidia-smi`).
- **Fallback**: when no live collector is available (unsupported platform, serverless, or 12s boot timeout), the client falls back to realistic **simulated telemetry** (`lib/mock-metrics.ts`). The snapshot carries `live: boolean` and `hostLabel` so widgets can show which source is active.
- **Histories** are rolling arrays of the last 24 samples (seeded on first live tick). CPU/RAM/GPU histories are `%`, network histories are Mb/s.
- **Widgets are board tiles**: pinned by default = `cpu, gpu, ram, disk, network`; unpinned by default = `processes`. Tiles can be reordered, widened, opened full-screen, collapsed, and restored. (Uptime used to be a separate tile; it is now folded into the bottom footer row of the Network tile.)
- Sidebar badges display live summary numbers (CPU %, GPU %, RAM %, disk %, download Mb/s, process count).

---

## 2. Architecture & Data Flow

```
┌──────────────────────────────────────────────────────────────────────┐
│  OS telemetry collector (background child process, 1s loop)          │
│                                                                      │
│  Windows:  scripts/system-telemetry.ps1                              │
│    PDH counters (CPU, memory, GPU engine/VRAM, thermal, network)     │
│    + DXGI adapter list + nvidia-smi + LHM/OHM WMI sensors           │
│    + Get-Process + Win32_LogicalDisk + Win32_OperatingSystem         │
│                                                                      │
│  macOS / Linux:  scripts/system-telemetry-portable.mjs               │
│    ps / top / vm_stat / /proc + df + netstat / /proc/net/dev         │
│    + nvidia-smi + system_profiler / lspci + /sys thermal zones       │
│                                                                      │
│  Writes atomically:  <tmpdir>/hud-dash-telemetry-<pid>.json          │
│  Shape: { available: true, metrics: MetricsSnapshot }                │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ file read (fresh if mtime < 5s)
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│  Next.js Route Handler:  app/api/system-metrics/route.ts             │
│    GET /api/system-metrics  (nodejs runtime, force-dynamic)          │
│    Lazily spawns collector on first request; restarts stalled child. │
│    Responses (all Cache-Control: no-store):                          │
│      { available: true,  metrics: MetricsSnapshot }                  │
│      { available: false, starting: true }                            │
│      { available: false, reason: "unsupported" }                     │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ fetch(..., { cache: "no-store" }), 1s poll
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│  Client store:  hooks/use-metrics.ts                                 │
│    useMetrics() -> useSyncExternalStore shared store                 │
│    • Polls /api/system-metrics (1s; 3s if prefers-reduced-motion)    │
│    • 2.5s abort timeout, in-flight guard, request throttle           │
│    • Merges live snapshots, fills history arrays if missing          │
│    • Falls back to lib/mock-metrics.ts simulated walk after 12s      │
│      (or immediately if payload.reason === "unsupported")            │
│    • Publishes MetricsSnapshot with live: true/false                 │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
              ┌─────────────────┴──────────────────┐
              ▼                                    ▼
┌──────────────────────────────┐    ┌──────────────────────────────────┐
│  components/system/          │    │  components/system/system-home   │
│  SystemHome                  │    │  SystemCountsBridge              │
│  • ExpandingBoard cards      │    │  → reportWidgetCount(id, count)  │
│  • SystemWidgetBody per tile │    │     (sidebar badge counts)       │
└──────────────────────────────┘    └──────────────────────────────────┘
```

---

## 3. The API — `GET /api/system-metrics`

**File:** `app/api/system-metrics/route.ts`  
**Runtime:** Node.js (`export const runtime = "nodejs"`, `export const dynamic = "force-dynamic"`)  
**Caching:** Every response includes `Cache-Control: no-store`.

### Response variants

| Condition | HTTP | Body |
|---|---|---|
| Fresh snapshot exists (`mtime` ≤ 5000 ms old, `available && metrics`) | 200 | `{ "available": true, "metrics": MetricsSnapshot }` |
| Collector starting / not ready yet (or script missing) | 200 | `{ "available": false, "starting": true }` |
| Platform not `win32`, `darwin`, or `linux` | 200 | `{ "available": false, "reason": "unsupported" }` |

### Server-side lifecycle

- State is cached on `globalThis.__hudSystemMetrics`: `{ child, startedAt, snapshotPath }`.
- Snapshot path: `path.join(os.tmpdir(), `hud-dash-telemetry-${process.pid}.json`)`.
- On first `GET` (or whenever the child has exited), `ensureCollector()` spawns the collector:
  - **Windows:** `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File scripts/system-telemetry.ps1 -OutFile <snapshotPath> -ParentPid <process.pid>`
  - **macOS/Linux:** `node scripts/system-telemetry-portable.mjs --out <snapshotPath> --parent <process.pid>`
  - Spawned with `stdio: "ignore"`, Windows `windowsHide: true`, and `.unref()`.
- Fresh snapshot check: `stat(snapshotPath)`; stale if `Date.now() - info.mtimeMs > 5000`; parse JSON; return `metrics` only if `parsed.available && parsed.metrics`.
- If the child has been running > `15000` ms without producing a fresh snapshot, it is killed and respawned.
- The API is stateless per request except for the cached collector state; a standalone widget on the same machine can either reuse this endpoint or spawn the collectors directly.

---

## 4. Data Schema — `MetricsSnapshot`

### TypeScript contract (`lib/types.ts`)

```ts
export type WidgetType =
  | "cpu"
  | "ram"
  | "gpu"
  | "disk"
  | "network"
  | "processes";

export type ProcessRow = {
  pid: number;
  name: string;
  cpu: number; // percent CPU
  ram: number; // GB working set
};

export type DriveRow = {
  id: string;         // e.g. "C:" (Windows), "Macintosh HD" (macOS), "nvme0n1p2" (Linux)
  label: string;      // volume name / mount point
  filesystem: string; // "NTFS", "APFS", "ext4", "LVM", ...
  used: number;       // GB
  total: number;      // GB
};

export type GpuMetrics = {
  name: string;
  usage: number;        // percent 0–100
  memoryUsed: number;   // GB VRAM used
  memoryTotal: number;  // GB VRAM total
  /** Null when the local collector/OS does not expose the sensor. */
  temp: number | null;  // °C
  clock: number | null; // MHz
  power: number | null; // W
  fan: number | null;   // RPM or percent
  /** Unit for the fan reading ("rpm" or "%"). */
  fanUnit?: "rpm" | "percent";
};

export type MetricsSnapshot = {
  /** True when the values came from the local OS telemetry collector. */
  live?: boolean;
  hostLabel?: string;      // e.g. "Windows 11 Pro", "macOS 24.x", "Simulated host"
  cpuName: string;         // e.g. "11th Gen Intel(R) Core(TM) i7-11700K"
  cpu: number;             // percent 0–100
  cpuFreq: number;         // GHz (2 decimals)
  cpuTemp: number | null;  // °C or null when unavailable
  ramUsed: number;         // GB
  ramTotal: number;        // GB
  gpu: GpuMetrics;
  drives: DriveRow[];
  netUp: number;           // Mb/s (megabits per second)
  netDown: number;         // Mb/s
  uptimeSec: number;       // seconds since OS boot
  processes: ProcessRow[]; // collector returns top processes sorted by CPU desc
  history: number[];       // CPU % samples, length = 24
  ramHistory: number[];    // RAM % samples, length = 24
  gpuHistory: number[];    // GPU usage % samples, length = 24
  netDownHistory: number[];// download Mb/s samples, length = 24
  netUpHistory: number[];  // upload Mb/s samples, length = 24
};

export function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${String(value)}`);
}
```

### Field reference

| Field | Unit / format | Notes |
|---|---|---|
| `live` | boolean | `true` for OS collector; `false` for simulated fallback. Forced `true` by client history merge when live data arrives. |
| `hostLabel` | string | OS caption (Windows strips leading "Microsoft "), `macOS <release>`, `<OS type> <release>`, or `"Simulated host"` in fallback. |
| `cpuName` | string | CPU model from `Win32_Processor.Name` (stripped `@...`), `os.cpus()[0].model` (stripped), or mock constant. |
| `cpu` | % (0–100), 1 decimal | Aggregate CPU load. |
| `cpuFreq` | GHz, 2 decimals | Effective frequency (Windows: PDH base freq × performance %; macOS: `hw.cpufrequency_max`; Linux: `/proc/cpuinfo` CPU MHz). |
| `cpuTemp` | °C, 1 decimal, nullable | Windows: LHM/OHM package sensor (preferred) else ACPI thermal zone PDH fallback; Linux: `/sys/class/thermal`; macOS: `null`. |
| `ramUsed` / `ramTotal` | GB, 1 decimal | Used = total − available (Windows PDH / Linux `MemAvailable` / macOS `vm_stat`). |
| `gpu.name` | string | Adapter name from DXGI / `nvidia-smi` / `lspci` / `system_profiler`. |
| `gpu.usage` | % (0–100), 1 decimal | Windows: max summed GPU Engine utilization per engine type for selected adapter (fallback `nvidia-smi`); Linux: `nvidia-smi`; macOS: 0 unless `nvidia-smi` (not supported on modern macOS). |
| `gpu.memoryUsed` / `gpu.memoryTotal` | GB, 1 decimal | Windows: PDH `GPU Adapter Memory(*)\Dedicated Usage` matched by adapter LUID, or `nvidia-smi` MiB/1024; Linux: `nvidia-smi` MiB/1024. |
| `gpu.temp` | °C, nullable | Windows: LHM/OHM WMI `Sensor` or `nvidia-smi`; Linux: `nvidia-smi`; else `null`. |
| `gpu.clock` | MHz, nullable | Same sources as temp. |
| `gpu.power` | W, nullable | Same sources as temp. |
| `gpu.fan` | RPM or %, nullable | LHM gives RPM, `nvidia-smi` gives percent; `fanUnit` says which. |
| `gpu.fanUnit` | `"rpm"` \| `"percent"` | Optional; Windows sets `"percent"` when value came from `nvidia-smi`, else `"rpm"`; portable collector always `"percent"`. |
| `drives[]` | array | Windows: `Win32_LogicalDisk` DriveType 2 or 3, sorted by DeviceID; macOS/Linux: `df -kP` filtered, max 6 drives. |
| `netUp` / `netDown` | Mb/s (megabits/sec) | Windows: sum of non-loopback/non-pseudo NIC `Bytes Sent/Received/sec` × 8 / 1e6; macOS/Linux: byte counter delta × 8 / 1e6 / elapsed seconds. |
| `uptimeSec` | seconds | Windows: `now − LastBootUpTime`; portable: `Math.floor(os.uptime())`. |
| `processes[]` | `{ pid, name, cpu, ram }` | Windows: top 12 CPU + top 12 RAM merged (by lowercase name) and sorted by CPU desc; aggregated by name, highest working set PID kept. macOS/Linux: `ps` sorted by %cpu, top 12. |
| `history`, `ramHistory`, `gpuHistory` | % values | Rolling 24-sample arrays, 2 decimals (seeded on first live tick). |
| `netDownHistory`, `netUpHistory` | Mb/s values | Rolling 24-sample arrays, 2 decimals. |

### Real live response example (from `http://localhost:4123/api/system-metrics`)

```json
{
  "available": true,
  "metrics": {
    "live": true,
    "hostLabel": "Windows 11 Pro",
    "cpuName": "11th Gen Intel(R) Core(TM) i7-11700K",
    "cpu": 19.8,
    "cpuFreq": 4.59,
    "cpuTemp": 27.9,
    "ramUsed": 12.1,
    "ramTotal": 31.8,
    "gpu": {
      "name": "AMD Radeon RX 6900 XT",
      "usage": 5.5,
      "memoryUsed": 2.3,
      "memoryTotal": 16,
      "temp": null,
      "clock": null,
      "power": null,
      "fan": null,
      "fanUnit": "rpm"
    },
    "drives": [
      { "id": "C:", "label": "Local Disk", "filesystem": "NTFS", "used": 721.9, "total": 930.3 },
      { "id": "D:", "label": "Local Disk", "filesystem": "NTFS", "used": 694.5, "total": 931.5 }
    ],
    "netUp": 0.3,
    "netDown": 5.86,
    "uptimeSec": 7117,
    "processes": [
      { "pid": 16224, "name": "Cursor", "cpu": 3.1, "ram": 3.18 },
      { "pid": 1704, "name": "node", "cpu": 0.1, "ram": 2.96 },
      { "pid": 10336, "name": "TextInputHost", "cpu": 0, "ram": 0.09 }
    ],
    "history": [7.42, 3.12, 6.63, 10.11, 13.66, 20.86, 17.31, 11.09, 16.83, 27.05, 29.53, 14.24, 19.18, 4.16, 26.99, 5.78, 13.35, 6, 5.78, 3.05, 4.37, 18.5, 7.77, 19.76],
    "ramHistory": [37.36, 37.36, 37.31, 37.55, 37.48, 37.52, 37.55, 37.51, 37.49, 37.9, 37.78, 37.89, 37.84, 37.82, 37.86, 37.83, 37.89, 37.87, 37.87, 37.82, 37.8, 37.93, 37.93, 38.12],
    "gpuHistory": [2.44, 0.45, 5.36, 0.35, 1.16, 4.96, 0.51, 0.98, 6.72, 4.64, 12.24, 0.8, 0.89, 2.79, 7.17, 0.89, 3.02, 6.9, 0.5, 1.46, 2.71, 0.29, 4.29, 5.46],
    "netDownHistory": [0.46, 0.68, 0, 0.07, 0.8, 3.28, 2.87, 5.97, 0.61, 6.05, 3.71, 2.62, 1.62, 4.83, 0.47, 5.78, 1.34, 4.74, 0, 0, 0.01, 0.53, 0.01, 5.86],
    "netUpHistory": [7.6, 16.75, 0, 2.66, 0.05, 0.08, 0.09, 0.05, 0.08, 0.21, 0.12, 0.09, 0.08, 0.07, 0.09, 0.03, 0.05, 0.02, 0, 0, 0.01, 0.05, 0, 0.3]
  }
}
```

*(The sample above truncates `processes` to 3 rows for brevity; the live API returns the full list.)*

---

## 5. Widget Catalog

All widgets share one `MetricsSnapshot` object and re-render on every update (default 1s). Each card shows:

- **Header**: kicker (from `SYSTEM_MONITORS[i].blurb`) + title (from `WIDGET_CATALOG[id].title`), with a top 3px accent border (per-widget accent color).
- **Runtime line**: `Live preview` / `Wide tile` / `Active · full screen`, optional `· refreshed <HH:MM>` after manual refresh; or `Offline · cached content` when browser is offline.
- **Body**: widget-specific content (below).

### Metadata table

| id | Label (`SYSTEM_MONITORS`) | Card title (`WIDGET_CATALOG`) | Kicker | Accent (border / dot) | Icon (`lucide-react`) | Default pinned |
|---|---|---|---|---|---|---|
| `cpu` | CPU | CPU | Load, clock, and temperature | `#67e8f9` (`bg-cyan-400`) | `Cpu` | yes |
| `gpu` | GPU | GPU | Core load, VRAM, temp, and clock | `#34d399` (`bg-emerald-400`) | `MonitorCog` | yes |
| `ram` | Memory | Memory | RAM usage and top consumers | `#c084fc` (`bg-violet-400`) | `MemoryStick` | yes |
| `disk` | Disk | Disk | Per-drive storage | `#4ade80` (`bg-emerald-400`) | `HardDrive` | yes |
| `network` | Network | Network | Download, upload, and uptime | `#34d399` (`bg-emerald-400`) | `Wifi` | yes |
| `processes` | Processes | Top processes | Top running processes | `#fb7185` (`bg-rose-400`) | `ListTree` | no |

Workspace/sidebar icon for System is `Activity`.

### 5.1 CPU — `type: "cpu"`

**Contents**
1. Big metric row: `cpu.toFixed(0)%` on the left; on the right in muted small text: `cpuFreq.toFixed(2)` + `" GHz"`, and if `cpuTemp !== null`: ` · ${cpuTemp.toFixed(0)}°C`.
2. CPU name line (truncated with full name as `title` tooltip).
3. Horizontal `Meter` showing `cpu` (default gradient `from-cyan-400 to-fuchsia-500`).
4. `Sparkline` of `metrics.history` (CPU % history, 24 points), color `#22d3ee`, height 40px, no domain override.

**Data consumed:** `cpu`, `cpuFreq`, `cpuTemp`, `cpuName`, `history`.

**Formatting / edge cases**
- `cpuTemp` optional; hide temperature suffix when `null`.
- Frequency shows 2 decimals; load and temp show 0 decimals.
- `cpuName` may be long — truncate visually, expose full string in tooltip.

### 5.2 GPU — `type: "gpu"`

**Contents**
1. **VRAM panel** (inset glass-subtle tile):
   - Top row: label `VRAM` left; right: `${memoryUsed.toFixed(1)} / ${memoryTotal} GB · ${vramPct.toFixed(0)}%`.
   - Thin progress bar (8px) with width clamped `0–100%`, gradient `from-emerald-300 to-teal-400`, 700ms width transition.
   - `vramPct = memoryTotal > 0 ? (memoryUsed / memoryTotal) * 100 : 0`.
2. **Load row**: big `gpu.usage.toFixed(0)%` left; muted `GPU load` right.
3. GPU name line (truncated, full name in tooltip).
4. Horizontal `Meter` for `gpu.usage`, gradient `from-emerald-300 to-lime-400`.
5. `Sparkline` of `metrics.gpuHistory`, color `#34d399`, height 40px, Y domain from `autoPercentDomain(gpuHistory)`.

**Data consumed:** `gpu.name`, `gpu.usage`, `gpu.memoryUsed`, `gpu.memoryTotal`, `gpuHistory`.

**Not currently rendered (available in payload):** `gpu.temp`, `gpu.clock`, `gpu.power`, `gpu.fan`, `gpu.fanUnit` — the kicker mentions “temp, and clock”; a standalone widget can surface these when non-null. On the reference machine (AMD RX 6900 XT without LHM/OHM running) they are `null`.

**Edge cases**
- Guard `memoryTotal === 0` → `vramPct = 0`.
- `autoPercentDomain` keeps small fluctuations visible instead of pinning the chart to 0–100.

### 5.3 Memory / RAM — `type: "ram"`

**Contents**
1. Big metric row: `ramUsed.toFixed(1)` with small `GB` suffix; right muted: `of ${ramTotal} GB · ${pct.toFixed(0)}%`, where `pct = (ramUsed / ramTotal) * 100`.
2. Horizontal `Meter` for `pct`, gradient `from-violet-400 to-fuchsia-500`.
3. `Sparkline` of `metrics.ramHistory`, color `#c084fc`, height 40px, Y domain `autoPercentDomain(ramHistory)`.
4. Collapsible `<details>` ("Top processes by memory"):
   - Summary row: label + `ChevronDown` that rotates 180° when open.
   - Body: `ProcessLines` with rows sorted by `ram` descending, `limit = 4`, `lead = "ram"` → right column reads `${ram.toFixed(2)} GB · ${cpu.toFixed(1)}% CPU`.

**Data consumed:** `ramUsed`, `ramTotal`, `ramHistory`, `processes`.

**Sorting:** widget copies `metrics.processes` and sorts descending by `row.ram` (does not mutate the snapshot).

### 5.4 Disk — `type: "disk"`

**Contents**
A vertical list of per-drive glass-subtle cards, one per `metrics.drives[]` entry:
1. Top row left: `drive.id` + muted `drive.label`. Right: `${pct.toFixed(0)}% · ${formatGb(free)} free`.
   - `pct = (drive.used / drive.total) * 100`
   - `free = drive.total - drive.used`
2. `Meter` for `pct`, gradient `from-sky-400 to-emerald-300`.
3. Bottom line (tiny tabular text): `formatGb(used) / formatGb(total) · filesystem`.

**`formatGb(value)` helper:** `value >= 1000 ? `${(value / 1000).toFixed(2)} TB` : `${value.toFixed(0)} GB``.

**Data consumed:** `drives`.

**Edge cases**: no drives → empty list; collectors skip zero-size mounts. Keys by `drive.id`.

### 5.5 Network — `type: "network"`

**Contents**
1. Two side-by-side tiles:
   - **Download**: emerald dot + label `Download`; value `netDown.toFixed(1)` + small `Mb/s`.
   - **Upload**: sky dot + label `Upload`; value `netUp.toFixed(1)` + small `Mb/s`.
2. `SpeedChart` (dual area chart) with `download = netDownHistory`, `upload = netUpHistory`, height 56px.
   - Series length = max(download.length, upload.length); missing points default to 0.
   - Y domain `[0, max(10, ...download, ...upload) * 1.15]`.
   - Download line `#34d399` (gradient opacity 0.42 → 0); upload line `#38bdf8` (0.38 → 0); monotone, strokeWidth 2, animations disabled.
3. **Uptime & host status footer row** (merged from the old standalone Uptime tile): small `text-[11px] text-white/70` row under the chart.
   - Left: status dot (`bg-emerald-400` when `metrics.live`, else `bg-amber-300`) + `${metrics.hostLabel ?? "Local host"}` when live, or `Simulated host` when not.
   - Right: `Uptime ${formatUptime(metrics.uptimeSec)}` → e.g. `Uptime 2h 36m` (tabular-nums; `formatUptime` lives in `lib/mock-metrics.ts`: `hour = floor(sec/3600)`, `min = floor((sec%3600)/60)`).

**Data consumed:** `netDown`, `netUp`, `netDownHistory`, `netUpHistory`, `uptimeSec`, `live`, `hostLabel`.

### 5.6 Top processes — `type: "processes"`

**Contents**
1. Tiny uppercase header row: left `Process · PID`, right `CPU · Memory`.
2. `ProcessLines` with `metrics.processes` as-is, `limit = 8`, `lead = "cpu"` → right column reads `${cpu.toFixed(1)}% · ${ram.toFixed(2)} GB`.

**Row rendering (`ProcessLines`)**
- Each row keyed by `row.pid`.
- Left: `row.name` (truncated) + `#${row.pid}` in tiny muted text.
- Right: tabular numbers; ordering depends on `lead`:
  - `lead = "cpu"`: `${cpu.toFixed(1)}% · ${ram.toFixed(2)} GB` (used by Processes)
  - `lead = "ram"`: `${ram.toFixed(2)} GB · ${cpu.toFixed(1)}% CPU` (used by Memory)

**Data consumed:** `processes`.

> **Note:** There is no standalone Uptime tile anymore — `uptime` was removed from `SYSTEM_MONITORS`, `WidgetType`, and the board; its readout and live/simulated host status now live in the Network tile footer (Section 5.5).

### Shared helper reference

```ts
// Components: components/dashboard/meter.tsx (19 lines)
// Linear meter: pct = clamp((value/max)*100, 0, 100), max defaults to 100,
// track h-1.5 rounded-full bg-white/10, fill gradient from `color` prop,
// transition-[width] duration-700.

// components/charts/sparkline.tsx (50 lines)
// Recharts AreaChart inside SizedChart. X = index, Y = value. Monotone area,
// strokeWidth 2, gradient fill from color (opacity 0.45 → 0), hidden YAxis
// when `domain` is provided (or default auto). isAnimationActive={false}.

// components/charts/speed-chart.tsx (67 lines)
// Recharts AreaChart inside SizedChart with download + upload areas.

// components/charts/sized-chart.tsx (39 lines)
// ResizeObserver wrapper: calls children({width, height}) only when size > 0.
```

`autoPercentDomain(data: number[], minSpan = 4): [number, number]` (defined in `system-widgets.tsx`):

```ts
function autoPercentDomain(data: number[], minSpan = 4): [number, number] {
  if (data.length === 0) return [0, 100];
  const low = Math.min(...data);
  const high = Math.max(...data);
  const span = Math.max(high - low, minSpan);
  const mid = (low + high) / 2;
  const pad = span * 0.15;
  let lo = mid - span / 2 - pad;
  let hi = mid + span / 2 + pad;
  if (lo < 0) { hi += -lo; lo = 0; }
  if (hi > 100) { lo -= hi - 100; hi = 100; }
  return [Math.max(0, lo), Math.min(100, hi)];
}
```

---

## 6. Board, Interaction & Persistence Behavior

- **Workspace navigation:** System workspace is one of three panels (`apps`, `ai`, `system`). `ControlPanel` renders `SystemHome` when `panel === "system"`. Sidebar lists `Home` + the 6 `SYSTEM_MONITORS`; clicking a monitor:
  - If tile is pinned → requests collapse (fly-to-dock) / unpins.
  - If unpinned → requests restore / pins.
  - If on a single full-page view, returns to the board first.
- **Default board state:** pinned order `["cpu", "gpu", "ram", "disk", "network"]`; unpinned `["processes"]`.
- **Persistence (localStorage):**
  - `hud-system-widgets-v1` → `{ "pinned": string[], "unpinned": string[] }`. Order is preserved; unknown ids are dropped; missing ids are appended to `unpinned`. If no saved `pinned` array, defaults are used minus any saved unpinned.
  - `hud-system-widget-sizes-v1` → record of `{ [id]: "wide" | "full" }`; only tiles with non-normal size are stored; only one tile may be `"full"` at a time.
  - Note: storage helper also falls back to legacy `apex-*` keys when reading.
- **Tile sizes:**
  - `normal` (default): fixed square `aspect-ratio: 1 / 1` in grid column.
  - `wide`: spans 2 columns at ≥760px (`min-height: var(--tile-height, 300px)`).
  - `full`: spans full row; min-height `min(600px, calc(100vh - 300px))`; hover lift disabled; `Escape` returns to normal.
  - Body scrolls (`overflow: auto`) if content exceeds tile height.
  - Grid: 1 column base, 2 columns at ≥760px, 3 columns at ≥1180px; gap `1.25rem`.
- **Card controls (header):**
  - Drag handle (`GripVertical`) to reorder pinned tiles via HTML5 drag-and-drop (`dataTransfer` `text/plain` = tile id); dragging a closed tile from the sidebar dock has MIME `application/x-hud-closed-tile`.
  - Widify button (`Columns2`) toggles `wide`.
  - Full-screen button (`Maximize2` / `Minimize2`) toggles `full`.
  - Collapse button (`PanelLeftClose`) animates a ghost flying to the sidebar "Closed tiles" dock and moves tile to `unpinned`.
  - Refresh button (`RefreshCw`) remounts that tile's body with an incremented `refreshKey` and records `refreshed HH:MM`; disabled when offline.
  - Auto-refresh timer every 5 minutes remounts pinned widget bodies (same mechanisms as refresh button).
  - Escape exits full screen.
- **Closed tiles dock (in the sidebar):** lists `order.unpinned` tiles in a 2-column grid; click a chip to restore (re-pin), drag a chip onto the board to restore. Restored tiles cascade in with staggered `is-entering` animation; collapsed tiles fly out as ghost portals (`exit-ghost` CSS). Board shows "Collapse all" when pinned tiles exist, and an empty-board state with "Restore all N tiles" plus clickable chips for closed tiles.
- **Animations (reference only):** FLIP reorder/scale animation (340ms), exit ghost 460ms cleanup, 28ms stagger, enter stagger 42ms; `prefers-reduced-motion` and Motion preset `off` disable structural animation.
- **Sidebar badge counts (`SystemCountsBridge`):** mounted once in `ControlPanel`; on each metrics update calls `reportWidgetCount(id, count)` with:
  - `cpu`: `Math.round(metrics.cpu)`
  - `gpu`: `Math.round(metrics.gpu.usage)`
  - `ram`: `Math.round((ramUsed / ramTotal) * 100)`
  - `disk`: `Math.round(usedTotal / totalTotal * 100)` across all drives (0 if total is 0)
  - `network`: `Math.round(metrics.netDown)` (download Mb/s)
  - `processes`: `metrics.processes.length`
  - Counts are held in an in-memory external store (`components/widget-counts.tsx`) consumed by the sidebar badges.
- **`systemView` preference:** `lib/workspace-preferences.ts` defines `systemView: SystemView` (default `"home"`) and validates it, but the current `SystemHome` always renders the board regardless of `systemView`. A standalone widget does not need this field unless it implements single-view navigation.

---

## 7. Visual Tokens & Helper Components (Reference)

The original uses a dark glassmorphic style (`glass-panel`, `glass-subtle`, `liquid-btn`, `.expand-card`) with CSS variables on `:root` (e.g. `--panel-rgb`, `--panel-alpha`, `--card-accent`, `--hover-lift`, `--hover-scale`). The receiving widget may adopt any style; the useful constants are:

- **Card:** `border-radius: 22px`, `overflow: hidden`, `min-height: 350px` (normal tiles override with `aspect-ratio: 1/1` and `min-height: 0`), `border-top: 3px solid var(--card-accent)` on the header, header min-height `84px`, body padding `1rem 1rem 1.15rem`.
- **Runtime line:** min-height `32px`, font-size `0.7rem`, color `rgba(186, 230, 253, 0.54)`.
- **Per-widget meter gradients:**
  - CPU (default): `from-cyan-400 to-fuchsia-500`
  - GPU: `from-emerald-300 to-lime-400`
  - RAM: `from-violet-400 to-fuchsia-500`
  - Disk: `from-sky-400 to-emerald-300`
- **Sparkline colors:** CPU `#22d3ee`, GPU `#34d399`, RAM `#c084fc`.
- **SpeedChart colors:** download `#34d399`, upload `#38bdf8`.
- **VRAM bar gradient:** `from-emerald-300 to-teal-400`; allowed to clamp at 0–100%.
- **Typography:** big values `text-2xl font-semibold tracking-tight tabular-nums`; secondary text `text-[11px]`/`text-xs` in muted white (`text-white/70`, `text-white/55`, `text-white/45`); process names `text-xs font-medium`, PID `text-[10px] text-white/40`.

---

## 8. Collector Reference

### 8.1 Windows — `scripts/system-telemetry.ps1` (768 lines)

**Invocation (by API route):**
```
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File scripts/system-telemetry.ps1 -OutFile <snapshot.json> -ParentPid <pid>
```
**Parameters:** `-OutFile` (required string), `-ParentPid` (int, default 0), `-IntervalMs` (int, default 1000), `-HistoryLength` (int, default 24).

**What it samples**
1. **Static host info** (once at startup):
   - `Get-CimInstance Win32_Processor` → `cpuName` (strips trailing `@ ...`), `NumberOfLogicalProcessors`, fallback frequency `MaxClockSpeed / 1000` (GHz) or `3.0`.
   - `Get-CimInstance Win32_OperatingSystem` → `hostLabel` (strips leading `Microsoft `), `ramTotalGB` (from `TotalVisibleMemorySize` / 1024 / 1024, 1 decimal), `LastBootUpTime`.
2. **GPU adapter discovery** via embedded C# `Add-Type` interop:
   - `HudDxgi` P/Invokes `dxgi.dll` (`CreateDXGIFactory1` → `IHudDxgiFactory1.EnumAdapters1` → `IHudDxgiAdapter1.GetDesc1`), returning adapter Name, LUID string (`luid_0xHHHHHHHH_0xHHHHHHHH`), DedicatedVideoMemory, SharedSystemMemory, VendorId.
   - Filters out adapter names matching `(?i)Microsoft Basic|Parsec Virtual|Virtual Display|Remote Desktop`; keeps adapters with dedicated or shared memory > 0.
   - Sorts by DedicatedVideoMemory desc, then SharedSystemMemory desc; picks the first.
   - Fallback: `Win32_VideoController` first non-excluded adapter (LUID empty, memory from `AdapterRAM`).
3. **`nvidia-smi`** (optional, found on PATH or `%ProgramFiles%\NVIDIA Corporation\NVSMI\nvidia-smi.exe`):
   - Queries `name,utilization.gpu,memory.used,memory.total,temperature.gpu,clocks.gr,power.draw,fan.speed` with `--format=csv,noheader,nounits`.
   - Matches the chosen adapter by name (multi-GPU index); values parsed to nullable numbers.
4. **LibreHardwareMonitor / OpenHardwareMonitor WMI bridge** (optional; requires admin-running LHM/OHM):
   - Tries namespaces `root/LibreHardwareMonitor` then `root/OpenHardwareMonitor`, reads all `Sensor` instances.
   - CPU temps: identifiers matching `^/(intelcpu|amdcpu)/`, values in (−20, 125) °C; prefers sensor names matching `package|tctl|tdie|t die|core max`, otherwise max of pool.
   - GPU temps: identifiers matching `^/gpu`; prefers `gpu core|gpu temp|edge`, otherwise max; fan: `Fan` type with name matching `gpu|fan`; clock: `Clock` name matching `core|graphics|gpu`; power: `Power` name matching `gpu`.
   - Fan unit from LHM defaults to `rpm`.
5. **PDH counters** via embedded C# `HudPdh` (pdh.dll P/Invoke; one query opened at startup, warmed with a collect + 1s sleep):
   - `\Processor Information(_Total)\% Processor Time`
   - `\Processor Information(_Total)\Processor Frequency`
   - `\Processor Information(_Total)\% Processor Performance`
   - `\Memory\Available MBytes`
   - `\GPU Adapter Memory(*)\Dedicated Usage`
   - `\GPU Engine(*)\Utilization Percentage`
   - `\Thermal Zone Information(*)\High Precision Temperature`
   - `\Thermal Zone Information(*)\Temperature`
   - `\Network Interface(*)\Bytes Received/sec`
   - `\Network Interface(*)\Bytes Sent/sec`
6. **Per-tick loop** (~1s):
   - Checks the parent process (every 5 iterations) when `ParentPid > 0`; exits if parent is gone.
   - **GPU resolve** (startup): finds the `GPU Adapter Memory` instance starting with `${LUID}_phys_0` matching an adapter; `gpuVramTotalGB` = `DedicatedVideoMemory/1GB` rounded 1 decimal, or `SharedSystemMemory` if dedicated ≤ 0.
   - **CPU:** `cpuPct = clamp(Single(% Processor Time), 0, 100)`; effective frequency: `freqBase` (Processor Frequency, fallback `MaxClockSpeed`) × `perfPct/100` (default 1 if perf ≤ 0) / 1000 → clamped `0.4–6.5` GHz.
   - **RAM:** `availMB`; `ramUsedGB = clamp(ramTotalGB − availMB/1024, 0.1, ramTotalGB)`; `ramPct = ramUsedGB / ramTotalGB × 100`.
   - **CPU temp:** prefer LHM `cpuTemp`; otherwise ACPI thermal zones: max High Precision Temperature > 0 → `value/10 − 273.15`; else max Temperature > 0 → `value − 273.15`; keep if in (−20, 125) °C, else null.
   - **GPU usage / VRAM:** matching `LUID_phys_0` Dedicated Usage → `vramUsedGB`; if total ≤ 0 and used > 0, total = `ceil(vramUsedGB)`. GPU Engine instances containing the LUID: parse `_engtype_<engineType>`, sum per engine type, `gpuUsage = max(sums)` clamped 0–100.
   - **NVIDIA overrides:** if LUID missing or zero VRAM, fill `gpuUsage` (clamped), `vramUsedGB = memoryUsed/1024`, `gpuVramTotalGB = memoryTotal/1024` rounded, name. Sensors: LHM values first, then `nvidia-smi` overrides; `fanUnit` = `percent` if nvidia fan came from smi, else `rpm`.
   - **Network:** sum `Bytes Received/sec` and `Bytes Sent/sec` across NICs, skipping keys matching `(?i)loopback|isatap|teredo|pseudo`; Mb/s = `bytes * 8 / 1e6`, min 0, rounded 2.
   - **Processes:** `Get-Process`, skipping the collector's own PID, PID 0, `Idle`, `System Idle Process`. CPU% from CPU seconds delta (`TotalProcessorTime`) / elapsed / logical cores × 100; aggregate by lowercase `ProcessName` (sum CPU, sum WorkingSet64, track PID with largest working set). All procs → top 12 by CPU ∪ top 12 by RAM (dedup by lowercase name), sorted CPU desc; output `{pid, name, cpu (round 1), ram (round 2, GB)}`. First tick has 0% CPU because no delta baseline exists.
   - **Drives:** `Win32_LogicalDisk` DriveType 2 or 3, skip null/≤0 size, `label = VolumeName or "Local Disk"`, `filesystem = FileSystem or "Unknown"`, `used = total − free` rounded 1, `total` rounded 1; sorted by DeviceID.
   - **Histories:** 5 arrays of length `HistoryLength` (24), 2 decimals. First tick seeds every slot with the current reading; later ticks push the new value and drop the oldest. `history` = CPU %, `ramHistory` = RAM %, `gpuHistory` = GPU %, `netDownHistory` = Mb/s, `netUpHistory` = Mb/s.
   - **Uptime:** `max(0, int((now − LastBootUpTime).TotalSeconds))`.
   - **Output:** `{ available: true, metrics: { ... } }` compressed JSON (`ConvertTo-Json -Depth 8 -Compress`), written atomically via `<OutFile>.tmp` then `Replace`/`Move`; errors append to `<OutFile>.error.log`.

### 8.2 macOS / Linux — `scripts/system-telemetry-portable.mjs` (513 lines)

**Invocation:** `node scripts/system-telemetry-portable.mjs --out <snapshot.json> --parent <pid> [--interval 1000] [--history 24]`
**Uses only Node built-ins + shells out to OS tools; no native addons; no admin required.**

**Probes**
- **Host:** `hostLabel` = `macOS ${os.release()}` (darwin) or `${os.type()} ${os.release()}`; `cpuName` from `os.cpus()[0].model` (strips `@...`); `ramTotalGB = round(os.totalmem()/1024^3, 1)`.
- **GPU detect (once):**
  - macOS: `system_profiler SPDisplaysDataType` → `Chipset Model:` name; `VRAM` parsed to GB (if given as MB, /1024).
  - Linux: `nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits`, else `lspci` line matching `VGA compatible controller|3D controller`.
- **CPU usage:** macOS: `top -l 1 -n 0` parsing `CPU usage: X% user, Y% sys`; fallback `ps -A -o %cpu=` sum / logical cores. Linux: `/proc/stat` `cpu ` line delta `(1 − idleDelta/totalDelta) * 100` (idle includes iowait; first sample 0%).
- **RAM used:** macOS: `vm_stat` page size × (Pages active + wired down + compressor); Linux: `/proc/meminfo` `MemTotal − MemAvailable` KiB.
- **Network:** macOS: `netstat -ib` skipping interface names `^lo|utun|awdl|llw` (in bytes col 6, out bytes col 9, summed). Linux: `/proc/net/dev` skipping `lo` (rx = col 0, tx = col 8). Convert to Mb/s via byte delta × 8 / 1e6 / elapsed seconds (min 0).
- **GPU metrics:** Linux only via `nvidia-smi --query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu,clocks.gr,power.draw,fan.speed --format=csv,noheader,nounits` → usage clamp, `memoryUsed/Total = MiB/1024`, temp/clock/power/fan nullable. macOS: GPU usage etc. stay 0/null (name/vram only). `fanUnit` always `"percent"`.
- **CPU freq:** macOS `sysctl -n hw.cpufrequency_max` / 1e9; Linux first `cpu MHz` in `/proc/cpuinfo` / 1000; else 0.
- **CPU temp:** Linux `/sys/class/thermal/thermal_zone*/temp` (values > 1000 / 1000, keep 5–120 °C, max); macOS null.
- **Drives:** `df -kP`; skip `/dev/loop*`; on Linux keep mounts matching `^/(dev|run/media|media|mnt)` or `/`; skip tiny mounted devices (< 0.01 GB); id = macOS `"Macintosh HD"` for `/` or mount strip `/Volumes/`, Linux device path without `/dev/`; label = `"System"` for `/` else mount path; filesystem = macOS `"APFS"`, Linux `"LVM"` for `/dev/mapper`, else `"ext4"`; used/total GB rounded 1; max 6 drives.
- **Processes:** `ps` (`-A -o pid=,%cpu=,rss=,comm=` on macOS, `-eo pid=,%cpu=,rss=,comm=` on Linux); skip self; `name = path.basename(comm).slice(0,32)`; `cpu` clamped 0–100 rounded 1 (`%cpu` from `ps` is per-process, not normalized across cores); `ram = rss / 1024^2` GB rounded 2; sorted CPU desc, top 12.
- **Histories:** same 5 arrays of length 24, 2 decimals, seeded on first sample then pushed/dropped.
- **Uptime:** `Math.floor(os.uptime())`.
- **Output & lifecycle:** same snapshot shape; atomic tmp + rename/copy fallback; parent PID check via `process.kill(pid, 0)` every 5 iterations; handles SIGTERM/SIGINT.

### 8.3 Platform support summary

| Capability | Windows (`ps1`) | macOS | Linux |
|---|---|---|---|
| CPU load, frequency | PDH + `Win32_Processor` | `top` / `ps`; `sysctl` | `/proc/stat`, `/proc/cpuinfo` |
| CPU temp | LHM/OHM sensor → ACPI thermal zone fallback | — (null) | `/sys/class/thermal` |
| RAM | PDH `Available MBytes` | `vm_stat` | `/proc/meminfo` |
| GPU name / VRAM | DXGI + PDH GPU Adapter Memory | `system_profiler` | `nvidia-smi` / `lspci` |
| GPU usage / sensors | PDH GPU Engine; LHM/OHM and/or `nvidia-smi` for temp/clock/power/fan | — (usage 0, sensors null) | `nvidia-smi` |
| Network Mb/s | PDH NIC counters | `netstat -ib` | `/proc/net/dev` |
| Drives | `Win32_LogicalDisk` | `df -kP` | `df -kP` |
| Processes | `Get-Process` (aggregated by name) | `ps` | `ps` |

**Known quirks / limitations**
- Windows live sample from the reference machine shows `cpuTemp: 27.9` (ACPI thermal zone), while GPU sensors (`temp`, `clock`, `power`, `fan`) are `null` because the AMD card has no `nvidia-smi` and no LHM/OHM daemon was running; the payload explicitly supports nullable sensors.
- `cpuTemp` may be null on macOS and when Linux thermal zones are unreadable.
- Windows GPU usage requires PDH GPU Engine instances matching the selected adapter LUID; otherwise it stays 0 unless `nvidia-smi` covers it.
- Portable collector's `ps %cpu` is per-process; values can exceed 100 on multi-threaded processes across cores? (clamped to 0–100 in the script).
- The API route returns `starting: true` forever on a supported platform if the script file is missing.
- The portable collector's macOS GPU section intentionally skips `nvidia-smi` (not supported on modern macOS).

---

## 9. Simulated Fallback Telemetry (`lib/mock-metrics.ts`)

Used when the live collector is unavailable (unsupported platform → immediate; otherwise after a 12s boot timeout). Keeps a believable moving picture:

- **Constants:** `CPU_NAME = "11th Gen Intel(R) Core(TM) i7-11700K"`, `GPU_NAME = "AMD Radeon RX 6900 XT"`.
- **Seeded drives:** `C:` Local Disk NTFS 718.4/930.3 GB; `D:` Data NTFS 694.5/931.5 GB.
- **Seeded processes:** 14 rows (chrome, cursor, node, dwm, explorer, spotify, discord, msedge, steam, dropbox, whatsapp, powershell, searchhost, code) with initial CPU/RAM values; each tick jittered and sorted CPU desc.
- **Initial snapshot:** `live: false`, `hostLabel: "Simulated host"`, CPU 34%, 3.6 GHz, 51°C; RAM 9.4/16 GB; GPU 24% usage, VRAM 4.8/16 GB, 49°C, 1850 MHz, 86 W, 940 RPM; netUp 1.2 / netDown 8.4 Mb/s; uptime 14h 42m; 24-point histories with random seeds.
- **`walk(prev, volatility, min, max)`:** `clamp(prev + (Math.random() − 0.48) × volatility, min, max)`.
- **`nextMetrics(prev)`:** evolves each value within bounds, increments uptime by 1s, pushes new values onto histories (dropping the oldest), keeps `live` and `hostLabel` from previous.
- **`formatUptime(sec)`:** `"<h>h <m>m"` (used by the Network tile's uptime footer).

---

## 10. Standalone Widget Build Checklist

1. **Data source**: pick one — (a) call `GET /api/system-metrics` from the same Next.js app, (b) port `app/api/system-metrics/route.ts` + `scripts/` into the new app, or (c) spawn the collectors directly (PowerShell script on Windows, Node script on macOS/Linux) and read the JSON snapshot.
2. **Polling store**: replicate `hooks/use-metrics.ts` semantics — 1s poll (3s reduced motion), 2.5s timeout, no-store fetch, in-flight guard, history merge fallback, 12s boot timeout before showing simulated telemetry, `live` flag.
3. **Widgets**: render the 6 widget types per Section 5, using the fields and formatting rules above (uptime + host status are part of the Network tile footer).
4. **Resilience**: handle `cpuTemp == null`, `gpu.temp/clock/power/fan == null`, `gpu.memoryTotal == 0`, empty `drives` / `processes`, and missing history arrays (client should synthesize via `mergeSnapshot`).
5. **Optional enhancements naturally supported by payload**: show GPU temp/clock/power/fan when non-null; show drive filesystem; show `hostLabel` and live/simulated indicator; sidebar badges (Section 6); pin/unpin/reorder/size persistence keys.
6. **Styling**: free choice — avoid depending on HUD Dash CSS; the original styles are Tailwind utility classes + CSS custom properties documented in Section 7.

---

## 11. Source Code Appendix

Every file below is copied verbatim from the `glass-dash` repo. Framework-specific imports (`@/...`, React 19, Recharts, `lucide-react`, Tailwind) are from the original implementation; adapt as needed for the standalone widget.

### 11.1 `lib/types.ts`

```ts
export type WidgetType =
  | "cpu"
  | "ram"
  | "gpu"
  | "disk"
  | "network"
  | "processes";

export type ProcessRow = {
  pid: number;
  name: string;
  cpu: number;
  ram: number;
};

export type DriveRow = {
  id: string;
  label: string;
  filesystem: string;
  used: number;
  total: number;
};

export type GpuMetrics = {
  name: string;
  usage: number;
  memoryUsed: number;
  memoryTotal: number;
  /** Null when the local collector/OS does not expose the sensor. */
  temp: number | null;
  clock: number | null;
  power: number | null;
  fan: number | null;
  /** Unit for the fan reading ("rpm" or "%"). */
  fanUnit?: "rpm" | "percent";
};

export type MetricsSnapshot = {
  /** True when the values came from the local OS telemetry collector. */
  live?: boolean;
  hostLabel?: string;
  cpuName: string;
  cpu: number;
  cpuFreq: number;
  cpuTemp: number | null;
  ramUsed: number;
  ramTotal: number;
  gpu: GpuMetrics;
  drives: DriveRow[];
  netUp: number;
  netDown: number;
  uptimeSec: number;
  processes: ProcessRow[];
  history: number[];
  ramHistory: number[];
  gpuHistory: number[];
  netDownHistory: number[];
  netUpHistory: number[];
};

export function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${String(value)}`);
}
```
### 11.2 `lib/system-monitors.ts`

```ts
export type SystemView =
  | "home"
  | "cpu"
  | "gpu"
  | "ram"
  | "disk"
  | "network"
  | "processes";

export type SystemMonitorMeta = {
  id: Exclude<SystemView, "home">;
  label: string;
  blurb: string;
};

export const SYSTEM_MONITORS: SystemMonitorMeta[] = [
  { id: "cpu", label: "CPU", blurb: "Load, clock, and temperature" },
  { id: "gpu", label: "GPU", blurb: "Core load, VRAM, temp, and clock" },
  { id: "ram", label: "Memory", blurb: "RAM usage and top consumers" },
  { id: "disk", label: "Disk", blurb: "Per-drive storage" },
  { id: "network", label: "Network", blurb: "Download, upload, and uptime" },
  { id: "processes", label: "Processes", blurb: "Top running processes" },
];
```
### 11.3 `lib/widgets.ts`

```ts
import type { WidgetType } from "@/lib/types";

export const WIDGET_CATALOG: Record<
  WidgetType,
  { title: string; accent: string }
> = {
  cpu: { title: "CPU", accent: "bg-cyan-400" },
  gpu: { title: "GPU", accent: "bg-emerald-400" },
  ram: { title: "Memory", accent: "bg-violet-400" },
  disk: { title: "Disk", accent: "bg-emerald-400" },
  network: { title: "Network", accent: "bg-emerald-400" },
  processes: { title: "Top processes", accent: "bg-rose-400" },
};
```
### 11.4 `lib/boards.ts`

```ts
import { AI_TOOLS } from "@/lib/ai-tools";
import { APPS, HOME_LIST_APPS } from "@/lib/apps";
import { SYSTEM_MONITORS } from "@/lib/system-monitors";

export type BoardId = "apps" | "ai" | "system";

export type BoardConfig = {
  orderKey: string;
  sizesKey: string;
  allIds: string[];
  defaultPinned: string[];
  labels: Record<string, string>;
};

const APP_IDS = APPS.map((app) => app.id);
const AI_IDS = AI_TOOLS.map((tool) => tool.id);
const SYSTEM_IDS = SYSTEM_MONITORS.map((monitor) => monitor.id);

export const BOARD_CONFIG: Record<BoardId, BoardConfig> = {
  apps: {
    orderKey: "hud-apps-widgets-v1",
    sizesKey: "hud-apps-widget-sizes-v1",
    allIds: APP_IDS,
    defaultPinned: HOME_LIST_APPS,
    labels: Object.fromEntries(APPS.map((app) => [app.id, app.label])),
  },
  ai: {
    orderKey: "hud-ai-widgets-v1",
    sizesKey: "hud-ai-widget-sizes-v1",
    allIds: AI_IDS,
    defaultPinned: AI_IDS.slice(0, 3),
    labels: Object.fromEntries(AI_TOOLS.map((tool) => [tool.id, tool.label])),
  },
  system: {
    orderKey: "hud-system-widgets-v1",
    sizesKey: "hud-system-widget-sizes-v1",
    allIds: SYSTEM_IDS,
    defaultPinned: ["cpu", "gpu", "ram", "disk", "network"],
    labels: Object.fromEntries(
      SYSTEM_MONITORS.map((monitor) => [monitor.id, monitor.label])
    ),
  },
};
```

### 11.5 `lib/board-events.ts`

```ts
"use client";

export const COLLAPSE_TILE_EVENT = "hud:collapse-tile";
export const RESTORE_TILE_EVENT = "hud:restore-tile";
export const RESTORE_ALL_EVENT = "hud:restore-all";
export const DOCK_PULSE_EVENT = "hud:closed-dock-pulse";
export const DOCK_DEPART_EVENT = "hud:closed-dock-depart";

export type DockDepartDetail = {
  durationMs: number;
};

export type CollapseTileDetail = {
  id: string;
};

export type RestoreTileDetail = {
  id: string;
};

/**
 * Ask the mounted board to collapse a tile with its fly-to-dock animation.
 * Returns true when a board handled the request so the caller can skip an
 * immediate store update (the board unpins the tile once the animation ends).
 */
export function requestTileCollapse(id: string): boolean {
  if (typeof window === "undefined") return false;
  const event = new CustomEvent<CollapseTileDetail>(COLLAPSE_TILE_EVENT, {
    detail: { id },
    cancelable: true,
  });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

/**
 * Ask the mounted board to restore a closed tile onto the grid so existing
 * tiles reflow inside one shared View Transition.
 */
export function requestTileRestore(id: string): boolean {
  if (typeof window === "undefined") return false;
  const event = new CustomEvent<RestoreTileDetail>(RESTORE_TILE_EVENT, {
    detail: { id },
    cancelable: true,
  });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

/** Ask the mounted board to restore every closed tile at once. */
export function requestBoardRestoreAll(): boolean {
  if (typeof window === "undefined") return false;
  const event = new Event(RESTORE_ALL_EVENT, { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

/** Pulse the collapsed-tiles dock when a tile lands in it. */
export function pulseClosedDock() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(DOCK_PULSE_EVENT));
}

/** Outline the collapsed-tiles dock while a collapsed ghost is in flight. */
export function signalDockInFlight(durationMs: number) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<DockDepartDetail>(DOCK_DEPART_EVENT, {
      detail: { durationMs },
    })
  );
}
```

### 11.6 `app/api/system-metrics/route.ts`

```ts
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
```

### 11.7 `hooks/use-metrics.ts`

```ts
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
```

### 11.8 `components/system/system-home.tsx`

```tsx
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
```
### 11.9 `components/widgets/system-widgets.tsx`

```tsx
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
  | "processes";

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
    <ul className="space-y-1">
      {rows.slice(0, limit).map((row) => (
        <li
          key={row.pid}
          className="flex items-center justify-between gap-2 text-xs"
        >
          <span className="min-w-0 truncate font-medium">
            {row.name}
            <span className="ml-1 text-[10px] font-normal text-white/40">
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
        <div className="space-y-2">
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl font-semibold leading-none tracking-tight">
              {metrics.cpu.toFixed(0)}%
            </span>
            <span className="text-[11px] text-white/70">
              {metrics.cpuFreq.toFixed(2)} GHz
              {metrics.cpuTemp !== null
                ? ` · ${metrics.cpuTemp.toFixed(0)}°C`
                : ""}
            </span>
          </div>
          <p
            className="truncate text-[11px] font-medium text-white/75"
            title={metrics.cpuName}
          >
            {metrics.cpuName}
          </p>
          <Meter value={metrics.cpu} />
          <Sparkline data={metrics.history} className="h-10 w-full" />
        </div>
      );
    case "gpu": {
      const gpu = metrics.gpu;
      const vramPct =
        gpu.memoryTotal > 0 ? (gpu.memoryUsed / gpu.memoryTotal) * 100 : 0;
      return (
        <div className="space-y-2">
          <div className="glass-subtle rounded-md px-2 py-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="text-white/55">VRAM</span>
              <span className="font-medium tabular-nums text-white/85">
                {gpu.memoryUsed.toFixed(1)} / {gpu.memoryTotal} GB ·{" "}
                {vramPct.toFixed(0)}%
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-[3px] bg-white/10">
              <div
                className="h-full rounded-[2px] bg-gradient-to-r from-emerald-300 to-teal-400 transition-[width] duration-700"
                style={{ width: `${Math.min(100, Math.max(0, vramPct))}%` }}
              />
            </div>
          </div>
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl font-semibold leading-none tracking-tight">
              {gpu.usage.toFixed(0)}%
            </span>
            <span className="text-[11px] text-white/70">GPU load</span>
          </div>
          <p
            className="truncate text-[11px] font-medium text-white/75"
            title={gpu.name}
          >
            {gpu.name}
          </p>
          <Meter value={gpu.usage} color="from-emerald-300 to-lime-400" />
          <Sparkline
            data={metrics.gpuHistory}
            color="#34d399"
            domain={autoPercentDomain(metrics.gpuHistory)}
            className="h-10 w-full"
          />
        </div>
      );
    }
    case "ram": {
      const pct = (metrics.ramUsed / metrics.ramTotal) * 100;
      return (
        <div className="space-y-2">
          <div className="flex items-end justify-between">
            <span className="text-2xl font-semibold leading-none tracking-tight">
              {metrics.ramUsed.toFixed(1)}
              <span className="ml-1 text-xs font-medium text-white/70">GB</span>
            </span>
            <span className="text-[11px] text-white/70">
              of {metrics.ramTotal} GB · {pct.toFixed(0)}%
            </span>
          </div>
          <Meter value={pct} color="from-violet-400 to-fuchsia-500" />
          <Sparkline
            data={metrics.ramHistory}
            color="#c084fc"
            domain={autoPercentDomain(metrics.ramHistory)}
            className="h-10 w-full"
          />
          <details className="group glass-subtle rounded-lg text-xs">
            <summary className="flex cursor-pointer list-none items-center justify-between px-2.5 py-1.5 text-[11px] font-medium text-white/70 transition hover:text-white">
              Top processes by memory
              <ChevronDown className="h-3 w-3 transition group-open:rotate-180" />
            </summary>
            <div className="border-t border-white/8 px-2.5 py-1.5">
              <ProcessLines rows={topByMemory} limit={4} lead="ram" />
            </div>
          </details>
        </div>
      );
    }
    case "disk":
      return (
        <ul className="space-y-2">
          {metrics.drives.map((drive) => {
            const pct = (drive.used / drive.total) * 100;
            const free = drive.total - drive.used;
            return (
              <li key={drive.id} className="glass-subtle rounded-lg px-2.5 py-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium">
                    {drive.id}
                    <span className="ml-1 text-[11px] font-normal text-white/55">
                      {drive.label}
                    </span>
                  </span>
                  <span className="text-[11px] tabular-nums text-white/70">
                    {pct.toFixed(0)}% · {formatGb(free)} free
                  </span>
                </div>
                <div className="mt-1.5">
                  <Meter value={pct} color="from-sky-400 to-emerald-300" />
                </div>
                <p className="mt-1 text-[10px] tabular-nums text-white/50">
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
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div className="glass-subtle rounded-lg px-2.5 py-1.5">
              <p className="flex items-center gap-1.5 text-[11px] text-white/70">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Download
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums leading-tight">
                {metrics.netDown.toFixed(1)}
                <span className="ml-1 text-[11px] text-white/70">Mb/s</span>
              </p>
            </div>
            <div className="glass-subtle rounded-lg px-2.5 py-1.5">
              <p className="flex items-center gap-1.5 text-[11px] text-white/70">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                Upload
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums leading-tight">
                {metrics.netUp.toFixed(1)}
                <span className="ml-1 text-[11px] text-white/70">Mb/s</span>
              </p>
            </div>
          </div>
          <SpeedChart
            download={metrics.netDownHistory}
            upload={metrics.netUpHistory}
            className="h-14 w-full"
          />
          <div className="flex items-center justify-between gap-2 text-[11px] text-white/70">
            <span className="flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  metrics.live ? "bg-emerald-400" : "bg-amber-300"
                }`}
              />
              {metrics.live
                ? metrics.hostLabel ?? "Local host"
                : "Simulated host"}
            </span>
            <span className="tabular-nums">
              Uptime {formatUptime(metrics.uptimeSec)}
            </span>
          </div>
        </div>
      );
    case "processes":
      return (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wide text-white/45">
            <span>Process · PID</span>
            <span>CPU · Memory</span>
          </div>
          <ProcessLines rows={metrics.processes} limit={8} />
        </div>
      );
    default:
      return assertNever(type);
  }
}
```
### 11.10 `lib/mock-metrics.ts`

```ts
import type { DriveRow, MetricsSnapshot, ProcessRow } from "@/lib/types";

const CPU_NAME = "11th Gen Intel(R) Core(TM) i7-11700K";
const GPU_NAME = "AMD Radeon RX 6900 XT";

const DRIVES: DriveRow[] = [
  { id: "C:", label: "Local Disk", filesystem: "NTFS", used: 718.4, total: 930.3 },
  { id: "D:", label: "Data", filesystem: "NTFS", used: 694.5, total: 931.5 },
];

const PROCESS_SEEDS: ProcessRow[] = [
  { pid: 4820, name: "chrome", cpu: 7.4, ram: 2.8 },
  { pid: 6124, name: "cursor", cpu: 4.6, ram: 1.9 },
  { pid: 7348, name: "node", cpu: 8.2, ram: 1.4 },
  { pid: 1520, name: "dwm", cpu: 3.1, ram: 0.9 },
  { pid: 2040, name: "explorer", cpu: 1.2, ram: 0.6 },
  { pid: 3860, name: "spotify", cpu: 2.3, ram: 1.1 },
  { pid: 4412, name: "discord", cpu: 1.8, ram: 0.8 },
  { pid: 5216, name: "msedge", cpu: 3.6, ram: 1.3 },
  { pid: 5920, name: "steam", cpu: 1.1, ram: 0.7 },
  { pid: 3184, name: "dropbox", cpu: 0.4, ram: 0.5 },
  { pid: 6620, name: "whatsapp", cpu: 0.6, ram: 0.4 },
  { pid: 2804, name: "powershell", cpu: 1.5, ram: 0.3 },
  { pid: 1944, name: "searchhost", cpu: 0.2, ram: 0.2 },
  { pid: 8140, name: "code", cpu: 2.9, ram: 1.6 },
];

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function walk(prev: number, volatility: number, min: number, max: number) {
  return clamp(prev + (Math.random() - 0.48) * volatility, min, max);
}

export function createInitialMetrics(): MetricsSnapshot {
  const ramUsed = 9.4;
  const ramTotal = 16;
  const gpuUsage = 24;

  return {
    live: false,
    hostLabel: "Simulated host",
    cpuName: CPU_NAME,
    cpu: 34,
    cpuFreq: 3.6,
    cpuTemp: 51,
    ramUsed,
    ramTotal,
    gpu: {
      name: GPU_NAME,
      usage: gpuUsage,
      memoryUsed: 4.8,
      memoryTotal: 16,
      temp: 49,
      clock: 1850,
      power: 86,
      fan: 940,
    },
    drives: DRIVES,
    netUp: 1.2,
    netDown: 8.4,
    uptimeSec: 60 * 60 * 14 + 42 * 60,
    processes: seedProcesses(),
    history: Array.from({ length: 24 }, () => 20 + Math.random() * 40),
    ramHistory: Array.from(
      { length: 24 },
      () => (ramUsed / ramTotal) * 100 + (Math.random() - 0.5) * 7
    ),
    gpuHistory: Array.from(
      { length: 24 },
      () => gpuUsage + (Math.random() - 0.5) * 16
    ),
    netDownHistory: Array.from(
      { length: 24 },
      () => 3 + Math.random() * 18
    ),
    netUpHistory: Array.from(
      { length: 24 },
      () => 0.4 + Math.random() * 3.5
    ),
  };
}

function seedProcesses(): ProcessRow[] {
  return PROCESS_SEEDS.map((seed) => ({
    ...seed,
    cpu: clamp(seed.cpu + (Math.random() - 0.5) * 4, 0.2, 42),
    ram: clamp(seed.ram + (Math.random() - 0.5) * 0.3, 0.1, 4.5),
  })).sort((a, b) => b.cpu - a.cpu);
}

export function nextMetrics(prev: MetricsSnapshot): MetricsSnapshot {
  const cpu = walk(prev.cpu, 8, 8, 96);
  const ramUsed = walk(prev.ramUsed, 0.25, 4.2, prev.ramTotal - 0.8);
  const ramPct = (ramUsed / prev.ramTotal) * 100;
  const gpuUsage = walk(prev.gpu.usage, 7, 0, 98);
  const netUp = walk(prev.netUp, 0.8, 0.1, 12);
  const netDown = walk(prev.netDown, 2.2, 0.4, 48);
  const processes = prev.processes
    .map((row) => ({
      ...row,
      cpu: walk(row.cpu, 4, 0.2, 42),
      ram: walk(row.ram, 0.2, 0.1, 4.5),
    }))
    .sort((a, b) => b.cpu - a.cpu);

  return {
    live: prev.live,
    hostLabel: prev.hostLabel,
    cpuName: prev.cpuName,
    cpu,
    cpuFreq: walk(prev.cpuFreq, 0.15, 2.4, 4.8),
    cpuTemp: walk(prev.cpuTemp ?? 51, 1.6, 38, 86),
    ramUsed,
    ramTotal: prev.ramTotal,
    gpu: {
      ...prev.gpu,
      usage: gpuUsage,
      memoryUsed: walk(prev.gpu.memoryUsed, 0.18, 0.4, prev.gpu.memoryTotal - 0.4),
      temp: walk(prev.gpu.temp ?? 49, 1.4, 34, 86),
      clock: walk(prev.gpu.clock ?? 1850, 40, 800, 2650),
      power: walk(prev.gpu.power ?? 86, 10, 20, 320),
      fan: walk(prev.gpu.fan ?? 940, 35, 0, 2200),
    },
    drives: prev.drives,
    netUp,
    netDown,
    uptimeSec: prev.uptimeSec + 1,
    processes,
    history: [...prev.history.slice(1), cpu],
    ramHistory: [...prev.ramHistory.slice(1), ramPct],
    gpuHistory: [...prev.gpuHistory.slice(1), gpuUsage],
    netDownHistory: [...prev.netDownHistory.slice(1), netDown],
    netUpHistory: [...prev.netUpHistory.slice(1), netUp],
  };
}

export function formatUptime(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}
```

### 11.11 `components/dashboard/meter.tsx`

```tsx
export function Meter({
  value,
  max = 100,
  color = "from-cyan-400 to-fuchsia-500",
}: {
  value: number;
  max?: number;
  color?: string;
}) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className={`h-full rounded-full bg-gradient-to-r ${color} transition-[width] duration-700`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
```

### 11.12 `components/charts/sparkline.tsx`

```tsx
"use client";

import { useId } from "react";
import { Area, AreaChart, YAxis } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";

export function Sparkline({
  data,
  color = "#22d3ee",
  domain,
  className = "h-16 w-full",
}: {
  data: number[];
  color?: string;
  domain?: [number, number];
  className?: string;
}) {
  const gradientId = useId().replace(/:/g, "");
  const series = data.map((value, index) => ({ index, value }));
  return (
    <SizedChart className={className}>
      {({ width, height }) => (
        <AreaChart
          width={width}
          height={height}
          data={series}
          margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.45} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {domain ? (
            <YAxis hide domain={domain} width={0} />
          ) : null}
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      )}
    </SizedChart>
  );
}
```

### 11.13 `components/charts/speed-chart.tsx`

```tsx
"use client";

import { useId } from "react";
import { Area, AreaChart, YAxis } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";

export function SpeedChart({
  download,
  upload,
  className = "h-24 w-full",
}: {
  download: number[];
  upload: number[];
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const downGradient = `${uid}-down`;
  const upGradient = `${uid}-up`;
  const length = Math.max(download.length, upload.length);
  const series = Array.from({ length }, (_, index) => ({
    index,
    down: download[index] ?? 0,
    up: upload[index] ?? 0,
  }));
  const max = Math.max(10, ...download, ...upload) * 1.15;

  return (
    <SizedChart className={className}>
      {({ width, height }) => (
        <AreaChart
          width={width}
          height={height}
          data={series}
          margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id={downGradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity={0.42} />
              <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
            </linearGradient>
            <linearGradient id={upGradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.38} />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={[0, max]} width={0} />
          <Area
            type="monotone"
            dataKey="down"
            stroke="#34d399"
            strokeWidth={2}
            fill={`url(#${downGradient})`}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="up"
            stroke="#38bdf8"
            strokeWidth={2}
            fill={`url(#${upGradient})`}
            isAnimationActive={false}
          />
        </AreaChart>
      )}
    </SizedChart>
  );
}
```

### 11.14 `components/charts/sized-chart.tsx`

```tsx
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function SizedChart({
  className,
  children,
}: {
  className?: string;
  children: (size: { width: number; height: number }) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const update = () => {
      const next = { width: node.clientWidth, height: node.clientHeight };
      setSize((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next
      );
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const ready = size.width > 0 && size.height > 0;

  return (
    <div ref={ref} className={className}>
      {ready ? children(size) : null}
    </div>
  );
}
```

### 11.15 `components/widget-counts.tsx`

```tsx
"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

type Counts = Record<string, number>;

class CountsStore {
  private counts: Counts = {};
  private listeners = new Set<() => void>();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  set(id: string, count: number) {
    if (this.counts[id] === count) return;
    this.counts = { ...this.counts, [id]: count };
    this.notify();
  }

  clear(id: string) {
    if (this.counts[id] === undefined) return;
    const next = { ...this.counts };
    delete next[id];
    this.counts = next;
    this.notify();
  }

  getSnapshot() {
    return this.counts;
  }
}

const store = new CountsStore();
const EMPTY_COUNTS: Counts = {};

export function reportWidgetCount(id: string, count: number) {
  store.set(id, count);
}

function subscribeCounts(onChange: () => void) {
  return store.subscribe(onChange);
}

type WidgetCountsContextValue = {
  counts: Counts;
  reportCount: (id: string, count: number) => void;
  clearCount: (id: string) => void;
};

const WidgetCountsContext = createContext<WidgetCountsContextValue | null>(
  null
);

export function WidgetCountsProvider({ children }: { children: ReactNode }) {
  const counts = useSyncExternalStore(
    subscribeCounts,
    () => store.getSnapshot(),
    () => EMPTY_COUNTS
  );

  const value = useMemo(
    () => ({
      counts,
      reportCount: (id: string, count: number) => store.set(id, count),
      clearCount: (id: string) => store.clear(id),
    }),
    [counts]
  );

  return (
    <WidgetCountsContext.Provider value={value}>
      {children}
    </WidgetCountsContext.Provider>
  );
}

export function useWidgetCounts() {
  const ctx = useContext(WidgetCountsContext);
  if (!ctx) {
    throw new Error("useWidgetCounts must be used inside WidgetCountsProvider");
  }
  return ctx;
}
```

### 11.16 `hooks/use-widget-order.ts`

```ts
"use client";

import { useCallback, useMemo } from "react";
import {
  createPersistentStore,
  usePersistentStore,
  type PersistentStore,
} from "@/lib/persistent-store";

export type WidgetOrder = {
  pinned: string[];
  unpinned: string[];
};

function normalizeOrder(
  saved: Partial<WidgetOrder>,
  allIds: string[],
  defaultPinned: string[]
): WidgetOrder {
  const valid = new Set(allIds);
  const savedPinned = (saved.pinned ?? [])
    .filter((id) => valid.has(id))
    .filter((id, i, arr) => arr.indexOf(id) === i);
  const unpinned = (saved.unpinned ?? [])
    .filter((id) => valid.has(id) && !savedPinned.includes(id))
    .filter((id, i, arr) => arr.indexOf(id) === i);
  const pinned = savedPinned.length
    ? savedPinned
    : defaultPinned.filter((id) => valid.has(id) && !unpinned.includes(id));
  const seen = new Set([...pinned, ...unpinned]);
  const missing = allIds.filter((id) => !seen.has(id));

  return {
    pinned,
    unpinned: [...unpinned, ...missing],
  };
}

function defaultOrder(allIds: string[], defaultPinned: string[]): WidgetOrder {
  return {
    pinned: defaultPinned,
    unpinned: allIds.filter((id) => !defaultPinned.includes(id)),
  };
}

function parseStoredOrder(
  raw: string | null,
  allIds: string[],
  defaultPinned: string[]
): WidgetOrder {
  if (!raw) return defaultOrder(allIds, defaultPinned);
  try {
    return normalizeOrder(
      JSON.parse(raw) as Partial<WidgetOrder>,
      allIds,
      defaultPinned
    );
  } catch {
    return defaultOrder(allIds, defaultPinned);
  }
}

function areOrdersEqual(a: WidgetOrder, b: WidgetOrder): boolean {
  return (
    a.pinned.length === b.pinned.length &&
    a.unpinned.length === b.unpinned.length &&
    a.pinned.every((id, i) => id === b.pinned[i]) &&
    a.unpinned.every((id, i) => id === b.unpinned[i])
  );
}

type OrderStore = PersistentStore<WidgetOrder> & {
  setOrder: (next: Partial<WidgetOrder>) => void;
};

const stores = new Map<string, OrderStore>();

function getStore(
  key: string,
  allIds: string[],
  defaultPinned: string[]
): OrderStore {
  const existing = stores.get(key);
  if (existing) return existing;

  const base = createPersistentStore<WidgetOrder>({
    key,
    parse: (raw) => parseStoredOrder(raw, allIds, defaultPinned),
    equals: areOrdersEqual,
  });
  const store: OrderStore = {
    ...base,
    setOrder(next) {
      base.set(normalizeOrder(next, allIds, defaultPinned));
    },
  };
  stores.set(key, store);
  return store;
}

export function useWidgetOrder(
  key: string,
  allIds: string[],
  defaultPinned: string[]
) {
  const serverSnapshot = useMemo(
    () => defaultOrder(allIds, defaultPinned),
    [allIds, defaultPinned]
  );
  const order = usePersistentStore(
    useMemo(
      () => getStore(key, allIds, defaultPinned),
      [key, allIds, defaultPinned]
    ),
    serverSnapshot
  );

  const update = useCallback(
    (next: WidgetOrder) => {
      getStore(key, allIds, defaultPinned).setOrder(next);
    },
    [key, allIds, defaultPinned]
  );

  const reorderPinned = useCallback(
    (activeId: string, beforeId: string | null) => {
      const store = getStore(key, allIds, defaultPinned);
      const current = store.getSnapshot();
      const isPinning = !current.pinned.includes(activeId);
      const pinned = current.pinned.filter((id) => id !== activeId);
      const insertAt = beforeId ? pinned.indexOf(beforeId) : pinned.length;
      const nextPinned =
        insertAt === -1
          ? [...pinned, activeId]
          : [...pinned.slice(0, insertAt), activeId, ...pinned.slice(insertAt)];

      if (isPinning) {
        const unpinned = current.unpinned.filter((id) => id !== activeId);
        store.setOrder({ pinned: nextPinned, unpinned });
        return;
      }
      store.setOrder({ ...current, pinned: nextPinned });
    },
    [key, allIds, defaultPinned]
  );

  const unpin = useCallback(
    (activeId: string) => {
      const store = getStore(key, allIds, defaultPinned);
      const current = store.getSnapshot();
      if (!current.pinned.includes(activeId)) return;
      const pinned = current.pinned.filter((id) => id !== activeId);
      const unpinned = [
        ...current.unpinned.filter((id) => id !== activeId),
        activeId,
      ];
      store.setOrder({ pinned, unpinned });
    },
    [key, allIds, defaultPinned]
  );

  const unpinMany = useCallback(
    (activeIds: string[]) => {
      if (activeIds.length === 0) return;
      const store = getStore(key, allIds, defaultPinned);
      const current = store.getSnapshot();
      const moving = new Set(
        current.pinned.filter((id) => activeIds.includes(id))
      );
      if (moving.size === 0) return;
      const pinned = current.pinned.filter((id) => !moving.has(id));
      const moved = current.pinned.filter((id) => moving.has(id));
      const unpinned = [
        ...current.unpinned.filter((id) => !moving.has(id)),
        ...moved,
      ];
      store.setOrder({ pinned, unpinned });
    },
    [key, allIds, defaultPinned]
  );

  const restoreAll = useCallback(() => {
    const store = getStore(key, allIds, defaultPinned);
    const current = store.getSnapshot();
    if (current.unpinned.length === 0) return;
    store.setOrder({
      pinned: [...current.pinned, ...current.unpinned],
      unpinned: [],
    });
  }, [key, allIds, defaultPinned]);

  const togglePinned = useCallback(
    (activeId: string) => {
      const store = getStore(key, allIds, defaultPinned);
      const current = store.getSnapshot();
      if (current.pinned.includes(activeId)) {
        const pinned = current.pinned.filter((id) => id !== activeId);
        const unpinned = [
          ...current.unpinned.filter((id) => id !== activeId),
          activeId,
        ];
        store.setOrder({ pinned, unpinned });
        return;
      }
      const unpinned = current.unpinned.filter((id) => id !== activeId);
      store.setOrder({ pinned: [...current.pinned, activeId], unpinned });
    },
    [key, allIds, defaultPinned]
  );

  return {
    order,
    reorderPinned,
    unpin,
    unpinMany,
    restoreAll,
    togglePinned,
    update,
  };
}
```

### 11.17 `hooks/use-widget-sizes.ts`

```ts
"use client";

import { useCallback } from "react";
import {
  createPersistentStore,
  usePersistentStore,
  type PersistentStore,
} from "@/lib/persistent-store";

export type WidgetSize = "normal" | "wide" | "full";
export type WidgetSizes = Record<string, Exclude<WidgetSize, "normal">>;

const EMPTY_SIZES: WidgetSizes = {};

function parseSizes(raw: string | null): WidgetSizes {
  if (!raw) return EMPTY_SIZES;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return EMPTY_SIZES;
    const next: WidgetSizes = {};
    for (const [id, size] of Object.entries(parsed as Record<string, unknown>)) {
      if (size === "wide" || size === "full") next[id] = size;
    }
    return next;
  } catch {
    return EMPTY_SIZES;
  }
}

function areSizesEqual(a: WidgetSizes, b: WidgetSizes) {
  const entries = Object.entries(a);
  return (
    entries.length === Object.keys(b).length &&
    entries.every(([id, size]) => b[id] === size)
  );
}

const stores = new Map<string, PersistentStore<WidgetSizes>>();

function getStore(key: string) {
  const existing = stores.get(key);
  if (existing) return existing;
  const store = createPersistentStore<WidgetSizes>({
    key,
    parse: parseSizes,
    equals: areSizesEqual,
  });
  stores.set(key, store);
  return store;
}

export function useWidgetSizes(key: string) {
  const sizes = usePersistentStore(getStore(key), EMPTY_SIZES);

  const setSize = useCallback(
    (id: string, size: WidgetSize) => {
      const store = getStore(key);
      const current = store.getSnapshot();
      if ((current[id] ?? "normal") === size) return;
      const next = { ...current };
      if (size === "normal") delete next[id];
      else {
        // Only one tile can be full screen at a time.
        if (size === "full") {
          for (const [otherId, otherSize] of Object.entries(next)) {
            if (otherId !== id && otherSize === "full") delete next[otherId];
          }
        }
        next[id] = size;
      }
      store.set(next);
    },
    [key]
  );

  const toggleSize = useCallback(
    (id: string, size: "wide" | "full") => {
      const store = getStore(key);
      const current = store.getSnapshot();
      setSize(id, current[id] === size ? "normal" : size);
    },
    [key, setSize]
  );

  return { sizes, setSize, toggleSize };
}
```

### 11.18 `lib/persistent-store.ts`

```ts
"use client";

import { useCallback, useSyncExternalStore } from "react";
import { readStoredValue, writeStoredValue } from "@/lib/storage";

/**
 * Shared localStorage-backed store used by the preferences/data hooks.
 *
 * The store keeps one in-memory snapshot, persists JSON on every accepted
 * change, and syncs across tabs via the `storage` event. Components subscribe
 * through `usePersistentStore` so each hook only owns its parsing, equality,
 * and domain actions instead of duplicating listener plumbing.
 */
export type PersistentStore<T> = {
  readonly key: string;
  getSnapshot: () => T;
  set: (next: T) => void;
  refreshFromStorage: () => void;
  subscribe: (listener: () => void) => () => void;
};

export type PersistentStoreOptions<T> = {
  key: string;
  /** Parse the raw stored string (null when absent) into a valid snapshot. */
  parse: (raw: string | null) => T;
  serialize?: (value: T) => string;
  equals?: (a: T, b: T) => boolean;
};

export function createPersistentStore<T>({
  key,
  parse,
  serialize = (value) => JSON.stringify(value),
  equals = (a, b) => Object.is(a, b),
}: PersistentStoreOptions<T>): PersistentStore<T> {
  const listeners = new Set<() => void>();
  let value = parse(readStoredValue(key));

  function notify() {
    listeners.forEach((listener) => listener());
  }

  return {
    key,
    getSnapshot: () => value,
    set(next) {
      if (equals(value, next)) return;
      value = next;
      writeStoredValue(key, serialize(next));
      notify();
    },
    refreshFromStorage() {
      const next = parse(readStoredValue(key));
      if (equals(value, next)) return;
      value = next;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Subscribe a component to a persistent store. `serverSnapshot` must be a
 * stable value (constant or memoized) for hydration to settle cleanly.
 */
export function usePersistentStore<T>(
  store: PersistentStore<T>,
  serverSnapshot: T
): T {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const unsubscribe = store.subscribe(onChange);
      function onStorage(event: StorageEvent) {
        if (event.key === store.key) store.refreshFromStorage();
      }
      if (typeof window !== "undefined") {
        window.addEventListener("storage", onStorage);
      }
      return () => {
        unsubscribe();
        if (typeof window !== "undefined") {
          window.removeEventListener("storage", onStorage);
        }
      };
    },
    [store]
  );

  return useSyncExternalStore(
    subscribe,
    store.getSnapshot,
    () => serverSnapshot
  );
}
```

### 11.19 `lib/storage.ts`

```ts
/**
 * localStorage helper for HUD Dash.
 *
 * Keys are prefixed with `hud-`; values saved under the older `apex-` prefix
 * are read as a fallback so existing users keep their appearance, layout, and
 * task data after the rename. Writes are guarded because localStorage can
 * throw in private browsing or when the quota is exceeded.
 */

const KEY_PREFIX = "hud-";
const LEGACY_PREFIX = "apex-";

function legacyKeyFor(key: string): string | null {
  if (!key.startsWith(KEY_PREFIX)) return null;
  return `${LEGACY_PREFIX}${key.slice(KEY_PREFIX.length)}`;
}

export function readStoredValue(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const current = window.localStorage.getItem(key);
    if (current !== null) return current;
    const legacyKey = legacyKeyFor(key);
    if (!legacyKey) return null;
    return window.localStorage.getItem(legacyKey);
  } catch {
    return null;
  }
}

export function writeStoredValue(key: string, value: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeStoredValue(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
    const legacyKey = legacyKeyFor(key);
    if (legacyKey) window.localStorage.removeItem(legacyKey);
  } catch {
    // ignore
  }
}
```

### 11.20 `hooks/use-online-status.ts`

```ts
"use client";

import { useSyncExternalStore } from "react";

function subscribe(onStoreChange: () => void) {
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
  };
}

function getSnapshot() {
  return window.navigator.onLine;
}

function getServerSnapshot() {
  return true;
}

export function useOnlineStatus() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
```

### 11.21 `hooks/use-motion-enabled.ts`

```ts
"use client";

import { useEffect, useState } from "react";

/**
 * Structural animations (FLIP reorder, tile exit) should stop when the OS asks
 * for reduced motion OR when the appearance drawer's Motion preset is "off".
 */
export function useMotionEnabled() {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      const off = document.documentElement.dataset.motion === "off";
      setEnabled(!media.matches && !off);
    };
    update();
    media.addEventListener("change", update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"],
    });
    return () => {
      media.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  return enabled;
}
```

### 11.22 `scripts/system-telemetry.ps1`

```powershell
param(
  [Parameter(Mandatory = $true)][string]$OutFile,
  [int]$ParentPid = 0,
  [int]$IntervalMs = 1000,
  [int]$HistoryLength = 24
)

$ErrorActionPreference = 'Stop'

$nativeSource = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class HudPdh {
  [DllImport("pdh.dll", CharSet=CharSet.Unicode)]
  static extern uint PdhOpenQueryW(string szDataSource, IntPtr dwUserData, out IntPtr phQuery);
  [DllImport("pdh.dll", CharSet=CharSet.Unicode)]
  static extern uint PdhAddEnglishCounterW(IntPtr hQuery, string szFullCounterPath, IntPtr dwUserData, out IntPtr phCounter);
  [DllImport("pdh.dll")]
  static extern uint PdhCollectQueryData(IntPtr hQuery);
  [DllImport("pdh.dll", CharSet=CharSet.Unicode)]
  static extern uint PdhGetFormattedCounterArrayW(IntPtr hCounter, uint dwFormat, ref uint lpdwBufferSize, out uint lpdwItemCount, IntPtr itemBuffer);
  [DllImport("pdh.dll")]
  static extern uint PdhGetFormattedCounterValue(IntPtr hCounter, uint dwFormat, IntPtr lpdwType, out HudPdhValue pvValue);
  [DllImport("pdh.dll")]
  static extern uint PdhCloseQuery(IntPtr hQuery);

  const uint PDH_FMT_DOUBLE = 0x00000200;
  const uint PDH_FMT_NOCAP100 = 0x00008000;
  const uint PDH_MORE_DATA = 0x800007D2;

  [StructLayout(LayoutKind.Sequential)]
  public struct HudPdhValue {
    public uint CStatus;
    public uint Pad;
    public double Value;
  }

  public static IntPtr Open() {
    IntPtr q;
    uint st = PdhOpenQueryW(null, IntPtr.Zero, out q);
    if (st != 0) throw new Exception("PdhOpenQuery failed: " + st);
    return q;
  }

  public static IntPtr Add(IntPtr q, string path) {
    IntPtr c;
    uint st = PdhAddEnglishCounterW(q, path, IntPtr.Zero, out c);
    return st == 0 ? c : IntPtr.Zero;
  }

  public static void Collect(IntPtr q) {
    PdhCollectQueryData(q);
  }

  public static void Close(IntPtr q) {
    if (q != IntPtr.Zero) PdhCloseQuery(q);
  }

  public static double Single(IntPtr c, bool nocap) {
    if (c == IntPtr.Zero) return 0;
    HudPdhValue v;
    uint fmt = PDH_FMT_DOUBLE;
    if (nocap) fmt |= PDH_FMT_NOCAP100;
    uint st = PdhGetFormattedCounterValue(c, fmt, IntPtr.Zero, out v);
    return st == 0 ? v.Value : 0;
  }

  public static List<KeyValuePair<string,double>> Array(IntPtr c) {
    var list = new List<KeyValuePair<string,double>>();
    if (c == IntPtr.Zero) return list;
    uint size = 0;
    uint count = 0;
    uint st = PdhGetFormattedCounterArrayW(c, PDH_FMT_DOUBLE | PDH_FMT_NOCAP100, ref size, out count, IntPtr.Zero);
    if (st != PDH_MORE_DATA || size == 0) return list;
    IntPtr buf = Marshal.AllocHGlobal((int)size);
    try {
      st = PdhGetFormattedCounterArrayW(c, PDH_FMT_DOUBLE | PDH_FMT_NOCAP100, ref size, out count, buf);
      if (st != 0) return list;
      int itemSize = IntPtr.Size + 16;
      for (int i = 0; i < (int)count; i++) {
        IntPtr item = IntPtr.Add(buf, i * itemSize);
        IntPtr namePtr = Marshal.ReadIntPtr(item);
        string name = Marshal.PtrToStringUni(namePtr);
        uint status = (uint)Marshal.ReadInt32(item, IntPtr.Size);
        double val = BitConverter.Int64BitsToDouble(Marshal.ReadInt64(item, IntPtr.Size + 8));
        if (status == 0 && name != null) {
          list.Add(new KeyValuePair<string,double>(name, val));
        }
      }
    } finally {
      Marshal.FreeHGlobal(buf);
    }
    return list;
  }
}

[StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
public struct HudDxgiDesc1 {
  [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string Description;
  public uint VendorId;
  public uint DeviceId;
  public uint SubSysId;
  public uint Revision;
  public UIntPtr DedicatedVideoMemory;
  public UIntPtr DedicatedSystemMemory;
  public UIntPtr SharedSystemMemory;
  public long AdapterLuid;
  public uint Flags;
}

[ComImport, Guid("770aae78-f26f-4dba-a829-253c83d1b387"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IHudDxgiFactory1 {
  void SetPrivateData();
  void SetPrivateDataInterface();
  void GetPrivateData();
  void GetParent();
  [PreserveSig] int EnumAdapters(uint adapter, out IntPtr ppAdapter);
  [PreserveSig] int MakeWindowAssociation(IntPtr hwnd, uint flags);
  [PreserveSig] int GetWindowAssociation(out IntPtr hwnd);
  [PreserveSig] int CreateSwapChain(IntPtr device, IntPtr desc, out IntPtr swapChain);
  [PreserveSig] int CreateSoftwareAdapter(IntPtr module, out IntPtr adapterOut);
  [PreserveSig] int EnumAdapters1(uint adapter, out IHudDxgiAdapter1 ppAdapter);
  [PreserveSig] int IsCurrent();
}

[ComImport, Guid("29038f61-3839-4626-91fd-086879011a05"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IHudDxgiAdapter1 {
  void SetPrivateData();
  void SetPrivateDataInterface();
  void GetPrivateData();
  void GetParent();
  [PreserveSig] int EnumOutputs(uint output, out IntPtr ppOutput);
  [PreserveSig] int GetDesc(IntPtr desc);
  [PreserveSig] int CheckInterfaceSupport(ref Guid guid, out long umdVersion);
  [PreserveSig] int GetDesc1(out HudDxgiDesc1 desc);
}

public class HudGpuAdapter {
  public string Name;
  public string Luid;
  public ulong DedicatedVideoMemory;
  public ulong SharedSystemMemory;
  public uint VendorId;
}

public static class HudDxgi {
  [DllImport("dxgi.dll")]
  static extern int CreateDXGIFactory1(ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IHudDxgiFactory1 factory);

  public static List<HudGpuAdapter> List() {
    var list = new List<HudGpuAdapter>();
    Guid guid = new Guid("770aae78-f26f-4dba-a829-253c83d1b387");
    IHudDxgiFactory1 factory;
    if (CreateDXGIFactory1(ref guid, out factory) != 0) return list;
    for (uint i = 0; ; i++) {
      IHudDxgiAdapter1 adapter;
      if (factory.EnumAdapters1(i, out adapter) != 0) break;
      HudDxgiDesc1 desc;
      if (adapter.GetDesc1(out desc) == 0) {
        var info = new HudGpuAdapter();
        info.Name = desc.Description;
        uint high = (uint)(desc.AdapterLuid >> 32);
        uint low = (uint)(desc.AdapterLuid & 0xffffffffL);
        info.Luid = string.Format("luid_0x{0:X8}_0x{1:X8}", high, low);
        info.DedicatedVideoMemory = desc.DedicatedVideoMemory.ToUInt64();
        info.SharedSystemMemory = desc.SharedSystemMemory.ToUInt64();
        info.VendorId = desc.VendorId;
        list.Add(info);
      }
    }
    return list;
  }
}
'@

Add-Type -TypeDefinition $nativeSource

function Clamp-Value([double]$value, [double]$min, [double]$max) {
  if ($value -lt $min) { return $min }
  if ($value -gt $max) { return $max }
  return $value
}

function Save-Snapshot([string]$json) {
  $enc = New-Object System.Text.UTF8Encoding($false)
  $tmp = "$OutFile.tmp"
  [System.IO.File]::WriteAllText($tmp, $json, $enc)
  if (Test-Path -LiteralPath $OutFile) {
    try {
      [System.IO.File]::Replace($tmp, $OutFile, $null)
      return
    } catch {
      Copy-Item -LiteralPath $tmp -Destination $OutFile -Force
      Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
      return
    }
  }
  Move-Item -LiteralPath $tmp -Destination $OutFile -Force
}

function Write-CollectorError([string]$message) {
  try {
    $stamp = (Get-Date).ToString('o')
    Add-Content -LiteralPath "$OutFile.error.log" -Value "[$stamp] $message" -Encoding UTF8
  } catch {}
}

# Static host info
$cpuInfo = Get-CimInstance Win32_Processor | Select-Object -First 1
$cpuName = ([string]$cpuInfo.Name) -replace '\s+@.*$', ''
$logicalCount = [int]$cpuInfo.NumberOfLogicalProcessors
$fallbackFreqGHz = if ($cpuInfo.MaxClockSpeed) { [double]$cpuInfo.MaxClockSpeed / 1000.0 } else { 3.0 }
$osInfo = Get-CimInstance Win32_OperatingSystem
$hostLabel = ([string]$osInfo.Caption) -replace '^Microsoft\s+', ''
$ramTotalGB = [math]::Round([double]$osInfo.TotalVisibleMemorySize / 1024.0 / 1024.0, 1)
$lastBoot = $osInfo.LastBootUpTime

# Pick the primary GPU from DXGI (discrete VRAM first, then integrated shared
# memory). Virtual display adapters are skipped on every vendor's machines.
$gpuAdapters = @()
try {
  $gpuAdapters = @([HudDxgi]::List() | Where-Object {
    $_.Name -and
      $_.Name -notmatch '(?i)Microsoft Basic|Parsec Virtual|Virtual Display|Remote Desktop' -and
      ($_.DedicatedVideoMemory -gt 0 -or $_.SharedSystemMemory -gt 0)
  })
} catch {
  Write-CollectorError "DXGI probe failed: $($_.Exception.Message)"
}
$gpuAdapters = @($gpuAdapters | Sort-Object -Property `
    @{ Expression = 'DedicatedVideoMemory'; Descending = $true }, `
    @{ Expression = 'SharedSystemMemory'; Descending = $true })

if ($gpuAdapters.Count -eq 0) {
  try {
    $vc = Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -and $_.Name -notmatch '(?i)Microsoft Basic|Parsec Virtual|Virtual Display|Remote Desktop' } |
      Select-Object -First 1
    if ($vc) {
      $gpuAdapters = @([pscustomobject]@{
        Name = [string]$vc.Name
        Luid = ''
        DedicatedVideoMemory = [uint64]([double]($vc.AdapterRAM))
        SharedSystemMemory = [uint64]0
        VendorId = [uint32]0
      })
    }
  } catch {}
}

# Optional NVIDIA telemetry through nvidia-smi (ships with every NVIDIA driver,
# no admin rights needed, exposes temperature / clock / power / fan).
$nvidiaSmi = $null
try {
  $smiCmd = Get-Command 'nvidia-smi' -ErrorAction SilentlyContinue
  if ($smiCmd) {
    $nvidiaSmi = $smiCmd.Source
  } else {
    $candidate = Join-Path $env:ProgramFiles 'NVIDIA Corporation\NVSMI\nvidia-smi.exe'
    if (Test-Path -LiteralPath $candidate) { $nvidiaSmi = $candidate }
  }
} catch {}

function Convert-ToNullableDouble([string]$raw) {
  $text = $raw.Trim()
  if (-not $text -or $text -match '(?i)^\[?n/?a\]?$' -or $text -match '(?i)^not supported$') { return $null }
  $match = [regex]::Match($text, '-?\d+(\.\d+)?')
  if (-not $match.Success) { return $null }
  $parsed = 0.0
  if ([double]::TryParse($match.Value, [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$parsed)) {
    return $parsed
  }
  return $null
}

function Get-NvidiaMetrics([string]$smiPath, [int]$index) {
  if (-not $smiPath) { return $null }
  try {
    $fields = 'name,utilization.gpu,memory.used,memory.total,temperature.gpu,clocks.gr,power.draw,fan.speed'
    $lines = @(& $smiPath "--query-gpu=$fields" '--format=csv,noheader,nounits' 2>$null)
    if (-not $lines -or $lines.Count -eq 0) { return $null }
    $line = if ($index -ge 0 -and $index -lt $lines.Count) { [string]$lines[$index] } else { [string]$lines[0] }
    $parts = $line -split ','
    if ($parts.Count -lt 8) { return $null }
    return @{
      name = $parts[0].Trim()
      usage = Convert-ToNullableDouble $parts[1]
      memoryUsed = Convert-ToNullableDouble $parts[2]
      memoryTotal = Convert-ToNullableDouble $parts[3]
      temp = Convert-ToNullableDouble $parts[4]
      clock = Convert-ToNullableDouble $parts[5]
      power = Convert-ToNullableDouble $parts[6]
      fan = Convert-ToNullableDouble $parts[7]
    }
  } catch {
    return $null
  }
}

# Optional LibreHardwareMonitor / OpenHardwareMonitor sensor bridge. When the
# user runs one of those as admin, it exposes CPU package temp for both AMD and
# Intel CPUs plus AMD/NVIDIA GPU temp, fan, clock and power over WMI.
$lhmNamespace = $null
foreach ($ns in @('root/LibreHardwareMonitor', 'root/OpenHardwareMonitor')) {
  try {
    $null = Get-CimInstance -Namespace $ns -ClassName Sensor -Filter "SensorType='Temperature'" -ErrorAction Stop |
      Select-Object -First 1
    $lhmNamespace = $ns
    break
  } catch {}
}

function Get-LhmSensors([string]$ns) {
  if (-not $ns) { return $null }
  try {
    $sensors = @(Get-CimInstance -Namespace $ns -ClassName Sensor -ErrorAction Stop)
    $result = @{
      cpuTemp = $null
      gpuTemp = $null
      gpuFan = $null
      gpuClock = $null
      gpuPower = $null
      fanUnit = 'rpm'
    }
    $cpuTemps = @()
    $gpuTemps = @()
    foreach ($s in $sensors) {
      $identifier = [string]$s.Identifier
      $name = [string]$s.Name
      $type = [string]$s.SensorType
      $value = 0.0
      try { $value = [double]$s.Value } catch { continue }
      if ($type -eq 'Temperature') {
        if ($value -gt -20 -and $value -lt 125) {
          if ($identifier -match '^/(intelcpu|amdcpu)/') {
            $cpuTemps += [pscustomobject]@{ Name = $name; Value = $value }
          } elseif ($identifier -match '^/gpu') {
            $gpuTemps += [pscustomobject]@{ Name = $name; Value = $value }
          }
        }
      } elseif ($identifier -match '^/gpu') {
        if ($type -eq 'Fan' -and $value -gt 0) {
          if ($name -match '(?i)gpu|fan') { $result.gpuFan = [math]::Round($value, 0) }
        } elseif ($type -eq 'Clock' -and $value -gt 0) {
          if ($name -match '(?i)core|graphics|gpu') { $result.gpuClock = [math]::Round($value, 0) }
        } elseif ($type -eq 'Power' -and $value -gt 0) {
          if ($name -match '(?i)gpu') { $result.gpuPower = [math]::Round($value, 1) }
        }
      }
    }
    if ($cpuTemps.Count -gt 0) {
      $preferred = @($cpuTemps | Where-Object { $_.Name -match '(?i)package|tctl|tdie|t die|core max' })
      $pool = if ($preferred.Count -gt 0) { $preferred } else { $cpuTemps }
      $result.cpuTemp = [math]::Round(($pool | Measure-Object -Property Value -Maximum).Maximum, 1)
    }
    if ($gpuTemps.Count -gt 0) {
      $preferred = @($gpuTemps | Where-Object { $_.Name -match '(?i)gpu core|gpu temp|edge' })
      $pool = if ($preferred.Count -gt 0) { $preferred } else { $gpuTemps }
      $result.gpuTemp = [math]::Round(($pool | Measure-Object -Property Value -Maximum).Maximum, 1)
    }
    return $result
  } catch {
    return $null
  }
}

# Open one PDH query for everything rate-based
$query = [HudPdh]::Open()
$cCpu = [HudPdh]::Add($query, '\Processor Information(_Total)\% Processor Time')
$cFreq = [HudPdh]::Add($query, '\Processor Information(_Total)\Processor Frequency')
$cPerf = [HudPdh]::Add($query, '\Processor Information(_Total)\% Processor Performance')
$cAvail = [HudPdh]::Add($query, '\Memory\Available MBytes')
$cGpuMem = [HudPdh]::Add($query, '\GPU Adapter Memory(*)\Dedicated Usage')
$cGpuEng = [HudPdh]::Add($query, '\GPU Engine(*)\Utilization Percentage')
$cTempHi = [HudPdh]::Add($query, '\Thermal Zone Information(*)\High Precision Temperature')
$cTemp = [HudPdh]::Add($query, '\Thermal Zone Information(*)\Temperature')
$cNetR = [HudPdh]::Add($query, '\Network Interface(*)\Bytes Received/sec')
$cNetS = [HudPdh]::Add($query, '\Network Interface(*)\Bytes Sent/sec')

# Warm the PDH query so the first snapshot has valid delta values
[HudPdh]::Collect($query)
Start-Sleep -Milliseconds 1000

# Resolve chosen GPU against live PDH adapter memory instances
$gpuName = 'GPU'
$gpuLuid = ''
$gpuVramTotalGB = 0.0
try {
  $memInstances = [HudPdh]::Array($cGpuMem)
  $matched = $null
  foreach ($adapter in $gpuAdapters) {
    $prefix = "$($adapter.Luid)_phys_0"
    $found = $false
    foreach ($kv in $memInstances) {
      if ($kv.Key -like "$prefix*") { $found = $true; break }
    }
    if ($found) { $matched = $adapter; break }
  }
  if (-not $matched -and $gpuAdapters.Count -gt 0) { $matched = $gpuAdapters[0] }
  if ($matched) {
    $gpuName = $matched.Name
    $gpuLuid = $matched.Luid
    $gpuVramTotalGB = [math]::Round([double]$matched.DedicatedVideoMemory / 1GB, 1)
    if ($gpuVramTotalGB -le 0 -and $matched.SharedSystemMemory -gt 0) {
      $gpuVramTotalGB = [math]::Round([double]$matched.SharedSystemMemory / 1GB, 1)
    }
  }
} catch {
  Write-CollectorError "GPU resolve failed: $($_.Exception.Message)"
}

# Resolve an NVIDIA nvidia-smi index for the selected adapter name (multi-GPU
# machines). When the chosen GPU is not NVIDIA the index stays -1.
$nvidiaIndex = -1
if ($nvidiaSmi) {
  try {
    $smiNames = @(& $nvidiaSmi '--query-gpu=name' '--format=csv,noheader' 2>$null)
    if ($smiNames.Count -gt 0) {
      for ($i = 0; $i -lt $smiNames.Count; $i++) {
        $candidate = ([string]$smiNames[$i]).Trim()
        if ($candidate -eq $gpuName -or $gpuName -match [regex]::Escape($candidate) -or $candidate -match [regex]::Escape($gpuName)) {
          $nvidiaIndex = $i
          break
        }
      }
    }
  } catch {
    $nvidiaSmi = $null
  }
}

# Rolling histories (seeded with the first real reading)
$histCpu = New-Object System.Collections.Generic.List[double]
$histRam = New-Object System.Collections.Generic.List[double]
$histGpu = New-Object System.Collections.Generic.List[double]
$histNetDown = New-Object System.Collections.Generic.List[double]
$histNetUp = New-Object System.Collections.Generic.List[double]

function Push-History($list, [double]$value) {
  $list.Add([math]::Round($value, 2))
  while ($list.Count -gt $HistoryLength) { $list.RemoveAt(0) }
}

$prevProcCpu = @{}
$prevProcTime = $null
$iteration = 0

try {
  while ($true) {
    $tick = [System.Diagnostics.Stopwatch]::StartNew()
    $now = Get-Date
    $iteration++

    if ($ParentPid -gt 0 -and ($iteration % 5) -eq 1) {
      $alive = $false
      try {
        $parent = [System.Diagnostics.Process]::GetProcessById($ParentPid)
        $alive = -not $parent.HasExited
      } catch {
        $alive = $false
      }
      if (-not $alive) { break }
    }

    try {
      [HudPdh]::Collect($query)

      # CPU
      $cpuPct = Clamp-Value ([HudPdh]::Single($cCpu, $false)) 0 100
      $freqBase = [HudPdh]::Single($cFreq, $false)
      $perfPct = [HudPdh]::Single($cPerf, $true)
      if ($freqBase -le 0) { $freqBase = $fallbackFreqGHz * 1000.0 }
      $perfScale = if ($perfPct -gt 0) { $perfPct / 100.0 } else { 1.0 }
      $cpuGHz = Clamp-Value (($freqBase * $perfScale) / 1000.0) 0.4 6.5

      # RAM
      $availMB = [HudPdh]::Single($cAvail, $false)
      $ramUsedGB = Clamp-Value ($ramTotalGB - ($availMB / 1024.0)) 0.1 $ramTotalGB
      $ramPct = if ($ramTotalGB -gt 0) { ($ramUsedGB / $ramTotalGB) * 100.0 } else { 0.0 }

      # Optional sensor bridge readings (LHM/OHM for AMD+Intel CPUs and AMD/NVIDIA
      # GPUs, nvidia-smi for NVIDIA cards on machines without LHM).
      $lhm = Get-LhmSensors $lhmNamespace
      $nvidia = if ($nvidiaIndex -ge 0) { Get-NvidiaMetrics $nvidiaSmi $nvidiaIndex } else { $null }

      # CPU temperature: true package sensor when available, otherwise fall back
      # to the ACPI thermal zone reported by Windows.
      $cpuTempOut = $null
      if ($lhm -and $lhm.cpuTemp -ne $null) {
        $cpuTempOut = [double]$lhm.cpuTemp
      } else {
        try {
          $temps = [HudPdh]::Array($cTempHi)
          $best = $null
          foreach ($kv in $temps) {
            if ($kv.Value -gt 0 -and ($best -eq $null -or $kv.Value -gt $best)) { $best = $kv.Value }
          }
          if ($best -ne $null) {
            $celsius = ($best / 10.0) - 273.15
            if ($celsius -gt -20 -and $celsius -lt 125) { $cpuTempOut = [math]::Round($celsius, 1) }
          } else {
            $temps = [HudPdh]::Array($cTemp)
            foreach ($kv in $temps) {
              if ($kv.Value -gt 0 -and ($best -eq $null -or $kv.Value -gt $best)) { $best = $kv.Value }
            }
            if ($best -ne $null) {
              $celsius = $best - 273.15
              if ($celsius -gt -20 -and $celsius -lt 125) { $cpuTempOut = [math]::Round($celsius, 1) }
            }
          }
        } catch {}
      }

      # GPU usage (max across engine groups for the selected adapter)
      $gpuUsage = 0.0
      $vramUsedGB = 0.0
      try {
        $mem = [HudPdh]::Array($cGpuMem)
        if ($gpuLuid) {
          $prefix = "$($gpuLuid)_phys_0"
          foreach ($kv in $mem) {
            if ($kv.Key -like "$prefix*") {
              $vramUsedGB = [double]$kv.Value / 1GB
              break
            }
          }
          if ($gpuVramTotalGB -le 0 -and $vramUsedGB -gt 0) {
            $gpuVramTotalGB = [math]::Ceiling($vramUsedGB)
          }
          $eng = [HudPdh]::Array($cGpuEng)
          $groups = @{}
          foreach ($kv in $eng) {
            if ($kv.Key.IndexOf($gpuLuid, [System.StringComparison]::OrdinalIgnoreCase) -lt 0) { continue }
            $typeIdx = $kv.Key.IndexOf('_engtype_')
            if ($typeIdx -lt 0) { continue }
            $engineType = $kv.Key.Substring($typeIdx + 9)
            if (-not $groups.ContainsKey($engineType)) { $groups[$engineType] = 0.0 }
            $groups[$engineType] = [double]$groups[$engineType] + [double]$kv.Value
          }
          foreach ($sum in $groups.Values) {
            if ($sum -gt $gpuUsage) { $gpuUsage = $sum }
          }
          $gpuUsage = Clamp-Value $gpuUsage 0 100
        }
      } catch {
        Write-CollectorError "GPU counters failed: $($_.Exception.Message)"
      }

      # NVIDIA cards: nvidia-smi covers machines where Windows PDH has no adapter
      # match (hybrid laptop setups, older drivers) and adds die sensors.
      if ($nvidia) {
        if (-not $gpuLuid -and $nvidia.usage -ne $null) {
          $gpuUsage = Clamp-Value ([double]$nvidia.usage) 0 100
        }
        if ($vramUsedGB -le 0 -and $nvidia.memoryUsed -ne $null) {
          $vramUsedGB = [double]$nvidia.memoryUsed / 1024.0
        }
        if ($gpuVramTotalGB -le 0 -and $nvidia.memoryTotal -ne $null) {
          $gpuVramTotalGB = [math]::Round([double]$nvidia.memoryTotal / 1024.0, 1)
        }
        if (-not $gpuName -or $gpuName -eq 'GPU') { $gpuName = [string]$nvidia.name }
      }

      $gpuTempOut = $null
      $gpuClockOut = $null
      $gpuPowerOut = $null
      $gpuFanOut = $null
      if ($lhm) {
        if ($lhm.gpuTemp -ne $null) { $gpuTempOut = [double]$lhm.gpuTemp }
        if ($lhm.gpuClock -ne $null) { $gpuClockOut = [double]$lhm.gpuClock }
        if ($lhm.gpuPower -ne $null) { $gpuPowerOut = [double]$lhm.gpuPower }
        if ($lhm.gpuFan -ne $null) { $gpuFanOut = [double]$lhm.gpuFan }
      }
      if ($nvidia) {
        if ($nvidia.temp -ne $null) { $gpuTempOut = [double]$nvidia.temp }
        if ($nvidia.clock -ne $null) { $gpuClockOut = [double]$nvidia.clock }
        if ($nvidia.power -ne $null) { $gpuPowerOut = [double]$nvidia.power }
        if ($nvidia.fan -ne $null) { $gpuFanOut = [double]$nvidia.fan }
      }

      # Network throughput in Mb/s
      $rxBytes = 0.0
      $txBytes = 0.0
      try {
        $rx = [HudPdh]::Array($cNetR)
        $tx = [HudPdh]::Array($cNetS)
        foreach ($kv in $rx) {
          if ($kv.Key -match '(?i)loopback|isatap|teredo|pseudo') { continue }
          $rxBytes += [double]$kv.Value
        }
        foreach ($kv in $tx) {
          if ($kv.Key -match '(?i)loopback|isatap|teredo|pseudo') { continue }
          $txBytes += [double]$kv.Value
        }
      } catch {}
      $netDownMbps = [math]::Max(0.0, ($rxBytes * 8.0) / 1000000.0)
      $netUpMbps = [math]::Max(0.0, ($txBytes * 8.0) / 1000000.0)

      # Processes (CPU% from total-processor-time delta, RAM from working set)
      $elapsed = 1.0
      if ($prevProcTime -ne $null) { $elapsed = ($now - $prevProcTime).TotalSeconds }
      $exclude = @('Idle', 'System Idle Process')
      $rawProcs = @(Get-Process -ErrorAction SilentlyContinue)
      $nextProcCpu = @{}
      $agg = @{}
      foreach ($p in $rawProcs) {
        try {
          $procId = $p.Id
          if ($procId -eq $PID -or $procId -eq 0) { continue }
          $procName = [string]$p.ProcessName
          if (-not $procName -or $exclude -contains $procName) { continue }
          $cpuSec = 0.0
          try {
            if ($null -ne $p.CPU) { $cpuSec = [double]$p.CPU }
          } catch {}
          $nextProcCpu[$procId] = $cpuSec
          $ws = 0.0
          try { $ws = [double]$p.WorkingSet64 } catch {}
          $pct = 0.0
          if ($prevProcTime -ne $null -and $elapsed -gt 0.1 -and $prevProcCpu.ContainsKey($procId)) {
            $delta = $cpuSec - [double]$prevProcCpu[$procId]
            if ($delta -gt 0) {
              $pct = ($delta / $elapsed / $logicalCount) * 100.0
            }
          }
          $pct = Clamp-Value $pct 0 100
          $key = $procName.ToLowerInvariant()
          if (-not $agg.ContainsKey($key)) {
            $agg[$key] = @{
              name = $procName
              pid = $procId
              cpu = 0.0
              bytes = 0.0
              maxBytes = 0.0
            }
          }
          $entry = $agg[$key]
          $entry.cpu = [double]$entry.cpu + $pct
          $entry.bytes = [double]$entry.bytes + $ws
          if ($ws -gt [double]$entry.maxBytes) {
            $entry.maxBytes = $ws
            $entry.pid = $procId
          }
        } catch {}
      }
      $prevProcCpu = $nextProcCpu
      $prevProcTime = $now

      $allProcs = @()
      foreach ($entry in $agg.Values) {
        $allProcs += [pscustomobject]@{
          pid = [int]$entry.pid
          name = [string]$entry.name
          cpu = [math]::Min(100.0, [math]::Max(0.0, [double]$entry.cpu))
          ram = [double]$entry.bytes / 1GB
        }
      }
      $topCpu = @($allProcs | Sort-Object -Property cpu -Descending | Select-Object -First 12)
      $topRam = @($allProcs | Sort-Object -Property ram -Descending | Select-Object -First 12)
      $merged = @{}
      foreach ($item in $topCpu) { $merged[$item.name.ToLowerInvariant()] = $item }
      foreach ($item in $topRam) {
        $k = $item.name.ToLowerInvariant()
        if (-not $merged.ContainsKey($k)) { $merged[$k] = $item }
      }
      $procOut = @(
        $merged.Values |
          Sort-Object -Property cpu -Descending |
          ForEach-Object {
            [pscustomobject]@{
              pid = [int]$_.pid
              name = [string]$_.name
              cpu = [math]::Round([double]$_.cpu, 1)
              ram = [math]::Round([double]$_.ram, 2)
            }
          }
      )

      # Drives
      $drivesOut = @()
      try {
        $disks = @(Get-CimInstance Win32_LogicalDisk -Filter "DriveType=2 OR DriveType=3" -ErrorAction SilentlyContinue)
        foreach ($disk in ($disks | Sort-Object DeviceID)) {
          if ($null -eq $disk.Size -or $disk.Size -le 0) { continue }
          $label = if ($disk.VolumeName) { [string]$disk.VolumeName } else { 'Local Disk' }
          $fs = if ($disk.FileSystem) { [string]$disk.FileSystem } else { 'Unknown' }
          $totalGB = [double]$disk.Size / 1GB
          $freeGB = [double]$disk.FreeSpace / 1GB
          $drivesOut += [pscustomobject]@{
            id = [string]$disk.DeviceID
            label = $label
            filesystem = $fs
            used = [math]::Round($totalGB - $freeGB, 1)
            total = [math]::Round($totalGB, 1)
          }
        }
      } catch {
        Write-CollectorError "Disk query failed: $($_.Exception.Message)"
      }

      # Histories
      if ($histCpu.Count -eq 0) {
        for ($i = 0; $i -lt $HistoryLength; $i++) {
          $histCpu.Add([math]::Round($cpuPct, 2))
          $histRam.Add([math]::Round($ramPct, 2))
          $histGpu.Add([math]::Round($gpuUsage, 2))
          $histNetDown.Add([math]::Round($netDownMbps, 2))
          $histNetUp.Add([math]::Round($netUpMbps, 2))
        }
      } else {
        Push-History $histCpu $cpuPct
        Push-History $histRam $ramPct
        Push-History $histGpu $gpuUsage
        Push-History $histNetDown $netDownMbps
        Push-History $histNetUp $netUpMbps
      }

      $uptimeSec = [math]::Max(0, [int](($now - $lastBoot).TotalSeconds))

      $snapshot = [ordered]@{
        available = $true
        metrics = [ordered]@{
          live = $true
          hostLabel = $hostLabel
          cpuName = $cpuName
          cpu = [math]::Round($cpuPct, 1)
          cpuFreq = [math]::Round($cpuGHz, 2)
          cpuTemp = $cpuTempOut
          ramUsed = [math]::Round($ramUsedGB, 1)
          ramTotal = [math]::Round($ramTotalGB, 1)
          gpu = [ordered]@{
            name = $gpuName
            usage = [math]::Round($gpuUsage, 1)
            memoryUsed = [math]::Round($vramUsedGB, 1)
            memoryTotal = [math]::Round($gpuVramTotalGB, 1)
            temp = $gpuTempOut
            clock = $gpuClockOut
            power = $gpuPowerOut
            fan = $gpuFanOut
            fanUnit = $(if ($nvidia -and $nvidia.fan -ne $null) { 'percent' } else { 'rpm' })
          }
          drives = @($drivesOut)
          netUp = [math]::Round($netUpMbps, 2)
          netDown = [math]::Round($netDownMbps, 2)
          uptimeSec = $uptimeSec
          processes = @($procOut)
          history = @($histCpu)
          ramHistory = @($histRam)
          gpuHistory = @($histGpu)
          netDownHistory = @($histNetDown)
          netUpHistory = @($histNetUp)
        }
      }

      $json = ConvertTo-Json -InputObject $snapshot -Depth 8 -Compress
      Save-Snapshot $json
    } catch {
      Write-CollectorError $_.Exception.Message
    }

    $remaining = $IntervalMs - [int]$tick.ElapsedMilliseconds
    if ($remaining -gt 30) { Start-Sleep -Milliseconds $remaining }
  }
} finally {
  [HudPdh]::Close($query)
}
```

### 11.23 `scripts/system-telemetry-portable.mjs`

```javascript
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
```
