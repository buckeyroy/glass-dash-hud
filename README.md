# Apex — Modular Control Panel

A glassmorphic React control surface for stacked workspaces, pin-able widgets, and live (mocked) system monitors. The visual language comes from Figma plus a set of dark/glass dashboard references. The architecture follows a Conky-style idea: small widgets, one job each, a mock local data bus you can later replace with a Windows service.

Figma file: [Glassmorphic App Dashboard](https://www.figma.com/design/ILhdr0Frhkg1nldwRFeQFy)

## Apps

Sidebar launcher, one app open at a time:

- **Email, Google Cloud, Dropbox, WhatsApp** — local mock panels (OAuth/API keys not configured)
- **Hugging Face** — live Hub model browser (`/api/huggingface`)
- **News RSS** — BBC World via `/api/rss`
- **Hacker News** — top stories via `/api/hacker-news`

Home is a quiet tile grid. Search filters those tiles.

## Run

```bash
npm install
npm run dev
```

Open the URL printed in the terminal (this environment uses port `4123`).

## Layout

```
React shell (boards + widget chrome)
  → widget registry
  → mock metrics adapter
  → later: localhost API / WebSocket
  → later: Windows / connectors
```
