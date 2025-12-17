# System Architecture - N-Dimensional Pong

## Overview

This document describes the architecture for a multiplayer Pong game supporting 2D, 3D, and 4D variants. The system uses a client-server model with real-time WebSocket communication.

## Tech Stack

### Frontend (Client)
- **Three.js** - 3D rendering engine (required)
- **Vanilla JavaScript/ES Modules** - Keep dependencies minimal
- **QRCode.js** - Generate QR codes for phone connections

### Backend (Server)
- **Node.js** - JavaScript runtime
- **Express.js** - HTTP server for serving static files and REST endpoints
- **ws** - Lightweight WebSocket library for real-time game communication

### Rationale
- Three.js handles all rendering (2D scenes use orthographic camera)
- Node.js enables code sharing between client and server for physics
- `ws` library chosen over Socket.IO for lower overhead and simpler protocol

## High-Level Architecture

```mermaid
flowchart TB
    subgraph Clients
        C1[Browser Client 1<br>Host/Admin]
        C2[Browser Client 2]
        C3[Browser Client N]
        P1[Phone Input 1]
        P2[Phone Input N]
    end

    subgraph Server
        WS[WebSocket Server]
        GS[Game State Manager]
        PE[Physics Engine]
        AI[AI Controller]
    end

    C1 <-->|WebSocket| WS
    C2 <-->|WebSocket| WS
    C3 <-->|WebSocket| WS
    P1 -->|Position Data| WS
    P2 -->|Position Data| WS
    
    WS <--> GS
    GS <--> PE
    GS <--> AI
```

## Component Diagram

```mermaid
flowchart LR
    subgraph Client Components
        direction TB
        RC[Renderer<br>Three.js]
        IC[Input Controller]
        NC[Network Client]
        UI[UI Manager]
        
        RC --- IC
        IC --- NC
        NC --- UI
    end
    
    subgraph Server Components
        direction TB
        WH[WebSocket Handler]
        RM[Room Manager]
        GM[Game Manager]
        PH[Physics Handler]
        AIC[AI Controller]
        
        WH --- RM
        RM --- GM
        GM --- PH
        GM --- AIC
    end
    
    NC <-->|WebSocket| WH
```

## Data Flow

### Game Initialization Flow

```mermaid
sequenceDiagram
    participant Host as Host Client
    participant Server
    participant Player as Joining Client

    Host->>Server: Connect
    Server->>Host: Connected as Host
    Host->>Server: Configure Game<br>dimension, settings
    Server->>Server: Create Game Room
    
    Player->>Server: Connect
    Server->>Player: Room Info
    Player->>Server: Select Side P2, P3...
    Server->>Host: Player Joined
    
    Host->>Server: Start Game
    Server->>Host: Game State
    Server->>Player: Game State
```

### Game Loop Data Flow

```mermaid
sequenceDiagram
    participant Client as All Clients
    participant Server
    participant Physics

    loop Every Frame ~16ms
        Client->>Server: Input paddle position
        Server->>Physics: Process inputs
        Physics->>Physics: Update ball position
        Physics->>Physics: Check collisions
        Physics->>Server: New game state
        Server->>Client: Broadcast state
        Client->>Client: Render frame
    end
```

## File/Folder Structure

```
claude/
├── docs/                      # Documentation
│   ├── ARCHITECTURE.md        # This file
│   ├── GAME_ENGINE.md         # Physics and game logic
│   ├── PROTOCOL.md            # WebSocket protocol
│   └── UI_DESIGN.md           # Visual design
│
├── server/                    # Backend
│   ├── index.js               # Entry point, Express + WS setup
│   ├── room-manager.js        # Game room creation and management
│   ├── game-manager.js        # Game state and orchestration
│   ├── physics/
│   │   ├── engine.js          # Main physics loop
│   │   ├── collision.js       # N-dimensional collision detection
│   │   └── vector.js          # N-dimensional vector math
│   └── ai/
│       └── controller.js      # AI opponent logic
│
├── client/                    # Frontend
│   ├── index.html             # Main entry point
│   ├── phone.html             # Phone input interface
│   ├── css/
│   │   └── styles.css         # UI styling
│   └── js/
│       ├── main.js            # Application entry
│       ├── network.js         # WebSocket client
│       ├── input/
│       │   ├── keyboard.js    # Keyboard controls
│       │   ├── mouse.js       # Mouse controls
│       │   └── phone.js       # Phone position client
│       ├── renderer/
│       │   ├── base.js        # Base renderer class
│       │   ├── renderer-2d.js # 2D game renderer
│       │   ├── renderer-3d.js # 3D game renderer
│       │   └── renderer-4d.js # 4D game renderer
│       └── ui/
│           ├── lobby.js       # Game setup UI
│           ├── hud.js         # In-game overlay
│           └── qr-code.js     # QR code generation
│
├── shared/                    # Shared between client/server
│   ├── constants.js           # Game constants, defaults
│   ├── game-state.js          # State structure definitions
│   └── vector.js              # Shared vector math
│
└── package.json               # Node.js dependencies
```

## Key Architectural Decisions

### 1. Server-Authoritative Model
The server is the single source of truth for game state. Clients send inputs, server processes physics and broadcasts results. This prevents cheating and ensures consistency.

### 2. Shared Physics Code
Vector math and collision detection can be shared between client and server. Client uses it for prediction/interpolation; server uses it for authoritative physics.

### 3. Dimension-Agnostic Core
The physics engine operates on N-dimensional vectors. Game dimension (2/3/4) is a configuration parameter, not a code branch. This reduces duplication.

### 4. Separate Phone Interface
Phones connect to a minimal page that only handles sensor input and sends position data. This keeps the phone interface lightweight and battery-efficient.

### 5. Room-Based Multiplayer
Each game exists in a "room" with its own state. This allows multiple concurrent games and clean state isolation.

## Scalability Considerations

### Current Design (Single Server)
- Suitable for local/small-scale deployment
- One Node.js process handles all rooms
- Adequate for the scope of this project

### Future Scaling (if needed)
- Rooms could be distributed across multiple server processes
- State could be externalized to Redis
- Load balancer could route by room ID

## Security Notes

### Input Validation
- Server validates all client inputs
- Paddle positions clamped to valid ranges
- Rate limiting on message frequency

### Room Access
- Phones authenticate via unique room code in QR
- Only host can modify game settings
- Players can only control their assigned paddle

## Dependencies

```json
{
  "dependencies": {
    "express": "^4.18.x",
    "ws": "^8.x",
    "qrcode": "^1.5.x"
  }
}
```

Client-side Three.js loaded via CDN or bundled.
