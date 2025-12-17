# 2D/3D/4D Pong — WebSocket Protocol

This document defines the minimal WebSocket protocol between:
- Node server
- Display clients (render + admin UI)
- Phone controller clients (input only)

Related docs:
- [`gpt/ARCHITECTURE.md`](gpt/ARCHITECTURE.md:1)
- [`gpt/GAME_MATH.md`](gpt/GAME_MATH.md:1)

## Transport

- One WebSocket endpoint, e.g. `ws(s)://host/ws`.
- Messages are UTF-8 JSON.
- Every message has:
  - `type`: string
  - `t`: client timestamp (ms) optional
  - `seq`: client sequence number optional

Server stamps outbound messages with:
- `serverTime`
- `roomId`

## Connection lifecycle

### Client → Server: `hello`
Sent immediately after WS open.

```json
{
  "type": "hello",
  "role": "display",
  "roomId": "abcd" 
}
```

For controllers:

```json
{
  "type": "hello",
  "role": "controller",
  "roomId": "abcd",
  "bind": {
    "bindCode": "Q7K2",
    "player": "P3"
  }
}
```

Notes:
- `roomId` optional for displays; if absent server creates a room.
- `bindCode` is short-lived and tied to a room + slot.

### Server → Client: `welcome`

```json
{
  "type": "welcome",
  "connId": "c_123",
  "roomId": "abcd",
  "role": "display",
  "isAdmin": true,
  "settingsVersion": 5
}
```

### Server → Client: `error`

```json
{
  "type": "error",
  "code": "not_admin",
  "message": "Only admin may update settings"
}
```

## Room and settings

### Server → Client: `room.state`
Sent after `welcome` and whenever roster/admin changes.

```json
{
  "type": "room.state",
  "room": {
    "roomId": "abcd",
    "adminConnId": "c_123",
    "dimension": 3,
    "sides": {
      "P1": {"kind": "human", "displayConnId": "c_123", "controllerConnId": null},
      "P2": {"kind": "ai"},
      "P3": {"kind": "wall"}
    }
  }
}
```

### Server → Client: `settings.state`

```json
{
  "type": "settings.state",
  "settingsVersion": 6,
  "settings": {
    "dimension": 4,
    "pointSpeed": 1.0,
    "paddleSpeed": 0.8,
    "playAreaHalfSize": 1.0,
    "paddleHalfSize": [0.25, 0.25, 0.25],
    "maxBounceAngleDeg": 45,
    "ai": {
      "positionErrorStd": 0.03,
      "maxSpeedMultiplier": 0.7,
      "reactionDelayMs": 80
    }
  }
}
```

Notes:
- `paddleHalfSize` is length `dimension-1`.

### Client → Server (admin only): `settings.update`

```json
{
  "type": "settings.update",
  "expectedVersion": 6,
  "patch": {
    "pointSpeed": 1.2,
    "maxBounceAngleDeg": 35
  }
}
```

Server behavior:
- If sender is not admin: reject with `error:not_admin`.
- If `expectedVersion` mismatches: reject with `error:version_conflict` and send latest `settings.state`.
- If accepted: apply, increment version, broadcast `settings.state`.

### Client → Server (admin only): `sideConfig.update`

```json
{
  "type": "sideConfig.update",
  "expectedVersion": 6,
  "sides": {
    "P2": {"kind": "human"},
    "P3": {"kind": "wall"}
  }
}
```

Server validates:
- Slot keys are valid for current dimension.
- `kind` in `human|ai|wall`.
- If changing to `human`, the slot becomes claimable by a display.

## Player slot selection

### Display → Server: `slot.claim`

```json
{
  "type": "slot.claim",
  "player": "P1"
}
```

Server replies with:
- `slot.state` and updated `room.state`.

### Display → Server: `slot.release`

```json
{ "type": "slot.release" }
```

### Server → Client: `slot.state`

```json
{
  "type": "slot.state",
  "player": "P1",
  "claimed": true,
  "displayConnId": "c_123",
  "controllerConnId": "c_999"
}
```

## Controller binding (QR flow)

### Display → Server: `bind.request`
Requests a bind code for a slot (admin not required, but must own the slot to avoid griefing).

```json
{ "type": "bind.request", "player": "P1" }
```

### Server → Display: `bind.offer`

```json
{
  "type": "bind.offer",
  "player": "P1",
  "bind": {
    "bindCode": "Q7K2",
    "expiresInMs": 60000,
    "url": "/controller?room=abcd&player=P1&code=Q7K2"
  }
}
```

### Controller → Server: `hello` with bind
See `hello` above.

Server behavior:
- Validates `bindCode` is unexpired and matches room+player.
- Binds `controllerConnId` to that slot.
- Broadcasts `room.state` and `slot.state`.

## Input messages

Inputs are *player-local* and interpreted server-side using the player’s side mapping.

### Display → Server: `input.delta`
Keyboard-like velocity deltas (bounded by paddle speed and dt on server).

```json
{
  "type": "input.delta",
  "player": "P1",
  "axes": {"u": -1, "v": 0, "t": 0}
}
```

### Display → Server: `input.target`
Mouse-like absolute target position in player-local coordinates (unbounded speed).

```json
{
  "type": "input.target",
  "player": "P1",
  "target": {"u": 0.12, "v": -0.08, "t": 0.0}
}
```

### Controller → Server: `controller.pose`

```json
{
  "type": "controller.pose",
  "player": "P1",
  "pose": {"u": 0.1, "v": 0.0, "t": -0.2},
  "paused": false
}
```

### Controller → Server: `controller.calibrate`
Optional explicit message; alternatively infer calibration on button release.

```json
{ "type": "controller.calibrate", "player": "P1" }
```

Server behavior for inputs:
- Verify the sender is authorized to control that slot:
  - displayConnId owns it OR controllerConnId bound to it.
- Ignore inputs for non-human sides.
- Clamp target positions to allowed paddle travel region.

## Simulation output

### Server → Display: `state.snapshot`

```json
{
  "type": "state.snapshot",
  "tick": 12345,
  "dimension": 3,
  "ball": {
    "p": [0.1, -0.2, 0.0],
    "v": [0.6, 0.1, -0.2]
  },
  "paddles": {
    "P1": {"center": [0.05, -0.1], "halfSize": [0.25, 0.25]},
    "P2": {"center": [0.0, 0.0], "halfSize": [0.25, 0.25]}
  },
  "scores": {"P1": 0, "P2": 2},
  "settingsVersion": 6
}
```

Notes:
- `ball.p` and `ball.v` are length `dimension`.
- For each slot, `center` is length `dimension-1` in the side’s in-plane coordinates.

## Reset / round control

### Admin → Server: `room.reset`

```json
{ "type": "room.reset" }
```

Server:
- resets scores (optional)
- respawns ball (see [`gpt/GAME_MATH.md`](gpt/GAME_MATH.md:1))
- broadcasts `state.snapshot`

