# HUD Dash — Modular Control Panel

A glassmorphic React control surface with **Apps**, **AI tools**, and **System** workspaces. One full-height sidebar handles all workspace and app navigation; its toggle collapses labels into a compact icon rail, and it can float as a detached glass rail or be resized by dragging its edge. Each home shows primary widgets and keeps secondary tools in a quiet launcher strip.

The desk backdrop shows through the glass — a room photo, a solid color, a gradient, five built-in vector scenes (Aurora, Dunes, Ocean, Alpine, Ember), or your own uploaded image. A film-grain texture can be layered over any backdrop, from clean solid to grainy, in the style of browser launch-page customizers. Open the appearance drawer from the top bar to tune panel tint, transparency, blur, backdrop dim, liquid glass, motion presets, button shape, icon weight, icon set, typography, and layout. Choices are saved in the browser.

Widget headers use neutral blue glass with restrained green and cyan accents. Cards cast a deeper shadow so each widget reads as a distinct surface without adding another navigation layer.

Each widget exposes a quiet online status and manual refresh action. Tiles can be reordered, widened, opened full screen, or closed into the sidebar; reordering animates with FLIP transitions and closed tiles fly off the board. The active workspace, selected app, and sidebar mode persist across reloads. Primary widgets refresh automatically every 5 minutes and report live counts to the sidebar.

## Apps panel

- **Streaming** — Netflix, Prime Video, HBO Max, and YouTube in one switchable widget
- **YouTube** — latest videos from top channels (`/api/youtube`)
- **Prime Shopping** — Amazon search, deals, and department shortcuts
- **Incoming mail** — IMAP inbox (`/api/email`)
- **Hacker News** — live top 5 story headlines (`/api/hacker-news`)
- **News RSS** — world headlines from your active sources (`/api/news-sources`)
- **Tasks** — local to-do list persisted in the browser
- **Google Cloud** — project listing via service account (`/api/gcloud`)
- **Dropbox** — root folder listing via access token (`/api/dropbox`)
- **WhatsApp** — placeholder until you add a Meta business token (`/api/whatsapp`)

## AI tools panel

Hugging Face lives here, not on Apps:

- **Hugging Face** — Hub model browser (`/api/huggingface`)
- **Web LLMs** — in-browser WebLLM chat on WebGPU
- **HF News** — daily papers
- **Spaces** — search and open Spaces
- **HF Chat** — chat with Hub models through Hugging Face Inference Providers (`/api/hf-chat`)
- **Tools** — MCP / tool Spaces
- **Web TTS** — browser speech plus Hub voices

## System panel

Host monitors on their own workspace:

- **CPU** — CPU model, load, clock, and temperature with a sparkline
- **GPU** — GPU model, core load, VRAM, temperature, clock, power, and usage graph (pinned by default)
- **Memory** — used / total RAM, usage graph, and a collapsible top-processes-by-memory list
- **Disk** — per-drive cards for every connected drive with individual usage meters
- **Network** — download and upload speeds with a dual-line history graph
- **Processes** — top running processes with PID, CPU, and memory (unpinned by default)
- **Uptime** — session timer (unpinned by default)

Values update every second from the local host via `/api/system-metrics`. On Windows, the route starts a background collector (`scripts/system-telemetry.ps1`) that samples PDH performance counters (CPU, GPU engine/VRAM, thermal zones, network and memory), DXGI adapter info, logical drives, and running processes. macOS and Linux use a plain-Node collector (`scripts/system-telemetry-portable.mjs`) built on `ps`, `df`, `vm_stat`/`/proc`, and `nvidia-smi`. Hardware support is vendor-agnostic: Intel and AMD CPUs (PDH `Processor Information` + `Win32_Processor`), and NVIDIA, AMD, and Intel GPUs (DXGI + PDH `GPU Engine`/`GPU Adapter Memory`). On NVIDIA machines, `nvidia-smi` adds GPU temperature, clock, power, and fan speed automatically. On AMD and Intel GPUs, temperature, clock, power, and fan speed fill in when LibreHardwareMonitor or OpenHardwareMonitor is running as admin (WMI `Sensor` bridge); otherwise they show as "Not exposed by &lt;OS&gt;". When the collector is unavailable (production serverless/edge or boot timeout), the dashboard falls back to realistic simulated telemetry. Sidebar badges show live load percentages, process count, and uptime hours. Expand a card or pick a monitor from the rail; drag to reorder; drop on the launcher to unpin.

## Navigation

- **Command palette** — press `Cmd+K` / `Ctrl+K` to jump to any workspace, app, AI tool, system monitor, or bookmark
- **Drag-and-drop** — drag a primary widget onto another to reorder before it; drag it onto the sidebar's Closed tiles dock to unpin; drag a closed tile back onto the board to pin it
- **Mobile** — below the `lg` breakpoint the workspace switcher becomes a floating bottom rail and the main area keeps a single-column widget stack
- **News ticker** — scrolling headline banner across the top of each workspace, with pause and refresh controls

## Renamed from Apex

HUD Dash was previously named Apex dashboard. Browser storage moved to `hud-*` keys; older `apex-*` values are read as a fallback so existing appearance, layout, tasks, and feed preferences carry over.

## Deploying

The live desk is on Cloudflare Workers (`npm run deploy`). Local preview uses `npm run dev` on port `4123`.

## Connecting services

Add these environment variables in **Cursor Dashboard → Cloud Agents → Secrets** to enable live data:

| Service | Variables | Notes |
|---------|-----------|-------|
| Email | `EMAIL_IMAP_HOST`, `EMAIL_IMAP_PORT` (default `993`), `EMAIL_IMAP_USER`, `EMAIL_IMAP_PASS`, `EMAIL_IMAP_TLS` (default `true`) | Use an app password for Gmail/Outlook. |
| Dropbox | `DROPBOX_ACCESS_TOKEN` | Generate at [Dropbox App Console](https://www.dropbox.com/developers/apps). |
| Google Cloud | `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON` | Full service-account JSON with `roles/resourcemanager.projectViewer`. |
| WhatsApp | `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` | Requires Meta Business setup; not yet implemented. |
| Hugging Face | `HF_TOKEN` (or `HUGGINGFACE_HUB_TOKEN`) | Optional server-side fallback; users can also connect their own account token in the AI panel. |

## Run

```bash
npm install
npm run dev
```

The local preview uses port `4123`.
