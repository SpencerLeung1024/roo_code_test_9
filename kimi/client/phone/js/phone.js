/**
 * phone.js - Complete phone controller implementation
 * Handles sensor data collection, position calculation, calibration, and WebSocket connection
 */

class PhoneController {
    constructor() {
        // WebSocket connection
        this.socket = null;
        this.serverAddress = null;
        this.playerId = null;
        this.gameId = null;
        this.isConnected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        
        // Sensor data
        this.sensors = {
            accelerometer: {
                x: 0, y: 0, z: 0,
                enabled: false,
                permissions: false
            },
            gyroscope: {
                alpha: 0, beta: 0, gamma: 0,
                enabled: false,
                permissions: false
            },
            orientation: {
                absolute: false,
                alpha: 0, beta: 0, gamma: 0,
                enabled: false
            }
        };
        
        // Position tracking
        this.position = {
            x: 0, y: 0, z: 0,
            calibrated: false,
            calibrationOffset: { x: 0, y: 0, z: 0 }
        };
        
        // Movement tracking
        this.velocity = { x: 0, y: 0, z: 0 };
        this.lastUpdateTime = 0;
        this.deltaTime = 0;
        
        // Calibration
        this.isCalibrating = false;
        this.calibrationData = [];
        this.calibrationDuration = 2000; // 2 seconds
        this.calibrationStartTime = 0;
        
        // Input settings
        this.settings = {
            sensitivity: 1.0,
            smoothing: 0.8,
            invertX: false,
            invertY: false,
            invertZ: false,
            useGyroscope: true,
            useAccelerometer: true,
            sendRate: 60 // Updates per second
        };
        
        // UI elements
        this.ui = {
            status: null,
            position: null,
            calibration: null,
            connectButton: null,
            calibrateButton: null,
            settingsButton: null,
            settingsPanel: null
        };
        
        // Input sending
        this.sendInterval = null;
        this.lastSentPosition = { x: 0, y: 0, z: 0 };
        
        this.init();
    }
    
    /**
     * Initialize phone controller
     */
    init() {
        this.parseURLParameters();
        this.setupUI();
        this.setupEventListeners();
        this.checkSensorSupport();
        
        console.log('Phone controller initialized');
    }
    
    /**
     * Parse URL parameters for connection details
     */
    parseURLParameters() {
        const urlParams = new URLSearchParams(window.location.search);
        
        this.serverAddress = urlParams.get('server') || window.location.host;
        this.playerId = urlParams.get('playerId');
        this.gameId = urlParams.get('gameId');
        
        console.log('Connection parameters:', {
            server: this.serverAddress,
            playerId: this.playerId,
            gameId: this.gameId
        });
    }
    
    /**
     * Setup UI elements
     */
    setupUI() {
        this.ui.status = document.getElementById('status');
        this.ui.position = document.getElementById('position-display');
        this.ui.calibration = document.getElementById('calibration-status');
        this.ui.connectButton = document.getElementById('connect-btn');
        this.ui.calibrateButton = document.getElementById('calibrate-btn');
        this.ui.settingsButton = document.getElementById('settings-btn');
        this.ui.settingsPanel = document.getElementById('settings-panel');
        
        // Update initial status
        this.updateStatus('Disconnected');
        this.updatePositionDisplay();
        this.updateCalibrationStatus();
    }
    
    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Connect button
        if (this.ui.connectButton) {
            this.ui.connectButton.addEventListener('click', () => {
                if (this.isConnected) {
                    this.disconnect();
                } else {
                    this.connect();
                }
            });
        }
        
        // Calibrate button
        if (this.ui.calibrateButton) {
            this.ui.calibrateButton.addEventListener('click', () => {
                this.startCalibration();
            });
        }
        
        // Settings button
        if (this.ui.settingsButton) {
            this.ui.settingsButton.addEventListener('click', () => {
                this.toggleSettings();
            });
        }
        
        // Settings controls
        this.setupSettingsControls();
        
        // Window focus/blur for pause/resume
        window.addEventListener('focus', () => {
            if (this.isConnected) {
                this.startSendingUpdates();
            }
        });
        
        window.addEventListener('blur', () => {
            this.stopSendingUpdates();
        });
        
        // Before unload
        window.addEventListener('beforeunload', () => {
            this.disconnect();
        });
    }
    
    /**
     * Setup settings controls
     */
    setupSettingsControls() {
        // Sensitivity slider
        const sensitivitySlider = document.getElementById('sensitivity');
        if (sensitivitySlider) {
            sensitivitySlider.addEventListener('input', (e) => {
                this.settings.sensitivity = parseFloat(e.target.value);
                document.getElementById('sensitivity-value').textContent = e.target.value;
            });
        }
        
        // Smoothing slider
        const smoothingSlider = document.getElementById('smoothing');
        if (smoothingSlider) {
            smoothingSlider.addEventListener('input', (e) => {
                this.settings.smoothing = parseFloat(e.target.value);
                document.getElementById('smoothing-value').textContent = e.target.value;
            });
        }
        
        // Invert controls
        document.getElementById('invert-x')?.addEventListener('change', (e) => {
            this.settings.invertX = e.target.checked;
        });
        
        document.getElementById('invert-y')?.addEventListener('change', (e) => {
            this.settings.invertY = e.target.checked;
        });
        
        document.getElementById('invert-z')?.addEventListener('change', (e) => {
            this.settings.invertZ = e.target.checked;
        });
        
        // Sensor toggles
        document.getElementById('use-gyroscope')?.addEventListener('change', (e) => {
            this.settings.useGyroscope = e.target.checked;
            if (e.target.checked) {
                this.enableGyroscope();
            } else {
                this.disableGyroscope();
            }
        });
        
        document.getElementById('use-accelerometer')?.addEventListener('change', (e) => {
            this.settings.useAccelerometer = e.target.checked;
            if (e.target.checked) {
                this.enableAccelerometer();
            } else {
                this.disableAccelerometer();
            }
        });
    }
    
    /**
     * Check sensor support and request permissions
     */
    async checkSensorSupport() {
        try {
            // Check for DeviceOrientationEvent
            if (window.DeviceOrientationEvent) {
                // iOS 13+ requires permission request
                if (typeof DeviceOrientationEvent.requestPermission === 'function') {
                    const permission = await DeviceOrientationEvent.requestPermission();
                    this.sensors.orientation.permissions = permission === 'granted';
                } else {
                    this.sensors.orientation.permissions = true;
                }
                
                if (this.sensors.orientation.permissions) {
                    this.enableOrientation();
                }
            }
            
            // Check for accelerometer (DeviceMotionEvent)
            if (window.DeviceMotionEvent) {
                if (typeof DeviceMotionEvent.requestPermission === 'function') {
                    const permission = await DeviceMotionEvent.requestPermission();
                    this.sensors.accelerometer.permissions = permission === 'granted';
                } else {
                    this.sensors.accelerometer.permissions = true;
                }
                
                if (this.sensors.accelerometer.permissions) {
                    this.enableAccelerometer();
                }
            }
            
            console.log('Sensor permissions:', {
                orientation: this.sensors.orientation.permissions,
                accelerometer: this.sensors.accelerometer.permissions
            });
            
        } catch (error) {
            console.error('Error requesting sensor permissions:', error);
            this.updateStatus('Permission denied');
        }
    }
    
    /**
     * Enable orientation sensor
     */
    enableOrientation() {
        if (!this.sensors.orientation.permissions) return;
        
        window.addEventListener('deviceorientation', this.handleOrientation.bind(this));
        this.sensors.orientation.enabled = true;
        console.log('Orientation sensor enabled');
    }
    
    /**
     * Disable orientation sensor
     */
    disableOrientation() {
        window.removeEventListener('deviceorientation', this.handleOrientation.bind(this));
        this.sensors.orientation.enabled = false;
        console.log('Orientation sensor disabled');
    }
    
    /**
     * Enable accelerometer
     */
    enableAccelerometer() {
        if (!this.sensors.accelerometer.permissions) return;
        
        window.addEventListener('devicemotion', this.handleMotion.bind(this));
        this.sensors.accelerometer.enabled = true;
        console.log('Accelerometer enabled');
    }
    
    /**
     * Disable accelerometer
     */
    disableAccelerometer() {
        window.removeEventListener('devicemotion', this.handleMotion.bind(this));
        this.sensors.accelerometer.enabled = false;
        console.log('Accelerometer disabled');
    }
    
    /**
     * Handle device orientation events
     */
    handleOrientation(event) {
        this.sensors.orientation.alpha = event.alpha || 0;
        this.sensors.orientation.beta = event.beta || 0;
        this.sensors.orientation.gamma = event.gamma || 0;
        this.sensors.orientation.absolute = event.absolute || false;
        
        this.updatePosition();
    }
    
    /**
     * Handle device motion events (accelerometer)
     */
    handleMotion(event) {
        if (event.acceleration) {
            this.sensors.accelerometer.x = event.acceleration.x || 0;
            this.sensors.accelerometer.y = event.acceleration.y || 0;
            this.sensors.accelerometer.z = event.acceleration.z || 0;
        }
        
        if (event.rotationRate) {
            this.sensors.gyroscope.alpha = event.rotationRate.alpha || 0;
            this.sensors.gyroscope.beta = event.rotationRate.beta || 0;
            this.sensors.gyroscope.gamma = event.rotationRate.gamma || 0;
            this.sensors.gyroscope.enabled = true;
        }
        
        this.updatePosition();
    }
    
    /**
     * Update position based on sensor data
     */
    updatePosition() {
        const currentTime = Date.now();
        this.deltaTime = (currentTime - this.lastUpdateTime) / 1000;
        this.lastUpdateTime = currentTime;
        
        if (this.isCalibrating) {
            this.collectCalibrationData();
            return;
        }
        
        // Calculate position based on sensor fusion
        let newPosition = { x: 0, y: 0, z: 0 };
        
        if (this.settings.useGyroscope && this.sensors.gyroscope.enabled) {
            // Use gyroscope for rotation-based control
            newPosition.x = this.sensors.gyroscope.gamma * 0.01;
            newPosition.y = this.sensors.gyroscope.beta * 0.01;
            newPosition.z = this.sensors.gyroscope.alpha * 0.01;
        }
        
        if (this.settings.useAccelerometer && this.sensors.accelerometer.enabled) {
            // Use accelerometer for tilt-based control
            newPosition.x += this.sensors.accelerometer.x * 0.1;
            newPosition.y += -this.sensors.accelerometer.y * 0.1;
            newPosition.z += this.sensors.accelerometer.z * 0.1;
        }
        
        // Apply orientation as fallback
        if (this.sensors.orientation.enabled) {
            newPosition.x += (this.sensors.orientation.gamma || 0) * 0.01;
            newPosition.y += (this.sensors.orientation.beta || 0) * 0.01;
        }
        
        // Apply sensitivity and inversion settings
        newPosition.x *= this.settings.sensitivity * (this.settings.invertX ? -1 : 1);
        newPosition.y *= this.settings.sensitivity * (this.settings.invertY ? -1 : 1);
        newPosition.z *= this.settings.sensitivity * (this.settings.invertZ ? -1 : 1);
        
        // Apply calibration offset
        if (this.position.calibrated) {
            newPosition.x -= this.position.calibrationOffset.x;
            newPosition.y -= this.position.calibrationOffset.y;
            newPosition.z -= this.position.calibrationOffset.z;
        }
        
        // Apply smoothing
        this.position.x = this.lerp(this.position.x, newPosition.x, this.settings.smoothing);
        this.position.y = this.lerp(this.position.y, newPosition.y, this.settings.smoothing);
        this.position.z = this.lerp(this.position.z, newPosition.z, this.settings.smoothing);
        
        // Update display
        this.updatePositionDisplay();
    }
    
    /**
     * Linear interpolation for smoothing
     */
    lerp(start, end, factor) {
        return start + (end - start) * factor;
    }
    
    /**
     * Start calibration process
     */
    startCalibration() {
        if (this.isCalibrating) return;
        
        this.isCalibrating = true;
        this.calibrationData = [];
        this.calibrationStartTime = Date.now();
        
        this.updateCalibrationStatus('Calibrating... Hold still');
        this.ui.calibrateButton.textContent = 'Calibrating...';
        this.ui.calibrateButton.disabled = true;
        
        console.log('Calibration started');
        
        // End calibration after duration
        setTimeout(() => {
            this.endCalibration();
        }, this.calibrationDuration);
    }
    
    /**
     * Collect calibration data
     */
    collectCalibrationData() {
        const dataPoint = {
            x: this.position.x,
            y: this.position.y,
            z: this.position.z,
            timestamp: Date.now()
        };
        
        this.calibrationData.push(dataPoint);
    }
    
    /**
     * End calibration process
     */
    endCalibration() {
        if (!this.isCalibrating) return;
        
        this.isCalibrating = false;
        
        // Calculate average offset
        if (this.calibrationData.length > 0) {
            const sum = this.calibrationData.reduce((acc, data) => ({
                x: acc.x + data.x,
                y: acc.y + data.y,
                z: acc.z + data.z
            }), { x: 0, y: 0, z: 0 });
            
            this.position.calibrationOffset = {
                x: sum.x / this.calibrationData.length,
                y: sum.y / this.calibrationData.length,
                z: sum.z / this.calibrationData.length
            };
            
            this.position.calibrated = true;
            
            this.updateCalibrationStatus('Calibrated');
            console.log('Calibration completed:', this.position.calibrationOffset);
        } else {
            this.updateCalibrationStatus('Calibration failed');
            console.warn('Calibration failed: no data collected');
        }
        
        this.ui.calibrateButton.textContent = 'Recalibrate';
        this.ui.calibrateButton.disabled = false;
        this.calibrationData = [];
    }
    
    /**
     * Connect to game server
     */
    connect() {
        if (this.isConnected) return;
        
        try {
            // Extract server address components
            const [host, port] = this.serverAddress.split(':');
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            
            // Create WebSocket connection
            const wsUrl = `${protocol}//${host}:${port || '3000'}`;
            this.socket = io(wsUrl);
            
            this.setupSocketListeners();
            
            this.updateStatus('Connecting...');
            this.ui.connectButton.textContent = 'Connecting...';
            this.ui.connectButton.disabled = true;
            
        } catch (error) {
            console.error('Connection error:', error);
            this.updateStatus('Connection failed');
            this.ui.connectButton.textContent = 'Connect';
            this.ui.connectButton.disabled = false;
        }
    }
    
    /**
     * Setup WebSocket event listeners
     */
    setupSocketListeners() {
        this.socket.on('connect', () => {
            console.log('Connected to server');
            this.isConnected = true;
            this.reconnectAttempts = 0;
            
            this.updateStatus('Connected');
            this.ui.connectButton.textContent = 'Disconnect';
            this.ui.connectButton.disabled = false;
            
            // Register as phone controller
            this.socket.emit(EVENTS.PHONE_CONNECT, {
                playerId: this.playerId,
                gameId: this.gameId,
                deviceInfo: this.getDeviceInfo()
            });
            
            // Start sending updates
            this.startSendingUpdates();
        });
        
        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
            this.isConnected = false;
            
            this.updateStatus('Disconnected');
            this.ui.connectButton.textContent = 'Connect';
            this.ui.connectButton.disabled = false;
            
            this.stopSendingUpdates();
            
            // Attempt reconnection
            if (this.reconnectAttempts < this.maxReconnectAttempts) {
                this.reconnectAttempts++;
                setTimeout(() => {
                    this.connect();
                }, 2000 * this.reconnectAttempts);
            }
        });
        
        this.socket.on('error', (error) => {
            console.error('Socket error:', error);
            this.updateStatus('Error');
        });
        
        this.socket.on(EVENTS.PHONE_CALIBRATE, (data) => {
            console.log('Calibration requested:', data);
            this.startCalibration();
        });
        
        this.socket.on('pong', (timestamp) => {
            const latency = Date.now() - timestamp;
            console.log('Latency:', latency + 'ms');
        });
    }
    
    /**
     * Disconnect from server
     */
    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
        
        this.isConnected = false;
        this.stopSendingUpdates();
        this.updateStatus('Disconnected');
    }
    
    /**
     * Start sending position updates to server
     */
    startSendingUpdates() {
        if (this.sendInterval) return;
        
        const interval = 1000 / this.settings.sendRate;
        
        this.sendInterval = setInterval(() => {
            this.sendPositionUpdate();
        }, interval);
        
        console.log('Started sending updates at', this.settings.sendRate, 'Hz');
    }
    
    /**
     * Stop sending position updates
     */
    stopSendingUpdates() {
        if (this.sendInterval) {
            clearInterval(this.sendInterval);
            this.sendInterval = null;
            console.log('Stopped sending updates');
        }
    }
    
    /**
     * Send position update to server
     */
    sendPositionUpdate() {
        if (!this.isConnected || !this.socket) return;
        
        // Only send if position has changed significantly
        const threshold = 0.001;
        const positionChanged = 
            Math.abs(this.position.x - this.lastSentPosition.x) > threshold ||
            Math.abs(this.position.y - this.lastSentPosition.y) > threshold ||
            Math.abs(this.position.z - this.lastSentPosition.z) > threshold;
        
        if (!positionChanged) return;
        
        const inputData = {
            playerId: this.playerId,
            axes: {
                x: this.position.x,
                y: this.position.y,
                z: this.position.z
            },
            calibrated: this.position.calibrated,
            timestamp: Date.now(),
            sequence: Math.random() // Simple sequence number
        };
        
        this.socket.emit(EVENTS.PHONE_INPUT, inputData);
        
        // Update last sent position
        this.lastSentPosition = {
            x: this.position.x,
            y: this.position.y,
            z: this.position.z
        };
    }
    
    /**
     * Get device information
     */
    getDeviceInfo() {
        return {
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            language: navigator.language,
            screen: {
                width: screen.width,
                height: screen.height,
                orientation: screen.orientation?.type || 'unknown'
            },
            sensors: {
                accelerometer: this.sensors.accelerometer.enabled,
                gyroscope: this.sensors.gyroscope.enabled,
                orientation: this.sensors.orientation.enabled
            }
        };
    }
    
    /**
     * Update status display
     */
    updateStatus(status) {
        if (this.ui.status) {
            this.ui.status.textContent = `Status: ${status}`;
            this.ui.status.className = `status ${status.toLowerCase().replace(/\s+/g, '-')}`;
        }
    }
    
    /**
     * Update position display
     */
    updatePositionDisplay() {
        if (this.ui.position) {
            const x = this.position.x.toFixed(3);
            const y = this.position.y.toFixed(3);
            const z = this.position.z.toFixed(3);
            this.ui.position.textContent = `Position: X:${x} Y:${y} Z:${z}`;
        }
    }
    
    /**
     * Update calibration status
     */
    updateCalibrationStatus(status = null) {
        if (this.ui.calibration) {
            if (status) {
                this.ui.calibration.textContent = `Calibration: ${status}`;
            } else if (this.position.calibrated) {
                this.ui.calibration.textContent = 'Calibration: Calibrated';
            } else {
                this.ui.calibration.textContent = 'Calibration: Not calibrated';
            }
        }
    }
    
    /**
     * Toggle settings panel
     */
    toggleSettings() {
        if (this.ui.settingsPanel) {
            const isVisible = this.ui.settingsPanel.style.display !== 'none';
            this.ui.settingsPanel.style.display = isVisible ? 'none' : 'block';
        }
    }
    
    /**
     * Dispose of phone controller resources
     */
    dispose() {
        this.disconnect();
        this.stopSendingUpdates();
        
        if (this.sensors.orientation.enabled) {
            this.disableOrientation();
        }
        
        if (this.sensors.accelerometer.enabled) {
            this.disableAccelerometer();
        }
    }
}

// Initialize phone controller when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.phoneController = new PhoneController();
});