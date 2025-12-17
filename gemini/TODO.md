# Implementation Plan: Multidimensional Pong

## Phase 1: Project Setup & Basic Server
- [x] Initialize Node.js project in `gemini/` (`npm init -y`)
- [x] Install dependencies: `express`, `socket.io`, `three`, `qrcode`
- [x] Create directory structure (`server/`, `public/`, etc.)
- [x] Implement `server/index.js` with Express and Socket.io setup
- [x] Create `public/index.html` and `public/js/main.js` to verify connection

## Phase 2: Game Logic & Physics Engine
- [ ] Create `server/game/Physics.js`
    - [ ] Implement N-dimensional vector math helpers (add, scale, dot)
    - [ ] Implement AABB collision detection for N-dimensions
    - [ ] Implement boundary checking
- [ ] Create `server/game/Player.js` class
- [ ] Create `server/game/Room.js` class
    - [ ] Manage game loop (setInterval or setImmediate)
    - [ ] Handle player joining/leaving
    - [ ] Manage game state (ball, scores)
- [ ] Create `server/game/GameManager.js` to handle room creation

## Phase 3: Frontend Rendering (Three.js)
- [ ] Create `public/js/renderer.js`
- [ ] Implement `initScene()` to setup Camera, Scene, Renderer
- [ ] Implement `updateGameState(state)` to sync visual objects with server state
- [ ] Implement `drawArena(dimension)`
    - [ ] 2D: Plane/Lines
    - [ ] 3D: Wireframe Cube
    - [ ] 4D: Wireframe Tesseract (projected)
- [ ] Implement `drawPaddles(players)`
- [ ] Implement `drawBall(ball)`

## Phase 4: Input Handling (Desktop)
- [ ] Create `public/js/input.js`
- [ ] Implement Keyboard listeners (WASD, RF)
- [ ] Implement Mouse movement capture
- [ ] Send input events to server via Socket.io
- [ ] Update `server/game/Room.js` to process inputs and move paddles

## Phase 5: Mobile Controller
- [ ] Create `public/mobile.html` UI (Calibrate button, status)
- [ ] Create `public/js/mobile.js`
- [ ] Implement `DeviceMotion` event listener for accelerometer data
- [ ] Implement `DeviceOrientation` event listener for gyroscope data
- [ ] Implement "Virtual Position" integration logic
- [ ] Implement Calibration logic (reset origin)
- [ ] Send sensor data to server

## Phase 6: Game Loop & Rules
- [ ] Implement Ball movement and bouncing logic in `Physics.js`
- [ ] Implement Scoring (ball goes out of bounds)
- [ ] Implement Game Over condition
- [ ] Implement Reset/Respawn logic

## Phase 7: UI & Polish
- [ ] Create "Lobby" UI in `index.html` (Select Dimension, Settings)
- [ ] Implement QR Code generation and display for joining players
- [ ] Add visual indicators for 4D depth (color coding or size scaling)
- [ ] Tune physics constants (speed, paddle size)
- [ ] Test multiplayer connectivity
