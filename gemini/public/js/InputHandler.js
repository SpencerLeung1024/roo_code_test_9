class InputHandler {
    constructor(socket, roomId) {
        this.socket = socket;
        this.roomId = roomId;
        this.keys = {};
        
        this.setupListeners();
        this.startLoop();
    }

    setupListeners() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
        });
        
        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        window.addEventListener('mousemove', (e) => {
            // Ignore if right mouse button is held (used for camera control)
            if (e.buttons === 2) return;

            const sensitivity = 0.5;
            const dx = e.movementX * sensitivity;
            const dy = -e.movementY * sensitivity; // Invert Y so up is positive

            if (dx !== 0) {
                this.socket.emit('player_input', {
                    roomId: this.roomId,
                    axis: 0,
                    value: dx,
                    isAbsolute: false
                });
            }

            if (dy !== 0) {
                this.socket.emit('player_input', {
                    roomId: this.roomId,
                    axis: 1,
                    value: dy,
                    isAbsolute: false
                });
            }
        });
    }

    startLoop() {
        setInterval(() => {
            this.processInput();
        }, 1000 / 60);
    }

    processInput() {
        // Send input for both axes. Server will ignore if player can't move on that axis.
        
        let dx = 0;
        let dy = 0;
        
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;
        if (this.keys['KeyW'] || this.keys['ArrowUp']) dy += 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) dy -= 1;
        
        let dz = 0;
        if (this.keys['KeyR']) dz += 1;
        if (this.keys['KeyF']) dz -= 1;

        let dw = 0;
        if (this.keys['KeyT']) dw += 1;
        if (this.keys['KeyG']) dw -= 1;

        if (dx !== 0) {
            this.socket.emit('player_input', {
                roomId: this.roomId,
                axis: 0,
                value: dx,
                isAbsolute: false
            });
        }
        
        if (dy !== 0) {
            this.socket.emit('player_input', {
                roomId: this.roomId,
                axis: 1,
                value: dy,
                isAbsolute: false
            });
        }

        if (dz !== 0) {
            this.socket.emit('player_input', {
                roomId: this.roomId,
                axis: 2,
                value: dz,
                isAbsolute: false
            });
        }

        if (dw !== 0) {
            this.socket.emit('player_input', {
                roomId: this.roomId,
                axis: 3,
                value: dw,
                isAbsolute: false
            });
        }
    }
}
