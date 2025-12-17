// Shared constants for the game
const GAME_CONSTANTS = {
    // Game dimensions
    DIMENSIONS: {
        '2D': { players: 4, axes: ['x', 'y'] },
        '3D': { players: 6, axes: ['x', 'y', 'z'] },
        '4D': { players: 8, axes: ['x', 'y', 'z', 'w'] }
    },
    
    // Player positions for each dimension
    PLAYER_POSITIONS: {
        '2D': {
            'P1': { x: -1, y: 0, z: 0, w: 0 }, // Left
            'P2': { x: 1, y: 0, z: 0, w: 0 },  // Right
            'P3': { x: 0, y: -1, z: 0, w: 0 }, // Bottom
            'P4': { x: 0, y: 1, z: 0, w: 0 }   // Top
        },
        '3D': {
            'P1': { x: -1, y: 0, z: 0, w: 0 }, // Left
            'P2': { x: 1, y: 0, z: 0, w: 0 },  // Right
            'P3': { x: 0, y: -1, z: 0, w: 0 }, // Bottom
            'P4': { x: 0, y: 1, z: 0, w: 0 },  // Top
            'P5': { x: 0, y: 0, z: -1, w: 0 }, // Back
            'P6': { x: 0, y: 0, z: 1, w: 0 }   // Front
        },
        '4D': {
            'P1': { x: -1, y: 0, z: 0, w: 0 }, // Left
            'P2': { x: 1, y: 0, z: 0, w: 0 },  // Right
            'P3': { x: 0, y: -1, z: 0, w: 0 }, // Bottom
            'P4': { x: 0, y: 1, z: 0, w: 0 },  // Top
            'P5': { x: 0, y: 0, z: -1, w: 0 }, // Back
            'P6': { x: 0, y: 0, z: 1, w: 0 },  // Front
            'P7': { x: 0, y: 0, z: 0, w: -1 }, // Ana (4D negative)
            'P8': { x: 0, y: 0, z: 0, w: 1 }   // Kata (4D positive)
        }
    },
    
    // Default game settings
    DEFAULT_SETTINGS: {
        pointSpeed: 5,
        paddleSpeed: 8,
        playAreaSize: { x: 10, y: 10, z: 10, w: 10 },
        paddleSize: { x: 1, y: 1, z: 1 },
        maxBounceAngle: 45,
        maxScore: 10
    },
    
    // Network events
    NETWORK_EVENTS: {
        // Client to server
        PLAYER_JOIN: 'playerJoin',
        PLAYER_MOVE: 'playerMove',
        GAME_SETTINGS: 'gameSettings',
        START_GAME: 'startGame',
        PAUSE_GAME: 'pauseGame',
        RESUME_GAME: 'resumeGame',
        LEAVE_GAME: 'leaveGame',
        PHONE_CONNECT: 'phoneConnect',
        PHONE_POSITION: 'phonePosition',
        PHONE_CALIBRATE: 'phoneCalibrate',
        PING: 'ping',
        
        // Server to client
        GAME_STATE: 'gameState',
        PLAYER_JOINED: 'playerJoined',
        PLAYER_LEFT: 'playerLeft',
        GAME_STARTED: 'gameStarted',
        GAME_ENDED: 'gameEnded',
        PONG: 'pong',
        CONNECTED: 'connect',
        DISCONNECTED: 'disconnect'
    },
    
    // Input sources
    INPUT_SOURCES: {
        KEYBOARD: 'keyboard',
        MOUSE: 'mouse',
        PHONE: 'phone'
    },
    
    // Game states
    GAME_STATES: {
        WAITING: 'waiting',
        PLAYING: 'playing',
        PAUSED: 'paused',
        ENDED: 'ended'
    }
};

// Export for both Node.js and browser
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GAME_CONSTANTS;
} else {
    window.GAME_CONSTANTS = GAME_CONSTANTS;
}