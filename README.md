# Apex — Modular Control Panel

A glassmorphic React control surface with **Apps**, **AI**, and **Browser** workspaces. One full-height sidebar handles all workspace and app navigation; its toggle collapses labels into a compact icon rail. Each home shows three primary widgets and keeps secondary tools in a quiet launcher strip.

The address bar is docked to the top of the same workspace shell for quick web searches or a URL. Search results land in the Browser panel.

The room wallpaper shows through the glass. Use the sliders on the floating bar to change panel tint, transparency, blur, and how dim the desktop is. Choices are saved in the browser.

Widget headers use neutral blue glass with restrained green and cyan accents. Cards cast a deeper shadow so each widget reads as a distinct surface without adding another navigation layer.

Each widget exposes a quiet online status and manual refresh action. Opening one widget unmounts the other live previews so hidden feeds stop fetching. The active workspace, selected app, and sidebar mode persist across reloads.

## Apps panel

- **Incoming mail** — mock inbox with sender, subject, preview, and unread marks
- **Hacker News** — live top 5 story headlines (`/api/hacker-news`)
- **News RSS** — BBC World, 5 headlines (`/api/rss`)
- **Google Cloud, Dropbox, WhatsApp** — placeholders until you add credentials

## AI tools panel

Hugging Face lives here, not on Apps:

- **Hugging Face** — Hub model browser (`/api/huggingface`)
- **Web LLMs** — pick a WebLLM / Transformers.js model
- **HF News** — daily papers
- **Spaces** — search and open Spaces
- **Tools** — MCP / tool Spaces
- **Web TTS** — browser speech plus Hub voices

## Browser panel

- Address bar on every panel: search the web or type a URL
- Quick scopes: Web, Wikipedia, Hacker News, Hugging Face
- Search results via `/api/web-search` (DuckDuckGo HTML)
- Bookmarks in the rail; pages that block iframes open in a new tab

## Run

```bash
npm install
npm run dev
```

The local preview in this environment uses port `4123`.
