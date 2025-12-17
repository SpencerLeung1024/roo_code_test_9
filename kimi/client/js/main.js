// Main game client application
class GameClient {
    constructor() {
        this.socket = null;
        this.playerId = null;
        this.gameState = null;
        this.currentPlayer = null;
        this.currentDimension = '2D';
        this.isHost = false;
        
        // Three.js components
        this.threeJSCanvas = null;
        this.dimensionRenderer = null;
        
        // Game loop
        this.gameLoop = null;
        
        // Input handlers
        this.inputHandlers = {
            keyboard: null,
            mouse: null,
            phone: null
        };
        
        // UI components
        this.ui = null;
        this.qrCodeGenerator = null;
        this.gameConfig = null;
        
        // Performance monitoring
        this.fps = 0;
        this.latency = 0;
        
        // Game state
        this.isGameRunning = false;
        
        this.init();
    }
    
    init() {
        this.setupSocket();
        this.setupThreeJS();
        this.setupGameLoop();
        this.setupInputHandlers();
        this.setupUI();
        this.setupGameConfig();
        this.setupEventListeners();
        this.showMainMenu();
        
        console.log('Game client initialized');
    }
    
    setupSocket() {
        this.socket = io();
        
        // Socket event listeners
        this.socket.on(EVENTS.GAME_JOINED, (data) => {
            this.handleGameJoined(data);
        });
        
        this.socket.on(EVENTS.PLAYER_JOINED, (data) => {
            this.ui.addPlayer(data.playerData);
        });
        
        this.socket.on(EVENTS.PLAYER_LEFT, (data) => {
            this.ui.removePlayer(data.playerId);
        });
        
        this.socket.on(EVENTS.GAME_STATE_UPDATE, (gameState) => {
            this.handleGameStateUpdate(gameState);
        });
        
        this.socket.on(EVENTS.SETTINGS_UPDATED, (settings) => {
            this.handleSettingsUpdated(settings);
        });
        
        this.socket.on(EVENTS.BALL_RESET, (data) => {
            this.handleBallReset(data);
        });
        
        this.socket.on(EVENTS.SCORE_UPDATE, (data) => {
            this.handleScoreUpdate(data);
        });
        
        this.socket.on(EVENTS.REQUEST_QR_CODE, (data) => {
            this.handleQRCodeRequest(data);
        });
        
        this.socket.on('pong', (timestamp) => {
            this.handlePong(timestamp);
        });
        
        this.socket.on('connect', () => {
            console.log('Connected to server');
            this.updateConnectionStatus('Connected');
        });
        
        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
            this.updateConnectionStatus('Disconnected');
            this.stopGame();
        });
    }
    
    setupThreeJS() {
        this.threeJSCanvas = new ThreeJSCanvas();
        this.dimensionRenderer = new DimensionRenderer(this.threeJSCanvas);
    }
    
    setupGameLoop() {
        this.gameLoop = new GameLoop(this);
    }
    
    setupInputHandlers() {
        this.inputHandlers.keyboard = new KeyboardInput();
        this.inputHandlers.mouse = new MouseInput();
        this.inputHandlers.phone = new PhoneInput();
    }
    
    setupUI() {
        this.ui = new GameUI();
        this.qrCodeGenerator = new QRCodeGenerator();
    }
    
    setupGameConfig() {
        this.gameConfig = new GameConfig(this);
    }
    
    setupEventListeners() {
        // Player selection
        document.querySelectorAll('.player-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.player-btn').forEach(b => b.classList.remove('selected'));
                e.target.classList.add('selected');
                this.currentPlayer = e.target.dataset.player;
            });
        });
        
        // Dimension selection
        document.querySelectorAll('.dimension-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.dimension-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentDimension = e.target.dataset.dimension;
            });
        });
        
        // Start game button
        document.getElementById('start-game-btn').addEventListener('click', () => {
            if (this.currentPlayer) {
                this.joinGame();
            } else {
                alert('Please select a player first!');
            }
        });
        
        // Settings button
        document.getElementById('settings-btn')?.addEventListener('click', () => {
            this.ui.showSettingsMenu();
        });
        
        // Settings button (in-game)
        document.getElementById('settings-btn-game')?.addEventListener('click', () => {
            this.ui.showSettingsMenu();
        });
        
        // Back to menu button
        document.getElementById('back-to-menu-btn')?.addEventListener('click', () => {
            this.stopGame();
            this.showMainMenu();
        });
        
        // Settings controls
        this.setupSettingsControls();
        
        // Input event listeners
        this.setupInputListeners();
        
        // QR code button
        document.getElementById('qr-code-btn')?.addEventListener('click', () => {
            this.requestQRCode();
        });
        
        // Pause/resume button
        document.getElementById('pause-btn')?.addEventListener('click', () => {
            this.togglePause();
        });
        
        // Settings tabs
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tabName = e.target.dataset.tab;
                this.switchSettingsTab(tabName);
            });
        });
    }
    
    setupSettingsControls() {
        // Range input updates
        const rangeInputs = [
            'ball-speed', 'paddle-speed', 'paddle-size', 'play-area-size',
            'computer-error', 'computer-max-speed', 'computer-reaction-time',
            'max-bounce-angle', 'interpolation-delay', 'winning-score'
        ];
        
        rangeInputs.forEach(id => {
            const input = document.getElementById(id);
            const display = document.getElementById(id + '-value');
            if (input && display) {
                input.addEventListener('input', (e) => {
                    display.textContent = e.target.value;
                });
            }
        });
        
        // Apply settings button
        document.getElementById('apply-settings-btn')?.addEventListener('click', () => {
            this.applySettings();
        });
        
        // Save/load preset buttons
        document.getElementById('save-preset-btn')?.addEventListener('click', () => {
            this.gameConfig.savePreset();
        });
        
        document.getElementById('load-preset-btn')?.addEventListener('click', () => {
            this.gameConfig.loadPreset();
        });
        
        // Back to game button
        document.getElementById('back-to-game-btn')?.addEventListener('click', () => {
            this.ui.showGameUI();
        });
    }
    
    setupInputListeners() {
        // Keyboard input
        document.addEventListener('keydown', (e) => {
            const input = this.inputHandlers.keyboard.handleKeyDown(e);
            if (input && this.currentPlayer) {
                input.playerId = this.currentPlayer;
                this.socket.emit(EVENTS.PLAYER_INPUT, input);
                this.gameLoop.applyInputLocally(input);
            }
        });
        
        document.addEventListener('keyup', (e) => {
            const input = this.inputHandlers.keyboard.handleKeyUp(e);
            if (input && this.currentPlayer) {
                input.playerId = this.currentPlayer;
                this.socket.emit(EVENTS.PLAYER_INPUT, input);
                this.gameLoop.applyInputLocally(input);
            }
        });
        
        // Mouse input
        const canvas = this.threeJSCanvas.canvas;
        if (canvas) {
            canvas.addEventListener('mousemove', (e) => {
                const input = this.inputHandlers.mouse.handleMouseMove(e, canvas);
                if (input && this.currentPlayer) {
                    input.playerId = this.currentPlayer;
                    this.socket.emit(EVENTS.PLAYER_INPUT, input);
                    this.gameLoop.applyInputLocally(input);
                }
            });
            
            canvas.addEventListener('click', () => {
                canvas.requestPointerLock();
            });
        }
        
        // Phone input (from QR code connection)
        this.socket.on(EVENTS.PHONE_INPUT, (inputData) => {
            this.inputHandlers.phone.handleInput(inputData);
            if (this.currentPlayer) {
                inputData.playerId = this.currentPlayer;
                this.gameLoop.applyInputLocally(inputData);
            }
        });
    }
    
    handleGameJoined(data) {
        this.playerId = data.playerId;
        this.gameState = data.gameState;
        this.isHost = data.players.length === 1;
        
        this.ui.updatePlayerList(data.players);
        this.ui.updateGameSettings(this.gameState.settings);
        
        console.log('Game joined:', {
            playerId: this.playerId,
            dimension: this.gameState.dimension,
            isHost: this.isHost
        });
        
        this.startGame();
    }
    
    handleGameStateUpdate(gameState) {
        // Update game state
        this.gameState = gameState;
        
        // Pass to game loop for interpolation
        this.gameLoop.handleServerStateUpdate(gameState);
        
        // Update UI
        this.ui.updateGameState(this.gameState);
        
        // Update performance info
        this.updatePerformanceInfo();
    }
    
    handleSettingsUpdated(settings) {
        if (this.gameState) {
            this.gameState.settings = settings;
            this.ui.updateSettingsDisplay(settings);
        }
    }
    
    handleBallReset(data) {
        console.log('Ball reset:', data);
        this.gameLoop.clearPendingInputs();
    }
    
    handleScoreUpdate(data) {
        console.log('Score update:', data);
        this.ui.updateScore(data.playerId, data.score);
    }
    
    handleQRCodeRequest(data) {
        const connectionURL = this.qrCodeGenerator.generateConnectionURL(
            data.serverAddress,
            data.playerId,
            data.gameId
        );
        
        this.qrCodeGenerator.show(connectionURL);
    }
    
    handlePong(timestamp) {
        this.latency = Date.now() - timestamp;
        const latencyElement = document.getElementById('latency-display');
        if (latencyElement) {
            latencyElement.textContent = `Latency: ${this.latency}ms`;
        }
    }
    
    switchSettingsTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
        
        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.add('hidden');
        });
        document.getElementById(`${tabName}-settings`).classList.remove('hidden');
    }
    
    updatePerformanceInfo() {
        const stats = this.gameLoop.getPerformanceStats();
        
        const serverUpdateElement = document.getElementById('server-update-rate');
        if (serverUpdateElement) {
            serverUpdateElement.textContent = stats.serverUpdateRate.toFixed(1);
        }
        
        const interpolationElement = document.getElementById('interpolation-delay');
        if (interpolationElement) {
            interpolationElement.textContent = stats.interpolationDelay;
        }
    }
    
    joinGame() {
        const playerData = {
            player: this.currentPlayer,
            dimension: this.currentDimension,
            isHost: this.isHost
        };
        
        this.socket.emit(EVENTS.JOIN_GAME, playerData);
    }
    
    startGame() {
        this.ui.showGameUI();
        this.isGameRunning = true;
        
        // Start game loop
        this.gameLoop.start();
        
        // Start ping for latency measurement
        this.startPing();
        
        console.log('Game started');
    }
    
    stopGame() {
        this.isGameRunning = false;
        this.gameLoop.stop();
        this.threeJSCanvas.stopAnimationLoop();
        console.log('Game stopped');
    }
    
    startPing() {
        setInterval(() => {
            this.lastPingTime = Date.now();
            this.socket.emit('ping', this.lastPingTime);
        }, 2000);
    }
    
    applySettings() {
        const newSettings = this.gameConfig.getSettingsFromUI();
        this.socket.emit(EVENTS.UPDATE_SETTINGS, newSettings);
    }
    
    requestQRCode() {
        if (!this.isHost) {
            alert('Only the host can generate QR codes');
            return;
        }
        
        const serverAddress = window.location.host;
        this.socket.emit(EVENTS.REQUEST_QR_CODE, {
            serverAddress: serverAddress,
            playerId: this.currentPlayer,
            gameId: this.playerId
        });
    }
    
    togglePause() {
        if (!this.gameState) return;
        
        if (this.gameState.gamePhase === 'playing') {
            this.socket.emit('pauseGame');
        } else if (this.gameState.gamePhase === 'paused') {
            this.socket.emit('resumeGame');
        }
    }
    
    updateConnectionStatus(status) {
        const statusElement = document.getElementById('connection-status');
        if (statusElement) {
            statusElement.textContent = `Server: ${status}`;
            statusElement.className = `connection-status ${status.toLowerCase()}`;
        }
    }
    
    showMainMenu() {
        this.ui.showMainMenu();
    }
    
    // Getters for external access
    getSocket() {
        return this.socket;
    }
    
    getGameState() {
        return this.gameState;
    }
    
    getPlayerId() {
        return this.playerId;
    }
    
    getFPS() {
        return this.fps;
    }
    
    getLatency() {
        return this.latency;
    }
}

// Initialize game client when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.gameClient = new GameClient();
});