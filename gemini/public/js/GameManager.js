class GameManager {
    constructor(socket) {
        this.socket = socket;
        this.renderer = new Renderer();
        this.inputHandler = null;
        this.roomId = null;
        this.playerId = null;
        this.role = null;
        this.side = null;
        this.isInitialized = false;
        
        this.setupSocketListeners();
    }

    setupSocketListeners() {
        this.socket.on('room_joined', (data) => {
            console.log('Joined room:', data);
            this.roomId = data.roomId;
            this.playerId = data.playerId;
            this.role = data.role;
            this.side = data.side;
            
            const statusDiv = document.getElementById('status');
            if (statusDiv) {
                statusDiv.textContent = `Room: ${this.roomId} | Role: ${this.role} | Side: ${this.side}`;
            }
            
            if (this.role === 'player' || this.role === 'host') {
                if (!this.inputHandler) {
                    this.inputHandler = new InputHandler(this.socket, this.roomId);
                }
            }
            
            if (this.role === 'host') {
                this.showStartButton();
            }

            this.generateQRCode(this.roomId, this.playerId, data.ip);
        });

        this.socket.on('game_state', (state) => {
            if (!this.isInitialized) {
                this.renderer.init(state.dimension, state.settings);
                this.isInitialized = true;
                this.updateSettingsUI(state.settings);
            }

            if (state.status === 'playing') {
                document.getElementById('settings-panel').style.display = 'none';
                document.getElementById('players-panel').style.display = 'none';
                document.getElementById('qrcode-container').style.display = 'none';
                const startBtn = document.getElementById('start-btn');
                if (startBtn) startBtn.style.display = 'none';
            }

            this.renderer.update(state);
            this.updatePlayersUI(state.sides);
        });
        
        this.socket.on('error', (err) => {
            alert('Error: ' + err.message);
        });
    }
    
    showStartButton() {
        const existingBtn = document.getElementById('start-btn');
        if (existingBtn) return;

        const startBtn = document.createElement('button');
        startBtn.id = 'start-btn';
        startBtn.textContent = 'Start Game';
        startBtn.style.position = 'absolute';
        startBtn.style.top = '10px';
        startBtn.style.right = '10px';
        startBtn.style.zIndex = '1000';
        startBtn.onclick = () => {
            this.socket.emit('start_game', { roomId: this.roomId });
            startBtn.remove();
        };
        document.body.appendChild(startBtn);

        // Show settings and players panel
        document.getElementById('settings-panel').style.display = 'block';
        document.getElementById('players-panel').style.display = 'block';
        
        document.getElementById('update-settings-btn').onclick = () => {
            const settings = {
                ballSpeed: parseFloat(document.getElementById('ball-speed').value),
                paddleSpeed: parseFloat(document.getElementById('paddle-speed').value),
                paddleSize: parseFloat(document.getElementById('paddle-size').value),
                maxBounceAngle: parseFloat(document.getElementById('max-angle').value),
                aiReactionDelay: parseInt(document.getElementById('ai-delay').value),
                aiErrorMargin: parseFloat(document.getElementById('ai-error').value)
            };
            this.socket.emit('update_settings', { roomId: this.roomId, settings });
        };
    }

    updateSettingsUI(settings) {
        if (this.role !== 'host') return;
        document.getElementById('ball-speed').value = settings.ballSpeed;
        document.getElementById('paddle-speed').value = settings.paddleSpeed;
        document.getElementById('paddle-size').value = settings.paddleSize;
        document.getElementById('max-angle').value = settings.maxBounceAngle;
        document.getElementById('ai-delay').value = settings.aiReactionDelay || 5;
        document.getElementById('ai-error').value = settings.aiErrorMargin || 10;
    }

    updatePlayersUI(sides) {
        const list = document.getElementById('players-list');
        if (!list) {
            console.error('players-list element not found');
            return;
        }
        list.innerHTML = '';
        
        if (!sides) {
            console.warn('No sides data received');
            return;
        }

        console.log('Updating players list with sides:', sides);

        Object.keys(sides).forEach(sideIndex => {
            const side = sides[sideIndex];
            const div = document.createElement('div');
            div.style.marginBottom = '5px';
            div.textContent = `Side ${sideIndex}: ${side.type} `;
            
            if (this.role === 'host') {
                if (side.type === 'wall') {
                    const addBtn = document.createElement('button');
                    addBtn.textContent = 'Add AI';
                    addBtn.onclick = () => {
                        this.socket.emit('add_ai', { roomId: this.roomId, side: parseInt(sideIndex) });
                    };
                    div.appendChild(addBtn);
                } else if (side.type === 'bot') {
                    const removeBtn = document.createElement('button');
                    removeBtn.textContent = 'Remove AI';
                    removeBtn.onclick = () => {
                        this.socket.emit('remove_ai', { roomId: this.roomId, side: parseInt(sideIndex) });
                    };
                    div.appendChild(removeBtn);
                }
            }
            
            list.appendChild(div);
        });
    }
    
    createGame(dimension = 2) {
        this.socket.emit('create_game', { dimension });
    }
    
    joinGame(roomId) {
        this.socket.emit('join_game', { roomId });
    }

    generateQRCode(roomId, playerId, ip) {
        const container = document.getElementById('qrcode-container');
        const canvas = document.getElementById('qrcode');
        if (container && canvas) {
            const port = window.location.port ? `:${window.location.port}` : '';
            const hostname = ip || window.location.hostname;
            const url = `${window.location.protocol}//${hostname}${port}/mobile.html?roomId=${roomId}&playerId=${playerId}`;
            console.log('Generating QR Code for URL:', url);
            
            // Check if QRCode is loaded
            if (typeof QRCode !== 'undefined') {
                QRCode.toCanvas(canvas, url, { width: 200 }, function (error) {
                    if (error) console.error(error);
                    else {
                        container.style.display = 'block';
                    }
                });
            } else {
                console.error('QRCode library not loaded');
            }
        }
    }
}
