# Apex — Modular Control Panel

A glassmorphic React control surface for stacked workspaces, pin-able widgets, and live (mocked) system monitors. The visual language comes from Figma plus a set of dark/glass dashboard references. The architecture follows a Conky-style idea: small widgets, one job each, a mock local data bus you can later replace with a Windows service.

Figma file: [Glassmorphic App Dashboard](https://www.figma.com/design/ILhdr0Frhkg1nldwRFeQFy)

## What you can do

- A slim floating sidebar: Home, Email, Chat
- Two apps on the glass board — inbox and chat — plus three quiet status chips
- Search that filters those apps
- Live CPU / memory numbers from a mock adapter (same JSON shape a local service would send later)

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
