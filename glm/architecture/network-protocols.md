# Multi-Dimensional Pong - Network Communication Protocols

## Overview

This document defines the complete network communication protocols for real-time multiplayer gameplay, including message types, data serialization, connection management, and optimization strategies.

## Connection Architecture

### Connection Flow
```mermaid
sequenceDiagram
    participant C as Game Client
    participant S as Server
    participant P as Phone Controller
    
    Note over C,S: Initial Connection
    C->>S: HTTP Request + Socket.io handshake
    S->>C: Connection established + client ID
    
    Note over C,S: Game Join
    C->>S: playerJoin (playerId, dimension)
    S->>C: playerJoined (player info)
    S->>C: gameState (initial state)
    
    Note over C,P: Phone Connection
    C->>S: requestQRCode (playerId)
    S->>C: qrCodeGenerated (token, image)
    P->>S: phoneConnect (token, deviceId)
    S->>C: phoneConnected (deviceId)
    
    Note over C,S,P: Gameplay Loop
    loop Real-time Updates
        C->>S: playerMove (position, timestamp)
        P->>S: phonePosition (position, timestamp)
        S->>C: gameStateDelta (changes)
        S->>C: gameState (full sync every N ticks)
    end
```

## WebSocket Events

### Connection Management Events

#### Client-to-Server Connection Events
```javascript
// Connection establishment
socket.on('connect', () => {
    // Automatic - client receives socket.id
});

// Disconnection handling
socket.on('disconnect', (reason) => {
    // reason: 'io server disconnect' | 'ping timeout' | 'transport close'
});

// Connection error handling
socket.on('connect_error', (error) => {
    // Handle connection failures
});
```

#### Server-to-Server Connection Events
```javascript
// Client connected
io.on('connection', (socket) => {
    // Initialize client session
    const clientId = socket.id;
    const session = createClientSession(clientId);
    
    // Set up client-specific event handlers
    setupClientEventHandlers(socket, session);
});

// Client disconnected
socket.on('disconnect', (reason) => {
    // Clean up client session
    cleanupClientSession(clientId);
    // Notify other players
    broadcastPlayerLeft(clientId);
});
```

## Message Protocol Specification

### Message Format Standard
```javascript
const MessageFormat = {
    // Base message structure
    base: {
        id: "uuid-v4",           // Unique message identifier
        type: "message-type",     // Message type identifier
        timestamp: 1234567890,   // Unix timestamp (ms)
        sequence: 123,           // Sequence number for ordering
        gameId: "game-uuid",     // Game identifier
        playerId: "P1",          // Player identifier
        data: {}                 // Message-specific data
    },
    
    // Acknowledgment message
    ack: {
        messageId: "uuid-v4",    // Original message ID being acknowledged
        received: 1234567890,    // Receipt timestamp
        processed: 1234567891,   // Processing timestamp
        status: "ok" | "error",  // Processing status
        error: null              // Error details if status is "error"
    }
};
```

### Game Control Messages

#### Player Management
```javascript
// Client joins game
socket.emit('playerJoin', {
    playerId: "P1",
    playerName: "Player Name",
    dimension: "3D",
    preferredSide: "left", // Optional preference
    timestamp: Date.now()
});

// Server confirms player join
socket.emit('playerJoined', {
    player: {
        id: "P1",
        name: "Player Name",
        type: "human",
        side: "left",
        color: "#00ff00"
    },
    gameInfo: {
        gameId: "game-uuid",
        currentPlayers: ["P1", "P2"],
        maxPlayers: 6,
        status: "waiting"
    },
    timestamp: Date.now()
});

// Player leaves game
socket.emit('playerLeave', {
    playerId: "P1",
    reason: "voluntary", // "voluntary" | "timeout" | "kicked"
    timestamp: Date.now()
});

// Server notifies player left
socket.broadcast.emit('playerLeft', {
    playerId: "P1",
    reason: "disconnect",
    remainingPlayers: ["P2", "P3"],
    timestamp: Date.now()
});
```

#### Game State Control
```javascript
// Start game request (first client only)
socket.emit('startGame', {
    settings: {
        pointSpeed: 5.0,
        paddleSpeed: 8.0,
        aiDifficulty: "medium",
        maxScore: 10
    },
    timestamp: Date.now()
});

// Game started notification
io.emit('gameStarted', {
    gameId: "game-uuid",
    settings: { /* full settings */ },
    players: [ /* all players */ ],
    duration: 300, // estimated duration in seconds
    timestamp: Date.now()
});

// Pause game request
socket.emit('pauseGame', {
    playerId: "P1",
    reason: "user_request", // "user_request" | "timeout" | "error"
    timestamp: Date.now()
});

// Game paused notification
io.emit('gamePaused', {
    pausedBy: "P1",
    reason: "user_request",
    pauseDuration: 30, // seconds
    timestamp: Date.now()
});

// Resume game request
socket.emit('resumeGame', {
    playerId: "P1",
    timestamp: Date.now()
});

// Game resumed notification
io.emit('gameResumed', {
    resumedBy: "P1",
    timestamp: Date.now()
});

// Game ended notification
io.emit('gameEnded', {
    winner: "P1",
    finalScores: {
        "P1": 10,
        "P2": 7,
        "P3": 5
    },
    duration: 245, // actual duration in seconds
    reason: "score_limit", // "score_limit" | "time_limit" | "abandoned"
    timestamp: Date.now()
});
```

### Real-time Gameplay Messages

#### Player Input Messages
```javascript
// Player movement (high frequency)
socket.emit('playerMove', {
    playerId: "P1",
    position: { x: -2.5, y: 0.0, z: 0.0, w: 0.0 },
    velocity: { x: -5.0, y: 0.0, z: 0.0, w: 0.0 },
    inputSource: "keyboard", // "keyboard" | "mouse" | "phone"
    sequence: 12345, // Input sequence number
    timestamp: Date.now()
});

// Batch player moves (for optimization)
socket.emit('playerMoveBatch', {
    playerId: "P1",
    moves: [
        { position: {...}, velocity: {...}, timestamp: 1234567890 },
        { position: {...}, velocity: {...}, timestamp: 1234567891 },
        { position: {...}, velocity: {...}, timestamp: 1234567892 }
    ],
    sequence: 12345,
    timestamp: Date.now()
});
```

#### Game State Updates
```javascript
// Full game state (low frequency, for sync)
socket.emit('gameState', {
    type: "full",
    state: {
        /* Complete GameState object */
    },
    tickNumber: 12345,
    timestamp: Date.now()
});

// Delta game state (high frequency)
socket.emit('gameStateDelta', {
    type: "delta",
    tickNumber: 12345,
    previousTick: 12344,
    changes: {
        ball: {
            position: { x: 1.2, y: 0.8, z: 0.0, w: 0.0 },
            velocity: { x: -3.5, y: 2.1, z: 0.0, w: 0.0 }
        },
        players: {
            "P1": { position: { x: -2.5, y: 0.0, z: 0.0, w: 0.0 } },
            "P2": { position: { x: 3.1, y: 0.5, z: 0.0, w: 0.0 } }
        },
        events: [
            { type: "collision", data: { object: "ball", surface: "paddle", playerId: "P1" } }
        ]
    },
    timestamp: Date.now()
});

// Critical game events
socket.emit('gameEvent', {
    type: "goal", // "goal" | "collision" | "score" | "warning"
    data: {
        scorer: "P1",
        scoredAgainst: "P2",
        ballPosition: { x: 5.0, y: 0.0, z: 0.0, w: 0.0 },
        newScores: { "P1": 1, "P2": 0 }
    },
    timestamp: Date.now()
});
```

### Phone Input System Messages

#### QR Code Generation and Connection
```javascript
// Request QR code for phone connection
socket.emit('requestQRCode', {
    playerId: "P1",
    phoneType: "controller", // "controller" | "viewer"
    timestamp: Date.now()
});

// QR code generated response
socket.emit('qrCodeGenerated', {
    playerId: "P1",
    qrToken: "uuid-v4",
    qrCode: "base64-image-data",
    expiresAt: 1234567890, // Expiration timestamp
    connectionUrl: "https://game.example.com/phone/uuid-v4",
    timestamp: Date.now()
});

// Phone connects to game
socket.emit('phoneConnect', {
    qrToken: "uuid-v4",
    deviceId: "phone-uuid",
    deviceInfo: {
        model: "iPhone 13",
        os: "iOS 15.0",
        capabilities: ["accelerometer", "gyroscope", "magnetometer"]
    },
    timestamp: Date.now()
});

// Phone connection confirmed
socket.emit('phoneConnected', {
    playerId: "P1",
    deviceId: "phone-uuid",
    connectionStatus: "connected", // "connected" | "failed" | "expired"
    timestamp: Date.now()
});
```

#### Phone Motion Data
```javascript
// Phone position/orientation data (high frequency)
socket.emit('phonePosition', {
    deviceId: "phone-uuid",
    playerId: "P1",
    position: {
        raw: { x: 0.1, y: -0.2, z: 9.8 },
        calibrated: { x: 0.05, y: -0.15, z: 0.0 },
        filtered: { x: 0.04, y: -0.14, z: 0.0 }
    },
    orientation: {
        quaternion: { x: 0.1, y: 0.2, z: 0.3, w: 0.9 },
        euler: { x: 15, y: -30, z: 45 },
        matrix: [ /* 4x4 rotation matrix */ ]
    },
    sensors: {
        accelerometer: { x: 0.1, y: -0.2, z: 9.8 },
        gyroscope: { x: 0.01, y: -0.02, z: 0.005 },
        magnetometer: { x: 0.3, y: -0.1, z: 0.5 }
    },
    confidence: 0.95,
    sequence: 12345,
    timestamp: Date.now()
});

// Phone calibration request
socket.emit('phoneCalibrate', {
    deviceId: "phone-uuid",
    playerId: "P1",
    calibrationType: "position", // "position" | "orientation" | "full"
    referencePosition: { x: 0, y: 0, z: 0 },
    timestamp: Date.now()
});

// Phone calibration complete
socket.emit('phoneCalibrated', {
    deviceId: "phone-uuid",
    playerId: "P1",
    calibrationData: {
        accelerometerOffset: { x: 0.01, y: -0.02, z: 0.05 },
        gyroscopeOffset: { x: 0.001, y: -0.002, z: 0.0005 },
        orientationMatrix: [ /* 4x4 matrix */ ],
        accuracy: 0.98
    },
    timestamp: Date.now()
});

// Phone button interaction
socket.emit('phoneButton', {
    deviceId: "phone-uuid",
    playerId: "P1",
    action: "press" | "release" | "hold",
    button: "calibrate", // "calibrate" | "pause" | "menu"
    duration: 1500, // ms for hold events
    timestamp: Date.now()
});
```

### System and Maintenance Messages

#### Health and Diagnostics
```javascript
// Ping request
socket.emit('ping', {
    timestamp: Date.now()
});

// Pong response
socket.emit('pong', {
    originalTimestamp: 1234567890,
    serverTimestamp: Date.now(),
    processingTime: 5 // ms
});

// Connection quality report
socket.emit('connectionQuality', {
    latency: 45, // ms
    packetLoss: 0.001, // 0.1%
    bandwidth: 1000, // kbps
    jitter: 5, // ms
    timestamp: Date.now()
});

// Server status
socket.emit('serverStatus', {
    uptime: 86400, // seconds
    activeGames: 5,
    totalPlayers: 23,
    cpuUsage: 0.45, // 45%
    memoryUsage: 0.67, // 67%
    timestamp: Date.now()
});
```

#### Error Handling
```javascript
// Client error
socket.emit('clientError', {
    error: {
        code: "INVALID_MOVE",
        message: "Move position out of bounds",
        details: {
            position: { x: 10.5, y: 0, z: 0, w: 0 },
            bounds: { x: 5, y: 5, z: 5, w: 5 }
        }
    },
    timestamp: Date.now()
});

// Server error
socket.emit('serverError', {
    error: {
        code: "GAME_FULL",
        message: "Cannot join game - maximum players reached",
        severity: "warning" | "error" | "critical",
        recoverable: true
    },
    timestamp: Date.now()
});

// Validation error
socket.emit('validationError', {
    field: "playerMove.position",
    value: { x: "invalid", y: 0, z: 0, w: 0 },
    expected: "number",
    message: "Position components must be numbers",
    timestamp: Date.now()
});
```

## Message Optimization Strategies

### Delta Compression
```javascript
// Delta compression for game state
const compressGameStateDelta = (previousState, currentState) => {
    const delta = {};
    
    // Only include changed properties
    if (!vectorsEqual(previousState.ball.position, currentState.ball.position)) {
        delta.ball = { position: currentState.ball.position };
    }
    
    if (!vectorsEqual(previousState.ball.velocity, currentState.ball.velocity)) {
        delta.ball = { ...delta.ball, velocity: currentState.ball.velocity };
    }
    
    // Check player positions
    Object.keys(currentState.players).forEach(playerId => {
        const prevPlayer = previousState.players[playerId];
        const currPlayer = currentState.players[playerId];
        
        if (!vectorsEqual(prevPlayer.position, currPlayer.position)) {
            delta.players = delta.players || {};
            delta.players[playerId] = { position: currPlayer.position };
        }
    });
    
    return delta;
};
```

### Message Batching
```javascript
// Batch multiple small messages
const batchMessages = (messages, maxBatchSize = 10, maxWaitTime = 16) => {
    let batch = [];
    let lastFlush = Date.now();
    
    return {
        add: (message) => {
            batch.push(message);
            
            if (batch.length >= maxBatchSize || 
                Date.now() - lastFlush >= maxWaitTime) {
                flush();
            }
        },
        
        flush: () => {
            if (batch.length > 0) {
                socket.emit('messageBatch', {
                    messages: batch,
                    timestamp: Date.now()
                });
                batch = [];
                lastFlush = Date.now();
            }
        }
    };
};
```

### Priority Queue System
```javascript
// Message priority levels
const MessagePriority = {
    CRITICAL: 1,    // Game events, disconnections
    HIGH: 2,        // Player moves, collisions
    NORMAL: 3,      // Game state updates
    LOW: 4,         // Diagnostics, stats
    BACKGROUND: 5   // Analytics, logging
};

// Priority-based message sending
const priorityQueue = new PriorityQueue();
setInterval(() => {
    // Send high priority messages first
    while (!priorityQueue.isEmpty() && 
           priorityQueue.peek().priority <= MessagePriority.HIGH) {
        const message = priorityQueue.dequeue();
        socket.emit(message.type, message.data);
    }
    
    // Send normal priority messages if bandwidth available
    if (getAvailableBandwidth() > THRESHOLD) {
        while (!priorityQueue.isEmpty() && 
               priorityQueue.peek().priority <= MessagePriority.NORMAL) {
            const message = priorityQueue.dequeue();
            socket.emit(message.type, message.data);
        }
    }
}, 1); // Check every millisecond
```

## Connection Management

### Reconnection Strategy
```javascript
// Client-side reconnection logic
class ReconnectionManager {
    constructor(socket) {
        this.socket = socket;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 10;
        this.reconnectDelay = 1000; // Start with 1 second
        this.maxReconnectDelay = 30000; // Max 30 seconds
    }
    
    handleDisconnect(reason) {
        if (reason === 'io server disconnect') {
            // Server initiated disconnect - don't reconnect
            return;
        }
        
        this.scheduleReconnect();
    }
    
    scheduleReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            this.onReconnectFailed();
            return;
        }
        
        setTimeout(() => {
            this.reconnectAttempts++;
            this.socket.connect();
            
            // Exponential backoff
            this.reconnectDelay = Math.min(
                this.reconnectDelay * 2,
                this.maxReconnectDelay
            );
        }, this.reconnectDelay);
    }
    
    onReconnectSuccess() {
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;
        // Request game state resync
        this.socket.emit('requestStateSync');
    }
}
```

### Latency Compensation
```javascript
// Client-side prediction and server reconciliation
class ClientPrediction {
    constructor() {
        this.pendingMoves = [];
        this.serverState = null;
        this.clientState = null;
    }
    
    sendMove(moveData) {
        // Store move for reconciliation
        const pendingMove = {
            ...moveData,
            sequence: this.getNextSequence(),
            timestamp: Date.now()
        };
        
        this.pendingMoves.push(pendingMove);
        
        // Apply prediction locally
        this.applyMoveLocally(pendingMove);
        
        // Send to server
        socket.emit('playerMove', pendingMove);
    }
    
    reconcileWithServer(serverState) {
        this.serverState = serverState;
        
        // Find first mismatched move
        let firstMismatch = null;
        for (let i = 0; i < this.pendingMoves.length; i++) {
            if (this.pendingMoves[i].sequence > serverState.lastProcessedSequence) {
                firstMismatch = i;
                break;
            }
        }
        
        if (firstMismatch !== null) {
            // Re-apply moves from first mismatch
            this.clientState = { ...serverState };
            for (let i = firstMismatch; i < this.pendingMoves.length; i++) {
                this.applyMoveLocally(this.pendingMoves[i]);
            }
        }
        
        // Remove processed moves
        this.pendingMoves = this.pendingMoves.filter(
            move => move.sequence > serverState.lastProcessedSequence
        );
    }
}
```

## Security Protocols

### Message Validation
```javascript
// Server-side message validation
const validateMessage = (message, schema) => {
    const errors = [];
    
    // Check required fields
    schema.required.forEach(field => {
        if (!(field in message)) {
            errors.push(`Missing required field: ${field}`);
        }
    });
    
    // Check field types and constraints
    Object.entries(schema.properties).forEach(([field, rules]) => {
        if (field in message) {
            const value = message[field];
            
            // Type checking
            if (rules.type && typeof value !== rules.type) {
                errors.push(`Invalid type for ${field}: expected ${rules.type}, got ${typeof value}`);
            }
            
            // Range checking
            if (rules.min !== undefined && value < rules.min) {
                errors.push(`${field} below minimum: ${value} < ${rules.min}`);
            }
            
            if (rules.max !== undefined && value > rules.max) {
                errors.push(`${field} above maximum: ${value} > ${rules.max}`);
            }
            
            // Enum checking
            if (rules.enum && !rules.enum.includes(value)) {
                errors.push(`Invalid value for ${field}: ${value} not in [${rules.enum.join(', ')}]`);
            }
        }
    });
    
    return {
        valid: errors.length === 0,
        errors
    };
};
```

### Rate Limiting
```javascript
// Per-client rate limiting
class RateLimiter {
    constructor(maxRequests, windowMs) {
        this.maxRequests = maxRequests;
        this.windowMs = windowMs;
        this.clients = new Map();
    }
    
    isAllowed(clientId) {
        const now = Date.now();
        const client = this.clients.get(clientId) || { requests: [], resetTime: now };
        
        // Remove old requests outside window
        client.requests = client.requests.filter(
            timestamp => now - timestamp < this.windowMs
        );
        
        // Check if under limit
        if (client.requests.length < this.maxRequests) {
            client.requests.push(now);
            this.clients.set(clientId, client);
            return true;
        }
        
        return false;
    }
    
    getRemainingRequests(clientId) {
        const client = this.clients.get(clientId);
        if (!client) return this.maxRequests;
        
        const now = Date.now();
        const recentRequests = client.requests.filter(
            timestamp => now - timestamp < this.windowMs
        );
        
        return Math.max(0, this.maxRequests - recentRequests.length);
    }
}
```

This comprehensive network protocol design ensures reliable, real-time multiplayer gameplay with proper message handling, optimization, and security measures.