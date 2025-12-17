/**
 * Settings and Configuration Management System
 * Handles game settings, validation, and real-time updates
 */

const GAME_CONSTANTS = require('../shared/constants');

class SettingsManager {
    constructor() {
        // Default settings
        this.defaultSettings = this.getDefaultSettings();
        
        // Current settings
        this.currentSettings = JSON.parse(JSON.stringify(this.defaultSettings));
        
        // Settings schema for validation
        this.schema = this.createSettingsSchema();
        
        // Settings listeners
        this.listeners = new Map();
        
        // Settings history for undo/redo
        this.history = [];
        this.historyIndex = -1;
        this.maxHistorySize = 50;
        
        // Validation cache
        this.validationCache = new Map();
        this.cacheTimeout = 5000; // 5 seconds
    }
    
    /**
     * Get default settings
     * @returns {Object} Default settings object
     */
    getDefaultSettings() {
        return {
            // Basic game settings
            basic: {
                dimension: {
                    type: 'select',
                    value: '3D',
                    options: ['2D', '3D', '4D'],
                    description: 'Game dimension',
                    category: 'basic',
                    requiresRestart: true
                },
                maxPlayers: {
                    type: 'number',
                    value: 2,
                    min: 1,
                    max: 8,
                    step: 1,
                    description: 'Maximum number of players',
                    category: 'basic',
                    requiresRestart: true
                },
                maxScore: {
                    type: 'number',
                    value: 10,
                    min: 1,
                    max: 100,
                    step: 1,
                    description: 'Score to win',
                    category: 'basic',
                    realTime: true
                },
                gameMode: {
                    type: 'select',
                    value: 'classic',
                    options: ['classic', 'timed', 'endless', 'survival'],
                    description: 'Game mode',
                    category: 'basic',
                    requiresRestart: true
                }
            },
            
            // Physics settings
            physics: {
                pointSpeed: {
                    type: 'number',
                    value: 5.0,
                    min: 1.0,
                    max: 20.0,
                    step: 0.5,
                    unit: 'units/sec',
                    description: 'Ball speed',
                    category: 'physics',
                    realTime: true
                },
                paddleSpeed: {
                    type: 'number',
                    value: 8.0,
                    min: 1.0,
                    max: 20.0,
                    step: 0.5,
                    unit: 'units/sec',
                    description: 'Paddle movement speed',
                    category: 'physics',
                    realTime: true
                },
                ballAcceleration: {
                    type: 'number',
                    value: 0.1,
                    min: 0.0,
                    max: 1.0,
                    step: 0.05,
                    unit: 'multiplier',
                    description: 'Ball speed increase per hit',
                    category: 'physics',
                    realTime: true
                },
                maxBounceAngle: {
                    type: 'number',
                    value: 45,
                    min: 15,
                    max: 85,
                    step: 5,
                    unit: 'degrees',
                    description: 'Maximum ball bounce angle',
                    category: 'physics',
                    realTime: true
                },
                gravity: {
                    type: 'vector3',
                    value: { x: 0, y: 0, z: 0 },
                    description: 'Gravity vector (3D/4D only)',
                    category: 'physics',
                    realTime: true,
                    dimension: ['3D', '4D']
                },
                friction: {
                    type: 'number',
                    value: 0.98,
                    min: 0.9,
                    max: 1.0,
                    step: 0.01,
                    unit: 'multiplier',
                    description: 'Air resistance/friction',
                    category: 'physics',
                    realTime: true
                }
            },
            
            // Play area settings
            playArea: {
                size: {
                    type: 'vector4',
                    value: { x: 10, y: 10, z: 10, w: 10 },
                    min: { x: 5, y: 5, z: 5, w: 5 },
                    max: { x: 50, y: 50, z: 50, w: 50 },
                    step: 1,
                    unit: 'units',
                    description: 'Play area dimensions',
                    category: 'playArea',
                    requiresRestart: true
                },
                wallBounce: {
                    type: 'boolean',
                    value: true,
                    description: 'Enable wall bouncing',
                    category: 'playArea',
                    realTime: true
                },
                wallElasticity: {
                    type: 'number',
                    value: 0.8,
                    min: 0.1,
                    max: 1.0,
                    step: 0.1,
                    unit: 'multiplier',
                    description: 'Wall bounce elasticity',
                    category: 'playArea',
                    realTime: true,
                    condition: { wallBounce: true }
                }
            },
            
            // Paddle settings
            paddles: {
                size: {
                    type: 'vector3',
                    value: { x: 1.0, y: 1.0, z: 1.0 },
                    min: { x: 0.5, y: 0.5, z: 0.5 },
                    max: { x: 5.0, y: 5.0, z: 5.0 },
                    step: 0.1,
                    unit: 'units',
                    description: 'Paddle size',
                    category: 'paddles',
                    realTime: true
                },
                shape: {
                    type: 'select',
                    value: 'rectangle',
                    options: ['rectangle', 'circle', 'triangle', 'custom'],
                    description: 'Paddle shape',
                    category: 'paddles',
                    realTime: true
                },
                curvature: {
                    type: 'number',
                    value: 0.0,
                    min: -1.0,
                    max: 1.0,
                    step: 0.1,
                    unit: 'curvature',
                    description: 'Paddle surface curvature',
                    category: 'paddles',
                    realTime: true
                },
                spinEffect: {
                    type: 'boolean',
                    value: true,
                    description: 'Enable paddle spin effects',
                    category: 'paddles',
                    realTime: true
                }
            },
            
            // AI settings
            ai: {
                difficulty: {
                    type: 'select',
                    value: 'medium',
                    options: ['easy', 'medium', 'hard', 'impossible', 'adaptive'],
                    description: 'Global AI difficulty',
                    category: 'ai',
                    realTime: true
                },
                adaptive: {
                    enabled: {
                        type: 'boolean',
                        value: true,
                        description: 'Enable adaptive difficulty',
                        category: 'ai',
                        realTime: true,
                        condition: { difficulty: 'adaptive' }
                    },
                    targetWinRate: {
                        type: 'number',
                        value: 0.5,
                        min: 0.1,
                        max: 0.9,
                        step: 0.1,
                        unit: 'ratio',
                        description: 'Target AI win rate',
                        category: 'ai',
                        realTime: true,
                        condition: { enabled: true }
                    },
                    adjustmentSpeed: {
                        type: 'number',
                        value: 0.1,
                        min: 0.01,
                        max: 0.5,
                        step: 0.01,
                        unit: 'multiplier',
                        description: 'Difficulty adjustment speed',
                        category: 'ai',
                        realTime: true,
                        condition: { enabled: true }
                    }
                },
                behavior: {
                    reactionTime: {
                        type: 'number',
                        value: 0.2,
                        min: 0.05,
                        max: 1.0,
                        step: 0.05,
                        unit: 'seconds',
                        description: 'AI reaction time',
                        category: 'ai',
                        realTime: true
                    },
                    predictionAccuracy: {
                        type: 'number',
                        value: 0.8,
                        min: 0.1,
                        max: 1.0,
                        step: 0.1,
                        unit: 'ratio',
                        description: 'Ball prediction accuracy',
                        category: 'ai',
                        realTime: true
                    },
                    positionError: {
                        type: 'number',
                        value: 0.08,
                        min: 0.01,
                        max: 0.5,
                        step: 0.01,
                        unit: 'ratio',
                        description: 'Position error margin',
                        category: 'ai',
                        realTime: true
                    },
                    aggressiveness: {
                        type: 'number',
                        value: 0.5,
                        min: 0.0,
                        max: 1.0,
                        step: 0.1,
                        unit: 'level',
                        description: 'AI aggressiveness',
                        category: 'ai',
                        realTime: true
                    }
                }
            },
            
            // Network settings
            network: {
                tickRate: {
                    type: 'number',
                    value: 60,
                    min: 30,
                    max: 120,
                    step: 15,
                    unit: 'Hz',
                    description: 'Server tick rate',
                    category: 'network',
                    requiresRestart: true
                },
                compression: {
                    enabled: {
                        type: 'boolean',
                        value: true,
                        description: 'Enable delta compression',
                        category: 'network',
                        realTime: true
                    },
                    level: {
                        type: 'number',
                        value: 0.8,
                        min: 0.0,
                        max: 1.0,
                        step: 0.1,
                        unit: 'threshold',
                        description: 'Compression threshold',
                        category: 'network',
                        realTime: true,
                        condition: { enabled: true }
                    }
                },
                latency: {
                    compensation: {
                        type: 'boolean',
                        value: true,
                        description: 'Enable client-side prediction',
                        category: 'network',
                        realTime: true
                    },
                    maxBuffer: {
                        type: 'number',
                        value: 100,
                        min: 50,
                        max: 500,
                        step: 50,
                        unit: 'ms',
                        description: 'Maximum prediction buffer',
                        category: 'network',
                        realTime: true,
                        condition: { compensation: true }
                    }
                }
            }
        };
    }
    
    /**
     * Create settings schema for validation
     * @returns {Object} Settings schema
     */
    createSettingsSchema() {
        return {
            validators: {
                number: (value, rules) => {
                    if (typeof value !== 'number' || isNaN(value)) {
                        return { valid: false, error: 'Must be a number' };
                    }
                    
                    if (rules.min !== undefined && value < rules.min) {
                        return { valid: false, error: `Must be at least ${rules.min}` };
                    }
                    
                    if (rules.max !== undefined && value > rules.max) {
                        return { valid: false, error: `Must be at most ${rules.max}` };
                    }
                    
                    return { valid: true };
                },
                
                boolean: (value) => {
                    if (typeof value !== 'boolean') {
                        return { valid: false, error: 'Must be true or false' };
                    }
                    return { valid: true };
                },
                
                select: (value, rules) => {
                    if (!rules.options.includes(value)) {
                        return { valid: false, error: `Must be one of: ${rules.options.join(', ')}` };
                    }
                    return { valid: true };
                },
                
                vector3: (value) => {
                    if (!value || typeof value !== 'object') {
                        return { valid: false, error: 'Must be an object' };
                    }
                    
                    const components = ['x', 'y', 'z'];
                    for (const comp of components) {
                        if (typeof value[comp] !== 'number' || isNaN(value[comp])) {
                            return { valid: false, error: `${comp} must be a number` };
                        }
                    }
                    
                    return { valid: true };
                },
                
                vector4: (value) => {
                    if (!value || typeof value !== 'object') {
                        return { valid: false, error: 'Must be an object' };
                    }
                    
                    const components = ['x', 'y', 'z', 'w'];
                    for (const comp of components) {
                        if (typeof value[comp] !== 'number' || isNaN(value[comp])) {
                            return { valid: false, error: `${comp} must be a number` };
                        }
                    }
                    
                    return { valid: true };
                }
            }
        };
    }
    
    /**
     * Get setting value by path
     * @param {string} path - Dot-separated path to setting
     * @param {*} defaultValue - Default value if not found
     * @returns {*} Setting value
     */
    getSetting(path, defaultValue = null) {
        const keys = path.split('.');
        let current = this.currentSettings;
        
        for (const key of keys) {
            if (current && typeof current === 'object' && key in current) {
                current = current[key];
            } else {
                return defaultValue;
            }
        }
        
        return current;
    }
    
    /**
     * Get setting configuration by path
     * @param {string} path - Dot-separated path to setting
     * @returns {Object|null} Setting configuration
     */
    getSettingConfig(path) {
        const keys = path.split('.');
        let current = this.defaultSettings;
        
        for (const key of keys) {
            if (current && typeof current === 'object' && key in current) {
                current = current[key];
            } else {
                return null;
            }
        }
        
        return current;
    }
    
    /**
     * Set setting value by path
     * @param {string} path - Dot-separated path to setting
     * @param {*} value - New value
     * @param {string} source - Source of change ('user', 'server', 'default')
     * @returns {Promise<Object>} Validation result
     */
    async setSetting(path, value, source = 'user') {
        const oldValue = this.getSetting(path);
        const config = this.getSettingConfig(path);
        
        if (!config) {
            throw new Error(`Unknown setting: ${path}`);
        }
        
        // Validate setting
        const validation = this.validateSetting(path, value);
        if (!validation.valid) {
            throw new Error(`Invalid setting ${path}: ${validation.error}`);
        }
        
        // Check conditions
        if (!this.checkConditions(config, path)) {
            throw new Error(`Setting ${path} is not available under current conditions`);
        }
        
        // Save to history before change
        this.saveToHistory();
        
        // Apply setting
        this.applySetting(path, value);
        
        // Notify listeners
        this.notifyListeners(path, value, oldValue, source);
        
        return {
            path,
            oldValue,
            newValue: value,
            source,
            requiresRestart: config.requiresRestart || false,
            realTime: config.realTime || false
        };
    }
    
    /**
     * Validate setting value
     * @param {string} path - Setting path
     * @param {*} value - Value to validate
     * @returns {Object} Validation result
     */
    validateSetting(path, value) {
        const config = this.getSettingConfig(path);
        if (!config) {
            return { valid: false, error: 'Unknown setting' };
        }
        
        // Check cache first
        const cacheKey = `${path}:${JSON.stringify(value)}`;
        const cached = this.validationCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
            return cached.result;
        }
        
        // Validate using appropriate validator
        const validator = this.schema.validators[config.type];
        if (!validator) {
            return { valid: false, error: 'Unknown setting type' };
        }
        
        const result = validator(value, config);
        
        // Cache result
        this.validationCache.set(cacheKey, {
            result,
            timestamp: Date.now()
        });
        
        return result;
    }
    
    /**
     * Check if setting conditions are met
     * @param {Object} config - Setting configuration
     * @param {string} path - Setting path
     * @returns {boolean} True if conditions are met
     */
    checkConditions(config, path) {
        if (!config.condition) {
            return true;
        }
        
        for (const [conditionPath, expectedValue] of Object.entries(config.condition)) {
            const actualValue = this.getSetting(conditionPath);
            if (actualValue !== expectedValue) {
                return false;
            }
        }
        
        return true;
    }
    
    /**
     * Apply setting value
     * @param {string} path - Setting path
     * @param {*} value - Value to apply
     */
    applySetting(path, value) {
        const keys = path.split('.');
        let current = this.currentSettings;
        
        // Navigate to parent object
        for (let i = 0; i < keys.length - 1; i++) {
            const key = keys[i];
            if (!current[key] || typeof current[key] !== 'object') {
                current[key] = {};
            }
            current = current[key];
        }
        
        // Set value
        current[keys[keys.length - 1]] = value;
    }
    
    /**
     * Get all settings as flat object
     * @returns {Object} Flat settings object
     */
    getAllSettings() {
        return this.flattenSettings(this.currentSettings);
    }
    
    /**
     * Get settings by category
     * @param {string} category - Category name
     * @returns {Object} Settings in category
     */
    getSettingsByCategory(category) {
        const result = {};
        
        this.traverseSettings(this.currentSettings, (path, config) => {
            if (config.category === category) {
                result[path] = config.value;
            }
        });
        
        return result;
    }
    
    /**
     * Get settings that require restart
     * @returns {Array} Array of setting paths
     */
    getRestartRequiredSettings() {
        const result = [];
        
        this.traverseSettings(this.currentSettings, (path, config) => {
            if (config.requiresRestart) {
                result.push(path);
            }
        });
        
        return result;
    }
    
    /**
     * Get real-time settings
     * @returns {Array} Array of real-time setting paths
     */
    getRealTimeSettings() {
        const result = [];
        
        this.traverseSettings(this.currentSettings, (path, config) => {
            if (config.realTime) {
                result.push(path);
            }
        });
        
        return result;
    }
    
    /**
     * Reset settings to defaults
     * @param {string} category - Category to reset (optional)
     */
    resetToDefaults(category = null) {
        this.saveToHistory();
        
        if (category) {
            // Reset specific category
            this.resetCategory(category);
        } else {
            // Reset all settings
            this.currentSettings = JSON.parse(JSON.stringify(this.defaultSettings));
        }
        
        // Notify all listeners
        this.notifyAllListeners('reset');
    }
    
    /**
     * Reset specific category
     * @param {string} category - Category to reset
     */
    resetCategory(category) {
        if (this.defaultSettings[category]) {
            this.currentSettings[category] = JSON.parse(
                JSON.stringify(this.defaultSettings[category])
            );
        }
    }
    
    /**
     * Export settings to JSON
     * @returns {string} JSON string of settings
     */
    exportSettings() {
        return JSON.stringify(this.currentSettings, null, 2);
    }
    
    /**
     * Import settings from JSON
     * @param {string} jsonString - JSON string of settings
     * @returns {Promise<Object>} Import result
     */
    async importSettings(jsonString) {
        try {
            const importedSettings = JSON.parse(jsonString);
            
            // Validate all imported settings
            const validationResults = await this.validateSettingsObject(importedSettings);
            const errors = validationResults.filter(r => !r.valid);
            
            if (errors.length > 0) {
                return {
                    success: false,
                    errors: errors.map(e => `${e.path}: ${e.error}`)
                };
            }
            
            // Apply imported settings
            this.saveToHistory();
            this.currentSettings = importedSettings;
            
            // Notify all listeners
            this.notifyAllListeners('import');
            
            return { success: true };
        } catch (error) {
            return {
                success: false,
                errors: [`Invalid JSON: ${error.message}`]
            };
        }
    }
    
    /**
     * Validate settings object
     * @param {Object} settings - Settings object to validate
     * @returns {Promise<Array>} Array of validation results
     */
    async validateSettingsObject(settings) {
        const results = [];
        
        this.traverseSettings(settings, (path, config) => {
            const validation = this.validateSetting(path, config.value);
            results.push({
                path,
                valid: validation.valid,
                error: validation.error
            });
        });
        
        return results;
    }
    
    /**
     * Add settings change listener
     * @param {string} path - Setting path to listen to
     * @param {Function} callback - Callback function
     */
    addListener(path, callback) {
        if (!this.listeners.has(path)) {
            this.listeners.set(path, new Set());
        }
        
        this.listeners.get(path).add(callback);
    }
    
    /**
     * Remove settings change listener
     * @param {string} path - Setting path
     * @param {Function} callback - Callback function
     */
    removeListener(path, callback) {
        if (this.listeners.has(path)) {
            this.listeners.get(path).delete(callback);
        }
    }
    
    /**
     * Notify listeners of setting change
     * @param {string} path - Setting path
     * @param {*} newValue - New value
     * @param {*} oldValue - Old value
     * @param {string} source - Change source
     */
    notifyListeners(path, newValue, oldValue, source) {
        // Notify exact path listeners
        if (this.listeners.has(path)) {
            this.listeners.get(path).forEach(callback => {
                try {
                    callback(newValue, oldValue, path, source);
                } catch (error) {
                    console.error(`Error in settings listener for ${path}:`, error);
                }
            });
        }
        
        // Notify parent path listeners
        const pathParts = path.split('.');
        for (let i = pathParts.length - 1; i > 0; i--) {
            const parentPath = pathParts.slice(0, i).join('.');
            if (this.listeners.has(parentPath)) {
                this.listeners.get(parentPath).forEach(callback => {
                    try {
                        callback(newValue, oldValue, path, source);
                    } catch (error) {
                        console.error(`Error in settings listener for ${parentPath}:`, error);
                    }
                });
            }
        }
    }
    
    /**
     * Notify all listeners
     * @param {string} event - Event type
     */
    notifyAllListeners(event) {
        this.listeners.forEach((callbacks, path) => {
            callbacks.forEach(callback => {
                try {
                    callback(null, null, path, event);
                } catch (error) {
                    console.error(`Error in settings listener for ${path}:`, error);
                }
            });
        });
    }
    
    /**
     * Save current state to history
     */
    saveToHistory() {
        // Remove any states after current index
        this.history = this.history.slice(0, this.historyIndex + 1);
        
        // Add current state
        this.history.push(JSON.parse(JSON.stringify(this.currentSettings)));
        
        // Limit history size
        if (this.history.length > this.maxHistorySize) {
            this.history.shift();
        } else {
            this.historyIndex++;
        }
    }
    
    /**
     * Undo last settings change
     * @returns {boolean} True if undo was successful
     */
    undo() {
        if (this.historyIndex > 0) {
            this.historyIndex--;
            this.currentSettings = JSON.parse(JSON.stringify(this.history[this.historyIndex]));
            this.notifyAllListeners('undo');
            return true;
        }
        return false;
    }
    
    /**
     * Redo last undone settings change
     * @returns {boolean} True if redo was successful
     */
    redo() {
        if (this.historyIndex < this.history.length - 1) {
            this.historyIndex++;
            this.currentSettings = JSON.parse(JSON.stringify(this.history[this.historyIndex]));
            this.notifyAllListeners('redo');
            return true;
        }
        return false;
    }
    
    /**
     * Traverse settings recursively
     * @param {Object} settings - Settings object to traverse
     * @param {Function} callback - Callback function
     */
    traverseSettings(settings, callback) {
        const traverse = (obj, prefix = '') => {
            for (const [key, value] of Object.entries(obj)) {
                const path = prefix ? `${prefix}.${key}` : key;
                
                if (value && typeof value === 'object' && value.type) {
                    // This is a setting configuration
                    callback(path, value);
                } else if (value && typeof value === 'object' && !value.type) {
                    // This is a nested object
                    traverse(value, path);
                }
            }
        };
        
        traverse(settings);
    }
    
    /**
     * Flatten settings object
     * @param {Object} settings - Settings to flatten
     * @returns {Object} Flattened settings
     */
    flattenSettings(settings) {
        const flattened = {};
        
        this.traverseSettings(settings, (path, config) => {
            flattened[path] = config.value;
        });
        
        return flattened;
    }
    
    /**
     * Clear validation cache
     */
    clearValidationCache() {
        this.validationCache.clear();
    }
    
    /**
     * Get settings summary
     * @returns {Object} Settings summary
     */
    getSettingsSummary() {
        return {
            totalSettings: Object.keys(this.flattenSettings(this.currentSettings)).length,
            categories: ['basic', 'physics', 'playArea', 'paddles', 'ai', 'network'],
            realTimeSettings: this.getRealTimeSettings().length,
            restartRequiredSettings: this.getRestartRequiredSettings().length,
            historySize: this.history.length,
            historyIndex: this.historyIndex
        };
    }
}

module.exports = SettingsManager;