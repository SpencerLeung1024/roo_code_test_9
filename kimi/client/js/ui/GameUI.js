// Game UI manager
class GameUI {
    constructor() {
        this.currentMenu = 'main';
        this.players = new Map();
        this.qrCode = null;
    }
    
    showMainMenu() {
        this.hideAllMenus();
        document.getElementById('main-menu').classList.remove('hidden');
        this.currentMenu = 'main';
    }
    
    showGameUI() {
        this.hideAllMenus();
        document.getElementById('game-ui').classList.remove('hidden');
        this.currentMenu = 'game';
    }
    
    showSettingsMenu() {
        this.hideAllMenus();
        document.getElementById('settings-menu').classList.remove('hidden');
        this.currentMenu = 'settings';
    }
    
    hideAllMenus() {
        document.querySelectorAll('.menu').forEach(menu => {
            menu.classList.add('hidden');
        });
    }
    
    addPlayer(playerData) {
        this.players.set(playerData.id, playerData);
        this.updatePlayerList();
    }
    
    removePlayer(playerId) {
        this.players.delete(playerId);
        this.updatePlayerList();
    }
    
    updatePlayerList(players = null) {
        if (players) {
            this.players.clear();
            players.forEach(player => this.players.set(player.id, player));
        }
        
        // Update player buttons state
        this.players.forEach((player, id) => {
            const btn = document.querySelector(`[data-player="${player.player}"]`);
            if (btn) {
                btn.disabled = true;
                btn.textContent = `${player.player} (Taken)`;
            }
        });
    }
    
    updateGameState(gameState) {
        // Update score display
        const scoreDisplay = document.getElementById('score-display');
        if (scoreDisplay && gameState.scores) {
            const scores = Object.entries(gameState.scores)
                .map(([player, score]) => `${player}: ${score}`)
                .join(' | ');
            scoreDisplay.textContent = scores || 'No scores yet';
        }
        
        // Update dimension display
        const dimensionDisplay = document.getElementById('dimension-display');
        if (dimensionDisplay) {
            dimensionDisplay.textContent = `${gameState.dimension} Pong`;
        }
    }
    
    displayQRCode(qrCodeData) {
        const qrCodeContainer = document.getElementById('qr-code');
        if (qrCodeContainer && qrCodeData) {
            qrCodeContainer.innerHTML = `<img src="${qrCodeData}" alt="Phone Connection QR Code">`;
            this.qrCode = qrCodeData;
        }
    }
    
    updateSettingsDisplay(settings) {
        // Update range inputs with current values
        document.getElementById('ball-speed').value = settings.BALL_SPEED;
        document.getElementById('ball-speed-value').textContent = settings.BALL_SPEED;
        
        document.getElementById('paddle-speed').value = settings.PADDLE_SPEED;
        document.getElementById('paddle-speed-value').textContent = settings.PADDLE_SPEED;
        
        document.getElementById('paddle-size').value = settings.PADDLE_SIZE_2D;
        document.getElementById('paddle-size-value').textContent = settings.PADDLE_SIZE_2D;
        
        document.getElementById('play-area-size').value = settings.PLAY_AREA_SIZE_2D;
        document.getElementById('play-area-size-value').textContent = settings.PLAY_AREA_SIZE_2D;
        
        document.getElementById('computer-error').value = settings.COMPUTER_ERROR;
        document.getElementById('computer-error-value').textContent = settings.COMPUTER_ERROR;
    }
    
    showMessage(message, type = 'info') {
        // Create temporary message element
        const messageEl = document.createElement('div');
        messageEl.className = `message ${type}`;
        messageEl.textContent = message;
        messageEl.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: ${type === 'error' ? '#ff0000' : '#00ff00'};
            color: #000;
            padding: 10px 20px;
            border-radius: 5px;
            z-index: 1000;
            font-weight: bold;
        `;
        
        document.body.appendChild(messageEl);
        
        // Remove after 3 seconds
        setTimeout(() => {
            document.body.removeChild(messageEl);
        }, 3000);
    }
}