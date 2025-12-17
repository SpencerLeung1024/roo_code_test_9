class SocketManager {
    constructor() {
        this.socket = io();
        this.isConnected = false;
        this.setupEventListeners();
    }

    setupEventListeners() {
        this.socket.on('connect', () => {
            console.log('Connected to server');
            this.isConnected = true;
            this.onConnectionChange?.(true);
        });

        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
            this.isConnected = false;
            this.onConnectionChange?.(false);
        });

        // Game events
        this.socket.on('gameCreated', (data) => {
            this.onGameCreated?.(data);
        });

        this.socket.on('gameStarted', (data) => {
            this.onGameStarted?.(data);
        });

        this.socket.on('playerJoined', (data) => {
            this.onPlayerJoined?.(data);
        });

        this.socket.on('playerLeft', (data) => {
            this.onPlayerLeft?.(data);
        });

        this.socket.on('playerUpdate', (data) => {
            this.onPlayerUpdate?.(data);
        });

        this.socket.on('qrCode', (data) => {
            this.onQrCode?.(data);
        });

        this.socket.on('phoneConnected', (data) => {
            this.onPhoneConnected?.(data);
        });

        // Game state updates
        this.socket.on('ballUpdate', (data) => {
            this.onBallUpdate?.(data);
        });

        this.socket.on('scoreUpdate', (data) => {
            this.onScoreUpdate?.(data);
        });

        // Error handling
        this.socket.on('error', (data) => {
            console.error('Server error:', data.message);
            this.onError?.(data);
        });
    }

    // Public methods
    createGame(dimension, settings, playerName) {
        if (!this.isConnected) {
            console.error('Not connected to server');
            return;
        }

        this.socket.emit('createGame', {
            dimension,
            settings,
            playerName
        });
    }

    joinGame(gameId, playerName, side) {
        if (!this.isConnected) {
            console.error('Not connected to server');
            return;
        }

        this.socket.emit('joinGame', {
            gameId,
            playerName,
            side
        });
    }

    sendPlayerInput(position) {
        if (!this.isConnected) {
            console.error('Not connected to server');
            return;
        }

        this.socket.emit('playerInput', {
            position
        });
    }

    startGame() {
        if (!this.isConnected) {
            console.error('Not connected to server');
            return;
        }

        this.socket.emit('startGame');
    }

    connectPhone(gameId, playerId) {
        if (!this.isConnected) {
            console.error('Not connected to server');
            return;
        }

        this.socket.emit('phoneConnect', {
            gameId,
            playerId
        });
    }

    sendPhonePosition(playerId, position) {
        if (!this.isConnected) {
            console.error('Not connected to server');
            return;
        }

        this.socket.emit('phonePosition', {
            playerId,
            position
        });
    }

    // Event handlers (to be overridden by consumers)
    onConnectionChange(isConnected) {}
    onGameCreated(data) {}
    onGameStarted(data) {}
    onPlayerJoined(data) {}
    onPlayerLeft(data) {}
    onPlayerUpdate(data) {}
    onQrCode(data) {}
    onPhoneConnected(data) {}
    onBallUpdate(data) {}
    onScoreUpdate(data) {}
    onError(data) {}

    // Utility methods
    getConnectionStatus() {
        return this.isConnected;
    }

    getSocketId() {
        return this.socket.id;
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
        }
    }

    reconnect() {
        if (this.socket) {
            this.socket.connect();
        }
    }
}

// Create global socket manager instance
window.socketManager = new SocketManager();

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SocketManager;
}