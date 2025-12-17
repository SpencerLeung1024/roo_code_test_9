# Multi-Dimensional Pong - Phone Input System Architecture

## Overview

The phone input system enables players to use their mobile devices as motion controllers for the multi-dimensional Pong game. This system uses QR codes for secure connection establishment and device motion sensors for real-time position tracking.

## System Architecture

```mermaid
graph TB
    subgraph "Game Client"
        A[Game UI] --> B[QR Code Generator]
        B --> C[Phone Manager]
        C --> D[Network Manager]
        D --> E[Game Server]
    end
    
    subgraph "Phone Controller"
        F[QR Scanner] --> G[Connection Manager]
        G --> H[Motion Processor]
        H --> I[Data Filter]
        I --> J[Network Client]
        J --> E
    end
    
    subgraph "Device Sensors"
        K[Accelerometer] --> H
        L[Gyroscope] --> H
        M[Magnetometer] --> H
    end
    
    subgraph "Calibration System"
        N[Calibration Manager] --> H
        O[Drift Correction] --> I
        P[Position Mapping] --> I
    end
```

## QR Code Connection System

### QR Code Data Structure
```javascript
const QRCodeData = {
    // Connection information
    gameId: "game-uuid",
    playerId: "P1",
    sessionId: "session-uuid",
    
    // Security
    token: "secure-token-256-bit",
    expiresAt: 1234567890, // 5 minutes from generation
    checksum: "sha256-hash",
    
    // Connection details
    serverUrl: "wss://game.example.com",
    connectionPath: "/phone-connect",
    protocol: "v1.0",
    
    // Phone capabilities required
    requiredCapabilities: [
        "accelerometer",
        "gyroscope"
    ],
    optionalCapabilities: [
        "magnetometer",
        "gamepad"
    ],
    
    // Calibration settings
    calibrationMode: "auto", // "auto" | "manual" | "none"
    playAreaSize: { x: 10, y: 10, z: 10, w: 10 },
    sensitivity: {
        accelerometer: 1.0,
        gyroscope: 1.0
    }
};
```

### QR Code Generation Process
```javascript
class QRCodeGenerator {
    constructor() {
        this.qrSize = 256; // pixels
        this.errorCorrection = 'M'; // Medium error correction
        this.tokenExpiry = 5 * 60 * 1000; // 5 minutes
    }
    
    async generateQRCode(gameId, playerId) {
        // Generate secure token
        const token = this.generateSecureToken();
        const sessionId = this.generateSessionId();
        
        // Create QR data
        const qrData = {
            gameId,
            playerId,
            sessionId,
            token,
            expiresAt: Date.now() + this.tokenExpiry,
            serverUrl: window.location.origin,
            connectionPath: '/phone-connect',
            protocol: 'v1.0',
            requiredCapabilities: ['accelerometer', 'gyroscope'],
            checksum: this.calculateChecksum(token + sessionId)
        };
        
        // Serialize and compress data
        const serialized = JSON.stringify(qrData);
        const compressed = this.compressData(serialized);
        
        // Generate QR code image
        const qrImage = await this.createQRImage(compressed);
        
        return {
            qrData,
            qrImage,
            expiresAt: qrData.expiresAt
        };
    }
    
    generateSecureToken() {
        const array = new Uint8Array(32);
        crypto.getRandomValues(array);
        return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
    }
    
    calculateChecksum(data) {
        const encoder = new TextEncoder();
        const dataBuffer = encoder.encode(data);
        return crypto.subtle.digest('SHA-256', dataBuffer).then(hash => {
            return Array.from(new Uint8Array(hash))
                .map(b => b.toString(16).padStart(2, '0'))
                .join('');
        });
    }
    
    async createQRImage(data) {
        // Use QRCode.js library or similar
        const qr = new QRCode({
            text: data,
            width: this.qrSize,
            height: this.qrSize,
            colorDark: "#000000",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel[this.errorCorrection]
        });
        
        return qr.toDataURL();
    }
}
```

## Phone Controller Architecture

### Phone Connection Manager
```javascript
class PhoneConnectionManager {
    constructor() {
        this.socket = null;
        this.deviceId = this.generateDeviceId();
        this.connectionState = 'disconnected';
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
    }
    
    async connectViaQR(qrData) {
        try {
            // Validate QR data
            if (!this.validateQRData(qrData)) {
                throw new Error('Invalid QR code data');
            }
            
            // Establish WebSocket connection
            this.socket = io(qrData.serverUrl, {
                path: qrData.connectionPath,
                query: {
                    token: qrData.token,
                    deviceId: this.deviceId,
                    sessionId: qrData.sessionId
                }
            });
            
            // Set up event handlers
            this.setupEventHandlers();
            
            // Send device capabilities
            this.sendDeviceCapabilities();
            
            return true;
        } catch (error) {
            console.error('Phone connection failed:', error);
            return false;
        }
    }
    
    setupEventHandlers() {
        this.socket.on('connect', () => {
            this.connectionState = 'connected';
            this.reconnectAttempts = 0;
            console.log('Phone connected to game');
        });
        
        this.socket.on('disconnect', (reason) => {
            this.connectionState = 'disconnected';
            console.log('Phone disconnected:', reason);
            this.handleReconnection();
        });
        
        this.socket.on('phoneCalibrate', (data) => {
            this.startCalibration(data);
        });
        
        this.socket.on('phoneConnected', (data) => {
            this.onConnectionConfirmed(data);
        });
    }
    
    sendDeviceCapabilities() {
        const capabilities = {
            deviceId: this.deviceId,
            model: this.getDeviceModel(),
            os: this.getOperatingSystem(),
            sensors: this.getAvailableSensors(),
            features: {
                vibration: 'vibrate' in navigator,
                fullscreen: 'fullscreenEnabled' in document,
                orientation: 'orientation' in screen
            }
        };
        
        this.socket.emit('phoneCapabilities', capabilities);
    }
    
    getAvailableSensors() {
        const sensors = {};
        
        // Check accelerometer
        if ('Accelerometer' in window) {
            sensors.accelerometer = {
                available: true,
                frequency: 60, // Hz
                range: this.getAccelerometerRange()
            };
        }
        
        // Check gyroscope
        if ('Gyroscope' in window) {
            sensors.gyroscope = {
                available: true,
                frequency: 60,
                range: this.getGyroscopeRange()
            };
        }
        
        // Check magnetometer
        if ('Magnetometer' in window) {
            sensors.magnetometer = {
                available: true,
                frequency: 30,
                accuracy: 'medium'
            };
        }
        
        return sensors;
    }
}
```

## Motion Processing System

### Sensor Data Acquisition
```javascript
class MotionSensorManager {
    constructor() {
        this.accelerometer = null;
        this.gyroscope = null;
        this.magnetometer = null;
        this.sensorFrequency = 60; // Hz
        this.calibrationData = null;
        this.isCalibrating = false;
    }
    
    async initializeSensors() {
        try {
            // Initialize accelerometer
            if ('Accelerometer' in window) {
                this.accelerometer = new Accelerometer({ frequency: this.sensorFrequency });
                await this.accelerometer.start();
            }
            
            // Initialize gyroscope
            if ('Gyroscope' in window) {
                this.gyroscope = new Gyroscope({ frequency: this.sensorFrequency });
                await this.gyroscope.start();
            }
            
            // Initialize magnetometer
            if ('Magnetometer' in window) {
                this.magnetometer = new Magnetometer({ frequency: this.sensorFrequency / 2 });
                await this.magnetometer.start();
            }
            
            // Set up sensor reading handlers
            this.setupSensorHandlers();
            
            return true;
        } catch (error) {
            console.error('Failed to initialize sensors:', error);
            return false;
        }
    }
    
    setupSensorHandlers() {
        let lastReading = null;
        
        const processSensorReading = () => {
            const reading = this.getCurrentReading();
            
            if (reading && lastReading) {
                // Calculate delta for velocity estimation
                const deltaTime = (reading.timestamp - lastReading.timestamp) / 1000;
                const deltaPosition = this.integrateAcceleration(
                    reading.accelerometer,
                    lastReading.accelerometer,
                    deltaTime
                );
                
                // Apply calibration
                const calibratedReading = this.applyCalibration(reading);
                
                // Emit processed data
                this.emitMotionData(calibratedReading, deltaPosition);
            }
            
            lastReading = reading;
        };
        
        // Set up high-frequency reading loop
        setInterval(processSensorReading, 1000 / this.sensorFrequency);
    }
    
    getCurrentReading() {
        if (!this.accelerometer || !this.gyroscope) {
            return null;
        }
        
        return {
            timestamp: Date.now(),
            accelerometer: {
                x: this.accelerometer.x || 0,
                y: this.accelerometer.y || 0,
                z: this.accelerometer.z || 0
            },
            gyroscope: {
                x: this.gyroscope.x || 0,
                y: this.gyroscope.y || 0,
                z: this.gyroscope.z || 0
            },
            magnetometer: this.magnetometer ? {
                x: this.magnetometer.x || 0,
                y: this.magnetometer.y || 0,
                z: this.magnetometer.z || 0
            } : null
        };
    }
}
```

### Calibration System
```javascript
class CalibrationManager {
    constructor() {
        this.calibrationState = 'none';
        this.calibrationSamples = [];
        this.requiredSamples = 100;
        this.calibrationTimeout = 5000; // 5 seconds
    }
    
    async startCalibration(type = 'full') {
        this.calibrationState = 'collecting';
        this.calibrationSamples = [];
        
        console.log(`Starting ${type} calibration...`);
        
        // Show calibration UI
        this.showCalibrationUI(type);
        
        // Collect samples
        await this.collectCalibrationSamples();
        
        // Process calibration data
        const calibrationData = this.processCalibrationData();
        
        // Apply calibration
        this.applyCalibration(calibrationData);
        
        this.calibrationState = 'complete';
        this.hideCalibrationUI();
        
        return calibrationData;
    }
    
    async collectCalibrationSamples() {
        return new Promise((resolve) => {
            const startTime = Date.now();
            const sampleInterval = setInterval(() => {
                const reading = this.getCurrentSensorReading();
                if (reading) {
                    this.calibrationSamples.push(reading);
                }
                
                // Stop when we have enough samples or timeout
                if (this.calibrationSamples.length >= this.requiredSamples ||
                    Date.now() - startTime >= this.calibrationTimeout) {
                    clearInterval(sampleInterval);
                    resolve();
                }
            }, 1000 / 60); // 60 Hz sampling
        });
    }
    
    processCalibrationData() {
        if (this.calibrationSamples.length === 0) {
            throw new Error('No calibration samples collected');
        }
        
        // Calculate averages for each sensor axis
        const accelerometerAvg = this.calculateAverage(
            this.calibrationSamples.map(s => s.accelerometer)
        );
        const gyroscopeAvg = this.calculateAverage(
            this.calibrationSamples.map(s => s.gyroscope)
        );
        
        // Calculate noise characteristics
        const accelerometerNoise = this.calculateNoise(
            this.calibrationSamples.map(s => s.accelerometer),
            accelerometerAvg
        );
        const gyroscopeNoise = this.calculateNoise(
            this.calibrationSamples.map(s => s.gyroscope),
            gyroscopeAvg
        );
        
        return {
            accelerometer: {
                offset: accelerometerAvg,
                noise: accelerometerNoise,
                scale: this.calculateScale(accelerometerNoise)
            },
            gyroscope: {
                offset: gyroscopeAvg,
                noise: gyroscopeNoise,
                scale: this.calculateScale(gyroscopeNoise)
            },
            timestamp: Date.now(),
            sampleCount: this.calibrationSamples.length
        };
    }
    
    applyCalibration(calibrationData) {
        this.calibrationData = calibrationData;
        
        // Store calibration for future use
        localStorage.setItem('phoneCalibration', JSON.stringify(calibrationData));
        
        console.log('Calibration applied:', calibrationData);
    }
}
```

### Data Filtering and Processing
```javascript
class MotionDataProcessor {
    constructor() {
        this.filters = {
            lowpass: new LowPassFilter(0.9),
            highpass: new HighPassFilter(0.1),
            kalman: new KalmanFilter()
        };
        
        this.positionIntegrator = new PositionIntegrator();
        this.driftCompensator = new DriftCompensator();
        this.smoothingFactor = 0.8;
    }
    
    processRawSensorData(rawData) {
        // Apply calibration
        const calibratedData = this.applyCalibration(rawData);
        
        // Filter accelerometer data
        const filteredAccel = this.filters.lowpass.filter(calibratedData.accelerometer);
        
        // Remove gravity component
        const linearAccel = this.removeGravity(filteredAccel, calibratedData.gyroscope);
        
        // Integrate to get velocity
        const velocity = this.positionIntegrator.integrateAcceleration(linearAccel);
        
        // Apply drift compensation
        const compensatedVelocity = this.driftCompensator.compensate(velocity);
        
        // Integrate to get position
        const position = this.positionIntegrator.integrateVelocity(compensatedVelocity);
        
        // Apply smoothing
        const smoothedPosition = this.applySmoothing(position);
        
        // Map to game coordinates
        const gamePosition = this.mapToGameCoordinates(smoothedPosition);
        
        return {
            position: gamePosition,
            velocity: compensatedVelocity,
            acceleration: linearAccel,
            orientation: this.calculateOrientation(calibratedData.gyroscope),
            confidence: this.calculateConfidence(rawData, calibratedData),
            timestamp: rawData.timestamp
        };
    }
    
    removeGravity(accelerometer, gyroscope) {
        // Estimate gravity direction from device orientation
        const gravityEstimate = this.estimateGravity(gyroscope);
        
        return {
            x: accelerometer.x - gravityEstimate.x,
            y: accelerometer.y - gravityEstimate.y,
            z: accelerometer.z - gravityEstimate.z
        };
    }
    
    mapToGameCoordinates(position) {
        // Map physical position to game coordinate system
        // This depends on the game dimension and calibration
        
        const mapping = {
            // 2D mapping (X, Y axes)
            '2D': {
                x: this.mapAxis(position.x, -2, 2, -5, 5),
                y: this.mapAxis(position.y, -2, 2, -5, 5),
                z: 0,
                w: 0
            },
            
            // 3D mapping (X, Y, Z axes)
            '3D': {
                x: this.mapAxis(position.x, -2, 2, -5, 5),
                y: this.mapAxis(position.y, -2, 2, -5, 5),
                z: this.mapAxis(position.z, -2, 2, -5, 5),
                w: 0
            },
            
            // 4D mapping (X, Y, Z from motion, W from rotation)
            '4D': {
                x: this.mapAxis(position.x, -2, 2, -5, 5),
                y: this.mapAxis(position.y, -2, 2, -5, 5),
                z: this.mapAxis(position.z, -2, 2, -5, 5),
                w: this.mapAxis(position.rotation || 0, -180, 180, -5, 5)
            }
        };
        
        return mapping[this.gameDimension] || mapping['2D'];
    }
    
    calculateConfidence(rawData, calibratedData) {
        // Calculate confidence based on sensor quality and calibration
        let confidence = 1.0;
        
        // Reduce confidence if sensor values are at extremes
        const maxAccel = 20; // m/s²
        const maxGyro = 10; // rad/s
        
        if (Math.abs(calibratedData.accelerometer.x) > maxAccel ||
            Math.abs(calibratedData.accelerometer.y) > maxAccel ||
            Math.abs(calibratedData.accelerometer.z) > maxAccel) {
            confidence *= 0.8;
        }
        
        if (Math.abs(calibratedData.gyroscope.x) > maxGyro ||
            Math.abs(calibratedData.gyroscope.y) > maxGyro ||
            Math.abs(calibratedData.gyroscope.z) > maxGyro) {
            confidence *= 0.9;
        }
        
        // Reduce confidence if calibration is old
        if (this.calibrationData) {
            const calibrationAge = Date.now() - this.calibrationData.timestamp;
            const maxAge = 24 * 60 * 60 * 1000; // 24 hours
            confidence *= Math.max(0.5, 1 - (calibrationAge / maxAge));
        }
        
        return Math.max(0, Math.min(1, confidence));
    }
}
```

## Phone UI System

### Phone Interface Design
```javascript
class PhoneUI {
    constructor() {
        this.currentScreen = 'scanner';
        this.isConnected = false;
        this.batteryLevel = 1.0;
        this.signalStrength = 1.0;
    }
    
    initializeUI() {
        this.createScannerScreen();
        this.createControllerScreen();
        this.createSettingsScreen();
        this.showScreen('scanner');
    }
    
    createScannerScreen() {
        const scannerHTML = `
            <div id="scanner-screen" class="screen">
                <div class="header">
                    <h1>Pong Controller</h1>
                    <div class="status-indicators">
                        <div class="battery-indicator"></div>
                        <div class="signal-indicator"></div>
                    </div>
                </div>
                
                <div class="scanner-container">
                    <video id="camera-preview" autoplay></video>
                    <canvas id="scanner-overlay"></canvas>
                    <div class="scanner-frame"></div>
                </div>
                
                <div class="instructions">
                    <h2>Scan QR Code</h2>
                    <p>Point your camera at the QR code shown on the game screen</p>
                </div>
                
                <div class="manual-connect">
                    <button id="manual-connect-btn">Connect Manually</button>
                    <input type="text" id="manual-code" placeholder="Enter connection code">
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', scannerHTML);
        this.setupScannerHandlers();
    }
    
    createControllerScreen() {
        const controllerHTML = `
            <div id="controller-screen" class="screen hidden">
                <div class="header">
                    <h1>Game Controller</h1>
                    <div class="connection-status">
                        <span class="status-dot connected"></span>
                        <span class="status-text">Connected</span>
                    </div>
                </div>
                
                <div class="position-display">
                    <div class="axis-display">
                        <div class="axis" data-axis="x">
                            <span class="label">X:</span>
                            <span class="value">0.00</span>
                            <div class="bar"></div>
                        </div>
                        <div class="axis" data-axis="y">
                            <span class="label">Y:</span>
                            <span class="value">0.00</span>
                            <div class="bar"></div>
                        </div>
                        <div class="axis" data-axis="z">
                            <span class="label">Z:</span>
                            <span class="value">0.00</span>
                            <div class="bar"></div>
                        </div>
                    </div>
                    
                    <div class="3d-visualization">
                        <canvas id="position-canvas"></canvas>
                    </div>
                </div>
                
                <div class="controls">
                    <button id="calibrate-btn" class="control-btn">
                        <span class="icon">🎯</span>
                        <span class="label">Calibrate</span>
                    </button>
                    
                    <button id="pause-btn" class="control-btn">
                        <span class="icon">⏸️</span>
                        <span class="label">Pause</span>
                    </button>
                    
                    <button id="disconnect-btn" class="control-btn danger">
                        <span class="icon">🔌</span>
                        <span class="label">Disconnect</span>
                    </button>
                </div>
                
                <div class="calibration-overlay hidden">
                    <div class="calibration-content">
                        <h2>Calibrating...</h2>
                        <div class="progress-bar">
                            <div class="progress-fill"></div>
                        </div>
                        <p>Hold your device steady</p>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', controllerHTML);
        this.setupControllerHandlers();
    }
    
    updatePositionDisplay(position) {
        // Update axis displays
        ['x', 'y', 'z'].forEach(axis => {
            const axisElement = document.querySelector(`.axis[data-axis="${axis}"]`);
            const valueElement = axisElement.querySelector('.value');
            const barElement = axisElement.querySelector('.bar');
            
            const value = position[axis] || 0;
            const normalizedValue = Math.max(-1, Math.min(1, value / 5)); // Normalize to -1 to 1
            
            valueElement.textContent = value.toFixed(2);
            barElement.style.transform = `translateX(${normalizedValue * 50}%)`;
            barElement.style.backgroundColor = `hsl(${(normalizedValue + 1) * 180}, 70%, 50%)`;
        });
        
        // Update 3D visualization
        this.update3DVisualization(position);
    }
    
    update3DVisualization(position) {
        const canvas = document.getElementById('position-canvas');
        const ctx = canvas.getContext('2d');
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Draw coordinate system
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 1;
        
        // Draw axes
        ctx.beginPath();
        ctx.moveTo(canvas.width / 2, canvas.height / 2);
        ctx.lineTo(canvas.width - 20, canvas.height / 2);
        ctx.moveTo(canvas.width / 2, canvas.height / 2);
        ctx.lineTo(canvas.width / 2, 20);
        ctx.stroke();
        
        // Draw position indicator
        const x = canvas.width / 2 + (position.x / 5) * (canvas.width / 2 - 20);
        const y = canvas.height / 2 - (position.y / 5) * (canvas.height / 2 - 20);
        
        ctx.fillStyle = '#00ff00';
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw trail
        if (this.positionTrail) {
            this.positionTrail.push({ x, y });
            if (this.positionTrail.length > 20) {
                this.positionTrail.shift();
            }
            
            ctx.strokeStyle = 'rgba(0, 255, 0, 0.3)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            this.positionTrail.forEach((point, index) => {
                if (index === 0) {
                    ctx.moveTo(point.x, point.y);
                } else {
                    ctx.lineTo(point.x, point.y);
                }
            });
            ctx.stroke();
        } else {
            this.positionTrail = [{ x, y }];
        }
    }
}
```

## Error Handling and Recovery

### Connection Error Handling
```javascript
class PhoneErrorHandler {
    constructor() {
        this.errorTypes = {
            'QR_EXPIRED': 'QR code has expired. Please generate a new one.',
            'INVALID_TOKEN': 'Invalid connection token. Please scan again.',
            'SENSOR_UNAVAILABLE': 'Required sensors are not available on this device.',
            'CALIBRATION_FAILED': 'Calibration failed. Please try again in a stable position.',
            'CONNECTION_LOST': 'Connection to game lost. Attempting to reconnect...',
            'BATTERY_LOW': 'Battery level is low. Please charge your device.'
        };
    }
    
    handleError(error, context = {}) {
        const errorKey = this.getErrorKey(error);
        const message = this.errorTypes[errorKey] || 'An unknown error occurred.';
        
        console.error(`Phone Error [${errorKey}]:`, error, context);
        
        // Show user-friendly error message
        this.showErrorMessage(message, errorKey);
        
        // Attempt recovery if possible
        this.attemptRecovery(errorKey, context);
    }
    
    attemptRecovery(errorKey, context) {
        switch (errorKey) {
            case 'CONNECTION_LOST':
                this.attemptReconnection(context);
                break;
                
            case 'CALIBRATION_FAILED':
                this.retryCalibration();
                break;
                
            case 'SENSOR_UNAVAILABLE':
                this.fallbackToAlternativeInput();
                break;
                
            case 'BATTERY_LOW':
                this.enablePowerSavingMode();
                break;
        }
    }
    
    async attemptReconnection(context) {
        const maxRetries = 3;
        const retryDelay = 2000; // 2 seconds
        
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            console.log(`Reconnection attempt ${attempt}/${maxRetries}`);
            
            try {
                await this.reconnect(context);
                this.showSuccessMessage('Reconnected successfully!');
                return;
            } catch (error) {
                console.error(`Reconnection attempt ${attempt} failed:`, error);
                
                if (attempt < maxRetries) {
                    await this.delay(retryDelay);
                }
            }
        }
        
        this.showErrorMessage('Failed to reconnect. Please scan QR code again.', 'RECONNECTION_FAILED');
    }
}
```

## Performance Optimization

### Sensor Data Optimization
```javascript
class PerformanceOptimizer {
    constructor() {
        this.adaptiveFrequency = true;
        this.baseFrequency = 60; // Hz
        this.minFrequency = 30; // Hz
        this.maxFrequency = 120; // Hz
        this.currentFrequency = this.baseFrequency;
        
        this.adaptiveQuality = true;
        this.qualityLevels = {
            low: { frequency: 30, smoothing: 0.9, prediction: false },
            medium: { frequency: 60, smoothing: 0.8, prediction: true },
            high: { frequency: 90, smoothing: 0.7, prediction: true }
        };
        this.currentQuality = 'medium';
    }
    
    optimizePerformance() {
        // Monitor device performance
        const frameRate = this.measureFrameRate();
        const batteryLevel = this.getBatteryLevel();
        const thermalState = this.getThermalState();
        
        // Adjust quality based on performance metrics
        if (frameRate < 45 || batteryLevel < 0.2 || thermalState === 'critical') {
            this.setQualityLevel('low');
        } else if (frameRate > 55 && batteryLevel > 0.5 && thermalState === 'normal') {
            this.setQualityLevel('high');
        } else {
            this.setQualityLevel('medium');
        }
        
        // Adjust sensor frequency
        this.adjustSensorFrequency();
    }
    
    setQualityLevel(level) {
        if (this.currentQuality === level) return;
        
        this.currentQuality = level;
        const settings = this.qualityLevels[level];
        
        // Apply quality settings
        this.currentFrequency = settings.frequency;
        this.smoothingFactor = settings.smoothing;
        this.enablePrediction = settings.prediction;
        
        console.log(`Performance quality set to: ${level}`, settings);
    }
}
```

This comprehensive phone input system architecture provides a robust, secure, and user-friendly solution for mobile device integration with the multi-dimensional Pong game.