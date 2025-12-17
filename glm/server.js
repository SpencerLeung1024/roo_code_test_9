const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

// Import server components
const GameServer = require('./server/GameServer');
const NetworkHandler = require('./server/NetworkHandler');
const ErrorHandler = require('./server/ErrorHandler');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 3000;

// Configure Express middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files from the client directory
app.use(express.static(path.join(__dirname, 'client')));
app.use('/shared', express.static(path.join(__dirname, 'shared')));

// API routes
app.get('/api/status', (req, res) => {
    res.json({
        status: 'running',
        uptime: Date.now() - gameServer.startTime,
        metrics: gameServer.getMetrics(),
        networkMetrics: networkHandler.getMetrics()
    });
});

app.get('/api/rooms', (req, res) => {
    res.json({
        rooms: gameServer.getAllRoomsInfo()
    });
});

app.get('/api/rooms/:roomId', (req, res) => {
    const roomInfo = gameServer.getRoomInfo(req.params.roomId);
    if (!roomInfo) {
        return res.status(404).json({ error: 'Room not found' });
    }
    res.json(roomInfo);
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'healthy' });
});

// Basic route
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'client', 'index.html'));
});

// Initialize server components
const gameServer = new GameServer();
const networkHandler = new NetworkHandler(io, gameServer);
const errorHandler = new ErrorHandler();

// Start game loop
gameServer.startGameLoop();

// Setup global error handlers
process.on('uncaughtException', (error) => {
    errorHandler.handleError(error, {
        component: 'process',
        operation: 'uncaughtException',
        critical: true
    });
    shutdown();
});

process.on('unhandledRejection', (reason, promise) => {
    errorHandler.handleError(new Error(`Unhandled rejection: ${reason}`), {
        component: 'process',
        operation: 'unhandledRejection',
        promise: promise.toString(),
        critical: true
    });
    shutdown();
});

// Setup graceful shutdown
process.on('SIGTERM', () => {
    console.log('Received SIGTERM, shutting down gracefully...');
    shutdown();
});

process.on('SIGINT', () => {
    console.log('Received SIGINT, shutting down gracefully...');
    shutdown();
});

process.on('uncaughtException', (error) => {
    console.error('Uncaught exception:', error);
    shutdown();
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled rejection at:', promise, 'reason:', reason);
    shutdown();
});

/**
 * Graceful shutdown function
 */
function shutdown() {
    console.log('Starting graceful shutdown...');
    
    // Stop accepting new connections
    server.close(() => {
        console.log('HTTP server closed');
    });
    
    // Shutdown game server
    gameServer.shutdown();
    
    // Shutdown network handler
    networkHandler.shutdown();
    
    console.log('Graceful shutdown complete');
    process.exit(0);
}

// Start the server
server.listen(PORT, () => {
    console.log(`Multi-Dimensional Pong Server running on port ${PORT}`);
    console.log(`- Game server initialized`);
    console.log(`- Network handler initialized`);
    console.log(`- Game loop running at ${gameServer.tickRate} Hz`);
    console.log(`- Client interface: http://localhost:${PORT}`);
    console.log(`- Health check: http://localhost:${PORT}/health`);
    console.log(`- API status: http://localhost:${PORT}/api/status`);
});