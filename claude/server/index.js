/**
 * Server Entry Point - N-Dimensional Pong
 * 
 * Express HTTP server + WebSocket server for multiplayer Pong.
 * Handles:
 * - Static file serving
 * - WebSocket connections for game clients and phones
 * - Message routing to game rooms
 * - Room management
 */

import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { URL } from 'url';
import os from 'os';

import { GameRoom } from './GameRoom.js';
import {
  MESSAGE_TYPES,
  SIDE_TYPES,
  DEFAULT_SETTINGS
} from '../shared/constants.js';

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Configuration
const PORT = process.env.PORT || 3000;

/**
 * Get the local network IP address
 */
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Skip internal (i.e., 127.0.0.1) and non-IPv4 addresses
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const HOST = process.env.HOST || getLocalIP();

// Initialize Express app
const app = express();
const server = createServer(app);

// Middleware
app.use(express.json());

// Serve static files from client directory
app.use(express.static(join(__dirname, '../client')));

// Serve shared files at /shared endpoint
app.use('/shared', express.static(join(__dirname, '../shared')));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    rooms: rooms.size,
    clients: getTotalClients()
  });
});

// Phone controller page route
app.get('/phone', (req, res) => {
  // Redirect to phone.html with query params preserved
  const queryString = Object.keys(req.query).length > 0
    ? '?' + new URLSearchParams(req.query).toString()
    : '';
  res.redirect(`/phone.html${queryString}`);
});

// Initialize WebSocket server
const wss = new WebSocketServer({ server });

// ==================== Room Management ====================

// Active game rooms: Map<roomCode, GameRoom>
const rooms = new Map();

// Client to room mapping: Map<clientId, roomCode>
const clientRooms = new Map();

// Phone to room mapping: Map<phoneId, roomCode>
const phoneRooms = new Map();

// Default room for single-room mode
const DEFAULT_ROOM_CODE = 'DEFAULT';

/**
 * Generate a random room code
 */
function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/**
 * Get or create the default room
 */
function getDefaultRoom() {
  if (!rooms.has(DEFAULT_ROOM_CODE)) {
    rooms.set(DEFAULT_ROOM_CODE, new GameRoom(DEFAULT_ROOM_CODE));
    console.log(`[Server] Created default room: ${DEFAULT_ROOM_CODE}`);
  }
  return rooms.get(DEFAULT_ROOM_CODE);
}

/**
 * Get total connected clients across all rooms
 */
function getTotalClients() {
  let total = 0;
  for (const room of rooms.values()) {
    total += room.clients.size;
  }
  return total;
}

/**
 * Clean up empty rooms (except default)
 */
function cleanupEmptyRooms() {
  for (const [code, room] of rooms) {
    if (code !== DEFAULT_ROOM_CODE && room.isEmpty()) {
      room.destroy();
      rooms.delete(code);
      console.log(`[Server] Removed empty room: ${code}`);
    }
  }
}

// ==================== WebSocket Connection Handler ====================

wss.on('connection', (ws, req) => {
  // Parse connection URL for phone connections
  const url = new URL(req.url, `http://${req.headers.host}`);
  const isPhone = url.pathname === '/phone' || url.searchParams.has('secret');
  
  if (isPhone) {
    handlePhoneConnection(ws, url);
  } else {
    handleBrowserConnection(ws, req);
  }
});

/**
 * Handle browser client connection
 */
function handleBrowserConnection(ws, req) {
  const clientId = uuidv4();
  console.log(`[Server] Browser client connected: ${clientId}`);
  
  // Store client ID on WebSocket for later reference
  ws.clientId = clientId;
  ws.clientType = 'browser';
  
  // Join the default room (single room mode for now)
  const room = getDefaultRoom();
  const joinResult = room.addClient(clientId, ws, 'browser');
  clientRooms.set(clientId, DEFAULT_ROOM_CODE);
  
  // Send join confirmation
  sendMessage(ws, MESSAGE_TYPES.JOIN_ROOM, {
    roomCode: DEFAULT_ROOM_CODE,
    clientId,
    isHost: joinResult.isHost,
    currentState: room.gameState.serializeFullState()
  });
  
  // Notify other clients
  room.broadcast(MESSAGE_TYPES.ROOM_UPDATE, {
    event: 'player_joined',
    clientId,
    ...room.gameState.serializeLobbyState()
  }, clientId);
  
  // Set up message handler
  ws.on('message', (data) => {
    handleBrowserMessage(ws, clientId, data);
  });
  
  // Set up close handler
  ws.on('close', () => {
    handleBrowserDisconnect(clientId);
  });
  
  // Set up error handler
  ws.on('error', (error) => {
    console.error(`[Server] WebSocket error for ${clientId}:`, error.message);
  });
}

/**
 * Handle phone client connection
 */
function handlePhoneConnection(ws, url) {
  const phoneId = uuidv4();
  const secret = url.searchParams.get('secret');
  const roomCode = url.searchParams.get('room') || DEFAULT_ROOM_CODE;
  
  console.log(`[Server] Phone connecting: ${phoneId}, room: ${roomCode}`);
  
  // Store phone ID on WebSocket
  ws.phoneId = phoneId;
  ws.clientType = 'phone';
  
  // Get the room
  const room = rooms.get(roomCode);
  if (!room) {
    sendMessage(ws, MESSAGE_TYPES.ERROR, {
      code: 'ROOM_NOT_FOUND',
      message: 'Game room not found'
    });
    ws.close();
    return;
  }
  
  // Validate secret and link phone
  const linkResult = room.addPhone(phoneId, ws, secret);
  if (!linkResult) {
    sendMessage(ws, MESSAGE_TYPES.ERROR, {
      code: 'INVALID_SECRET',
      message: 'Invalid or expired connection code'
    });
    ws.close();
    return;
  }
  
  phoneRooms.set(phoneId, roomCode);
  
  // Send confirmation
  sendMessage(ws, MESSAGE_TYPES.PHONE_CONNECT, {
    success: true,
    phoneId,
    faceIndex: linkResult.faceIndex,
    playerId: linkResult.playerId
  });
  
  // Notify room
  room.broadcastLobbyState();
  
  // Set up message handler
  ws.on('message', (data) => {
    handlePhoneMessage(ws, phoneId, data);
  });
  
  // Set up close handler
  ws.on('close', () => {
    handlePhoneDisconnect(phoneId);
  });
  
  // Set up error handler
  ws.on('error', (error) => {
    console.error(`[Server] Phone WebSocket error for ${phoneId}:`, error.message);
  });
}

/**
 * Handle browser client disconnect
 */
function handleBrowserDisconnect(clientId) {
  console.log(`[Server] Browser client disconnected: ${clientId}`);
  
  const roomCode = clientRooms.get(clientId);
  if (!roomCode) return;
  
  const room = rooms.get(roomCode);
  if (!room) return;
  
  const leaveResult = room.removeClient(clientId);
  clientRooms.delete(clientId);
  
  if (leaveResult) {
    // Notify remaining clients
    room.broadcast(MESSAGE_TYPES.ROOM_UPDATE, {
      event: 'player_left',
      clientId,
      wasHost: leaveResult.wasHost,
      newHostId: leaveResult.newHostId,
      ...room.gameState.serializeLobbyState()
    });
  }
  
  // Clean up empty rooms
  cleanupEmptyRooms();
}

/**
 * Handle phone disconnect
 */
function handlePhoneDisconnect(phoneId) {
  console.log(`[Server] Phone disconnected: ${phoneId}`);
  
  const roomCode = phoneRooms.get(phoneId);
  if (!roomCode) return;
  
  const room = rooms.get(roomCode);
  if (!room) return;
  
  room.removePhone(phoneId);
  phoneRooms.delete(phoneId);
  
  // Notify room
  room.broadcastLobbyState();
}

// ==================== Message Handlers ====================

/**
 * Parse and route browser client messages
 */
function handleBrowserMessage(ws, clientId, rawData) {
  let message;
  try {
    message = JSON.parse(rawData.toString());
  } catch (e) {
    console.error(`[Server] Invalid JSON from ${clientId}:`, rawData.toString());
    sendMessage(ws, MESSAGE_TYPES.ERROR, {
      code: 'INVALID_JSON',
      message: 'Message must be valid JSON'
    });
    return;
  }
  
  const { type, payload } = message;
  console.log(`[Server] Message from ${clientId}: ${type}`, payload);
  
  const roomCode = clientRooms.get(clientId);
  const room = rooms.get(roomCode);
  
  if (!room) {
    sendMessage(ws, MESSAGE_TYPES.ERROR, {
      code: 'NOT_IN_ROOM',
      message: 'You are not in a game room'
    });
    return;
  }
  
  // Route message to appropriate handler
  switch (type) {
    case MESSAGE_TYPES.HEARTBEAT:
      sendMessage(ws, MESSAGE_TYPES.HEARTBEAT, { timestamp: Date.now() });
      break;
      
    case MESSAGE_TYPES.SET_DIMENSION:
      room.handleSetDimension(clientId, payload.dimension);
      break;
      
    case MESSAGE_TYPES.SET_SETTINGS:
      room.handleSetSettings(clientId, payload.settings);
      break;
      
    case MESSAGE_TYPES.SET_SIDE_TYPE:
      room.handleSetSideType(clientId, payload.faceIndex, payload.sideType);
      break;
      
    case MESSAGE_TYPES.SELECT_SIDE:
      room.handleSelectSide(clientId, payload.faceIndex);
      break;
      
    case MESSAGE_TYPES.READY:
      room.handleReady(clientId, true);
      break;
      
    case MESSAGE_TYPES.UNREADY:
      room.handleReady(clientId, false);
      break;
      
    case MESSAGE_TYPES.START_GAME:
      room.handleStartGame(clientId);
      break;
      
    case MESSAGE_TYPES.PAUSE_GAME:
      room.handlePauseGame(clientId);
      break;
      
    case MESSAGE_TYPES.RESUME_GAME:
      room.handleResumeGame(clientId);
      break;
      
    case MESSAGE_TYPES.END_GAME:
      room.handleEndGame(clientId, payload?.reason);
      break;
      
    case MESSAGE_TYPES.RESET_GAME:
      room.handleResetGame(clientId);
      break;
      
    case MESSAGE_TYPES.INPUT_UPDATE:
      room.handleInputUpdate(clientId, payload.position, payload.inputType);
      break;
      
    case MESSAGE_TYPES.REQUEST_QR:
      handleQRRequest(ws, room, clientId, payload.faceIndex);
      break;
      
    default:
      console.log(`[Server] Unknown message type: ${type}`);
      sendMessage(ws, MESSAGE_TYPES.ERROR, {
        code: 'UNKNOWN_MESSAGE',
        message: `Unknown message type: ${type}`
      });
  }
}

/**
 * Parse and route phone client messages
 */
function handlePhoneMessage(ws, phoneId, rawData) {
  let message;
  try {
    message = JSON.parse(rawData.toString());
  } catch (e) {
    console.error(`[Server] Invalid JSON from phone ${phoneId}`);
    return;
  }
  
  const { type, payload } = message;
  
  const roomCode = phoneRooms.get(phoneId);
  const room = rooms.get(roomCode);
  
  if (!room) return;
  
  switch (type) {
    case MESSAGE_TYPES.PHONE_INPUT:
      room.handlePhoneInput(phoneId, payload.position);
      break;
      
    case MESSAGE_TYPES.PHONE_CALIBRATE:
      // Calibration is handled client-side; acknowledge receipt
      sendMessage(ws, MESSAGE_TYPES.PHONE_CALIBRATE, { success: true });
      break;
      
    case MESSAGE_TYPES.HEARTBEAT:
      sendMessage(ws, MESSAGE_TYPES.HEARTBEAT, { timestamp: Date.now() });
      break;
      
    default:
      console.log(`[Server] Unknown phone message type: ${type}`);
  }
}

/**
 * Handle QR code generation request
 */
async function handleQRRequest(ws, room, clientId, faceIndex) {
  // Verify player owns this face
  const playerFace = room.gameState.getPlayerFace(clientId);
  if (playerFace !== faceIndex) {
    sendMessage(ws, MESSAGE_TYPES.ERROR, {
      code: 'NOT_YOUR_FACE',
      message: 'You can only request QR code for your own side'
    });
    return;
  }
  
  // Generate QR code
  const serverHost = `${HOST}:${PORT}`;
  const qrData = await room.generateQRCode(faceIndex, serverHost);
  
  if (qrData) {
    sendMessage(ws, MESSAGE_TYPES.QR_DATA, {
      faceIndex,
      url: qrData.url,
      dataUrl: qrData.dataUrl
    });
  } else {
    sendMessage(ws, MESSAGE_TYPES.ERROR, {
      code: 'QR_ERROR',
      message: 'Failed to generate QR code'
    });
  }
}

// ==================== Utility Functions ====================

/**
 * Send a message to a WebSocket
 */
function sendMessage(ws, type, payload) {
  if (ws.readyState === 1) { // WebSocket.OPEN
    const message = JSON.stringify({
      type,
      payload,
      timestamp: Date.now()
    });
    ws.send(message);
  }
}

// ==================== Server Startup ====================

// Start the server
server.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════════════╗');
  console.log('  ║     🏓 Pong-ND Server                            ║');
  console.log('  ╠══════════════════════════════════════════════════╣');
  console.log(`  ║  Local:     http://localhost:${PORT}                ║`);
  console.log(`  ║  Network:   http://${HOST}:${PORT}`.padEnd(52) + '║');
  console.log('  ║                                                  ║');
  console.log('  ║  Dimensions: 2D | 3D | 4D                        ║');
  console.log('  ║  Default room ready for connections              ║');
  console.log('  ╚══════════════════════════════════════════════════╝');
  console.log('');
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('[Server] SIGTERM received, shutting down gracefully...');
  
  // Stop all game loops
  for (const room of rooms.values()) {
    room.destroy();
  }
  
  // Close WebSocket server
  wss.close(() => {
    console.log('[Server] WebSocket server closed');
  });
  
  // Close HTTP server
  server.close(() => {
    console.log('[Server] HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('[Server] SIGINT received, shutting down...');
  process.emit('SIGTERM');
});

// Export for testing
export { app, server, wss, rooms };
