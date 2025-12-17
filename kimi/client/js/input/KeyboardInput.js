// Keyboard input handler
class KeyboardInput {
    constructor() {
        this.keys = new Set();
        this.keyMap = {
            'KeyA': { axis: 'x', direction: -1 },
            'KeyD': { axis: 'x', direction: 1 },
            'KeyW': { axis: 'y', direction: 1 },
            'KeyS': { axis: 'y', direction: -1 },
            'KeyR': { axis: 'z', direction: 1 },
            'KeyF': { axis: 'z', direction: -1 }
        };
    }
    
    handleKeyDown(event) {
        this.keys.add(event.code);
        
        if (this.keyMap[event.code]) {
            event.preventDefault();
            return this.getInputState();
        }
        return null;
    }
    
    handleKeyUp(event) {
        this.keys.delete(event.code);
        
        if (this.keyMap[event.code]) {
            event.preventDefault();
            return this.getInputState();
        }
        return null;
    }
    
    getInputState() {
        const input = {
            type: INPUT_TYPES.KEYBOARD,
            axes: { x: 0, y: 0, z: 0 },
            timestamp: Date.now()
        };
        
        this.keys.forEach(key => {
            const mapping = this.keyMap[key];
            if (mapping) {
                input.axes[mapping.axis] += mapping.direction;
            }
        });
        
        // Normalize to -1 to 1 range
        Object.keys(input.axes).forEach(axis => {
            input.axes[axis] = Math.max(-1, Math.min(1, input.axes[axis]));
        });
        
        return input;
    }
    
    isKeyPressed(keyCode) {
        return this.keys.has(keyCode);
    }
}