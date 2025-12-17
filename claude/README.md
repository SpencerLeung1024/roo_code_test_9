# Pong-ND: N-Dimensional Pong

A multiplayer Pong game supporting **2D**, **3D**, and **4D** variants. Built with Node.js, Express, WebSockets, and Three.js.

![Game Dimensions](https://img.shields.io/badge/Dimensions-2D%20%7C%203D%20%7C%204D-blue)
![License](https://img.shields.io/badge/License-MIT-green)

## Overview

Pong-ND takes the classic Pong concept and extends it into higher dimensions:

| Variant | Play Area | Players | Paddle |
|---------|-----------|---------|--------|
| **2D Pong** | Square | Up to 4 | 1D line segment |
| **3D Pong** | Cube | Up to 6 | 2D rectangle |
| **4D Pong** | Hypercube | Up to 8 | 3D cube |

The ball (point) moves through N-dimensional space, bouncing off walls and paddles. Each player defends one face of the play area.

### Tech Stack

- **Backend**: Node.js, Express, WebSocket (`ws`)
- **Frontend**: Vanilla JavaScript, Three.js, CSS
- **Phone Controller**: Device orientation & accelerometer APIs
- **Communication**: Real-time WebSocket protocol

## Installation

```bash
# Navigate to the project directory
cd claude

# Install dependencies
npm install

# Start the server
npm start
```

The game will be available at **http://localhost:3000**

### Development Mode

```bash
npm run dev  # Uses nodemon for auto-restart
```

## Game Variants

### 2D Pong (Classic)

The traditional Pong experience with up to 4 players. Each player controls a paddle on one edge of a square play area.

- **View**: Top-down orthographic
- **Paddles**: Line segments that move along their edge
- **Control**: 1 axis (A/D keys)

### 3D Pong

Pong in a cube! Up to 6 players guard the faces of a 3D cube.

- **View**: Perspective camera showing the cube
- **Visualization aids**:
  - Grid lines on cube faces for depth perception
  - Ball shadow projected onto floor
  - Ball trail showing recent trajectory
- **Paddles**: 2D rectangles on each face
- **Control**: 2 axes (A/D for X, W/S for Y)

### 4D Pong

The ultimate challenge! A hypercube (tesseract) with up to 8 players guarding the cubic "faces".

- **View**: Dual-cube visualization
  - Left cube shows W < 0 space
  - Right cube shows W > 0 space
  - Ball fades between cubes as it crosses W=0
- **Visualization aids**:
  - Ball color encodes W position (blue → white → red)
  - Ball transparency indicates W distance
  - W-axis indicator bar
- **Paddles**: 3D cubes within each boundary cell
- **Control**: 3 axes (A/D for X, W/S for Y, R/F for Z)

## How to Play

### Starting a Game

1. Open the game in your browser
2. The first player becomes the **Host** and can configure the game
3. Other players can join and select their side

### Host Configuration

The host can:
- Select game dimension (2D, 3D, or 4D)
- Adjust game settings (speed, paddle size, etc.)
- Set each side as **Player**, **AI**, or **Wall**
- Start the game when ready

### Player Selection

- Click on an available player slot to claim it
- Click "Ready" when prepared to start
- Each player views the game from their defended side's perspective

### Controls

#### Keyboard

| Keys | Action | Dimensions |
|------|--------|------------|
| **A / D** | Move paddle on X axis | 2D, 3D, 4D |
| **W / S** | Move paddle on Y axis | 3D, 4D |
| **R / F** | Move paddle on Z axis | 4D only |
| **Arrow Keys** | Alternative X/Y control | All |
| **Space** | Toggle ready state | Lobby |
| **Escape** | Pause game | Playing |

*Keyboard paddle movement uses the configured paddle speed.*

#### Mouse

Move the mouse within the game canvas to directly control paddle position on available axes. Mouse control bypasses paddle speed limitations for instant positioning.

#### Phone Controller

See [Phone Controller](#phone-controller) section below.

## Game Settings

All settings can be adjusted by the host in the lobby:

### Ball Settings

| Setting | Default | Description |
|---------|---------|-------------|
| Ball Speed | 1.5 | Initial ball velocity (units/sec) |
| Speed Increase | 0.05 | Speed added per paddle hit |
| Max Speed | 5 | Maximum ball velocity |

### Paddle Settings

| Setting | Default | Description |
|---------|---------|-------------|
| Paddle Speed | 4 | Keyboard movement speed (units/sec) |
| Paddle Size | 0.3/0.25/0.2 | Size as fraction of side (2D/3D/4D) |
| Max Bounce Angle | 75° | Max deflection when hitting paddle edge |

### AI Settings

| Setting | Default | Description |
|---------|---------|-------------|
| Position Error | 0.5 | Random targeting error (units) |
| Reaction Delay | 100ms | Time before AI responds to ball |
| Max Speed | 6 | AI paddle movement speed limit |

### Scoring

| Setting | Default | Description |
|---------|---------|-------------|
| Points to Win | 11 | Score needed to win the game |

## Multiplayer

### How It Works

- **Server-authoritative**: The server runs all physics and is the source of truth
- **Real-time sync**: Game state broadcast at 60 Hz via WebSocket
- **Low-latency input**: Paddle positions sent immediately to server

### Room System

- First player creates a room and becomes host
- Room code displayed for others to join
- Host can configure game before starting
- If host disconnects, another player becomes host

### Side Types

| Type | Behavior |
|------|----------|
| **Player** | Human-controlled paddle |
| **AI** | Computer-controlled paddle with configurable difficulty |
| **Wall** | Solid wall - ball bounces back |

## Phone Controller

Use your smartphone as a motion controller for paddle movement.

### Setup

1. Select a player slot in the game
2. A QR code appears for that slot
3. Scan the QR code with your phone
4. The phone connects as your paddle controller

### Usage

1. **Hold the calibration button** and position your phone comfortably
2. **Release the button** to set the reference position
3. **Tilt/move the phone** to control your paddle:
   - Tilt left/right → X axis
   - Tilt forward/back → Y axis
   - Rotate phone → Z axis (4D only)
4. **Hold button again** anytime to recalibrate

### How It Works

The phone uses the DeviceOrientation API to track rotation and accelerometer for position changes. Position is sent to the server and mapped to paddle coordinates.

### Known Limitations

⚠️ **Accelerometer Drift**: Without external tracking (like VR base stations), the phone's accelerometer accumulates error over time. The position estimate will drift, requiring frequent recalibration.

**Tips for best results**:
- Use mainly tilting (orientation) rather than translation
- Recalibrate frequently by holding the button
- Keep movements smooth and deliberate

## File Structure

```
claude/
├── README.md                 # This file
├── package.json              # Node.js dependencies and scripts
│
├── client/                   # Frontend files
│   ├── index.html            # Main game page
│   ├── phone.html            # Phone controller page
│   ├── css/
│   │   └── styles.css        # UI styling
│   └── js/
│       ├── main.js           # Application entry point
│       ├── PhoneController.js # Phone sensor handling
│       └── renderers/        # Three.js renderers
│           ├── BaseRenderer.js
│           ├── Renderer2D.js
│           ├── Renderer3D.js
│           ├── Renderer4D.js
│           └── RendererFactory.js
│
├── server/                   # Backend files
│   ├── index.js              # Express + WebSocket server
│   ├── GameRoom.js           # Room management
│   ├── GameState.js          # Game state management
│   └── physics/
│       ├── PhysicsEngine.js  # N-dimensional physics
│       └── VectorMath.js     # Vector operations
│
├── shared/                   # Shared client/server code
│   └── constants.js          # Game constants, settings
│
└── docs/                     # Architecture documentation
    ├── ARCHITECTURE.md       # System design overview
    ├── GAME_ENGINE.md        # Physics and game logic
    ├── PROTOCOL.md           # WebSocket message protocol
    └── UI_DESIGN.md          # Visual design specifications
```

## Development

### Running Locally

```bash
npm run dev  # Start with nodemon for auto-restart
```

### Architecture Documentation

Detailed documentation is available in the [`docs/`](docs/) folder:

- [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) - System design, component interactions, data flow
- [`GAME_ENGINE.md`](docs/GAME_ENGINE.md) - Physics engine, collision detection, AI logic
- [`PROTOCOL.md`](docs/PROTOCOL.md) - WebSocket message types and payloads
- [`UI_DESIGN.md`](docs/UI_DESIGN.md) - Visual design, UI flow, visualization strategies

### Key Design Decisions

1. **Dimension-agnostic physics**: Core engine uses N-dimensional vectors
2. **Server authority**: Prevents cheating, ensures consistency
3. **Separate phone interface**: Lightweight page for minimal battery usage
4. **Three.js for all rendering**: 2D uses orthographic camera, 3D/4D use perspective

## Understanding 4D Visualization

Visualizing 4-dimensional space on a 2D screen is inherently challenging. Pong-ND uses several techniques:

### Dual-Cube Display

The 4D hypercube is shown as two 3D cubes side by side:
- **Left cube**: Shows the W < 0 half of the hypercube
- **Right cube**: Shows the W > 0 half
- The ball appears in whichever cube matches its W position
- As the ball crosses W = 0, it fades from one cube to the other

### W-Position Encoding

- **Color**: Ball color shifts blue (W = -1) → white (W = 0) → red (W = +1)
- **Transparency**: Ball becomes translucent when far in the W dimension
- **W-indicator bar**: Shows exact W position numerically

### Player Perspectives

- Players on X/Y/Z faces see a 3D view with W encoded as color
- Players on W faces (Ana/Kata) see a 3D slice of the action

## License

MIT License - See [package.json](package.json)

---

*Built with ❤️ and higher-dimensional geometry*
