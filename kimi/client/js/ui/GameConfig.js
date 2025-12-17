/**
 * Game Configuration Management
 * Handles game settings, presets, and configuration UI
 */
class GameConfig {
    constructor() {
        this.settings = {
            // Game settings
            ballSpeed: 0.02,
            paddleSpeed: 0.05,
            paddleSize: 0.3,
            playAreaSize: 2.0,
            maxBounceAngle: 1.0,
            
            // Computer settings
            computerError: 0.1,
            computerMaxSpeed: 0.03,
            computerReactionTime: 0.5,
            
            // Advanced settings
            interpolationDelay: 100,
            clientPrediction: true,
            serverReconciliation: true,
            winningScore: 10
        };
        
        this.presets = this.loadPresets();
        this.currentPreset = 'default';
    }

    /**
     * Initialize the configuration UI
     */
    init() {
        this.bindEvents();
        this.updateUI();
    }

    /**
     * Bind UI events for settings controls
     */
    bindEvents() {
        // Game settings
        document.getElementById('ball-speed')?.addEventListener('input', (e) => {
            this.settings.ballSpeed = parseFloat(e.target.value);
            document.getElementById('ball-speed-value').textContent = e.target.value;
        });

        document.getElementById('paddle-speed')?.addEventListener('input', (e) => {
            this.settings.paddleSpeed = parseFloat(e.target.value);
            document.getElementById('paddle-speed-value').textContent = e.target.value;
        });

        document.getElementById('paddle-size')?.addEventListener('input', (e) => {
            this.settings.paddleSize = parseFloat(e.target.value);
            document.getElementById('paddle-size-value').textContent = e.target.value;
        });

        document.getElementById('play-area-size')?.addEventListener('input', (e) => {
            this.settings.playAreaSize = parseFloat(e.target.value);
            document.getElementById('play-area-size-value').textContent = e.target.value;
        });

        document.getElementById('max-bounce-angle')?.addEventListener('input', (e) => {
            this.settings.maxBounceAngle = parseFloat(e.target.value);
            document.getElementById('max-bounce-angle-value').textContent = e.target.value;
        });

        // Computer settings
        document.getElementById('computer-error')?.addEventListener('input', (e) => {
            this.settings.computerError = parseFloat(e.target.value);
            document.getElementById('computer-error-value').textContent = e.target.value;
        });

        document.getElementById('computer-max-speed')?.addEventListener('input', (e) => {
            this.settings.computerMaxSpeed = parseFloat(e.target.value);
            document.getElementById('computer-max-speed-value').textContent = e.target.value;
        });

        document.getElementById('computer-reaction-time')?.addEventListener('input', (e) => {
            this.settings.computerReactionTime = parseFloat(e.target.value);
            document.getElementById('computer-reaction-time-value').textContent = e.target.value;
        });

        // Advanced settings
        document.getElementById('interpolation-delay')?.addEventListener('input', (e) => {
            this.settings.interpolationDelay = parseInt(e.target.value);
            document.getElementById('interpolation-delay-value').textContent = e.target.value;
        });

        document.getElementById('client-prediction')?.addEventListener('change', (e) => {
            this.settings.clientPrediction = e.target.checked;
        });

        document.getElementById('server-reconciliation')?.addEventListener('change', (e) => {
            this.settings.serverReconciliation = e.target.checked;
        });

        document.getElementById('winning-score')?.addEventListener('input', (e) => {
            this.settings.winningScore = parseInt(e.target.value);
            document.getElementById('winning-score-value').textContent = e.target.value;
        });

        // Apply settings button
        document.getElementById('apply-settings-btn')?.addEventListener('click', () => {
            this.applySettings();
        });

        // Save/load preset buttons
        document.getElementById('save-preset-btn')?.addEventListener('click', () => {
            this.savePreset();
        });

        document.getElementById('load-preset-btn')?.addEventListener('click', () => {
            this.loadPreset();
        });
    }

    /**
     * Update UI to reflect current settings
     */
    updateUI() {
        // Game settings
        const ballSpeedSlider = document.getElementById('ball-speed');
        if (ballSpeedSlider) {
            ballSpeedSlider.value = this.settings.ballSpeed;
            document.getElementById('ball-speed-value').textContent = this.settings.ballSpeed;
        }

        const paddleSpeedSlider = document.getElementById('paddle-speed');
        if (paddleSpeedSlider) {
            paddleSpeedSlider.value = this.settings.paddleSpeed;
            document.getElementById('paddle-speed-value').textContent = this.settings.paddleSpeed;
        }

        const paddleSizeSlider = document.getElementById('paddle-size');
        if (paddleSizeSlider) {
            paddleSizeSlider.value = this.settings.paddleSize;
            document.getElementById('paddle-size-value').textContent = this.settings.paddleSize;
        }

        const playAreaSizeSlider = document.getElementById('play-area-size');
        if (playAreaSizeSlider) {
            playAreaSizeSlider.value = this.settings.playAreaSize;
            document.getElementById('play-area-size-value').textContent = this.settings.playAreaSize;
        }

        const maxBounceAngleSlider = document.getElementById('max-bounce-angle');
        if (maxBounceAngleSlider) {
            maxBounceAngleSlider.value = this.settings.maxBounceAngle;
            document.getElementById('max-bounce-angle-value').textContent = this.settings.maxBounceAngle;
        }

        // Computer settings
        const computerErrorSlider = document.getElementById('computer-error');
        if (computerErrorSlider) {
            computerErrorSlider.value = this.settings.computerError;
            document.getElementById('computer-error-value').textContent = this.settings.computerError;
        }

        const computerMaxSpeedSlider = document.getElementById('computer-max-speed');
        if (computerMaxSpeedSlider) {
            computerMaxSpeedSlider.value = this.settings.computerMaxSpeed;
            document.getElementById('computer-max-speed-value').textContent = this.settings.computerMaxSpeed;
        }

        const computerReactionTimeSlider = document.getElementById('computer-reaction-time');
        if (computerReactionTimeSlider) {
            computerReactionTimeSlider.value = this.settings.computerReactionTime;
            document.getElementById('computer-reaction-time-value').textContent = this.settings.computerReactionTime;
        }

        // Advanced settings
        const interpolationDelaySlider = document.getElementById('interpolation-delay');
        if (interpolationDelaySlider) {
            interpolationDelaySlider.value = this.settings.interpolationDelay;
            document.getElementById('interpolation-delay-value').textContent = this.settings.interpolationDelay;
        }

        const clientPredictionCheckbox = document.getElementById('client-prediction');
        if (clientPredictionCheckbox) {
            clientPredictionCheckbox.checked = this.settings.clientPrediction;
        }

        const serverReconciliationCheckbox = document.getElementById('server-reconciliation');
        if (serverReconciliationCheckbox) {
            serverReconciliationCheckbox.checked = this.settings.serverReconciliation;
        }

        const winningScoreSlider = document.getElementById('winning-score');
        if (winningScoreSlider) {
            winningScoreSlider.value = this.settings.winningScore;
            document.getElementById('winning-score-value').textContent = this.settings.winningScore;
        }
    }

    /**
     * Apply current settings to the game
     */
    applySettings() {
        // Emit settings update event
        if (window.gameClient && window.gameClient.getSocket()) {
            window.gameClient.getSocket().emit(EVENTS.UPDATE_SETTINGS, this.settings);
        }
        
        // Show confirmation
        this.showMessage('Settings applied successfully!');
    }

    /**
     * Save current settings as a preset
     */
    savePreset() {
        const name = prompt('Enter preset name:');
        if (name) {
            this.presets[name] = { ...this.settings };
            localStorage.setItem('pong-presets', JSON.stringify(this.presets));
            this.showMessage(`Preset "${name}" saved!`);
        }
    }

    /**
     * Load a saved preset
     */
    loadPreset() {
        const presetNames = Object.keys(this.presets);
        if (presetNames.length === 0) {
            this.showMessage('No saved presets found.');
            return;
        }

        const name = prompt(`Select preset:\n${presetNames.join('\n')}`);
        if (name && this.presets[name]) {
            this.settings = { ...this.presets[name] };
            this.currentPreset = name;
            this.updateUI();
            this.showMessage(`Preset "${name}" loaded!`);
        }
    }

    /**
     * Load presets from localStorage
     */
    loadPresets() {
        try {
            const saved = localStorage.getItem('pong-presets');
            return saved ? JSON.parse(saved) : {};
        } catch (error) {
            console.error('Failed to load presets:', error);
            return {};
        }
    }

    /**
     * Get current settings
     */
    getSettings() {
        return { ...this.settings };
    }

    /**
     * Update settings from external source
     */
    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };
        this.updateUI();
    }

    /**
     * Show a message to the user
     */
    showMessage(message) {
        // Create a temporary message element
        const messageEl = document.createElement('div');
        messageEl.className = 'config-message';
        messageEl.textContent = message;
        messageEl.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #4CAF50;
            color: white;
            padding: 10px 20px;
            border-radius: 5px;
            z-index: 10000;
            font-family: Arial, sans-serif;
        `;
        
        document.body.appendChild(messageEl);
        
        // Remove after 3 seconds
        setTimeout(() => {
            document.body.removeChild(messageEl);
        }, 3000);
    }
}

// Export for use in main.js
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameConfig;
}