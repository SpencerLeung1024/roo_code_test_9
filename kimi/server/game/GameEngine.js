// Game Engine - Main game logic and physics
const { GAME_SETTINGS, PLAYER_TYPES } = require('../../shared/constants');
const VectorN = require('./physics/VectorN');
const Ball = require('./objects/Ball');
const Paddle = require('./objects/Paddle');

class GameEngine {
    constructor() {
        this.gameState = null;
        this.lastUpdateTime = Date.now();
    }
    
    initializeGame(dimension = '2D') {
        const dimensionCount = GAME_SETTINGS.DIMENSIONS[dimension];
        
        // Initialize ball
        const ballPosition = VectorN.zero(dimensionCount);
        const ballVelocity = this.generateRandomVelocity(dimensionCount);
        const ball = new Ball(dimensionCount, ballPosition, ballVelocity);
        
        // Set ball bounds
        const playAreaSize = this.getPlayAreaSize(dimensionCount);
        const boundsMin = VectorN.zero(dimensionCount).fill(-playAreaSize / 2);
        const boundsMax = VectorN.zero(dimensionCount).fill(playAreaSize / 2);
        const BoundingBoxN = require('./objects/BoundingBoxN');
        const bounds = new BoundingBoxN(boundsMin, boundsMax);
        ball.setBounds(bounds);
        
        // Initialize paddles
        const paddles = new Map();
        const sideCount = this.getSideCount(dimension);
        for (let i = 0; i < sideCount; i++) {
            const paddle = this.createPaddle(i, dimensionCount);
            paddles.set(`P${i + 1}`, paddle);
        }
        
        // Initialize scores
        const scores = {};
        for (let i = 0; i < sideCount; i++) {
            scores[`P${i + 1}`] = 0;
        }
        
        this.gameState = {
            dimension: dimension,
            ball: ball,
            paddles: paddles,
            scores: scores,
            settings: { ...GAME_SETTINGS },
            isRunning: false
        };
        
        return this.gameState;
    }
    
    generateRandomVelocity(dimensionCount) {
        const velocity = VectorN.zero(dimensionCount);
        const speed = GAME_SETTINGS.BALL_SPEED;
        
        // Random direction in first two dimensions
        const angle = Math.random() * Math.PI * 2;
        velocity.components[0] = Math.cos(angle) * speed;
        velocity.components[1] = Math.sin(angle) * speed;
        
        // Add small random components to higher dimensions
        for (let i = 2; i < dimensionCount; i++) {
            velocity.components[i] = (Math.random() - 0.5) * speed * 0.5;
        }
        
        return velocity;
    }
    
    createPaddle(sideIndex, dimensionCount) {
        const position = VectorN.zero(dimensionCount);
        const paddleSize = this.getPaddleSize(dimensionCount);
        const size = VectorN.zero(dimensionCount).fill(paddleSize);
        
        // Make paddle thinner in the axis it guards
        const guardAxis = this.getGuardAxis(sideIndex, dimensionCount);
        size.components[guardAxis] = paddleSize * 0.2;
        
        const paddle = new Paddle(dimensionCount, sideIndex, position, size);
        
        // Set bounds
        const playAreaSize = this.getPlayAreaSize(dimensionCount);
        const boundsMin = VectorN.zero(dimensionCount).fill(-playAreaSize / 2);
        const boundsMax = VectorN.zero(dimensionCount).fill(playAreaSize / 2);
        const BoundingBoxN = require('./objects/BoundingBoxN');
        const bounds = new BoundingBoxN(boundsMin, boundsMax);
        paddle.setBounds(bounds);
        
        // Position paddle on its side
        this.positionPaddleOnSide(paddle, sideIndex, dimensionCount);
        
        // Default to wall type
        paddle.setPlayerType(PLAYER_TYPES.WALL);
        
        return paddle;
    }
    
    getGuardAxis(sideIndex, dimensionCount) {
        if (dimensionCount === 2) {
            // 2D: sides 0,2 guard X axis; sides 1,3 guard Y axis
            return sideIndex % 2;
        } else if (dimensionCount === 3) {
            // 3D: more complex mapping for cube faces
            const axisMap = [0, 0, 1, 1, 2, 2]; // X, X, Y, Y, Z, Z
            return axisMap[sideIndex] || 0;
        } else {
            // 4D: even more complex mapping
            const axisMap = [0, 0, 1, 1, 2, 2, 3, 3]; // X, X, Y, Y, Z, Z, W, W
            return axisMap[sideIndex] || 0;
        }
    }
    
    positionPaddleOnSide(paddle, sideIndex, dimensionCount) {
        const playAreaSize = this.getPlayAreaSize(dimensionCount);
        const guardAxis = this.getGuardAxis(sideIndex, dimensionCount);
        const direction = sideIndex % 2 === 0 ? 1 : -1;
        
        // Position on the boundary
        paddle.position.components[guardAxis] = direction * playAreaSize / 2;
        
        // Set initial position in other dimensions to center
        for (let i = 0; i < dimensionCount; i++) {
            if (i !== guardAxis) {
                paddle.position.components[i] = 0;
            }
        }
        
        paddle.updateBoundingBox();
    }
    
    getSideCount(dimension) {
        switch (dimension) {
            case '2D': return GAME_SETTINGS.SIDES_2D;
            case '3D': return GAME_SETTINGS.SIDES_3D;
            case '4D': return GAME_SETTINGS.SIDES_4D;
            default: return GAME_SETTINGS.SIDES_2D;
        }
    }
    
    getPaddleSize(dimensionCount) {
        switch (dimensionCount) {
            case 2: return GAME_SETTINGS.PADDLE_SIZE_2D;
            case 3: return GAME_SETTINGS.PADDLE_SIZE_3D;
            case 4: return GAME_SETTINGS.PADDLE_SIZE_4D;
            default: return GAME_SETTINGS.PADDLE_SIZE_2D;
        }
    }
    
    getPlayAreaSize(dimensionCount) {
        switch (dimensionCount) {
            case 2: return GAME_SETTINGS.PLAY_AREA_SIZE_2D;
            case 3: return GAME_SETTINGS.PLAY_AREA_SIZE_3D;
            case 4: return GAME_SETTINGS.PLAY_AREA_SIZE_4D;
            default: return GAME_SETTINGS.PLAY_AREA_SIZE_2D;
        }
    }
    
    update(deltaTime) {
        if (!this.gameState || !this.gameState.isRunning) return;
        
        // Update ball position
        this.updateBall(deltaTime);
        
        // Update paddle positions based on input
        this.updatePaddles(deltaTime);
        
        // Check collisions
        this.checkCollisions();
        
        // Update scores if needed
        this.updateScores();
    }
    
    updateBall(deltaTime) {
        const ball = this.gameState.ball;
        
        // Update position
        ball.position = ball.position.add(ball.velocity.scale(deltaTime));
        
        // Apply friction
        ball.velocity = ball.velocity.scale(GAME_SETTINGS.FRICTION);
        
        // Check bounds
        ball.constrainToBounds();
    }
    
    updatePaddles(deltaTime) {
        this.gameState.paddles.forEach((paddle, playerId) => {
            if (paddle.playerType === PLAYER_TYPES.COMPUTER) {
                this.updateComputerPaddle(paddle, deltaTime);
            }
            // Human-controlled paddles are updated via input events
        });
    }
    
    updateComputerPaddle(paddle, deltaTime) {
        // Simple AI: track ball position with some error
        const ball = this.gameState.ball;
        const guardAxis = this.getGuardAxis(paddle.side, paddle.position.components.length);
        
        // Calculate target position
        const targetPos = ball.position.components[guardAxis];
        const currentPos = paddle.position.components[guardAxis];
        
        // Add some error to make it more human-like
        const error = (Math.random() - 0.5) * GAME_SETTINGS.COMPUTER_ERROR;
        const targetWithError = targetPos + error;
        
        // Move towards target
        const diff = targetWithError - currentPos;
        const maxMove = GAME_SETTINGS.COMPUTER_MAX_SPEED * deltaTime;
        const move = Math.max(-maxMove, Math.min(maxMove, diff));
        
        // Update paddle position
        const newPosition = paddle.position.clone();
        newPosition.components[guardAxis] += move;
        paddle.position = newPosition;
        paddle.constrainToBounds();
    }
    
    checkCollisions() {
        const ball = this.gameState.ball;
        
        // Check collisions with each paddle
        this.gameState.paddles.forEach((paddle, playerId) => {
            if (paddle.playerType !== PLAYER_TYPES.WALL) {
                this.checkBallPaddleCollision(ball, paddle, playerId);
            }
        });
        
        // Check wall collisions (scoring)
        this.checkWallCollisions(ball);
    }
    
    checkBallPaddleCollision(ball, paddle, playerId) {
        if (ball.intersects(paddle)) {
            // Calculate collision response
            const guardAxis = this.getGuardAxis(paddle.side, ball.position.components.length);
            
            // Bounce ball
            const newVelocity = ball.velocity.clone();
            newVelocity.components[guardAxis] *= -1;
            
            // Add spin based on where ball hits paddle
            const hitPos = ball.position.components[(guardAxis + 1) % ball.position.components.length] -
                          paddle.position.components[(guardAxis + 1) % ball.position.components.length];
            const paddleSize = paddle.size.components[(guardAxis + 1) % paddle.size.components.length];
            const normalizedHitPos = hitPos / (paddleSize / 2);
            
            // Add velocity in the perpendicular direction
            const perpendicularAxis = (guardAxis + 1) % ball.position.components.length;
            newVelocity.components[perpendicularAxis] += normalizedHitPos * GAME_SETTINGS.BALL_SPEED * 0.5;
            
            ball.velocity = newVelocity;
            
            // Limit max speed
            this.limitBallSpeed(ball);
        }
    }
    
    checkWallCollisions(ball) {
        const playAreaSize = this.getPlayAreaSize(ball.position.components.length);
        const bounds = ball.bounds;
        
        if (!bounds) return;
        
        for (let i = 0; i < ball.position.components.length; i++) {
            if (ball.position.components[i] < bounds.min.components[i] ||
                ball.position.components[i] > bounds.max.components[i]) {
                // Score for the player on the opposite side
                const scoringPlayerId = this.getScoringPlayerId(i, ball.position.components[i] < bounds.min.components[i]);
                if (scoringPlayerId) {
                    this.gameState.scores[scoringPlayerId]++;
                    
                    // Check win condition
                    if (this.gameState.scores[scoringPlayerId] >= this.gameState.settings.maxScore || 10) {
                        this.gameState.winningPlayer = scoringPlayerId;
                        this.gameState.winner = scoringPlayerId;
                        this.gameState.gamePhase = 'ended';
                    }
                    
                    // Reset ball
                    this.resetBall();
                }
            }
        }
    }
    
    getScoringPlayerId(axis, hitMinBoundary) {
        // Determine which player scores based on which boundary was hit
        const sideIndex = hitMinBoundary ? axis * 2 + 1 : axis * 2;
        const playerId = `P${sideIndex + 1}`;
        
        // Don't score if it's a wall
        if (this.gameState.paddles.has(playerId) &&
            this.gameState.paddles.get(playerId).playerType === PLAYER_TYPES.WALL) {
            return null;
        }
        
        return playerId;
    }
    
    limitBallSpeed(ball) {
        const maxSpeed = GAME_SETTINGS.BALL_MAX_SPEED;
        const limitedVelocity = ball.velocity.clone();
        
        for (let i = 0; i < ball.velocity.components.length; i++) {
            limitedVelocity.components[i] = Math.max(-maxSpeed, Math.min(maxSpeed, ball.velocity.components[i]));
        }
        
        ball.velocity = limitedVelocity;
    }
    
    updateScores() {
        // Score updates are handled in checkWallCollisions
    }
    
    handlePlayerInput(playerId, inputData) {
        const paddle = this.gameState.paddles.get(playerId);
        if (!paddle || paddle.playerType !== PLAYER_TYPES.HUMAN) return;
        
        const dimensionCount = paddle.position.components.length;
        const maxSpeed = GAME_SETTINGS.PADDLE_MAX_SPEED;
        
        // Update paddle velocity based on input
        for (let i = 0; i < dimensionCount; i++) {
            const axis = ['x', 'y', 'z'][i];
            if (inputData.axes[axis] !== undefined) {
                const velocity = paddle.velocity.clone();
                velocity.components[i] = inputData.axes[axis] * maxSpeed;
                paddle.velocity = velocity;
            }
        }
    }
    
    start() {
        if (this.gameState) {
            this.gameState.isRunning = true;
        }
    }
    
    stop() {
        if (this.gameState) {
            this.gameState.isRunning = false;
        }
    }
    
    resetBall() {
        if (!this.gameState) return;
        
        const dimensionCount = this.gameState.ball.position.components.length;
        const center = VectorN.zero(dimensionCount);
        const velocity = this.generateRandomVelocity(dimensionCount);
        
        this.gameState.ball.reset(center, velocity);
    }
}

module.exports = GameEngine;

module.exports = GameEngine;