/**
 * Multi-Dimensional Physics Engine
 * Handles ball movement, collision detection, and physics simulation for 2D/3D/4D Pong
 */

const VectorND = require('./VectorND');

class PhysicsEngine {
    constructor(dimension = '3D') {
        this.dimension = dimension;
        this.dimensionCount = this.getDimensionCount(dimension);
        
        // Physics settings
        this.settings = {
            gravity: VectorND.zero(this.dimensionCount),
            friction: 0.98,
            restitution: 0.8,
            maxBallSpeed: 20.0,
            minBallSpeed: 1.0,
            paddleSpeedMultiplier: 1.0,
            spinEffect: 0.1
        };
        
        // Collision detection settings
        this.collisionSettings = {
            paddleThickness: 0.2,
            ballRadius: 0.2,
            maxBounceAngle: 45 * Math.PI / 180, // Convert to radians
            positionThreshold: 1e-6
        };
        
        // Play area boundaries
        this.playAreaSize = VectorND.fromObject({
            x: 10, y: 10, z: 10, w: 10
        });
        
        // Performance optimization
        this.spatialGrid = null;
        this.collisionPairs = new Set();
        this.lastCollisionCheck = 0;
        this.collisionCheckInterval = 16; // ms
    }
    
    /**
     * Get dimension count from dimension string
     * @param {string} dimension - Dimension string ('2D', '3D', '4D')
     * @returns {number} Number of dimensions
     */
    getDimensionCount(dimension) {
        switch (dimension) {
            case '2D': return 2;
            case '3D': return 3;
            case '4D': return 4;
            default: return 3;
        }
    }
    
    /**
     * Update physics simulation
     * @param {Object} gameState - Current game state
     * @param {number} deltaTime - Time step in seconds
     * @returns {Object} Updated game state with physics changes
     */
    update(gameState, deltaTime) {
        const updatedState = JSON.parse(JSON.stringify(gameState));
        
        // Update ball position and velocity
        this.updateBall(updatedState.ball, deltaTime);
        
        // Check collisions
        const collisions = this.detectCollisions(updatedState);
        
        // Resolve collisions
        this.resolveCollisions(updatedState, collisions);
        
        // Apply constraints
        this.applyConstraints(updatedState);
        
        // Update ball trail for visual effects
        this.updateBallTrail(updatedState.ball);
        
        return updatedState;
    }
    
    /**
     * Update ball physics
     * @param {Object} ball - Ball object
     * @param {number} deltaTime - Time step in seconds
     */
    updateBall(ball, deltaTime) {
        const position = VectorND.fromObject(ball.position);
        const velocity = VectorND.fromObject(ball.velocity);
        
        // Apply gravity if enabled
        if (!this.settings.gravity.isZero()) {
            const gravityAcceleration = this.settings.gravity.multiply(deltaTime);
            velocity.add(gravityAcceleration);
        }
        
        // Apply friction
        const frictionMultiplier = Math.pow(this.settings.friction, deltaTime);
        velocity.multiply(frictionMultiplier);
        
        // Clamp ball speed
        const speed = velocity.magnitude();
        if (speed > this.settings.maxBallSpeed) {
            velocity.normalize().multiply(this.settings.maxBallSpeed);
        } else if (speed < this.settings.minBallSpeed && speed > 0) {
            velocity.normalize().multiply(this.settings.minBallSpeed);
        }
        
        // Update position
        const displacement = velocity.multiply(deltaTime);
        position.add(displacement);
        
        // Update ball object
        ball.position = position.toObject();
        ball.velocity = velocity.toObject();
    }
    
    /**
     * Detect all collisions in the game state
     * @param {Object} gameState - Current game state
     * @returns {Array} Array of collision objects
     */
    detectCollisions(gameState) {
        const collisions = [];
        const ball = gameState.ball;
        
        // Check wall collisions
        const wallCollisions = this.detectWallCollisions(ball);
        collisions.push(...wallCollisions);
        
        // Check paddle collisions
        const paddleCollisions = this.detectPaddleCollisions(ball, gameState.players);
        collisions.push(...paddleCollisions);
        
        // Check boundary collisions (goals)
        const boundaryCollisions = this.detectBoundaryCollisions(ball);
        collisions.push(...boundaryCollisions);
        
        return collisions;
    }
    
    /**
     * Detect wall collisions
     * @param {Object} ball - Ball object
     * @returns {Array} Array of wall collision objects
     */
    detectWallCollisions(ball) {
        const collisions = [];
        const position = VectorND.fromObject(ball.position);
        const velocity = VectorND.fromObject(ball.velocity);
        const radius = this.collisionSettings.ballRadius;
        
        // Check each axis for wall collision
        for (let i = 0; i < this.dimensionCount; i++) {
            const pos = position.get(i);
            const vel = velocity.get(i);
            const boundary = this.playAreaSize.get(i) / 2;
            
            // Check positive boundary
            if (pos + radius > boundary && vel > 0) {
                collisions.push({
                    type: 'wall',
                    axis: i,
                    side: 'positive',
                    normal: VectorND.unit(this.dimensionCount, i),
                    point: position.clone().set(i, boundary),
                    penetration: (pos + radius) - boundary
                });
            }
            
            // Check negative boundary
            if (pos - radius < -boundary && vel < 0) {
                collisions.push({
                    type: 'wall',
                    axis: i,
                    side: 'negative',
                    normal: VectorND.unit(this.dimensionCount, i).multiply(-1),
                    point: position.clone().set(i, -boundary),
                    penetration: -boundary - (pos - radius)
                });
            }
        }
        
        return collisions;
    }
    
    /**
     * Detect paddle collisions
     * @param {Object} ball - Ball object
     * @param {Object} players - Players object
     * @returns {Array} Array of paddle collision objects
     */
    detectPaddleCollisions(ball, players) {
        const collisions = [];
        const ballPos = VectorND.fromObject(ball.position);
        const ballVel = VectorND.fromObject(ball.velocity);
        const ballRadius = this.collisionSettings.ballRadius;
        
        Object.values(players).forEach(player => {
            if (!player.state.active) return;
            
            const paddlePos = VectorND.fromObject(player.position);
            const paddleSize = VectorND.fromObject(player.paddle.size);
            
            // Check if ball is within paddle range
            if (this.isBallNearPaddle(ballPos, paddlePos, paddleSize, ballRadius)) {
                // Calculate collision normal based on player side
                const normal = this.calculatePaddleNormal(player.id);
                
                // Check if ball is moving towards paddle
                const relativeVelocity = ballVel;
                const velocityAlongNormal = relativeVelocity.dot(normal);
                
                if (velocityAlongNormal < 0) { // Moving towards paddle
                    collisions.push({
                        type: 'paddle',
                        playerId: player.id,
                        normal: normal,
                        point: this.calculateCollisionPoint(ballPos, paddlePos, normal),
                        penetration: this.calculatePenetration(ballPos, paddlePos, normal, ballRadius),
                        paddleVelocity: VectorND.fromObject(player.velocity || { x: 0, y: 0, z: 0, w: 0 })
                    });
                }
            }
        });
        
        return collisions;
    }
    
    /**
     * Detect boundary collisions (goals)
     * @param {Object} ball - Ball object
     * @returns {Array} Array of boundary collision objects
     */
    detectBoundaryCollisions(ball) {
        const collisions = [];
        const position = VectorND.fromObject(ball.position);
        const radius = this.collisionSettings.ballRadius;
        
        // Check if ball has gone completely past any boundary
        for (let i = 0; i < this.dimensionCount; i++) {
            const pos = position.get(i);
            const boundary = this.playAreaSize.get(i) / 2;
            
            // Check positive boundary (goal for negative side player)
            if (pos > boundary + radius) {
                collisions.push({
                    type: 'goal',
                    axis: i,
                    side: 'positive',
                    scoredAgainst: this.getPlayerForAxis(i, 'negative'),
                    position: position.toObject()
                });
            }
            
            // Check negative boundary (goal for positive side player)
            if (pos < -boundary - radius) {
                collisions.push({
                    type: 'goal',
                    axis: i,
                    side: 'negative',
                    scoredAgainst: this.getPlayerForAxis(i, 'positive'),
                    position: position.toObject()
                });
            }
        }
        
        return collisions;
    }
    
    /**
     * Resolve detected collisions
     * @param {Object} gameState - Game state to modify
     * @param {Array} collisions - Array of collision objects
     */
    resolveCollisions(gameState, collisions) {
        const ball = gameState.ball;
        const position = VectorND.fromObject(ball.position);
        const velocity = VectorND.fromObject(ball.velocity);
        
        collisions.forEach(collision => {
            switch (collision.type) {
                case 'wall':
                    this.resolveWallCollision(position, velocity, collision);
                    break;
                case 'paddle':
                    this.resolvePaddleCollision(position, velocity, collision);
                    break;
                case 'goal':
                    this.resolveGoalCollision(gameState, collision);
                    break;
            }
        });
        
        // Update ball state
        ball.position = position.toObject();
        ball.velocity = velocity.toObject();
    }
    
    /**
     * Resolve wall collision
     * @param {VectorND} position - Ball position
     * @param {VectorND} velocity - Ball velocity
     * @param {Object} collision - Collision object
     */
    resolveWallCollision(position, velocity, collision) {
        // Move ball out of wall
        position.subtract(collision.normal.multiply(collision.penetration));
        
        // Reflect velocity
        const reflectedVelocity = velocity.reflect(collision.normal);
        velocity.copy(reflectedVelocity);
        
        // Apply restitution
        velocity.multiply(this.settings.restitution);
    }
    
    /**
     * Resolve paddle collision
     * @param {VectorND} position - Ball position
     * @param {VectorND} velocity - Ball velocity
     * @param {Object} collision - Collision object
     */
    resolvePaddleCollision(position, velocity, collision) {
        // Move ball out of paddle
        position.subtract(collision.normal.multiply(collision.penetration));
        
        // Calculate relative velocity (ball velocity - paddle velocity)
        const relativeVelocity = velocity.subtract(collision.paddleVelocity);
        
        // Calculate bounce angle based on hit position
        const hitPosition = this.calculateHitPosition(position, collision);
        const bounceAngle = this.calculateBounceAngle(hitPosition);
        
        // Apply spin effect from paddle movement
        const spinEffect = this.calculateSpinEffect(collision.paddleVelocity, collision.normal);
        
        // Calculate new velocity direction
        const newDirection = this.calculatePaddleBounceDirection(
            collision.normal, 
            bounceAngle, 
            spinEffect
        );
        
        // Set new velocity
        const speed = relativeVelocity.magnitude();
        velocity.copy(newDirection.multiply(speed));
        
        // Add paddle velocity influence
        velocity.add(collision.paddleVelocity.multiply(this.settings.spinEffect));
        
        // Apply speed increase for gameplay
        velocity.multiply(1.05); // 5% speed increase per hit
        
        // Clamp to maximum speed
        if (velocity.magnitude() > this.settings.maxBallSpeed) {
            velocity.normalize().multiply(this.settings.maxBallSpeed);
        }
    }
    
    /**
     * Resolve goal collision
     * @param {Object} gameState - Game state
     * @param {Object} collision - Collision object
     */
    resolveGoalCollision(gameState, collision) {
        // Add goal event to game state
        if (!gameState.events) {
            gameState.events = [];
        }
        
        gameState.events.push({
            type: 'goal',
            timestamp: Date.now(),
            data: {
                scoredAgainst: collision.scoredAgainst,
                position: collision.position,
                axis: collision.axis,
                side: collision.side
            }
        });
        
        // Reset ball position
        gameState.ball.position = VectorND.zero(this.dimensionCount).toObject();
        gameState.ball.velocity = this.getRandomInitialVelocity().toObject();
        
        // Clear ball trail
        gameState.ball.trail = [];
    }
    
    /**
     * Apply physics constraints
     * @param {Object} gameState - Game state to constrain
     */
    applyConstraints(gameState) {
        // Ensure ball stays within reasonable bounds
        const position = VectorND.fromObject(gameState.ball.position);
        const maxPos = this.playAreaSize.multiply(1.5); // Allow some overflow for goal detection
        
        for (let i = 0; i < this.dimensionCount; i++) {
            const pos = position.get(i);
            const bound = maxPos.get(i);
            
            if (Math.abs(pos) > bound) {
                position.set(i, Math.sign(pos) * bound);
            }
        }
        
        gameState.ball.position = position.toObject();
    }
    
    /**
     * Update ball trail for visual effects
     * @param {Object} ball - Ball object
     */
    updateBallTrail(ball) {
        if (!ball.trail) {
            ball.trail = [];
        }
        
        // Add current position to trail
        ball.trail.push({
            position: { ...ball.position },
            timestamp: Date.now()
        });
        
        // Limit trail length
        const maxTrailLength = 20;
        if (ball.trail.length > maxTrailLength) {
            ball.trail.shift();
        }
        
        // Remove old trail entries (older than 1 second)
        const now = Date.now();
        ball.trail = ball.trail.filter(entry => now - entry.timestamp < 1000);
    }
    
    /**
     * Check if ball is near paddle
     * @param {VectorND} ballPos - Ball position
     * @param {VectorND} paddlePos - Paddle position
     * @param {VectorND} paddleSize - Paddle size
     * @param {number} ballRadius - Ball radius
     * @returns {boolean} True if ball is near paddle
     */
    isBallNearPaddle(ballPos, paddlePos, paddleSize, ballRadius) {
        const distance = ballPos.distanceTo(paddlePos);
        const threshold = paddleSize.magnitude() + ballRadius + this.collisionSettings.paddleThickness;
        return distance <= threshold;
    }
    
    /**
     * Calculate paddle normal vector
     * @param {string} playerId - Player ID
     * @returns {VectorND} Normal vector for paddle
     */
    calculatePaddleNormal(playerId) {
        const normals = {
            'P1': VectorND.unit(this.dimensionCount, 0).multiply(-1), // Left (-X)
            'P2': VectorND.unit(this.dimensionCount, 0),           // Right (+X)
            'P3': VectorND.unit(this.dimensionCount, 1).multiply(-1), // Bottom (-Y)
            'P4': VectorND.unit(this.dimensionCount, 1),           // Top (+Y)
            'P5': VectorND.unit(this.dimensionCount, 2).multiply(-1), // Back (-Z)
            'P6': VectorND.unit(this.dimensionCount, 2),           // Front (+Z)
            'P7': VectorND.unit(this.dimensionCount, 3).multiply(-1), // Ana (-W)
            'P8': VectorND.unit(this.dimensionCount, 3)            // Kata (+W)
        };
        
        return normals[playerId] || VectorND.unit(this.dimensionCount, 0);
    }
    
    /**
     * Calculate collision point between ball and paddle
     * @param {VectorND} ballPos - Ball position
     * @param {VectorND} paddlePos - Paddle position
     * @param {VectorND} normal - Paddle normal
     * @returns {VectorND} Collision point
     */
    calculateCollisionPoint(ballPos, paddlePos, normal) {
        // Project ball position onto paddle plane
        const toBall = ballPos.subtract(paddlePos);
        const distance = toBall.dot(normal);
        return ballPos.subtract(normal.multiply(distance));
    }
    
    /**
     * Calculate penetration depth
     * @param {VectorND} ballPos - Ball position
     * @param {VectorND} paddlePos - Paddle position
     * @param {VectorND} normal - Paddle normal
     * @param {number} ballRadius - Ball radius
     * @returns {number} Penetration depth
     */
    calculatePenetration(ballPos, paddlePos, normal, ballRadius) {
        const distance = ballPos.subtract(paddlePos).dot(normal);
        return ballRadius + this.collisionSettings.paddleThickness / 2 - Math.abs(distance);
    }
    
    /**
     * Calculate hit position on paddle (0-1, where 0.5 is center)
     * @param {VectorND} ballPos - Ball position
     * @param {Object} collision - Collision object
     * @returns {number} Hit position (0-1)
     */
    calculateHitPosition(ballPos, collision) {
        // Project ball position onto paddle surface
        const tangentAxes = this.getTangentAxes(collision.normal);
        let hitPosition = 0.5;
        
        // Use primary tangent axis for hit position calculation
        if (tangentAxes.length > 0) {
            const tangent = tangentAxes[0];
            const relativePos = ballPos.subtract(collision.point);
            const projection = relativePos.dot(tangent);
            const paddleSize = 2.0; // Assume paddle size of 2 units
            hitPosition = (projection / paddleSize + 1) / 2; // Normalize to 0-1
            hitPosition = Math.max(0, Math.min(1, hitPosition)); // Clamp
        }
        
        return hitPosition;
    }
    
    /**
     * Calculate bounce angle based on hit position
     * @param {number} hitPosition - Hit position (0-1)
     * @returns {number} Bounce angle in radians
     */
    calculateBounceAngle(hitPosition) {
        // Map hit position (0-1) to angle (-maxAngle to +maxAngle)
        const normalizedPosition = (hitPosition - 0.5) * 2; // -1 to 1
        return normalizedPosition * this.collisionSettings.maxBounceAngle;
    }
    
    /**
     * Calculate spin effect from paddle movement
     * @param {VectorND} paddleVelocity - Paddle velocity
     * @param {VectorND} normal - Paddle normal
     * @returns {VectorND} Spin effect vector
     */
    calculateSpinEffect(paddleVelocity, normal) {
        // Project paddle velocity onto tangent plane
        const normalVelocity = normal.multiply(paddleVelocity.dot(normal));
        const tangentVelocity = paddleVelocity.subtract(normalVelocity);
        return tangentVelocity.multiply(this.settings.spinEffect);
    }
    
    /**
     * Calculate new bounce direction after paddle hit
     * @param {VectorND} normal - Paddle normal
     * @param {number} bounceAngle - Bounce angle
     * @param {VectorND} spinEffect - Spin effect vector
     * @returns {VectorND} New direction vector
     */
    calculatePaddleBounceDirection(normal, bounceAngle, spinEffect) {
        // Start with reflection
        let direction = normal.multiply(-1);
        
        // Apply bounce angle using tangent axes
        const tangentAxes = this.getTangentAxes(normal);
        if (tangentAxes.length > 0) {
            const primaryTangent = tangentAxes[0];
            const angleOffset = primaryTangent.multiply(Math.sin(bounceAngle));
            direction = direction.add(angleOffset).normalize();
        }
        
        // Apply spin effect
        if (!spinEffect.isZero()) {
            direction = direction.add(spinEffect).normalize();
        }
        
        return direction;
    }
    
    /**
     * Get tangent axes for a given normal
     * @param {VectorND} normal - Normal vector
     * @returns {Array<VectorND>} Array of tangent vectors
     */
    getTangentAxes(normal) {
        const tangents = [];
        
        // Find perpendicular vectors to the normal
        for (let i = 0; i < this.dimensionCount; i++) {
            const tangent = VectorND.unit(this.dimensionCount, i);
            if (Math.abs(normal.dot(tangent)) < 0.9) { // Not parallel
                tangents.push(tangent);
                if (tangents.length >= 2) break; // We need at most 2 tangents
            }
        }
        
        return tangents;
    }
    
    /**
     * Get player for axis and side
     * @param {number} axis - Axis index
     * @param {string} side - 'positive' or 'negative'
     * @returns {string} Player ID
     */
    getPlayerForAxis(axis, side) {
        const playerMap = {
            0: { negative: 'P1', positive: 'P2' }, // X-axis
            1: { negative: 'P3', positive: 'P4' }, // Y-axis
            2: { negative: 'P5', positive: 'P6' }, // Z-axis
            3: { negative: 'P7', positive: 'P8' }  // W-axis
        };
        
        return playerMap[axis]?.[side] || 'P1';
    }
    
    /**
     * Generate random initial velocity for ball
     * @returns {VectorND} Random initial velocity
     */
    getRandomInitialVelocity() {
        const speed = 5.0; // Initial speed
        const velocity = new VectorND(this.dimensionCount);
        
        // Random direction
        for (let i = 0; i < this.dimensionCount; i++) {
            velocity.set(i, (Math.random() - 0.5) * 2);
        }
        
        return velocity.normalize().multiply(speed);
    }
    
    /**
     * Update physics settings
     * @param {Object} newSettings - New physics settings
     */
    updateSettings(newSettings) {
        Object.assign(this.settings, newSettings);
        
        if (newSettings.playAreaSize) {
            this.playAreaSize = VectorND.fromObject(newSettings.playAreaSize);
        }
        
        if (newSettings.collisionSettings) {
            Object.assign(this.collisionSettings, newSettings.collisionSettings);
        }
    }
    
    /**
     * Reset physics engine state
     */
    reset() {
        this.collisionPairs.clear();
        this.lastCollisionCheck = 0;
    }
}

module.exports = PhysicsEngine;