# Game Engine Design - N-Dimensional Pong

## Overview

This document describes the core game logic including physics simulation, collision detection, and AI opponent behavior. The engine is designed to be dimension-agnostic, operating on N-dimensional vectors.

## N-Dimensional Vector Math

### Vector Structure
All positions, velocities, and sizes use a unified N-dimensional vector:

```
Vector {
  components: number[]  // [x] for 1D, [x,y] for 2D, [x,y,z] for 3D, [x,y,z,w] for 4D
}
```

### Core Operations
- `add(v1, v2)` - Component-wise addition
- `subtract(v1, v2)` - Component-wise subtraction
- `scale(v, scalar)` - Multiply all components by scalar
- `dot(v1, v2)` - Dot product
- `magnitude(v)` - Euclidean length
- `normalize(v)` - Unit vector in same direction
- `reflect(v, normal)` - Reflect velocity off a surface normal
- `clamp(v, min, max)` - Clamp each component to range

## Physics System

### Game Space Definition

| Dimension | Play Area | Ball | Paddle Surface | Paddle Movement |
|-----------|-----------|------|----------------|-----------------|
| 2D | Square | Point | Line segment | 1D line |
| 3D | Cube | Point | Rectangle | 2D plane |
| 4D | Hypercube | Point | Cube | 3D volume |

### Coordinate System

The play area is always normalized to `[-1, 1]` on each axis:
- Center: origin `[0, 0, ...]`
- Boundaries at ±1 on each axis
- Paddles positioned at boundaries (e.g., x = -1 or x = +1)

### Ball Physics

#### State
```
Ball {
  position: Vector    // Current position in N-dimensional space
  velocity: Vector    // Direction and speed combined
}
```

#### Update Loop
```
function updateBall(ball, deltaTime):
    // Apply velocity
    ball.position = add(ball.position, scale(ball.velocity, deltaTime))
    
    // Check collisions with paddles and walls
    handleCollisions(ball)
```

#### Speed Management
- Initial speed set from game settings
- Speed preserved through bounces (constant energy)
- Optional: slight speed increase after each paddle hit for difficulty scaling

### Paddle Representation

#### Paddle Surfaces by Dimension

**2D Game (4 sides max):**
- Paddle on left wall (x = -1): line segment on Y axis
- Paddle on right wall (x = +1): line segment on Y axis
- Paddle on bottom wall (y = -1): line segment on X axis
- Paddle on top wall (y = +1): line segment on X axis

**3D Game (6 faces max):**
- Each face of the cube can have a paddle
- Paddle is a 2D rectangle on the face plane
- Paddle position: 2D coordinate within face

**4D Game (8 cells max):**
- Each 3D "face" of the hypercube can have a paddle
- Paddle is a 3D cube within the 3D boundary
- Paddle position: 3D coordinate within the cell boundary

#### Paddle State
```
Paddle {
  faceIndex: number        // Which boundary face: 0-3 for 2D, 0-5 for 3D, 0-7 for 4D
  position: Vector         // Position on paddle movement plane, dimension - 1
  size: Vector             // Paddle dimensions, same dimensions as position
  owner: PlayerType        // HUMAN, AI, or WALL
}
```

### Face Indexing Convention

```
2D (4 faces):
  0: x = -1  left
  1: x = +1  right
  2: y = -1  bottom
  3: y = +1  top

3D (6 faces):
  0: x = -1  left
  1: x = +1  right
  2: y = -1  bottom
  3: y = +1  top
  4: z = -1  near
  5: z = +1  far

4D (8 faces):
  0: x = -1, 1: x = +1
  2: y = -1, 3: y = +1
  4: z = -1, 5: z = +1
  6: w = -1, 7: w = +1
```

## Collision Detection

### Approach: Boundary-First Detection

For each physics tick:
1. Move ball according to velocity
2. Check if ball crossed any boundary (position component > 1 or < -1)
3. If crossed, determine exact collision point
4. Check if paddle exists at that face
5. If paddle hit: update velocity with bounce physics
6. If wall: reflect simply or score point

### Paddle Collision Algorithm

```
function checkPaddleCollision(ball, paddle, faceAxis, faceSign):
    // Get ball position on the paddle plane, excluding face axis
    ballOnPlane = removeComponent(ball.position, faceAxis)
    
    // Get paddle bounds
    paddleMin = subtract(paddle.position, scale(paddle.size, 0.5))
    paddleMax = add(paddle.position, scale(paddle.size, 0.5))
    
    // Check if ball is within paddle bounds
    return isInBounds(ballOnPlane, paddleMin, paddleMax)
```

### Bounce Physics

#### Simple Reflection
For walls without paddles or maximum angle exceeded:
```
function reflect(velocity, faceAxis):
    velocity.components[faceAxis] *= -1
    return velocity
```

#### Paddle Bounce with Angle Modification
When ball hits paddle, offset from paddle center affects bounce angle:

```
function paddleBounce(ball, paddle, faceAxis, maxAngle):
    // Get offset from paddle center, normalized to [-1, 1]
    ballOnPlane = removeComponent(ball.position, faceAxis)
    offset = subtract(ballOnPlane, paddle.position)
    normalizedOffset = divideComponents(offset, scale(paddle.size, 0.5))
    
    // Calculate new velocity direction
    speed = magnitude(ball.velocity)
    newDirection = createBounceDirection(faceAxis, normalizedOffset, maxAngle)
    
    ball.velocity = scale(normalize(newDirection), speed)
```

#### Max Angle Parameter
- Controls how much paddle position affects ball direction
- Higher values = more control, steeper angles
- Lower values = more predictable bounces
- Clamped to prevent impossible angles (ball going backward)

### Edge Cases

1. **Corner Hits**: Ball simultaneously crosses two boundaries
   - Process in order of which boundary was crossed first
   - Use time-of-impact calculation
   
2. **Ball Stuck in Wall**: Numerical precision issues
   - Push ball slightly inward after bounce
   - Minimum distance enforcement

3. **Very High Speed**: Ball skips past paddle
   - Use swept collision detection for fast balls
   - Or reduce timestep when ball is near boundary

## Game State Structure

```
GameState {
  dimension: 2 | 3 | 4
  settings: GameSettings
  ball: Ball
  paddles: Paddle[]           // Indexed by face
  scores: number[]            // Indexed by face, or by opposed pairs
  phase: LOBBY | PLAYING | PAUSED | ENDED
  tick: number                // Server tick counter
}

GameSettings {
  pointSpeed: number          // Initial ball speed
  paddleSpeed: number         // Keyboard paddle movement per second
  playAreaSize: number        // Multiplier on base size, affects visuals
  paddleSize: number[]        // Size per dimension, e.g., [0.3] for 2D
  maxBounceAngle: number      // Radians, max deviation from perpendicular
  aiConfig: AIConfig
}

AIConfig {
  positionError: number       // Random offset added to target position
  maxSpeed: number            // Cap on AI paddle movement speed
  reactionDelay: number       // Ticks before AI starts moving to new target
}
```

## AI Opponent Logic

### Basic Strategy
AI opponents predict where the ball will be and move toward that position.

### Prediction Algorithm
```
function predictBallPosition(ball, paddleFaceAxis, paddleFaceSign):
    // Clone ball state
    simBall = clone(ball)
    
    // Simulate ball movement until it reaches paddle face
    while not reachedFace(simBall, paddleFaceAxis, paddleFaceSign):
        // Simple forward simulation, bouncing off walls
        simBall = stepPhysics(simBall)
        
    return removeComponent(simBall.position, paddleFaceAxis)
```

### AI Movement Update
```
function updateAI(paddle, ball, settings, deltaTime):
    // Predict target position
    target = predictBallPosition(ball, paddle.faceAxis, paddle.faceSign)
    
    // Add configured error
    target = addRandomOffset(target, settings.aiConfig.positionError)
    
    // Move toward target with speed limit
    direction = subtract(target, paddle.position)
    maxMove = settings.aiConfig.maxSpeed * deltaTime
    
    if magnitude(direction) > maxMove:
        direction = scale(normalize(direction), maxMove)
    
    paddle.position = add(paddle.position, direction)
    paddle.position = clampToBounds(paddle.position)
```

### AI Difficulty Tuning

| Difficulty | Position Error | Max Speed | Reaction Delay |
|------------|----------------|-----------|----------------|
| Easy | 0.3 | 0.5 | 10 ticks |
| Medium | 0.15 | 0.8 | 5 ticks |
| Hard | 0.05 | 1.2 | 2 ticks |
| Impossible | 0 | Infinite | 0 ticks |

## Scoring System

### Score Conditions
- Ball exits through a face with a paddle: defending player loses point
- Ball exits through a wall: no score, ball resets

### Score Assignment Options

**Option A: Individual Scores (Default)**
- Each player has their own score (points defended)
- Game ends when any player reaches score limit

**Option B: Team Pairs**
- Opposite faces are paired as a team in 2D
- More complex team arrangements in 3D/4D

### Ball Reset After Score
1. Ball placed at center
2. Random direction away from scoring face
3. Brief pause before ball starts moving
4. Optional countdown display

## Server Tick Rate

### Recommended: 60 ticks per second
- Matches common display refresh rate
- Provides smooth physics simulation
- Balances responsiveness and server load

### Tick Process
```
function serverTick():
    currentTime = now()
    deltaTime = currentTime - lastTickTime
    
    for each game in activeGames:
        // Update AI paddles
        for each aiPaddle in game.paddles:
            updateAI(aiPaddle, game.ball, game.settings, deltaTime)
        
        // Update ball physics
        updateBall(game.ball, deltaTime)
        
        // Check scoring
        checkScoring(game)
        
        // Broadcast state to clients
        broadcastGameState(game)
    
    lastTickTime = currentTime
```

## Client-Side Prediction

### Why Prediction?
Network latency causes delay between input and visual feedback. Client predicts paddle movement locally for responsive feel.

### Implementation
1. Client applies inputs immediately to local paddle position
2. Client receives authoritative state from server
3. Client smoothly corrects any prediction errors
4. Ball position is interpolated based on server state (no client prediction for ball)

### Interpolation
```
function interpolatePosition(previous, current, serverTime, renderTime):
    t = (renderTime - previousTime) / (currentTime - previousTime)
    return lerp(previous, current, t)
```
