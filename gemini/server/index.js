const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const os = require('os');
const GameManager = require('./game/GameManager');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const gameManager = new GameManager(io);

const PORT = process.env.PORT || 3000;

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, '../public')));

// Socket.io connection handling
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // Get local IP address
    const getLocalIP = () => {
        const interfaces = os.networkInterfaces();
        for (const name of Object.keys(interfaces)) {
            for (const iface of interfaces[name]) {
                if (iface.family === 'IPv4' && !iface.internal) {
                    return iface.address;
                }
            }
        }
        return 'localhost';
    };
    const localIP = getLocalIP();

    socket.on('create_game', (options) => {
        const roomId = Math.random().toString(36).substring(2, 7).toUpperCase();
        const room = gameManager.createRoom(roomId);
        
        if (options && options.dimension) {
            room.initGame(options.dimension, {});
        }

        socket.join(roomId);
        // Host joins as player automatically
        const player = room.addPlayer(socket.id);
        socket.emit('room_joined', { roomId, playerId: socket.id, role: 'host', side: player ? player.side : -1, ip: localIP });
    });

    socket.on('join_game', ({ roomId }) => {
        const room = gameManager.getRoom(roomId);
        if (room) {
            socket.join(roomId);
            const player = room.addPlayer(socket.id);
            if (player) {
                socket.emit('room_joined', { roomId, playerId: socket.id, role: 'player', side: player.side, ip: localIP });
            } else {
                socket.emit('error', { message: 'Room full' });
            }
        } else {
            socket.emit('error', { message: 'Room not found' });
        }
    });
    
    socket.on('start_game', ({ roomId }) => {
        const room = gameManager.getRoom(roomId);
        if (room) {
            room.startGame();
        }
    });

    socket.on('update_settings', ({ roomId, settings }) => {
        const room = gameManager.getRoom(roomId);
        if (room) {
            room.updateSettings(settings);
        }
    });

    socket.on('add_ai', ({ roomId, side }) => {
        const room = gameManager.getRoom(roomId);
        if (room) {
            room.addAI(side);
        }
    });

    socket.on('remove_ai', ({ roomId, side }) => {
        const room = gameManager.getRoom(roomId);
        if (room) {
            room.removeAI(side);
        }
    });

    socket.on('player_input', ({ roomId, axis, value, isAbsolute }) => {
        const room = gameManager.getRoom(roomId);
        if (room) {
            room.handleInput(socket.id, { axis, value, isAbsolute });
        }
    });

    socket.on('joinRoom', ({ roomId, playerId, isMobile }) => {
        if (isMobile) {
            socket.join(roomId);
            socket.emit('joinedRoom', { roomId, playerId });
            console.log(`Phone connected for player ${playerId} in room ${roomId}`);
        }
    });

    socket.on('phoneInput', ({ roomId, playerId, position }) => {
        console.log(`Phone input from ${playerId} in ${roomId}:`, position);
        const room = gameManager.getRoom(roomId);
        if (room) {
            if (!position || typeof position.x !== 'number' || typeof position.y !== 'number' || typeof position.z !== 'number') {
                return;
            }

            // Map position to axes
            // Scale factor: 50 (1 meter = 50 units)
            const scale = 50;
            
            // Axis 0 (X)
            room.handleInput(playerId, { axis: 0, value: position.x * scale, isAbsolute: true });
            // Axis 1 (Y)
            room.handleInput(playerId, { axis: 1, value: position.y * scale, isAbsolute: true });
            // Axis 2 (Z)
            room.handleInput(playerId, { axis: 2, value: position.z * scale, isAbsolute: true });
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        // In a real app, we'd map socket -> room to efficiently remove them
        // For now, we can iterate or just let the room handle it if we had that mapping
    });
});

server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
