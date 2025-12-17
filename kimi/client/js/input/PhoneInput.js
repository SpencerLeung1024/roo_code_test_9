// Phone input handler
class PhoneInput {
    constructor() {
        this.position = { x: 0, y: 0, z: 0 };
        this.calibratedPosition = { x: 0, y: 0, z: 0 };
        this.isCalibrating = false;
        this.sensitivity = 0.1;
    }
    
    handleInput(inputData) {
        if (inputData.type === 'position') {
            this.position = {
                x: inputData.position.x,
                y: inputData.position.y,
                z: inputData.position.z
            };
            
            return this.getInputState();
        } else if (inputData.type === 'calibration') {
            this.calibratedPosition = { ...this.position };
            this.isCalibrating = false;
        }
        
        return null;
    }
    
    getInputState() {
        // Calculate relative position from calibration point
        const relativePosition = {
            x: this.position.x - this.calibratedPosition.x,
            y: this.position.y - this.calibratedPosition.y,
            z: this.position.z - this.calibratedPosition.z
        };
        
        // Apply sensitivity and clamp
        const axes = {
            x: Math.max(-1, Math.min(1, relativePosition.x * this.sensitivity)),
            y: Math.max(-1, Math.min(1, relativePosition.y * this.sensitivity)),
            z: Math.max(-1, Math.min(1, relativePosition.z * this.sensitivity))
        };
        
        return {
            type: INPUT_TYPES.PHONE,
            axes: axes,
            timestamp: Date.now()
        };
    }
    
    startCalibration() {
        this.isCalibrating = true;
        this.calibratedPosition = { ...this.position };
    }
    
    getPosition() {
        return { ...this.position };
    }
}