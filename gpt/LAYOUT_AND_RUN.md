# 2D/3D/4D Pong — Proposed Layout and URLs

This document proposes a file/folder layout and URL scheme for the eventual implementation. No code is implemented here.

Related docs:
- [`gpt/ARCHITECTURE.md`](gpt/ARCHITECTURE.md:1)
- [`gpt/PROTOCOL.md`](gpt/PROTOCOL.md:1)
- [`gpt/GAME_MATH.md`](gpt/GAME_MATH.md:1)

## Proposed folder layout under `gpt/`

Design-target layout (for later implementation):

- Docs
  - [`gpt/ARCHITECTURE.md`](gpt/ARCHITECTURE.md:1)
  - [`gpt/PROTOCOL.md`](gpt/PROTOCOL.md:1)
  - [`gpt/GAME_MATH.md`](gpt/GAME_MATH.md:1)
  - [`gpt/LAYOUT_AND_RUN.md`](gpt/LAYOUT_AND_RUN.md:1)
- Server
  - [`gpt/src/server/index.ts`](gpt/src/server/index.ts:1)
  - [`gpt/src/server/room.ts`](gpt/src/server/room.ts:1)
  - [`gpt/src/server/simulation.ts`](gpt/src/server/simulation.ts:1)
  - [`gpt/src/server/protocol.ts`](gpt/src/server/protocol.ts:1)
- Clients
  - Display
    - [`gpt/src/client/display/index.html`](gpt/src/client/display/index.html:1)
    - [`gpt/src/client/display/main.ts`](gpt/src/client/display/main.ts:1)
    - Render helpers
      - [`gpt/src/client/display/render/scene2d.ts`](gpt/src/client/display/render/scene2d.ts:1)
      - [`gpt/src/client/display/render/scene3d.ts`](gpt/src/client/display/render/scene3d.ts:1)
      - [`gpt/src/client/display/render/scene4d.ts`](gpt/src/client/display/render/scene4d.ts:1)
  - Controller
    - [`gpt/src/client/controller/index.html`](gpt/src/client/controller/index.html:1)
    - [`gpt/src/client/controller/controller.ts`](gpt/src/client/controller/controller.ts:1)
- Shared
  - [`gpt/src/shared/types.ts`](gpt/src/shared/types.ts:1)
  - [`gpt/src/shared/math.ts`](gpt/src/shared/math.ts:1)
- Build config
  - [`gpt/package.json`](gpt/package.json:1)
  - [`gpt/tsconfig.json`](gpt/tsconfig.json:1)

Notes:
- The `src/` tree is a design target for implementation; these files do not exist yet.
- `shared/` holds protocol types and math helpers used by both server and clients.

## URL scheme

### Display client URLs
- `/` or `/room/:roomId`
  - Loads the display client UI.
  - If no room specified, it creates one and shows a share link.

### Controller URLs
- `/controller?room=ROOM&player=P1&code=CODE`
  - Loads a minimal controller page.
  - Immediately opens WS and sends `hello` with `role=controller` and bind info.

Optional:
- `/controller?room=ROOM&code=CODE`
  - Player inferred from the code.

## QR flow for binding phones

1) Display client claims a slot (e.g., P1).
2) Display requests a bind offer:
   - send `bind.request {player:P1}`
3) Server replies with `bind.offer` including `url` and `bindCode`.
4) Display renders QR code encoding the URL.
5) Phone scans QR, opens controller page.
6) Phone connects WS and sends `hello` with bind info.
7) Server binds `controllerConnId` to slot and broadcasts updated `room.state`.

```mermaid
sequenceDiagram
  participant D as Display
  participant S as Server
  participant P as Phone
  D->>S: bind.request
  S->>D: bind.offer
  D->>P: QR with controller URL
  P->>S: hello role controller with bind
  S->>D: room.state slot.state
  S->>P: welcome
```

## Input mapping summary

### Keyboard (display)
- Always interpreted as **player-local** axes:
  - `A/D` → `u` (-/+)
  - `W/S` → `v` (+/-) (used in 3D/4D)
  - `R/F` → `t` (+/-) (used in 4D)

Server maps `(u,v,t)` into the side’s in-plane coordinates as defined in [`gpt/GAME_MATH.md`](gpt/GAME_MATH.md:1).

### Mouse (display)
- Mouse delta or pointer position maps to local `(u,v)` absolute target.
- No speed limit; server treats as `input.target` and clamps within bounds.

### Phone
- Sends local `(u,v,t)` absolute target via `controller.pose`.
- “Hold to pause and recalibrate”:
  - pressed: `paused=true`
  - released: `paused=false` and reset origin

## Proposed run strategy (for later implementation)

Design target:
- One Node server serves static assets for display and controller pages.
- Same origin for HTTP and WS to avoid CORS complexity.

Typical flow:
1) Start server.
2) Open display URL on desktop.
3) Claim slot(s) and configure sides/settings (admin only).
4) Scan QR to bind phone.

