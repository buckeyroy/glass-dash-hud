# Apex — Modular Control Panel

A glassmorphic React control surface for stacked workspaces, pin-able widgets, and live (mocked) system monitors. The visual language comes from Figma plus a set of dark/glass dashboard references. The architecture follows a Conky-style idea: small widgets, one job each, a mock local data bus you can later replace with a Windows service.

Figma file: [Glassmorphic App Dashboard](https://www.figma.com/design/ILhdr0Frhkg1nldwRFeQFy)

## What you can do

- Switch **Overview** and **System** boards (the front board slides away)
- Pin / unpin (detach), collapse, remove, and restore widgets
- Filter widgets from the header search
- Watch CPU, RAM, disk, network, uptime, and top processes update from a mock adapter
- Keep Email, Chat, and Tasks as pin-able comms widgets

The metrics stream is fake JSON with the same shape a localhost WebSocket would later send. The browser cannot read hardware by itself.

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
