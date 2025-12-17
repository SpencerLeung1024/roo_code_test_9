# N-D Pong (2D/3D/4D) — Scaffold

This folder contains a runnable scaffold that matches the design docs:

- [`gpt/ARCHITECTURE.md`](gpt/ARCHITECTURE.md:1)
- [`gpt/PROTOCOL.md`](gpt/PROTOCOL.md:1)
- [`gpt/GAME_MATH.md`](gpt/GAME_MATH.md:1)
- [`gpt/LAYOUT_AND_RUN.md`](gpt/LAYOUT_AND_RUN.md:1)

## Run

From [`gpt/`](gpt/:1):

```bash
npm install
npm run dev
```

Then open:

- Display client: `http://localhost:5173/`
- Phone controller: scan a QR from the display (slot must be claimed first)

## What’s implemented

- Node server: Express + [`ws`](https://github.com/websockets/ws)
  - Serves static files from [`gpt/public/`](gpt/public:1)
  - WebSocket endpoint: `/ws`
  - Single room (room id `main`)
  - First connected **display** client becomes admin
  - Admin can change dimension/settings and reset
  - Fixed tick simulation + periodic `state.snapshot`
- Display client (no build step)
  - Uses Three.js via import map
  - Renders 2D Pong clearly
  - 3D render: camera snaps to your claimed side for easier interpretation
  - 4D render: placeholder projection (W folded into X; Z stays distinct so R/F is visible)
  - Slot claim/release + QR bind flow
  - Admin: per-side type controls (human/ai/wall)
- Phone controller (no build step)
  - Joins via QR URL `/controller?room=...&player=...&code=...`
  - Uses `deviceorientation` as a proxy for pose
  - Hold button: pauses sending (and on release recalibrates origin)

## Controls

Display keyboard (only affects your claimed slot):

- `A` / `D`: u axis
- `W` / `S`: v axis (used in 3D/4D)
- `R` / `F`: t axis (used in 4D)

## Multiplayer / side selection

- Use the **Slots** panel to claim an unclaimed **human** side (and Release it).
- Use the **Admin → Side types** panel to set each side to:
  - **human**: claimable by one display at a time
  - **ai**: server-driven paddle following the ball (with lag/error)
  - **wall**: always-colliding boundary (no paddle)

Display mouse:

- Click/drag inside the play area to send an absolute target.

Phone:

- Tap **Enable motion** (iOS requires permission).
- Hold the big button to pause sending.
- Release to recalibrate the origin.

## Key files

- Server: [`gpt/server/server.js`](gpt/server/server.js:1)
- Display: [`gpt/public/index.html`](gpt/public/index.html:1) + [`gpt/public/client.js`](gpt/public/client.js:1)
- Phone: [`gpt/public/phone.html`](gpt/public/phone.html:1) + [`gpt/public/phone.js`](gpt/public/phone.js:1)

## Notes

- QR codes are rendered using a simple remote image endpoint (no local QR library) from the display page.
- QR links prefer your LAN IPv4 address (fetched from [`gpt/server/server.js`](gpt/server/server.js:1) via `/hostinfo`) so phones don’t get a `localhost` URL.

