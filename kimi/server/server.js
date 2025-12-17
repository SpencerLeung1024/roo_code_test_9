const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const QRCode = require('qrcode');

const { EVENTS, GAME_SETTINGS } = require('../shared/constants');
const GameEngine = require('./game/GameEngine');
const GameState = require('./game/GameState');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../client')));
app.use('/shared', express.static(path.join(__dirname, '../shared')));

// Game state management
class GameServer {
  constructor() {
    this.players = new Map();
    this.gameState = new GameState();
    this.gameEngine = new GameEngine();
    this.phoneConnections = new Map();
    this.gameLoop = null;
    
    // Initialize game
    this.initializeGame();
  }

  initializeGame() {
    this.gameState.initialize('2D');
    this.gameEngine.initializeGame('2D');
  }

  addPlayer(socketId, playerData) {
    const playerNumber = this.players.size + 1;
    const playerId = `P${playerNumber}`;
    
    this.players.set(socketId, {
      id: socketId,
      playerId: playerId,
      ...playerData,
      ready: false
    });
    
    // Set player type to human for this player
    this.gameState.setPlayerType(playerId, 'human');
    
    return playerId;
  }

  removePlayer(socketId) {
    const player = this.players.get(socketId);
    if (player) {
      // Reset player to wall type
      this.gameState.setPlayerType(player.playerId, 'wall');
    }
    this.players.delete(socketId);
  }

  updatePlayerInput(socketId, inputData) {
    const player = this.players.get(socketId);
    if (player) {
      player.input = inputData;
      // Update game engine with input
      this.gameEngine.handlePlayerInput(player.playerId, inputData);
    }
  }

  generateQRCode(data) {
    return new Promise((resolve, reject) => {
      QRCode.toDataURL(JSON.stringify(data), (err, url) => {
        if (err) reject(err);
        else resolve(url);
      });
    });
  }

  startGame() {
    this.gameState.start();
    this.gameEngine.start();
    this.startGameLoop();
  }

  stopGame() {
    this.gameState.stop();
    this.gameEngine.stop();
    this.stopGameLoop();
  }

  startGameLoop() {
    if (this.gameLoop) return;
    
    const tickRate = GAME_SETTINGS.SERVER_TICK_RATE;
    const tickInterval = 1000 / tickRate;
    
    this.gameLoop = setInterval(() => {
      this.update();
    }, tickInterval);
  }

  stopGameLoop() {
    if (this.gameLoop) {
      clearInterval(this.gameLoop);
      this.gameLoop = null;
    }
  }

  update() {
    if (!this.gameState.isPlaying()) return;
    
    const deltaTime = 1 / GAME_SETTINGS.SERVER_TICK_RATE;
    this.gameEngine.update(deltaTime);
    
    // Update game state from engine
    this.syncGameState();
    
    // Broadcast updated state
    this.broadcastGameState();
  }

  syncGameState() {
    // Sync ball state
    if (this.gameEngine.gameState && this.gameEngine.gameState.ball) {
      this.gameState.ball.position = this.gameEngine.gameState.ball.position;
      this.gameState.ball.velocity = this.gameEngine.gameState.ball.velocity;
    }
    
    // Sync paddle states
    if (this.gameEngine.gameState && this.gameEngine.gameState.paddles) {
      this.gameEngine.gameState.paddles.forEach((paddle, playerId) => {
        if (this.gameState.paddles.has(playerId)) {
          const gameStatePaddle = this.gameState.paddles.get(playerId);
          gameStatePaddle.position = paddle.position;
          gameStatePaddle.velocity = paddle.velocity;
        }
      });
    }
  }

  broadcastGameState() {
    const state = this.gameState.getState();
    io.to('game-room').emit(EVENTS.GAME_STATE_UPDATE, state);
  }

  handleSettingsUpdate(socketId, newSettings) {
    const player = this.players.get(socketId);
    if (player && player.isHost) {
      this.gameState.settings = { ...this.gameState.settings, ...newSettings };
      this.gameEngine.gameState.settings = { ...this.gameEngine.gameState.settings, ...newSettings };
      io.to('game-room').emit(EVENTS.SETTINGS_UPDATED, this.gameState.settings);
    }
  }
}

const gameServer = new GameServer();

// Socket.IO event handlers
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Handle game join
  socket.on(EVENTS.JOIN_GAME, async (playerData) => {
    gameServer.addPlayer(socket.id, playerData);
    socket.join('game-room');
    
    // Send game state to the new player
    socket.emit(EVENTS.GAME_JOINED, {
      playerId: socket.id,
      gameState: gameServer.gameState,
      players: Array.from(gameServer.players.values())
    });

    // Notify other players
    socket.to('game-room').emit(EVENTS.PLAYER_JOINED, {
      playerId: socket.id,
      playerData: gameServer.players.get(socket.id)
    });

    // Generate QR code for phone connection
    const qrData = {
      type: 'phone-connection',
      serverUrl: `http://${socket.handshake.headers.host}`,
      playerId: socket.id
    };
    
    try {
      const qrCode = await gameServer.generateQRCode(qrData);
      socket.emit(EVENTS.REQUEST_QR_CODE, { qrCode });
    } catch (error) {
      console.error('QR Code generation failed:', error);
    }
  });

  // Handle player input
  socket.on(EVENTS.PLAYER_INPUT, (inputData) => {
    gameServer.updatePlayerInput(socket.id, inputData);
    // Broadcast input to other players for smooth client-side prediction
    socket.to('game-room').emit(EVENTS.PLAYER_INPUT, {
      playerId: socket.id,
      input: inputData
    });
  });

  // Handle settings update
  socket.on(EVENTS.UPDATE_SETTINGS, (newSettings) => {
    if (gameServer.players.get(socket.id)?.isHost) {
      gameServer.gameState.settings = { ...gameServer.gameState.settings, ...newSettings };
      io.to('game-room').emit(EVENTS.SETTINGS_UPDATED, gameServer.gameState.settings);
    }
  });

  // Handle phone connection
  socket.on(EVENTS.PHONE_CONNECT, (phoneData) => {
    gameServer.phoneConnections.set(socket.id, phoneData);
    console.log(`Phone connected for player: ${phoneData.playerId}`);
  });

  // Handle phone input
  socket.on(EVENTS.PHONE_INPUT, (inputData) => {
    const phoneConnection = gameServer.phoneConnections.get(socket.id);
    if (phoneConnection) {
      // Forward phone input to the player's main client
      io.to(phoneConnection.playerId).emit(EVENTS.PHONE_INPUT, inputData);
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
    const player = gameServer.players.get(socket.id);
    if (player) {
      gameServer.removePlayer(socket.id);
      socket.to('game-room').emit(EVENTS.PLAYER_LEFT, {
        playerId: socket.id
      });
    }
    gameServer.phoneConnections.delete(socket.id);
  });
});

// Remove the old game loop since we now have one in GameServer class

// API routes
app.get('/api/game-state', (req, res) => {
  res.json(gameServer.gameState);
});

app.get('/api/players', (req, res) => {
  res.json(Array.from(gameServer.players.values()));
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Multi-dimensional Pong server running on port ${PORT}`);
  console.log(`Client available at http://localhost:${PORT}`);
});