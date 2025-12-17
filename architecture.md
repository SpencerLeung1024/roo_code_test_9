# Multi-Dimensional Pong Game System Architecture

## System Overview

The Multi-Dimensional Pong system is a real-time, multiplayer game platform supporting 2D, 3D, and 4D variants. The architecture emphasizes modularity, scalability, and real-time synchronization across multiple client types.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                              │
├──────────────┬──────────────┬──────────────────────────────────┤
│ Web Client   │ Phone Client │  Computer Opponents (Server-Side)│
│ (Browser)    │ (Mobile)     │                                  │
└──────┬───────┴──────┬───────┴──────────────────────────────────┘
       │              │
┌──────▼──────────────▼───────────────────────────────────────────┐
│                    WEBSOCKET LAYER (Socket.IO)                  │
│              Real-time bidirectional communication              │
└──────┬──────────────────────────────────────────────────────────┘
       │
┌──────▼───────────────────────────────────────────────────────────┐
│                    SERVER LAYER (Node.js/Express)               │
├──────────────┬──────────────┬──────────────┬───────────────────┤
│ Game Engine  │ Input System │ Config Mgr   │ Session Manager   │
│ Core         │              │              │                   │
└──────┬───────┴──────┬───────┴──────┬───────┴──────┬────────────┘
       │              │              │              │
┌──────▼──────────────▼──────────────▼──────────────▼────────────┐
│                    GAME STATE MANAGEMENT                        │
│              Centralized, dimension-agnostic state              │
└─────────────────────────────────────────────────────────────────┘
```

## Core Components

### 1. Game Engine Core
- **Dimension-agnostic physics system**
- **Collision detection** for N-dimensional spaces
- **Ball trajectory calculation** with bounce physics
- **Game state updates** at fixed time steps
- **Scoring system** and win conditions

### 2. Rendering Engine
- **Three.js integration** for 3D visualization
- **Projection system** for 4D-to-3D and 3D-to-2D rendering
- **Camera management** per player perspective
- **Visual effects** and UI overlay system

### 3. Input Management System
- **Keyboard handler** (A/D for X, W/S for Y, R/F for Z)
- **Mouse handler** (X/Y axis control)
- **Phone input handler** (accelerometer/gyroscope)
- **Input normalization** and validation
- **Admin configuration input**

### 4. Network Layer
- **WebSocket server** using Socket.IO
- **Room-based session management**
- **Real-time state synchronization**
- **Input broadcasting** to all clients
- **Reconnection handling**

### 5. Configuration System
- **Game settings** (speed, paddle size, angles)
- **Dimension selection** (2D/3D/4D)
- **Player assignment** (human/computer/wall)
- **Admin privilege management**

### 6. Phone Integration
- **QR code generation** for connection
- **Mobile web interface** for input
- **Accelerometer/gyroscope data processing**
- **Calibration system** for phone positioning

## Technology Stack

### Server-Side
- **Node.js** - Runtime environment
- **Express.js** - Web server framework
- **Socket.IO** - Real-time WebSocket communication
- **UUID** - Session and player ID generation

### Client-Side
- **Three.js** - 3D graphics and rendering
- **Vanilla JavaScript** - Game logic and UI
- **QRCode.js** - QR code generation
- **DeviceOrientation API** - Phone sensor access

### Development Tools
- **npm** - Package management
- **ES6 Modules** - Code organization
- **WebRTC** (optional) - For potential peer-to-peer features

## Project Structure

```
kimi/
├── server/
│   ├── index.js                 # Main server entry point
│   ├── game/
│   │   ├── GameEngine.js        # Core game logic
│   │   ├── PhysicsEngine.js     # N-dimensional physics
│   │   ├── CollisionDetector.js # Collision detection
│   │   └── ComputerOpponent.js  # AI opponents
│   ├── network/
│   │   ├── WebSocketServer.js   # Socket.IO server
│   │   ├── SessionManager.js    # Room/session management
│   │   └── MessageHandler.js    # Message routing
│   └── config/
│       ├── GameConfig.js        # Configuration management
│       └── defaultSettings.js   # Default game settings
├── client/
│   ├── index.html               # Main game interface
│   ├── css/
│   │   └── styles.css           # Styling
│   ├── js/
│   │   ├── main.js              # Client entry point
│   │   ├── GameClient.js        # Client game logic
│   │   ├── InputManager.js      # Input handling
│   │   ├── Renderer.js          # Three.js rendering
│   │   └── PhoneConnector.js    # Phone connection UI
│   └── assets/
│       └── (shaders, textures)
├── phone/
│   ├── index.html               # Phone input interface
│   ├── js/
│   │   ├── PhoneInput.js        # Sensor handling
│   │   └── Calibration.js       # Position calibration
│   └── css/
│       └── phone.css            # Mobile styling
└── shared/
    ├── constants.js             # Game constants
    ├── messages.js              # Message protocols
    └── utils.js                 # Shared utilities
```

## Data Flow Architecture

### Game State Synchronization
```mermaid
sequenceDiagram
    participant Client as Web Client
    participant Server as Game Server
    participant Engine as Game Engine
    participant Phone as Phone Client
    
    Client->>Server: Connect & Request Game
    Server->>Engine: Initialize Game State
    Engine-->>Server: Initial State
    Server-->>Client: Game State + Player Assignment
    
    loop Game Loop (60 FPS)
        Engine->>Engine: Update Physics
        Engine->>Engine: Check Collisions
        Engine->>Engine: Update Scores
        
        Phone->>Server: Input Data (position)
        Client->>Server: Input Data (keyboard/mouse)
        
        Server->>Engine: Process Inputs
        Engine-->>Server: Updated State
        
        Server-->>Client: Broadcast State
        Server-->>Phone: Broadcast State (optional)
    end
```

### Input Flow
```mermaid
graph TD
    A[Keyboard Input] --> D[Input Manager]
    B[Mouse Input] --> D
    C[Phone Sensors] --> D
    D --> E[Input Normalization]
    E --> F[Validation]
    F --> G[Server Transmission]
    G --> H[Game Engine Processing]
    H --> I[State Update]
    I --> J[Broadcast to Clients]
```

## Game Engine Architecture

### Dimension-Agnostic Design
The game engine uses a flexible coordinate system that works for any dimension:

```javascript
// Core concept: N-dimensional vectors
class VectorN {
    constructor(dimensions, components) {
        this.dimensions = dimensions; // 2, 3, or 4
        this.components = components; // [x, y, z, w]
    }
    
    // Operations work regardless of dimension
    add(other) { /* ... */ }
    subtract(other) { /* ... */ }
    dotProduct(other) { /* ... */ }
    normalize() { /* ... */ }
}

// N-dimensional bounding boxes for paddles
class BoundingBoxN {
    constructor(min, max) {
        this.min = min; // VectorN
        this.max = max; // VectorN
    }
    
    contains(point) { /* ... */ }
    intersects(other) { /* ... */ }
}
```

### Physics System
- **Ball Movement**: Euler integration with velocity and position updates
- **Collision Detection**: Separating Axis Theorem adapted for N-dimensions
- **Bounce Physics**: Reflection vectors based on surface normals
- **Paddle Movement**: Constrained to allowed dimensional subspaces

## Rendering Strategy

### 3D Visualization
- **Primary View**: 3D perspective camera showing the game space
- **Player Perspectives**: Each player sees from their side's viewpoint
- **4D Projection**: Use color/opacity to represent 4th dimension
- **Visual Aids**: 
  - Wireframe boundaries
  - Trail effects for ball trajectory
  - Dimension indicators (axes, labels)
  - Mini-map for spatial orientation

### 4D-to-3D Projection
For 4D games, use hyperplane slicing or projection:
- **Current Approach**: Show 3D slice of 4D space at w=0
- **Visual Cues**: Use color gradients to indicate w-position
- **Animation**: Slowly rotate 4D hypercube to show different perspectives

## Input Handling Architecture

### Input Normalization
All input sources are normalized to a common format:
```javascript
{
    playerId: string,
    position: VectorN, // Normalized [-1, 1] range
    timestamp: number,
    isCalibrating: boolean // For phone recalibration
}
```

### Phone Input Processing
1. **Sensor Data**: Accelerometer + gyroscope → position estimation
2. **Calibration**: Button hold resets origin position
3. **Drift Compensation**: Periodic recalibration prompts
4. **Smoothing**: Low-pass filter to reduce noise

## Configuration System

### Game Settings
```javascript
{
    dimension: 2|3|4,
    ballSpeed: number,
    paddleSpeed: number,
    paddleSize: VectorN, // Size varies by dimension
    maxBounceAngle: number,
    playAreaSize: VectorN,
    computerDifficulty: {
        reactionTime: number,
        positionError: number,
        maxSpeed: number
    }
}
```

### Admin Controls
- First client connection gets admin privileges
- Admin can modify settings before game start
- Settings broadcast to all clients on change
- Game only starts when admin confirms configuration

## Computer Opponent AI

### AI Strategy
- **Prediction**: Estimate ball trajectory based on current velocity
- **Positioning**: Move paddle to intercept predicted position
- **Limitations**: 
  - Reaction delay based on difficulty
  - Positioning error (random offset)
  - Maximum movement speed
- **Dimension Handling**: AI works in any dimension using same core logic

## Scalability Considerations

### Performance Optimization
- **Fixed Time Step**: Game updates at consistent rate (60 FPS)
- **State Compression**: Only send changed values over network
- **Client-Side Prediction**: Reduce perceived latency
- **Spatial Partitioning**: For collision detection in large spaces

### Extensibility
- **Plugin System**: Easy to add new game modes or dimensions
- **Modular Design**: Components can be replaced or extended
- **Configuration-Driven**: Most behavior controlled by settings files

## Security Considerations
- **Input Validation**: All client inputs sanitized server-side
- **Rate Limiting**: Prevent input spamming
- **Session Management**: Secure player identification
- **CORS Configuration**: Restrict client origins

## Deployment Architecture
- **Static File Server**: For client files
- **WebSocket Server**: For real-time communication
- **Load Balancing**: Support for multiple game instances
- **Monitoring**: Game state logging and performance metrics

This architecture provides a solid foundation for implementing the multi-dimensional Pong system with clear separation of concerns and scalability for future enhancements.