/**
 * GameState - Manages all game state for a single game room
 * 
 * This class tracks:
 * - Current game dimension (2, 3, or 4)
 * - Game settings
 * - Player slots and their states
 * - Ball position and velocity (N-dimensional)
 * - Paddle positions for each player
 * - Scores for each side
 * - Game status (lobby, playing, paused)
 */

import {
  DEFAULT_SETTINGS,
  GAME_DIMENSIONS,
  FACES_PER_DIMENSION,
  SIDE_TYPES,
  GAME_STATES
} from '../shared/constants.js';

/**
 * GameState class - Single source of truth for game state
 */
export class GameState {
  constructor(dimension = GAME_DIMENSIONS.TWO_D) {
    console.log(`[GameState] Creating new game state with dimension: ${dimension}`);
    
    // Game configuration
    this.dimension = dimension;
    this.settings = { ...DEFAULT_SETTINGS };
    
    // Game status
    this.status = GAME_STATES.LOBBY;
    this.tick = 0;
    
    // Initialize sides/faces based on dimension
    this.numFaces = FACES_PER_DIMENSION[dimension];
    this.faces = this._initializeFaces();
    
    // Ball state (N-dimensional position and velocity)
    this.ball = {
      position: this._createZeroVector(),
      velocity: this._createZeroVector()
    };
    
    // Scores for each face
    this.scores = new Array(this.numFaces).fill(0);
    
    // Timestamps for synchronization
    this.lastUpdate = Date.now();
    this.gameStartTime = null;
    
    console.log(`[GameState] Initialized with ${this.numFaces} faces`);
  }
  
  /**
   * Create a zero vector with the correct number of dimensions
   */
  _createZeroVector() {
    return new Array(this.dimension).fill(0);
  }
  
  /**
   * Create a random unit vector for ball direction
   */
  _createRandomDirection() {
    const vec = [];
    let magnitude = 0;
    
    // Generate random components
    for (let i = 0; i < this.dimension; i++) {
      const component = (Math.random() - 0.5) * 2;
      vec.push(component);
      magnitude += component * component;
    }
    
    // Normalize to unit vector
    magnitude = Math.sqrt(magnitude);
    return vec.map(v => v / magnitude);
  }
  
  /**
   * Initialize faces with default configuration
   * All faces start as walls
   */
  _initializeFaces() {
    const faces = [];
    
    for (let i = 0; i < this.numFaces; i++) {
      faces.push({
        index: i,
        type: SIDE_TYPES.WALL,         // Default to wall
        playerId: null,                 // Client ID if human player
        playerName: null,               // Display name
        phoneSecret: null,              // Secret for phone connection
        phoneConnected: false,          // Whether a phone is linked
        ready: false,                   // Ready to start
        paddle: this._createPaddleState() // Paddle position
      });
    }
    
    return faces;
  }
  
  /**
   * Create initial paddle state for a face
   * Paddle position is (N-1) dimensional (one less than game dimension)
   */
  _createPaddleState() {
    const paddleDimensions = this.dimension - 1;
    return {
      position: new Array(paddleDimensions).fill(0),
      targetPosition: new Array(paddleDimensions).fill(0)
    };
  }
  
  /**
   * Set the game dimension - resets faces and ball
   */
  setDimension(dimension) {
    if (this.status !== GAME_STATES.LOBBY) {
      console.log('[GameState] Cannot change dimension while game is running');
      return false;
    }
    
    if (![2, 3, 4].includes(dimension)) {
      console.log(`[GameState] Invalid dimension: ${dimension}`);
      return false;
    }
    
    console.log(`[GameState] Changing dimension from ${this.dimension} to ${dimension}`);
    
    this.dimension = dimension;
    this.numFaces = FACES_PER_DIMENSION[dimension];
    this.faces = this._initializeFaces();
    this.ball = {
      position: this._createZeroVector(),
      velocity: this._createZeroVector()
    };
    this.scores = new Array(this.numFaces).fill(0);
    
    return true;
  }
  
  /**
   * Update game settings
   */
  setSettings(newSettings) {
    if (this.status !== GAME_STATES.LOBBY) {
      console.log('[GameState] Cannot change settings while game is running');
      return false;
    }
    
    this.settings = {
      ...this.settings,
      ...newSettings
    };
    
    console.log('[GameState] Settings updated:', this.settings);
    return true;
  }
  
  /**
   * Set the type for a specific face (PLAYER, AI, or WALL)
   */
  setFaceType(faceIndex, type) {
    if (faceIndex < 0 || faceIndex >= this.numFaces) {
      console.log(`[GameState] Invalid face index: ${faceIndex}`);
      return false;
    }
    
    if (!Object.values(SIDE_TYPES).includes(type)) {
      console.log(`[GameState] Invalid side type: ${type}`);
      return false;
    }
    
    const face = this.faces[faceIndex];
    
    // If changing from PLAYER to something else, clear player data
    if (face.type === SIDE_TYPES.PLAYER && type !== SIDE_TYPES.PLAYER) {
      face.playerId = null;
      face.playerName = null;
      face.phoneSecret = null;
      face.phoneConnected = false;
      face.ready = false;
    }
    
    face.type = type;
    console.log(`[GameState] Face ${faceIndex} set to type: ${type}`);
    
    return true;
  }
  
  /**
   * Assign a player to a face
   */
  assignPlayer(faceIndex, playerId, playerName = null) {
    if (faceIndex < 0 || faceIndex >= this.numFaces) {
      console.log(`[GameState] Invalid face index: ${faceIndex}`);
      return false;
    }
    
    const face = this.faces[faceIndex];
    
    // Check if face is configured for a player
    if (face.type !== SIDE_TYPES.PLAYER) {
      console.log(`[GameState] Face ${faceIndex} is not a player face`);
      return false;
    }
    
    // Check if face is already taken
    if (face.playerId !== null && face.playerId !== playerId) {
      console.log(`[GameState] Face ${faceIndex} is already taken by ${face.playerId}`);
      return false;
    }
    
    // Remove player from any other face they might be on
    for (const f of this.faces) {
      if (f.playerId === playerId && f.index !== faceIndex) {
        f.playerId = null;
        f.playerName = null;
        f.ready = false;
        console.log(`[GameState] Removed player ${playerId} from face ${f.index}`);
      }
    }
    
    // Assign to new face
    face.playerId = playerId;
    face.playerName = playerName || `Player ${faceIndex + 1}`;
    face.ready = false;
    
    console.log(`[GameState] Player ${playerId} assigned to face ${faceIndex}`);
    return true;
  }
  
  /**
   * Remove a player from their face
   */
  removePlayer(playerId) {
    for (const face of this.faces) {
      if (face.playerId === playerId) {
        face.playerId = null;
        face.playerName = null;
        face.phoneSecret = null;
        face.phoneConnected = false;
        face.ready = false;
        console.log(`[GameState] Removed player ${playerId} from face ${face.index}`);
        return face.index;
      }
    }
    return -1;
  }
  
  /**
   * Get the face index for a player
   */
  getPlayerFace(playerId) {
    for (const face of this.faces) {
      if (face.playerId === playerId) {
        return face.index;
      }
    }
    return -1;
  }
  
  /**
   * Get the type of a side/face
   * @param {number} faceIndex - Face index
   * @returns {string} 'player', 'ai', or 'wall'
   */
  getSideType(faceIndex) {
    if (faceIndex < 0 || faceIndex >= this.numFaces) {
      return SIDE_TYPES.WALL;
    }
    return this.faces[faceIndex].type;
  }
  
  /**
   * Get paddle position for a face (N-1 dimensional)
   * @param {number} faceIndex - Face index
   * @returns {number[]} Paddle position array
   */
  getPaddlePosition(faceIndex) {
    if (faceIndex < 0 || faceIndex >= this.numFaces) {
      return new Array(this.dimension - 1).fill(0);
    }
    const face = this.faces[faceIndex];
    return [...face.paddle.position];
  }
  
  /**
   * Set ball position directly (used by physics engine)
   * @param {number[]} position - New ball position
   */
  setBallPosition(position) {
    if (Array.isArray(position) && position.length === this.dimension) {
      this.ball.position = [...position];
    }
  }
  
  /**
   * Set ball velocity directly (used by physics engine)
   * @param {number[]} velocity - New ball velocity
   */
  setBallVelocity(velocity) {
    if (Array.isArray(velocity) && velocity.length === this.dimension) {
      this.ball.velocity = [...velocity];
    }
  }
  
  /**
   * Get the face that is opposite to a given face
   * @param {number} faceIndex - Face index
   * @returns {number} Opposite face index
   */
  getOppositeFace(faceIndex) {
    // Opposite face: same axis, different sign
    // 0 <-> 1, 2 <-> 3, 4 <-> 5, 6 <-> 7
    if (faceIndex % 2 === 0) {
      return faceIndex + 1;
    } else {
      return faceIndex - 1;
    }
  }
  
  /**
   * Check if a face has a player or AI (not a wall)
   * @param {number} faceIndex - Face index
   * @returns {boolean} True if face has a paddle
   */
  hasPaddle(faceIndex) {
    if (faceIndex < 0 || faceIndex >= this.numFaces) {
      return false;
    }
    const type = this.faces[faceIndex].type;
    return type === SIDE_TYPES.PLAYER || type === SIDE_TYPES.AI;
  }
  
  /**
   * Set phone secret for a player's face
   */
  setPhoneSecret(faceIndex, secret) {
    if (faceIndex < 0 || faceIndex >= this.numFaces) {
      return false;
    }
    
    this.faces[faceIndex].phoneSecret = secret;
    console.log(`[GameState] Set phone secret for face ${faceIndex}`);
    return true;
  }
  
  /**
   * Validate phone secret and mark as connected
   */
  connectPhone(secret) {
    for (const face of this.faces) {
      if (face.phoneSecret === secret) {
        face.phoneConnected = true;
        console.log(`[GameState] Phone connected to face ${face.index}`);
        return {
          faceIndex: face.index,
          playerId: face.playerId
        };
      }
    }
    return null;
  }
  
  /**
   * Set ready state for a player
   */
  setReady(playerId, ready = true) {
    const faceIndex = this.getPlayerFace(playerId);
    if (faceIndex === -1) {
      return false;
    }
    
    this.faces[faceIndex].ready = ready;
    console.log(`[GameState] Player ${playerId} ready state: ${ready}`);
    return true;
  }
  
  /**
   * Check if all player faces have ready players
   */
  canStartGame() {
    for (const face of this.faces) {
      if (face.type === SIDE_TYPES.PLAYER) {
        if (!face.playerId || !face.ready) {
          return false;
        }
      }
    }
    return true;
  }
  
  /**
   * Update paddle position for a face
   */
  updatePaddle(faceIndex, position, inputType = 'keyboard') {
    if (faceIndex < 0 || faceIndex >= this.numFaces) {
      return false;
    }
    
    const face = this.faces[faceIndex];
    const paddleDim = this.dimension - 1;
    
    // Validate position array
    if (!Array.isArray(position) || position.length !== paddleDim) {
      return false;
    }
    
    // Clamp position to valid range [-0.5, 0.5] of play area
    const halfSize = this.settings.playAreaSize / 2;
    const clampedPosition = position.map(p => 
      Math.max(-halfSize, Math.min(halfSize, p))
    );
    
    // For keyboard, set target; for mouse/phone, set directly
    if (inputType === 'keyboard') {
      face.paddle.targetPosition = clampedPosition;
    } else {
      face.paddle.position = clampedPosition;
      face.paddle.targetPosition = clampedPosition;
    }
    
    return true;
  }
  
  /**
   * Start the game
   */
  startGame() {
    if (this.status !== GAME_STATES.LOBBY) {
      console.log('[GameState] Cannot start: not in lobby state');
      return false;
    }
    
    // Reset scores
    this.scores = new Array(this.numFaces).fill(0);
    
    // Reset ball to center with random direction
    this.ball.position = this._createZeroVector();
    const direction = this._createRandomDirection();
    const speed = this.settings.pointSpeed;
    this.ball.velocity = direction.map(d => d * speed);
    
    // Reset paddles
    for (const face of this.faces) {
      face.paddle.position = new Array(this.dimension - 1).fill(0);
      face.paddle.targetPosition = new Array(this.dimension - 1).fill(0);
    }
    
    // Update state
    this.status = GAME_STATES.COUNTDOWN;
    this.tick = 0;
    this.gameStartTime = Date.now();
    
    console.log('[GameState] Game started!');
    return true;
  }
  
  /**
   * Set game to playing state (after countdown)
   */
  setPlaying() {
    if (this.status === GAME_STATES.COUNTDOWN) {
      this.status = GAME_STATES.PLAYING;
      console.log('[GameState] Game now playing');
      return true;
    }
    return false;
  }
  
  /**
   * Pause the game
   */
  pauseGame() {
    if (this.status === GAME_STATES.PLAYING) {
      this.status = GAME_STATES.PAUSED;
      console.log('[GameState] Game paused');
      return true;
    }
    return false;
  }
  
  /**
   * Resume the game
   */
  resumeGame() {
    if (this.status === GAME_STATES.PAUSED) {
      this.status = GAME_STATES.PLAYING;
      console.log('[GameState] Game resumed');
      return true;
    }
    return false;
  }
  
  /**
   * Reset game to lobby state
   */
  resetGame() {
    this.status = GAME_STATES.LOBBY;
    this.tick = 0;
    this.scores = new Array(this.numFaces).fill(0);
    this.ball = {
      position: this._createZeroVector(),
      velocity: this._createZeroVector()
    };
    
    // Reset ready states
    for (const face of this.faces) {
      face.ready = false;
    }
    
    console.log('[GameState] Game reset to lobby');
    return true;
  }
  
  /**
   * Record a score
   */
  addScore(faceIndex) {
    if (faceIndex >= 0 && faceIndex < this.numFaces) {
      this.scores[faceIndex]++;
      console.log(`[GameState] Face ${faceIndex} scored! New score: ${this.scores[faceIndex]}`);
      return true;
    }
    return false;
  }
  
  /**
   * Update tick counter and timestamp
   */
  updateTick() {
    this.tick++;
    this.lastUpdate = Date.now();
  }
  
  /**
   * Serialize state for network transmission - lobby version
   */
  serializeLobbyState() {
    return {
      dimension: this.dimension,
      settings: this.settings,
      status: this.status,
      faces: this.faces.map(face => ({
        index: face.index,
        type: face.type,
        playerId: face.playerId,
        playerName: face.playerName,
        phoneConnected: face.phoneConnected,
        ready: face.ready
      })),
      canStart: this.canStartGame()
    };
  }
  
  /**
   * Serialize state for network transmission - game version
   */
  serializeGameState() {
    return {
      tick: this.tick,
      status: this.status,
      dimension: this.dimension,
      settings: this.settings,
      ball: {
        position: [...this.ball.position],
        velocity: [...this.ball.velocity]
      },
      // Include faces for renderer to create paddles
      faces: this.faces.map(face => ({
        index: face.index,
        type: face.type,
        playerId: face.playerId,
        playerName: face.playerName
      })),
      paddles: this.faces
        .filter(f => f.type !== SIDE_TYPES.WALL)
        .map(face => ({
          faceIndex: face.index,
          position: [...face.paddle.position]
        })),
      scores: [...this.scores],
      timestamp: this.lastUpdate
    };
  }
  
  /**
   * Get full serialized state (combines lobby and game info)
   */
  serializeFullState() {
    return {
      ...this.serializeLobbyState(),
      ...this.serializeGameState()
    };
  }
}

export default GameState;
