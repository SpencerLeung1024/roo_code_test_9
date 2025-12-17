/**
 * Shared Constants - Pong-ND
 * 
 * Constants shared between client and server for game configuration,
 * message types, and other shared definitions.
 */

/**
 * Default game settings
 * These can be modified by the host before starting a game
 */
export const DEFAULT_SETTINGS = {
  // Ball/point settings
  pointSpeed: 1.5,            // Units per second (normalized -1 to 1 space)
  pointSpeedIncrease: 0.05,   // Speed increase per hit
  maxPointSpeed: 5,           // Maximum ball speed
  
  // Paddle settings
  paddleSpeed: 4,             // Units per second (for keyboard control)
  paddleSize: {
    '2d': 0.3,                // Paddle width as fraction of side length
    '3d': 0.25,               // Paddle size as fraction of face size
    '4d': 0.2                 // Paddle size as fraction of face size
  },
  
  // Play area settings
  playAreaSize: 10,           // Units for each dimension
  
  // Bounce settings
  maxBounceAngle: 75,         // Maximum angle in degrees when ball hits paddle edge
  
  // AI settings
  ai: {
    positionError: 0.5,       // Random error in paddle positioning (units)
    reactionDelay: 100,       // Milliseconds before AI reacts to ball
    maxSpeed: 6,              // Maximum paddle movement speed for AI
    difficultyMultiplier: 1.0 // Scales all AI parameters (higher = harder)
  },
  
  // Scoring
  scoreToWin: 11,             // Points needed to win
  
  // Network settings
  tickRate: 60,               // Server updates per second
  interpolationDelay: 100     // Client-side interpolation delay (ms)
};

/**
 * Supported game dimensions
 */
export const GAME_DIMENSIONS = {
  TWO_D: 2,
  THREE_D: 3,
  FOUR_D: 4
};

/**
 * Number of faces (playable sides) per dimension
 * 2D: 4 sides (square)
 * 3D: 6 faces (cube)
 * 4D: 8 cells (hypercube - 8 cubic "faces")
 */
export const FACES_PER_DIMENSION = {
  2: 4,
  3: 6,
  4: 8
};

/**
 * Axis labels for each dimension
 */
export const AXIS_LABELS = {
  2: ['X', 'Y'],
  3: ['X', 'Y', 'Z'],
  4: ['X', 'Y', 'Z', 'W']
};

/**
 * Face labels for player positions
 * Indexing follows: 2*axis + (sign > 0 ? 1 : 0)
 * So each axis has: negative side first, positive side second
 * - X axis: 0=Left(-X), 1=Right(+X)
 * - Y axis: 2=Bottom(-Y), 3=Top(+Y)
 * - Z axis: 4=Back(-Z), 5=Front(+Z)
 * - W axis: 6=Ana(-W), 7=Kata(+W)
 */
export const FACE_LABELS = {
  2: ['Left', 'Right', 'Bottom', 'Top'],
  3: ['Left', 'Right', 'Bottom', 'Top', 'Back', 'Front'],
  4: ['Left', 'Right', 'Bottom', 'Top', 'Back', 'Front', 'Ana', 'Kata']
};

/**
 * WebSocket message types for client-server communication
 */
export const MESSAGE_TYPES = {
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  HEARTBEAT: 'heartbeat',
  
  // Room management
  CREATE_ROOM: 'create_room',
  JOIN_ROOM: 'join_room',
  LEAVE_ROOM: 'leave_room',
  ROOM_UPDATE: 'room_update',
  
  // Game configuration (host only)
  SET_DIMENSION: 'set_dimension',
  SET_SETTINGS: 'set_settings',
  SET_SIDE_TYPE: 'set_side_type',  // Player, AI, or Wall
  
  // Player actions
  SELECT_SIDE: 'select_side',
  READY: 'ready',
  UNREADY: 'unready',
  
  // Game flow
  START_GAME: 'start_game',
  PAUSE_GAME: 'pause_game',
  RESUME_GAME: 'resume_game',
  END_GAME: 'end_game',
  RESET_GAME: 'reset_game',
  
  // Gameplay
  INPUT_UPDATE: 'input_update',       // Client sends paddle input
  GAME_STATE: 'game_state',           // Server broadcasts game state
  SCORE_UPDATE: 'score_update',       // Point scored
  GAME_OVER: 'game_over',             // Game finished
  
  // Phone controller
  PHONE_CONNECT: 'phone_connect',
  PHONE_DISCONNECT: 'phone_disconnect',
  PHONE_INPUT: 'phone_input',
  PHONE_CALIBRATE: 'phone_calibrate',
  
  // QR Code
  REQUEST_QR: 'request_qr',
  QR_DATA: 'qr_data',
  
  // Errors
  ERROR: 'error'
};

/**
 * Side types - what controls each side of the arena
 */
export const SIDE_TYPES = {
  WALL: 'wall',       // Solid wall, ball bounces
  PLAYER: 'player',   // Human player with paddle
  AI: 'ai'            // Computer-controlled paddle
};

/**
 * Input types for paddle control
 */
export const INPUT_TYPES = {
  KEYBOARD: 'keyboard',
  MOUSE: 'mouse',
  PHONE: 'phone'
};

/**
 * Game states
 */
export const GAME_STATES = {
  LOBBY: 'lobby',           // Waiting for players, configuring
  COUNTDOWN: 'countdown',   // Starting countdown
  PLAYING: 'playing',       // Active gameplay
  PAUSED: 'paused',         // Game paused
  GAME_OVER: 'game_over'    // Game finished
};

/**
 * Keyboard control mappings
 */
export const KEY_BINDINGS = {
  // X axis control (all dimensions)
  LEFT: ['KeyA', 'ArrowLeft'],
  RIGHT: ['KeyD', 'ArrowRight'],
  
  // Y axis control (3D and 4D)
  UP: ['KeyW', 'ArrowUp'],
  DOWN: ['KeyS', 'ArrowDown'],
  
  // Z axis control (4D only)
  FORWARD: ['KeyR'],
  BACKWARD: ['KeyF'],
  
  // Game controls
  PAUSE: ['Escape', 'KeyP'],
  READY: ['Space']
};

/**
 * Color palette for players and UI
 */
export const COLORS = {
  PLAYER_1: 0x00d4ff,   // Cyan
  PLAYER_2: 0xff4444,   // Red
  PLAYER_3: 0x00ff88,   // Green
  PLAYER_4: 0xffaa00,   // Orange
  PLAYER_5: 0xaa44ff,   // Purple
  PLAYER_6: 0xff44aa,   // Pink
  PLAYER_7: 0xffff00,   // Yellow
  PLAYER_8: 0x44ffff,   // Light cyan
  
  BALL: 0xffffff,       // White
  WALL: 0x333344,       // Dark gray
  GRID: 0x222233,       // Darker gray
  
  BACKGROUND: 0x0a0a0a  // Near black
};
