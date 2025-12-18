const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const path = require('path');
const QRCode = require('qrcode');
const os = require('os');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.NODE_ENV === 'production' ? false : ['http://localhost:3000'],
    methods: ['GET', 'POST']
  }
});

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:"]
    }
  }
}));
app.use(compression());
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Utility function to get local IP
function getLocalIP() {
  const networkInterfaces = os.networkInterfaces();
  for (const [name, nets] of Object.entries(networkInterfaces)) {
    for (const net of nets) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

// Game state management
class GameState {
  constructor() {
    this.games = new Map();
    this.players = new Map();
  }

  createGame(dimension = 2, settings = {}) {
    const gameId = this.generateGameId();
    const game = {
      id: gameId,
      dimension,
      status: 'waiting',
      players: [],
      ball: this.initializeBall(dimension),
      settings: {
        ballSpeed: settings.ballSpeed || 5,
        paddleSpeed: settings.paddleSpeed || 8,
        paddleSize: settings.paddleSize || 20,
        maxBounceAngle: settings.maxBounceAngle || 45,
        ...settings
      },
      created: Date.now()
    };
    
    this.games.set(gameId, game);
    return game;
  }

  generateGameId() {
    return Math.random().toString(36).substr(2, 9);
  }

  initializeBall(dimension) {
    const ball = {
      position: new Array(dimension).fill(0),
      velocity: new Array(dimension).fill(0),
      speed: 5
    };
    
    // Random initial direction
    for (let i = 0; i < dimension; i++) {
      ball.velocity[i] = (Math.random() - 0.5) * 2;
    }
    
    // Normalize velocity
    const magnitude = Math.sqrt(ball.velocity.reduce((sum, v) => sum + v * v, 0));
    ball.velocity = ball.velocity.map(v => v / magnitude * ball.speed);
    
    return ball;
  }

  addPlayer(gameId, socketId, playerName, side) {
    const game = this.games.get(gameId);
    if (!game) return null;

    const player = {
      id: socketId,
      name: playerName,
      side: side,
      position: new Array(game.dimension).fill(0),
      isAI: side.startsWith('AI_'),
      score: 0,
      connected: true
    };

    game.players.push(player);
    this.players.set(socketId, { gameId, ...player });
    
    return player;
  }

  getGame(gameId) {
    return this.games.get(gameId);
  }

  getPlayer(socketId) {
    return this.players.get(socketId);
  }
}

const gameState = new GameState();

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  // Create new game
  socket.on('createGame', async (data) => {
    try {
      const { dimension, settings, playerName } = data;
      const game = gameState.createGame(dimension, settings);
      
      // First player is the host
      const player = gameState.addPlayer(game.id, socket.id, playerName || 'Player 1', 'P1');
      
      socket.join(game.id);
      socket.emit('gameCreated', {
        gameId: game.id,
        player: player,
        game: game
      });

      // Generate QR code for phone connection
      const localIP = getLocalIP();
      const port = process.env.PORT || 3000;
      const baseUrl = `http://${localIP}:${port}`;
      
      const qrUrl = `${baseUrl}/phone.html?gameId=${game.id}&playerId=${socket.id}`;
      const qrCode = await QRCode.toDataURL(qrUrl);
      socket.emit('qrCode', { code: qrCode });

      console.log(`Game created: ${game.id} by ${playerName}`);
    } catch (error) {
      socket.emit('error', { message: 'Failed to create game' });
    }
  });

  // Join existing game
  socket.on('joinGame', async (data) => {
    try {
      const { gameId, playerName, side } = data;
      const game = gameState.getGame(gameId);
      
      if (!game) {
        socket.emit('error', { message: 'Game not found' });
        return;
      }

      if (game.players.length >= game.dimension * 2) {
        socket.emit('error', { message: 'Game is full' });
        return;
      }

      // Check if side is already taken
      const existingPlayer = game.players.find(p => p.side === side);
      if (existingPlayer) {
        socket.emit('error', { message: `Side ${side} is already taken` });
        return;
      }

      const player = gameState.addPlayer(gameId, socket.id, playerName, side);
      socket.join(gameId);
      
      // Generate QR code for the new player
      const localIP = getLocalIP();
      const port = process.env.PORT || 3000;
      const baseUrl = `http://${localIP}:${port}`;
      const qrUrl = `${baseUrl}/phone.html?gameId=${game.id}&playerId=${socket.id}`;
      const qrCode = await QRCode.toDataURL(qrUrl);
      
      // Send QR code to the new player
      socket.emit('qrCode', { code: qrCode });
      
      // Notify all players
      io.to(gameId).emit('playerJoined', {
        player: player,
        game: game
      });

      console.log(`Player ${playerName} joined game: ${gameId}`);
    } catch (error) {
      socket.emit('error', { message: 'Failed to join game' });
    }
  });

  // Player input
  socket.on('playerInput', (data) => {
    const player = gameState.getPlayer(socket.id);
    if (!player) return;

    const game = gameState.getGame(player.gameId);
    if (!game || game.status !== 'playing') return;

    // Update player position
    if (data.position) {
      player.position = data.position;
    }

    // Broadcast to other players
    socket.to(player.gameId).emit('playerUpdate', {
      playerId: socket.id,
      position: player.position
    });
  });

  // Start game
  socket.on('startGame', () => {
    const player = gameState.getPlayer(socket.id);
    if (!player) return;

    const game = gameState.getGame(player.gameId);
    if (!game) return;

    game.status = 'playing';
    io.to(game.id).emit('gameStarted', { game: game });
  });

  // Phone control connection
  socket.on('phoneConnect', (data) => {
    const { gameId, playerId } = data;
    const player = gameState.getPlayer(playerId);
    
    if (player) {
      // Link phone to player
      player.phoneId = socket.id;
      socket.emit('phoneConnected', { player: player });
    }
  });

  // Phone position data
  socket.on('phonePosition', (data) => {
    const { playerId, position } = data;
    const player = gameState.getPlayer(playerId);
    
    if (player && player.phoneId === socket.id) {
      // Forward phone position to game
      socket.to(player.gameId).emit('playerUpdate', {
        playerId: playerId,
        position: position,
        source: 'phone'
      });
    }
  });

  // Disconnect handling
  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    
    const player = gameState.getPlayer(socket.id);
    if (player) {
      const game = gameState.getGame(player.gameId);
      if (game) {
        // Remove player from game
        game.players = game.players.filter(p => p.id !== socket.id);
        gameState.players.delete(socket.id);
        
        // Notify remaining players
        io.to(game.id).emit('playerLeft', {
          playerId: socket.id,
          game: game
        });

        // Clean up empty games
        if (game.players.length === 0) {
          gameState.games.delete(game.id);
        }
      }
    }
  });
});

// API Routes
app.get('/api/games', (req, res) => {
  const games = Array.from(gameState.games.values()).map(game => ({
    id: game.id,
    dimension: game.dimension,
    status: game.status,
    players: game.players.length,
    maxPlayers: game.dimension * 2,
    created: game.created
  }));
  res.json(games);
});

app.get('/api/game/:gameId', (req, res) => {
  const game = gameState.getGame(req.params.gameId);
  if (!game) {
    return res.status(404).json({ error: 'Game not found' });
  }
  res.json(game);
});

// Serve main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`Multi-dimensional Pong server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = { app, server, io };