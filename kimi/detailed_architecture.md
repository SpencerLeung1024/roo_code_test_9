# Detailed Architecture: Multi-Dimensional Game Engine

## Game Engine Core Design

### Dimension-Agnostic Vector System

The foundation of the multi-dimensional support is a flexible vector system that works seamlessly across 2D, 3D, and 4D spaces.

```javascript
// Core VectorN class for N-dimensional operations
class VectorN {
    constructor(dimensions, components = null) {
        this.dimensions = dimensions;
        this.components = components || new Array(dimensions).fill(0);
    }
    
    // Vector operations that work in any dimension
    add(other) {
        const result = new VectorN(this.dimensions);
        for (let i = 0; i < this.dimensions; i++) {
            result.components[i] = this.components[i] + other.components[i];
        }
        return result;
    }
    
    subtract(other) {
        const result = new VectorN(this.dimensions);
        for (let i = 0; i < this.dimensions; i++) {
            result.components[i] = this.components[i] - other.components[i];
        }
        return result;
    }
    
    multiply(scalar) {
        const result = new VectorN(this.dimensions);
        for (let i = 0; i < this.dimensions; i++) {
            result.components[i] = this.components[i] * scalar;
        }
        return result;
    }
    
    dotProduct(other) {
        let sum = 0;
        for (let i = 0; i < this.dimensions; i++) {
            sum += this.components[i] * other.components[i];
        }
        return sum;
    }
    
    magnitude() {
        return Math.sqrt(this.dotProduct(this));
    }
    
    normalize() {
        const mag = this.magnitude();
        if (mag === 0) return new VectorN(this.dimensions);
        return this.multiply(1 / mag);
    }
    
    // Get projection onto lower dimensions
    projectToDimensions(targetDims) {
        const result = new VectorN(targetDims);
        for (let i = 0; i < Math.min(this.dimensions, targetDims); i++) {
            result.components[i] = this.components[i];
        }
        return result;
    }
}

// N-dimensional bounding box for collision detection
class BoundingBoxN {
    constructor(min, max) {
        this.min = min; // VectorN
        this.max = max; // VectorN
        this.dimensions = min.dimensions;
    }
    
    contains(point) {
        for (let i = 0; i < this.dimensions; i++) {
            if (point.components[i] < this.min.components[i] || 
                point.components[i] > this.max.components[i]) {
                return false;
            }
        }
        return true;
    }
    
    intersects(other) {
        for (let i = 0; i < this.dimensions; i++) {
            if (this.max.components[i] < other.min.components[i] || 
                this.min.components[i] > other.max.components[i]) {
                return false;
            }
        }
        return true;
    }
    
    // Get surface normal at collision point
    getSurfaceNormal(collisionPoint, otherBox) {
        const normal = new VectorN(this.dimensions);
        const center = this.getCenter();
        const otherCenter = otherBox.getCenter();
        
        // Find which face the collision occurred on
        for (let i = 0; i < this.dimensions; i++) {
            const distToMin = Math.abs(collisionPoint.components[i] - this.min.components[i]);
            const distToMax = Math.abs(collisionPoint.components[i] - this.max.components[i]);
            
            if (distToMin < distToMax) {
                normal.components[i] = -1; // Hit min face
            } else {
                normal.components[i] = 1;  // Hit max face
            }
        }
        
        return normal.normalize();
    }
    
    getCenter() {
        const center = new VectorN(this.dimensions);
        for (let i = 0; i < this.dimensions; i++) {
            center.components[i] = (this.min.components[i] + this.max.components[i]) / 2;
        }
        return center;
    }
}
```

### Physics Engine

The physics engine handles ball movement, collision detection, and response in any dimension.

```javascript
class PhysicsEngine {
    constructor(dimension) {
        this.dimension = dimension;
        this.gravity = new VectorN(dimension); // Usually zero for Pong
        this.damping = 0.99; // Air resistance
    }
    
    // Update ball position based on velocity and time delta
    updateBall(ball, deltaTime) {
        // Apply velocity to position
        const displacement = ball.velocity.multiply(deltaTime);
        ball.position = ball.position.add(displacement);
        
        // Apply damping
        ball.velocity = ball.velocity.multiply(this.damping);
        
        // Apply gravity (if any)
        ball.velocity = ball.velocity.add(this.gravity.multiply(deltaTime));
    }
    
    // Check and handle wall collisions
    checkWallCollisions(ball, playArea) {
        const collisions = [];
        
        for (let i = 0; i < this.dimension; i++) {
            if (ball.position.components[i] - ball.radius <= playArea.min.components[i]) {
                collisions.push({
                    axis: i,
                    normal: new VectorN(this.dimension).setComponent(i, -1),
                    position: ball.position.clone()
                });
                ball.position.components[i] = playArea.min.components[i] + ball.radius;
            } else if (ball.position.components[i] + ball.radius >= playArea.max.components[i]) {
                collisions.push({
                    axis: i,
                    normal: new VectorN(this.dimension).setComponent(i, 1),
                    position: ball.position.clone()
                });
                ball.position.components[i] = playArea.max.components[i] - ball.radius;
            }
        }
        
        return collisions;
    }
    
    // Check and handle paddle collisions
    checkPaddleCollisions(ball, paddles) {
        const collisions = [];
        
        for (const paddle of paddles) {
            if (paddle.bounds.intersects(ball.getBoundingBox())) {
                const collisionPoint = this.findCollisionPoint(ball, paddle);
                const normal = paddle.bounds.getSurfaceNormal(collisionPoint, ball.getBoundingBox());
                
                collisions.push({
                    paddle: paddle,
                    normal: normal,
                    point: collisionPoint
                });
            }
        }
        
        return collisions;
    }
    
    // Calculate bounce response with angle variation
    calculateBounce(ball, collision) {
        // Reflect velocity based on surface normal
        const dotProduct = ball.velocity.dotProduct(collision.normal);
        const reflected = ball.velocity.subtract(
            collision.normal.multiply(2 * dotProduct)
        );
        
        // Add paddle influence for angled shots
        if (collision.paddle) {
            const paddleCenter = collision.paddle.bounds.getCenter();
            const hitOffset = collision.point.subtract(paddleCenter);
            
            // Normalize hit offset to get direction influence
            const influence = hitOffset.normalize().multiply(0.3); // 30% paddle influence
            reflected.components = reflected.components.map((val, i) => val + influence.components[i]);
        }
        
        // Apply speed increase for excitement
        return reflected.normalize().multiply(ball.speed * 1.05);
    }
    
    // Find exact collision point (simplified)
    findCollisionPoint(ball, paddle) {
        // For now, return ball center - in full implementation,
        // this would calculate the exact point of contact
        return ball.position;
    }
}
```

### Game Object System

```javascript
class Ball {
    constructor(dimension, position, velocity, radius = 0.1) {
        this.dimension = dimension;
        this.position = position; // VectorN
        this.velocity = velocity; // VectorN
        this.radius = radius;
        this.speed = velocity.magnitude();
        this.trail = []; // For visual effects
    }
    
    getBoundingBox() {
        const min = new VectorN(this.dimension);
        const max = new VectorN(this.dimension);
        
        for (let i = 0; i < this.dimension; i++) {
            min.components[i] = this.position.components[i] - this.radius;
            max.components[i] = this.position.components[i] + this.radius;
        }
        
        return new BoundingBoxN(min, max);
    }
    
    updateTrail() {
        this.trail.push(this.position.clone());
        if (this.trail.length > 20) {
            this.trail.shift();
        }
    }
}

class Paddle {
    constructor(dimension, side, position, size) {
        this.dimension = dimension;
        this.side = side; // Which wall/side this paddle guards
        this.position = position; // VectorN (some components may be fixed)
        this.size = size; // VectorN (paddle dimensions)
        this.velocity = new VectorN(dimension); // Current movement
        this.isComputerControlled = false;
        
        // Create bounding box based on position and size
        this.updateBounds();
    }
    
    updateBounds() {
        const halfSize = this.size.multiply(0.5);
        this.bounds = new BoundingBoxN(
            this.position.subtract(halfSize),
            this.position.add(halfSize)
        );
    }
    
    // Move paddle within allowed dimensional subspace
    move(inputVector, constraints) {
        // Some dimensions may be locked (e.g., paddle must stay on its wall)
        const newPosition = this.position.add(inputVector);
        
        // Apply constraints
        for (let i = 0; i < this.dimension; i++) {
            if (constraints.lockedDimensions.includes(i)) {
                newPosition.components[i] = this.position.components[i];
            }
            if (constraints.minBounds && newPosition.components[i] < constraints.minBounds.components[i]) {
                newPosition.components[i] = constraints.minBounds.components[i];
            }
            if (constraints.maxBounds && newPosition.components[i] > constraints.maxBounds.components[i]) {
                newPosition.components[i] = constraints.maxBounds.components[i];
            }
        }
        
        this.position = newPosition;
        this.updateBounds();
    }
}
```

## Game State Management

### Centralized State System

```javascript
class GameState {
    constructor(dimension, config) {
        this.dimension = dimension;
        this.config = config;
        this.players = new Map(); // playerId -> Player
        this.paddles = new Map(); // side -> Paddle
        this.ball = null;
        this.scores = new Map(); // playerId -> score
        this.gamePhase = 'waiting'; // waiting, playing, paused, finished
        this.winner = null;
        
        this.initializeGameSpace();
        this.createBall();
        this.createPaddles();
    }
    
    initializeGameSpace() {
        // Create play area based on dimension
        const size = this.config.playAreaSize;
        this.playArea = new BoundingBoxN(
            new VectorN(this.dimension, [-size/2, -size/2, -size/2, -size/2]),
            new VectorN(this.dimension, [size/2, size/2, size/2, size/2])
        );
    }
    
    createBall() {
        const startPos = new VectorN(this.dimension);
        const startVel = new VectorN(this.dimension);
        
        // Random initial velocity
        for (let i = 0; i < this.dimension; i++) {
            startVel.components[i] = (Math.random() - 0.5) * this.config.ballSpeed;
        }
        
        this.ball = new Ball(this.dimension, startPos, startVel);
    }
    
    createPaddles() {
        const maxPlayers = this.dimension * 2; // 4 for 2D, 6 for 3D, 8 for 4D
        const paddleSize = this.config.paddleSize;
        
        for (let side = 0; side < maxPlayers; side++) {
            const position = this.calculatePaddlePosition(side);
            const constraints = this.getPaddleConstraints(side);
            
            const paddle = new Paddle(this.dimension, side, position, paddleSize);
            paddle.movementConstraints = constraints;
            
            this.paddles.set(side, paddle);
        }
    }
    
    calculatePaddlePosition(side) {
        // Calculate position based on which side/wall the paddle guards
        const pos = new VectorN(this.dimension);
        const halfSize = this.config.playAreaSize / 2;
        
        // This is simplified - full implementation would place paddles
        // on different walls based on side number
        for (let i = 0; i < this.dimension; i++) {
            if (side % this.dimension === i) {
                pos.components[i] = (side < this.dimension) ? halfSize : -halfSize;
            } else {
                pos.components[i] = 0; // Centered on other axes
            }
        }
        
        return pos;
    }
    
    getPaddleConstraints(side) {
        // Define which dimensions the paddle can move in
        const lockedDims = [];
        const axis = side % this.dimension;
        lockedDims.push(axis); // Paddle can't move perpendicular to its wall
        
        return {
            lockedDimensions: lockedDims,
            minBounds: new VectorN(this.dimension, [-5, -5, -5, -5]), // Example bounds
            maxBounds: new VectorN(this.dimension, [5, 5, 5, 5])
        };
    }
    
    updatePlayerInput(playerId, inputVector) {
        const player = this.players.get(playerId);
        if (!player || !player.paddle) return;
        
        // Scale input by paddle speed
        const movement = inputVector.multiply(this.config.paddleSpeed);
        player.paddle.move(movement, player.paddle.movementConstraints);
    }
    
    updateBall(physicsEngine, deltaTime) {
        physicsEngine.updateBall(this.ball, deltaTime);
        
        // Check collisions
        const wallCollisions = physicsEngine.checkWallCollisions(this.ball, this.playArea);
        const paddleCollisions = physicsEngine.checkPaddleCollisions(this.ball, Array.from(this.paddles.values()));
        
        // Handle collisions
        for (const collision of [...wallCollisions, ...paddleCollisions]) {
            this.ball.velocity = physicsEngine.calculateBounce(this.ball, collision);
            
            // Check if wall collision was on a player side
            if (collision.axis !== undefined && this.isPlayerSide(collision.axis)) {
                this.handleScore(collision.axis);
            }
        }
        
        this.ball.updateTrail();
    }
    
    isPlayerSide(axis) {
        // Determine if this wall corresponds to a player side
        return true; // Simplified - full logic would check game config
    }
    
    handleScore(scoringSide) {
        // Award point to player on opposite side
        const scoringPlayer = this.getPlayerBySide((scoringSide + this.dimension) % (this.dimension * 2));
        if (scoringPlayer) {
            const currentScore = this.scores.get(scoringPlayer.id) || 0;
            this.scores.set(scoringPlayer.id, currentScore + 1);
            
            // Check win condition
            if (currentScore + 1 >= this.config.winningScore) {
                this.gamePhase = 'finished';
                this.winner = scoringPlayer;
            }
        }
        
        // Reset ball position
        this.createBall();
    }
    
    getPlayerBySide(side) {
        for (const [playerId, player] of this.players) {
            if (player.side === side) return player;
        }
        return null;
    }
    
    toJSON() {
        // Serialize state for network transmission
        return {
            dimension: this.dimension,
            ball: {
                position: this.ball.position.components,
                velocity: this.ball.velocity.components,
                radius: this.ball.radius,
                trail: this.ball.trail.map(t => t.components)
            },
            paddles: Array.from(this.paddles.entries()).map(([side, paddle]) => ({
                side,
                position: paddle.position.components,
                size: paddle.size.components
            })),
            scores: Object.fromEntries(this.scores),
            gamePhase: this.gamePhase,
            winner: this.winner ? this.winner.id : null
        };
    }
}
```

## Network Protocol Design

### Message Types

```javascript
// Client to Server Messages
const CLIENT_MESSAGES = {
    CONNECT: 'connect',
    INPUT_UPDATE: 'input_update',
    CONFIG_UPDATE: 'config_update',
    PLAYER_JOIN: 'player_join',
    PLAYER_LEAVE: 'player_leave',
    GAME_START: 'game_start',
    GAME_PAUSE: 'game_pause',
    CALIBRATE_PHONE: 'calibrate_phone'
};

// Server to Client Messages
const SERVER_MESSAGES = {
    GAME_STATE: 'game_state',
    PLAYER_ASSIGNED: 'player_assigned',
    CONFIG_CHANGED: 'config_changed',
    GAME_STARTED: 'game_started',
    GAME_PAUSED: 'game_paused',
    GAME_ENDED: 'game_ended',
    ERROR: 'error',
    PHONE_CONNECTED: 'phone_connected',
    QR_CODE_DATA: 'qr_code_data'
};

// Message Payload Examples
const messageExamples = {
    // Client sends input
    INPUT_UPDATE: {
        playerId: 'player_123',
        input: {
            type: 'paddle_move',
            vector: [0.5, -0.3, 0, 0], // Normalized movement vector
            timestamp: Date.now()
        }
    },
    
    // Server broadcasts game state
    GAME_STATE: {
        timestamp: Date.now(),
        state: {
            // Full game state object
            ball: { /* ... */ },
            paddles: [/* ... */],
            scores: {/* ... */}
        },
        delta: { /* Optional: only changed values */ }
    },
    
    // Configuration update
    CONFIG_UPDATE: {
        adminId: 'admin_456',
        config: {
            ballSpeed: 5.0,
            paddleSpeed: 3.0,
            dimension: 3
        }
    }
};
```

## Computer Opponent AI System

```javascript
class ComputerOpponent {
    constructor(paddle, difficulty) {
        this.paddle = paddle;
        this.difficulty = difficulty; // 0.0 to 1.0
        this.reactionTime = this.calculateReactionTime();
        this.positionError = this.calculatePositionError();
        this.maxSpeed = this.calculateMaxSpeed();
        
        this.targetPosition = null;
        this.lastDecisionTime = 0;
    }
    
    calculateReactionTime() {
        // Higher difficulty = faster reaction
        return 300 - (this.difficulty * 250); // 50ms to 300ms
    }
    
    calculatePositionError() {
        // Higher difficulty = less error
        return (1 - this.difficulty) * 0.3; // 0 to 30% error
    }
    
    calculateMaxSpeed() {
        // Higher difficulty = faster movement
        return 0.5 + (this.difficulty * 2.0); // 0.5 to 2.5 units/sec
    }
    
    update(ball, gameState, currentTime) {
        // Only make decisions at intervals based on reaction time
        if (currentTime - this.lastDecisionTime < this.reactionTime) {
            return;
        }
        
        this.lastDecisionTime = currentTime;
        
        // Predict ball position when it reaches paddle's plane
        const predictedPosition = this.predictBallPosition(ball, gameState);
        
        if (!predictedPosition) return;
        
        // Add intentional error based on difficulty
        const error = this.generatePositionError();
        const targetWithError = predictedPosition.add(error);
        
        // Move towards target position
        this.moveTowardsTarget(targetWithError, gameState);
    }
    
    predictBallPosition(ball, gameState) {
        // Calculate when ball will reach paddle's defensive plane
        const paddleAxis = this.paddle.side % gameState.dimension;
        const paddlePlane = (this.paddle.side < gameState.dimension) 
            ? gameState.playArea.max.components[paddleAxis]
            : gameState.playArea.min.components[paddleAxis];
        
        const ballToPlane = paddlePlane - ball.position.components[paddleAxis];
        const ballVelocity = ball.velocity.components[paddleAxis];
        
        // Ball moving away or too slow
        if (ballVelocity === 0 || 
            (this.paddle.side < gameState.dimension && ballVelocity < 0) ||
            (this.paddle.side >= gameState.dimension && ballVelocity > 0)) {
            return null;
        }
        
        // Time to reach plane
        const timeToPlane = ballToPlane / ballVelocity;
        
        // Predict position in other dimensions
        const predictedPos = new VectorN(gameState.dimension);
        for (let i = 0; i < gameState.dimension; i++) {
            if (i === paddleAxis) {
                predictedPos.components[i] = paddlePlane;
            } else {
                predictedPos.components[i] = ball.position.components[i] + 
                    (ball.velocity.components[i] * timeToPlane);
            }
        }
        
        return predictedPos;
    }
    
    generatePositionError() {
        // Random error based on difficulty
        const error = new VectorN(this.paddle.dimension);
        for (let i = 0; i < this.paddle.dimension; i++) {
            error.components[i] = (Math.random() - 0.5) * this.positionError * 2;
        }
        return error;
    }
    
    moveTowardsTarget(targetPosition, gameState) {
        // Calculate movement needed (only in allowed dimensions)
        const movement = targetPosition.subtract(this.paddle.position);
        
        // Apply paddle constraints
        const constrainedMovement = this.applyConstraints(movement, gameState);
        
        // Limit speed
        const speed = Math.min(constrainedMovement.magnitude(), this.maxSpeed);
        const direction = constrainedMovement.normalize();
        
        // Move paddle
        const finalMovement = direction.multiply(speed);
        this.paddle.move(finalMovement, this.paddle.movementConstraints);
    }
    
    applyConstraints(movement, gameState) {
        // Remove movement in locked dimensions
        const constrained = movement.clone();
        for (const lockedDim of this.paddle.movementConstraints.lockedDimensions) {
            constrained.components[lockedDim] = 0;
        }
        return constrained;
    }
}
```

## Rendering Strategy for Higher Dimensions

### 4D Visualization Techniques

```javascript
class NDimensionalRenderer {
    constructor(scene, dimension) {
        this.scene = scene;
        this.dimension = dimension;
        this.projectionMatrix = this.createProjectionMatrix();
        this.visualizationMode = 'slice'; // 'slice', 'projection', 'color_coded'
    }
    
    // Project N-dimensional point to 3D for rendering
    projectTo3D(pointND) {
        if (this.dimension <= 3) {
            // For 2D and 3D, just return as-is (with padding)
            return new THREE.Vector3(
                pointND.components[0] || 0,
                pointND.components[1] || 0,
                pointND.components[2] || 0
            );
        }
        
        // For 4D, use different projection techniques
        switch (this.visualizationMode) {
            case 'slice':
                return this.sliceProjection(pointND);
            case 'projection':
                return this.perspectiveProjection(pointND);
            case 'color_coded':
                return this.colorCodedProjection(pointND);
            default:
                return this.sliceProjection(pointND);
        }
    }
    
    // Show 3D slice at w=0
    sliceProjection(point4D) {
        // Only show points near the w=0 hyperplane
        const w = point4D.components[3] || 0;
        if (Math.abs(w) > 0.1) return null; // Don't render if too far in W
        
        return new THREE.Vector3(
            point4D.components[0],
            point4D.components[1],
            point4D.components[2]
        );
    }
    
    // Perspective projection from 4D to 3D
    perspectiveProjection(point4D) {
        const w = point4D.components[3] || 0;
        const distance = 5; // Projection distance
        
        return new THREE.Vector3(
            point4D.components[0] / (1 + w / distance),
            point4D.components[1] / (1 + w / distance),
            point4D.components[2] / (1 + w / distance)
        );
    }
    
    // Use color to represent 4th dimension
    colorCodedProjection(point4D) {
        const w = point4D.components[3] || 0;
        const normalizedW = (w + 5) / 10; // Map to 0-1 range
        
        return {
            position: new THREE.Vector3(
                point4D.components[0],
                point4D.components[1],
                point4D.components[2]
            ),
            color: this.wToColor(normalizedW)
        };
    }
    
    wToColor(w) {
        // Map W dimension to color (blue to red)
        return new THREE.Color().setHSL(0.7 - (w * 0.7), 1.0, 0.5);
    }
    
    // Render ball with trail effect
    renderBall(ball) {
        const positions = [];
        const colors = [];
        
        // Add trail points
        for (let i = 0; i < ball.trail.length; i++) {
            const projected = this.projectTo3D(ball.trail[i]);
            if (projected) {
                positions.push(projected.x, projected.y, projected.z);
                const alpha = i / ball.trail.length;
                colors.push(alpha, alpha, alpha);
            }
        }
        
        // Add current position
        const currentProjected = this.projectTo3D(ball.position);
        if (currentProjected) {
            positions.push(currentProjected.x, currentProjected.y, currentProjected.z);
            colors.push(1, 1, 1);
        }
        
        // Create geometry and material
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        
        const material = new THREE.PointsMaterial({
            size: 0.1,
            vertexColors: true,
            transparent: true
        });
        
        return new THREE.Points(geometry, material);
    }
    
    // Render paddle based on dimension
    renderPaddle(paddle) {
        const dims = paddle.dimension;
        
        if (dims === 2) {
            return this.render2DPaddle(paddle);
        } else if (dims === 3) {
            return this.render3DPaddle(paddle);
        } else if (dims === 4) {
            return this.render4DPaddle(paddle);
        }
    }
    
    render2DPaddle(paddle) {
        // 2D paddle is a line segment
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        
        // Project paddle endpoints to 3D
        const min = this.projectTo3D(paddle.bounds.min);
        const max = this.projectTo3D(paddle.bounds.max);
        
        if (min && max) {
            positions.push(min.x, min.y, min.z, max.x, max.y, max.z);
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            
            return new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0x00ff00 }));
        }
        
        return null;
    }
    
    render3DPaddle(paddle) {
        // 3D paddle is a rectangle
        const size = paddle.size;
        const geometry = new THREE.BoxGeometry(size.components[0], size.components[1], 0.1);
        const material = new THREE.MeshPhongMaterial({ color: 0x00ff00 });
        
        const mesh = new THREE.Mesh(geometry, material);
        const pos = this.projectTo3D(paddle.position);
        if (pos) {
            mesh.position.copy(pos);
        }
        
        return mesh;
    }
    
    render4DPaddle(paddle) {
        // 4D paddle is a cube - render as transparent cube with wireframe
        const size = paddle.size;
        const geometry = new THREE.BoxGeometry(
            size.components[0], 
            size.components[1], 
            size.components[2]
        );
        
        const material = new THREE.MeshPhongMaterial({ 
            color: 0x00ff00, 
            transparent: true, 
            opacity: 0.7 
        });
        
        const mesh = new THREE.Mesh(geometry, material);
        const pos = this.projectTo3D(paddle.position);
        if (pos) {
            mesh.position.copy(pos);
        }
        
        // Add wireframe to show structure
        const wireframe = new THREE.WireframeGeometry(geometry);
        const lineMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00 });
        const wireframeMesh = new THREE.LineSegments(wireframe, lineMaterial);
        
        if (pos) {
            wireframeMesh.position.copy(pos);
        }
        
        const group = new THREE.Group();
        group.add(mesh);
        group.add(wireframeMesh);
        
        return group;
    }
}
```

## Configuration System Design

### Dynamic Configuration Management

```javascript
class GameConfiguration {
    constructor() {
        this.settings = {
            // Game mechanics
            ballSpeed: 5.0,
            ballRadius: 0.1,
            paddleSpeed: 3.0,
            paddleSize: null, // Will be set based on dimension
            
            // Play area
            playAreaSize: 10.0,
            
            // Physics
            maxBounceAngle: 75, // degrees
            damping: 0.99,
            
            // Scoring
            winningScore: 10,
            
            // Computer opponents
            computerDifficulty: {
                reactionTime: 200, // milliseconds
                positionError: 0.2, // 20% error
                maxSpeed: 2.0
            },
            
            // Visual
            trailLength: 20,
            projectionMode: 'slice',
            
            // Network
            updateRate: 60, // FPS
            interpolation: true
        };
        
        this.dimension = 2; // Default to 2D
        this.updateDimensionSettings();
    }
    
    setDimension(dimension) {
        this.dimension = dimension;
        this.updateDimensionSettings();
    }
    
    updateDimensionSettings() {
        // Adjust paddle size based on dimension
        if (this.dimension === 2) {
            this.settings.paddleSize = new VectorN(2, [2.0, 0.2]);
        } else if (this.dimension === 3) {
            this.settings.paddleSize = new VectorN(3, [2.0, 2.0, 0.2]);
        } else if (this.dimension === 4) {
            this.settings.paddleSize = new VectorN(4, [2.0, 2.0, 2.0, 0.2]);
        }
        
        // Adjust other settings based on dimension
        this.settings.ballSpeed = 5.0 + (this.dimension - 2) * 2; // Faster in higher dims
        this.settings.paddleSpeed = 3.0 + (this.dimension - 2) * 1;
    }
    
    updateSetting(key, value) {
        if (this.settings.hasOwnProperty(key)) {
            this.settings[key] = value;
            this.validateSettings();
            return true;
        }
        return false;
    }
    
    validateSettings() {
        // Ensure settings are within valid ranges
        this.settings.ballSpeed = Math.max(1, Math.min(20, this.settings.ballSpeed));
        this.settings.paddleSpeed = Math.max(0.5, Math.min(10, this.settings.paddleSpeed));
        this.settings.maxBounceAngle = Math.max(30, Math.min(85, this.settings.maxBounceAngle));
    }
    
    getSettings() {
        return {
            dimension: this.dimension,
            ...this.settings
        };
    }
    
    // Create configuration UI based on current dimension
    getConfigurableSettings() {
        const baseSettings = [
            { key: 'ballSpeed', type: 'range', min: 1, max: 20, step: 0.5 },
            { key: 'paddleSpeed', type: 'range', min: 0.5, max: 10, step: 0.5 },
            { key: 'playAreaSize', type: 'range', min: 5, max: 20, step: 1 },
            { key: 'maxBounceAngle', type: 'range', min: 30, max: 85, step: 5 },
            { key: 'winningScore', type: 'range', min: 5, max: 50, step: 5 }
        ];
        
        // Add dimension-specific settings
        if (this.dimension >= 3) {
            baseSettings.push(
                { key: 'projectionMode', type: 'select', options: ['slice', 'projection', 'color_coded'] }
            );
        }
        
        return baseSettings;
    }
}
```

This detailed architecture provides a comprehensive foundation for implementing the multi-dimensional Pong system with robust support for 2D, 3D, and 4D gameplay.