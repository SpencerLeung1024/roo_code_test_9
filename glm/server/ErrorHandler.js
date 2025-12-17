/**
 * Centralized Error Handler
 * Provides comprehensive error handling and recovery mechanisms
 */

class ErrorHandler {
    constructor() {
        this.errorTypes = {
            VALIDATION_ERROR: 'ValidationError',
            AUTHENTICATION_ERROR: 'AuthenticationError',
            AUTHORIZATION_ERROR: 'AuthorizationError',
            NETWORK_ERROR: 'NetworkError',
            GAME_ERROR: 'GameError',
            SYSTEM_ERROR: 'SystemError',
            PHYSICS_ERROR: 'PhysicsError',
            AI_ERROR: 'AIError',
            SETTINGS_ERROR: 'SettingsError'
        };
        
        this.errorLog = [];
        this.maxLogSize = 10000;
        this.reportingThreshold = 10;
        this.errorPatterns = new Map();
        
        // Error recovery strategies
        this.recoveryStrategies = new Map();
        this.setupRecoveryStrategies();
    }
    
    /**
     * Handle error with context
     * @param {Error} error - Error object
     * @param {Object} context - Error context
     * @returns {Object} Error handling result
     */
    handleError(error, context = {}) {
        const errorInfo = this.categorizeError(error, context);
        
        // Log error
        this.logError(errorInfo);
        
        // Check for patterns
        this.checkErrorPatterns(errorInfo);
        
        // Attempt recovery
        const recovery = this.attemptRecovery(errorInfo);
        
        // Notify monitoring
        this.notifyMonitoring(errorInfo);
        
        // Return user-friendly response
        return this.createUserResponse(errorInfo, recovery);
    }
    
    /**
     * Categorize error and create error info
     * @param {Error} error - Error object
     * @param {Object} context - Error context
     * @returns {Object} Error information
     */
    categorizeError(error, context) {
        const errorInfo = {
            id: this.generateErrorId(),
            timestamp: Date.now(),
            type: this.determineErrorType(error),
            message: error.message,
            stack: error.stack,
            context: context,
            severity: this.determineSeverity(error, context),
            recoverable: this.isRecoverable(error),
            userId: context.userId || 'anonymous',
            sessionId: context.sessionId || 'unknown',
            component: context.component || 'unknown',
            operation: context.operation || 'unknown'
        };
        
        return errorInfo;
    }
    
    /**
     * Determine error type
     * @param {Error} error - Error object
     * @returns {string} Error type
     */
    determineErrorType(error) {
        if (error.name === 'ValidationError') return this.errorTypes.VALIDATION_ERROR;
        if (error.name === 'AuthenticationError') return this.errorTypes.AUTHENTICATION_ERROR;
        if (error.name === 'AuthorizationError') return this.errorTypes.AUTHORIZATION_ERROR;
        if (error.name === 'NetworkError') return this.errorTypes.NETWORK_ERROR;
        if (error.name === 'GameError') return this.errorTypes.GAME_ERROR;
        if (error.name === 'PhysicsError') return this.errorTypes.PHYSICS_ERROR;
        if (error.name === 'AIError') return this.errorTypes.AI_ERROR;
        if (error.name === 'SettingsError') return this.errorTypes.SETTINGS_ERROR;
        return this.errorTypes.SYSTEM_ERROR;
    }
    
    /**
     * Determine error severity
     * @param {Error} error - Error object
     * @param {Object} context - Error context
     * @returns {string} Severity level
     */
    determineSeverity(error, context) {
        // Critical errors
        if (error.name === 'SystemError' || context.critical) {
            return 'critical';
        }
        
        // High severity
        if (error.name === 'AuthenticationError' || 
            error.name === 'AuthorizationError' ||
            context.impact === 'security') {
            return 'high';
        }
        
        // Medium severity
        if (error.name === 'NetworkError' || 
            error.name === 'GameError' ||
            error.name === 'PhysicsError' ||
            context.impact === 'gameplay') {
            return 'medium';
        }
        
        // Low severity
        return 'low';
    }
    
    /**
     * Check if error is recoverable
     * @param {Error} error - Error object
     * @returns {boolean} Whether error is recoverable
     */
    isRecoverable(error) {
        const recoverableErrors = [
            'NetworkError',
            'ValidationError',
            'GameError',
            'AIError',
            'SettingsError'
        ];
        
        return recoverableErrors.includes(error.name);
    }
    
    /**
     * Log error
     * @param {Object} errorInfo - Error information
     */
    logError(errorInfo) {
        this.errorLog.push(errorInfo);
        
        // Limit log size
        if (this.errorLog.length > this.maxLogSize) {
            this.errorLog.shift();
        }
        
        // Console logging with appropriate level
        const logMessage = `[${errorInfo.type}] ${errorInfo.message}`;
        const contextMessage = `Context: ${JSON.stringify(errorInfo.context)}`;
        
        switch (errorInfo.severity) {
            case 'critical':
                console.error('CRITICAL:', logMessage);
                console.error('Context:', contextMessage);
                break;
            case 'high':
                console.error('HIGH:', logMessage);
                console.error('Context:', contextMessage);
                break;
            case 'medium':
                console.warn('MEDIUM:', logMessage);
                console.warn('Context:', contextMessage);
                break;
            default:
                console.log('LOW:', logMessage);
                console.log('Context:', contextMessage);
        }
    }
    
    /**
     * Check for error patterns
     * @param {Object} errorInfo - Error information
     */
    checkErrorPatterns(errorInfo) {
        const patternKey = `${errorInfo.type}:${errorInfo.component}`;
        
        if (!this.errorPatterns.has(patternKey)) {
            this.errorPatterns.set(patternKey, {
                count: 0,
                firstOccurrence: errorInfo.timestamp,
                lastOccurrence: errorInfo.timestamp
            });
        }
        
        const pattern = this.errorPatterns.get(patternKey);
        pattern.count++;
        pattern.lastOccurrence = errorInfo.timestamp;
        
        // Trigger alert if threshold exceeded
        if (pattern.count >= this.reportingThreshold) {
            this.triggerPatternAlert(patternKey, pattern, errorInfo);
        }
    }
    
    /**
     * Trigger pattern alert
     * @param {string} patternKey - Pattern key
     * @param {Object} pattern - Pattern information
     * @param {Object} errorInfo - Latest error info
     */
    triggerPatternAlert(patternKey, pattern, errorInfo) {
        const alert = {
            id: this.generateErrorId(),
            timestamp: Date.now(),
            type: 'error_pattern',
            severity: 'high',
            patternKey,
            count: pattern.count,
            timeSpan: pattern.lastOccurrence - pattern.firstOccurrence,
            latestError: errorInfo
        };
        
        console.error('ERROR PATTERN DETECTED:', alert);
        
        // Could send to monitoring system here
        this.notifyMonitoring(alert);
    }
    
    /**
     * Attempt error recovery
     * @param {Object} errorInfo - Error information
     * @returns {Object} Recovery result
     */
    attemptRecovery(errorInfo) {
        const strategy = this.recoveryStrategies.get(errorInfo.type);
        if (!strategy) {
            return { success: false, message: 'No recovery strategy available' };
        }
        
        try {
            return strategy(errorInfo);
        } catch (recoveryError) {
            console.error('Recovery strategy failed:', recoveryError);
            return { 
                success: false, 
                message: 'Recovery strategy failed',
                recoveryError: recoveryError.message
            };
        }
    }
    
    /**
     * Setup recovery strategies
     */
    setupRecoveryStrategies() {
        // Network error recovery
        this.recoveryStrategies.set(this.errorTypes.NETWORK_ERROR, (errorInfo) => {
            return {
                success: true,
                action: 'reconnect',
                message: 'Attempting to reconnect...',
                delay: 5000,
                maxRetries: 3
            };
        });
        
        // Validation error recovery
        this.recoveryStrategies.set(this.errorTypes.VALIDATION_ERROR, (errorInfo) => {
            return {
                success: true,
                action: 'validation_feedback',
                message: 'Please correct input errors',
                details: errorInfo.context.validationErrors
            };
        });
        
        // Game error recovery
        this.recoveryStrategies.set(this.errorTypes.GAME_ERROR, (errorInfo) => {
            if (errorInfo.context.canReset) {
                return {
                    success: true,
                    action: 'reset_game',
                    message: 'Resetting game state...'
                };
            }
            
            return {
                success: true,
                action: 'save_reload',
                message: 'Saving progress and reloading...'
            };
        });
        
        // Physics error recovery
        this.recoveryStrategies.set(this.errorTypes.PHYSICS_ERROR, (errorInfo) => {
            return {
                success: true,
                action: 'reset_physics',
                message: 'Resetting physics simulation...'
            };
        });
        
        // AI error recovery
        this.recoveryStrategies.set(this.errorTypes.AI_ERROR, (errorInfo) => {
            return {
                success: true,
                action: 'reset_ai',
                message: 'Resetting AI controllers...'
            };
        });
        
        // Settings error recovery
        this.recoveryStrategies.set(this.errorTypes.SETTINGS_ERROR, (errorInfo) => {
            return {
                success: true,
                action: 'reset_settings',
                message: 'Resetting to default settings...'
            };
        });
        
        // System error recovery
        this.recoveryStrategies.set(this.errorTypes.SYSTEM_ERROR, (errorInfo) => {
            return {
                success: false,
                action: 'emergency_shutdown',
                message: 'Critical system error - initiating emergency shutdown'
            };
        });
    }
    
    /**
     * Create user-friendly error response
     * @param {Object} errorInfo - Error information
     * @param {Object} recovery - Recovery result
     * @returns {Object} User response
     */
    createUserResponse(errorInfo, recovery) {
        const userMessages = {
            critical: 'A critical error occurred. Please refresh the page.',
            high: 'An error occurred. Please try again.',
            medium: 'Something went wrong. The game will attempt to recover.',
            low: 'A minor error occurred. You can continue playing.'
        };
        
        const response = {
            error: true,
            type: errorInfo.type,
            message: userMessages[errorInfo.severity],
            severity: errorInfo.severity,
            recoverable: errorInfo.recoverable,
            errorId: errorInfo.id,
            timestamp: errorInfo.timestamp
        };
        
        if (recovery.success) {
            response.recovery = recovery;
        }
        
        // Include validation details for validation errors
        if (errorInfo.type === this.errorTypes.VALIDATION_ERROR && recovery.details) {
            response.validationErrors = recovery.details;
        }
        
        return response;
    }
    
    /**
     * Notify monitoring system
     * @param {Object} data - Monitoring data
     */
    notifyMonitoring(data) {
        // In production, this would send to monitoring service
        console.log('MONITORING:', JSON.stringify(data, null, 2));
    }
    
    /**
     * Generate unique error ID
     * @returns {string} Error ID
     */
    generateErrorId() {
        return `ERR_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    /**
     * Get error statistics
     * @returns {Object} Error statistics
     */
    getErrorStatistics() {
        const stats = {
            totalErrors: this.errorLog.length,
            errorsByType: {},
            errorsBySeverity: {},
            errorsByComponent: {},
            recentErrors: [],
            patterns: Array.from(this.errorPatterns.entries()).map(([key, pattern]) => ({
                patternKey: key,
                count: pattern.count,
                timeSpan: pattern.lastOccurrence - pattern.firstOccurrence
            }))
        };
        
        // Calculate statistics
        this.errorLog.forEach(error => {
            stats.errorsByType[error.type] = (stats.errorsByType[error.type] || 0) + 1;
            stats.errorsBySeverity[error.severity] = (stats.errorsBySeverity[error.severity] || 0) + 1;
            stats.errorsByComponent[error.component] = (stats.errorsByComponent[error.component] || 0) + 1;
        });
        
        // Recent errors (last hour)
        const oneHourAgo = Date.now() - 60 * 60 * 1000;
        stats.recentErrors = this.errorLog.filter(error => error.timestamp > oneHourAgo);
        
        return stats;
    }
    
    /**
     * Clear error log
     */
    clearErrorLog() {
        this.errorLog = [];
        this.errorPatterns.clear();
        console.log('Error log cleared');
    }
    
    /**
     * Get error by ID
     * @param {string} errorId - Error ID
     * @returns {Object|null} Error information
     */
    getError(errorId) {
        return this.errorLog.find(error => error.id === errorId) || null;
    }
    
    /**
     * Get recent errors
     * @param {number} limit - Maximum number of errors to return
     * @returns {Array} Recent errors
     */
    getRecentErrors(limit = 100) {
        return this.errorLog.slice(-limit);
    }
}

module.exports = ErrorHandler;