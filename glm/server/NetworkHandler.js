/**
 * Network Handler
 * Manages Socket.io event protocols, message routing, and network optimization
 */

const GAME_CONSTANTS = require('../shared/constants');

class NetworkHandler {
    constructor(io, gameServer) {
        this.io = io;
        this.gameServer = gameServer;
        
        // Client sessions
        this.clientSessions = new Map();
        
        // Message queues
        this.messageQueues = new Map();
        
        // Network settings
        this.settings = {
            maxMessageSize: 1024 * 1024, // 1MB
            messageQueueSize: 100,
            compressionThreshold: 512, // bytes
            heartbeatInterval: 25000, // 25 seconds
            heartbeatTimeout: 60000, // 60 seconds
            reconnectAttempts: 5,
            reconnectDelay: 1000
        };
        
        // Rate limiting
        this.rateLimiters = new Map();
        
        // Message validation schemas
        this.schemas = this.createMessageSchemas();
        
        // Performance metrics
        this.metrics = {
            messagesReceived: 0,
            messagesSent: 0,
            bytesReceived: 0,
            bytesSent: 0,
            errors: 0,
            disconnections: 0,
            averageLatency: 0
        };
        
        // Delta compression
        this.deltaCompressor = new DeltaCompressor();
        
        // Setup Socket.io middleware
        this.setupMiddleware();
        
        // Setup event handlers
        this.setupEventHandlers();
        
        // Start metrics collection
        this.startMetricsCollection();
    }
    
    /**
     * Setup Socket.io middleware
     */
    setupMiddleware() {
        // Authentication middleware
        this.io.use((socket, next) => {
            const sessionId = socket.handshake.auth.sessionId;
            const clientId = socket.id;
            
            // Create client session
            this.clientSessions.set(clientId, {
                socketId: clientId,
                sessionId: sessionId || this.generateSessionId(),
                connectedAt: Date.now(),
                lastActivity: Date.now(),
                authenticated: true,
                playerId: null,
                gameId: null,
                phoneConnections: new Set()
            });
            
            next();
        });
        
        // Rate limiting middleware
        this.io.use((socket, next) => {
            const clientId = socket.id;
            const limiter = this.getRateLimiter(clientId);
            
            if (limiter.isRateLimited()) {
                next(new Error('Rate limit exceeded'));
                return;
            }
            
            limiter.recordRequest();
            next();
        });
    }
    
    /**
     * Setup Socket.io event handlers
     */
    setupEventHandlers() {
        this.io.on('connection', (socket) => {
            this.handleConnection(socket);
        });
    }
    
    /**
     * Handle new client connection
     * @param {Object} socket - Socket.io socket object
     */
    handleConnection(socket) {
        const clientId = socket.id;
        const session = this.clientSessions.get(clientId);
        
        console.log(`Client connected: ${clientId}`);
        
        // Setup client-specific event handlers
        this.setupClientEventHandlers(socket);
        
        // Send connection confirmation
        this.sendToClient(clientId, 'connected', {
            clientId,
            sessionId: session.sessionId,
            timestamp: Date.now()
        });
        
        // Start heartbeat
        this.startHeartbeat(socket);
    }
    
    /**
     * Setup event handlers for specific client
     * @param {Object} socket - Socket.io socket object
     */
    setupClientEventHandlers(socket) {
        const clientId = socket.id;
        
        // Game control events
        socket.on('playerJoin', (data) => this.handlePlayerJoin(clientId, data));
        socket.on('playerLeave', (data) => this.handlePlayerLeave(clientId, data));
        socket.on('startGame', (data) => this.handleStartGame(clientId, data));
        socket.on('pauseGame', (data) => this.handlePauseGame(clientId, data));
        socket.on('resumeGame', (data) => this.handleResumeGame(clientId, data));
        
        // Player input events
        socket.on('playerMove', (data) => this.handlePlayerMove(clientId, data));
        socket.on('playerMoveBatch', (data) => this.handlePlayerMoveBatch(clientId, data));
        
        // Phone input events
        socket.on('requestQRCode', (data) => this.handleRequestQRCode(clientId, data));
        socket.on('phoneConnect', (data) => this.handlePhoneConnect(clientId, data));
        socket.on('phonePosition', (data) => this.handlePhonePosition(clientId, data));
        socket.on('phoneCalibrate', (data) => this.handlePhoneCalibrate(clientId, data));
        socket.on('phoneButton', (data) => this.handlePhoneButton(clientId, data));
        
        // Settings events
        socket.on('gameSettings', (data) => this.handleGameSettings(clientId, data));
        socket.on('updateSettings', (data) => this.handleUpdateSettings(clientId, data));
        
        // System events
        socket.on('ping', (data) => this.handlePing(clientId, data));
        socket.on('clientError', (data) => this.handleClientError(clientId, data));
        
        // Disconnection
        socket.on('disconnect', (reason) => this.handleDisconnect(clientId, reason));
        socket.on('disconnecting', (reason) => this.handleDisconnecting(clientId, reason));
    }
    
    /**
     * Handle player join request
     * @param {string} clientId - Client ID
     * @param {Object} data - Join data
     */
    async handlePlayerJoin(clientId, data) {
        try {
            // Validate message
            const validation = this.validateMessage('playerJoin', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            // Update session
            const session = this.clientSessions.get(clientId);
            session.playerId = data.playerId;
            session.lastActivity = Date.now();
            
            // Forward to game server
            const result = await this.gameServer.handlePlayerJoin(clientId, data);
            
            // Send response
            this.sendToClient(clientId, 'playerJoined', result);
            
            // Broadcast to other players if successful
            if (result.success) {
                this.broadcastToGame(result.gameId, 'playerJoined', result, clientId);
            }
            
        } catch (error) {
            console.error(`Error handling player join from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to join game');
        }
    }
    
    /**
     * Handle player leave request
     * @param {string} clientId - Client ID
     * @param {Object} data - Leave data
     */
    async handlePlayerLeave(clientId, data) {
        try {
            const validation = this.validateMessage('playerLeave', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            const result = await this.gameServer.handlePlayerLeave(clientId, data);
            
            this.sendToClient(clientId, 'playerLeft', result);
            
            if (result.success) {
                this.broadcastToGame(result.gameId, 'playerLeft', result, clientId);
            }
            
        } catch (error) {
            console.error(`Error handling player leave from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to leave game');
        }
    }
    
    /**
     * Handle start game request
     * @param {string} clientId - Client ID
     * @param {Object} data - Start game data
     */
    async handleStartGame(clientId, data) {
        try {
            const validation = this.validateMessage('startGame', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            const result = await this.gameServer.handleStartGame(clientId, data);
            
            if (result.success) {
                this.broadcastToGame(result.gameId, 'gameStarted', result);
            } else {
                this.sendToClient(clientId, 'error', result);
            }
            
        } catch (error) {
            console.error(`Error handling start game from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to start game');
        }
    }
    
    /**
     * Handle pause game request
     * @param {string} clientId - Client ID
     * @param {Object} data - Pause data
     */
    async handlePauseGame(clientId, data) {
        try {
            const validation = this.validateMessage('pauseGame', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            const result = await this.gameServer.handlePauseGame(clientId, data);
            
            if (result.success) {
                this.broadcastToGame(result.gameId, 'gamePaused', result);
            }
            
        } catch (error) {
            console.error(`Error handling pause game from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to pause game');
        }
    }
    
    /**
     * Handle resume game request
     * @param {string} clientId - Client ID
     * @param {Object} data - Resume data
     */
    async handleResumeGame(clientId, data) {
        try {
            const validation = this.validateMessage('resumeGame', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            const result = await this.gameServer.handleResumeGame(clientId, data);
            
            if (result.success) {
                this.broadcastToGame(result.gameId, 'gameResumed', result);
            }
            
        } catch (error) {
            console.error(`Error handling resume game from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to resume game');
        }
    }
    
    /**
     * Handle player movement
     * @param {string} clientId - Client ID
     * @param {Object} data - Movement data
     */
    async handlePlayerMove(clientId, data) {
        try {
            const validation = this.validateMessage('playerMove', data);
            if (!validation.valid) {
                return; // Silently drop invalid move messages
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            // Forward to game server
            await this.gameServer.handlePlayerMove(clientId, data);
            
        } catch (error) {
            console.error(`Error handling player move from ${clientId}:`, error);
        }
    }
    
    /**
     * Handle batched player movements
     * @param {string} clientId - Client ID
     * @param {Object} data - Batch movement data
     */
    async handlePlayerMoveBatch(clientId, data) {
        try {
            const validation = this.validateMessage('playerMoveBatch', data);
            if (!validation.valid) {
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            // Process each move in batch
            for (const move of data.moves) {
                await this.gameServer.handlePlayerMove(clientId, move);
            }
            
        } catch (error) {
            console.error(`Error handling player move batch from ${clientId}:`, error);
        }
    }
    
    /**
     * Handle QR code request
     * @param {string} clientId - Client ID
     * @param {Object} data - QR code request data
     */
    async handleRequestQRCode(clientId, data) {
        try {
            const validation = this.validateMessage('requestQRCode', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            // Generate QR code through phone input manager
            const qrData = this.gameServer.phoneInputManager.generateQRCode(
                data.playerId,
                session.gameId
            );
            
            this.sendToClient(clientId, 'qrCodeGenerated', qrData);
            
        } catch (error) {
            console.error(`Error handling QR code request from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to generate QR code');
        }
    }
    
    /**
     * Handle phone connection
     * @param {string} clientId - Client ID
     * @param {Object} data - Phone connection data
     */
    async handlePhoneConnect(clientId, data) {
        try {
            const validation = this.validateMessage('phoneConnect', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            // Handle phone connection through phone input manager
            const result = this.gameServer.phoneInputManager.handlePhoneConnect(data);
            
            if (result.success) {
                session.phoneConnections.add(result.connectionId);
                this.sendToClient(clientId, 'phoneConnected', result);
                
                // Notify the player who requested the connection
                const playerSession = this.findSessionByPlayerId(result.playerId);
                if (playerSession) {
                    this.sendToClient(playerSession.socketId, 'phoneConnected', result);
                }
            } else {
                this.sendError(clientId, 'PHONE_CONNECTION_ERROR', result.message);
            }
            
        } catch (error) {
            console.error(`Error handling phone connect from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to connect phone');
        }
    }
    
    /**
     * Handle phone position update
     * @param {string} clientId - Client ID
     * @param {Object} data - Phone position data
     */
    async handlePhonePosition(clientId, data) {
        try {
            const validation = this.validateMessage('phonePosition', data);
            if (!validation.valid) {
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            // Process phone position through phone input manager
            const result = this.gameServer.phoneInputManager.handlePhonePosition(
                data.deviceId,
                data
            );
            
            if (result.success) {
                // Forward position to game server
                await this.gameServer.handlePhonePosition(data.deviceId, result.position);
            }
            
        } catch (error) {
            console.error(`Error handling phone position from ${clientId}:`, error);
        }
    }
    
    /**
     * Handle phone calibration
     * @param {string} clientId - Client ID
     * @param {Object} data - Calibration data
     */
    async handlePhoneCalibrate(clientId, data) {
        try {
            const validation = this.validateMessage('phoneCalibrate', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            const result = this.gameServer.phoneInputManager.handlePhoneCalibration(
                data.deviceId,
                data
            );
            
            this.sendToClient(clientId, 'phoneCalibrated', result);
            
        } catch (error) {
            console.error(`Error handling phone calibrate from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to calibrate phone');
        }
    }
    
    /**
     * Handle phone button press
     * @param {string} clientId - Client ID
     * @param {Object} data - Button data
     */
    async handlePhoneButton(clientId, data) {
        try {
            const validation = this.validateMessage('phoneButton', data);
            if (!validation.valid) {
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            // Handle button action
            await this.gameServer.handlePhoneButton(data.deviceId, data);
            
        } catch (error) {
            console.error(`Error handling phone button from ${clientId}:`, error);
        }
    }
    
    /**
     * Handle game settings update
     * @param {string} clientId - Client ID
     * @param {Object} data - Settings data
     */
    async handleGameSettings(clientId, data) {
        try {
            const validation = this.validateMessage('gameSettings', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            const result = await this.gameServer.handleGameSettings(clientId, data);
            
            if (result.success) {
                this.broadcastToGame(result.gameId, 'gameSettingsUpdated', result);
            } else {
                this.sendToClient(clientId, 'error', result);
            }
            
        } catch (error) {
            console.error(`Error handling game settings from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to update settings');
        }
    }
    
    /**
     * Handle settings update
     * @param {string} clientId - Client ID
     * @param {Object} data - Settings data
     */
    async handleUpdateSettings(clientId, data) {
        try {
            const validation = this.validateMessage('updateSettings', data);
            if (!validation.valid) {
                this.sendError(clientId, 'VALIDATION_ERROR', validation.error);
                return;
            }
            
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            const result = await this.gameServer.settingsManager.setSetting(
                data.path,
                data.value,
                'user'
            );
            
            this.sendToClient(clientId, 'settingsUpdated', result);
            
        } catch (error) {
            console.error(`Error handling update settings from ${clientId}:`, error);
            this.sendError(clientId, 'SERVER_ERROR', 'Failed to update settings');
        }
    }
    
    /**
     * Handle ping request
     * @param {string} clientId - Client ID
     * @param {Object} data - Ping data
     */
    handlePing(clientId, data) {
        try {
            const session = this.clientSessions.get(clientId);
            session.lastActivity = Date.now();
            
            // Calculate latency
            const latency = Date.now() - data.timestamp;
            
            // Update session latency
            if (!session.latencyHistory) {
                session.latencyHistory = [];
            }
            session.latencyHistory.push(latency);
            
            if (session.latencyHistory.length > 10) {
                session.latencyHistory.shift();
            }
            
            // Send pong response
            this.sendToClient(clientId, 'pong', {
                originalTimestamp: data.timestamp,
                serverTimestamp: Date.now(),
                latency
            });
            
        } catch (error) {
            console.error(`Error handling ping from ${clientId}:`, error);
        }
    }
    
    /**
     * Handle client error report
     * @param {string} clientId - Client ID
     * @param {Object} data - Error data
     */
    handleClientError(clientId, data) {
        console.error(`Client error from ${clientId}:`, data);
        this.metrics.errors++;
        
        // Acknowledge error receipt
        this.sendToClient(clientId, 'errorAcknowledged', {
            errorId: data.errorId || Date.now()
        });
    }
    
    /**
     * Handle client disconnection
     * @param {string} clientId - Client ID
     * @param {string} reason - Disconnection reason
     */
    handleDisconnect(clientId, reason) {
        console.log(`Client disconnected: ${clientId}, reason: ${reason}`);
        
        const session = this.clientSessions.get(clientId);
        if (!session) return;
        
        // Notify game server
        if (session.playerId && session.gameId) {
            this.gameServer.handlePlayerDisconnect(clientId, {
                playerId: session.playerId,
                gameId: session.gameId,
                reason
            });
        }
        
        // Clean up phone connections
        for (const deviceId of session.phoneConnections) {
            this.gameServer.phoneInputManager.handlePhoneDisconnect(deviceId, 'client_disconnect');
        }
        
        // Clean up session
        this.clientSessions.delete(clientId);
        this.rateLimiters.delete(clientId);
        this.messageQueues.delete(clientId);
        
        this.metrics.disconnections++;
    }
    
    /**
     * Handle client disconnection in progress
     * @param {string} clientId - Client ID
     * @param {string} reason - Disconnection reason
     */
    handleDisconnecting(clientId, reason) {
        // Similar to handleDisconnect but called during disconnection process
        this.handleDisconnect(clientId, reason);
    }
    
    /**
     * Send message to specific client
     * @param {string} clientId - Client ID
     * @param {string} event - Event name
     * @param {*} data - Message data
     */
    sendToClient(clientId, event, data) {
        try {
            const socket = this.io.sockets.sockets.get(clientId);
            if (!socket) return;
            
            // Apply compression if needed
            const message = this.compressMessageIfNeeded(event, data);
            
            socket.emit(event, message);
            
            // Update metrics
            this.metrics.messagesSent++;
            this.metrics.bytesSent += JSON.stringify(message).length;
            
        } catch (error) {
            console.error(`Error sending message to ${clientId}:`, error);
            this.metrics.errors++;
        }
    }
    
    /**
     * Broadcast message to all clients in game
     * @param {string} gameId - Game ID
     * @param {string} event - Event name
     * @param {*} data - Message data
     * @param {string} excludeClientId - Client ID to exclude (optional)
     */
    broadcastToGame(gameId, event, data, excludeClientId = null) {
        try {
            // Find all clients in the game
            const gameClients = this.findClientsInGame(gameId);
            
            for (const clientId of gameClients) {
                if (clientId !== excludeClientId) {
                    this.sendToClient(clientId, event, data);
                }
            }
            
        } catch (error) {
            console.error(`Error broadcasting to game ${gameId}:`, error);
            this.metrics.errors++;
        }
    }
    
    /**
     * Send game state update with delta compression
     * @param {string} gameId - Game ID
     * @param {Object} gameState - Current game state
     * @param {number} tickNumber - Current tick number
     */
    sendGameStateUpdate(gameId, gameState, tickNumber) {
        try {
            const gameClients = this.findClientsInGame(gameId);
            
            for (const clientId of gameClients) {
                const session = this.clientSessions.get(clientId);
                if (!session) continue;
                
                // Apply delta compression
                const compressedState = this.deltaCompressor.compress(
                    session.lastGameState,
                    gameState,
                    tickNumber
                );
                
                // Send update
                this.sendToClient(clientId, 'gameStateDelta', compressedState);
                
                // Store for next delta compression
                session.lastGameState = gameState;
                session.lastTickNumber = tickNumber;
            }
            
        } catch (error) {
            console.error(`Error sending game state update:`, error);
            this.metrics.errors++;
        }
    }
    
    /**
     * Send full game state (for resync)
     * @param {string} gameId - Game ID
     * @param {Object} gameState - Game state
     */
    sendFullGameState(gameId, gameState) {
        const message = {
            type: 'full',
            state: gameState,
            timestamp: Date.now()
        };
        
        this.broadcastToGame(gameId, 'gameState', message);
    }
    
    /**
     * Send error message to client
     * @param {string} clientId - Client ID
     * @param {string} code - Error code
     * @param {string} message - Error message
     */
    sendError(clientId, code, message) {
        this.sendToClient(clientId, 'error', {
            code,
            message,
            timestamp: Date.now()
        });
    }
    
    /**
     * Validate message against schema
     * @param {string} messageType - Message type
     * @param {*} data - Message data
     * @returns {Object} Validation result
     */
    validateMessage(messageType, data) {
        const schema = this.schemas[messageType];
        if (!schema) {
            return { valid: false, error: 'Unknown message type' };
        }
        
        return this.validateAgainstSchema(data, schema);
    }
    
    /**
     * Validate data against schema
     * @param {*} data - Data to validate
     * @param {Object} schema - Validation schema
     * @returns {Object} Validation result
     */
    validateAgainstSchema(data, schema) {
        // Basic validation - in production, use a proper validation library
        if (schema.required) {
            for (const field of schema.required) {
                if (!(field in data)) {
                    return { valid: false, error: `Missing required field: ${field}` };
                }
            }
        }
        
        if (schema.properties) {
            for (const [field, rules] of Object.entries(schema.properties)) {
                if (field in data) {
                    const value = data[field];
                    
                    if (rules.type === 'string' && typeof value !== 'string') {
                        return { valid: false, error: `${field} must be a string` };
                    }
                    
                    if (rules.type === 'number' && typeof value !== 'number') {
                        return { valid: false, error: `${field} must be a number` };
                    }
                    
                    if (rules.type === 'boolean' && typeof value !== 'boolean') {
                        return { valid: false, error: `${field} must be a boolean` };
                    }
                    
                    if (rules.type === 'object' && typeof value !== 'object') {
                        return { valid: false, error: `${field} must be an object` };
                    }
                    
                    if (rules.min !== undefined && value < rules.min) {
                        return { valid: false, error: `${field} must be at least ${rules.min}` };
                    }
                    
                    if (rules.max !== undefined && value > rules.max) {
                        return { valid: false, error: `${field} must be at most ${rules.max}` };
                    }
                }
            }
        }
        
        return { valid: true };
    }
    
    /**
     * Compress message if needed
     * @param {string} event - Event name
     * @param {*} data - Message data
     * @returns {*} Compressed or original message
     */
    compressMessageIfNeeded(event, data) {
        const messageSize = JSON.stringify(data).length;
        
        if (messageSize > this.settings.compressionThreshold) {
            return {
                compressed: true,
                data: this.compressData(data)
            };
        }
        
        return data;
    }
    
    /**
     * Compress data (simplified)
     * @param {*} data - Data to compress
     * @returns {*} Compressed data
     */
    compressData(data) {
        // In production, use proper compression like gzip
        return JSON.stringify(data);
    }
    
    /**
     * Get rate limiter for client
     * @param {string} clientId - Client ID
     * @returns {Object} Rate limiter
     */
    getRateLimiter(clientId) {
        if (!this.rateLimiters.has(clientId)) {
            this.rateLimiters.set(clientId, new RateLimiter(100, 60000)); // 100 requests per minute
        }
        return this.rateLimiters.get(clientId);
    }
    
    /**
     * Find session by player ID
     * @param {string} playerId - Player ID
     * @returns {Object|null} Session object
     */
    findSessionByPlayerId(playerId) {
        for (const session of this.clientSessions.values()) {
            if (session.playerId === playerId) {
                return session;
            }
        }
        return null;
    }
    
    /**
     * Find clients in specific game
     * @param {string} gameId - Game ID
     * @returns {Array} Array of client IDs
     */
    findClientsInGame(gameId) {
        const clients = [];
        for (const [clientId, session] of this.clientSessions.entries()) {
            if (session.gameId === gameId) {
                clients.push(clientId);
            }
        }
        return clients;
    }
    
    /**
     * Start heartbeat for client
     * @param {Object} socket - Socket.io socket object
     */
    startHeartbeat(socket) {
        const clientId = socket.id;
        
        const heartbeatInterval = setInterval(() => {
            const session = this.clientSessions.get(clientId);
            if (!session) {
                clearInterval(heartbeatInterval);
                return;
            }
            
            // Check if client is still responsive
            const timeSinceLastActivity = Date.now() - session.lastActivity;
            if (timeSinceLastActivity > this.settings.heartbeatTimeout) {
                socket.disconnect(true);
                clearInterval(heartbeatInterval);
                return;
            }
            
            // Send ping
            socket.emit('ping', { timestamp: Date.now() });
            
        }, this.settings.heartbeatInterval);
        
        // Store interval reference for cleanup
        socket.heartbeatInterval = heartbeatInterval;
    }
    
    /**
     * Create message validation schemas
     * @returns {Object} Message schemas
     */
    createMessageSchemas() {
        return {
            playerJoin: {
                required: ['playerId', 'dimension'],
                properties: {
                    playerId: { type: 'string' },
                    playerName: { type: 'string' },
                    dimension: { type: 'string' },
                    preferredSide: { type: 'string' }
                }
            },
            
            playerLeave: {
                required: ['playerId'],
                properties: {
                    playerId: { type: 'string' },
                    reason: { type: 'string' }
                }
            },
            
            startGame: {
                required: ['settings'],
                properties: {
                    settings: { type: 'object' }
                }
            },
            
            playerMove: {
                required: ['playerId', 'position'],
                properties: {
                    playerId: { type: 'string' },
                    position: { type: 'object' },
                    velocity: { type: 'object' },
                    inputSource: { type: 'string' },
                    sequence: { type: 'number' }
                }
            },
            
            phoneConnect: {
                required: ['qrToken', 'deviceId'],
                properties: {
                    qrToken: { type: 'string' },
                    deviceId: { type: 'string' },
                    deviceInfo: { type: 'object' }
                }
            },
            
            phonePosition: {
                required: ['deviceId', 'position'],
                properties: {
                    deviceId: { type: 'string' },
                    position: { type: 'object' },
                    orientation: { type: 'object' },
                    confidence: { type: 'number' }
                }
            }
        };
    }
    
    /**
     * Start metrics collection
     */
    startMetricsCollection() {
        setInterval(() => {
            this.updateMetrics();
        }, 5000); // Every 5 seconds
    }
    
    /**
     * Update performance metrics
     */
    updateMetrics() {
        // Calculate average latency
        let totalLatency = 0;
        let latencyCount = 0;
        
        for (const session of this.clientSessions.values()) {
            if (session.latencyHistory && session.latencyHistory.length > 0) {
                const avgLatency = session.latencyHistory.reduce((a, b) => a + b, 0) / 
                                 session.latencyHistory.length;
                totalLatency += avgLatency;
                latencyCount++;
            }
        }
        
        this.metrics.averageLatency = latencyCount > 0 ? totalLatency / latencyCount : 0;
    }
    
    /**
     * Get network metrics
     * @returns {Object} Network metrics
     */
    getMetrics() {
        return {
            ...this.metrics,
            activeConnections: this.clientSessions.size,
            rateLimitedClients: Array.from(this.rateLimiters.values())
                .filter(limiter => limiter.isRateLimited()).length
        };
    }
    
    /**
     * Generate session ID
     * @returns {string} Session ID
     */
    generateSessionId() {
        return Math.random().toString(36).substr(2, 9);
    }
    
    /**
     * Shutdown network handler
     */
    shutdown() {
        // Disconnect all clients
        for (const [clientId, session] of this.clientSessions.entries()) {
            const socket = this.io.sockets.sockets.get(clientId);
            if (socket) {
                socket.disconnect(true);
            }
        }
        
        // Clear data
        this.clientSessions.clear();
        this.rateLimiters.clear();
        this.messageQueues.clear();
    }
}

/**
 * Rate Limiter
 */
class RateLimiter {
    constructor(maxRequests, windowMs) {
        this.maxRequests = maxRequests;
        this.windowMs = windowMs;
        this.requests = [];
    }
    
    recordRequest() {
        const now = Date.now();
        this.requests.push(now);
        
        // Remove old requests outside the window
        this.requests = this.requests.filter(timestamp => 
            now - timestamp < this.windowMs
        );
    }
    
    isRateLimited() {
        return this.requests.length >= this.maxRequests;
    }
}

/**
 * Delta Compressor
 */
class DeltaCompressor {
    constructor() {
        this.lastStates = new Map();
    }
    
    compress(lastState, currentState, tickNumber) {
        if (!lastState) {
            // Send full state if no previous state
            return {
                type: 'full',
                state: currentState,
                tickNumber,
                timestamp: Date.now()
            };
        }
        
        // Calculate delta
        const delta = this.calculateDelta(lastState, currentState);
        
        // Check if delta is small enough to be worth it
        const deltaSize = JSON.stringify(delta).length;
        const fullSize = JSON.stringify(currentState).length;
        
        if (deltaSize < fullSize * 0.8) {
            return {
                type: 'delta',
                tickNumber,
                previousTick: this.lastStates.get('tickNumber'),
                changes: delta,
                timestamp: Date.now()
            };
        } else {
            // Send full state if delta is too large
            return {
                type: 'full',
                state: currentState,
                tickNumber,
                timestamp: Date.now()
            };
        }
    }
    
    calculateDelta(lastState, currentState) {
        const delta = {};
        
        // Ball changes
        if (this.hasChanged(lastState.ball, currentState.ball)) {
            delta.ball = this.getObjectDelta(lastState.ball, currentState.ball);
        }
        
        // Player changes
        if (currentState.players) {
            delta.players = {};
            
            for (const [playerId, currentPlayer] of Object.entries(currentState.players)) {
                const lastPlayer = lastState.players?.[playerId];
                
                if (this.hasChanged(lastPlayer, currentPlayer)) {
                    delta.players[playerId] = this.getObjectDelta(lastPlayer, currentPlayer);
                }
            }
        }
        
        // Score changes
        if (this.hasChanged(lastState.scores, currentState.scores)) {
            delta.scores = currentState.scores;
        }
        
        // Game status changes
        if (lastState.status !== currentState.status) {
            delta.status = currentState.status;
        }
        
        return delta;
    }
    
    hasChanged(obj1, obj2) {
        if (!obj1 || !obj2) return true;
        
        return JSON.stringify(obj1) !== JSON.stringify(obj2);
    }
    
    getObjectDelta(obj1, obj2) {
        const delta = {};
        
        for (const [key, value] of Object.entries(obj2)) {
            if (obj1[key] !== value) {
                delta[key] = value;
            }
        }
        
        return delta;
    }
}

module.exports = NetworkHandler;