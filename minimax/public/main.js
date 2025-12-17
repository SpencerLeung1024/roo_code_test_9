class PongApp {
    constructor() {
        this.currentScreen = 'mainMenu';
        this.game = null;
        this.currentGame = null;
        this.currentPlayer = null;
        this.socket = window.socketManager;
        
        this.setupSocketHandlers();
        this.setupEventListeners();
        this.showScreen('mainMenu');
        
        // Initialize input state
        this.inputState = {
            keyboard: {},
            mouse: { x: 0, y: 0 }
        };
    }

    setupSocketHandlers() {
        // Connection handlers
        this.socket.onConnectionChange = (isConnected) => {
            if (!isConnected) {
                this.showError('Connection lost. Attempting to reconnect...');
            }
        };

        // Game creation
        this.socket.onGameCreated = (data) => {
            this.currentGame = data.game;
            this.currentPlayer = data.player;
            
            // Update UI
            document.getElementById('currentGameId').textContent = data.gameId;
            document.getElementById('currentDimension').textContent = this.currentGame.dimension;
            document.getElementById('gameIdDisplay').textContent = data.gameId;
            document.getElementById('dimensionDisplay').textContent = this.currentGame.dimension;
            
            this.updatePlayersList();
            this.showScreen('gameLobbyScreen');
        };

        // Game started
        this.socket.onGameStarted = (data) => {
            this.currentGame = data.game;
            this.showScreen('gameScreen');
            
            // Wait for screen to be visible before initializing game
            setTimeout(() => {
                if (!this.game) {
                    this.game = new PongGame('gameCanvas', this.currentGame.dimension);
                    this.game.setLocalPlayer(this.currentPlayer.id);
                }
                this.game.updateGameState(data.game);
                document.getElementById('keyboardControls').textContent = this.game.getKeyboardControls();
                
                // Resize canvas to fit screen
                const canvas = document.getElementById('gameCanvas');
                if (canvas) {
                    const container = canvas.parentElement;
                    const rect = container.getBoundingClientRect();
                    canvas.width = rect.width - 40; // Account for padding
                    canvas.height = rect.height - 40;
                    if (this.game.resizeCanvas) {
                        this.game.resizeCanvas(canvas.width, canvas.height);
                    }
                }
                
                this.game.start();
            }, 100);
        };

        // Player events
        this.socket.onPlayerJoined = (data) => {
            this.currentGame = data.game;
            if (data.player.id === this.socket.getSocketId()) {
                // This is us joining the game
                this.currentPlayer = data.player;
                document.getElementById('currentGameId').textContent = this.currentGame.id;
                document.getElementById('currentDimension').textContent = this.currentGame.dimension;
                document.getElementById('gameIdDisplay').textContent = this.currentGame.id;
                document.getElementById('dimensionDisplay').textContent = this.currentGame.dimension;
                this.showScreen('gameLobbyScreen');
            }
            this.updatePlayersList();
        };

        this.socket.onPlayerLeft = (data) => {
            this.currentGame = data.game;
            this.updatePlayersList();
        };

        this.socket.onPlayerUpdate = (data) => {
            if (this.game && this.currentGame) {
                // Update player position in game
                const playerIndex = this.currentGame.players.findIndex(p => p.id === data.playerId);
                if (playerIndex !== -1) {
                    this.currentGame.players[playerIndex].position = data.position;
                    this.game.updateGameState(this.currentGame);
                }
            }
        };

        // QR Code
        this.socket.onQrCode = (data) => {
            this.displayQRCode(data.code);
        };

        // Phone connection
        this.socket.onPhoneConnected = (data) => {
            console.log('Phone connected for player:', data.player.name);
        };

        // Error handling
        this.socket.onError = (data) => {
            this.showError(data.message);
        };
    }

    setupEventListeners() {
        // Main menu
        document.getElementById('createGameBtn').addEventListener('click', () => {
            this.showScreen('createGameScreen');
        });

        document.getElementById('joinGameBtn').addEventListener('click', () => {
            this.showScreen('joinGameScreen');
        });

        document.getElementById('howToPlayBtn').addEventListener('click', () => {
            this.showScreen('howToPlayScreen');
        });

        // Game creation
        document.getElementById('createBtn').addEventListener('click', () => {
            this.createGame();
        });

        document.getElementById('backToMenu1').addEventListener('click', () => {
            this.showScreen('mainMenu');
        });

        // Game lobby
        document.getElementById('startGameBtn').addEventListener('click', () => {
            this.startGame();
        });

        document.getElementById('backToMenu2').addEventListener('click', () => {
            this.leaveGame();
        });

        // Join game
        document.getElementById('joinBtn').addEventListener('click', () => {
            this.joinGame();
        });

        document.getElementById('backToMenu3').addEventListener('click', () => {
            this.showScreen('mainMenu');
        });

        // Game controls
        document.getElementById('pauseBtn').addEventListener('click', () => {
            this.pauseGame();
        });

        document.getElementById('resumeBtn').addEventListener('click', () => {
            this.resumeGame();
        });

        document.getElementById('backToMenu4').addEventListener('click', () => {
            this.leaveGame();
        });

        // How to play
        document.getElementById('backToMenu5').addEventListener('click', () => {
            this.showScreen('mainMenu');
        });

        // Settings sliders
        this.setupSettingsSliders();
        
        // Input event listeners
        this.setupInputListeners();
    }
    
    setupInputListeners() {
        // Keyboard events
        document.addEventListener('keydown', (e) => {
            this.inputState.keyboard[e.code] = true;
        });

        document.addEventListener('keyup', (e) => {
            this.inputState.keyboard[e.code] = false;
        });

        // Mouse events
        document.addEventListener('mousemove', (e) => {
            const canvas = document.getElementById('gameCanvas');
            if (canvas) {
                const rect = canvas.getBoundingClientRect();
                this.inputState.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                this.inputState.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            }
        });
    }

    setupSettingsSliders() {
        const sliders = [
            { id: 'ballSpeed', displayId: 'ballSpeedValue', suffix: '' },
            { id: 'paddleSpeed', displayId: 'paddleSpeedValue', suffix: '' },
            { id: 'paddleSize', displayId: 'paddleSizeValue', suffix: '' },
            { id: 'maxBounceAngle', displayId: 'maxBounceAngleValue', suffix: '°' }
        ];

        sliders.forEach(slider => {
            const element = document.getElementById(slider.id);
            const display = document.getElementById(slider.displayId);
            
            if (element && display) {
                // Update display on slider change
                element.addEventListener('input', () => {
                    display.textContent = element.value + slider.suffix;
                });
                
                // Set initial value
                display.textContent = element.value + slider.suffix;
            }
        });
    }

    showScreen(screenId) {
        // Hide all screens
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });

        // Show target screen
        const targetScreen = document.getElementById(screenId);
        if (targetScreen) {
            targetScreen.classList.add('active');
            this.currentScreen = screenId;
        }
    }

    createGame() {
        const playerName = document.getElementById('playerName').value.trim();
        const dimension = parseInt(document.getElementById('dimension').value);
        
        if (!playerName) {
            this.showError('Please enter a player name');
            return;
        }

        if (!this.socket.getConnectionStatus()) {
            this.showError('Not connected to server');
            return;
        }

        const settings = {
            ballSpeed: parseInt(document.getElementById('ballSpeed').value),
            paddleSpeed: parseInt(document.getElementById('paddleSpeed').value),
            paddleSize: parseInt(document.getElementById('paddleSize').value),
            maxBounceAngle: parseInt(document.getElementById('maxBounceAngle').value)
        };

        this.socket.createGame(dimension, settings, playerName);
    }

    joinGame() {
        const gameId = document.getElementById('joinGameId').value.trim();
        const playerName = document.getElementById('joinPlayerName').value.trim();
        const side = document.getElementById('joinSide').value;

        if (!gameId || !playerName) {
            this.showError('Please fill in all fields');
            return;
        }

        if (!this.socket.getConnectionStatus()) {
            this.showError('Not connected to server');
            return;
        }

        this.socket.joinGame(gameId, playerName, side);
    }

    startGame() {
        if (this.socket.getConnectionStatus()) {
            this.socket.startGame();
        }
    }

    pauseGame() {
        if (this.game) {
            this.game.pause();
            document.getElementById('pauseBtn').style.display = 'none';
            document.getElementById('resumeBtn').style.display = 'inline-block';
        }
    }

    resumeGame() {
        if (this.game) {
            this.game.resume();
            document.getElementById('pauseBtn').style.display = 'inline-block';
            document.getElementById('resumeBtn').style.display = 'none';
        }
    }

    leaveGame() {
        if (this.game) {
            this.game.stop();
            this.game.destroy();
            this.game = null;
        }
        
        this.currentGame = null;
        this.currentPlayer = null;
        this.showScreen('mainMenu');
    }

    updatePlayersList() {
        const container = document.getElementById('playersContainer');
        if (!container || !this.currentGame) return;

        container.innerHTML = '';
        
        this.currentGame.players.forEach(player => {
            const playerCard = document.createElement('div');
            playerCard.className = `player-card ${player.isAI ? 'ai' : ''}`;
            
            if (player.id === this.currentPlayer?.id) {
                playerCard.classList.add('host');
            }
            
            if (player.connected) {
                playerCard.classList.add('connected');
            }
            
            playerCard.innerHTML = `
                <div class="player-name">${player.name}</div>
                <div class="player-side">${player.side}</div>
                ${player.isAI ? '<div class="player-type">AI Opponent</div>' : ''}
                ${player.phoneId ? '<div class="phone-connected">📱 Phone</div>' : ''}
            `;
            
            container.appendChild(playerCard);
        });

        // Update game status
        const statusElement = document.getElementById('gameStatus');
        if (statusElement) {
            const playerCount = this.currentGame.players.length;
            const maxPlayers = this.currentGame.dimension * 2;
            
            if (playerCount === 0) {
                statusElement.textContent = 'Waiting for players...';
            } else if (playerCount < maxPlayers) {
                statusElement.textContent = `Waiting for ${maxPlayers - playerCount} more player(s)`;
            } else {
                statusElement.textContent = 'Ready to start!';
            }
        }
    }

    displayQRCode(qrCodeData) {
        const canvas = document.getElementById('qrCodeCanvas');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const img = new Image();
        
        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);
        };
        
        img.src = qrCodeData;
    }

    showError(message) {
        // Simple error display - you could enhance this with a modal
        alert(message);
        console.error(message);
    }

    // Input handling for game
    handleInput() {
        if (!this.game || !this.currentPlayer) return;

        let position = [...(this.currentPlayer.position || [0, 0, 0])];
        
        // Initialize input state if it doesn't exist
        if (!this.inputState) {
            this.inputState = {
                keyboard: {},
                mouse: { x: 0, y: 0 }
            };
        }
        
        // Keyboard input
        if (this.inputState.keyboard['KeyA']) position[0] -= 1;
        if (this.inputState.keyboard['KeyD']) position[0] += 1;
        
        if (this.game.dimension >= 3) {
            if (this.inputState.keyboard['KeyW']) position[1] += 1;
            if (this.inputState.keyboard['KeyS']) position[1] -= 1;
        }
        
        if (this.game.dimension === 4) {
            if (this.inputState.keyboard['KeyR']) position[2] += 1;
            if (this.inputState.keyboard['KeyF']) position[2] -= 1;
        }

        // Mouse input
        const mouse = this.inputState.mouse;
        if (this.game.dimension === 2) {
            position[0] = mouse.x * 50; // Scale mouse input
        } else if (this.game.dimension >= 3) {
            position[0] = mouse.x * 50;
            position[1] = mouse.y * 50;
        }

        // Send input to server
        this.socket.sendPlayerInput(position);
    }

    // Game loop integration
    update() {
        if (this.currentScreen === 'gameScreen') {
            this.handleInput();
        }
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.pongApp = new PongApp();
    
    // Game loop
    function gameLoop() {
        if (window.pongApp) {
            window.pongApp.update();
        }
        requestAnimationFrame(gameLoop);
    }
    gameLoop();
});

// Load Three.js
if (typeof THREE === 'undefined') {
    // You would normally load Three.js from a CDN or local file
    console.warn('Three.js not loaded. Please include Three.js library.');
}