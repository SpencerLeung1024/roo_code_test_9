class Player {
    constructor(id, side, dimension, settings) {
        this.id = id;
        this.side = side; // 0..2*dimension-1
        this.gameDimension = dimension;
        this.paddleDimension = dimension - 1;
        this.position = new Array(this.paddleDimension).fill(0);
        this.score = 0;
        this.paddleSize = settings.paddleSize || 20;
        this.arenaSize = settings.arenaSize || 100;
        this.speed = settings.paddleSpeed || 2;
        this.connected = true;
        this.isComputer = false;
    }

    /**
     * Update paddle position based on input
     * @param {number} inputAxis - Global axis index (0=X, 1=Y, etc.)
     * @param {number} value - Direction (-1, 1) or Absolute value
     * @param {boolean} isAbsolute - If true, value is absolute position
     */
    handleInput(inputAxis, value, isAbsolute = false) {
        // Determine fixed axis for this player
        const fixedAxis = Math.floor(this.side / 2);
        
        // If input is on the fixed axis, ignore it
        if (inputAxis === fixedAxis) return;
        
        // Map global axis to local position index
        let localAxis = -1;
        let currentLocal = 0;
        for (let i = 0; i < this.gameDimension; i++) {
            if (i === fixedAxis) continue;
            if (i === inputAxis) {
                localAxis = currentLocal;
                break;
            }
            currentLocal++;
        }
        
        if (localAxis === -1) return;

        const limit = (this.arenaSize / 2) - (this.paddleSize / 2);

        if (isAbsolute) {
            this.position[localAxis] = Math.max(-limit, Math.min(value, limit));
        } else {
            this.position[localAxis] += value * this.speed;
            this.position[localAxis] = Math.max(-limit, Math.min(this.position[localAxis], limit));
        }
    }

    resetPosition() {
        this.position = new Array(this.paddleDimension).fill(0);
    }
}

module.exports = Player;
