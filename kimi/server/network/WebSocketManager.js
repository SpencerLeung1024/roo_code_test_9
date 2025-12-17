const { Server } = require('socket.io');
const { EVENTS } = require('../../shared/constants');

/**
 * WebSocket manager for handling client connections and game sessions
 * Manages Socket.IO connections, rooms, and message routing
 */
class WebSocketManager {
  /**
   * @param {http.Server} server - HTTP server instance
   */
  constructor(server) {
    this.io = new Server(server, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      }
    });
    
    this.gameRooms = new Map(); // roomId -> gameRoom
    this.playerRooms = new Map(); // socketId -> roomId
    this.phoneConnections = new Map(); // phoneId -> {socket, playerId, roomId}
    
    this.setupSocketHandlers();
  }

  /**
   * Set up Socket.IO event handlers
   */
  setupSocketHandlers() {
    this.io.on('connection', (socket) => {
      console.log(`Client connected: ${socket.id}`);
      
      // Handle game joining
      socket.on(EVENTS.JOIN_GAME, (data) => this.handleJoinGame(socket, data));
      
      // Handle player input
      socket.on(EVENTS.PLAYER_INPUT, (data) => this.handlePlayerInput(socket, data));
      
      // Handle settings updates
      socket.on(EVENTS.UPDATE_SETTINGS, (data) => this.handleUpdateSettings(socket, data));
      
      // Handle QR code requests
      socket.on(EVENTS.REQUEST_QR_CODE, (data) => this.handleRequestQrCode(socket, data));
      
      // Handle phone connections
      socket.on(EVENTS.PHONE_CONNECT, (data) => this.handlePhoneConnect(socket, data));
      
      // Handle phone input
      socket.on(EVENTS.PHONE_INPUT, (data) => this.handlePhoneInput(socket, data));
      
      // Handle phone calibration
      socket.on(EVENTS.PHONE_CALIBRATE, (data) => this.handlePhoneCalibrate(socket, data));
      
      // Handle disconnection
      socket.on('disconnect', () => this.handleDisconnect(socket));
      
      // Send connection confirmation
      socket.emit(EVENTS.GAME_JOINED, {
        success: true,
        socketId: socket.id,
        message: 'Connected to game server'
      });
    });
  }

  /**
   * Handle client joining a game
   * @param {Socket} socket - Client socket
   * @param {Object} data - Join data
   */
  handleJoinGame(socket, data) {
    try {
      const { roomId, playerId, playerName } = data;
      
      if (!roomId || !playerId) {
        socket.emit(EVENTS.GAME_JOINED, {
          success: false,
          error: 'Missing roomId or playerId'
        });
        return;
      }
      
      // Join the socket room
      socket.join(roomId);
      this.playerRooms.set(socket.id, roomId);
      
      // Get or create game room
      let gameRoom = this.gameRooms.get(roomId);
      if (!gameRoom) {
        gameRoom = this.createGameRoom(roomId);
        this.gameRooms.set(roomId, gameRoom);
      }
      
      // Add player to game room
      const player = {
        id: playerId,
        name: playerName || `Player ${playerId}`,
        socketId: socket.id,
        side: null, // Will be assigned by game
        inputType: 'keyboard', // Default input type
        ready: false
      };
      
      gameRoom.players.set(playerId, player);
      
      // Notify room of new player
      socket.to(roomId).emit(EVENTS.PLAYER_JOINED, {
        playerId: playerId,
        playerName: player.name
      });
      
      // Send current game state to joining player
      socket.emit(EVENTS.GAME_JOINED, {
        success: true,
        roomId: roomId,
        playerId: playerId,
        gameState: gameRoom.gameEngine ? gameRoom.gameEngine.getState() : null,
        players: Array.from(gameRoom.players.values())
      });
      
      console.log(`Player ${playerId} joined room ${roomId}`);
      
    } catch (error) {
      console.error('Error joining game:', error);
      socket.emit(EVENTS.GAME_JOINED, {
        success: false,
        error: error.message
      });
    }
  }

  /**
   * Create a new game room
   * @param {string} roomId - Room identifier
   * @returns {Object} Game room object
   */
  createGameRoom(roomId) {
    return {
      id: roomId,
      players: new Map(),
      gameEngine: null,
      settings: {
        dimension: '2D',
        maxPlayers: 4,
        ballSpeed: 0.02,
        paddleSpeed: 0.05
      },
      started: false
    };
  }

  /**
   * Handle player input
   * @param {Socket} socket - Client socket
   * @param {Object} data - Input data
   */
  handlePlayerInput(socket, data) {
    try {
      const roomId = this.playerRooms.get(socket.id);
      if (!roomId) {
        console.warn(`Input from unregistered socket: ${socket.id}`);
        return;
      }
      
      const gameRoom = this.gameRooms.get(roomId);
      if (!gameRoom || !gameRoom.gameEngine) {
        return;
      }
      
      const { playerId, input } = data;
      const player = gameRoom.players.get(playerId);
      
      if (!player) {
        console.warn(`Input from unknown player: ${playerId}`);
        return;
      }
      
      // Process input through game engine
      gameRoom.gameEngine.handlePlayerInput(playerId, input);
      
      // Broadcast input to other players (for prediction)
      socket.to(roomId).emit(EVENTS.PLAYER_INPUT, {
        playerId: playerId,
        input: input,
        timestamp: Date.now()
      });
      
    } catch (error) {
      console.error('Error handling player input:', error);
    }
  }

  /**
   * Handle game settings updates
   * @param {Socket} socket - Client socket
   * @param {Object} data - Settings data
   */
  handleUpdateSettings(socket, data) {
    try {
      const roomId = this.playerRooms.get(socket.id);
      if (!roomId) {
        console.warn(`Settings update from unregistered socket: ${socket.id}`);
        return;
      }
      
      const gameRoom = this.gameRooms.get(roomId);
      if (!gameRoom) {
        return;
      }
      
      // Only allow settings update from room creator/first player
      const players = Array.from(gameRoom.players.values());
      const firstPlayer = players[0];
      
      if (!firstPlayer || firstPlayer.socketId !== socket.id) {
        socket.emit(EVENTS.SETTINGS_UPDATED, {
          success: false,
          error: 'Only room creator can change settings'
        });
        return;
      }
      
      // Update settings
      Object.assign(gameRoom.settings, data.settings);
      
      // Apply settings to game engine if it exists
      if (gameRoom.gameEngine) {
        gameRoom.gameEngine.updateSettings(gameRoom.settings);
      }
      
      // Broadcast settings update to all room members
      this.io.to(roomId).emit(EVENTS.SETTINGS_UPDATED, {
        success: true,
        settings: gameRoom.settings
      });
      
      console.log(`Settings updated for room ${roomId}:`, gameRoom.settings);
      
    } catch (error) {
      console.error('Error updating settings:', error);
      socket.emit(EVENTS.SETTINGS_UPDATED, {
        success: false,
        error: error.message
      });
    }
  }

  /**
   * Handle QR code request for phone connection
   * @param {Socket} socket - Client socket
   * @param {Object} data - Request data
   */
  handleRequestQrCode(socket, data) {
    try {
      const { playerId } = data;
      const roomId = this.playerRooms.get(socket.id);
      
      if (!roomId) {
        socket.emit(EVENTS.REQUEST_QR_CODE, {
          success: false,
          error: 'Not in a game room'
        });
        return;
      }
      
      // Generate unique phone connection ID
      const phoneId = `phone_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Store phone connection request
      this.phoneConnections.set(phoneId, {
        playerId: playerId,
        roomId: roomId,
        status: 'pending',
        createdAt: Date.now()
      });
      
      // Generate QR code data (URL with phoneId)
      const qrData = {
        phoneId: phoneId,
        roomId: roomId,
        playerId: playerId,
        serverUrl: process.env.SERVER_URL || `http://localhost:${process.env.PORT || 3000}`
      };
      
      socket.emit(EVENTS.REQUEST_QR_CODE, {
        success: true,
        phoneId: phoneId,
        qrData: JSON.stringify(qrData)
      });
      
    } catch (error) {
      console.error('Error generating QR code:', error);
      socket.emit(EVENTS.REQUEST_QR_CODE, {
        success: false,
        error: error.message
      });
    }
  }

  /**
   * Handle phone connection
   * @param {Socket} socket - Phone socket
   * @param {Object} data - Connection data
   */
  handlePhoneConnect(socket, data) {
    try {
      const { phoneId, playerId } = data;
      
      const phoneConnection = this.phoneConnections.get(phoneId);
      if (!phoneConnection || phoneConnection.status !== 'pending') {
        socket.emit(EVENTS.PHONE_CONNECT, {
          success: false,
          error: 'Invalid or expired phone connection'
        });
        return;
      }
      
      // Validate player ID matches
      if (phoneConnection.playerId !== playerId) {
        socket.emit(EVENTS.PHONE_CONNECT, {
          success: false,
          error: 'Player ID mismatch'
        });
        return;
      }
      
      // Update phone connection
      phoneConnection.status = 'connected';
      phoneConnection.socketId = socket.id;
      phoneConnection.socket = socket;
      
      // Join phone to game room
      socket.join(phoneConnection.roomId);
      this.playerRooms.set(socket.id, phoneConnection.roomId);
      
      // Notify player that phone is connected
      const roomId = phoneConnection.roomId;
      const gameRoom = this.gameRooms.get(roomId);
      
      if (gameRoom) {
        const player = gameRoom.players.get(playerId);
        if (player) {
          player.inputType = 'phone';
          this.io.to(player.socketId).emit(EVENTS.PHONE_CONNECT, {
            success: true,
            phoneId: phoneId,
            message: 'Phone connected successfully'
          });
        }
      }
      
      socket.emit(EVENTS.PHONE_CONNECT, {
        success: true,
        roomId: roomId,
        playerId: playerId,
        message: 'Connected to game'
      });
      
      console.log(`Phone ${phoneId} connected for player ${playerId} in room ${roomId}`);
      
    } catch (error) {
      console.error('Error connecting phone:', error);
      socket.emit(EVENTS.PHONE_CONNECT, {
        success: false,
        error: error.message
      });
    }
  }

  /**
   * Handle phone input
   * @param {Socket} socket - Phone socket
   * @param {Object} data - Input data
   */
  handlePhoneInput(socket, data) {
    try {
      const roomId = this.playerRooms.get(socket.id);
      if (!roomId) {
        console.warn(`Phone input from unregistered socket: ${socket.id}`);
        return;
      }
      
      const { phoneId, position, rotation, buttonPressed } = data;
      const phoneConnection = this.phoneConnections.get(phoneId);
      
      if (!phoneConnection || phoneConnection.status !== 'connected') {
        return;
      }
      
      // Forward phone input to game engine
      const gameRoom = this.gameRooms.get(roomId);
      if (gameRoom && gameRoom.gameEngine) {
        const inputData = {
          type: 'phone',
          position: position,
          rotation: rotation,
          buttonPressed: buttonPressed,
          playerId: phoneConnection.playerId
        };
        
        gameRoom.gameEngine.handlePlayerInput(phoneConnection.playerId, inputData);
      }
      
    } catch (error) {
      console.error('Error handling phone input:', error);
    }
  }

  /**
   * Handle phone calibration
   * @param {Socket} socket - Phone socket
   * @param {Object} data - Calibration data
   */
  handlePhoneCalibrate(socket, data) {
    try {
      const { phoneId } = data;
      const phoneConnection = this.phoneConnections.get(phoneId);
      
      if (!phoneConnection || phoneConnection.status !== 'connected') {
        socket.emit(EVENTS.PHONE_CALIBRATE, {
          success: false,
          error: 'Phone not connected'
        });
        return;
      }
      
      // Notify player about calibration
      const player = this.getPlayer(phoneConnection.roomId, phoneConnection.playerId);
      if (player) {
        this.io.to(player.socketId).emit(EVENTS.PHONE_CALIBRATE, {
          success: true,
          phoneId: phoneId,
          message: 'Phone calibrated'
        });
      }
      
      socket.emit(EVENTS.PHONE_CALIBRATE, {
        success: true,
        message: 'Calibration acknowledged'
      });
      
    } catch (error) {
      console.error('Error handling phone calibration:', error);
      socket.emit(EVENTS.PHONE_CALIBRATE, {
        success: false,
        error: error.message
      });
    }
  }

  /**
   * Handle client disconnection
   * @param {Socket} socket - Disconnected socket
   */
  handleDisconnect(socket) {
    const socketId = socket.id;
    const roomId = this.playerRooms.get(socketId);
    
    if (roomId) {
      const gameRoom = this.gameRooms.get(roomId);
      
      if (gameRoom) {
        // Find and remove player
        for (const [playerId, player] of gameRoom.players) {
          if (player.socketId === socketId) {
            gameRoom.players.delete(playerId);
            
            // Notify other players
            socket.to(roomId).emit(EVENTS.PLAYER_LEFT, {
              playerId: playerId,
              playerName: player.name
            });
            
            console.log(`Player ${playerId} left room ${roomId}`);
            break;
          }
        }
        
        // Clean up empty rooms
        if (gameRoom.players.size === 0) {
          this.gameRooms.delete(roomId);
          console.log(`Room ${roomId} deleted (empty)`);
        }
      }
      
      this.playerRooms.delete(socketId);
    }
    
    // Clean up phone connections
    for (const [phoneId, connection] of this.phoneConnections) {
      if (connection.socketId === socketId) {
        this.phoneConnections.delete(phoneId);
        console.log(`Phone connection ${phoneId} removed`);
        break;
      }
    }
    
    console.log(`Client disconnected: ${socketId}`);
  }

  /**
   * Get player by room and ID
   * @param {string} roomId - Room identifier
   * @param {string} playerId - Player identifier
   * @returns {Object|null} Player object or null
   */
  getPlayer(roomId, playerId) {
    const gameRoom = this.gameRooms.get(roomId);
    return gameRoom ? gameRoom.players.get(playerId) : null;
  }

  /**
   * Broadcast game state to room
   * @param {string} roomId - Room identifier
   * @param {Object} gameState - Game state to broadcast
   */
  broadcastGameState(roomId, gameState) {
    this.io.to(roomId).emit(EVENTS.GAME_STATE_UPDATE, gameState);
  }

  /**
   * Broadcast to specific player
   * @param {string} playerId - Player identifier
   * @param {string} event - Event name
   * @param {Object} data - Event data
   */
  broadcastToPlayer(playerId, event, data) {
    for (const [roomId, gameRoom] of this.gameRooms) {
      const player = gameRoom.players.get(playerId);
      if (player) {
        this.io.to(player.socketId).emit(event, data);
        break;
      }
    }
  }

  /**
   * Get all game rooms
   * @returns {Map} Game rooms map
   */
  getGameRooms() {
    return this.gameRooms;
  }

  /**
   * Get Socket.IO instance
   * @returns {Server} Socket.IO server
   */
  getIO() {
    return this.io;
  }
}

module.exports = WebSocketManager;