/**
 * GameLoop.js - Main game loop coordination and client-side prediction
 * Handles animation frames, state interpolation, and performance monitoring
 */

class GameLoop {
    constructor(gameClient) {
        this.gameClient = gameClient;
        this.isRunning = false;
        this.animationId = null;
        this.lastFrameTime = 0;
        this.deltaTime = 0;
        
        // Client-side prediction
        this.clientPrediction = true;
        this.serverReconciliation = true;
        this.inputSequence = 0;
        this.pendingInputs = [];
        this.maxPendingInputs = 60; // 1 second at 60 FPS
        
        // State interpolation
        this.previousServerState = null;
        this.currentServerState = null;
        this.interpolationTime = 0;
        this.interpolationDelay = 100; // 100ms delay for smooth interpolation
        
        // Performance monitoring
        this.fps = 0;
        this.frameCount = 0;
        this.lastFpsUpdate = 0;
        this.frameTimes = [];
        this.maxFrameTimeSamples = 60;
        
        // Network monitoring
        this.serverUpdateRate = 0;
        this.lastServerUpdateTime = 0;
        this.serverUpdateCount = 0;
        
        // Physics timestep
        this.physicsTimestep = 1 / 60; // Fixed timestep for consistent physics
        this.physicsAccumulator = 0;
        
        console.log('GameLoop initialized');
    }
    
    /**
     * Start the game loop
     */
    start() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.lastFrameTime = performance.now();
        this.animationId = requestAnimationFrame((timestamp) => this.loop(timestamp));
        
        console.log('Game loop started');
    }
    
    /**
     * Stop the game loop
     */
    stop() {
        this.isRunning = false;
        
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        
        console.log('Game loop stopped');
    }
    
    /**
     * Main game loop
     */
    loop(timestamp) {
        if (!this.isRunning) return;
        
        // Calculate delta time
        this.deltaTime = (timestamp - this.lastFrameTime) / 1000;
        this.lastFrameTime = timestamp;
        
        // Update performance metrics
        this.updatePerformanceMetrics(timestamp);
        
        // Update physics accumulator
        this.physicsAccumulator += this.deltaTime;
        
        // Fixed timestep physics updates
        while (this.physicsAccumulator >= this.physicsTimestep) {
            this.updatePhysics(this.physicsTimestep);
            this.physicsAccumulator -= this.physicsTimestep;
        }
        
        // Render frame
        this.render();
        
        // Continue loop
        this.animationId = requestAnimationFrame((timestamp) => this.loop(timestamp));
    }
    
    /**
     * Update physics with fixed timestep
     */
    updatePhysics(timestep) {
        if (!this.gameClient.gameState) return;
        
        // Client-side prediction
        if (this.clientPrediction && this.pendingInputs.length > 0) {
            this.applyPendingInputs(timestep);
        }
        
        // Update local game state
        this.updateLocalState(timestep);
    }
    
    /**
     * Apply pending inputs for client-side prediction
     */
    applyPendingInputs(timestep) {
        const gameState = this.gameClient.gameState;
        const maxSpeed = gameState.settings.PADDLE_MAX_SPEED;
        
        this.pendingInputs.forEach((input) => {
            const paddle = gameState.paddles.find(([playerId]) => playerId === input.playerId);
            if (!paddle) return;
            
            const paddleData = paddle[1];
            const dimensionCount = paddleData.position.length;
            
            // Apply input to paddle velocity
            for (let i = 0; i < dimensionCount; i++) {
                const axis = ['x', 'y', 'z'][i];
                if (input.axes[axis] !== undefined) {
                    paddleData.velocity[i] = input.axes[axis] * maxSpeed;
                }
            }
            
            // Update paddle position
            for (let i = 0; i < dimensionCount; i++) {
                paddleData.position[i] += paddleData.velocity[i] * timestep;
            }
            
            // Constrain to bounds
            this.constrainPaddleToBounds(paddleData, gameState);
        });
    }
    
    /**
     * Update local game state (ball movement, etc.)
     */
    updateLocalState(timestep) {
        const gameState = this.gameClient.gameState;
        if (!gameState || !gameState.ball) return;
        
        // Update ball position
        const ball = gameState.ball;
        for (let i = 0; i < ball.position.length; i++) {
            ball.position[i] += ball.velocity[i] * timestep;
        }
        
        // Apply friction
        for (let i = 0; i < ball.velocity.length; i++) {
            ball.velocity[i] *= gameState.settings.FRICTION;
        }
    }
    
    /**
     * Constrain paddle to play area bounds
     */
    constrainPaddleToBounds(paddleData, gameState) {
        const playAreaSize = this.getPlayAreaSize(gameState);
        const paddleSize = this.getPaddleSize(gameState);
        const maxPos = playAreaSize / 2 - paddleSize / 2;
        
        for (let i = 0; i < paddleData.position.length; i++) {
            paddleData.position[i] = Math.max(-maxPos, Math.min(maxPos, paddleData.position[i]));
        }
    }
    
    /**
     * Render the current frame
     */
    render() {
        if (!this.gameClient.dimensionRenderer || !this.gameClient.gameState) return;
        
        // Get interpolated game state
        const renderState = this.getInterpolatedState();
        
        // Render game state
        this.gameClient.dimensionRenderer.render(renderState, this.gameClient.currentPlayer);
    }
    
    /**
     * Get interpolated game state for smooth rendering
     */
    getInterpolatedState() {
        if (!this.clientPrediction || !this.previousServerState || !this.currentServerState) {
            return this.gameClient.gameState;
        }
        
        // Calculate interpolation factor
        const now = Date.now();
        const timeSinceUpdate = now - this.lastServerUpdateTime;
        const interpolationFactor = Math.min(timeSinceUpdate / this.interpolationDelay, 1);
        
        // Create interpolated state
        const interpolatedState = JSON.parse(JSON.stringify(this.currentServerState));
        
        // Interpolate ball position
        if (this.previousServerState.ball && this.currentServerState.ball) {
            interpolatedState.ball.position = this.interpolateVector(
                this.previousServerState.ball.position,
                this.currentServerState.ball.position,
                interpolationFactor
            );
        }
        
        // Interpolate paddle positions
        interpolatedState.paddles = this.currentServerState.paddles.map(([playerId, paddle]) => {
            const prevPaddle = this.previousServerState.paddles.find(
                ([prevPlayerId]) => prevPlayerId === playerId
            );
            
            if (prevPaddle) {
                const interpolatedPosition = this.interpolateVector(
                    prevPaddle[1].position,
                    paddle.position,
                    interpolationFactor
                );
                return [playerId, { ...paddle, position: interpolatedPosition }];
            }
            
            return [playerId, paddle];
        });
        
        return interpolatedState;
    }
    
    /**
     * Interpolate between two vectors
     */
    interpolateVector(from, to, factor) {
        if (!from || !to || from.length !== to.length) return to || from;
        
        return from.map((value, index) => {
            return value + (to[index] - value) * factor;
        });
    }
    
    /**
     * Handle server state update
     */
    handleServerStateUpdate(serverState) {
        // Store previous state
        this.previousServerState = this.currentServerState;
        
        // Store new state
        this.currentServerState = serverState;
        
        // Update last server update time
        const now = Date.now();
        if (this.lastServerUpdateTime > 0) {
            const timeSinceLastUpdate = now - this.lastServerUpdateTime;
            this.serverUpdateRate = 1000 / timeSinceLastUpdate;
        }
        this.lastServerUpdateTime = now;
        this.serverUpdateCount++;
        
        // Server reconciliation
        if (this.serverReconciliation) {
            this.reconcileState();
        }
    }
    
    /**
     * Reconcile client-side prediction with server state
     */
    reconcileState() {
        if (!this.currentServerState || this.pendingInputs.length === 0) return;
        
        // Find the last acknowledged input sequence
        const lastAcknowledgedSequence = this.getLastAcknowledgedSequence();
        
        if (lastAcknowledgedSequence === null) return;
        
        // Remove acknowledged inputs
        this.pendingInputs = this.pendingInputs.filter(
            input => input.sequence > lastAcknowledgedSequence
        );
        
        // Reapply unacknowledged inputs
        this.pendingInputs.forEach(input => {
            this.applyInputLocally(input);
        });
    }
    
    /**
     * Get last acknowledged input sequence from server state
     */
    getLastAcknowledgedSequence() {
        // This would typically come from server acknowledgment
        // For now, assume all inputs older than 100ms are acknowledged
        const now = Date.now();
        const acknowledgedInputs = this.pendingInputs.filter(
            input => now - input.timestamp > 100
        );
        
        if (acknowledgedInputs.length > 0) {
            return Math.max(...acknowledgedInputs.map(input => input.sequence));
        }
        
        return null;
    }
    
    /**
     * Apply input locally for client-side prediction
     */
    applyInputLocally(inputData) {
        // Add sequence number
        inputData.sequence = this.inputSequence++;
        inputData.timestamp = Date.now();
        
        // Store input for reconciliation
        this.pendingInputs.push(inputData);
        
        // Keep only recent inputs
        if (this.pendingInputs.length > this.maxPendingInputs) {
            this.pendingInputs.shift();
        }
        
        // Apply input immediately for responsiveness
        if (this.gameClient.gameState) {
            this.applyInputToState(inputData, this.gameClient.gameState);
        }
    }
    
    /**
     * Apply input to game state
     */
    applyInputToState(inputData, gameState) {
        const paddle = gameState.paddles.find(([playerId]) => playerId === inputData.playerId);
        if (!paddle) return;
        
        const paddleData = paddle[1];
        const dimensionCount = paddleData.position.length;
        const maxSpeed = gameState.settings.PADDLE_MAX_SPEED;
        
        // Update paddle velocity based on input
        for (let i = 0; i < dimensionCount; i++) {
            const axis = ['x', 'y', 'z'][i];
            if (inputData.axes[axis] !== undefined) {
                paddleData.velocity[i] = inputData.axes[axis] * maxSpeed;
            }
        }
    }
    
    /**
     * Update performance metrics
     */
    updatePerformanceMetrics(timestamp) {
        // Update FPS
        this.frameCount++;
        
        if (timestamp - this.lastFpsUpdate >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.lastFpsUpdate = timestamp;
            
            // Update FPS display
            const fpsElement = document.getElementById('fps-display');
            if (fpsElement) {
                fpsElement.textContent = `FPS: ${this.fps}`;
            }
        }
        
        // Track frame times
        if (this.deltaTime > 0) {
            this.frameTimes.push(this.deltaTime);
            if (this.frameTimes.length > this.maxFrameTimeSamples) {
                this.frameTimes.shift();
            }
        }
    }
    
    /**
     * Get current performance statistics
     */
    getPerformanceStats() {
        const avgFrameTime = this.frameTimes.length > 0
            ? this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length
            : 0;
        
        const minFrameTime = this.frameTimes.length > 0
            ? Math.min(...this.frameTimes)
            : 0;
        
        const maxFrameTime = this.frameTimes.length > 0
            ? Math.max(...this.frameTimes)
            : 0;
        
        return {
            fps: this.fps,
            frameTime: this.deltaTime,
            avgFrameTime: avgFrameTime,
            minFrameTime: minFrameTime,
            maxFrameTime: maxFrameTime,
            serverUpdateRate: this.serverUpdateRate,
            pendingInputs: this.pendingInputs.length,
            interpolationDelay: this.interpolationDelay
        };
    }
    
    /**
     * Get play area size based on game state
     */
    getPlayAreaSize(gameState) {
        switch (gameState.dimension) {
            case '2D': return gameState.settings.PLAY_AREA_SIZE_2D;
            case '3D': return gameState.settings.PLAY_AREA_SIZE_3D;
            case '4D': return gameState.settings.PLAY_AREA_SIZE_4D;
            default: return gameState.settings.PLAY_AREA_SIZE_2D;
        }
    }
    
    /**
     * Get paddle size based on game state
     */
    getPaddleSize(gameState) {
        switch (gameState.dimension) {
            case '2D': return gameState.settings.PADDLE_SIZE_2D;
            case '3D': return gameState.settings.PADDLE_SIZE_3D;
            case '4D': return gameState.settings.PADDLE_SIZE_4D;
            default: return gameState.settings.PADDLE_SIZE_2D;
        }
    }
    
    /**
     * Clear pending inputs (called on game reset or dimension change)
     */
    clearPendingInputs() {
        this.pendingInputs = [];
        this.inputSequence = 0;
    }
    
    /**
     * Set interpolation delay
     */
    setInterpolationDelay(delay) {
        this.interpolationDelay = delay;
    }
    
    /**
     * Enable/disable client-side prediction
     */
    setClientPrediction(enabled) {
        this.clientPrediction = enabled;
    }
    
    /**
     * Enable/disable server reconciliation
     */
    setServerReconciliation(enabled) {
        this.serverReconciliation = enabled;
    }
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameLoop;
}