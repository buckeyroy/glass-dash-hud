# HUD Dash — Modular Control Panel

A glassmorphic React control surface with **Apps**, **AI**, **Browser**, and **System** workspaces. One full-height sidebar handles all workspace and app navigation; its toggle collapses labels into a compact icon rail. Each home shows primary widgets and keeps secondary tools in a quiet launcher strip.

The address bar is docked to the top of the same workspace shell for quick web searches or a URL. Search results land in the Browser panel.

The room wallpaper shows through the glass. Use the sliders on the floating bar to change panel tint, transparency, blur, and how dim the desktop is. Choices are saved in the browser.

Widget headers use neutral blue glass with restrained green and cyan accents. Cards cast a deeper shadow so each widget reads as a distinct surface without adding another navigation layer.

Each widget exposes a quiet online status and manual refresh action. Opening one widget unmounts the other live previews so hidden feeds stop fetching. The active workspace, selected app, and sidebar mode persist across reloads. Primary widgets refresh automatically every 5 minutes and report live counts to the sidebar.

## Apps panel

- **Streaming** — Netflix, Prime Video, HBO Max, and YouTube in one switchable widget
- **YouTube** — latest videos from top channels (`/api/youtube`)
- **Prime Shopping** — Amazon search, deals, and department shortcuts
- **Incoming mail** — IMAP inbox (`/api/email`)
- **Hacker News** — live top 5 story headlines (`/api/hacker-news`)
- **News RSS** — BBC World, 5 headlines (`/api/rss`)
- **Tasks** — local to-do list persisted in the browser
- **Google Cloud** — project listing via service account (`/api/gcloud`)
- **Dropbox** — root folder listing via access token (`/api/dropbox`)
- **WhatsApp** — placeholder until you add a Meta business token (`/api/whatsapp`)

## AI tools panel

Hugging Face lives here, not on Apps:

- **Hugging Face** — Hub model browser (`/api/huggingface`)
- **Web LLMs** — pick a WebLLM / Transformers.js model
- **HF News** — daily papers
- **Spaces** — search and open Spaces
- **Tools** — MCP / tool Spaces
- **Web TTS** — browser speech plus Hub voices

## System panel

Host monitors that were already in the widget catalog, now on their own workspace:

- **CPU** — load, clock, and temperature with a sparkline
- **Memory** — used / total RAM
- **Disk** — storage used
- **Network** — download and upload
- **Processes** — top running processes (unpinned by default)
- **Uptime** — session timer (unpinned by default)

Values update every second from a local mock host (this is a browser desk, not a real OS agent). Sidebar badges show live load percentages, process count, and uptime hours. Expand a card or pick a monitor from the rail; drag to reorder; drop on the launcher to unpin.

## Browser panel

- Address bar on every panel: search the web or type a URL
- Quick scopes: Web, Wikipedia, Hacker News, Hugging Face
- Search results via `/api/web-search` (DuckDuckGo HTML)
- Bookmarks in the rail; pages that block iframes open in a new tab

## Navigation

- **Command palette** — press `Cmd+K` / `Ctrl+K` to jump to any workspace, app, AI tool, system monitor, or bookmark
- **Drag-and-drop** — drag the grip handle on a primary widget to reorder; drop on the launcher strip to unpin; click the pin icon on a launcher item to pin it back
- **Mobile** — below the `lg` breakpoint the workspace switcher becomes a floating bottom rail and the main area keeps a single-column widget stack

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

## Run

```bash
npm install
npm run dev
```

The local preview in this environment uses port `4123`.
