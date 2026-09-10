# Apex — Modular Control Panel

A glassmorphic React control surface with two quiet panels: **Apps** and **AI**. Home screens use large list widgets instead of a wall of tiles.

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

## Run

```bash
npm install
npm run dev
```

The local preview in this environment uses port `4123`.
