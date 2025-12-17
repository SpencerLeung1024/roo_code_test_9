const GAME_SETTINGS = {
  // Ball settings
  BALL_SPEED: 0.02,
  BALL_MAX_SPEED: 0.05,
  BALL_RADIUS: 0.05,
  
  // Paddle settings
  PADDLE_SPEED: 0.05,
  PADDLE_MAX_SPEED: 0.1,
  PADDLE_SIZE_2D: 0.3,
  PADDLE_SIZE_3D: 0.3,
  PADDLE_SIZE_4D: 0.3,
  
  // Game area settings
  PLAY_AREA_SIZE_2D: 2.0,
  PLAY_AREA_SIZE_3D: 2.0,
  PLAY_AREA_SIZE_4D: 2.0,
  
  // Physics settings
  MAX_BOUNCE_ANGLE: Math.PI / 3,
  FRICTION: 0.99,
  
  // Computer opponent settings
  COMPUTER_ERROR: 0.1,
  COMPUTER_MAX_SPEED: 0.03,
  COMPUTER_REACTION_TIME: 0.5,
  
  // Game modes
  DIMENSIONS: {
    '2D': 2,
    '3D': 3,
    '4D': 4
  },
  
  // Player sides for each dimension
  SIDES_2D: 4,
  SIDES_3D: 6,
  SIDES_4D: 8,
  
  // Update rates
  SERVER_TICK_RATE: 60,
  CLIENT_RENDER_RATE: 60
};

const EVENTS = {
  // Server to client
  GAME_JOINED: 'gameJoined',
  PLAYER_JOINED: 'playerJoined',
  PLAYER_LEFT: 'playerLeft',
  GAME_STATE_UPDATE: 'gameStateUpdate',
  SETTINGS_UPDATED: 'settingsUpdated',
  BALL_RESET: 'ballReset',
  SCORE_UPDATE: 'scoreUpdate',
  
  // Client to server
  JOIN_GAME: 'joinGame',
  PLAYER_INPUT: 'playerInput',
  UPDATE_SETTINGS: 'updateSettings',
  REQUEST_QR_CODE: 'requestQrCode',
  
  // Phone to server
  PHONE_CONNECT: 'phoneConnect',
  PHONE_INPUT: 'phoneInput',
  PHONE_CALIBRATE: 'phoneCalibrate'
};

const INPUT_TYPES = {
  KEYBOARD: 'keyboard',
  MOUSE: 'mouse',
  PHONE: 'phone'
};

const PLAYER_TYPES = {
  HUMAN: 'human',
  COMPUTER: 'computer',
  WALL: 'wall'
};

module.exports = {
  GAME_SETTINGS,
  EVENTS,
  INPUT_TYPES,
  PLAYER_TYPES
};