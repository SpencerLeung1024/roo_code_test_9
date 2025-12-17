// Mouse input handler
class MouseInput {
    constructor() {
        this.mouseX = 0;
        this.mouseY = 0;
        this.isPointerLocked = false;
        this.sensitivity = 0.01;
        
        this.setupPointerLock();
    }
    
    setupPointerLock() {
        document.addEventListener('pointerlockchange', () => {
            this.isPointerLocked = document.pointerLockElement !== null;
        });
        
        document.addEventListener('pointerlockerror', () => {
            console.error('Pointer lock failed');
        });
    }
    
    handleMouseMove(event, canvas) {
        if (!this.isPointerLocked) {
            // Calculate mouse position relative to canvas
            const rect = canvas.getBoundingClientRect();
            this.mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            this.mouseY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        } else {
            // Handle pointer lock movement
            this.mouseX += event.movementX * this.sensitivity;
            this.mouseY += event.movementY * this.sensitivity;
            
            // Clamp values
            this.mouseX = Math.max(-1, Math.min(1, this.mouseX));
            this.mouseY = Math.max(-1, Math.min(1, this.mouseY));
        }
        
        return this.getInputState();
    }
    
    getInputState() {
        return {
            type: INPUT_TYPES.MOUSE,
            axes: {
                x: this.mouseX,
                y: this.mouseY,
                z: 0 // Mouse doesn't provide Z axis
            },
            timestamp: Date.now()
        };
    }
    
    getMousePosition() {
        return { x: this.mouseX, y: this.mouseY };
    }
}