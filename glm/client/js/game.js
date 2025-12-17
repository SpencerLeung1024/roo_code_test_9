// Enhanced 2D and 3D game logic and state management with server synchronization
class Game {
    constructor() {
        this.dimension = '2D';
        this.playerId = 'P1';
        this.gameState = GAME_CONSTANTS.GAME_STATES.WAITING;
        this.lastUpdateTime = 0;
        this.serverSyncInterval = 100; // Sync with server every 100ms
        this.lastServerSync = 0;
        
        // Game state
        this.state = {
            dimension: '2D',
            players: {},
            ball: null,
            score: {},
            settings: { ...GAME_CONSTANTS.DEFAULT_SETTINGS },
            gameStartTime: 0,
            lastScoreTime: 0
        };
        
        // Local prediction state
        this.localState = {
            ball: null,
            players: {}
        };
        
        // Input state
        this.inputState = {
            moveDirection: VectorND.zero(),
            lastMoveTime: 0
        };
        
        // Visual effects state
        this.effects = {
            ballTrail: [],
            collisions: [],
            scoreAnimations: []
        };
        
        // Callbacks
        this.callbacks = {};
        
        console.log('Game initialized');
    }
    
    // Set game dimension
    setDimension(dimension) {
        if (this.gameState !== GAME_CONSTANTS.GAME_STATES.WAITING) {
            console.warn('Cannot change dimension while game is active');
            return false;
        }
        
        this.dimension = dimension;
        this.state.dimension = dimension;
        this.emit('dimensionChanged', dimension);
        console.log('Game dimension set to:', dimension);
        return true;
    }
    
    // Set player ID
    setPlayer(playerId) {
        if (this.gameState !== GAME_CONSTANTS.GAME_STATES.WAITING) {
            console.warn('Cannot change player while game is active');
            return false;
        }
        
        this.playerId = playerId;
        this.emit('playerChanged', playerId);
        console.log('Player set to:', playerId);
        return true;
    }
    
    // Start the game
    start(dimension, playerId) {
        if (this.gameState !== GAME_CONSTANTS.GAME_STATES.WAITING) {
            console.warn('Game is already active');
            return false;
        }
        
        this.dimension = dimension || this.dimension;
        this.playerId = playerId || this.playerId;
        this.gameState = GAME_CONSTANTS.GAME_STATES.PLAYING;
        this.state.gameStartTime = Date.now();
        
        this.initializeGameState();
        this.resetEffects();
        
        this.emit('gameStarted', {
            dimension: this.dimension,
            playerId: this.playerId,
            state: this.getState()
        });
        
        console.log(`Game started: ${this.dimension} Pong, Player: ${this.playerId}`);
        return true;
    }
    
    // Initialize game state
    initializeGameState() {
        const playerCount = GAME_CONSTANTS.DIMENSIONS[this.dimension].players;
        
        // Initialize ball with dimension-appropriate velocity
        let ballVelocity;
        if (this.dimension === '2D') {
            ballVelocity = VectorND.from2D(
                Math.random() > 0.5 ? 1 : -1,
                (Math.random() - 0.5) * 0.5
            );
        } else if (this.dimension === '3D') {
            ballVelocity = VectorND.from3D(
                (Math.random() - 0.5) * 0.8,
                (Math.random() - 0.5) * 0.8,
                Math.random() > 0.5 ? 1 : -1
            );
        }
        
        this.state.ball = {
            position: VectorND.zero(),
            velocity: ballVelocity.normalize().multiply(this.state.settings.pointSpeed),
            radius: 0.2,
            lastHitBy: null,
            trail: []
        };
        
        // Initialize players
        this.state.players = {};
        this.state.score = {};
        
        for (let i = 1; i <= playerCount; i++) {
            const playerId = `P${i}`;
            const position = GAME_CONSTANTS.PLAYER_POSITIONS[this.dimension][playerId];
            
            this.state.players[playerId] = {
                id: playerId,
                position: VectorND.fromObject(position).multiply(this.state.settings.playAreaSize.x / 2),
                velocity: VectorND.zero(),
                size: { ...this.state.settings.paddleSize },
                score: 0,
                isComputer: playerId !== this.playerId,
                lastMoveTime: 0,
                inputBuffer: []
            };
            
            this.state.score[playerId] = 0;
        }
        
        // Initialize local prediction state
        this.localState.ball = VectorND.fromObject(this.state.ball.position);
        this.localState.players = {};
        Object.keys(this.state.players).forEach(id => {
            this.localState.players[id] = VectorND.fromObject(this.state.players[id].position);
        });
    }
    
    // Update game logic
    update(currentTime = Date.now()) {
        const deltaTime = (currentTime - this.lastUpdateTime) / 1000; // Convert to seconds
        this.lastUpdateTime = currentTime;
        
        if (this.gameState !== GAME_CONSTANTS.GAME_STATES.PLAYING) {
            return;
        }
        
        // Update local prediction
        this.updateLocalPrediction(deltaTime);
        
        // Update visual effects
        this.updateEffects(deltaTime);
        
        // Check if we need to sync with server
        if (currentTime - this.lastServerSync > this.serverSyncInterval) {
            this.syncWithServer();
            this.lastServerSync = currentTime;
        }
        
        // Process input
        this.processInput();
        
        // Emit update event
        this.emit('gameUpdated', this.getState());
    }
    
    // Update local prediction for smooth gameplay
    updateLocalPrediction(deltaTime) {
        // Predict ball movement
        if (this.state.ball) {
            const ball = this.state.ball;
            const predictedPos = VectorND.fromObject(ball.position)
                .add(VectorND.fromObject(ball.velocity).multiply(deltaTime));
            
            // Boundary prediction for different dimensions
            const bounds = this.state.settings.playAreaSize;
            
            if (this.dimension === '2D') {
                // Check X boundaries
                if (Math.abs(predictedPos.x) > bounds.x / 2) {
                    ball.velocity.x *= -1;
                    predictedPos.x = Math.sign(predictedPos.x) * bounds.x / 2;
                    this.addCollisionEffect(predictedPos.clone());
                }
                
                // Check Y boundaries
                if (Math.abs(predictedPos.y) > bounds.y / 2) {
                    ball.velocity.y *= -1;
                    predictedPos.y = Math.sign(predictedPos.y) * bounds.y / 2;
                    this.addCollisionEffect(predictedPos.clone());
                }
            } else if (this.dimension === '3D') {
                // Check X boundaries
                if (Math.abs(predictedPos.x) > bounds.x / 2) {
                    ball.velocity.x *= -1;
                    predictedPos.x = Math.sign(predictedPos.x) * bounds.x / 2;
                    this.addCollisionEffect(predictedPos.clone());
                }
                
                // Check Y boundaries
                if (Math.abs(predictedPos.y) > bounds.y / 2) {
                    ball.velocity.y *= -1;
                    predictedPos.y = Math.sign(predictedPos.y) * bounds.y / 2;
                    this.addCollisionEffect(predictedPos.clone());
                }
                
                // Check Z boundaries
                if (Math.abs(predictedPos.z) > bounds.z / 2) {
                    ball.velocity.z *= -1;
                    predictedPos.z = Math.sign(predictedPos.z) * bounds.z / 2;
                    this.addCollisionEffect(predictedPos.clone());
                }
            }
            
            this.localState.ball = predictedPos;
            
            // Update ball trail
            this.updateBallTrail(predictedPos);
        }
        
        // Predict player movement
        Object.keys(this.state.players).forEach(playerId => {
            const player = this.state.players[playerId];
            if (!player.isComputer && playerId === this.playerId) {
                // Apply input to local player
                const moveVector = this.inputState.moveDirection.multiply(this.state.settings.paddleSpeed * deltaTime);
                const newPos = VectorND.fromObject(player.position).add(moveVector);
                
                // Clamp to play area based on player's axis
                const bounds = this.state.settings.playAreaSize;
                const halfPaddle = this.state.settings.paddleSize.x / 2;
                const playerAxis = this.getPlayerAxis(playerId);
                
                if (playerAxis === 'x') {
                    // Player moves along X axis (left/right walls)
                    newPos.y = Math.max(-bounds.y / 2 + halfPaddle, Math.min(bounds.y / 2 - halfPaddle, newPos.y));
                    if (this.dimension === '3D') {
                        newPos.z = Math.max(-bounds.z / 2 + halfPaddle, Math.min(bounds.z / 2 - halfPaddle, newPos.z));
                    }
                } else if (playerAxis === 'y') {
                    // Player moves along Y axis (top/bottom walls)
                    newPos.x = Math.max(-bounds.x / 2 + halfPaddle, Math.min(bounds.x / 2 - halfPaddle, newPos.x));
                    if (this.dimension === '3D') {
                        newPos.z = Math.max(-bounds.z / 2 + halfPaddle, Math.min(bounds.z / 2 - halfPaddle, newPos.z));
                    }
                } else if (playerAxis === 'z') {
                    // Player moves along Z axis (front/back walls) - 3D only
                    newPos.x = Math.max(-bounds.x / 2 + halfPaddle, Math.min(bounds.x / 2 - halfPaddle, newPos.x));
                    newPos.y = Math.max(-bounds.y / 2 + halfPaddle, Math.min(bounds.y / 2 - halfPaddle, newPos.y));
                }
                
                this.localState.players[playerId] = newPos;
            }
        });
    }
    
    // Get the axis a player moves on
    getPlayerAxis(playerId) {
        const position = GAME_CONSTANTS.PLAYER_POSITIONS[this.dimension][playerId];
        if (Math.abs(position.x) > 0) return 'x';
        if (Math.abs(position.y) > 0) return 'y';
        if (Math.abs(position.z) > 0) return 'z';
        if (Math.abs(position.w) > 0) return 'w';
        return 'x'; // Default fallback
    }
    
    // Get the movement axes for a player (can be multiple in 3D)
    getPlayerMovementAxes(playerId) {
        const position = GAME_CONSTANTS.PLAYER_POSITIONS[this.dimension][playerId];
        const axes = [];
        
        if (Math.abs(position.x) > 0) {
            // Player on X face, can move on Y and Z axes
            axes.push('y', 'z');
        } else if (Math.abs(position.y) > 0) {
            // Player on Y face, can move on X and Z axes
            axes.push('x', 'z');
        } else if (Math.abs(position.z) > 0) {
            // Player on Z face, can move on X and Y axes
            axes.push('x', 'y');
        }
        
        return axes;
    }
    
    // Update ball trail effect
    updateBallTrail(position) {
        if (!this.state.ball) return;
        
        this.state.ball.trail.push({
            position: position.clone(),
            timestamp: Date.now()
        });
        
        // Keep only recent trail points
        const maxTrailLength = 20;
        if (this.state.ball.trail.length > maxTrailLength) {
            this.state.ball.trail.shift();
        }
    }
    
    // Add collision effect
    addCollisionEffect(position) {
        this.effects.collisions.push({
            position: position,
            timestamp: Date.now(),
            duration: 500
        });
    }
    
    // Check for paddle collisions in 3D
    checkPaddleCollisions3D(ballPos, ballRadius, players) {
        Object.values(players).forEach(player => {
            const playerPos = player.position;
            const playerSize = player.size;
            
            // Simple AABB collision detection for 3D
            const collision =
                Math.abs(ballPos.x - playerPos.x) < (ballRadius + playerSize.x / 2) &&
                Math.abs(ballPos.y - playerPos.y) < (ballRadius + playerSize.y / 2) &&
                Math.abs(ballPos.z - playerPos.z) < (ballRadius + playerSize.z / 2);
            
            if (collision && ball.lastHitBy !== player.id) {
                // Calculate bounce direction based on player position
                const playerAxis = this.getPlayerAxis(player.id);
                
                if (playerAxis === 'x') {
                    this.state.ball.velocity.x *= -1;
                } else if (playerAxis === 'y') {
                    this.state.ball.velocity.y *= -1;
                } else if (playerAxis === 'z') {
                    this.state.ball.velocity.z *= -1;
                }
                
                this.state.ball.lastHitBy = player.id;
                this.addCollisionEffect(ballPos.clone());
            }
        });
    }
    
    // Update visual effects
    updateEffects(deltaTime) {
        const currentTime = Date.now();
        
        // Update collision effects
        this.effects.collisions = this.effects.collisions.filter(effect => {
            return currentTime - effect.timestamp < effect.duration;
        });
        
        // Update score animations
        this.effects.scoreAnimations = this.effects.scoreAnimations.filter(anim => {
            const age = currentTime - anim.startTime;
            return age < anim.duration;
        });
    }
    
    // Reset visual effects
    resetEffects() {
        this.effects = {
            ballTrail: [],
            collisions: [],
            scoreAnimations: []
        };
    }
    
    // Process input
    processInput() {
        if (this.inputState.moveDirection.magnitude() > 0) {
            this.emit('playerMove', {
                playerId: this.playerId,
                direction: this.inputState.moveDirection.toObject(),
                timestamp: Date.now()
            });
        }
    }
    
    // Handle player input
    handleInput(moveData) {
        this.inputState.moveDirection = VectorND.fromObject(moveData);
        this.inputState.lastMoveTime = Date.now();
    }
    
    // Update state from server
    updateFromServer(serverState) {
        // Reconcile server state with local prediction
        if (serverState.ball) {
            this.state.ball.position = VectorND.fromObject(serverState.ball.position);
            this.state.ball.velocity = VectorND.fromObject(serverState.ball.velocity);
            this.state.ball.lastHitBy = serverState.ball.lastHitBy;
        }
        
        if (serverState.players) {
            Object.keys(serverState.players).forEach(playerId => {
                if (this.state.players[playerId]) {
                    this.state.players[playerId].position = VectorND.fromObject(serverState.players[playerId].position);
                    this.state.players[playerId].score = serverState.players[playerId].score;
                }
            });
        }
        
        if (serverState.score) {
            this.state.score = { ...serverState.score };
        }
        
        // Check for scoring events
        this.checkScoringEvents();
    }
    
    // Check for scoring events
    checkScoringEvents() {
        // This would be implemented based on server scoring logic
        // For now, we'll just emit score changes when detected
        Object.keys(this.state.score).forEach(playerId => {
            const currentScore = this.state.score[playerId];
            const previousScore = this.state.players[playerId]?.score || 0;
            
            if (currentScore > previousScore) {
                this.addScoreAnimation(playerId, currentScore);
                this.emit('scoreChanged', { playerId, score: currentScore });
            }
        });
    }
    
    // Add score animation
    addScoreAnimation(playerId, score) {
        this.effects.scoreAnimations.push({
            playerId: playerId,
            score: score,
            startTime: Date.now(),
            duration: 1000
        });
    }
    
    // Sync with server
    syncWithServer() {
        this.emit('syncRequest', {
            state: this.getState(),
            timestamp: Date.now()
        });
    }
    
    // Pause the game
    pause() {
        if (this.gameState === GAME_CONSTANTS.GAME_STATES.PLAYING) {
            this.gameState = GAME_CONSTANTS.GAME_STATES.PAUSED;
            this.emit('gamePaused', this.getState());
            console.log('Game paused');
        }
    }
    
    // Resume the game
    resume() {
        if (this.gameState === GAME_CONSTANTS.GAME_STATES.PAUSED) {
            this.gameState = GAME_CONSTANTS.GAME_STATES.PLAYING;
            this.emit('gameResumed', this.getState());
            console.log('Game resumed');
        }
    }
    
    // End the game
    end() {
        this.gameState = GAME_CONSTANTS.GAME_STATES.ENDED;
        this.emit('gameEnded', this.getState());
        console.log('Game ended');
    }
    
    // Get current game state
    getState() {
        return {
            dimension: this.dimension,
            gameState: this.gameState,
            players: this.state.players,
            ball: this.state.ball,
            score: this.state.score,
            settings: this.state.settings,
            localState: this.localState,
            effects: this.effects,
            playerId: this.playerId
        };
    }
    
    // Get game settings
    getSettings() {
        return this.state.settings;
    }
    
    // Update game settings
    updateSettings(newSettings) {
        this.state.settings = { ...this.state.settings, ...newSettings };
        this.emit('settingsChanged', this.state.settings);
    }
    
    // Event system
    on(event, callback) {
        if (!this.callbacks[event]) {
            this.callbacks[event] = [];
        }
        this.callbacks[event].push(callback);
    }
    
    emit(event, data) {
        if (this.callbacks[event]) {
            this.callbacks[event].forEach(callback => callback(data));
        }
    }
    
    off(event, callback) {
        if (this.callbacks[event]) {
            const index = this.callbacks[event].indexOf(callback);
            if (index > -1) {
                this.callbacks[event].splice(index, 1);
            }
        }
    }
    
    // Reset game to initial state
    reset() {
        this.gameState = GAME_CONSTANTS.GAME_STATES.WAITING;
        this.lastUpdateTime = 0;
        this.lastServerSync = 0;
        
        this.state = {
            dimension: this.dimension,
            players: {},
            ball: null,
            score: {},
            settings: { ...GAME_CONSTANTS.DEFAULT_SETTINGS },
            gameStartTime: 0,
            lastScoreTime: 0
        };
        
        this.localState = {
            ball: null,
            players: {}
        };
        
        this.inputState = {
            moveDirection: VectorND.zero(),
            lastMoveTime: 0
        };
        
        this.resetEffects();
        
        this.emit('gameReset', this.getState());
        console.log('Game reset');
    }
}