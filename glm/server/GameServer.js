/**
 * Main Game Server
 * Manages rooms, game state, and coordinates all game subsystems
 */

const crypto = require('crypto');
const VectorND = require('./VectorND');
const PhysicsEngine = require('./PhysicsEngine');
const AIManager = require('./AIManager');
const SettingsManager = require('./SettingsManager');
const PhoneInputManager = require('./PhoneInputManager');
const GAME_CONSTANTS = require('../shared/constants');

class GameServer {
    constructor() {
        // Game rooms
        this.rooms = new Map();
        
        // Subsystems
        this.settingsManager = new SettingsManager();
        this.phoneInputManager = new PhoneInputManager();
        
        // Game loop
        this.gameLoop = null;
        this.tickRate = 60; // Hz
        this.tickInterval = 1000 / this.tickRate; // ms
        this.lastTickTime = 0;
        this.tickNumber = 0;
        
        // Performance metrics
        this.metrics = {
            totalGames: 0,
            activeGames: 0,
            totalPlayers: 0,
            activePlayers: 0,
            averageTickTime: 0,
            maxTickTime: 0,
            tickTimes: []
        };
        
        // Server state
        this.startTime = Date.now();
        this.isShuttingDown = false;
        
        // Initialize settings
        this.initializeSettings();
    }
    
    /**
     * Initialize server settings
     */
    initializeSettings() {
        // Set up settings listeners
        this.settingsManager.addListener('network.tickRate', (newValue) => {
            this.updateTickRate(newValue);
        });
        
        this.settingsManager.addListener('basic.dimension', (newValue) => {
            this.handleDimensionChange(newValue);
        });
    }
    
    /**
     * Create new game room
     * @param {string} dimension - Game dimension ('2D', '3D', '4D')
     * @param {Object} settings - Game settings
     * @returns {Object} Room creation result
     */
    createRoom(dimension = '3D', settings = {}) {
        const roomId = this.generateRoomId();
        
        try {
            // Create room object
            const room = {
                id: roomId,
                dimension,
                status: 'waiting',
                createdAt: Date.now(),
                lastActivity: Date.now(),
                
                // Game state
                gameState: this.createInitialGameState(dimension, settings),
                
                // Subsystems
                physicsEngine: new PhysicsEngine(dimension),
                aiManager: new AIManager(dimension),
                
                // Players
                players: new Map(),
                maxPlayers: GAME_CONSTANTS.DIMENSIONS[dimension].players,
                
                // Game control
                settings: { ...this.settingsManager.getAllSettings(), ...settings },
                isPaused: false,
                isStarted: false,
                
                // Timing
                gameStartTime: null,
                gameDuration: 0,
                lastStateUpdate: 0,
                
                // Events
                events: [],
                maxEvents: 100
            };
            
            // Configure physics engine
            room.physicsEngine.updateSettings(room.settings);
            
            // Store room
            this.rooms.set(roomId, room);
            
            // Update metrics
            this.metrics.totalGames++;
            
            console.log(`Created room ${roomId} (${dimension})`);
            
            return {
                success: true,
                roomId,
                dimension,
                maxPlayers: room.maxPlayers
            };
            
        } catch (error) {
            console.error(`Error creating room:`, error);
            return {
                success: false,
                error: 'ROOM_CREATION_FAILED',
                message: 'Failed to create game room'
            };
        }
    }
    
    /**
     * Handle player join request
     * @param {string} clientId - Client ID
     * @param {Object} data - Join data
     * @returns {Object} Join result
     */
    async handlePlayerJoin(clientId, data) {
        try {
            const { playerId, playerName, dimension, preferredSide } = data;
            
            // Find or create room
            let room = this.findAvailableRoom(dimension);
            if (!room) {
                room = this.createRoom(dimension);
                if (!room.success) {
                    return room;
                }
                room = this.rooms.get(room.roomId);
            }
            
            // Validate join request
            const validation = this.validatePlayerJoin(room, data);
            if (!validation.valid) {
                return {
                    success: false,
                    error: validation.error,
                    message: validation.message
                };
            }
            
            // Create player object
            const player = this.createPlayer(playerId, playerName, preferredSide, room);
            
            // Add player to room
            room.players.set(playerId, player);
            room.gameState.players[playerId] = player;
            
            // Update room state
            room.lastActivity = Date.now();
            
            // Create AI opponents if needed
            await this.setupAIPlayers(room);
            
            // Update metrics
            this.metrics.totalPlayers++;
            this.metrics.activePlayers++;
            
            return {
                success: true,
                gameId: room.id,
                playerId,
                playerName,
                dimension: room.dimension,
                players: Array.from(room.players.values()),
                gameState: room.gameState
            };
            
        } catch (error) {
            console.error(`Error handling player join:`, error);
            return {
                success: false,
                error: 'JOIN_FAILED',
                message: 'Failed to join game'
            };
        }
    }
    
    /**
     * Handle player leave request
     * @param {string} clientId - Client ID
     * @param {Object} data - Leave data
     * @returns {Object} Leave result
     */
    async handlePlayerLeave(clientId, data) {
        try {
            const { playerId } = data;
            
            // Find player's room
            const room = this.findPlayerRoom(playerId);
            if (!room) {
                return {
                    success: false,
                    error: 'NOT_IN_GAME',
                    message: 'Player is not in a game'
                };
            }
            
            // Remove player from room
            room.players.delete(playerId);
            delete room.gameState.players[playerId];
            
            // Remove AI controller if player was AI
            if (room.aiManager.getAIController(playerId)) {
                room.aiManager.removeAIController(playerId);
            }
            
            // Update room state
            room.lastActivity = Date.now();
            
            // Check if room should be cleaned up
            if (room.players.size === 0) {
                this.cleanupRoom(room.id);
            }
            
            // Update metrics
            this.metrics.activePlayers--;
            
            return {
                success: true,
                gameId: room.id,
                playerId,
                remainingPlayers: room.players.size
            };
            
        } catch (error) {
            console.error(`Error handling player leave:`, error);
            return {
                success: false,
                error: 'LEAVE_FAILED',
                message: 'Failed to leave game'
            };
        }
    }
    
    /**
     * Handle player disconnect
     * @param {string} clientId - Client ID
     * @param {Object} data - Disconnect data
     */
    async handlePlayerDisconnect(clientId, data) {
        // Treat disconnect as leave
        await this.handlePlayerLeave(clientId, data);
    }
    
    /**
     * Handle start game request
     * @param {string} clientId - Client ID
     * @param {Object} data - Start game data
     * @returns {Object} Start result
     */
    async handleStartGame(clientId, data) {
        try {
            const { settings } = data;
            
            // Find player's room
            const player = this.findPlayer(clientId);
            if (!player) {
                return {
                    success: false,
                    error: 'NOT_IN_GAME',
                    message: 'Player is not in a game'
                };
            }
            
            const room = this.findPlayerRoom(player.id);
            if (!room) {
                return {
                    success: false,
                    error: 'ROOM_NOT_FOUND',
                    message: 'Game room not found'
                };
            }
            
            // Check if player can start game (first player only)
            const firstPlayer = Array.from(room.players.values())[0];
            if (firstPlayer.id !== player.id) {
                return {
                    success: false,
                    error: 'NOT_HOST',
                    message: 'Only the first player can start the game'
                };
            }
            
            // Update room settings
            if (settings) {
                Object.assign(room.settings, settings);
                room.physicsEngine.updateSettings(room.settings);
            }
            
            // Start game
            room.status = 'playing';
            room.isStarted = true;
            room.gameStartTime = Date.now();
            room.isPaused = false;
            
            // Initialize ball
            this.initializeBall(room);
            
            // Update metrics
            this.metrics.activeGames++;
            
            return {
                success: true,
                gameId: room.id,
                settings: room.settings,
                players: Array.from(room.players.values()),
                startTime: room.gameStartTime
            };
            
        } catch (error) {
            console.error(`Error handling start game:`, error);
            return {
                success: false,
                error: 'START_FAILED',
                message: 'Failed to start game'
            };
        }
    }
    
    /**
     * Handle pause game request
     * @param {string} clientId - Client ID
     * @param {Object} data - Pause data
     * @returns {Object} Pause result
     */
    async handlePauseGame(clientId, data) {
        try {
            const room = this.findPlayerRoomByClient(clientId);
            if (!room || !room.isStarted) {
                return {
                    success: false,
                    error: 'GAME_NOT_STARTED',
                    message: 'Game has not started'
                };
            }
            
            if (room.isPaused) {
                return {
                    success: false,
                    error: 'ALREADY_PAUSED',
                    message: 'Game is already paused'
                };
            }
            
            room.isPaused = true;
            room.status = 'paused';
            
            return {
                success: true,
                gameId: room.id,
                pausedBy: data.playerId,
                timestamp: Date.now()
            };
            
        } catch (error) {
            console.error(`Error handling pause game:`, error);
            return {
                success: false,
                error: 'PAUSE_FAILED',
                message: 'Failed to pause game'
            };
        }
    }
    
    /**
     * Handle resume game request
     * @param {string} clientId - Client ID
     * @param {Object} data - Resume data
     * @returns {Object} Resume result
     */
    async handleResumeGame(clientId, data) {
        try {
            const room = this.findPlayerRoomByClient(clientId);
            if (!room || !room.isStarted) {
                return {
                    success: false,
                    error: 'GAME_NOT_STARTED',
                    message: 'Game has not started'
                };
            }
            
            if (!room.isPaused) {
                return {
                    success: false,
                    error: 'NOT_PAUSED',
                    message: 'Game is not paused'
                };
            }
            
            room.isPaused = false;
            room.status = 'playing';
            
            return {
                success: true,
                gameId: room.id,
                resumedBy: data.playerId,
                timestamp: Date.now()
            };
            
        } catch (error) {
            console.error(`Error handling resume game:`, error);
            return {
                success: false,
                error: 'RESUME_FAILED',
                message: 'Failed to resume game'
            };
        }
    }
    
    /**
     * Handle player movement
     * @param {string} clientId - Client ID
     * @param {Object} data - Movement data
     */
    async handlePlayerMove(clientId, data) {
        try {
            const { playerId, position, velocity, inputSource } = data;
            
            const room = this.findPlayerRoom(playerId);
            if (!room || !room.isStarted || room.isPaused) {
                return;
            }
            
            const player = room.players.get(playerId);
            if (!player || player.type !== 'human') {
                return;
            }
            
            // Update player position
            player.position = position;
            player.velocity = velocity;
            player.state.inputSource = inputSource;
            player.state.lastMoveTime = Date.now();
            
            // Update game state
            room.gameState.players[playerId] = player;
            room.lastActivity = Date.now();
            
        } catch (error) {
            console.error(`Error handling player move:`, error);
        }
    }
    
    /**
     * Handle phone position update
     * @param {string} deviceId - Device ID
     * @param {Object} position - Position data
     */
    async handlePhonePosition(deviceId, position) {
        try {
            // Find player connected to this phone
            const connection = this.phoneInputManager.getConnection(deviceId);
            if (!connection) {
                return;
            }
            
            const room = this.findPlayerRoom(connection.playerId);
            if (!room || !room.isStarted || room.isPaused) {
                return;
            }
            
            const player = room.players.get(connection.playerId);
            if (!player) {
                return;
            }
            
            // Update player position from phone
            player.position = position.gamePosition.toObject();
            player.state.inputSource = 'phone';
            player.state.lastMoveTime = Date.now();
            
            // Update game state
            room.gameState.players[connection.playerId] = player;
            room.lastActivity = Date.now();
            
        } catch (error) {
            console.error(`Error handling phone position:`, error);
        }
    }
    
    /**
     * Handle phone button press
     * @param {string} deviceId - Device ID
     * @param {Object} data - Button data
     */
    async handlePhoneButton(deviceId, data) {
        try {
            const connection = this.phoneInputManager.getConnection(deviceId);
            if (!connection) {
                return;
            }
            
            const room = this.findPlayerRoom(connection.playerId);
            if (!room) {
                return;
            }
            
            // Handle button actions
            switch (data.action) {
                case 'press':
                    if (data.button === 'calibrate') {
                        // Start calibration
                        this.phoneInputManager.handlePhoneCalibration(deviceId, {
                            type: 'position'
                        });
                    }
                    break;
                    
                case 'release':
                    if (data.button === 'calibrate') {
                        // Complete calibration
                        this.phoneInputManager.completeCalibration(deviceId, true);
                    }
                    break;
            }
            
        } catch (error) {
            console.error(`Error handling phone button:`, error);
        }
    }
    
    /**
     * Handle game settings update
     * @param {string} clientId - Client ID
     * @param {Object} data - Settings data
     * @returns {Object} Update result
     */
    async handleGameSettings(clientId, data) {
        try {
            const room = this.findPlayerRoomByClient(clientId);
            if (!room) {
                return {
                    success: false,
                    error: 'NOT_IN_GAME',
                    message: 'Player is not in a game'
                };
            }
            
            // Check if player can update settings (first player only)
            const player = this.findPlayer(clientId);
            const firstPlayer = Array.from(room.players.values())[0];
            if (firstPlayer.id !== player.id) {
                return {
                    success: false,
                    error: 'NOT_HOST',
                    message: 'Only the first player can update settings'
                };
            }
            
            // Update room settings
            Object.assign(room.settings, data.settings);
            room.physicsEngine.updateSettings(room.settings);
            
            return {
                success: true,
                gameId: room.id,
                settings: room.settings
            };
            
        } catch (error) {
            console.error(`Error handling game settings:`, error);
            return {
                success: false,
                error: 'SETTINGS_UPDATE_FAILED',
                message: 'Failed to update settings'
            };
        }
    }
    
    /**
     * Main game loop
     */
    startGameLoop() {
        if (this.gameLoop) {
            return; // Already running
        }
        
        console.log('Starting game loop...');
        
        this.gameLoop = setInterval(() => {
            this.update();
        }, this.tickInterval);
        
        this.lastTickTime = Date.now();
    }
    
    /**
     * Stop game loop
     */
    stopGameLoop() {
        if (this.gameLoop) {
            clearInterval(this.gameLoop);
            this.gameLoop = null;
            console.log('Game loop stopped');
        }
    }
    
    /**
     * Update all active games
     */
    update() {
        const startTime = Date.now();
        
        try {
            // Update each active room
            for (const room of this.rooms.values()) {
                if (room.isStarted && !room.isPaused) {
                    this.updateRoom(room);
                }
            }
            
            // Update metrics
            this.tickNumber++;
            const tickTime = Date.now() - startTime;
            this.updateTickMetrics(tickTime);
            
        } catch (error) {
            console.error('Error in game loop:', error);
        }
    }
    
    /**
     * Update specific room
     * @param {Object} room - Room to update
     */
    updateRoom(room) {
        const deltaTime = this.tickInterval / 1000; // Convert to seconds
        
        // Update AI players
        const aiUpdates = room.aiManager.update(room.gameState, deltaTime);
        this.applyAIUpdates(room, aiUpdates);
        
        // Update physics
        room.gameState = room.physicsEngine.update(room.gameState, deltaTime);
        
        // Process game events
        this.processGameEvents(room);
        
        // Update game duration
        if (room.gameStartTime) {
            room.gameDuration = Date.now() - room.gameStartTime;
        }
        
        // Check win conditions
        this.checkWinConditions(room);
        
        // Update room activity
        room.lastActivity = Date.now();
    }
    
    /**
     * Apply AI updates to players
     * @param {Object} room - Room object
     * @param {Object} aiUpdates - AI updates
     */
    applyAIUpdates(room, aiUpdates) {
        for (const [playerId, update] of Object.entries(aiUpdates)) {
            const player = room.players.get(playerId);
            if (player && player.type === 'computer') {
                player.position = update.position;
                player.velocity = update.velocity;
                player.state.lastMoveTime = Date.now();
                
                // Update game state
                room.gameState.players[playerId] = player;
            }
        }
    }
    
    /**
     * Process game events
     * @param {Object} room - Room object
     */
    processGameEvents(room) {
        if (!room.gameState.events) {
            return;
        }
        
        // Process new events
        const newEvents = room.gameState.events.filter(
            event => event.timestamp > room.lastStateUpdate
        );
        
        for (const event of newEvents) {
            this.processGameEvent(room, event);
        }
        
        // Limit events history
        if (room.gameState.events.length > room.maxEvents) {
            room.gameState.events = room.gameState.events.slice(-room.maxEvents);
        }
        
        room.lastStateUpdate = Date.now();
    }
    
    /**
     * Process individual game event
     * @param {Object} room - Room object
     * @param {Object} event - Game event
     */
    processGameEvent(room, event) {
        switch (event.type) {
            case 'goal':
                this.handleGoalEvent(room, event);
                break;
            case 'collision':
                this.handleCollisionEvent(room, event);
                break;
        }
        
        // Add to room events
        room.events.push(event);
        
        // Limit room events
        if (room.events.length > room.maxEvents) {
            room.events.shift();
        }
    }
    
    /**
     * Handle goal event
     * @param {Object} room - Room object
     * @param {Object} event - Goal event
     */
    handleGoalEvent(room, event) {
        const { scoredAgainst } = event.data;
        
        // Update scores
        if (!room.gameState.scores) {
            room.gameState.scores = {};
        }
        
        // Find scoring player (opposite of scored against)
        const scoringPlayerId = this.getOppositePlayer(scoredAgainst, room.dimension);
        if (scoringPlayerId) {
            room.gameState.scores[scoringPlayerId] = 
                (room.gameState.scores[scoringPlayerId] || 0) + 1;
        }
        
        console.log(`Goal scored against ${scoredAgainst} in room ${room.id}`);
    }
    
    /**
     * Handle collision event
     * @param {Object} room - Room object
     * @param {Object} event - Collision event
     */
    handleCollisionEvent(room, event) {
        // Handle collision effects (sound, visual feedback, etc.)
        // This would be implemented based on game requirements
    }
    
    /**
     * Check win conditions
     * @param {Object} room - Room object
     */
    checkWinConditions(room) {
        if (!room.gameState.scores) {
            return;
        }
        
        const maxScore = room.settings.maxScore || 10;
        
        // Check if any player reached max score
        for (const [playerId, score] of Object.entries(room.gameState.scores)) {
            if (score >= maxScore) {
                this.endGame(room, playerId, 'score_limit');
                return;
            }
        }
        
        // Check time limit if applicable
        if (room.settings.gameMode === 'timed') {
            const timeLimit = room.settings.timeLimit || 300000; // 5 minutes default
            if (room.gameDuration > timeLimit) {
                const winner = this.getScoreLeader(room.gameState.scores);
                this.endGame(room, winner, 'time_limit');
            }
        }
    }
    
    /**
     * End game
     * @param {Object} room - Room object
     * @param {string} winner - Winning player ID
     * @param {string} reason - End reason
     */
    endGame(room, winner, reason) {
        room.status = 'ended';
        room.isStarted = false;
        room.winner = winner;
        room.endTime = Date.now();
        room.endReason = reason;
        
        // Update metrics
        this.metrics.activeGames--;
        
        console.log(`Game ended in room ${room.id}. Winner: ${winner}, Reason: ${reason}`);
        
        // Schedule room cleanup
        setTimeout(() => {
            this.cleanupRoom(room.id);
        }, 30000); // Clean up after 30 seconds
    }
    
    /**
     * Create initial game state
     * @param {string} dimension - Game dimension
     * @param {Object} settings - Game settings
     * @returns {Object} Initial game state
     */
    createInitialGameState(dimension, settings) {
        const dimensionCount = dimension === '2D' ? 2 : dimension === '3D' ? 3 : 4;
        
        return {
            gameId: this.generateRoomId(),
            dimension,
            status: 'waiting',
            timestamp: Date.now(),
            tickNumber: 0,
            
            settings: { ...this.settingsManager.getAllSettings(), ...settings },
            
            ball: {
                id: 'ball',
                position: VectorND.zero(dimensionCount).toObject(),
                velocity: VectorND.zero(dimensionCount).toObject(),
                radius: 0.2,
                lastHitBy: null,
                trail: []
            },
            
            players: {},
            scores: {},
            events: []
        };
    }
    
    /**
     * Create player object
     * @param {string} playerId - Player ID
     * @param {string} playerName - Player name
     * @param {string} preferredSide - Preferred side
     * @param {Object} room - Room object
     * @returns {Object} Player object
     */
    createPlayer(playerId, playerName, preferredSide, room) {
        const position = this.getPlayerStartPosition(playerId, room.dimension);
        
        return {
            id: playerId,
            name: playerName || `Player ${playerId}`,
            type: 'human',
            isLocal: true,
            
            position: position.toObject(),
            velocity: VectorND.zero(room.dimension === '2D' ? 2 : room.dimension === '3D' ? 3 : 4).toObject(),
            targetPosition: position.toObject(),
            
            paddle: {
                size: VectorND.fromObject(room.settings.paddles?.size || { x: 1, y: 1, z: 1 }),
                orientation: VectorND.zero(room.dimension === '2D' ? 2 : room.dimension === '3D' ? 3 : 4),
                color: this.getPlayerColor(playerId),
                meshId: `paddle_${playerId}`
            },
            
            state: {
                active: true,
                ready: true,
                connected: true,
                lastMoveTime: Date.now(),
                inputSource: 'keyboard'
            }
        };
    }
    
    /**
     * Get player start position
     * @param {string} playerId - Player ID
     * @param {string} dimension - Game dimension
     * @returns {VectorND} Start position
     */
    getPlayerStartPosition(playerId, dimension) {
        const positions = GAME_CONSTANTS.PLAYER_POSITIONS[dimension];
        const position = positions[playerId];
        
        if (!position) {
            return VectorND.zero(dimension === '2D' ? 2 : dimension === '3D' ? 3 : 4);
        }
        
        return VectorND.fromObject(position);
    }
    
    /**
     * Get player color
     * @param {string} playerId - Player ID
     * @returns {string} Player color
     */
    getPlayerColor(playerId) {
        const colors = {
            'P1': '#00ff00', // Green
            'P2': '#ff0000', // Red
            'P3': '#0000ff', // Blue
            'P4': '#ffff00', // Yellow
            'P5': '#ff00ff', // Magenta
            'P6': '#00ffff', // Cyan
            'P7': '#ffa500', // Orange
            'P8': '#800080'  // Purple
        };
        
        return colors[playerId] || '#ffffff';
    }
    
    /**
     * Initialize ball in room
     * @param {Object} room - Room object
     */
    initializeBall(room) {
        const dimensionCount = room.dimension === '2D' ? 2 : room.dimension === '3D' ? 3 : 4;
        
        // Random initial position
        const position = VectorND.zero(dimensionCount);
        position.set(0, (Math.random() - 0.5) * 2); // X
        position.set(1, (Math.random() - 0.5) * 2); // Y
        if (dimensionCount >= 3) {
            position.set(2, (Math.random() - 0.5) * 2); // Z
        }
        if (dimensionCount >= 4) {
            position.set(3, (Math.random() - 0.5) * 2); // W
        }
        
        // Random initial velocity
        const velocity = VectorND.zero(dimensionCount);
        const speed = room.settings.physics?.pointSpeed || 5.0;
        const angle = Math.random() * Math.PI * 2;
        
        velocity.set(0, Math.cos(angle) * speed);
        velocity.set(1, Math.sin(angle) * speed);
        if (dimensionCount >= 3) {
            velocity.set(2, (Math.random() - 0.5) * speed * 0.5);
        }
        if (dimensionCount >= 4) {
            velocity.set(3, (Math.random() - 0.5) * speed * 0.5);
        }
        
        room.gameState.ball.position = position.toObject();
        room.gameState.ball.velocity = velocity.toObject();
        room.gameState.ball.trail = [];
    }
    
    /**
     * Setup AI players for room
     * @param {Object} room - Room object
     */
    async setupAIPlayers(room) {
        const availableSides = this.getAvailableSides(room);
        const aiDifficulty = room.settings.ai?.difficulty || 'medium';
        
        for (const side of availableSides) {
            const aiPlayer = this.createAIPlayer(side, room, aiDifficulty);
            room.players.set(aiPlayer.id, aiPlayer);
            room.gameState.players[aiPlayer.id] = aiPlayer;
            
            // Create AI controller
            room.aiManager.createAIController(aiPlayer.id, aiDifficulty, aiPlayer);
        }
    }
    
    /**
     * Get available player sides in room
     * @param {Object} room - Room object
     * @returns {Array} Available side IDs
     */
    getAvailableSides(room) {
        const allSides = Object.keys(GAME_CONSTANTS.PLAYER_POSITIONS[room.dimension]);
        const takenSides = Array.from(room.players.keys());
        
        return allSides.filter(side => !takenSides.includes(side));
    }
    
    /**
     * Create AI player
     * @param {string} playerId - Player ID
     * @param {Object} room - Room object
     * @param {string} difficulty - AI difficulty
     * @returns {Object} AI player object
     */
    createAIPlayer(playerId, room, difficulty) {
        const player = this.createPlayer(playerId, `AI ${playerId}`, null, room);
        player.type = 'computer';
        player.isLocal = false;
        player.name = `AI (${difficulty})`;
        player.ai = {
            difficulty,
            reactionTime: 0.2,
            positionError: 0.08,
            maxSpeed: 8.0,
            predictionAccuracy: 0.8
        };
        
        return player;
    }
    
    /**
     * Validate player join request
     * @param {Object} room - Room object
     * @param {Object} data - Join data
     * @returns {Object} Validation result
     */
    validatePlayerJoin(room, data) {
        // Check if room is full
        if (room.players.size >= room.maxPlayers) {
            return {
                valid: false,
                error: 'ROOM_FULL',
                message: 'Game room is full'
            };
        }
        
        // Check if player ID is already taken
        if (room.players.has(data.playerId)) {
            return {
                valid: false,
                error: 'PLAYER_ID_TAKEN',
                message: 'Player ID is already taken'
            };
        }
        
        // Check if game has already started
        if (room.isStarted) {
            return {
                valid: false,
                error: 'GAME_STARTED',
                message: 'Game has already started'
            };
        }
        
        return { valid: true };
    }
    
    /**
     * Find available room for dimension
     * @param {string} dimension - Game dimension
     * @returns {Object|null} Available room or null
     */
    findAvailableRoom(dimension) {
        for (const room of this.rooms.values()) {
            if (room.dimension === dimension && 
                !room.isStarted && 
                room.players.size < room.maxPlayers) {
                return room;
            }
        }
        return null;
    }
    
    /**
     * Find player by client ID
     * @param {string} clientId - Client ID
     * @returns {Object|null} Player object or null
     */
    findPlayer(clientId) {
        for (const room of this.rooms.values()) {
            for (const player of room.players.values()) {
                if (player.socketId === clientId) {
                    return player;
                }
            }
        }
        return null;
    }
    
    /**
     * Find room containing player
     * @param {string} playerId - Player ID
     * @returns {Object|null} Room object or null
     */
    findPlayerRoom(playerId) {
        for (const room of this.rooms.values()) {
            if (room.players.has(playerId)) {
                return room;
            }
        }
        return null;
    }
    
    /**
     * Find room containing client
     * @param {string} clientId - Client ID
     * @returns {Object|null} Room object or null
     */
    findPlayerRoomByClient(clientId) {
        const player = this.findPlayer(clientId);
        return player ? this.findPlayerRoom(player.id) : null;
    }
    
    /**
     * Get opposite player for scoring
     * @param {string} playerId - Player ID
     * @param {string} dimension - Game dimension
     * @returns {string|null} Opposite player ID
     */
    getOppositePlayer(playerId, dimension) {
        const opposites = {
            '2D': { 'P1': 'P2', 'P2': 'P1', 'P3': 'P4', 'P4': 'P3' },
            '3D': { 'P1': 'P2', 'P2': 'P1', 'P3': 'P4', 'P4': 'P3', 'P5': 'P6', 'P6': 'P5' },
            '4D': { 'P1': 'P2', 'P2': 'P1', 'P3': 'P4', 'P4': 'P3', 'P5': 'P6', 'P6': 'P5', 'P7': 'P8', 'P8': 'P7' }
        };
        
        return opposites[dimension]?.[playerId] || null;
    }
    
    /**
     * Get score leader
     * @param {Object} scores - Scores object
     * @returns {string|null} Player ID with highest score
     */
    getScoreLeader(scores) {
        let leader = null;
        let highScore = -1;
        
        for (const [playerId, score] of Object.entries(scores)) {
            if (score > highScore) {
                highScore = score;
                leader = playerId;
            }
        }
        
        return leader;
    }
    
    /**
     * Update tick rate
     * @param {number} newTickRate - New tick rate in Hz
     */
    updateTickRate(newTickRate) {
        this.tickRate = newTickRate;
        this.tickInterval = 1000 / newTickRate;
        
        // Restart game loop with new rate
        if (this.gameLoop) {
            this.stopGameLoop();
            this.startGameLoop();
        }
    }
    
    /**
     * Handle dimension change
     * @param {string} newDimension - New dimension
     */
    handleDimensionChange(newDimension) {
        // This would handle global dimension changes
        // For now, just log the change
        console.log(`Dimension changed to ${newDimension}`);
    }
    
    /**
     * Update tick metrics
     * @param {number} tickTime - Time taken for this tick
     */
    updateTickMetrics(tickTime) {
        this.metrics.tickTimes.push(tickTime);
        
        if (this.metrics.tickTimes.length > 100) {
            this.metrics.tickTimes.shift();
        }
        
        this.metrics.maxTickTime = Math.max(this.metrics.maxTickTime, tickTime);
        this.metrics.averageTickTime = this.metrics.tickTimes.reduce((a, b) => a + b, 0) / 
                                       this.metrics.tickTimes.length;
    }
    
    /**
     * Clean up room
     * @param {string} roomId - Room ID to clean up
     */
    cleanupRoom(roomId) {
        const room = this.rooms.get(roomId);
        if (!room) {
            return;
        }
        
        // Remove all players
        for (const playerId of room.players.keys()) {
            room.players.delete(playerId);
            room.aiManager.removeAIController(playerId);
        }
        
        // Remove room
        this.rooms.delete(roomId);
        
        console.log(`Cleaned up room ${roomId}`);
    }
    
    /**
     * Generate room ID
     * @returns {string} Unique room ID
     */
    generateRoomId() {
        return crypto.randomBytes(8).toString('hex');
    }
    
    /**
     * Get server metrics
     * @returns {Object} Server metrics
     */
    getMetrics() {
        return {
            ...this.metrics,
            uptime: Date.now() - this.startTime,
            activeRooms: this.rooms.size,
            tickRate: this.tickRate,
            tickNumber: this.tickNumber
        };
    }
    
    /**
     * Get room information
     * @param {string} roomId - Room ID
     * @returns {Object|null} Room information
     */
    getRoomInfo(roomId) {
        const room = this.rooms.get(roomId);
        if (!room) {
            return null;
        }
        
        return {
            id: room.id,
            dimension: room.dimension,
            status: room.status,
            playerCount: room.players.size,
            maxPlayers: room.maxPlayers,
            gameDuration: room.gameDuration,
            settings: room.settings
        };
    }
    
    /**
     * Get all rooms information
     * @returns {Array} Array of room information
     */
    getAllRoomsInfo() {
        return Array.from(this.rooms.values()).map(room => this.getRoomInfo(room.id));
    }
    
    /**
     * Shutdown game server
     */
    shutdown() {
        console.log('Shutting down game server...');
        
        this.isShuttingDown = true;
        
        // Stop game loop
        this.stopGameLoop();
        
        // Clean up all rooms
        for (const roomId of this.rooms.keys()) {
            this.cleanupRoom(roomId);
        }
        
        // Shutdown subsystems
        this.phoneInputManager.shutdown();
        
        console.log('Game server shutdown complete');
    }
}

module.exports = GameServer;