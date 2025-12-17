// Main entry point for the 2D and 3D Pong client application
class GameClient {
    constructor() {
        // Core components
        this.socket = null;
        this.game = null;
        this.renderer = null;
        this.input = null;
        this.network = null;
        
        // Application state
        this.appState = {
            initialized: false,
            connected: false,
            gameActive: false,
            currentDimension: '2D',
            currentPlayer: 'P1',
            settings: { ...GAME_CONSTANTS.DEFAULT_SETTINGS }
        };
        
        // Performance tracking
        this.performance = {
            frameCount: 0,
            lastFrameTime: 0,
            fps: 0,
            fpsUpdateInterval: 1000,
            lastFpsUpdate: 0
        };
        
        // UI elements
        this.ui = {
            startButton: null,
            pauseButton: null,
            resetButton: null,
            phoneButton: null,
            dimensionSelect: null,
            playerSelect: null,
            ballSpeedSlider: null,
            paddleSpeedSlider: null,
            maxScoreSlider: null,
            statusIndicator: null,
            statusText: null,
            latencyDisplay: null,
            playerCountDisplay: null,
            scoreDisplay: {},
            overlays: {}
        };
        
        this.init();
    }
    
    async init() {
        try {
            console.log('Initializing 2D Pong client...');
            
            // Initialize UI elements
            this.initializeUI();
            
            // Initialize network connection
            await this.initializeNetwork();
            
            // Initialize game logic
            this.initializeGame();
            
            // Initialize renderer
            this.initializeRenderer();
            
            // Initialize input handler
            this.initializeInput();
            
            // Set up event listeners
            this.setupEventListeners();
            
            // Start the game loop
            this.startGameLoop();
            
            this.appState.initialized = true;
            console.log('2D Pong client initialized successfully');
            
        } catch (error) {
            console.error('Failed to initialize client:', error);
            this.showError('Initialization failed: ' + error.message);
        }
    }
    
    initializeUI() {
        // Cache UI elements
        this.ui.startButton = document.getElementById('startButton');
        this.ui.pauseButton = document.getElementById('pauseButton');
        this.ui.resetButton = document.getElementById('resetButton');
        this.ui.phoneButton = document.getElementById('phoneButton');
        this.ui.dimensionSelect = document.getElementById('dimensionSelect');
        this.ui.playerSelect = document.getElementById('playerSelect');
        this.ui.ballSpeedSlider = document.getElementById('ballSpeed');
        this.ui.paddleSpeedSlider = document.getElementById('paddleSpeed');
        this.ui.maxScoreSlider = document.getElementById('maxScore');
        this.ui.statusIndicator = document.getElementById('statusIndicator');
        this.ui.statusText = document.getElementById('statusText');
        this.ui.latencyDisplay = document.getElementById('latencyDisplay');
        this.ui.playerCountDisplay = document.getElementById('playerCountDisplay');
        
        // Score displays
        for (let i = 1; i <= 4; i++) {
            this.ui.scoreDisplay[`P${i}`] = document.getElementById(`scoreP${i}`);
        }
        
        // Overlays
        this.ui.overlays.waiting = document.getElementById('waitingOverlay');
        this.ui.overlays.gameOver = document.getElementById('gameOverOverlay');
        
        // Slider value displays
        this.updateSliderValues();
    }
    
    async initializeNetwork() {
        this.network = new Network();
        this.socket = this.network.getSocket();
        
        // Set up network event listeners
        this.setupNetworkEventListeners();
        
        // Wait for connection
        return new Promise((resolve) => {
            this.network.on('connected', () => {
                this.appState.connected = true;
                this.updateConnectionStatus('connected');
                resolve();
            });
        });
    }
    
    initializeGame() {
        this.game = new Game();
        
        // Set up game event listeners
        this.setupGameEventListeners();
    }
    
    initializeRenderer() {
        this.renderer = new Renderer('gameCanvas');
        
        // Set up renderer event listeners
        this.setupRendererEventListeners();
    }
    
    initializeInput() {
        this.input = new Input();
        
        // Set up input event listeners
        this.setupInputEventListeners();
    }
    
    setupEventListeners() {
        // UI event listeners
        this.ui.startButton.addEventListener('click', () => this.handleStartGame());
        this.ui.pauseButton.addEventListener('click', () => this.handlePauseGame());
        this.ui.resetButton.addEventListener('click', () => this.handleResetGame());
        this.ui.phoneButton.addEventListener('click', () => this.handlePhoneConnection());
        
        // Settings listeners
        this.ui.dimensionSelect.addEventListener('change', (e) => this.handleDimensionChange(e));
        this.ui.playerSelect.addEventListener('change', (e) => this.handlePlayerChange(e));
        
        // Slider listeners
        this.ui.ballSpeedSlider.addEventListener('input', (e) => this.handleBallSpeedChange(e));
        this.ui.paddleSpeedSlider.addEventListener('input', (e) => this.handlePaddleSpeedChange(e));
        this.ui.maxScoreSlider.addEventListener('input', (e) => this.handleMaxScoreChange(e));
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboardShortcuts(e));
        
        // Window resize
        window.addEventListener('resize', () => this.handleWindowResize());
        
        // Got it button
        const gotItButton = document.getElementById('gotItButton');
        if (gotItButton) {
            gotItButton.addEventListener('click', () => {
                this.ui.overlays.waiting.classList.remove('active');
            });
        }
    }
    
    setupNetworkEventListeners() {
        this.network.on('connected', (data) => {
            console.log('Connected to server:', data);
            this.updateConnectionStatus('connected');
        });
        
        this.network.on('disconnected', (data) => {
            console.log('Disconnected from server:', data);
            this.appState.connected = false;
            this.updateConnectionStatus('disconnected');
        });
        
        this.network.on('connectionError', (data) => {
            console.error('Connection error:', data);
            this.updateConnectionStatus('error');
        });
        
        this.network.on('reconnecting', (data) => {
            console.log('Reconnecting...', data);
            this.updateConnectionStatus('reconnecting');
        });
        
        this.network.on('pong', (data) => {
            this.updateLatency(data.latency);
        });
        
        // Game events from server
        this.network.on('gameState', (data) => {
            if (this.game) {
                this.game.updateFromServer(data);
            }
        });
        
        this.network.on('playerJoined', (data) => {
            console.log('Player joined:', data);
            this.updatePlayerCount();
        });
        
        this.network.on('playerLeft', (data) => {
            console.log('Player left:', data);
            this.updatePlayerCount();
        });
        
        this.network.on('gameStarted', (data) => {
            console.log('Game started by server:', data);
            this.appState.gameActive = true;
            this.updateGameUI();
        });
        
        this.network.on('gameEnded', (data) => {
            console.log('Game ended:', data);
            this.appState.gameActive = false;
            this.showGameOver(data);
        });
    }
    
    setupGameEventListeners() {
        this.game.on('gameStarted', (data) => {
            console.log('Game started locally:', data);
            this.appState.gameActive = true;
            this.updateGameUI();
        });
        
        this.game.on('gameUpdated', (data) => {
            this.updateScoreDisplay(data.score);
        });
        
        this.game.on('gamePaused', (data) => {
            console.log('Game paused:', data);
            this.updateGameUI();
        });
        
        this.game.on('gameResumed', (data) => {
            console.log('Game resumed:', data);
            this.updateGameUI();
        });
        
        this.game.on('gameEnded', (data) => {
            console.log('Game ended locally:', data);
            this.appState.gameActive = false;
            this.showGameOver(data);
        });
        
        this.game.on('playerMove', (data) => {
            if (this.network && this.network.isConnected()) {
                this.network.sendPlayerMove(data);
            }
        });
        
        this.game.on('syncRequest', (data) => {
            if (this.network && this.network.isConnected()) {
                // Send game state to server for synchronization
                this.network.sendGameSettings(data.state.settings);
            }
        });
    }
    
    setupRendererEventListeners() {
        // Renderer-specific events can be handled here
        console.log('Renderer event listeners set up');
    }
    
    setupInputEventListeners() {
        this.input.on('move', (data) => {
            if (this.game && this.appState.gameActive) {
                this.game.handleInput(data);
            }
        });
        
        this.input.on('keyPress', (data) => {
            // Handle special key presses
            if (data.key === ' ') {
                this.handlePauseGame();
            } else if (data.key === 'escape') {
                this.handleLeaveGame();
            }
        });
        
        this.input.on('phoneConnected', (data) => {
            console.log('Phone connected:', data);
            this.updatePhoneButton(true);
        });
        
        this.input.on('phoneDisconnected', (data) => {
            console.log('Phone disconnected:', data);
            this.updatePhoneButton(false);
        });
    }
    
    startGameLoop() {
        const gameLoop = (currentTime) => {
            // Update performance metrics
            this.updatePerformance(currentTime);
            
            // Update game logic
            this.update(currentTime);
            
            // Render the game
            this.render();
            
            // Continue the loop
            requestAnimationFrame(gameLoop);
        };
        
        gameLoop(0);
    }
    
    update(currentTime) {
        if (!this.appState.initialized) return;
        
        // Update input
        if (this.input) {
            this.input.update();
        }
        
        // Update game logic
        if (this.game && this.appState.gameActive) {
            this.game.update(currentTime);
        }
    }
    
    render() {
        if (!this.appState.initialized) return;
        
        // Render the game
        if (this.renderer && this.game) {
            const gameState = this.game.getState();
            this.renderer.render(gameState);
        }
    }
    
    updatePerformance(currentTime) {
        this.performance.frameCount++;
        
        if (currentTime - this.performance.lastFpsUpdate >= this.performance.fpsUpdateInterval) {
            this.performance.fps = this.performance.frameCount;
            this.performance.frameCount = 0;
            this.performance.lastFpsUpdate = currentTime;
            
            // Update FPS display if needed
            this.updateFPSDisplay();
        }
        
        this.performance.lastFrameTime = currentTime;
    }
    
    // UI Event Handlers
    handleStartGame() {
        if (!this.appState.connected) {
            this.showError('Not connected to server');
            return;
        }
        
        const dimension = this.ui.dimensionSelect.value;
        const player = this.ui.playerSelect.value;
        
        // Send player join to server
        this.network.sendPlayerJoin({ dimension, player });
        
        // Start local game
        this.game.start(dimension, player);
        
        this.appState.currentDimension = dimension;
        this.appState.currentPlayer = player;
        
        // Hide waiting overlay
        this.ui.overlays.waiting.classList.remove('active');
    }
    
    handlePauseGame() {
        if (!this.appState.gameActive) return;
        
        if (this.game) {
            if (this.game.gameState === GAME_CONSTANTS.GAME_STATES.PLAYING) {
                this.game.pause();
                this.network.sendPauseGame();
            } else if (this.game.gameState === GAME_CONSTANTS.GAME_STATES.PAUSED) {
                this.game.resume();
                this.network.sendResumeGame();
            }
        }
    }
    
    handleResetGame() {
        if (this.game) {
            this.game.reset();
        }
        
        this.appState.gameActive = false;
        this.updateGameUI();
        
        // Show waiting overlay
        this.ui.overlays.waiting.classList.add('active');
        this.ui.overlays.gameOver.classList.remove('active');
    }
    
    handlePhoneConnection() {
        if (this.input) {
            if (this.input.phone.connected) {
                this.input.disconnectPhone();
            } else {
                this.input.connectPhone();
            }
        }
    }
    
    handleDimensionChange(event) {
        const dimension = event.target.value;
        if (this.game) {
            this.game.setDimension(dimension);
        }
        if (this.input) {
            this.input.setDimension(dimension);
        }
        if (this.renderer) {
            this.renderer.setDimension(dimension);
        }
        this.appState.currentDimension = dimension;
        
        // Update UI for 3D mode
        this.updateUIForDimension(dimension);
    }
    
    updateUIForDimension(dimension) {
        // Update player selection options based on dimension
        const playerSelect = this.ui.playerSelect;
        playerSelect.innerHTML = '';
        
        if (dimension === '2D') {
            playerSelect.innerHTML = `
                <option value="P1">Player 1 (Left)</option>
                <option value="P2">Player 2 (Right)</option>
                <option value="P3">Player 3 (Bottom)</option>
                <option value="P4">Player 4 (Top)</option>
            `;
        } else if (dimension === '3D') {
            playerSelect.innerHTML = `
                <option value="P1">Player 1 (Left)</option>
                <option value="P2">Player 2 (Right)</option>
                <option value="P3">Player 3 (Bottom)</option>
                <option value="P4">Player 4 (Top)</option>
                <option value="P5">Player 5 (Back)</option>
                <option value="P6">Player 6 (Front)</option>
            `;
        }
        
        // Update controls display
        this.updateControlsDisplay(dimension);
    }
    
    updateControlsDisplay(dimension) {
        const controlsUI = document.querySelector('#controlsUI .control-item');
        if (controlsUI) {
            if (dimension === '3D') {
                // Update for 3D controls
                controlsUI.innerHTML = `
                    <div class="control-item">
                        <span class="control-key">A</span> Move Left (X)
                    </div>
                    <div class="control-item">
                        <span class="control-key">D</span> Move Right (X)
                    </div>
                    <div class="control-item">
                        <span class="control-key">W</span> Move Up (Y)
                    </div>
                    <div class="control-item">
                        <span class="control-key">S</span> Move Down (Y)
                    </div>
                    <div class="control-item">
                        <span class="control-key">Mouse</span> Position Control (X/Y)
                    </div>
                    <div class="control-item">
                        <span class="control-key">Mouse Wheel</span> Zoom (3D)
                    </div>
                    <div class="control-item">
                        <span class="control-key">Mouse Drag</span> Rotate Camera (3D)
                    </div>
                    <div class="control-item">
                        <span class="control-key">Double Click</span> Toggle Auto-Rotate (3D)
                    </div>
                    <div class="control-item">
                        <span class="control-key">Space</span> Pause/Resume
                    </div>
                    <div class="control-item">
                        <span class="control-key">ESC</span> Leave Game
                    </div>
                `;
            }
        }
    }
    
    handlePlayerChange(event) {
        const player = event.target.value;
        if (this.game) {
            this.game.setPlayer(player);
        }
        this.appState.currentPlayer = player;
    }
    
    handleBallSpeedChange(event) {
        const speed = parseInt(event.target.value);
        this.appState.settings.pointSpeed = speed;
        document.getElementById('ballSpeedValue').textContent = speed;
        
        if (this.game) {
            this.game.updateSettings({ pointSpeed: speed });
        }
    }
    
    handlePaddleSpeedChange(event) {
        const speed = parseInt(event.target.value);
        this.appState.settings.paddleSpeed = speed;
        document.getElementById('paddleSpeedValue').textContent = speed;
        
        if (this.game) {
            this.game.updateSettings({ paddleSpeed: speed });
        }
    }
    
    handleMaxScoreChange(event) {
        const score = parseInt(event.target.value);
        this.appState.settings.maxScore = score;
        document.getElementById('maxScoreValue').textContent = score;
        
        if (this.game) {
            this.game.updateSettings({ maxScore: score });
        }
    }
    
    handleKeyboardShortcuts(event) {
        // Handle global keyboard shortcuts
        switch (event.key.toLowerCase()) {
            case 'f11':
                event.preventDefault();
                this.toggleFullscreen();
                break;
        }
    }
    
    handleWindowResize() {
        // Handle window resize if needed
        console.log('Window resized');
    }
    
    handleLeaveGame() {
        if (this.network && this.network.isConnected()) {
            this.network.sendLeaveGame();
        }
        
        this.handleResetGame();
    }
    
    // UI Update Methods
    updateConnectionStatus(status) {
        const indicator = this.ui.statusIndicator;
        const text = this.ui.statusText;
        
        indicator.className = 'status-indicator';
        
        switch (status) {
            case 'connected':
                indicator.classList.add('connected');
                text.textContent = 'Connected';
                break;
            case 'connecting':
                indicator.classList.add('connecting');
                text.textContent = 'Connecting...';
                break;
            case 'reconnecting':
                indicator.classList.add('connecting');
                text.textContent = 'Reconnecting...';
                break;
            case 'disconnected':
                indicator.classList.add('disconnected');
                text.textContent = 'Disconnected';
                break;
            case 'error':
                indicator.classList.add('disconnected');
                text.textContent = 'Connection Error';
                break;
        }
    }
    
    updateLatency(latency) {
        if (this.ui.latencyDisplay) {
            this.ui.latencyDisplay.textContent = latency;
        }
    }
    
    updatePlayerCount() {
        // This would be updated based on actual player data from server
        if (this.ui.playerCountDisplay) {
            this.ui.playerCountDisplay.textContent = '1'; // Placeholder
        }
    }
    
    updateScoreDisplay(score) {
        if (!score) return;
        
        Object.keys(score).forEach(playerId => {
            const scoreElement = this.ui.scoreDisplay[playerId];
            if (scoreElement) {
                scoreElement.textContent = score[playerId];
            }
        });
    }
    
    updateGameUI() {
        const isGameActive = this.appState.gameActive;
        const isPaused = this.game && this.game.gameState === GAME_CONSTANTS.GAME_STATES.PAUSED;
        
        // Update button states
        this.ui.startButton.disabled = isGameActive;
        this.ui.pauseButton.disabled = !isGameActive;
        this.ui.pauseButton.textContent = isPaused ? 'Resume' : 'Pause';
        
        // Update settings availability
        this.ui.dimensionSelect.disabled = isGameActive;
        this.ui.playerSelect.disabled = isGameActive;
    }
    
    updatePhoneButton(connected) {
        if (this.ui.phoneButton) {
            this.ui.phoneButton.textContent = connected ? 'Disconnect Phone' : 'Connect Phone';
            this.ui.phoneButton.classList.toggle('secondary', connected);
        }
    }
    
    updateSliderValues() {
        document.getElementById('ballSpeedValue').textContent = this.ui.ballSpeedSlider.value;
        document.getElementById('paddleSpeedValue').textContent = this.ui.paddleSpeedSlider.value;
        document.getElementById('maxScoreValue').textContent = this.ui.maxScoreSlider.value;
    }
    
    updateFPSDisplay() {
        // Could display FPS in debug mode
        console.log(`FPS: ${this.performance.fps}`);
    }
    
    showGameOver(data) {
        const overlay = this.ui.overlays.gameOver;
        const message = document.getElementById('gameOverMessage');
        
        if (message) {
            message.textContent = `Game Over! ${data.winner ? data.winner + ' Wins!' : 'Draw!'}`;
        }
        
        overlay.classList.add('active');
    }
    
    showError(message) {
        console.error(message);
        // Could show a toast notification or error dialog
        alert(message); // Simple error display for now
    }
    
    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    }
    
    // Cleanup
    dispose() {
        if (this.input) {
            this.input.dispose();
        }
        
        if (this.network) {
            this.network.dispose();
        }
        
        if (this.renderer) {
            this.renderer.dispose();
        }
        
        console.log('Game client disposed');
    }
}

// Initialize the game client when the page loads
window.addEventListener('DOMContentLoaded', () => {
    window.gameClient = new GameClient();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.gameClient) {
        window.gameClient.dispose();
    }
});