/**
 * GameState.js - Complete game state management
 * Handles game initialization, score tracking, win conditions, and state serialization
 */

const { GAME_SETTINGS, PLAYER_TYPES } = require('../../shared/constants');
const Ball = require('./objects/Ball');
const Paddle = require('./objects/Paddle');
const VectorN = require('./physics/VectorN');

class GameState {
    constructor() {
        this.dimension = '2D';
        this.dimensionCount = 2;
        this.ball = null;
        this.paddles = new Map();
        this.scores = new Map();
        this.gamePhase = 'waiting'; // waiting, playing, paused, ended
        this.winner = null;
        this.settings = { ...GAME_SETTINGS };
        this.lastUpdateTime = Date.now();
        this.gameStartTime = null;
        this.gameEndTime = null;
        
        // Game configuration
        this.maxScore = 10; // Points needed to win
        this.winningPlayer = null;
        
        // State for network synchronization
        this.stateVersion = 0;
        this.lastStateSnapshot = null;
    }
    
    /**
     * Initialize a new game with specified dimension
     */
    initialize(dimension = '2D') {
        this.dimension = dimension;
        this.dimensionCount = GAME_SETTINGS.DIMENSIONS[dimension];
        this.gamePhase = 'waiting';
        this.winner = null;
        this.winningPlayer = null;
        this.gameStartTime = null;
        this.gameEndTime = null;
        this.stateVersion = 0;
        
        // Initialize ball
        this.initializeBall();
        
        // Initialize paddles for all sides
        this.initializePaddles();
        
        // Initialize scores
        this.initializeScores();
        
        console.log(`Game initialized: ${dimension} mode with ${this.paddles.size} players`);
    }
    
    /**
     * Initialize ball with random velocity
     */
    initializeBall() {
        const initialPosition = VectorN.zero(this.dimensionCount);
        const initialVelocity = this.generateRandomVelocity();
        
        this.ball = new Ball(this.dimensionCount, initialPosition, initialVelocity);
        
        // Set game bounds
        const playAreaSize = this.getPlayAreaSize();
        const boundsMin = VectorN.zero(this.dimensionCount).fill(-playAreaSize / 2);
        const boundsMax = VectorN.zero(this.dimensionCount).fill(playAreaSize / 2);
        const bounds = new (require('./objects/BoundingBoxN'))(boundsMin, boundsMax);
        
        this.ball.setBounds(bounds);
    }
    
    /**
     * Generate random velocity for ball
     */
    generateRandomVelocity() {
        const velocity = VectorN.zero(this.dimensionCount);
        const speed = this.settings.BALL_SPEED;
        
        // Random direction in first two dimensions
        const angle = Math.random() * Math.PI * 2;
        velocity.components[0] = Math.cos(angle) * speed;
        velocity.components[1] = Math.sin(angle) * speed;
        
        // Add small random components to higher dimensions
        for (let i = 2; i < this.dimensionCount; i++) {
            velocity.components[i] = (Math.random() - 0.5) * speed * 0.5;
        }
        
        return velocity;
    }
    
    /**
     * Initialize paddles for all sides
     */
    initializePaddles() {
        const sideCount = this.getSideCount();
        this.paddles.clear();
        
        for (let i = 0; i < sideCount; i++) {
            const paddle = this.createPaddle(i);
            const playerId = `P${i + 1}`;
            this.paddles.set(playerId, paddle);
        }
    }
    
    /**
     * Create a paddle for specific side
     */
    createPaddle(sideIndex) {
        const position = VectorN.zero(this.dimensionCount);
        const paddleSize = this.getPaddleSize();
        const size = VectorN.zero(this.dimensionCount).fill(paddleSize);
        
        // Make paddle thinner in the axis it guards
        const guardAxis = this.getGuardAxis(sideIndex);
        size.components[guardAxis] = paddleSize * 0.2;
        
        const paddle = new Paddle(this.dimensionCount, sideIndex, position, size);
        
        // Set bounds
        const playAreaSize = this.getPlayAreaSize();
        const boundsMin = VectorN.zero(this.dimensionCount).fill(-playAreaSize / 2);
        const boundsMax = VectorN.zero(this.dimensionCount).fill(playAreaSize / 2);
        const bounds = new (require('./objects/BoundingBoxN'))(boundsMin, boundsMax);
        
        paddle.setBounds(bounds);
        
        // Position paddle on its side
        this.positionPaddleOnSide(paddle, sideIndex);
        
        // Default to wall type
        paddle.setPlayerType(PLAYER_TYPES.WALL);
        
        return paddle;
    }
    
    /**
     * Get guard axis for a paddle side
     */
    getGuardAxis(sideIndex) {
        if (this.dimensionCount === 2) {
            // 2D: sides 0,2 guard X axis; sides 1,3 guard Y axis
            return sideIndex % 2;
        } else if (this.dimensionCount === 3) {
            // 3D: more complex mapping for cube faces
            const axisMap = [0, 0, 1, 1, 2, 2]; // X, X, Y, Y, Z, Z
            return axisMap[sideIndex] || 0;
        } else {
            // 4D: even more complex mapping
            const axisMap = [0, 0, 1, 1, 2, 2, 3, 3]; // X, X, Y, Y, Z, Z, W, W
            return axisMap[sideIndex] || 0;
        }
    }
    
    /**
     * Position paddle on its designated side
     */
    positionPaddleOnSide(paddle, sideIndex) {
        const playAreaSize = this.getPlayAreaSize();
        const guardAxis = this.getGuardAxis(sideIndex);
        const direction = sideIndex % 2 === 0 ? 1 : -1;
        
        // Position on the boundary
        paddle.position.components[guardAxis] = direction * playAreaSize / 2;
        
        // Set initial position in other dimensions to center
        for (let i = 0; i < this.dimensionCount; i++) {
            if (i !== guardAxis) {
                paddle.position.components[i] = 0;
            }
        }
        
        paddle.updateBoundingBox();
    }
    
    /**
     * Initialize scores for all players
     */
    initializeScores() {
        this.scores.clear();
        this.paddles.forEach((paddle, playerId) => {
            this.scores.set(playerId, 0);
        });
    }
    
    /**
     * Get side count based on dimension
     */
    getSideCount() {
        switch (this.dimension) {
            case '2D': return GAME_SETTINGS.SIDES_2D;
            case '3D': return GAME_SETTINGS.SIDES_3D;
            case '4D': return GAME_SETTINGS.SIDES_4D;
            default: return GAME_SETTINGS.SIDES_2D;
        }
    }
    
    /**
     * Get play area size based on dimension
     */
    getPlayAreaSize() {
        switch (this.dimensionCount) {
            case 2: return this.settings.PLAY_AREA_SIZE_2D;
            case 3: return this.settings.PLAY_AREA_SIZE_3D;
            case 4: return this.settings.PLAY_AREA_SIZE_4D;
            default: return this.settings.PLAY_AREA_SIZE_2D;
        }
    }
    
    /**
     * Get paddle size based on dimension
     */
    getPaddleSize() {
        switch (this.dimensionCount) {
            case 2: return this.settings.PADDLE_SIZE_2D;
            case 3: return this.settings.PADDLE_SIZE_3D;
            case 4: return this.settings.PADDLE_SIZE_4D;
            default: return this.settings.PADDLE_SIZE_2D;
        }
    }
    
    /**
     * Start the game
     */
    start() {
        if (this.gamePhase === 'waiting') {
            this.gamePhase = 'playing';
            this.gameStartTime = Date.now();
            this.stateVersion++;
            console.log('Game started');
        }
    }
    
    /**
     * Pause the game
     */
    pause() {
        if (this.gamePhase === 'playing') {
            this.gamePhase = 'paused';
            console.log('Game paused');
        }
    }
    
    /**
     * Resume the game
     */
    resume() {
        if (this.gamePhase === 'paused') {
            this.gamePhase = 'playing';
            console.log('Game resumed');
        }
    }
    
    /**
     * Stop the game
     */
    stop() {
        this.gamePhase = 'ended';
        this.gameEndTime = Date.now();
        this.stateVersion++;
        console.log('Game stopped');
    }
    
    /**
     * Reset ball to center with random velocity
     */
    resetBall() {
        if (!this.ball) return;
        
        const center = VectorN.zero(this.dimensionCount);
        this.ball.reset(center);
        this.stateVersion++;
    }
    
    /**
     * Update score for a player
     */
    updateScore(playerId, points = 1) {
        if (!this.scores.has(playerId)) return;
        
        const currentScore = this.scores.get(playerId);
        const newScore = currentScore + points;
        this.scores.set(playerId, newScore);
        
        // Check win condition
        if (newScore >= this.maxScore) {
            this.winningPlayer = playerId;
            this.winner = playerId;
            this.gamePhase = 'ended';
            this.gameEndTime = Date.now();
        }
        
        this.stateVersion++;
    }
    
    /**
     * Set player type (human, computer, wall)
     */
    setPlayerType(playerId, playerType) {
        if (!this.paddles.has(playerId)) return;
        
        const paddle = this.paddles.get(playerId);
        paddle.setPlayerType(playerType);
        this.stateVersion++;
    }
    
    /**
     * Get player type
     */
    getPlayerType(playerId) {
        if (!this.paddles.has(playerId)) return PLAYER_TYPES.WALL;
        return this.paddles.get(playerId).playerType;
    }
    
    /**
     * Get all human players
     */
    getHumanPlayers() {
        const humanPlayers = [];
        this.paddles.forEach((paddle, playerId) => {
            if (paddle.playerType === PLAYER_TYPES.HUMAN) {
                humanPlayers.push(playerId);
            }
        });
        return humanPlayers;
    }
    
    /**
     * Get all computer players
     */
    getComputerPlayers() {
        const computerPlayers = [];
        this.paddles.forEach((paddle, playerId) => {
            if (paddle.playerType === PLAYER_TYPES.COMPUTER) {
                computerPlayers.push(playerId);
            }
        });
        return computerPlayers;
    }
    
    /**
     * Check if game is active (playing or paused)
     */
    isActive() {
        return this.gamePhase === 'playing' || this.gamePhase === 'paused';
    }
    
    /**
     * Check if game is playing
     */
    isPlaying() {
        return this.gamePhase === 'playing';
    }
    
    /**
     * Check if game has ended
     */
    hasEnded() {
        return this.gamePhase === 'ended';
    }
    
    /**
     * Get current game time in seconds
     */
    getGameTime() {
        if (!this.gameStartTime) return 0;
        
        const endTime = this.gameEndTime || Date.now();
        return (endTime - this.gameStartTime) / 1000;
    }
    
    /**
     * Get game state for network transmission
     */
    getState() {
        const paddleStates = new Map();
        this.paddles.forEach((paddle, playerId) => {
            paddleStates.set(playerId, paddle.getState());
        });
        
        const scoreStates = new Map();
        this.scores.forEach((score, playerId) => {
            scoreStates.set(playerId, score);
        });
        
        return {
            dimension: this.dimension,
            dimensionCount: this.dimensionCount,
            ball: this.ball ? this.ball.getState() : null,
            paddles: Array.from(paddleStates.entries()),
            scores: Array.from(scoreStates.entries()),
            gamePhase: this.gamePhase,
            winner: this.winner,
            winningPlayer: this.winningPlayer,
            settings: this.settings,
            gameTime: this.getGameTime(),
            stateVersion: this.stateVersion
        };
    }
    
    /**
     * Set game state from network data
     */
    setState(stateData) {
        this.dimension = stateData.dimension;
        this.dimensionCount = stateData.dimensionCount;
        this.gamePhase = stateData.gamePhase;
        this.winner = stateData.winner;
        this.winningPlayer = stateData.winningPlayer;
        this.settings = { ...this.settings, ...stateData.settings };
        
        // Restore ball state
        if (this.ball && stateData.ball) {
            this.ball.setState(stateData.ball);
        }
        
        // Restore paddle states
        this.paddles.clear();
        stateData.paddles.forEach(([playerId, paddleState]) => {
            const paddle = new Paddle(
                this.dimensionCount,
                paddleState.side,
                VectorN.from(paddleState.position),
                VectorN.from(paddleState.size)
            );
            paddle.setState(paddleState);
            this.paddles.set(playerId, paddle);
        });
        
        // Restore scores
        this.scores.clear();
        stateData.scores.forEach(([playerId, score]) => {
            this.scores.set(playerId, score);
        });
        
        this.stateVersion = stateData.stateVersion;
    }
    
    /**
     * Get state snapshot for client-side prediction reconciliation
     */
    getSnapshot() {
        return {
            ballPosition: this.ball ? this.ball.position.clone() : null,
            ballVelocity: this.ball ? this.ball.velocity.clone() : null,
            paddlePositions: new Map(Array.from(this.paddles.entries()).map(
                ([playerId, paddle]) => [playerId, paddle.position.clone()]
            )),
            scores: new Map(this.scores),
            stateVersion: this.stateVersion,
            timestamp: Date.now()
        };
    }
    
    /**
     * Restore from snapshot (for client-side prediction rollback)
     */
    restoreSnapshot(snapshot) {
        if (this.ball && snapshot.ballPosition) {
            this.ball.position = snapshot.ballPosition.clone();
            this.ball.velocity = snapshot.ballVelocity.clone();
            this.ball.updateBoundingBox();
        }
        
        snapshot.paddlePositions.forEach((position, playerId) => {
            if (this.paddles.has(playerId)) {
                this.paddles.get(playerId).position = position.clone();
                this.paddles.get(playerId).updateBoundingBox();
            }
        });
        
        this.scores = new Map(snapshot.scores);
        this.stateVersion = snapshot.stateVersion;
    }
}

module.exports = GameState;