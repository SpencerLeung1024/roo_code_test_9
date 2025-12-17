// Enhanced input handler for 2D and 3D Pong with keyboard (A/D, W/S) and mouse controls
class Input {
    constructor() {
        // Input state
        this.keys = {};
        this.mouse = { x: 0, y: 0, isDown: false, lastX: 0, lastY: 0 };
        this.touch = { active: false, x: 0, y: 0 };
        this.phone = { connected: false, position: VectorND.zero(), calibrated: false };
        
        // Input configuration
        this.config = {
            keyboardSensitivity: 1.0,
            mouseSensitivity: 1.0,
            touchSensitivity: 1.0,
            smoothingFactor: 0.2,
            deadZone: 0.1
        };
        
        // Current input vector
        this.currentInput = VectorND.zero();
        this.rawInput = VectorND.zero();
        this.smoothedInput = VectorND.zero();
        
        // Event callbacks
        this.callbacks = {};
        
        // Input history for smoothing
        this.inputHistory = [];
        this.maxHistoryLength = 5;
        
        // Performance tracking
        this.lastUpdateTime = 0;
        this.updateInterval = 16; // ~60 FPS
        
        // Current game dimension for input mapping
        this.currentDimension = '2D';
        
        this.init();
    }
    
    init() {
        // Keyboard events
        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));
        
        // Mouse events
        document.addEventListener('mousemove', (e) => this.onMouseMove(e));
        document.addEventListener('mousedown', (e) => this.onMouseDown(e));
        document.addEventListener('mouseup', (e) => this.onMouseUp(e));
        document.addEventListener('wheel', (e) => this.onMouseWheel(e));
        
        // Touch events for mobile
        document.addEventListener('touchstart', (e) => this.onTouchStart(e));
        document.addEventListener('touchmove', (e) => this.onTouchMove(e));
        document.addEventListener('touchend', (e) => this.onTouchEnd(e));
        
        // Prevent context menu on right click
        document.addEventListener('contextmenu', (e) => e.preventDefault());
        
        // Device orientation for phone controls (future use)
        if (window.DeviceOrientationEvent) {
            window.addEventListener('deviceorientation', (e) => this.onDeviceOrientation(e));
        }
        
        // Start input update loop
        this.startUpdateLoop();
        
        console.log('Enhanced 2D input handler initialized');
    }
    
    startUpdateLoop() {
        const updateLoop = () => {
            const currentTime = Date.now();
            if (currentTime - this.lastUpdateTime >= this.updateInterval) {
                this.update();
                this.lastUpdateTime = currentTime;
            }
            requestAnimationFrame(updateLoop);
        };
        updateLoop();
    }
    
    onKeyDown(event) {
        const key = event.key.toLowerCase();
        this.keys[key] = true;
        
        // Prevent default for game keys to avoid scrolling
        const gameKeys = ['a', 'd', 'w', 's', 'r', 'f', ' ', 'escape'];
        if (this.currentDimension === '3D') {
            gameKeys.push('q', 'e'); // Additional 3D controls if needed
        }
        if (gameKeys.includes(key)) {
            event.preventDefault();
        }
        
        // Emit key press event
        this.emit('keyPress', { key, timestamp: Date.now() });
    }
    
    onKeyUp(event) {
        const key = event.key.toLowerCase();
        this.keys[key] = false;
        
        // Emit key release event
        this.emit('keyRelease', { key, timestamp: Date.now() });
    }
    
    onMouseMove(event) {
        // Store previous position
        this.mouse.lastX = this.mouse.x;
        this.mouse.lastY = this.mouse.y;
        
        // Calculate normalized mouse position (-1 to 1)
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
        
        // Emit mouse move event
        this.emit('mouseMove', {
            x: this.mouse.x,
            y: this.mouse.y,
            deltaX: this.mouse.x - this.mouse.lastX,
            deltaY: this.mouse.y - this.mouse.lastY,
            timestamp: Date.now()
        });
    }
    
    onMouseDown(event) {
        this.mouse.isDown = true;
        
        // Emit mouse down event
        this.emit('mouseDown', {
            button: event.button,
            x: this.mouse.x,
            y: this.mouse.y,
            timestamp: Date.now()
        });
    }
    
    onMouseUp(event) {
        this.mouse.isDown = false;
        
        // Emit mouse up event
        this.emit('mouseUp', {
            button: event.button,
            x: this.mouse.x,
            y: this.mouse.y,
            timestamp: Date.now()
        });
    }
    
    onMouseWheel(event) {
        event.preventDefault();
        
        // Emit mouse wheel event
        this.emit('mouseWheel', {
            deltaX: event.deltaX,
            deltaY: event.deltaY,
            timestamp: Date.now()
        });
    }
    
    onTouchStart(event) {
        event.preventDefault();
        this.touch.active = true;
        
        const touch = event.touches[0];
        this.touch.x = (touch.clientX / window.innerWidth) * 2 - 1;
        this.touch.y = -(touch.clientY / window.innerHeight) * 2 + 1;
        
        // Emit touch start event
        this.emit('touchStart', {
            x: this.touch.x,
            y: this.touch.y,
            timestamp: Date.now()
        });
    }
    
    onTouchMove(event) {
        event.preventDefault();
        
        if (this.touch.active && event.touches.length > 0) {
            const touch = event.touches[0];
            this.touch.x = (touch.clientX / window.innerWidth) * 2 - 1;
            this.touch.y = -(touch.clientY / window.innerHeight) * 2 + 1;
            
            // Emit touch move event
            this.emit('touchMove', {
                x: this.touch.x,
                y: this.touch.y,
                timestamp: Date.now()
            });
        }
    }
    
    onTouchEnd(event) {
        event.preventDefault();
        this.touch.active = false;
        
        // Emit touch end event
        this.emit('touchEnd', {
            timestamp: Date.now()
        });
    }
    
    onDeviceOrientation(event) {
        if (!this.phone.connected) return;
        
        // Convert device orientation to position
        const alpha = event.alpha || 0; // Z axis (0-360)
        const beta = event.beta || 0;   // X axis (-180 to 180)
        const gamma = event.gamma || 0; // Y axis (-90 to 90)
        
        // Normalize and apply calibration
        this.phone.position.x = (gamma / 90) * this.config.phoneSensitivity;
        this.phone.position.y = (beta / 180) * this.config.phoneSensitivity;
        this.phone.position.z = (alpha / 360) * this.config.phoneSensitivity;
        
        // Emit phone orientation event
        this.emit('phoneOrientation', {
            x: this.phone.position.x,
            y: this.phone.position.y,
            z: this.phone.position.z,
            timestamp: Date.now()
        });
    }
    
    update() {
        // Calculate raw input from all sources
        this.calculateRawInput();
        
        // Apply smoothing
        this.applySmoothing();
        
        // Apply dead zone
        this.applyDeadZone();
        
        // Emit move event if input changed
        if (this.currentInput.magnitude() > this.config.deadZone) {
            const moveData = {
                x: this.currentInput.x || 0,
                y: this.currentInput.y || 0,
                z: 0,
                source: this.getPrimaryInputSource(),
                timestamp: Date.now()
            };
            this.emit('move', moveData);
        }
    }
    
    calculateRawInput() {
        let input = VectorND.zero();
        
        // Keyboard input - different mappings for different dimensions
        if (this.currentDimension === '2D') {
            // 2D: A/D for X axis movement
            if (this.keys['a']) input.x -= 1;
            if (this.keys['d']) input.x += 1;
        } else if (this.currentDimension === '3D') {
            // 3D: A/D for X axis, W/S for Y axis
            if (this.keys['a']) input.x -= 1;
            if (this.keys['d']) input.x += 1;
            if (this.keys['w']) input.y += 1;
            if (this.keys['s']) input.y -= 1;
        }
        
        // Mouse input (if mouse is down or always active)
        if (this.mouse.isDown || this.config.alwaysMouseControl) {
            input.x = this.mouse.x * this.config.mouseSensitivity;
            input.y = this.mouse.y * this.config.mouseSensitivity;
            
            // In 3D mode, mouse can also control Z axis with wheel
            if (this.currentDimension === '3D') {
                // Z axis control could be added here if needed
            }
        }
        
        // Touch input
        if (this.touch.active) {
            input.x = this.touch.x * this.config.touchSensitivity;
            input.y = this.touch.y * this.config.touchSensitivity;
        }
        
        // Phone input
        if (this.phone.connected) {
            input.x = this.phone.position.x;
            input.y = this.phone.position.y;
            if (this.currentDimension === '3D') {
                input.z = this.phone.position.z || 0;
            }
        }
        
        this.rawInput = input;
    }
    
    applySmoothing() {
        // Add current raw input to history
        this.inputHistory.push(this.rawInput.clone());
        
        // Limit history length
        if (this.inputHistory.length > this.maxHistoryLength) {
            this.inputHistory.shift();
        }
        
        // Calculate weighted average
        if (this.inputHistory.length > 0) {
            let weightedSum = VectorND.zero();
            let totalWeight = 0;
            
            this.inputHistory.forEach((input, index) => {
                const weight = (index + 1) / this.inputHistory.length; // Newer inputs have more weight
                weightedSum.addInPlace(input.multiply(weight));
                totalWeight += weight;
            });
            
            this.smoothedInput = weightedSum.divide(totalWeight);
        } else {
            this.smoothedInput = this.rawInput.clone();
        }
        
        // Apply smoothing factor
        this.currentInput.lerpInPlace(this.smoothedInput, this.config.smoothingFactor);
    }
    
    applyDeadZone() {
        if (this.currentInput.magnitude() < this.config.deadZone) {
            this.currentInput = VectorND.zero();
        }
    }
    
    getPrimaryInputSource() {
        if (this.phone.connected) return GAME_CONSTANTS.INPUT_SOURCES.PHONE;
        if (this.touch.active) return 'touch';
        if (this.mouse.isDown || this.config.alwaysMouseControl) return GAME_CONSTANTS.INPUT_SOURCES.MOUSE;
        if (Object.values(this.keys).some(pressed => pressed)) return GAME_CONSTANTS.INPUT_SOURCES.KEYBOARD;
        return 'none';
    }
    
    // Configuration methods
    setConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        this.emit('configChanged', this.config);
    }
    
    getConfig() {
        return this.config;
    }
    
    // Phone control methods
    connectPhone() {
        this.phone.connected = true;
        this.phone.calibrated = false;
        
        // Request permission for device orientation (iOS 13+)
        if (typeof DeviceOrientationEvent !== 'undefined' && 
            typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission()
                .then(response => {
                    if (response === 'granted') {
                        console.log('Device orientation permission granted');
                        this.emit('phoneConnected', { timestamp: Date.now() });
                    } else {
                        console.warn('Device orientation permission denied');
                    }
                })
                .catch(error => {
                    console.error('Error requesting device orientation permission:', error);
                });
        } else {
            this.emit('phoneConnected', { timestamp: Date.now() });
        }
    }
    
    disconnectPhone() {
        this.phone.connected = false;
        this.phone.calibrated = false;
        this.emit('phoneDisconnected', { timestamp: Date.now() });
    }
    
    calibratePhone() {
        if (this.phone.connected) {
            this.phone.calibrated = true;
            this.phone.position = VectorND.zero();
            this.emit('phoneCalibrated', { timestamp: Date.now() });
        }
    }
    
    // Utility methods
    isKeyPressed(key) {
        return this.keys[key.toLowerCase()] || false;
    }
    
    getMousePosition() {
        return { x: this.mouse.x, y: this.mouse.y };
    }
    
    isMouseDown() {
        return this.mouse.isDown;
    }
    
    getCurrentInput() {
        return this.currentInput.clone();
    }
    
    getRawInput() {
        return this.rawInput.clone();
    }
    
    // Set current game dimension for input mapping
    setDimension(dimension) {
        this.currentDimension = dimension;
        console.log(`Input set to ${dimension} mode`);
    }
    
    reset() {
        this.keys = {};
        this.mouse = { x: 0, y: 0, isDown: false, lastX: 0, lastY: 0 };
        this.touch = { active: false, x: 0, y: 0 };
        this.currentInput = VectorND.zero();
        this.rawInput = VectorND.zero();
        this.smoothedInput = VectorND.zero();
        this.inputHistory = [];
        
        this.emit('inputReset', { timestamp: Date.now() });
    }
    
    // Event system
    on(event, callback) {
        if (!this.callbacks[event]) {
            this.callbacks[event] = [];
        }
        this.callbacks[event].push(callback);
    }
    
    emit(event, data) {
        if (this.callbacks[event]) {
            this.callbacks[event].forEach(callback => callback(data));
        }
    }
    
    off(event, callback) {
        if (this.callbacks[event]) {
            const index = this.callbacks[event].indexOf(callback);
            if (index > -1) {
                this.callbacks[event].splice(index, 1);
            }
        }
    }
    
    // Cleanup
    dispose() {
        // Remove all event listeners
        document.removeEventListener('keydown', this.onKeyDown);
        document.removeEventListener('keyup', this.onKeyUp);
        document.removeEventListener('mousemove', this.onMouseMove);
        document.removeEventListener('mousedown', this.onMouseDown);
        document.removeEventListener('mouseup', this.onMouseUp);
        document.removeEventListener('wheel', this.onMouseWheel);
        document.removeEventListener('touchstart', this.onTouchStart);
        document.removeEventListener('touchmove', this.onTouchMove);
        document.removeEventListener('touchend', this.onTouchEnd);
        document.removeEventListener('contextmenu', this.preventContextMenu);
        
        if (window.DeviceOrientationEvent) {
            window.removeEventListener('deviceorientation', this.onDeviceOrientation);
        }
        
        this.reset();
        this.callbacks = {};
    }
}