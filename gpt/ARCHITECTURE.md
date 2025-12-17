# 2D/3D/4D Pong — Architecture

This document describes the minimal, complete architecture for a web-based Pong variant that supports 2D, 3D, and 4D play. It assumes a **server-authoritative simulation** with **WebSocket** clients.

Related docs:
- [`gpt/PROTOCOL.md`](gpt/PROTOCOL.md:1)
- [`gpt/GAME_MATH.md`](gpt/GAME_MATH.md:1)
- [`gpt/LAYOUT_AND_RUN.md`](gpt/LAYOUT_AND_RUN.md:1)

## Goals and non-goals

### Goals
- One Node.js server hosts rooms, runs simulation, and arbitrates authority.
- Browser “display client” renders using Three.js (2D can still be rendered as an orthographic 3D scene).
- Phone “controller client” sends 3-axis input (no rendering).
- First display client to join a room becomes **admin** and is the only one allowed to change:
  - Dimension (2D/3D/4D)
  - Game settings
  - Side occupancy type (Human / AI / Wall)

### Non-goals
- Detailed UI/UX design beyond the needs of player selection, QR binding, and basic debugging overlays.

## High-level components

```mermaid
graph TD
  S[Node server]
  G[Authoritative game simulation]
  R[Room manager]
  WS[WebSocket hub]
  D[Display client browser]
  P[Phone controller browser]
  Q[QR code on display]

  S --> R
  S --> WS
  S --> G

  D <--> WS
  P <--> WS
  D --> Q
  Q --> P
```

### Node server
Responsibilities:
- Accept WebSocket connections.
- Maintain rooms, players, and admin leases.
- Run the simulation tick (fixed timestep recommended).
- Validate and apply inputs.
- Broadcast state snapshots to displays and optionally to controllers.
- Enforce admin-only settings changes.

Key principles:
- **Server authoritative:** clients do not simulate collisions for truth; clients may predict for smoothness but must reconcile to server snapshots.
- **Deterministic enough:** use fixed dt and simple math so reconciling is stable.

### Display client (browser + Three.js)
Responsibilities:
- Connect to server, join a room.
- Choose a player slot (P1..Pn) if available.
- Render the playfield, paddles, and ball.
- Provide admin UI controls if the client is admin.
- Display per-slot QR codes for binding phones to player slots.

Render approach:
- Use Three.js for all dimensions:
  - 2D: orthographic camera looking at XY plane
  - 3D: perspective camera in/outside cube with depth aids
  - 4D: render a 3D “slice” or projection; add extra debug overlays (axis indicators, shadow projections) to help perception

### Phone controller client (browser)
Responsibilities:
- Connect to server using a bind URL/QR.
- Send pose updates (x,y,z) in a **controller-local** coordinate system.
- Provide a “hold to pause + recalibrate” button:
  - While pressed: stop sending pose (or send paused flag)
  - On release: set current device pose as origin; future poses are relative

Implementation note:
- The initial implementation can map device orientation angles to position (more stable than double integration of acceleration). A later iteration may integrate acceleration with drift mitigation.

## Rooms and roles

Each WebSocket connection has:
- `connId`
- `roomId`
- `role`: `display` or `controller`
- `playerSlot`: optional (P1..Pn)

### Joining a room
- A display client opens `/` (or `/room/:roomId`) and establishes WS.
- If no `roomId` specified, server creates a new room and returns it in `welcome`.
- Controllers join via `/controller?...` URL obtained from QR.

## Enforcing “first client controls settings”

Policy:
- The first **display** client that joins a room becomes `adminConnId`.
- The admin status is a lease held by the connection:
  - If the admin disconnects, admin transfers to the **oldest connected display** in the room.
  - If no display is connected, room retains settings but has no admin until a display joins.

Enforcement:
- Server tags every incoming message with its `connId` and known `role`.
- Only `adminConnId` may send:
  - `settings.update`
  - `sideConfig.update`
  - `room.reset`
- If a non-admin sends these, server replies with `error` and ignores.

Conflict handling:
- Settings updates are versioned by `settingsVersion`.
- Server is the source of truth; when applying an update, server increments `settingsVersion` and broadcasts `settings.state`.

## Player slots and side mapping

Canonical world axes:
- 2D: X, Y
- 3D: X, Y, Z
- 4D: X, Y, Z, W

Each “side” is a hyperface at coordinate `axis = ±halfSize` with outward normal along that axis.

Slot naming:
- P1..Pn, assigned to sides in a fixed order (see tables in [`gpt/GAME_MATH.md`](gpt/GAME_MATH.md:1)).

Side occupancy types:
- `human`: controlled by a display client (keyboard/mouse) and/or bound phone controller
- `ai`: server-controlled opponent
- `wall`: reflects ball always

## Input pipeline overview

Inputs are expressed in **player-local coordinates** to keep controls consistent across sides:
- local axes: `u`, `v`, `t` (up to 3 axes in-plane)
- server maps local input into world in-plane coordinates for that player’s side

Sources:
- Keyboard: produces velocity-like deltas (bounded by paddle speed setting)
- Mouse: produces absolute target position (unbounded speed; treated as direct set)
- Phone: produces absolute target position (unbounded speed; treated as direct set)

Server receives input messages, validates, updates per-slot `paddleTarget`, then simulation step moves paddles and ball.

## State broadcast strategy

To minimize complexity:
- Server sends frequent `state.snapshot` to displays (e.g., 20–60 Hz).
- Displays interpolate between snapshots.
- Controllers do not need snapshots, but can optionally receive `controller.ack` and basic `room.state`.

Snapshot content is described in [`gpt/PROTOCOL.md`](gpt/PROTOCOL.md:1).

