/**
 * Phone Input Manager
 * Handles phone connections, QR code generation, and motion data processing
 */

const crypto = require('crypto');
const VectorND = require('./VectorND');

class PhoneInputManager {
    constructor() {
        // Active phone connections
        this.connections = new Map();
        
        // QR code tokens
        this.qrTokens = new Map();
        this.tokenExpiry = 5 * 60 * 1000; // 5 minutes
        
        // Phone connection settings
        this.settings = {
            maxConnections: 8,
            calibrationTimeout: 10000, // 10 seconds
            positionUpdateRate: 60, // Hz
            deadZone: 0.1,
            smoothingFactor: 0.8,
            maxLatency: 100 // ms
        };
        
        // Calibration data
        this.calibrationData = new Map();
        
        // Performance metrics
        this.metrics = {
            totalConnections: 0,
            activeConnections: 0,
            averageLatency: 0,
            disconnections: 0,
            calibrationFailures: 0
        };
        
        // Cleanup intervals
        this.cleanupInterval = setInterval(() => this.cleanup(), 60000); // Every minute
        this.metricsInterval = setInterval(() => this.updateMetrics(), 5000); // Every 5 seconds
    }
    
    /**
     * Generate QR code for phone connection
     * @param {string} playerId - Player ID
     * @param {string} gameId - Game ID
     * @returns {Object} QR code data
     */
    generateQRCode(playerId, gameId) {
        const token = this.generateSecureToken();
        const sessionId = this.generateSessionId();
        const expiresAt = Date.now() + this.tokenExpiry;
        
        const qrData = {
            gameId,
            playerId,
            sessionId,
            token,
            expiresAt,
            serverUrl: this.getServerUrl(),
            connectionPath: '/phone-connect',
            protocol: 'v1.0',
            requiredCapabilities: ['accelerometer', 'gyroscope'],
            optionalCapabilities: ['magnetometer'],
            checksum: this.calculateChecksum(token + sessionId)
        };
        
        // Store token data
        this.qrTokens.set(token, {
            ...qrData,
            createdAt: Date.now(),
            used: false
        });
        
        // Generate QR code image (simplified - would use QR code library)
        const qrImage = this.generateQRImage(qrData);
        
        return {
            qrData,
            qrImage,
            token,
            expiresAt,
            sessionId
        };
    }
    
    /**
     * Handle phone connection request
     * @param {Object} connectionData - Connection data from phone
     * @returns {Object} Connection result
     */
    handlePhoneConnect(connectionData) {
        const { token, deviceId, deviceInfo } = connectionData;
        
        // Validate token
        const tokenData = this.qrTokens.get(token);
        if (!tokenData) {
            return {
                success: false,
                error: 'INVALID_TOKEN',
                message: 'Invalid or expired connection token'
            };
        }
        
        // Check if token is expired
        if (Date.now() > tokenData.expiresAt) {
            this.qrTokens.delete(token);
            return {
                success: false,
                error: 'TOKEN_EXPIRED',
                message: 'Connection token has expired'
            };
        }
        
        // Check if token is already used
        if (tokenData.used) {
            return {
                success: false,
                error: 'TOKEN_USED',
                message: 'Connection token has already been used'
            };
        }
        
        // Check if device is already connected
        if (this.connections.has(deviceId)) {
            return {
                success: false,
                error: 'ALREADY_CONNECTED',
                message: 'Device is already connected to a game'
            };
        }
        
        // Check connection limits
        if (this.connections.size >= this.settings.maxConnections) {
            return {
                success: false,
                error: 'CONNECTION_LIMIT',
                message: 'Maximum phone connections reached'
            };
        }
        
        // Create phone connection
        const connection = this.createPhoneConnection(deviceId, deviceInfo, tokenData);
        
        // Mark token as used
        tokenData.used = true;
        
        // Store connection
        this.connections.set(deviceId, connection);
        
        // Update metrics
        this.metrics.totalConnections++;
        this.metrics.activeConnections++;
        
        return {
            success: true,
            connectionId: deviceId,
            playerId: tokenData.playerId,
            sessionId: tokenData.sessionId,
            calibrationRequired: true
        };
    }
    
    /**
     * Handle phone disconnection
     * @param {string} deviceId - Device ID
     * @param {string} reason - Disconnection reason
     */
    handlePhoneDisconnect(deviceId, reason = 'unknown') {
        const connection = this.connections.get(deviceId);
        if (!connection) {
            return;
        }
        
        // Update connection state
        connection.state = 'disconnected';
        connection.disconnectedAt = Date.now();
        connection.disconnectReason = reason;
        
        // Remove from active connections
        this.connections.delete(deviceId);
        
        // Clean up calibration data
        this.calibrationData.delete(deviceId);
        
        // Update metrics
        this.metrics.activeConnections--;
        this.metrics.disconnections++;
        
        console.log(`Phone ${deviceId} disconnected: ${reason}`);
    }
    
    /**
     * Handle phone position update
     * @param {string} deviceId - Device ID
     * @param {Object} positionData - Position data from phone
     * @returns {Object} Processed position data
     */
    handlePhonePosition(deviceId, positionData) {
        const connection = this.connections.get(deviceId);
        if (!connection || connection.state !== 'connected') {
            return {
                success: false,
                error: 'NOT_CONNECTED',
                message: 'Phone is not connected'
            };
        }
        
        // Validate position data
        const validation = this.validatePositionData(positionData);
        if (!validation.valid) {
            return {
                success: false,
                error: 'INVALID_DATA',
                message: validation.error
            };
        }
        
        // Process position data
        const processedPosition = this.processPositionData(deviceId, positionData);
        
        // Update connection
        connection.lastPositionUpdate = Date.now();
        connection.positionHistory.push(processedPosition);
        
        // Limit position history
        if (connection.positionHistory.length > 100) {
            connection.positionHistory.shift();
        }
        
        // Calculate latency
        const latency = Date.now() - positionData.timestamp;
        connection.latencyHistory.push(latency);
        
        if (connection.latencyHistory.length > 50) {
            connection.latencyHistory.shift();
        }
        
        return {
            success: true,
            position: processedPosition,
            latency,
            confidence: this.calculatePositionConfidence(deviceId, processedPosition)
        };
    }
    
    /**
     * Handle phone calibration request
     * @param {string} deviceId - Device ID
     * @param {Object} calibrationData - Calibration request data
     * @returns {Object} Calibration result
     */
    handlePhoneCalibration(deviceId, calibrationData) {
        const connection = this.connections.get(deviceId);
        if (!connection) {
            return {
                success: false,
                error: 'NOT_CONNECTED',
                message: 'Phone is not connected'
            };
        }
        
        // Start calibration process
        connection.state = 'calibrating';
        connection.calibrationStarted = Date.now();
        
        // Create calibration session
        const calibrationSession = {
            deviceId,
            type: calibrationData.type || 'full',
            startTime: Date.now(),
            samples: [],
            timeout: setTimeout(() => {
                this.completeCalibration(deviceId, false, 'timeout');
            }, this.settings.calibrationTimeout)
        };
        
        this.calibrationData.set(deviceId, calibrationSession);
        
        return {
            success: true,
            calibrationId: calibrationSession.startTime,
            duration: this.settings.calibrationTimeout
        };
    }
    
    /**
     * Handle calibration sample
     * @param {string} deviceId - Device ID
     * @param {Object} sampleData - Calibration sample data
     * @returns {Object} Sample result
     */
    handleCalibrationSample(deviceId, sampleData) {
        const calibration = this.calibrationData.get(deviceId);
        if (!calibration || calibration.state !== 'collecting') {
            return {
                success: false,
                error: 'NO_CALIBRATION',
                message: 'No active calibration session'
            };
        }
        
        // Add sample
        calibration.samples.push({
            ...sampleData,
            timestamp: Date.now()
        });
        
        // Check if we have enough samples
        if (calibration.samples.length >= 100) {
            this.completeCalibration(deviceId, true);
        }
        
        return {
            success: true,
            samplesCollected: calibration.samples.length,
            samplesNeeded: 100
        };
    }
    
    /**
     * Complete calibration process
     * @param {string} deviceId - Device ID
     * @param {boolean} success - Whether calibration succeeded
     * @param {string} reason - Failure reason if applicable
     */
    completeCalibration(deviceId, success, reason = null) {
        const connection = this.connections.get(deviceId);
        const calibration = this.calibrationData.get(deviceId);
        
        if (!calibration) {
            return;
        }
        
        // Clear timeout
        if (calibration.timeout) {
            clearTimeout(calibration.timeout);
        }
        
        if (success && calibration.samples.length >= 50) {
            // Calculate calibration offsets
            const calibrationResult = this.calculateCalibrationOffsets(calibration.samples);
            
            // Store calibration data
            connection.calibration = calibrationResult;
            connection.state = 'connected';
            connection.calibratedAt = Date.now();
            
            console.log(`Phone ${deviceId} calibration completed successfully`);
        } else {
            // Calibration failed
            connection.state = 'error';
            connection.calibrationError = reason;
            
            this.metrics.calibrationFailures++;
            console.log(`Phone ${deviceId} calibration failed: ${reason}`);
        }
        
        // Clean up calibration session
        this.calibrationData.delete(deviceId);
    }
    
    /**
     * Create phone connection object
     * @param {string} deviceId - Device ID
     * @param {Object} deviceInfo - Device information
     * @param {Object} tokenData - Token data
     * @returns {Object} Phone connection object
     */
    createPhoneConnection(deviceId, deviceInfo, tokenData) {
        return {
            deviceId,
            playerId: tokenData.playerId,
            sessionId: tokenData.sessionId,
            deviceInfo,
            state: 'connected',
            connectedAt: Date.now(),
            lastPositionUpdate: Date.now(),
            positionHistory: [],
            latencyHistory: [],
            calibration: null,
            calibratedAt: null
        };
    }
    
    /**
     * Process position data from phone
     * @param {string} deviceId - Device ID
     * @param {Object} positionData - Raw position data
     * @returns {Object} Processed position data
     */
    processPositionData(deviceId, positionData) {
        const connection = this.connections.get(deviceId);
        const processed = {
            timestamp: Date.now(),
            raw: { ...positionData.position },
            calibrated: { ...positionData.position },
            filtered: { ...positionData.position }
        };
        
        // Apply calibration if available
        if (connection.calibration) {
            processed.calibrated = this.applyCalibration(
                positionData.position,
                connection.calibration
            );
        }
        
        // Apply filtering
        processed.filtered = this.applyFiltering(
            processed.calibrated,
            connection.positionHistory
        );
        
        // Map to game coordinates
        processed.gamePosition = this.mapToGameCoordinates(
            processed.filtered,
            connection.playerId
        );
        
        return processed;
    }
    
    /**
     * Apply calibration offsets to position data
     * @param {Object} position - Raw position
     * @param {Object} calibration - Calibration data
     * @returns {Object} Calibrated position
     */
    applyCalibration(position, calibration) {
        const calibrated = { ...position };
        
        // Apply accelerometer offset
        if (calibration.accelerometerOffset) {
            calibrated.x -= calibration.accelerometerOffset.x || 0;
            calibrated.y -= calibration.accelerometerOffset.y || 0;
            calibrated.z -= calibration.accelerometerOffset.z || 0;
        }
        
        // Apply gyroscope offset
        if (calibration.gyroscopeOffset) {
            calibrated.rotationX = (position.rotationX || 0) - (calibration.gyroscopeOffset.x || 0);
            calibrated.rotationY = (position.rotationY || 0) - (calibration.gyroscopeOffset.y || 0);
            calibrated.rotationZ = (position.rotationZ || 0) - (calibration.gyroscopeOffset.z || 0);
        }
        
        return calibrated;
    }
    
    /**
     * Apply filtering to position data
     * @param {Object} position - Position to filter
     * @param {Array} history - Position history
     * @returns {Object} Filtered position
     */
    applyFiltering(position, history) {
        if (history.length === 0) {
            return position;
        }
        
        // Simple exponential moving average
        const alpha = 1 - this.settings.smoothingFactor;
        const filtered = { ...position };
        
        const lastPosition = history[history.length - 1];
        if (lastPosition && lastPosition.filtered) {
            filtered.x = alpha * position.x + (1 - alpha) * lastPosition.filtered.x;
            filtered.y = alpha * position.y + (1 - alpha) * lastPosition.filtered.y;
            filtered.z = alpha * position.z + (1 - alpha) * lastPosition.filtered.z;
        }
        
        // Apply dead zone
        const magnitude = Math.sqrt(filtered.x ** 2 + filtered.y ** 2 + filtered.z ** 2);
        if (magnitude < this.settings.deadZone) {
            filtered.x = 0;
            filtered.y = 0;
            filtered.z = 0;
        }
        
        return filtered;
    }
    
    /**
     * Map phone position to game coordinates
     * @param {Object} position - Filtered position
     * @param {string} playerId - Player ID
     * @returns {VectorND} Game position
     */
    mapToGameCoordinates(position, playerId) {
        // Map physical position to game coordinate system
        // This depends on the player's side and game dimension
        
        const mapping = {
            // 2D mapping
            '2D': {
                x: this.mapAxis(position.x, -2, 2, -5, 5),
                y: this.mapAxis(position.y, -2, 2, -5, 5),
                z: 0,
                w: 0
            },
            
            // 3D mapping
            '3D': {
                x: this.mapAxis(position.x, -2, 2, -5, 5),
                y: this.mapAxis(position.y, -2, 2, -5, 5),
                z: this.mapAxis(position.z, -2, 2, -5, 5),
                w: 0
            },
            
            // 4D mapping
            '4D': {
                x: this.mapAxis(position.x, -2, 2, -5, 5),
                y: this.mapAxis(position.y, -2, 2, -5, 5),
                z: this.mapAxis(position.z, -2, 2, -5, 5),
                w: this.mapAxis(position.rotation || 0, -180, 180, -5, 5)
            }
        };
        
        // For now, assume 3D mapping
        const mapped = mapping['3D'];
        return VectorND.fromObject(mapped);
    }
    
    /**
     * Map axis value from input range to output range
     * @param {number} value - Input value
     * @param {number} inMin - Input minimum
     * @param {number} inMax - Input maximum
     * @param {number} outMin - Output minimum
     * @param {number} outMax - Output maximum
     * @returns {number} Mapped value
     */
    mapAxis(value, inMin, inMax, outMin, outMax) {
        const normalized = (value - inMin) / (inMax - inMin);
        return outMin + normalized * (outMax - outMin);
    }
    
    /**
     * Validate position data from phone
     * @param {Object} positionData - Position data to validate
     * @returns {Object} Validation result
     */
    validatePositionData(positionData) {
        if (!positionData || typeof positionData !== 'object') {
            return { valid: false, error: 'Invalid data format' };
        }
        
        if (!positionData.position || typeof positionData.position !== 'object') {
            return { valid: false, error: 'Missing position data' };
        }
        
        const pos = positionData.position;
        if (typeof pos.x !== 'number' || typeof pos.y !== 'number' || typeof pos.z !== 'number') {
            return { valid: false, error: 'Invalid position components' };
        }
        
        // Check for reasonable values
        const maxReasonableValue = 50; // m/s² for accelerometer
        if (Math.abs(pos.x) > maxReasonableValue || 
            Math.abs(pos.y) > maxReasonableValue || 
            Math.abs(pos.z) > maxReasonableValue) {
            return { valid: false, error: 'Position values out of reasonable range' };
        }
        
        return { valid: true };
    }
    
    /**
     * Calculate calibration offsets from samples
     * @param {Array} samples - Calibration samples
     * @returns {Object} Calibration offsets
     */
    calculateCalibrationOffsets(samples) {
        const accelerometerSum = { x: 0, y: 0, z: 0 };
        const gyroscopeSum = { x: 0, y: 0, z: 0 };
        
        samples.forEach(sample => {
            if (sample.accelerometer) {
                accelerometerSum.x += sample.accelerometer.x || 0;
                accelerometerSum.y += sample.accelerometer.y || 0;
                accelerometerSum.z += sample.accelerometer.z || 0;
            }
            
            if (sample.gyroscope) {
                gyroscopeSum.x += sample.gyroscope.x || 0;
                gyroscopeSum.y += sample.gyroscope.y || 0;
                gyroscopeSum.z += sample.gyroscope.z || 0;
            }
        });
        
        const count = samples.length;
        
        return {
            accelerometerOffset: {
                x: accelerometerSum.x / count,
                y: accelerometerSum.y / count,
                z: accelerometerSum.z / count - 9.8 // Remove gravity
            },
            gyroscopeOffset: {
                x: gyroscopeSum.x / count,
                y: gyroscopeSum.y / count,
                z: gyroscopeSum.z / count
            },
            accuracy: this.calculateCalibrationAccuracy(samples),
            timestamp: Date.now()
        };
    }
    
    /**
     * Calculate calibration accuracy
     * @param {Array} samples - Calibration samples
     * @returns {number} Accuracy score (0-1)
     */
    calculateCalibrationAccuracy(samples) {
        if (samples.length < 10) return 0;
        
        // Calculate variance in samples
        const variance = this.calculateVariance(samples);
        const maxAcceptableVariance = 0.1;
        
        return Math.max(0, 1 - (variance / maxAcceptableVariance));
    }
    
    /**
     * Calculate variance in calibration samples
     * @param {Array} samples - Calibration samples
     * @returns {number} Variance
     */
    calculateVariance(samples) {
        if (samples.length < 2) return 0;
        
        const mean = samples.reduce((sum, sample) => {
            const acc = sample.accelerometer || {};
            return sum + (acc.x || 0) + (acc.y || 0) + (acc.z || 0);
        }, 0) / samples.length;
        
        const variance = samples.reduce((sum, sample) => {
            const acc = sample.accelerometer || {};
            const value = (acc.x || 0) + (acc.y || 0) + (acc.z || 0);
            return sum + Math.pow(value - mean, 2);
        }, 0) / samples.length;
        
        return variance;
    }
    
    /**
     * Calculate position confidence
     * @param {string} deviceId - Device ID
     * @param {Object} position - Position data
     * @returns {number} Confidence score (0-1)
     */
    calculatePositionConfidence(deviceId, position) {
        const connection = this.connections.get(deviceId);
        if (!connection) return 0;
        
        let confidence = 1.0;
        
        // Reduce confidence if calibration is old
        if (connection.calibratedAt) {
            const calibrationAge = Date.now() - connection.calibratedAt;
            const maxAge = 24 * 60 * 60 * 1000; // 24 hours
            confidence *= Math.max(0.5, 1 - (calibrationAge / maxAge));
        }
        
        // Reduce confidence if latency is high
        if (connection.latencyHistory.length > 0) {
            const avgLatency = connection.latencyHistory.reduce((a, b) => a + b, 0) / 
                               connection.latencyHistory.length;
            if (avgLatency > this.settings.maxLatency) {
                confidence *= 0.8;
            }
        }
        
        return Math.max(0, Math.min(1, confidence));
    }
    
    /**
     * Generate secure token
     * @returns {string} Secure token
     */
    generateSecureToken() {
        return crypto.randomBytes(32).toString('hex');
    }
    
    /**
     * Generate session ID
     * @returns {string} Session ID
     */
    generateSessionId() {
        return crypto.randomBytes(16).toString('hex');
    }
    
    /**
     * Calculate checksum
     * @param {string} data - Data to checksum
     * @returns {string} Checksum
     */
    calculateChecksum(data) {
        return crypto.createHash('sha256').update(data).digest('hex');
    }
    
    /**
     * Generate QR code image (simplified)
     * @param {Object} qrData - QR code data
     * @returns {string} Base64 image data
     */
    generateQRImage(qrData) {
        // In a real implementation, this would use a QR code library
        // For now, return a placeholder
        const dataString = JSON.stringify(qrData);
        return `data:image/png;base64,${Buffer.from(dataString).toString('base64')}`;
    }
    
    /**
     * Get server URL
     * @returns {string} Server URL
     */
    getServerUrl() {
        // In a real implementation, this would get the actual server URL
        return 'ws://localhost:3000';
    }
    
    /**
     * Get connection by device ID
     * @param {string} deviceId - Device ID
     * @returns {Object|null} Connection object
     */
    getConnection(deviceId) {
        return this.connections.get(deviceId) || null;
    }
    
    /**
     * Get connection by player ID
     * @param {string} playerId - Player ID
     * @returns {Object|null} Connection object
     */
    getConnectionByPlayer(playerId) {
        for (const connection of this.connections.values()) {
            if (connection.playerId === playerId) {
                return connection;
            }
        }
        return null;
    }
    
    /**
     * Get all active connections
     * @returns {Array} Array of connection objects
     */
    getActiveConnections() {
        return Array.from(this.connections.values()).filter(
            conn => conn.state === 'connected'
        );
    }
    
    /**
     * Update performance metrics
     */
    updateMetrics() {
        const connections = Array.from(this.connections.values());
        
        // Calculate average latency
        if (connections.length > 0) {
            const allLatencies = connections.flatMap(conn => conn.latencyHistory);
            if (allLatencies.length > 0) {
                this.metrics.averageLatency = allLatencies.reduce((a, b) => a + b, 0) / 
                                         allLatencies.length;
            }
        }
        
        this.metrics.activeConnections = connections.filter(
            conn => conn.state === 'connected'
        ).length;
    }
    
    /**
     * Cleanup expired tokens and inactive connections
     */
    cleanup() {
        const now = Date.now();
        
        // Clean up expired tokens
        for (const [token, tokenData] of this.qrTokens.entries()) {
            if (now > tokenData.expiresAt) {
                this.qrTokens.delete(token);
            }
        }
        
        // Clean up inactive connections
        for (const [deviceId, connection] of this.connections.entries()) {
            const inactiveTime = now - connection.lastPositionUpdate;
            if (inactiveTime > 5 * 60 * 1000) { // 5 minutes
                this.handlePhoneDisconnect(deviceId, 'timeout');
            }
        }
    }
    
    /**
     * Get performance metrics
     * @returns {Object} Performance metrics
     */
    getMetrics() {
        return { ...this.metrics };
    }
    
    /**
     * Update settings
     * @param {Object} newSettings - New settings
     */
    updateSettings(newSettings) {
        Object.assign(this.settings, newSettings);
    }
    
    /**
     * Shutdown phone input manager
     */
    shutdown() {
        // Clear intervals
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
        }
        
        if (this.metricsInterval) {
            clearInterval(this.metricsInterval);
        }
        
        // Disconnect all phones
        for (const deviceId of this.connections.keys()) {
            this.handlePhoneDisconnect(deviceId, 'server_shutdown');
        }
        
        // Clear data
        this.connections.clear();
        this.qrTokens.clear();
        this.calibrationData.clear();
    }
}

module.exports = PhoneInputManager;