# Multi-Dimensional Pong - Settings and Configuration Management System

## Overview

The settings system provides comprehensive configuration management for the multi-dimensional Pong game, supporting real-time configuration updates, user preferences, game balance parameters, and administrative controls. This system ensures consistent settings across client and server while providing flexibility for different gameplay scenarios.

## Settings Architecture

```mermaid
graph TB
    subgraph "Settings Management"
        A[Settings Manager] --> B[Configuration Store]
        A --> C[Validation Engine]
        A --> D[Migration System]
        A --> E[Sync Manager]
    end
    
    subgraph "Setting Categories"
        F[Game Settings] --> A
        G[Player Preferences] --> A
        H[AI Configuration] --> A
        I[Rendering Settings] --> A
        J[Network Settings] --> A
        K[Input Settings] --> A
    end
    
    subgraph "Storage Backends"
        L[Local Storage] --> B
        M[Server Database] --> B
        N[Cloud Sync] --> B
        O[Default Configs] --> B
    end
    
    subgraph "User Interface"
        P[Settings UI] --> A
        Q[Admin Panel] --> A
        R[Quick Settings] --> A
    end
```

## Core Settings Structure

### Game Settings
```javascript
const GameSettings = {
    // Basic game configuration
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
    }
};
```

### AI Settings
```javascript
const AISettings = {
    // AI difficulty
    difficulty: {
        global: {
            type: 'select',
            value: 'medium',
            options: ['easy', 'medium', 'hard', 'impossible', 'adaptive'],
            description: 'Global AI difficulty',
            category: 'difficulty',
            realTime: true
        },
        
        adaptive: {
            enabled: {
                type: 'boolean',
                value: true,
                description: 'Enable adaptive difficulty',
                category: 'difficulty',
                realTime: true,
                condition: { global: 'adaptive' }
            },
            
            targetWinRate: {
                type: 'number',
                value: 0.5,
                min: 0.1,
                max: 0.9,
                step: 0.1,
                unit: 'ratio',
                description: 'Target AI win rate',
                category: 'difficulty',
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
                category: 'difficulty',
                realTime: true,
                condition: { enabled: true }
            }
        },
        
        perPlayer: {
            type: 'object',
            value: {},
            description: 'Per-player AI settings',
            category: 'difficulty',
            realTime: true,
            schema: {
                difficulty: 'select',
                customSettings: 'object'
            }
        }
    },
    
    // AI behavior
    behavior: {
        reactionTime: {
            type: 'number',
            value: 0.2,
            min: 0.05,
            max: 1.0,
            step: 0.05,
            unit: 'seconds',
            description: 'AI reaction time',
            category: 'behavior',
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
            category: 'behavior',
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
            category: 'behavior',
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
            category: 'behavior',
            realTime: true
        },
        
        learningRate: {
            type: 'number',
            value: 0.3,
            min: 0.0,
            max: 1.0,
            step: 0.1,
            unit: 'multiplier',
            description: 'AI learning rate',
            category: 'behavior',
            realTime: true
        }
    }
};
```

### Rendering Settings
```javascript
const RenderingSettings = {
    // Graphics quality
    quality: {
        preset: {
            type: 'select',
            value: 'high',
            options: ['low', 'medium', 'high', 'ultra', 'custom'],
            description: 'Graphics quality preset',
            category: 'quality',
            realTime: true
        },
        
        resolution: {
            type: 'select',
            value: '1080p',
            options: ['720p', '1080p', '1440p', '4K'],
            description: 'Render resolution',
            category: 'quality',
            realTime: true
        },
        
        antiAliasing: {
            type: 'select',
            value: 'MSAA_4x',
            options: ['none', 'FXAA', 'MSAA_2x', 'MSAA_4x', 'MSAA_8x'],
            description: 'Anti-aliasing method',
            category: 'quality',
            realTime: true
        },
        
        shadows: {
            type: 'select',
            value: 'medium',
            options: ['none', 'low', 'medium', 'high'],
            description: 'Shadow quality',
            category: 'quality',
            realTime: true
        },
        
        particles: {
            type: 'number',
            value: 100,
            min: 0,
            max: 1000,
            step: 10,
            unit: 'count',
            description: 'Maximum particle count',
            category: 'quality',
            realTime: true
        }
    },
    
    // 4D visualization
    visualization4D: {
        mode: {
            type: 'select',
            value: 'hybrid',
            options: ['cross-section', 'color-coded', 'dual-view', 'hybrid'],
            description: '4D visualization mode',
            category: '4D',
            realTime: true,
            dimension: ['4D']
        },
        
        wSliceSpeed: {
            type: 'number',
            value: 1.0,
            min: 0.1,
            max: 5.0,
            step: 0.1,
            unit: 'multiplier',
            description: 'W-axis slice animation speed',
            category: '4D',
            realTime: true,
            condition: { mode: ['cross-section', 'hybrid'] }
        },
        
        colorMap: {
            type: 'select',
            value: 'viridis',
            options: ['viridis', 'rainbow', 'grayscale', 'heat'],
            description: 'W-axis color map',
            category: '4D',
            realTime: true,
            condition: { mode: ['color-coded', 'hybrid'] }
        },
        
        hypercubeOpacity: {
            type: 'number',
            value: 0.3,
            min: 0.0,
            max: 1.0,
            step: 0.1,
            unit: 'opacity',
            description: 'Hypercube wireframe opacity',
            category: '4D',
            realTime: true
        }
    },
    
    // Visual effects
    effects: {
        trails: {
            enabled: {
                type: 'boolean',
                value: true,
                description: 'Enable ball trails',
                category: 'effects',
                realTime: true
            },
            
            length: {
                type: 'number',
                value: 20,
                min: 5,
                max: 50,
                step: 5,
                unit: 'frames',
                description: 'Trail length',
                category: 'effects',
                realTime: true,
                condition: { enabled: true }
            },
            
            fadeTime: {
                type: 'number',
                value: 500,
                min: 100,
                max: 2000,
                step: 100,
                unit: 'ms',
                description: 'Trail fade time',
                category: 'effects',
                realTime: true,
                condition: { enabled: true }
            }
        },
        
        impacts: {
            enabled: {
                type: 'boolean',
                value: true,
                description: 'Enable impact effects',
                category: 'effects',
                realTime: true
            },
            
            intensity: {
                type: 'number',
                value: 0.8,
                min: 0.0,
                max: 1.0,
                step: 0.1,
                unit: 'intensity',
                description: 'Impact effect intensity',
                category: 'effects',
                realTime: true,
                condition: { enabled: true }
            }
        },
        
        glow: {
            enabled: {
                type: 'boolean',
                value: true,
                description: 'Enable glow effects',
                category: 'effects',
                realTime: true
            },
            
            intensity: {
                type: 'number',
                value: 0.5,
                min: 0.0,
                max: 1.0,
                step: 0.1,
                unit: 'intensity',
                description: 'Glow effect intensity',
                category: 'effects',
                realTime: true,
                condition: { enabled: true }
            }
        }
    }
};
```

### Input Settings
```javascript
const InputSettings = {
    // Keyboard controls
    keyboard: {
        layout: {
            type: 'select',
            value: 'wasd',
            options: ['wasd', 'arrows', 'custom'],
            description: 'Keyboard layout',
            category: 'keyboard',
            realTime: true
        },
        
        sensitivity: {
            type: 'number',
            value: 1.0,
            min: 0.1,
            max: 5.0,
            step: 0.1,
            unit: 'multiplier',
            description: 'Keyboard sensitivity',
            category: 'keyboard',
            realTime: true
        },
        
        customBindings: {
            type: 'object',
            value: {
                'move_x_positive': 'd',
                'move_x_negative': 'a',
                'move_y_positive': 'w',
                'move_y_negative': 's',
                'move_z_positive': 'r',
                'move_z_negative': 'f'
            },
            description: 'Custom key bindings',
            category: 'keyboard',
            realTime: true,
            condition: { layout: 'custom' }
        }
    },
    
    // Mouse controls
    mouse: {
        sensitivity: {
            type: 'number',
            value: 1.0,
            min: 0.1,
            max: 10.0,
            step: 0.1,
            unit: 'multiplier',
            description: 'Mouse sensitivity',
            category: 'mouse',
            realTime: true
        },
        
        invertY: {
            type: 'boolean',
            value: false,
            description: 'Invert Y-axis',
            category: 'mouse',
            realTime: true
        },
        
        smoothing: {
            type: 'number',
            value: 0.8,
            min: 0.0,
            max: 1.0,
            step: 0.1,
            unit: 'factor',
            description: 'Mouse smoothing',
            category: 'mouse',
            realTime: true
        }
    },
    
    // Phone controls
    phone: {
        sensitivity: {
            accelerometer: {
                type: 'number',
                value: 1.0,
                min: 0.1,
                max: 5.0,
                step: 0.1,
                unit: 'multiplier',
                description: 'Accelerometer sensitivity',
                category: 'phone',
                realTime: true
            },
            
            gyroscope: {
                type: 'number',
                value: 1.0,
                min: 0.1,
                max: 5.0,
                step: 0.1,
                unit: 'multiplier',
                description: 'Gyroscope sensitivity',
                category: 'phone',
                realTime: true
            }
        },
        
        calibration: {
            autoCalibrate: {
                type: 'boolean',
                value: true,
                description: 'Auto-calibrate on connection',
                category: 'phone',
                realTime: true
            },
            
            recalibrationInterval: {
                type: 'number',
                value: 300,
                min: 60,
                max: 3600,
                step: 60,
                unit: 'seconds',
                description: 'Recalibration interval',
                category: 'phone',
                realTime: true,
                condition: { autoCalibrate: true }
            }
        },
        
        vibration: {
            enabled: {
                type: 'boolean',
                value: true,
                description: 'Enable vibration feedback',
                category: 'phone',
                realTime: true
            },
            
            intensity: {
                type: 'number',
                value: 0.5,
                min: 0.0,
                max: 1.0,
                step: 0.1,
                unit: 'intensity',
                description: 'Vibration intensity',
                category: 'phone',
                realTime: true,
                condition: { enabled: true }
            }
        }
    }
};
```

## Settings Manager Implementation

### Core Settings Manager
```javascript
class SettingsManager {
    constructor() {
        this.settings = new Map();
        this.validators = new Map();
        this.migrations = new Map();
        this.listeners = new Map();
        this.storage = new ConfigurationStore();
        
        this.initializeSettings();
        this.setupValidation();
        this.setupMigration();
    }
    
    async initializeSettings() {
        // Load default settings
        await this.loadDefaultSettings();
        
        // Load user settings
        await this.loadUserSettings();
        
        // Load server settings (if applicable)
        await this.loadServerSettings();
        
        // Apply settings hierarchy
        this.applySettingsHierarchy();
        
        // Validate all settings
        this.validateAllSettings();
    }
    
    getSetting(path, defaultValue = null) {
        const keys = path.split('.');
        let current = this.settings;
        
        for (const key of keys) {
            if (current instanceof Map && current.has(key)) {
                current = current.get(key);
            } else if (current && typeof current === 'object' && key in current) {
                current = current[key];
            } else {
                return defaultValue;
            }
        }
        
        return current;
    }
    
    async setSetting(path, value, source = 'user') {
        const oldValue = this.getSetting(path);
        
        // Validate setting
        const validation = this.validateSetting(path, value);
        if (!validation.valid) {
            throw new Error(`Invalid setting ${path}: ${validation.error}`);
        }
        
        // Apply setting
        this.applySetting(path, value, source);
        
        // Notify listeners
        this.notifyListeners(path, value, oldValue);
        
        // Persist if user setting
        if (source === 'user') {
            await this.persistSetting(path, value);
        }
        
        // Sync to server if needed
        if (this.requiresServerSync(path)) {
            await this.syncToServer(path, value);
        }
    }
    
    validateSetting(path, value) {
        const schema = this.getSettingSchema(path);
        if (!schema) {
            return { valid: true };
        }
        
        const validator = this.validators.get(schema.type);
        if (!validator) {
            return { valid: true };
        }
        
        return validator.validate(value, schema);
    }
    
    setupValidation() {
        // Register validators for different setting types
        this.validators.set('number', new NumberValidator());
        this.validators.set('boolean', new BooleanValidator());
        this.validators.set('select', new SelectValidator());
        this.validators.set('vector3', new Vector3Validator());
        this.validators.set('vector4', new Vector4Validator());
        this.validators.set('object', new ObjectValidator());
    }
    
    addSettingListener(path, callback) {
        if (!this.listeners.has(path)) {
            this.listeners.set(path, new Set());
        }
        
        this.listeners.get(path).add(callback);
    }
    
    removeSettingListener(path, callback) {
        if (this.listeners.has(path)) {
            this.listeners.get(path).delete(callback);
        }
    }
    
    notifyListeners(path, newValue, oldValue) {
        // Notify exact path listeners
        if (this.listeners.has(path)) {
            this.listeners.get(path).forEach(callback => {
                try {
                    callback(newValue, oldValue, path);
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
                        callback(newValue, oldValue, path);
                    } catch (error) {
                        console.error(`Error in settings listener for ${parentPath}:`, error);
                    }
                });
            }
        }
    }
}
```

### Configuration Store
```javascript
class ConfigurationStore {
    constructor() {
        this.storageBackends = {
            local: new LocalStorageBackend(),
            server: new ServerStorageBackend(),
            cloud: new CloudStorageBackend(),
            defaults: new DefaultSettingsBackend()
        };
        
        this.cache = new Map();
        this.syncQueue = [];
        this.isOnline = navigator.onLine;
        
        this.setupEventListeners();
    }
    
    async load(path) {
        // Check cache first
        if (this.cache.has(path)) {
            return this.cache.get(path);
        }
        
        // Try storage backends in priority order
        const backends = ['local', 'server', 'cloud', 'defaults'];
        
        for (const backendName of backends) {
            const backend = this.storageBackends[backendName];
            
            try {
                const value = await backend.load(path);
                if (value !== null && value !== undefined) {
                    this.cache.set(path, value);
                    return value;
                }
            } catch (error) {
                console.warn(`Failed to load ${path} from ${backendName}:`, error);
            }
        }
        
        return null;
    }
    
    async save(path, value, source = 'user') {
        // Update cache
        this.cache.set(path, value);
        
        // Determine which backends to save to
        const backends = this.getStorageBackendsForSource(source);
        
        // Save to all appropriate backends
        const savePromises = backends.map(async (backendName) => {
            const backend = this.storageBackends[backendName];
            
            try {
                await backend.save(path, value);
            } catch (error) {
                console.error(`Failed to save ${path} to ${backendName}:`, error);
                
                // Add to sync queue for retry
                if (backendName !== 'defaults') {
                    this.syncQueue.push({ path, value, backend: backendName });
                }
            }
        });
        
        await Promise.allSettled(savePromises);
    }
    
    getStorageBackendsForSource(source) {
        switch (source) {
            case 'user':
                return ['local', 'cloud'];
            case 'server':
                return ['server'];
            case 'default':
                return ['defaults'];
            default:
                return ['local'];
        }
    }
    
    async sync() {
        if (!this.isOnline || this.syncQueue.length === 0) {
            return;
        }
        
        const itemsToSync = [...this.syncQueue];
        this.syncQueue = [];
        
        for (const item of itemsToSync) {
            try {
                const backend = this.storageBackends[item.backend];
                await backend.save(item.path, item.value);
            } catch (error) {
                console.error(`Failed to sync ${item.path}:`, error);
                // Re-add to queue for retry
                this.syncQueue.push(item);
            }
        }
    }
    
    setupEventListeners() {
        window.addEventListener('online', () => {
            this.isOnline = true;
            this.sync();
        });
        
        window.addEventListener('offline', () => {
            this.isOnline = false;
        });
        
        // Periodic sync
        setInterval(() => {
            this.sync();
        }, 30000); // Sync every 30 seconds
    }
}
```

### Settings UI Manager
```javascript
class SettingsUIManager {
    constructor(settingsManager) {
        this.settingsManager = settingsManager;
        this.currentPanel = null;
        this.searchQuery = '';
        this.activeCategory = 'basic';
        
        this.createUI();
        this.setupEventListeners();
    }
    
    createUI() {
        // Create main settings container
        const settingsHTML = `
            <div id="settings-container" class="settings-container hidden">
                <div class="settings-header">
                    <h2>Game Settings</h2>
                    <div class="settings-controls">
                        <input type="search" id="settings-search" placeholder="Search settings...">
                        <button id="settings-reset" class="btn-secondary">Reset to Defaults</button>
                        <button id="settings-close" class="btn-primary">Close</button>
                    </div>
                </div>
                
                <div class="settings-content">
                    <div class="settings-sidebar">
                        <nav class="settings-nav">
                            <!-- Categories will be populated dynamically -->
                        </nav>
                    </div>
                    
                    <div class="settings-main">
                        <div class="settings-panel" id="settings-panel">
                            <!-- Settings will be populated dynamically -->
                        </div>
                    </div>
                </div>
                
                <div class="settings-footer">
                    <div class="settings-status">
                        <span id="settings-sync-status"></span>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', settingsHTML);
        this.populateCategories();
    }
    
    populateCategories() {
        const categories = [
            { id: 'basic', name: 'Basic', icon: '🎮' },
            { id: 'physics', name: 'Physics', icon: '⚡' },
            { id: 'playArea', name: 'Play Area', icon: '📦' },
            { id: 'paddles', name: 'Paddles', icon: '🏓' },
            { id: 'ai', name: 'AI', icon: '🤖' },
            { id: 'rendering', name: 'Rendering', icon: '🎨' },
            { id: 'input', name: 'Input', icon: '🎮' },
            { id: 'network', name: 'Network', icon: '🌐' }
        ];
        
        const nav = document.querySelector('.settings-nav');
        nav.innerHTML = categories.map(cat => `
            <button class="nav-item ${cat.id === this.activeCategory ? 'active' : ''}" 
                    data-category="${cat.id}">
                <span class="nav-icon">${cat.icon}</span>
                <span class="nav-label">${cat.name}</span>
            </button>
        `).join('');
    }
    
    showSettings(category = 'basic') {
        this.activeCategory = category;
        const container = document.getElementById('settings-container');
        container.classList.remove('hidden');
        
        this.updateActiveCategory();
        this.renderSettingsPanel(category);
    }
    
    hideSettings() {
        const container = document.getElementById('settings-container');
        container.classList.add('hidden');
    }
    
    renderSettingsPanel(category) {
        const panel = document.getElementById('settings-panel');
        const settings = this.getSettingsForCategory(category);
        
        panel.innerHTML = `
            <div class="settings-section">
                <h3>${this.getCategoryTitle(category)}</h3>
                <div class="settings-grid">
                    ${settings.map(setting => this.renderSetting(setting)).join('')}
                </div>
            </div>
        `;
        
        this.attachSettingListeners();
    }
    
    renderSetting(setting) {
        const currentValue = this.settingsManager.getSetting(setting.path);
        
        switch (setting.type) {
            case 'number':
                return this.renderNumberSetting(setting, currentValue);
            case 'boolean':
                return this.renderBooleanSetting(setting, currentValue);
            case 'select':
                return this.renderSelectSetting(setting, currentValue);
            case 'vector3':
                return this.renderVector3Setting(setting, currentValue);
            case 'vector4':
                return this.renderVector4Setting(setting, currentValue);
            default:
                return `<div>Unknown setting type: ${setting.type}</div>`;
        }
    }
    
    renderNumberSetting(setting, value) {
        return `
            <div class="setting-item" data-path="${setting.path}">
                <label class="setting-label">
                    ${setting.description}
                    ${setting.unit ? `<span class="setting-unit">(${setting.unit})</span>` : ''}
                </label>
                <div class="setting-control">
                    <input type="range" 
                           class="setting-range" 
                           min="${setting.min}" 
                           max="${setting.max}" 
                           step="${setting.step}"
                           value="${value}">
                    <input type="number" 
                           class="setting-number" 
                           min="${setting.min}" 
                           max="${setting.max}" 
                           step="${setting.step}"
                           value="${value}">
                </div>
                ${setting.requiresRestart ? '<span class="setting-restart">Requires restart</span>' : ''}
            </div>
        `;
    }
    
    renderBooleanSetting(setting, value) {
        return `
            <div class="setting-item" data-path="${setting.path}">
                <label class="setting-label">
                    ${setting.description}
                </label>
                <div class="setting-control">
                    <label class="toggle-switch">
                        <input type="checkbox" class="setting-checkbox" ${value ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                </div>
                ${setting.requiresRestart ? '<span class="setting-restart">Requires restart</span>' : ''}
            </div>
        `;
    }
    
    renderSelectSetting(setting, value) {
        const options = setting.options.map(option => 
            `<option value="${option}" ${value === option ? 'selected' : ''}>${option}</option>`
        ).join('');
        
        return `
            <div class="setting-item" data-path="${setting.path}">
                <label class="setting-label">
                    ${setting.description}
                </label>
                <div class="setting-control">
                    <select class="setting-select">${options}</select>
                </div>
                ${setting.requiresRestart ? '<span class="setting-restart">Requires restart</span>' : ''}
            </div>
        `;
    }
    
    attachSettingListeners() {
        // Number inputs
        document.querySelectorAll('.setting-range, .setting-number').forEach(input => {
            input.addEventListener('input', (e) => {
                const path = e.target.closest('.setting-item').dataset.path;
                const value = parseFloat(e.target.value);
                
                // Sync range and number inputs
                const sibling = e.target.classList.contains('setting-range') 
                    ? e.target.nextElementSibling 
                    : e.target.previousElementSibling;
                if (sibling) sibling.value = value;
                
                this.settingsManager.setSetting(path, value);
            });
        });
        
        // Checkbox inputs
        document.querySelectorAll('.setting-checkbox').forEach(input => {
            input.addEventListener('change', (e) => {
                const path = e.target.closest('.setting-item').dataset.path;
                const value = e.target.checked;
                
                this.settingsManager.setSetting(path, value);
            });
        });
        
        // Select inputs
        document.querySelectorAll('.setting-select').forEach(input => {
            input.addEventListener('change', (e) => {
                const path = e.target.closest('.setting-item').dataset.path;
                const value = e.target.value;
                
                this.settingsManager.setSetting(path, value);
            });
        });
    }
}
```

This comprehensive settings system provides flexible, validated, and synchronized configuration management for all aspects of the multi-dimensional Pong game, with real-time updates and persistent storage across multiple platforms.