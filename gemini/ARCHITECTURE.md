# Architecture Design: Multidimensional Pong (2D, 3D, 4D)

## 1. Tech Stack

-   **Runtime Environment:** Node.js
-   **Web Framework:** Express.js (serving static files and API endpoints)
-   **Real-time Communication:** Socket.io (WebSockets for low-latency game state updates)
-   **Frontend Rendering:** Three.js (WebGL rendering for 2D, 3D, and 4D visualizations)
-   **Mobile Input:** HTML5 DeviceOrientation and DeviceMotion APIs
-   **QR Code Generation:** `qrcode` (Node.js package)

## 2. Directory Structure

```
gemini/
├── package.json
├── server/
│   ├── index.js                # Entry point, HTTP server, Socket.io setup
│   ├── game/
│   │   ├── GameManager.js      # Manages rooms and game loops
│   │   ├── Room.js             # Represents a single game session
│   │   ├── Physics.js          # N-dimensional collision and movement logic
│   │   └── Player.js           # Player state and input handling
│   └── utils/
│       └── math.js             # Helper functions for vector math
├── public/
│   ├── index.html              # Main game display
│   ├── mobile.html             # Phone controller interface
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── main.js             # Main entry for display client
│       ├── mobile.js           # Main entry for controller client
│       ├── socket-client.js    # Wrapper for socket communication
│       ├── renderer.js         # Three.js visualization logic
│       └── input.js            # Input handling (Keyboard, Mouse)
└── ARCHITECTURE.md
└── TODO.md
```

## 3. Data Structures & Game State

### Coordinate System
We will generalize coordinates to an array `[x, y, z, w]`.
-   **2D:** Uses `[x, y]`. Bounds: `[-L, L]` for both.
-   **3D:** Uses `[x, y, z]`. Bounds: `[-L, L]` for all.
-   **4D:** Uses `[x, y, z, w]`. Bounds: `[-L, L]` for all.

### Game State Object
```javascript
{
  roomId: "ABCD",
  dimension: 4, // 2, 3, or 4
  status: "waiting", // "waiting", "playing", "paused", "game_over"
  settings: {
    ballSpeed: 5,
    paddleSpeed: 10,
    arenaSize: 100,
    paddleSize: 20,
    maxBounceAngle: 45
  },
  ball: {
    position: [0, 0, 0, 0],
    velocity: [1, 0.5, 0, 0],
    radius: 2
  },
  players: {
    "socketId1": {
      id: "P1",
      side: 0, // Index of the face/dimension they are guarding (0=Left, 1=Right, 2=Top, 3=Bottom, etc.)
      position: [0, 0, 0], // Paddle position (lower dimension than game)
      score: 0,
      connected: true,
      isComputer: false
    }
    // ... up to 8 players for 4D
  }
}
```

### Paddle Mapping
-   **2D Game:** Paddle is 1D (Line). Moves on Y axis. Guards X axis faces.
-   **3D Game:** Paddle is 2D (Square). Moves on X, Y axes. Guards Z axis faces.
-   **4D Game:** Paddle is 3D (Cube). Moves on X, Y, Z axes. Guards W axis faces.

*Note: The "Side" assignment determines which axis is fixed for that player and which axes they control.*

## 4. Communication Protocol (Socket.io)

### Client -> Server
-   `create_game`: Request to create a new room.
-   `join_game`: `{ roomId, type: 'display' | 'controller' }`
-   `update_settings`: `{ dimension, settings, botConfig }` (Host only)
-   `start_game`: Signal to begin the match.
-   `player_input`: `{ axis: 'x'|'y'|'z', value: float, delta: float }`
    -   Mouse/Phone send absolute or relative position updates.
    -   Keyboard sends directional flags or velocity vectors.
-   `calibrate_sensor`: Signal to reset the origin for phone controllers.

### Server -> Client
-   `room_joined`: `{ roomId, playerId, role }`
-   `game_state`: Emitted at tick rate (e.g., 30Hz). Contains ball pos, paddle pos, scores.
-   `game_settings_changed`: Broadcast when host updates settings.
-   `game_over`: `{ winnerId }`

## 5. Phone Controller Strategy

### Connection Flow
1.  **Display:** Generates a QR code containing a URL: `http://<server-ip>/mobile.html?room=<roomId>&player=<playerId>`.
2.  **Phone:** Scans QR code, opens URL.
3.  **Handshake:** Phone connects via Socket.io, identifies as `controller` for `playerId` in `roomId`.

### Sensor Implementation
-   **API:** `DeviceMotion` (accelerometer) and `DeviceOrientation` (gyroscope).
-   **Position Tracking (Experimental):**
    -   We need to control X, Y, Z position.
    -   **Accelerometer:** Double integration of linear acceleration `a` to get position `p`.
        -   $v = v + a * dt$
        -   $p = p + v * dt$
    -   **Drift Mitigation:** This is inherently noisy. We will implement a "dead zone" and friction/decay to stop the cursor from flying away when the phone is still.
    -   **Recalibration:** A large "Hold to Pause/Calibrate" button on the phone screen.
        -   **Pressed:** Stop sending updates. Reset internal velocity `v` to 0.
        -   **Released:** Set current physical position as the new "center" (0,0,0).
-   **Fallback:** If position tracking is too unusable, we can map "Tilt" (Orientation) to "Velocity" (tilt forward to move up, etc.), but we will attempt the position tracking as requested first.

## 6. Rendering Strategy (Three.js)

### 2D Mode
-   Orthographic camera.
-   Simple plane geometry for arena.
-   Sprites or meshes for paddles/ball.

### 3D Mode
-   Perspective camera.
-   Wireframe cube for arena bounds.
-   Translucent planes for paddles.
-   Lighting and shadows to help with depth perception.

### 4D Mode
-   **Visualization:** 3D projection of a 4D hypercube (Tesseract).
-   **Technique:**
    -   We render the "3D shadow" of the 4D object.
    -   The 4th dimension (W) can be visualized by:
        -   **Size/Scale:** Objects further away in W are smaller (perspective projection).
        -   **Color:** Map W coordinate to a color gradient (e.g., Red = -W, Blue = +W).
    -   The arena is a wireframe tesseract.
    -   Paddles are 3D cubes moving within the 3D projection.

## 7. Physics Engine
-   Custom implementation required for N-dimensions.
-   **AABB Collision:** Axis-Aligned Bounding Box is sufficient since paddles and arena are aligned with axes.
-   **Reflection:**
    -   When ball hits a wall (or paddle), invert velocity on that axis.
    -   Add "english" (spin/angle change) based on where it hit the paddle relative to center.
