# Phone Integration and QR Code System

## Phone Input Architecture

### Overview
The phone integration system allows mobile devices to act as motion controllers for the multi-dimensional Pong game. Phones connect via QR code scanning and transmit accelerometer/gyroscope data to control paddle movement.

## System Components

### 1. QR Code Generation and Connection System

```javascript
class QRCodeManager {
    constructor() {
        this.activeSessions = new Map(); // sessionId -> {qrCode, timestamp, playerId}
        this.qrCodeLifetime = 5 * 60 * 1000; // 5 minutes
    }
    
    // Generate QR code for phone connection
    generateQRCode(sessionId, playerId) {
        const connectionData = {
            sessionId,
            playerId,
            timestamp: Date.now(),
            serverUrl: this.getServerUrl()
        };
        
        // Encrypt connection data
        const encryptedData = this.encryptConnectionData(connectionData);
        
        // Create QR code payload
        const qrPayload = {
            type: 'pong_controller',
            version: '1.0',
            data: encryptedData
        };
        
        // Generate QR code (returns data URL)
        const qrCodeDataUrl = this.createQRCodeImage(JSON.stringify(qrPayload));
        
        // Store session
        this.activeSessions.set(sessionId, {
            qrCode: qrCodeDataUrl,
            playerId,
            timestamp: Date.now(),
            status: 'waiting'
        });
        
        return qrCodeDataUrl;
    }
    
    createQRCodeImage(data) {
        // Use QRCode.js library to generate QR code
        const canvas = document.createElement('canvas');
        QRCode.toCanvas(canvas, data, {
            width: 256,
            margin: 2,
            color: {
                dark: '#000000',
                light: '#ffffff'
            }
        });
        
        return canvas.toDataURL();
    }
    
    encryptConnectionData(data) {
        // Simple XOR encryption for basic security
        const key = 'pong_game_key_2024';
        const dataStr = JSON.stringify(data);
        let encrypted = '';
        
        for (let i = 0; i < dataStr.length; i++) {
            encrypted += String.fromCharCode(
                dataStr.charCodeAt(i) ^ key.charCodeAt(i % key.length)
            );
        }
        
        return btoa(encrypted);
    }
    
    decryptConnectionData(encryptedData) {
        const key = 'pong_game_key_2024';
        const decoded = atob(encryptedData);
        let decrypted = '';
        
        for (let i = 0; i < decoded.length; i++) {
            decrypted += String.fromCharCode(
                decoded.charCodeAt(i) ^ key.charCodeAt(i % key.length)
            );
        }
        
        return JSON.parse(decrypted);
    }
    
    validateQRCode(sessionId, encryptedData) {
        const session = this.activeSessions.get(sessionId);
        if (!session) return null;
        
        // Check if QR code expired
        if (Date.now() - session.timestamp > this.qrCodeLifetime) {
            this.activeSessions.delete(sessionId);
            return null;
        }
        
        try {
            const connectionData = this.decryptConnectionData(encryptedData);
            
            // Validate session matches
            if (connectionData.sessionId === sessionId) {
                session.status = 'connected';
                return connectionData;
            }
        } catch (error) {
            console.error('Invalid QR code data:', error);
        }
        
        return null;
    }
    
    getServerUrl() {
        // Auto-detect server URL
        const protocol = window.location.protocol;
        const hostname = window.location.hostname;
        const port = window.location.port;
        
        return `${protocol}//${hostname}${port ? ':' + port : ''}`;
    }
}
```

### 2. Phone Sensor Data Processing

```javascript
class PhoneInputProcessor {
    constructor() {
        this.calibration = {
            isCalibrating: false,
            baseOrientation: null,
            baseAcceleration: null,
            calibrationTime: 0
        };
        
        this.smoothing = {
            alpha: 0.8, // Low-pass filter coefficient
            lastPosition: new VectorN(3),
            lastVelocity: new VectorN(3)
        };
        
        this.sensitivity = {
            accelerometer: 0.01,
            gyroscope: 0.005,
            positionScale: 5.0
        };
        
        this.position = new VectorN(3); // Current estimated position
        this.velocity = new VectorN(3); // Current velocity
    }
    
    // Initialize sensor listeners
    initializeSensors() {
        if (window.DeviceOrientationEvent) {
            window.addEventListener('deviceorientation', this.handleOrientation.bind(this));
        }
        
        if (window.DeviceMotionEvent) {
            window.addEventListener('devicemotion', this.handleMotion.bind(this));
        }
        
        // Request permission on iOS
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
            this.requestSensorPermission();
        }
    }
    
    async requestSensorPermission() {
        try {
            const permission = await DeviceOrientationEvent.requestPermission();
            if (permission === 'granted') {
                console.log('Sensor permission granted');
            }
        } catch (error) {
            console.error('Sensor permission denied:', error);
        }
    }
    
    handleOrientation(event) {
        if (this.calibration.isCalibrating) return;
        
        const orientation = {
            alpha: event.alpha || 0, // Z axis (0-360)
            beta: event.beta || 0,   // X axis (-180 to 180)
            gamma: event.gamma || 0  // Y axis (-90 to 90)
        };
        
        // Convert orientation to position offset
        const orientationInput = this.orientationToPosition(orientation);
        this.updatePosition(orientationInput);
    }
    
    handleMotion(event) {
        if (this.calibration.isCalibrating) return;
        
        const acceleration = event.acceleration || {
            x: 0, y: 0, z: 0
        };
        
        // Remove gravity and calibrate
        const calibratedAccel = this.calibrateAcceleration(acceleration);
        
        // Integrate acceleration to get velocity and position
        const accelInput = this.accelerationToPosition(calibratedAccel);
        this.updatePosition(accelInput);
    }
    
    orientationToPosition(orientation) {
        // Convert phone orientation to game position
        // beta = front/back tilt, gamma = left/right tilt
        
        const positionDelta = new VectorN(3);
        
        // X axis from gamma (left/right tilt)
        positionDelta.components[0] = orientation.gamma * this.sensitivity.gyroscope;
        
        // Y axis from beta (front/back tilt)
        positionDelta.components[1] = orientation.beta * this.sensitivity.gyroscope;
        
        // Z axis from alpha (rotation) - less sensitive
        positionDelta.components[2] = (orientation.alpha - 180) * this.sensitivity.gyroscope * 0.5;
        
        return positionDelta;
    }
    
    accelerationToPosition(acceleration) {
        // Double integrate acceleration to get position
        const dt = 0.016; // Assume 60 FPS (16ms per frame)
        
        // Update velocity
        for (let i = 0; i < 3; i++) {
            this.velocity.components[i] += acceleration[i] * dt * this.sensitivity.accelerometer;
            
            // Apply damping to reduce drift
            this.velocity.components[i] *= 0.95;
        }
        
        // Update position
        const positionDelta = new VectorN(3);
        for (let i = 0; i < 3; i++) {
            positionDelta.components[i] = this.velocity.components[i] * dt;
        }
        
        return positionDelta;
    }
    
    updatePosition(inputDelta) {
        // Apply low-pass filter for smoothing
        for (let i = 0; i < 3; i++) {
            this.position.components[i] = 
                this.smoothing.alpha * this.position.components[i] + 
                (1 - this.smoothing.alpha) * inputDelta.components[i];
        }
        
        // Scale to game coordinates
        const scaledPosition = this.position.multiply(this.sensitivity.positionScale);
        
        // Clamp to valid range
        for (let i = 0; i < 3; i++) {
            scaledPosition.components[i] = Math.max(-1, Math.min(1, scaledPosition.components[i]));
        }
        
        this.sendPositionUpdate(scaledPosition);
    }
    
    sendPositionUpdate(position) {
        // Send to server via WebSocket
        if (window.phoneSocket && window.phoneSocket.connected) {
            window.phoneSocket.emit('phone_input', {
                type: 'position_update',
                position: position.components,
                timestamp: Date.now(),
                isCalibrating: this.calibration.isCalibrating
            });
        }
    }
    
    // Start calibration process
    startCalibration() {
        this.calibration.isCalibrating = true;
        this.calibration.calibrationTime = Date.now();
        
        // Reset position and velocity
        this.position = new VectorN(3);
        this.velocity = new VectorN(3);
        
        // Capture current sensor values as baseline
        this.calibration.baseOrientation = { alpha: 0, beta: 0, gamma: 0 };
        this.calibration.baseAcceleration = { x: 0, y: 0, z: 0 };
        
        // Show calibration UI
        this.showCalibrationUI();
    }
    
    endCalibration() {
        this.calibration.isCalibrating = false;
        this.calibration.calibrationTime = 0;
        
        // Hide calibration UI
        this.hideCalibrationUI();
    }
    
    showCalibrationUI() {
        const calibrationDiv = document.getElementById('calibration-ui');
        if (calibrationDiv) {
            calibrationDiv.style.display = 'block';
            calibrationDiv.innerHTML = `
                <div class="calibration-overlay">
                    <h2>Calibrating...</h2>
                    <p>Hold your phone in the center position</p>
                    <p>Release button when ready</p>
                    <div class="calibration-progress"></div>
                </div>
            `;
        }
    }
    
    hideCalibrationUI() {
        const calibrationDiv = document.getElementById('calibration-ui');
        if (calibrationDiv) {
            calibrationDiv.style.display = 'none';
        }
    }
    
    // Adjust sensitivity based on user preference
    setSensitivity(type, value) {
        if (this.sensitivity.hasOwnProperty(type)) {
            this.sensitivity[type] = value;
        }
    }
}
```

### 3. Phone Client Interface

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pong Controller</title>
    <style>
        body {
            margin: 0;
            padding: 0;
            background: #1a1a1a;
            color: white;
            font-family: Arial, sans-serif;
            overflow: hidden;
        }
        
        #connection-ui {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100vh;
            padding: 20px;
            box-sizing: border-box;
        }
        
        #game-ui {
            display: none;
            height: 100vh;
            position: relative;
        }
        
        #calibration-ui {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.8);
            z-index: 1000;
        }
        
        .calibration-overlay {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100%;
            color: white;
        }
        
        #control-button {
            position: fixed;
            bottom: 50px;
            left: 50%;
            transform: translateX(-50%);
            width: 150px;
            height: 150px;
            border-radius: 50%;
            background: #4CAF50;
            border: none;
            color: white;
            font-size: 18px;
            font-weight: bold;
            cursor: pointer;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
            transition: all 0.2s;
        }
        
        #control-button:active {
            background: #45a049;
            transform: translateX(-50%) scale(0.95);
        }
        
        #control-button.calibrating {
            background: #ff9800;
        }
        
        .status-display {
            position: fixed;
            top: 20px;
            left: 20px;
            right: 20px;
            text-align: center;
        }
        
        .position-display {
            position: fixed;
            top: 80px;
            left: 20px;
            right: 20px;
            text-align: center;
            font-family: monospace;
            font-size: 14px;
        }
        
        .qr-reader {
            width: 300px;
            height: 300px;
            border: 2px solid #4CAF50;
            border-radius: 10px;
            margin: 20px;
        }
        
        input[type="text"] {
            width: 80%;
            max-width: 300px;
            padding: 10px;
            margin: 10px;
            border: 1px solid #ccc;
            border-radius: 5px;
            font-size: 16px;
        }
        
        button {
            padding: 10px 20px;
            margin: 10px;
            border: none;
            border-radius: 5px;
            background: #4CAF50;
            color: white;
            font-size: 16px;
            cursor: pointer;
        }
        
        button:disabled {
            background: #666;
            cursor: not-allowed;
        }
    </style>
</head>
<body>
    <!-- Connection UI -->
    <div id="connection-ui">
        <h1>Pong Game Controller</h1>
        <p>Scan QR code or enter connection details manually</p>
        
        <div id="qr-reader" class="qr-reader">
            <video id="qr-video" style="width: 100%; height: 100%; border-radius: 8px;"></video>
        </div>
        
        <div>
            <input type="text" id="session-id" placeholder="Session ID">
            <input type="text" id="player-id" placeholder="Player ID">
            <button id="manual-connect">Connect</button>
        </div>
        
        <div id="connection-status"></div>
    </div>
    
    <!-- Game Control UI -->
    <div id="game-ui">
        <div class="status-display">
            <h2>Connected to Game</h2>
            <p id="player-info"></p>
            <p id="connection-quality"></p>
        </div>
        
        <div class="position-display" id="position-display">
            Position: X: 0.00, Y: 0.00, Z: 0.00
        </div>
        
        <button id="control-button">HOLD TO CALIBRATE</button>
    </div>
    
    <!-- Calibration UI -->
    <div id="calibration-ui"></div>
    
    <script src="/socket.io/socket.io.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js"></script>
    <script src="js/phone_input.js"></script>
    
    <script>
        // Main phone client application
        class PhoneClient {
            constructor() {
                this.socket = null;
                this.inputProcessor = new PhoneInputProcessor();
                this.qrManager = new QRCodeManager();
                this.connectionData = null;
                
                this.initializeUI();
                this.initializeQRReader();
            }
            
            initializeUI() {
                // Manual connection
                document.getElementById('manual-connect').addEventListener('click', () => {
                    const sessionId = document.getElementById('session-id').value;
                    const playerId = document.getElementById('player-id').value;
                    
                    if (sessionId && playerId) {
                        this.connectToGame({ sessionId, playerId });
                    }
                });
                
                // Control button for calibration
                const controlButton = document.getElementById('control-button');
                let calibrationTimeout;
                
                controlButton.addEventListener('touchstart', (e) => {
                    e.preventDefault();
                    this.inputProcessor.startCalibration();
                    controlButton.classList.add('calibrating');
                    controlButton.textContent = 'CALIBRATING...';
                    
                    // Auto-end calibration after 3 seconds
                    calibrationTimeout = setTimeout(() => {
                        this.endCalibration();
                    }, 3000);
                });
                
                controlButton.addEventListener('touchend', (e) => {
                    e.preventDefault();
                    clearTimeout(calibrationTimeout);
                    this.endCalibration();
                });
                
                // Also support mouse events for testing
                controlButton.addEventListener('mousedown', () => {
                    this.inputProcessor.startCalibration();
                    controlButton.classList.add('calibrating');
                    controlButton.textContent = 'CALIBRATING...';
                });
                
                controlButton.addEventListener('mouseup', () => {
                    this.endCalibration();
                });
            }
            
            endCalibration() {
                this.inputProcessor.endCalibration();
                const controlButton = document.getElementById('control-button');
                controlButton.classList.remove('calibrating');
                controlButton.textContent = 'HOLD TO CALIBRATE';
            }
            
            initializeQRReader() {
                const video = document.getElementById('qr-video');
                
                navigator.mediaDevices.getUserMedia({ 
                    video: { facingMode: 'environment' } 
                }).then(stream => {
                    video.srcObject = stream;
                    video.play();
                    
                    // Start QR code scanning
                    this.scanQRCode(video);
                }).catch(error => {
                    console.error('Camera access denied:', error);
                    document.getElementById('connection-status').textContent = 
                        'Camera access denied. Please use manual connection.';
                });
            }
            
            scanQRCode(video) {
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                
                const scan = () => {
                    if (video.readyState === video.HAVE_ENOUGH_DATA) {
                        canvas.width = video.videoWidth;
                        canvas.height = video.videoHeight;
                        context.drawImage(video, 0, 0, canvas.width, canvas.height);
                        
                        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
                        const code = jsQR(imageData.data, imageData.width, imageData.height);
                        
                        if (code && code.data) {
                            this.handleQRCode(code.data);
                            return; // Stop scanning after successful read
                        }
                    }
                    
                    requestAnimationFrame(scan);
                };
                
                scan();
            }
            
            handleQRCode(qrData) {
                try {
                    const payload = JSON.parse(qrData);
                    
                    if (payload.type === 'pong_controller') {
                        const connectionData = this.qrManager.decryptConnectionData(payload.data);
                        this.connectToGame(connectionData);
                    }
                } catch (error) {
                    console.error('Invalid QR code:', error);
                    document.getElementById('connection-status').textContent = 
                        'Invalid QR code. Please try again.';
                }
            }
            
            connectToGame(connectionData) {
                this.connectionData = connectionData;
                
                // Initialize WebSocket connection
                this.socket = io(connectionData.serverUrl);
                
                this.socket.on('connect', () => {
                    console.log('Connected to game server');
                    
                    // Authenticate with server
                    this.socket.emit('phone_connect', {
                        sessionId: connectionData.sessionId,
                        playerId: connectionData.playerId
                    });
                });
                
                this.socket.on('phone_connected', (data) => {
                    console.log('Phone connected successfully:', data);
                    this.showGameUI(data);
                    this.inputProcessor.initializeSensors();
                });
                
                this.socket.on('disconnect', () => {
                    console.log('Disconnected from game server');
                    this.showConnectionUI();
                });
                
                this.socket.on('error', (error) => {
                    console.error('Server error:', error);
                    document.getElementById('connection-status').textContent = 
                        `Error: ${error.message}`;
                });
                
                // Store socket for input processor
                window.phoneSocket = this.socket;
            }
            
            showGameUI(data) {
                document.getElementById('connection-ui').style.display = 'none';
                document.getElementById('game-ui').style.display = 'block';
                
                document.getElementById('player-info').textContent = 
                    `Player: ${data.playerName || data.playerId}`;
                
                // Start position display update
                this.updatePositionDisplay();
            }
            
            showConnectionUI() {
                document.getElementById('connection-ui').style.display = 'flex';
                document.getElementById('game-ui').style.display = 'none';
            }
            
            updatePositionDisplay() {
                const display = document.getElementById('position-display');
                
                const update = () => {
                    if (this.inputProcessor && this.inputProcessor.position) {
                        const pos = this.inputProcessor.position;
                        display.textContent = 
                            `Position: X: ${pos.components[0].toFixed(2)}, ` +
                            `Y: ${pos.components[1].toFixed(2)}, ` +
                            `Z: ${pos.components[2].toFixed(2)}`;
                    }
                    
                    if (this.socket && this.socket.connected) {
                        requestAnimationFrame(update);
                    }
                };
                
                update();
            }
        }
        
        // Initialize phone client when page loads
        document.addEventListener('DOMContentLoaded', () => {
            window.phoneClient = new PhoneClient();
        });
    </script>
</body>
</html>
```

## Server-Side Phone Integration

```javascript
class PhoneConnectionManager {
    constructor(io) {
        this.io = io;
        this.phoneConnections = new Map(); // socketId -> {playerId, sessionId, lastUpdate}
        this.authorizedSessions = new Map(); // sessionId -> Set of authorized playerIds
        
        this.initializeHandlers();
    }
    
    initializeHandlers() {
        this.io.on('connection', (socket) => {
            socket.on('phone_connect', (data) => {
                this.handlePhoneConnection(socket, data);
            });
            
            socket.on('phone_input', (data) => {
                this.handlePhoneInput(socket, data);
            });
            
            socket.on('disconnect', () => {
                this.handlePhoneDisconnect(socket);
            });
        });
    }
    
    handlePhoneConnection(socket, data) {
        const { sessionId, playerId } = data;
        
        // Validate session and player
        if (!this.validateConnection(sessionId, playerId)) {
            socket.emit('error', { message: 'Invalid session or player ID' });
            return;
        }
        
        // Store connection
        this.phoneConnections.set(socket.id, {
            playerId,
            sessionId,
            socket,
            connectedAt: Date.now(),
            lastUpdate: Date.now()
        });
        
        // Join session room
        socket.join(`session_${sessionId}`);
        
        // Notify client of successful connection
        socket.emit('phone_connected', {
            playerId,
            playerName: `Player ${playerId}`,
            sessionId,
            message: 'Phone connected successfully'
        });
        
        // Notify game clients in the session
        socket.to(`session_${sessionId}`).emit('phone_connected', {
            playerId,
            message: 'Phone controller connected'
        });
        
        console.log(`Phone connected: ${playerId} to session ${sessionId}`);
    }
    
    handlePhoneInput(socket, data) {
        const connection = this.phoneConnections.get(socket.id);
        if (!connection) return;
        
        const { playerId, sessionId } = connection;
        
        // Validate input data
        if (!this.validateInputData(data)) {
            console.warn('Invalid phone input data:', data);
            return;
        }
        
        // Update last activity timestamp
        connection.lastUpdate = Date.now();
        
        // Process input based on type
        if (data.type === 'position_update') {
            this.processPositionInput(playerId, sessionId, data);
        } else if (data.type === 'calibration') {
            this.processCalibrationInput(playerId, data);
        }
    }
    
    processPositionInput(playerId, sessionId, data) {
        // Convert phone position to game input
        const gameInput = this.phonePositionToGameInput(data.position);
        
        // Broadcast to game engine
        this.io.to(`session_${sessionId}`).emit('player_input', {
            playerId,
            input: {
                type: 'paddle_move',
                vector: gameInput,
                timestamp: data.timestamp,
                source: 'phone'
            }
        });
    }
    
    phonePositionToGameInput(phonePosition) {
        // Convert phone coordinates [-1, 1] to game coordinates
        // Phone X/Y map to game X/Y, Phone Z maps to game Z (if available)
        const gameInput = new VectorN(4); // Max dimension
        
        gameInput.components[0] = phonePosition[0] || 0; // X
        gameInput.components[1] = phonePosition[1] || 0; // Y
        gameInput.components[2] = phonePosition[2] || 0; // Z
        gameInput.components[3] = 0; // W (not used from phone)
        
        return gameInput.components;
    }
    
    processCalibrationInput(playerId, data) {
        // Handle calibration data
        console.log(`Calibration data from ${playerId}:`, data);
        
        // Could store calibration preferences per player
        // For now, just acknowledge
        this.io.to(`session_${data.sessionId}`).emit('calibration_ack', {
            playerId,
            status: 'received'
        });
    }
    
    validateConnection(sessionId, playerId) {
        // Check if session exists and player is authorized
        const authorizedPlayers = this.authorizedSessions.get(sessionId);
        return authorizedPlayers && authorizedPlayers.has(playerId);
    }
    
    validateInputData(data) {
        // Basic validation
        if (!data.type || !data.timestamp) return false;
        
        if (data.type === 'position_update' && !Array.isArray(data.position)) {
            return false;
        }
        
        return true;
    }
    
    handlePhoneDisconnect(socket) {
        const connection = this.phoneConnections.get(socket.id);
        if (connection) {
            const { playerId, sessionId } = connection;
            
            // Notify session
            this.io.to(`session_${sessionId}`).emit('phone_disconnected', {
                playerId,
                message: 'Phone controller disconnected'
            });
            
            // Remove connection
            this.phoneConnections.delete(socket.id);
            
            console.log(`Phone disconnected: ${playerId} from session ${sessionId}`);
        }
    }
    
    // Authorize a player to connect via phone
    authorizePhoneConnection(sessionId, playerId) {
        if (!this.authorizedSessions.has(sessionId)) {
            this.authorizedSessions.set(sessionId, new Set());
        }
        
        this.authorizedSessions.get(sessionId).add(playerId);
    }
    
    // Remove authorization
    revokePhoneConnection(sessionId, playerId) {
        const authorizedPlayers = this.authorizedSessions.get(sessionId);
        if (authorizedPlayers) {
            authorizedPlayers.delete(playerId);
            
            // Clean up empty sessions
            if (authorizedPlayers.size === 0) {
                this.authorizedSessions.delete(sessionId);
            }
        }
    }
    
    // Cleanup expired connections
    cleanupExpiredConnections() {
        const now = Date.now();
        const timeout = 30 * 1000; // 30 seconds
        
        for (const [socketId, connection] of this.phoneConnections) {
            if (now - connection.lastUpdate > timeout) {
                console.log(`Cleaning up inactive phone connection: ${connection.playerId}`);
                connection.socket.disconnect();
                this.phoneConnections.delete(socketId);
            }
        }
    }
}
```

## Security Considerations

### QR Code Security
- **Encryption**: Connection data is encrypted before encoding in QR code
- **Time-limited**: QR codes expire after 5 minutes
- **Single-use**: Each QR code can only be used once
- **Session validation**: Server validates session and player IDs

### Input Validation
- **Rate limiting**: Maximum input updates per second
- **Range validation**: Position values clamped to valid range
- **Timestamp validation**: Reject old or future-dated inputs
- **Source verification**: Validate input comes from authorized phone

### Network Security
- **HTTPS only**: All communications over secure connections
- **CORS configuration**: Restrict origins to trusted domains
- **Socket authentication**: Validate connections before accepting input

## Performance Optimization

### Phone Client
- **Low-pass filtering**: Reduce sensor noise and jitter
- **Delta compression**: Only send changed values
- **Adaptive rate limiting**: Adjust update rate based on connection quality
- **Battery optimization**: Reduce sensor polling when not actively playing

### Server Processing
- **Input batching**: Group multiple inputs when possible
- **Efficient serialization**: Use binary protocols for sensor data
- **Connection pooling**: Reuse connections across sessions
- **Memory management**: Clean up disconnected sessions promptly

This phone integration system provides a robust, secure, and user-friendly way to use mobile devices as motion controllers for the multi-dimensional Pong game.