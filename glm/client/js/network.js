// Enhanced network communication using Socket.io with error handling and reconnection
class Network {
    constructor() {
        this.socket = null;
        this.connected = false;
        this.connecting = false;
        this.reconnecting = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000; // Start with 1 second
        this.maxReconnectDelay = 30000; // Max 30 seconds
        
        // Connection state
        this.connectionState = 'disconnected'; // disconnected, connecting, connected, reconnecting
        this.lastConnectionTime = 0;
        this.lastPingTime = 0;
        this.latency = 0;
        
        // Message queuing for offline mode
        this.messageQueue = [];
        this.maxQueueSize = 100;
        
        // Event callbacks
        this.callbacks = {};
        
        // Network statistics
        this.stats = {
            messagesSent: 0,
            messagesReceived: 0,
            connectionAttempts: 0,
            totalReconnects: 0,
            averageLatency: 0,
            latencyHistory: []
        };
        
        // Configuration
        this.config = {
            autoReconnect: true,
            reconnectBackoffMultiplier: 2,
            pingInterval: 5000, // Ping every 5 seconds
            timeout: 10000, // Connection timeout
            enableLogging: true
        };
        
        this.init();
    }
    
    init() {
        this.connect();
        this.startPingInterval();
        
        console.log('Enhanced network client initialized');
    }
    
    connect() {
        if (this.connected || this.connecting) {
            return;
        }
        
        this.connecting = true;
        this.connectionState = 'connecting';
        this.stats.connectionAttempts++;
        
        try {
            // Create socket connection with configuration
            this.socket = io({
                timeout: this.config.timeout,
                forceNew: true,
                reconnection: false, // We'll handle reconnection ourselves
                transports: ['websocket', 'polling'] // Try websocket first, fallback to polling
            });
            
            this.setupSocketEvents();
            this.emit('connecting', { timestamp: Date.now() });
            
        } catch (error) {
            this.handleConnectionError(error);
        }
    }
    
    setupSocketEvents() {
        // Connection events
        this.socket.on('connect', () => {
            this.handleConnectionSuccess();
        });
        
        this.socket.on('disconnect', (reason) => {
            this.handleDisconnection(reason);
        });
        
        this.socket.on('connect_error', (error) => {
            this.handleConnectionError(error);
        });
        
        // Game events
        this.socket.on(GAME_CONSTANTS.NETWORK_EVENTS.GAME_STATE, (data) => {
            this.handleMessage('gameState', data);
        });
        
        this.socket.on(GAME_CONSTANTS.NETWORK_EVENTS.PLAYER_JOINED, (data) => {
            this.handleMessage('playerJoined', data);
        });
        
        this.socket.on(GAME_CONSTANTS.NETWORK_EVENTS.PLAYER_LEFT, (data) => {
            this.handleMessage('playerLeft', data);
        });
        
        this.socket.on(GAME_CONSTANTS.NETWORK_EVENTS.GAME_STARTED, (data) => {
            this.handleMessage('gameStarted', data);
        });
        
        this.socket.on(GAME_CONSTANTS.NETWORK_EVENTS.GAME_ENDED, (data) => {
            this.handleMessage('gameEnded', data);
        });
        
        this.socket.on(GAME_CONSTANTS.NETWORK_EVENTS.PONG, (data) => {
            this.handlePong(data);
        });
        
        // Error handling
        this.socket.on('error', (error) => {
            this.handleSocketError(error);
        });
    }
    
    handleConnectionSuccess() {
        this.connected = true;
        this.connecting = false;
        this.reconnecting = false;
        this.connectionState = 'connected';
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;
        this.lastConnectionTime = Date.now();
        
        this.stats.totalReconnects++;
        
        // Send queued messages
        this.flushMessageQueue();
        
        this.emit('connected', {
            timestamp: Date.now(),
            reconnectAttempts: this.reconnectAttempts
        });
        
        this.log('Connected to server successfully');
    }
    
    handleDisconnection(reason) {
        this.connected = false;
        this.connecting = false;
        this.connectionState = 'disconnected';
        
        this.emit('disconnected', {
            reason: reason,
            timestamp: Date.now()
        });
        
        this.log(`Disconnected from server: ${reason}`);
        
        // Attempt to reconnect if enabled and not intentional
        if (this.config.autoReconnect && reason !== 'io client disconnect') {
            this.attemptReconnect();
        }
    }
    
    handleConnectionError(error) {
        this.connecting = false;
        this.connectionState = 'disconnected';
        
        this.emit('connectionError', {
            error: error.message || error,
            timestamp: Date.now()
        });
        
        this.log(`Connection error: ${error.message || error}`);
        
        // Attempt to reconnect if enabled
        if (this.config.autoReconnect) {
            this.attemptReconnect();
        }
    }
    
    handleSocketError(error) {
        this.emit('socketError', {
            error: error.message || error,
            timestamp: Date.now()
        });
        
        this.log(`Socket error: ${error.message || error}`);
    }
    
    attemptReconnect() {
        if (this.reconnecting || this.reconnectAttempts >= this.maxReconnectAttempts) {
            if (this.reconnectAttempts >= this.maxReconnectAttempts) {
                this.emit('reconnectFailed', {
                    attempts: this.reconnectAttempts,
                    timestamp: Date.now()
                });
                this.log('Failed to reconnect after maximum attempts');
            }
            return;
        }
        
        this.reconnecting = true;
        this.connectionState = 'reconnecting';
        this.reconnectAttempts++;
        
        this.emit('reconnecting', {
            attempt: this.reconnectAttempts,
            maxAttempts: this.maxReconnectAttempts,
            delay: this.reconnectDelay,
            timestamp: Date.now()
        });
        
        this.log(`Reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${this.reconnectDelay}ms`);
        
        setTimeout(() => {
            this.reconnectDelay = Math.min(
                this.reconnectDelay * this.config.reconnectBackoffMultiplier,
                this.maxReconnectDelay
            );
            this.reconnecting = false;
            this.connect();
        }, this.reconnectDelay);
    }
    
    handleMessage(event, data) {
        this.stats.messagesReceived++;
        
        // Validate message data
        if (!this.validateMessage(data)) {
            this.log(`Invalid message received for event ${event}`);
            return;
        }
        
        this.emit(event, data);
    }
    
    validateMessage(data) {
        // Basic validation - can be extended
        return data !== null && data !== undefined;
    }
    
    // Game-related methods with error handling
    sendPlayerJoin(data) {
        if (!this.validateSendData('playerJoin', data)) return;
        
        const message = {
            playerId: data.player,
            dimension: data.dimension,
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.PLAYER_JOIN, message);
    }
    
    sendPlayerMove(data) {
        if (!this.validateSendData('playerMove', data)) return;
        
        const message = {
            playerId: data.playerId || 'current',
            position: {
                x: data.x || 0,
                y: data.y || 0,
                z: data.z || 0
            },
            source: data.source || 'unknown',
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.PLAYER_MOVE, message);
    }
    
    sendGameSettings(settings) {
        if (!this.validateSendData('gameSettings', settings)) return;
        
        const message = {
            settings: settings,
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.GAME_SETTINGS, message);
    }
    
    sendStartGame() {
        const message = {
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.START_GAME, message);
    }
    
    sendPauseGame() {
        const message = {
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.PAUSE_GAME, message);
    }
    
    sendResumeGame() {
        const message = {
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.RESUME_GAME, message);
    }
    
    sendLeaveGame() {
        const message = {
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.LEAVE_GAME, message);
    }
    
    // Phone connection methods
    sendPhoneConnect(qrData) {
        if (!this.validateSendData('phoneConnect', qrData)) return;
        
        const message = {
            qrData: qrData,
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.PHONE_CONNECT, message);
    }
    
    sendPhonePosition(position) {
        if (!this.validateSendData('phonePosition', position)) return;
        
        const message = {
            position: position,
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.PHONE_POSITION, message);
    }
    
    sendPhoneCalibrate() {
        const message = {
            timestamp: Date.now()
        };
        
        this.send(GAME_CONSTANTS.NETWORK_EVENTS.PHONE_CALIBRATE, message);
    }
    
    // Generic send method with queuing
    send(event, data) {
        const message = {
            event: event,
            data: data,
            timestamp: Date.now()
        };
        
        if (this.connected) {
            try {
                this.socket.emit(event, data);
                this.stats.messagesSent++;
                this.log(`Sent message: ${event}`);
            } catch (error) {
                this.log(`Failed to send message ${event}: ${error.message}`);
                this.queueMessage(message);
            }
        } else {
            this.queueMessage(message);
            this.log(`Queued message: ${event} (not connected)`);
        }
    }
    
    queueMessage(message) {
        if (this.messageQueue.length >= this.maxQueueSize) {
            // Remove oldest message
            this.messageQueue.shift();
            this.log('Message queue full, removed oldest message');
        }
        
        this.messageQueue.push(message);
    }
    
    flushMessageQueue() {
        while (this.messageQueue.length > 0 && this.connected) {
            const message = this.messageQueue.shift();
            try {
                this.socket.emit(message.event, message.data);
                this.stats.messagesSent++;
            } catch (error) {
                this.log(`Failed to send queued message: ${error.message}`);
                // Put it back in the queue if it failed
                this.messageQueue.unshift(message);
                break;
            }
        }
        
        if (this.messageQueue.length > 0) {
            this.log(`${this.messageQueue.length} messages remain in queue`);
        }
    }
    
    validateSendData(type, data) {
        if (!data) {
            this.log(`Cannot send ${type}: no data provided`);
            return false;
        }
        
        // Add specific validation for different message types
        switch (type) {
            case 'playerMove':
                if (typeof data.x !== 'number' || typeof data.y !== 'number') {
                    this.log(`Invalid playerMove data: missing x or y coordinates`);
                    return false;
                }
                break;
            case 'gameSettings':
                if (typeof data !== 'object') {
                    this.log(`Invalid gameSettings data: not an object`);
                    return false;
                }
                break;
        }
        
        return true;
    }
    
    // Ping functionality
    startPingInterval() {
        setInterval(() => {
            if (this.connected) {
                this.ping();
            }
        }, this.config.pingInterval);
    }
    
    ping() {
        if (!this.connected) return;
        
        this.lastPingTime = Date.now();
        
        try {
            this.socket.emit(GAME_CONSTANTS.NETWORK_EVENTS.PING, this.lastPingTime);
        } catch (error) {
            this.log(`Failed to send ping: ${error.message}`);
        }
    }
    
    handlePong(startTime) {
        if (typeof startTime === 'number') {
            this.latency = Date.now() - startTime;
            this.updateLatencyStats();
            
            this.emit('pong', {
                latency: this.latency,
                timestamp: Date.now()
            });
        }
    }
    
    updateLatencyStats() {
        this.stats.latencyHistory.push(this.latency);
        
        // Keep only last 10 measurements
        if (this.stats.latencyHistory.length > 10) {
            this.stats.latencyHistory.shift();
        }
        
        // Calculate average
        const sum = this.stats.latencyHistory.reduce((a, b) => a + b, 0);
        this.stats.averageLatency = sum / this.stats.latencyHistory.length;
    }
    
    // Utility methods
    getSocket() {
        return this.socket;
    }
    
    isConnected() {
        return this.connected;
    }
    
    getConnectionState() {
        return this.connectionState;
    }
    
    getLatency() {
        return this.latency;
    }
    
    getStats() {
        return {
            ...this.stats,
            connected: this.connected,
            connectionState: this.connectionState,
            queuedMessages: this.messageQueue.length
        };
    }
    
    setConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        this.emit('configChanged', this.config);
    }
    
    getConfig() {
        return this.config;
    }
    
    // Manual reconnection
    reconnect() {
        if (this.connected) {
            this.disconnect();
        }
        
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;
        this.connect();
    }
    
    disconnect() {
        this.config.autoReconnect = false;
        
        if (this.socket) {
            this.socket.disconnect();
        }
        
        this.connected = false;
        this.connecting = false;
        this.reconnecting = false;
        this.connectionState = 'disconnected';
        
        this.messageQueue = [];
        
        this.emit('manuallyDisconnected', { timestamp: Date.now() });
        this.log('Manually disconnected from server');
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
            this.callbacks[event].forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    this.log(`Error in event callback for ${event}: ${error.message}`);
                }
            });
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
    
    // Logging
    log(message) {
        if (this.config.enableLogging) {
            console.log(`[Network] ${message}`);
        }
    }
    
    // Cleanup
    dispose() {
        this.config.autoReconnect = false;
        
        if (this.socket) {
            this.socket.removeAllListeners();
            this.socket.disconnect();
        }
        
        this.messageQueue = [];
        this.callbacks = {};
        
        this.log('Network client disposed');
    }
}