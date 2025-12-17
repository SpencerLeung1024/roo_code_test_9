# Multi-Dimensional Pong - Data Structures

## Overview

This document defines the comprehensive data structures required for 2D, 3D, and 4D Pong gameplay, including game state, player data, physics objects, and network messages.

## Core Data Types

### VectorND - Multi-Dimensional Vector
```javascript
class VectorND {
    constructor(dimension = 2) {
        this.dimension = dimension;
        this.components = new Array(dimension).fill(0);
    }
    
    // Accessors for readability
    get x() { return this.components[0] || 0; }
    get y() { return this.components[1] || 0; }
    get z() { return this.components[2] || 0; }
    get w() { return this.components[3] || 0; }
    
    set x(value) { this.components[0] = value; }
    set y(value) { this.components[1] = value; }
    set z(value) { this.components[2] = value; }
    set w(value) { this.components[3] = value; }
}
```

## Game State Structures

### GameState - Complete Game State
```javascript
const GameState = {
    // Metadata
    gameId: "uuid-string",
    dimension: "2D" | "3D" | "4D",
    status: "waiting" | "playing" | "paused" | "ended",
    timestamp: 1234567890,
    tickNumber: 0,
    
    // Game Configuration
    settings: {
        pointSpeed: 5.0,
        paddleSpeed: 8.0,
        playAreaSize: { x: 10, y: 10, z: 10, w: 10 },
        paddleSize: { x: 1.0, y: 1.0, z: 1.0 },
        maxBounceAngle: 45,
        maxScore: 10,
        aiDifficulty: "easy" | "medium" | "hard" | "impossible",
        tickRate: 60
    },
    
    // Game Objects
    ball: {
        id: "ball",
        position: VectorND,
        velocity: VectorND,
        radius: 0.2,
        lastHitBy: "playerId",
        trail: [VectorND], // Position history for visual effects
        spin: VectorND // For advanced physics
    },
    
    // Players
    players: {
        "playerId": Player
    },
    
    // Score and Game Progress
    scores: {
        "playerId": 0
    },
    
    // Game Events
    events: [
        {
            type: "goal" | "collision" | "game_start" | "game_end",
            timestamp: 1234567890,
            data: {}
        }
    ]
};
```

### Player - Player State
```javascript
const Player = {
    // Identity
    id: "P1" | "P2" | "P3" | "P4" | "P5" | "P6" | "P7" | "P8",
    socketId: "socket-id-string",
    name: "Player Name",
    
    // Player Type
    type: "human" | "computer",
    isLocal: true | false,
    
    // Position and Movement
    position: VectorND,
    velocity: VectorND,
    targetPosition: VectorND, // For smooth interpolation
    
    // Paddle Properties
    paddle: {
        size: VectorND,
        orientation: VectorND, // Rotation in 3D/4D space
        color: "#00ff00",
        meshId: "threejs-mesh-id"
    },
    
    // Player State
    state: {
        active: true | false,
        ready: true | false,
        connected: true | false,
        lastMoveTime: 1234567890,
        inputSource: "keyboard" | "mouse" | "phone"
    },
    
    // AI Properties (for computer players)
    ai: {
        difficulty: "easy" | "medium" | "hard" | "impossible",
        reactionTime: 0.1, // seconds
        positionError: 0.1, // margin of error
        maxSpeed: 8.0,
        predictionAccuracy: 0.8
    },
    
    // Phone Input (if applicable)
    phone: {
        connected: false,
        deviceId: "phone-uuid",
        calibration: {
            offset: VectorND,
            scale: VectorND,
            timestamp: 1234567890
        },
        lastPosition: VectorND,
        batteryLevel: 0.85
    }
};
```

## Dimension-Specific Data Structures

### 2D Game State Extensions
```javascript
const GameState2D = {
    ...GameState,
    dimension: "2D",
    
    // 2D-specific properties
    playArea: {
        left: -5,
        right: 5,
        top: 5,
        bottom: -5
    },
    
    players: {
        "P1": { ...Player, side: "left", axis: "x" },
        "P2": { ...Player, side: "right", axis: "x" },
        "P3": { ...Player, side: "bottom", axis: "y" },
        "P4": { ...Player, side: "top", axis: "y" }
    }
};
```

### 3D Game State Extensions
```javascript
const GameState3D = {
    ...GameState,
    dimension: "3D",
    
    // 3D-specific properties
    playArea: {
        bounds: {
            min: { x: -5, y: -5, z: -5 },
            max: { x: 5, y: 5, z: 5 }
        }
    },
    
    players: {
        "P1": { ...Player, side: "left", normal: { x: -1, y: 0, z: 0 } },
        "P2": { ...Player, side: "right", normal: { x: 1, y: 0, z: 0 } },
        "P3": { ...Player, side: "bottom", normal: { x: 0, y: -1, z: 0 } },
        "P4": { ...Player, side: "top", normal: { x: 0, y: 1, z: 0 } },
        "P5": { ...Player, side: "back", normal: { x: 0, y: 0, z: -1 } },
        "P6": { ...Player, side: "front", normal: { x: 0, y: 0, z: 1 } }
    }
};
```

### 4D Game State Extensions
```javascript
const GameState4D = {
    ...GameState,
    dimension: "4D",
    
    // 4D-specific properties
    playArea: {
        bounds: {
            min: { x: -5, y: -5, z: -5, w: -5 },
            max: { x: 5, y: 5, z: 5, w: 5 }
        },
        hypercube: {
            vertices: [VectorND], // 16 vertices of 4D hypercube
            edges: [[number, number]], // 32 edges connecting vertices
            cells: [[number, number, number, number]] // 8 cubic cells
        }
    },
    
    // 4D visualization state
    visualization: {
        projection: "cross-section" | "color-coded" | "dual-view",
        wSlice: 0, // Current W-axis slice for cross-section view
        colorMap: {
            wMin: -5,
            wMax: 5,
            colorScale: "viridis" | "rainbow" | "grayscale"
        },
        camera4D: {
            position: VectorND,
            rotation: Matrix4x4,
            fov: 75
        }
    },
    
    players: {
        "P1": { ...Player, side: "left", normal: { x: -1, y: 0, z: 0, w: 0 } },
        "P2": { ...Player, side: "right", normal: { x: 1, y: 0, z: 0, w: 0 } },
        "P3": { ...Player, side: "bottom", normal: { x: 0, y: -1, z: 0, w: 0 } },
        "P4": { ...Player, side: "top", normal: { x: 0, y: 1, z: 0, w: 0 } },
        "P5": { ...Player, side: "back", normal: { x: 0, y: 0, z: -1, w: 0 } },
        "P6": { ...Player, side: "front", normal: { x: 0, y: 0, z: 1, w: 0 } },
        "P7": { ...Player, side: "ana", normal: { x: 0, y: 0, z: 0, w: -1 } },
        "P8": { ...Player, side: "kata", normal: { x: 0, y: 0, z: 0, w: 1 } }
    }
};
```

## Physics Data Structures

### CollisionData - Collision Information
```javascript
const CollisionData = {
    type: "paddle" | "wall" | "boundary",
    objectId: "object-id",
    normal: VectorND,
    point: VectorND,
    penetration: 0.1,
    timestamp: 1234567890,
    impulse: VectorND
};
```

### PhysicsState - Physics Simulation State
```javascript
const PhysicsState = {
    // Time management
    deltaTime: 0.016, // 60 FPS
    accumulator: 0.0,
    
    // Collision detection
    broadPhase: {
        pairs: [["object1", "object2"]],
        lastUpdate: 1234567890
    },
    
    narrowPhase: {
        collisions: [CollisionData],
        resolved: []
    },
    
    // Constraints and forces
    constraints: [
        {
            type: "paddle-boundary",
            playerId: "P1",
            axis: "x" | "y" | "z" | "w",
            min: -5,
            max: 5
        }
    ],
    
    // Integration state
    integration: {
        method: "verlet" | "euler" | "rk4",
        damping: 0.99,
        gravity: VectorND
    }
};
```

## Network Message Structures

### Client-to-Server Messages
```javascript
const ClientMessages = {
    // Connection and lobby
    playerJoin: {
        playerId: "P1",
        playerName: "Player Name",
        dimension: "2D" | "3D" | "4D",
        timestamp: 1234567890
    },
    
    playerLeave: {
        playerId: "P1",
        timestamp: 1234567890
    },
    
    // Game control
    startGame: {
        settings: GameState.settings,
        timestamp: 1234567890
    },
    
    pauseGame: {
        playerId: "P1",
        timestamp: 1234567890
    },
    
    resumeGame: {
        playerId: "P1",
        timestamp: 1234567890
    },
    
    // Player input
    playerMove: {
        playerId: "P1",
        position: VectorND,
        velocity: VectorND,
        inputSource: "keyboard" | "mouse" | "phone",
        timestamp: 1234567890,
        sequenceNumber: 123
    },
    
    // Phone input
    phoneConnect: {
        qrToken: "uuid-string",
        deviceId: "phone-uuid",
        capabilities: ["accelerometer", "gyroscope"],
        timestamp: 1234567890
    },
    
    phonePosition: {
        deviceId: "phone-uuid",
        position: VectorND,
        orientation: Quaternion4D,
        timestamp: 1234567890
    },
    
    phoneCalibrate: {
        deviceId: "phone-uuid",
        referencePosition: VectorND,
        timestamp: 1234567890
    }
};
```

### Server-to-Client Messages
```javascript
const ServerMessages = {
    // Connection status
    connected: {
        clientId: "client-id",
        gameId: "game-id",
        timestamp: 1234567890
    },
    
    disconnected: {
        reason: "timeout" | "kicked" | "server_shutdown",
        timestamp: 1234567890
    },
    
    // Game state updates
    gameState: {
        type: "full" | "delta",
        state: GameState,
        timestamp: 1234567890,
        tickNumber: 12345
    },
    
    gameStateDelta: {
        changes: {
            ball: { position: VectorND, velocity: VectorND },
            players: { "P1": { position: VectorND } }
        },
        timestamp: 1234567890,
        tickNumber: 12345
    },
    
    // Player events
    playerJoined: {
        player: Player,
        timestamp: 1234567890
    },
    
    playerLeft: {
        playerId: "P1",
        reason: "disconnect" | "timeout" | "kicked",
        timestamp: 1234567890
    },
    
    // Game events
    gameStarted: {
        settings: GameState.settings,
        players: [Player],
        timestamp: 1234567890
    },
    
    gameEnded: {
        winner: "P1",
        finalScores: GameState.scores,
        duration: 300, // seconds
        timestamp: 1234567890
    },
    
    goal: {
        playerId: "P1", // Player who scored
        scorer: "P2", // Player who was scored against
        ballPosition: VectorND,
        timestamp: 1234567890
    },
    
    // Phone events
    phoneConnected: {
        deviceId: "phone-uuid",
        playerId: "P1",
        qrCode: "base64-image-data",
        timestamp: 1234567890
    },
    
    phoneDisconnected: {
        deviceId: "phone-uuid",
        reason: "timeout" | "disconnect",
        timestamp: 1234567890
    },
    
    // System messages
    error: {
        code: "INVALID_MOVE" | "GAME_FULL" | "INVALID_DIMENSION",
        message: "Human-readable error message",
        timestamp: 1234567890
    },
    
    ping: {
        timestamp: 1234567890
    },
    
    pong: {
        originalTimestamp: 1234567890,
        serverTimestamp: 1234567891
    }
};
```

## Phone Input Data Structures

### PhoneState - Phone Controller State
```javascript
const PhoneState = {
    // Device information
    deviceId: "phone-uuid",
    model: "iPhone 13",
    os: "iOS 15.0",
    
    // Connection state
    connected: true,
    lastPing: 50, // ms
    batteryLevel: 0.85,
    
    // Sensor data
    sensors: {
        accelerometer: {
            x: 0.1,
            y: -0.2,
            z: 9.8,
            timestamp: 1234567890
        },
        gyroscope: {
            x: 0.01,
            y: -0.02,
            z: 0.005,
            timestamp: 1234567890
        },
        magnetometer: {
            x: 0.3,
            y: -0.1,
            z: 0.5,
            timestamp: 1234567890
        }
    },
    
    // Calibration data
    calibration: {
        accelerometerOffset: VectorND,
        gyroscopeOffset: VectorND,
        orientationMatrix: Matrix4x4,
        lastCalibrated: 1234567890
    },
    
    // Computed position
    position: {
        raw: VectorND,
        filtered: VectorND,
        smoothed: VectorND,
        confidence: 0.95
    },
    
    // UI state
    ui: {
        buttonPressed: false,
        calibrationMode: false,
        lastInteraction: 1234567890
    }
};
```

## AI Data Structures

### AIState - AI Opponent State
```javascript
const AIState = {
    // AI configuration
    config: {
        difficulty: "medium",
        reactionTime: 0.15,
        predictionDepth: 10, // frames ahead
        errorRate: 0.1,
        maxSpeed: 8.0
    },
    
    // Prediction state
    prediction: {
        ballTrajectory: [VectorND],
        interceptPoint: VectorND,
        interceptTime: 1.5, // seconds
        confidence: 0.85
    },
    
    // Decision making
    decision: {
        targetPosition: VectorND,
        strategy: "defensive" | "offensive" | "neutral",
        urgency: 0.7,
        lastUpdate: 1234567890
    },
    
    // Performance tracking
    performance: {
        hits: 15,
        misses: 3,
        averageReactionTime: 0.12,
        accuracy: 0.83
    }
};
```

## Data Validation Schemas

### GameState Validation
```javascript
const GameStateSchema = {
    required: ["gameId", "dimension", "status", "ball", "players"],
    properties: {
        dimension: { enum: ["2D", "3D", "4D"] },
        status: { enum: ["waiting", "playing", "paused", "ended"] },
        ball: { $ref: "#/definitions/Ball" },
        players: { type: "object", patternProperties: { "P[1-8]": { $ref: "#/definitions/Player" } } }
    }
};
```

This comprehensive data structure design provides the foundation for implementing the multi-dimensional Pong game with proper separation of concerns, type safety, and extensibility for future enhancements.