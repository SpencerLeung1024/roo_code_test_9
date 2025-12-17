const Player = require('./Player');

class AIPlayer extends Player {
    constructor(id, side, dimension, settings) {
        super(id, side, dimension, settings);
        this.isComputer = true;
        this.reactionDelay = settings.aiReactionDelay || 5;
        this.errorMargin = settings.aiErrorMargin || 10;
        this.targetPosition = new Array(this.paddleDimension).fill(0);
        this.frameCount = 0;
    }

    update(ball) {
        this.frameCount++;
        if (this.frameCount % this.reactionDelay === 0) {
            this.calculateTarget(ball);
        }
        this.moveTowardsTarget();
    }

    calculateTarget(ball) {
        const fixedAxis = Math.floor(this.side / 2);
        let localAxis = 0;
        
        for (let i = 0; i < this.gameDimension; i++) {
            if (i === fixedAxis) continue;
            
            // Get ball position on this axis
            let ballPos = ball.position[i];
            
            // Add error
            ballPos += (Math.random() - 0.5) * this.errorMargin;
            
            this.targetPosition[localAxis] = ballPos;
            localAxis++;
        }
    }

    moveTowardsTarget() {
        for (let i = 0; i < this.paddleDimension; i++) {
            const diff = this.targetPosition[i] - this.position[i];
            if (Math.abs(diff) > this.speed) {
                this.position[i] += Math.sign(diff) * this.speed;
            } else {
                this.position[i] = this.targetPosition[i];
            }
            
            // Clamp
            const limit = (this.arenaSize / 2) - (this.paddleSize / 2);
            this.position[i] = Math.max(-limit, Math.min(this.position[i], limit));
        }
    }
}

module.exports = AIPlayer;
