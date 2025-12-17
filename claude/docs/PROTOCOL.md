# Client-Server Communication Protocol

## Overview

This document defines the WebSocket message protocol between clients and server for the N-Dimensional Pong game. All messages are JSON-encoded.

## Connection Types

### Browser Client
Full game client that renders the game and handles multiple input types.

### Phone Client
Lightweight client that only sends position data for paddle control.

## Message Format

All messages follow this structure:

```json
{
  "type": "MESSAGE_TYPE",
  "payload": { ... },
  "timestamp": 1702778400000
}
```

- `type`: String identifier for the message type
- `payload`: Message-specific data
- `timestamp`: Unix timestamp in milliseconds

## Client-to-Server Messages

### Connection Phase

#### `JOIN_ROOM`
Request to join a game room.

```json
{
  "type": "JOIN_ROOM",
  "payload": {
    "roomCode": "ABC123",
    "clientType": "browser" | "phone"
  }
}
```

#### `CREATE_ROOM`
Request to create a new game room (first client becomes host).

```json
{
  "type": "CREATE_ROOM",
  "payload": {
    "clientType": "browser"
  }
}
```

### Lobby Phase (Host Only)

#### `SET_GAME_CONFIG`
Host configures game settings.

```json
{
  "type": "SET_GAME_CONFIG",
  "payload": {
    "dimension": 2 | 3 | 4,
    "settings": {
      "pointSpeed": 1.0,
      "paddleSpeed": 1.5,
      "playAreaSize": 1.0,
      "paddleSize": [0.3],
      "maxBounceAngle": 0.785,
      "aiConfig": {
        "positionError": 0.15,
        "maxSpeed": 0.8,
        "reactionDelay": 5
      }
    }
  }
}
```

#### `SET_FACE_CONFIG`
Configure each face as player, AI, or wall.

```json
{
  "type": "SET_FACE_CONFIG",
  "payload": {
    "faces": [
      { "index": 0, "type": "PLAYER" },
      { "index": 1, "type": "AI" },
      { "index": 2, "type": "WALL" },
      { "index": 3, "type": "PLAYER" }
    ]
  }
}
```

#### `START_GAME`
Host initiates game start.

```json
{
  "type": "START_GAME",
  "payload": {}
}
```

### Player Selection

#### `SELECT_FACE`
Player claims a face/side.

```json
{
  "type": "SELECT_FACE",
  "payload": {
    "faceIndex": 0
  }
}
```

### Game Phase

#### `PADDLE_INPUT`
Client sends paddle position update.

```json
{
  "type": "PADDLE_INPUT",
  "payload": {
    "position": [0.25],
    "inputType": "keyboard" | "mouse" | "phone"
  }
}
```

For keyboard input, this represents the target position after key processing.
For mouse/phone input, this is the direct position.

#### `PAUSE_REQUEST`
Request to pause the game.

```json
{
  "type": "PAUSE_REQUEST",
  "payload": {}
}
```

#### `RESUME_REQUEST`
Request to resume from pause.

```json
{
  "type": "RESUME_REQUEST",
  "payload": {}
}
```

### Phone-Specific Messages

#### `PHONE_CALIBRATE`
Phone client requests calibration (reset reference position).

```json
{
  "type": "PHONE_CALIBRATE",
  "payload": {
    "orientation": {
      "alpha": 45.0,
      "beta": 0.0,
      "gamma": 0.0
    }
  }
}
```

#### `PHONE_POSITION`
Phone sends current position relative to calibration.

```json
{
  "type": "PHONE_POSITION",
  "payload": {
    "position": [0.1, -0.2, 0.05],
    "holding": false
  }
}
```

- `position`: Normalized position in 3D space, relative to calibration point
- `holding`: True when calibration button is held (position not sent to game)

## Server-to-Client Messages

### Connection Responses

#### `ROOM_JOINED`
Confirmation of room join with initial state.

```json
{
  "type": "ROOM_JOINED",
  "payload": {
    "roomCode": "ABC123",
    "isHost": true | false,
    "clientId": "client_123",
    "currentState": { ... }
  }
}
```

#### `ROOM_CREATED`
Confirmation of room creation.

```json
{
  "type": "ROOM_CREATED",
  "payload": {
    "roomCode": "ABC123",
    "clientId": "client_123"
  }
}
```

#### `ERROR`
Error response for any failed operation.

```json
{
  "type": "ERROR",
  "payload": {
    "code": "ROOM_NOT_FOUND" | "FACE_TAKEN" | "NOT_HOST" | "INVALID_STATE",
    "message": "Human-readable error message"
  }
}
```

### Lobby Updates

#### `LOBBY_STATE`
Current lobby state broadcast to all clients.

```json
{
  "type": "LOBBY_STATE",
  "payload": {
    "dimension": 3,
    "settings": { ... },
    "faces": [
      { "index": 0, "type": "PLAYER", "playerId": "client_123", "playerName": "Player 1" },
      { "index": 1, "type": "AI", "playerId": null, "playerName": null },
      { "index": 2, "type": "WALL", "playerId": null, "playerName": null },
      { "index": 3, "type": "PLAYER", "playerId": null, "playerName": null }
    ],
    "connectedClients": 2,
    "canStart": true
  }
}
```

#### `PLAYER_JOINED`
Notification when a player joins the room.

```json
{
  "type": "PLAYER_JOINED",
  "payload": {
    "clientId": "client_456",
    "clientType": "browser"
  }
}
```

#### `PLAYER_LEFT`
Notification when a player leaves.

```json
{
  "type": "PLAYER_LEFT",
  "payload": {
    "clientId": "client_456",
    "wasHost": false,
    "newHostId": null
  }
}
```

### Game State

#### `GAME_START`
Game is starting, includes initial state.

```json
{
  "type": "GAME_START",
  "payload": {
    "countdown": 3,
    "initialState": {
      "ball": {
        "position": [0, 0, 0],
        "velocity": [0.5, 0.3, -0.2]
      },
      "paddles": [
        { "faceIndex": 0, "position": [0, 0] },
        { "faceIndex": 1, "position": [0, 0] }
      ]
    }
  }
}
```

#### `GAME_STATE`
Regular game state update (sent every tick).

```json
{
  "type": "GAME_STATE",
  "payload": {
    "tick": 1234,
    "ball": {
      "position": [0.5, -0.2, 0.1],
      "velocity": [0.5, 0.3, -0.2]
    },
    "paddles": [
      { "faceIndex": 0, "position": [0.1, -0.05] },
      { "faceIndex": 1, "position": [-0.2, 0.3] }
    ],
    "scores": [5, 3, 0, 2, 1, 0]
  }
}
```

#### `SCORE_EVENT`
Notification when a point is scored.

```json
{
  "type": "SCORE_EVENT",
  "payload": {
    "scoringFace": 2,
    "defendingFace": 3,
    "newScores": [5, 3, 0, 3, 1, 0]
  }
}
```

#### `GAME_PAUSED`
Game has been paused.

```json
{
  "type": "GAME_PAUSED",
  "payload": {
    "pausedBy": "client_123"
  }
}
```

#### `GAME_RESUMED`
Game has resumed from pause.

```json
{
  "type": "GAME_RESUMED",
  "payload": {}
}
```

#### `GAME_ENDED`
Game has ended.

```json
{
  "type": "GAME_ENDED",
  "payload": {
    "winner": {
      "faceIndex": 0,
      "playerId": "client_123"
    },
    "finalScores": [10, 7, 3, 5, 2, 1],
    "reason": "SCORE_LIMIT" | "PLAYER_LEFT" | "HOST_ENDED"
  }
}
```

### Phone-Specific Responses

#### `PHONE_LINKED`
Phone successfully linked to a player.

```json
{
  "type": "PHONE_LINKED",
  "payload": {
    "linkedToPlayer": "client_123",
    "faceIndex": 0
  }
}
```

#### `PHONE_CALIBRATED`
Calibration acknowledged.

```json
{
  "type": "PHONE_CALIBRATED",
  "payload": {
    "success": true
  }
}
```

## State Synchronization Strategy

### Authoritative Server
- Server maintains the single source of truth for game state
- All physics calculations happen server-side
- Clients cannot directly modify game state

### Update Frequency
- Server sends `GAME_STATE` at 60 Hz (every ~16.67ms)
- Clients render at their native refresh rate
- Client interpolates between received states

### Input Processing
1. Client detects input (keyboard, mouse, or phone)
2. Client sends `PADDLE_INPUT` to server
3. Server validates and applies input
4. Server includes updated paddle position in next `GAME_STATE`

### Latency Compensation

#### Client-Side Prediction (Paddle Only)
- Client immediately applies own paddle movement locally
- When server state arrives, client smoothly corrects if needed
- Prevents input feeling sluggish

#### Ball Interpolation
- Client maintains buffer of recent server states
- Renders ball position slightly in the past (one update behind)
- Ensures smooth ball movement despite network jitter

```
Render Time = Server Time - Interpolation Delay
Interpolation Delay = ~50ms (configurable)
```

### Reconnection Handling
1. Client detects connection loss
2. Client attempts reconnection with same `clientId`
3. Server sends full `ROOM_JOINED` state on reconnect
4. Client resumes from current state

## Phone Input Protocol

### Connection Flow

```mermaid
sequenceDiagram
    participant Phone
    participant Server
    participant Browser

    Browser->>Browser: Generate QR Code<br>with roomCode + phoneSecret
    Note over Phone: User scans QR
    Phone->>Server: JOIN_ROOM with roomCode, phoneSecret
    Server->>Server: Validate phoneSecret
    Server->>Phone: PHONE_LINKED
    Server->>Browser: PLAYER_PHONE_CONNECTED
    
    loop During Game
        Phone->>Server: PHONE_POSITION
        Server->>Server: Apply to paddle
    end
```

### QR Code Content
The QR code encodes a URL with connection parameters:

```
https://server-host/phone?room=ABC123&secret=xyz789&player=0
```

- `room`: Room code to join
- `secret`: One-time connection secret for security
- `player`: Which face/player the phone controls

### Position Calculation

Phone uses device sensors to estimate position in 3D space:

```
1. Initial calibration sets reference orientation
2. Track orientation changes via DeviceOrientationEvent
3. Integrate accelerometer data for translation (experimental)
4. Map resulting position to paddle coordinate space
```

### Button Behavior
- **Button Held**: Position updates paused, phone can be repositioned
- **Button Released**: Current orientation becomes new calibration reference

### Message Rate Limiting
- Phone sends `PHONE_POSITION` at maximum 60 Hz
- Server ignores more frequent updates
- Prevents network flooding from sensitive sensors

## Error Handling

### Connection Errors
| Error Code | Description | Recovery |
|------------|-------------|----------|
| `ROOM_NOT_FOUND` | Room code invalid | Show error, return to menu |
| `ROOM_FULL` | No available faces | Show error, suggest spectate |
| `INVALID_SECRET` | Phone auth failed | Generate new QR code |

### Game Errors
| Error Code | Description | Recovery |
|------------|-------------|----------|
| `FACE_TAKEN` | Requested face occupied | Select different face |
| `NOT_HOST` | Non-host tried host action | Ignore, show warning |
| `GAME_IN_PROGRESS` | Tried config during game | Queue change for next game |

### Disconnection Handling
- **Player Disconnect**: AI takes over paddle for grace period (30s)
- **Host Disconnect**: Next player becomes host
- **All Players Disconnect**: Room destroyed after timeout
