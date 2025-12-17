# Data Flow Diagrams and System Interactions

## System Architecture Overview

```mermaid
graph TB
    subgraph "Client Layer"
        WC[Web Client]
        PC[Phone Client]
        CO[Computer Opponent]
    end
    
    subgraph "Network Layer"
        WS[WebSocket Server<br/>Socket.IO]
    end
    
    subgraph "Server Layer"
        GE[Game Engine]
        SM[Session Manager]
        CM[Configuration Manager]
        IM[Input Manager]
        PS[Physics System]
        CD[Collision Detector]
    end
    
    subgraph "Data Layer"
        GS[Game State]
        CF[Configuration Files]
    end
    
    WC -->|WebSocket| WS
    PC -->|WebSocket| WS
    CO -->|Internal| GE
    
    WS -->|Route Messages| IM
    WS -->|Manage Sessions| SM
    
    IM -->|Process Input| GE
    SM -->|Session Data| GE
    CM -->|Game Settings| GE
    
    GE -->|Update| PS
    GE -->|Check Collisions| CD
    PS -->|Physics Data| GS
    CD -->|Collision Data| GS
    
    GS -->|Current State| GE
    GE -->|Broadcast State| WS
    WS -->|Game State| WC
    WS -->|Game State| PC
```

## Detailed Data Flows

### 1. Initial Connection Flow

```mermaid
sequenceDiagram
    participant Client as Web Client
    participant Server as Game Server
    participant SM as Session Manager
    participant CM as Config Manager
    participant GE as Game Engine
    
    Client->>Server: HTTP GET / (request game page)
    Server-->>Client: HTML + CSS + JavaScript
    
    Client->>Server: socket.emit('join_game')
    Server->>SM: createSession()
    SM-->>Server: sessionId, isFirstClient
    
    alt First Client (Admin)
        Server->>Client: emit('admin_assigned')
        Client->>Server: socket.emit('update_config', newConfig)
        Server->>CM: updateConfiguration(newConfig)
        CM-->>Server: configUpdated
    end
    
    Server->>GE: initializeGame(dimension, config)
    GE-->>Server: initialGameState
    
    Server->>Client: emit('game_initialized', state)
    Client->>Server: socket.emit('player_ready')
    Server->>SM: markPlayerReady(playerId)
    
    alt All Players Ready
        SM-->>Server: allReady = true
        Server->>Client: emit('game_start')
        GE->>GE: startGameLoop()
    end
```

### 2. Game Loop Data Flow

```mermaid
sequenceDiagram
    participant Client as Game Client
    participant Server as Game Server
    participant IM as Input Manager
    participant GE as Game Engine
    participant PS as Physics System
    participant CD as Collision Detector
    participant GS as Game State
    
    loop Every 16ms (60 FPS)
        GE->>GE: frameStart = now()
        
        par Input Processing
            Client->>Server: socket.emit('input', inputData)
            Server->>IM: processInput(inputData)
            IM->>IM: validateInput()
            IM->>GE: queueInput(validatedInput)
        end
        
        par Physics Update
            GE->>PS: updateBall(ball, deltaTime)
            PS->>PS: applyVelocity()
            PS->>PS: applyDamping()
            PS-->>GE: updatedBall
        end
        
        par Collision Detection
            GE->>CD: checkWallCollisions(ball, playArea)
            GE->>CD: checkPaddleCollisions(ball, paddles)
            CD-->>GE: collisionList
        end
        
        par State Update
            GE->>GE: resolveCollisions(collisionList)
            GE->>GS: updateBallState(updatedBall)
            GE->>GS: updatePaddleStates(paddles)
            GE->>GS: updateScores(scores)
        end
        
        par State Broadcast
            GS-->>GE: currentState
            GE->>Server: getStateForBroadcast()
            Server->>Client: socket.emit('game_state', state)
            Client->>Client: render(state)
        end
        
        GE->>GE: frameTime = now() - frameStart
        GE->>GE: sleep(16ms - frameTime) // Maintain 60 FPS
    end
```

### 3. Phone Input Data Flow

```mermaid
sequenceDiagram
    participant Phone as Phone Client
    participant Sensors as Device Sensors
    participant PIP as Phone Input Processor
    participant Socket as WebSocket
    participant Server as Game Server
    participant IM as Input Manager
    participant GE as Game Engine
    
    Phone->>Sensors: requestSensorPermission()
    Sensors-->>Phone: permission granted
    
    loop Sensor Polling (60 FPS)
        Sensors->>PIP: deviceorientation event
        Sensors->>PIP: devicemotion event
        
        PIP->>PIP: processOrientation(data)
        PIP->>PIP: processMotion(data)
        PIP->>PIP: applySmoothing()
        PIP->>PIP: calibratePosition()
        
        PIP->>Socket: emit('phone_input', positionData)
    end
    
    Socket->>Server: phone_input message
    Server->>IM: routeInput(playerId, inputData)
    IM->>IM: validatePhoneInput()
    IM->>IM: normalizeInput()
    IM->>GE: applyInput(playerId, normalizedInput)
    
    GE->>GE: updatePaddlePosition(playerId, input)
    GE->>GE: validatePaddlePosition()
    GE->>GE: broadcastPaddleUpdate()
```

### 4. Configuration Update Flow

```mermaid
sequenceDiagram
    participant Admin as Admin Client
    participant Server as Game Server
    participant CM as Config Manager
    participant GE as Game Engine
    participant Clients as Other Clients
    
    Admin->>Admin: User changes setting
    Admin->>Server: socket.emit('config_update', {setting, value})
    
    Server->>Server: validateAdmin(adminId)
    Server->>CM: updateSetting(setting, value)
    CM->>CM: validateSetting(value)
    CM->>CM: applySetting()
    CM-->>Server: settingApplied
    
    alt Setting Requires Game Restart
        Server->>GE: pauseGame()
        Server->>GE: applyNewConfig()
        Server->>GE: resetGame()
        Server->>GE: resumeGame()
    else Setting Can Be Applied Live
        Server->>GE: updateConfig(setting, value)
    end
    
    Server->>Clients: socket.emit('config_changed', {setting, value})
    Server->>Admin: socket.emit('config_update_success')
    
    Clients->>Clients: updateLocalConfig(setting, value)
    Clients->>Clients: adjustRendering()
```

### 5. Computer Opponent AI Flow

```mermaid
flowchart TD
    A[Game Loop Start] --> B{Is it AI turn?}
    B -->|No| Z[Skip AI processing]
    B -->|Yes| C[Get AI Paddle]
    C --> D[Predict Ball Position]
    D --> E[Calculate Target Position]
    E --> F[Add Position Error]
    F --> G[Calculate Movement Vector]
    G --> H[Apply Speed Limit]
    H --> I[Check Constraints]
    I --> J[Move Paddle]
    J --> K[Update Game State]
    K --> Z
    
    D --> L[Consider Ball Velocity]
    D --> M[Consider Wall Bounces]
    D --> N[Consider Multiple Dimensions]
    
    E --> O[Intercept Ball at Paddle Plane]
    F --> P[Add Random Error based on Difficulty]
    
    subgraph "Prediction System"
        L
        M
        N
    end
    
    subgraph "Movement System"
        G
        H
        I
    end
```

### 6. Collision Detection Flow

```mermaid
flowchart TD
    A[Ball Position Update] --> B[Check Wall Boundaries]
    B --> C{Ball Hit Wall?}
    C -->|Yes| D[Calculate Bounce Normal]
    C -->|No| G[Check Paddle Collisions]
    D --> E[Is Scoring Wall?]
    E -->|Yes| F[Update Score & Reset Ball]
    E -->|No| G
    F --> H[Broadcast Score Update]
    
    G --> I{Ball Hit Paddle?}
    I -->|Yes| J[Calculate Collision Point]
    I -->|No| K[End Collision Check]
    
    J --> L[Get Paddle Surface Normal]
    J --> M[Calculate Hit Offset from Center]
    L --> N[Reflect Ball Velocity]
    M --> O[Add Angle Variation]
    N --> P[Apply Speed Increase]
    O --> P
    P --> Q[Update Ball Velocity]
    Q --> R[Create Particle Effect]
    R --> K
    
    subgraph "Wall Collision"
        B
        C
        D
        E
        F
    end
    
    subgraph "Paddle Collision"
        G
        I
        J
        L
        M
        N
        O
        P
        Q
        R
    end
```

### 7. Rendering Data Flow

```mermaid
sequenceDiagram
    participant GS as Game State
    participant R as Renderer
    participant P as Projection System
    participant VS as Vertex Shader
    participant FS as Fragment Shader
    participant FB as Framebuffer
    
    loop Every Frame
        GS->>R: getCurrentState()
        R->>R: clearScreen()
        
        par Render Game Objects
            R->>R: renderBall(ball)
            R->>P: projectTo3D(ball.position)
            P-->>R: projectedPosition
            R->>VS: setPosition(projectedPosition)
            R->>FS: setColor(ball.color)
            R->>FB: draw()
            
            R->>R: renderPaddles(paddles)
            loop For each paddle
                R->>P: projectTo3D(paddle.position)
                P-->>R: projectedPosition
                R->>VS: setPosition(projectedPosition)
                R->>VS: setScale(paddle.size)
                R->>FB: draw()
            end
        end
        
        par Render UI
            R->>R: renderScores(scores)
            R->>R: renderDimensionIndicator()
            R->>R: renderFPSCounter()
        end
        
        par Post-Processing
            R->>R: applyGlowEffect()
            R->>R: applyMotionBlur()
            R->>FB: present()
        end
    end
```

### 8. Error Handling and Recovery Flow

```mermaid
flowchart TD
    A[Error Detected] --> B{Error Type}
    
    B -->|Network Error| C[Check Connection]
    B -->|Invalid Input| D[Reject Input & Log]
    B -->|Game State Error| E[Validate State]
    B -->|Client Desync| F[Request Full State]
    
    C --> G{Connection Lost?}
    G -->|Yes| H[Attempt Reconnect]
    G -->|No| I[Retry Operation]
    
    H --> J{Reconnect Success?}
    J -->|Yes| K[Resync Game State]
    J -->|No| L[Show Error to User]
    
    D --> M[Send Error to Client]
    E --> N[Fix State if Possible]
    F --> O[Server Sends Full State]
    
    K --> P[Resume Game]
    I --> P
    M --> P
    N --> P
    O --> P
    L --> Q[Enter Error State]
    
    subgraph "Network Recovery"
        C
        G
        H
        J
        K
    end
    
    subgraph "Input Validation"
        D
        M
    end
    
    subgraph "State Management"
        E
        N
        F
        O
    end
```

## Data Structures

### Game State Object
```javascript
{
    timestamp: 1234567890,
    dimension: 3,
    gamePhase: 'playing',
    ball: {
        position: [x, y, z, w],
        velocity: [vx, vy, vz, vw],
        radius: 0.1,
        trail: [[x1, y1, z1, w1], ...]
    },
    paddles: {
        '0': {
            position: [x, y, z, w],
            size: [sx, sy, sz, sw],
            side: 0,
            isComputerControlled: false
        },
        // ... more paddles
    },
    players: {
        'player1': {
            id: 'player1',
            side: 0,
            score: 5,
            isAdmin: true,
            inputSource: 'keyboard'
        },
        // ... more players
    },
    scores: {
        'player1': 5,
        'player2': 3
    },
    config: {
        ballSpeed: 5.0,
        paddleSpeed: 3.0,
        // ... other settings
    }
}
```

### Network Message Format
```javascript
// Client to Server
{
    type: 'input_update',
    playerId: 'player123',
    data: {
        inputType: 'paddle_move',
        vector: [0.5, -0.3, 0, 0],
        timestamp: 1234567890
    }
}

// Server to Client
{
    type: 'game_state',
    timestamp: 1234567890,
    data: {
        // Full or delta game state
        ball: { /* ... */ },
        paddles: { /* ... */ },
        scores: { /* ... */ }
    }
}
```

## Performance Considerations

### Bandwidth Optimization
- **Delta compression**: Only send changed values
- **Quantization**: Reduce precision for non-critical data
- **Update rate**: Adaptive based on connection quality
- **Interpolation**: Client-side prediction to reduce server updates

### Server Load Distribution
- **Room-based architecture**: Isolate game sessions
- **Process isolation**: Separate game loops per session
- **Load balancing**: Distribute sessions across servers
- **Caching**: Cache static configuration and assets

### Client-Side Optimization
- **RequestAnimationFrame**: Synchronize with display refresh
- **Object pooling**: Reuse geometry and materials
- **Frustum culling**: Don't render off-screen objects
- **Level of detail**: Simplify distant objects

This comprehensive data flow architecture ensures efficient, real-time communication between all system components while maintaining game state consistency and providing smooth gameplay experience across all supported dimensions.