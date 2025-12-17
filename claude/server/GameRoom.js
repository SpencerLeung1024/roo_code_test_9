/**
 * GameRoom - Manages a single game room
 *
 * This class handles:
 * - Player connections and disconnections
 * - Message routing within the room
 * - Game loop management (start/stop)
 * - Physics simulation via PhysicsEngine
 * - Broadcasting state to all clients
 * - QR code generation for phone connections
 */

import { v4 as uuidv4 } from 'uuid';
import QRCode from 'qrcode';
import { GameState } from './GameState.js';
import { PhysicsEngine, PHYSICS_EVENTS } from './physics/PhysicsEngine.js';
import {
  MESSAGE_TYPES,
  SIDE_TYPES,
  GAME_STATES,
  DEFAULT_SETTINGS
} from '../shared/constants.js';

/**
 * GameRoom class - Coordinates multiplayer game sessions
 */
export class GameRoom {
  constructor(roomCode) {
    this.roomCode = roomCode;
    this.gameState = new GameState();
    
    // Physics engine (created when game starts)
    this.physicsEngine = null;
    
    // Connected clients: Map<clientId, { ws, isHost, clientType }>
    this.clients = new Map();
    
    // Phone connections: Map<phoneId, { ws, faceIndex, linkedPlayerId }>
    this.phones = new Map();
    
    // Host client ID
    this.hostId = null;
    
    // Game loop
    this.gameLoopInterval = null;
    this.tickRate = DEFAULT_SETTINGS.tickRate;
    this.lastTickTime = 0;
    
    // Countdown state
    this.countdownValue = 0;
    this.countdownInterval = null;
    
    // Score reset cooldown (prevent rapid rescoring)
    this.scoreResetTime = 0;
    this.scoreResetCooldown = 500; // ms
    
    console.log(`[GameRoom] Created room: ${roomCode}`);
  }
  
  /**
   * Add a new client to the room
   */
  addClient(clientId, ws, clientType = 'browser') {
    const isFirstClient = this.clients.size === 0;
    
    this.clients.set(clientId, {
      ws,
      isHost: isFirstClient,
      clientType,
      connectedAt: Date.now()
    });
    
    if (isFirstClient) {
      this.hostId = clientId;
      console.log(`[GameRoom ${this.roomCode}] Client ${clientId} joined as HOST`);
    } else {
      console.log(`[GameRoom ${this.roomCode}] Client ${clientId} joined`);
    }
    
    return {
      isHost: isFirstClient,
      clientId
    };
  }
  
  /**
   * Remove a client from the room
   */
  removeClient(clientId) {
    const client = this.clients.get(clientId);
    if (!client) {
      return null;
    }
    
    this.clients.delete(clientId);
    
    // Remove from game state (if they were a player)
    const faceIndex = this.gameState.removePlayer(clientId);
    
    // Handle host leaving
    let newHostId = null;
    if (client.isHost && this.clients.size > 0) {
      // Assign new host to first remaining client
      const firstClient = this.clients.entries().next().value;
      if (firstClient) {
        const [newId, newClientData] = firstClient;
        newClientData.isHost = true;
        newHostId = newId;
        this.hostId = newId;
        console.log(`[GameRoom ${this.roomCode}] New host: ${newId}`);
      }
    }
    
    console.log(`[GameRoom ${this.roomCode}] Client ${clientId} left. Remaining: ${this.clients.size}`);
    
    // If game was running and now we don't have enough players, pause
    if (this.gameState.status === GAME_STATES.PLAYING) {
      // TODO: Check if we still have enough players
    }
    
    return {
      wasHost: client.isHost,
      newHostId,
      removedFromFace: faceIndex
    };
  }
  
  /**
   * Add a phone connection
   */
  addPhone(phoneId, ws, secret) {
    // Validate secret and get linked player
    const linkResult = this.gameState.connectPhone(secret);
    if (!linkResult) {
      console.log(`[GameRoom ${this.roomCode}] Invalid phone secret`);
      return null;
    }
    
    this.phones.set(phoneId, {
      ws,
      faceIndex: linkResult.faceIndex,
      linkedPlayerId: linkResult.playerId
    });
    
    console.log(`[GameRoom ${this.roomCode}] Phone ${phoneId} linked to face ${linkResult.faceIndex}`);
    
    return linkResult;
  }
  
  /**
   * Remove a phone connection
   */
  removePhone(phoneId) {
    const phone = this.phones.get(phoneId);
    if (phone) {
      this.phones.delete(phoneId);
      // Update game state
      const face = this.gameState.faces[phone.faceIndex];
      if (face) {
        face.phoneConnected = false;
      }
      console.log(`[GameRoom ${this.roomCode}] Phone ${phoneId} disconnected`);
    }
  }
  
  /**
   * Check if a client is the host
   */
  isHost(clientId) {
    return this.hostId === clientId;
  }
  
  /**
   * Send message to a specific client
   */
  sendTo(clientId, messageType, payload) {
    const client = this.clients.get(clientId);
    if (client && client.ws.readyState === 1) { // WebSocket.OPEN = 1
      const message = JSON.stringify({
        type: messageType,
        payload,
        timestamp: Date.now()
      });
      client.ws.send(message);
    }
  }
  
  /**
   * Send message to a phone
   */
  sendToPhone(phoneId, messageType, payload) {
    const phone = this.phones.get(phoneId);
    if (phone && phone.ws.readyState === 1) {
      const message = JSON.stringify({
        type: messageType,
        payload,
        timestamp: Date.now()
      });
      phone.ws.send(message);
    }
  }
  
  /**
   * Broadcast message to all clients
   */
  broadcast(messageType, payload, excludeClientId = null) {
    const message = JSON.stringify({
      type: messageType,
      payload,
      timestamp: Date.now()
    });
    
    for (const [clientId, client] of this.clients) {
      if (clientId !== excludeClientId && client.ws.readyState === 1) {
        client.ws.send(message);
      }
    }
  }
  
  /**
   * Broadcast lobby state to all clients
   */
  broadcastLobbyState() {
    const lobbyState = this.gameState.serializeLobbyState();
    this.broadcast(MESSAGE_TYPES.ROOM_UPDATE, lobbyState);
  }
  
  /**
   * Broadcast game state to all clients
   */
  broadcastGameState() {
    const gameState = this.gameState.serializeGameState();
    this.broadcast(MESSAGE_TYPES.GAME_STATE, gameState);
  }
  
  /**
   * Generate QR code for phone connection
   */
  async generateQRCode(faceIndex, serverHost) {
    // Generate unique secret for this session
    const secret = uuidv4();
    
    // Store secret in game state
    this.gameState.setPhoneSecret(faceIndex, secret);
    
    // Build QR code URL
    const url = `http://${serverHost}/phone.html?room=${this.roomCode}&secret=${secret}&player=${faceIndex}`;
    
    console.log(`[GameRoom ${this.roomCode}] QR URL for face ${faceIndex}: ${url}`);
    
    try {
      // Generate QR code as data URL
      const qrDataUrl = await QRCode.toDataURL(url, {
        width: 256,
        margin: 2,
        color: {
          dark: '#00d4ff',
          light: '#0a0a0a'
        }
      });
      
      return {
        url,
        dataUrl: qrDataUrl,
        secret,
        faceIndex
      };
    } catch (error) {
      console.error(`[GameRoom ${this.roomCode}] QR generation error:`, error);
      return null;
    }
  }
  
  // ==================== Message Handlers ====================
  
  /**
   * Handle SET_DIMENSION message (host only)
   */
  handleSetDimension(clientId, dimension) {
    if (!this.isHost(clientId)) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'NOT_HOST',
        message: 'Only the host can change game dimension'
      });
      return false;
    }
    
    const success = this.gameState.setDimension(dimension);
    if (success) {
      // Reset physics engine when dimension changes
      this.physicsEngine = null;
      this.broadcastLobbyState();
    }
    return success;
  }
  
  /**
   * Handle SET_SETTINGS message (host only)
   */
  handleSetSettings(clientId, settings) {
    if (!this.isHost(clientId)) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'NOT_HOST',
        message: 'Only the host can change game settings'
      });
      return false;
    }
    
    const success = this.gameState.setSettings(settings);
    if (success) {
      this.broadcastLobbyState();
    }
    return success;
  }
  
  /**
   * Handle SET_SIDE_TYPE message (host only)
   */
  handleSetSideType(clientId, faceIndex, sideType) {
    if (!this.isHost(clientId)) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'NOT_HOST',
        message: 'Only the host can configure sides'
      });
      return false;
    }
    
    const success = this.gameState.setFaceType(faceIndex, sideType);
    if (success) {
      this.broadcastLobbyState();
    }
    return success;
  }
  
  /**
   * Handle SELECT_SIDE message
   */
  handleSelectSide(clientId, faceIndex) {
    const face = this.gameState.faces[faceIndex];
    
    if (!face) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'INVALID_FACE',
        message: 'Invalid face index'
      });
      return false;
    }
    
    if (face.type !== SIDE_TYPES.PLAYER) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'NOT_PLAYER_FACE',
        message: 'This side is not configured for a player'
      });
      return false;
    }
    
    if (face.playerId && face.playerId !== clientId) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'FACE_TAKEN',
        message: 'This side is already taken by another player'
      });
      return false;
    }
    
    const success = this.gameState.assignPlayer(faceIndex, clientId);
    if (success) {
      this.broadcastLobbyState();
    }
    return success;
  }
  
  /**
   * Handle READY message
   */
  handleReady(clientId, ready = true) {
    const success = this.gameState.setReady(clientId, ready);
    if (success) {
      this.broadcastLobbyState();
    }
    return success;
  }
  
  /**
   * Handle INPUT_UPDATE message
   */
  handleInputUpdate(clientId, position, inputType) {
    const faceIndex = this.gameState.getPlayerFace(clientId);
    if (faceIndex === -1) {
      return false;
    }
    
    return this.gameState.updatePaddle(faceIndex, position, inputType);
  }
  
  /**
   * Handle PHONE_INPUT message
   */
  handlePhoneInput(phoneId, position) {
    const phone = this.phones.get(phoneId);
    if (!phone) {
      return false;
    }
    
    return this.gameState.updatePaddle(phone.faceIndex, position, 'phone');
  }
  
  /**
   * Handle START_GAME message (host only)
   */
  handleStartGame(clientId) {
    if (!this.isHost(clientId)) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'NOT_HOST',
        message: 'Only the host can start the game'
      });
      return false;
    }
    
    if (!this.gameState.canStartGame()) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'NOT_READY',
        message: 'Not all players are ready'
      });
      return false;
    }
    
    // Create physics engine for this game
    this.physicsEngine = new PhysicsEngine(
      this.gameState.dimension,
      this.gameState.settings
    );
    
    // Start the game with countdown
    const success = this.gameState.startGame();
    if (success) {
      // Reset ball using physics engine
      this.physicsEngine.resetBall(this.gameState.ball);
      this.startCountdown();
    }
    return success;
  }
  
  /**
   * Start countdown before game begins
   */
  startCountdown() {
    this.countdownValue = 3;
    
    // Broadcast countdown start
    this.broadcast(MESSAGE_TYPES.START_GAME, {
      countdown: this.countdownValue,
      initialState: this.gameState.serializeGameState()
    });
    
    // Countdown interval
    this.countdownInterval = setInterval(() => {
      this.countdownValue--;
      
      if (this.countdownValue <= 0) {
        clearInterval(this.countdownInterval);
        this.countdownInterval = null;
        
        // Start actual game
        this.gameState.setPlaying();
        this.startGameLoop();
      } else {
        // Broadcast countdown update
        this.broadcast(MESSAGE_TYPES.START_GAME, {
          countdown: this.countdownValue,
          initialState: this.gameState.serializeGameState()
        });
      }
    }, 1000);
    
    console.log(`[GameRoom ${this.roomCode}] Countdown started`);
  }
  
  /**
   * Start the game loop
   */
  startGameLoop() {
    if (this.gameLoopInterval) {
      clearInterval(this.gameLoopInterval);
    }
    
    const tickInterval = 1000 / this.tickRate;
    this.lastTickTime = Date.now();
    
    this.gameLoopInterval = setInterval(() => {
      this.gameTick();
    }, tickInterval);
    
    console.log(`[GameRoom ${this.roomCode}] Game loop started at ${this.tickRate}Hz`);
  }
  
  /**
   * Stop the game loop
   */
  stopGameLoop() {
    if (this.gameLoopInterval) {
      clearInterval(this.gameLoopInterval);
      this.gameLoopInterval = null;
      console.log(`[GameRoom ${this.roomCode}] Game loop stopped`);
    }
    
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
  }
  
  /**
   * Single game tick - called at tickRate frequency
   */
  gameTick() {
    if (this.gameState.status !== GAME_STATES.PLAYING) {
      return;
    }
    
    const now = Date.now();
    const deltaTime = (now - this.lastTickTime) / 1000; // Convert to seconds
    this.lastTickTime = now;
    
    // Clamp deltaTime to prevent physics explosions on lag spikes
    const clampedDeltaTime = Math.min(deltaTime, 0.1);
    
    // Update tick counter
    this.gameState.updateTick();
    
    // Update AI paddles
    this.updateAI(clampedDeltaTime);
    
    // Update paddle positions (for keyboard smooth movement)
    this.updatePaddles(clampedDeltaTime);
    
    // Physics update
    if (this.physicsEngine) {
      const events = this.physicsEngine.update(this.gameState, clampedDeltaTime);
      this.handlePhysicsEvents(events);
    }
    
    // Broadcast state to all clients
    this.broadcastGameState();
  }
  
  /**
   * Handle physics events (scores, bounces, etc.)
   * @param {Array} events - Array of physics events
   */
  handlePhysicsEvents(events) {
    const now = Date.now();
    
    for (const event of events) {
      switch (event.type) {
        case PHYSICS_EVENTS.SCORE:
          // Prevent rapid rescoring during reset
          if (now - this.scoreResetTime < this.scoreResetCooldown) {
            break;
          }
          
          // Add score to the opposite face (the attacker scores, not the defender)
          const oppositeFace = this.gameState.getOppositeFace(event.faceIndex);
          
          // Only score if the scoring face has a player/AI
          if (this.gameState.hasPaddle(oppositeFace)) {
            this.gameState.addScore(oppositeFace);
          }
          
          // Broadcast score update
          this.broadcast(MESSAGE_TYPES.SCORE_UPDATE, {
            scoredBy: oppositeFace,
            scoredOn: event.faceIndex,
            scores: [...this.gameState.scores]
          });
          
          // Check for game over
          const scoreToWin = this.gameState.settings.scoreToWin || 11;
          const maxScore = Math.max(...this.gameState.scores);
          if (maxScore >= scoreToWin) {
            this.handleGameOver();
            return;
          }
          
          // Reset ball after score
          this.physicsEngine.resetBall(this.gameState.ball, event.faceIndex);
          this.scoreResetTime = now;
          
          console.log(`[GameRoom ${this.roomCode}] Score! Face ${oppositeFace} scored. Scores: ${this.gameState.scores.join(', ')}`);
          break;
          
        case PHYSICS_EVENTS.PADDLE_HIT:
          // Broadcast paddle hit for sound effects
          this.broadcast(MESSAGE_TYPES.GAME_STATE, {
            event: 'paddle_hit',
            faceIndex: event.faceIndex,
            position: event.position
          });
          break;
          
        case PHYSICS_EVENTS.WALL_BOUNCE:
          // Broadcast wall bounce for sound effects
          this.broadcast(MESSAGE_TYPES.GAME_STATE, {
            event: 'wall_bounce',
            axis: event.axis,
            position: event.position
          });
          break;
      }
    }
  }
  
  /**
   * Handle game over when a player wins
   */
  handleGameOver() {
    this.stopGameLoop();
    
    // Find winner (highest score)
    let winnerIndex = 0;
    let maxScore = this.gameState.scores[0];
    for (let i = 1; i < this.gameState.scores.length; i++) {
      if (this.gameState.scores[i] > maxScore) {
        maxScore = this.gameState.scores[i];
        winnerIndex = i;
      }
    }
    
    const winnerId = this.gameState.faces[winnerIndex].playerId;
    
    this.broadcast(MESSAGE_TYPES.GAME_OVER, {
      winner: {
        faceIndex: winnerIndex,
        playerId: winnerId,
        score: maxScore
      },
      finalScores: [...this.gameState.scores],
      reason: 'SCORE_LIMIT'
    });
    
    // Set game state to game over
    this.gameState.status = GAME_STATES.GAME_OVER;
    
    console.log(`[GameRoom ${this.roomCode}] Game over! Winner: face ${winnerIndex} with ${maxScore} points`);
  }
  
  /**
   * Update AI paddles
   * @param {number} deltaTime - Time since last update
   */
  updateAI(deltaTime) {
    for (const face of this.gameState.faces) {
      if (face.type !== SIDE_TYPES.AI) {
        continue;
      }
      
      const aiSettings = this.gameState.settings.ai || {};
      
      // Predict where ball will intercept this face's plane
      const targetPosition = this.predictBallPosition(face.index);
      
      // Add some error to AI targeting
      const error = aiSettings.positionError || 0.5;
      const noisyTarget = targetPosition.map(t =>
        t + (Math.random() - 0.5) * 2 * error
      );
      
      // Move toward target with speed limit
      const currentPosition = face.paddle.position;
      const maxSpeed = (aiSettings.maxSpeed || 6) * deltaTime;
      
      const newPosition = [];
      for (let i = 0; i < currentPosition.length; i++) {
        const diff = noisyTarget[i] - currentPosition[i];
        const move = Math.sign(diff) * Math.min(Math.abs(diff), maxSpeed);
        newPosition.push(currentPosition[i] + move);
      }
      
      // Clamp to paddle bounds
      if (this.physicsEngine) {
        const clampedPosition = this.physicsEngine.clampPaddlePosition(newPosition, face.index);
        face.paddle.position = clampedPosition;
        face.paddle.targetPosition = clampedPosition;
      }
    }
  }
  
  /**
   * Predict where ball will be when it reaches a face
   * @param {number} faceIndex - Face to predict for
   * @returns {number[]} Predicted position on face plane
   */
  predictBallPosition(faceIndex) {
    if (!this.physicsEngine) {
      return new Array(this.gameState.dimension - 1).fill(0);
    }
    
    const axis = this.physicsEngine.getFaceAxis(faceIndex);
    const sign = this.physicsEngine.getFaceSign(faceIndex);
    const boundary = sign > 0 ? 1 : -1;
    
    const ball = this.gameState.ball;
    
    // If ball is moving away from this face, just return current projection
    if (Math.sign(ball.velocity[axis]) !== sign) {
      // Ball moving away, project current position
      const projection = [];
      for (let i = 0; i < this.gameState.dimension; i++) {
        if (i !== axis) {
          projection.push(ball.position[i]);
        }
      }
      return projection;
    }
    
    // Calculate time to reach face
    const distanceToFace = Math.abs(boundary - ball.position[axis]);
    const speed = Math.abs(ball.velocity[axis]);
    if (speed < 0.001) {
      return new Array(this.gameState.dimension - 1).fill(0);
    }
    
    const timeToFace = distanceToFace / speed;
    
    // Predict position at that time (simple linear prediction)
    const prediction = [];
    for (let i = 0; i < this.gameState.dimension; i++) {
      if (i !== axis) {
        let predictedCoord = ball.position[i] + ball.velocity[i] * timeToFace;
        // Simple bounce prediction: reflect at boundaries
        while (predictedCoord < -1 || predictedCoord > 1) {
          if (predictedCoord < -1) {
            predictedCoord = -2 - predictedCoord;
          } else if (predictedCoord > 1) {
            predictedCoord = 2 - predictedCoord;
          }
        }
        prediction.push(predictedCoord);
      }
    }
    
    return prediction;
  }
  
  /**
   * Update paddle positions for smooth keyboard movement
   * @param {number} deltaTime - Time since last update
   */
  updatePaddles(deltaTime) {
    const paddleSpeed = this.gameState.settings.paddleSpeed || 8;
    
    for (const face of this.gameState.faces) {
      if (face.type !== SIDE_TYPES.PLAYER) {
        continue;
      }
      
      const current = face.paddle.position;
      const target = face.paddle.targetPosition;
      
      // Smooth movement toward target
      const newPosition = [];
      for (let i = 0; i < current.length; i++) {
        const diff = target[i] - current[i];
        const maxMove = paddleSpeed * deltaTime;
        const move = Math.sign(diff) * Math.min(Math.abs(diff), maxMove);
        newPosition.push(current[i] + move);
      }
      
      face.paddle.position = newPosition;
    }
  }
  
  /**
   * Handle PAUSE_GAME message
   */
  handlePauseGame(clientId) {
    // Any player can pause
    const success = this.gameState.pauseGame();
    if (success) {
      this.stopGameLoop();
      this.broadcast(MESSAGE_TYPES.PAUSE_GAME, {
        pausedBy: clientId
      });
    }
    return success;
  }
  
  /**
   * Handle RESUME_GAME message (host only)
   */
  handleResumeGame(clientId) {
    if (!this.isHost(clientId)) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'NOT_HOST',
        message: 'Only the host can resume the game'
      });
      return false;
    }
    
    const success = this.gameState.resumeGame();
    if (success) {
      this.lastTickTime = Date.now();
      this.startGameLoop();
      this.broadcast(MESSAGE_TYPES.RESUME_GAME, {});
    }
    return success;
  }
  
  /**
   * Handle RESET_GAME message (host only)
   */
  handleResetGame(clientId) {
    if (!this.isHost(clientId)) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'NOT_HOST',
        message: 'Only the host can reset the game'
      });
      return false;
    }
    
    this.stopGameLoop();
    const success = this.gameState.resetGame();
    if (success) {
      this.broadcastLobbyState();
    }
    return success;
  }
  
  /**
   * Handle END_GAME message (host only)
   */
  handleEndGame(clientId, reason = 'HOST_ENDED') {
    if (!this.isHost(clientId)) {
      this.sendTo(clientId, MESSAGE_TYPES.ERROR, {
        code: 'NOT_HOST',
        message: 'Only the host can end the game'
      });
      return false;
    }
    
    this.stopGameLoop();
    
    // Find winner (highest score)
    let winnerIndex = 0;
    let maxScore = this.gameState.scores[0];
    for (let i = 1; i < this.gameState.scores.length; i++) {
      if (this.gameState.scores[i] > maxScore) {
        maxScore = this.gameState.scores[i];
        winnerIndex = i;
      }
    }
    
    const winnerId = this.gameState.faces[winnerIndex].playerId;
    
    this.broadcast(MESSAGE_TYPES.END_GAME, {
      winner: {
        faceIndex: winnerIndex,
        playerId: winnerId
      },
      finalScores: [...this.gameState.scores],
      reason
    });
    
    // Reset to lobby
    this.gameState.resetGame();
    this.broadcastLobbyState();
    
    return true;
  }
  
  /**
   * Check if room is empty
   */
  isEmpty() {
    return this.clients.size === 0 && this.phones.size === 0;
  }
  
  /**
   * Clean up room resources
   */
  destroy() {
    this.stopGameLoop();
    this.clients.clear();
    this.phones.clear();
    console.log(`[GameRoom ${this.roomCode}] Room destroyed`);
  }
}

export default GameRoom;
