const Vector = require('../utils/math');

class Ball {
    constructor(dimension, settings) {
        this.dimension = dimension;
        this.radius = settings.ballRadius || 2;
        this.baseSpeed = settings.ballSpeed || 1;
        this.position = Vector.zero(dimension);
        this.velocity = this.initialVelocity(dimension);
    }

    initialVelocity(dim) {
        // Random direction
        let v = new Array(dim).fill(0).map(() => Math.random() - 0.5);
        // Ensure it's not too slow in any primary axis (optional, but good for gameplay)
        // For now just normalize
        if (Vector.mag(v) === 0) {
            v[0] = 1; // Fallback
        }
        v = Vector.normalize(v);
        return Vector.scale(v, this.baseSpeed);
    }

    update() {
        this.position = Vector.add(this.position, this.velocity);
    }

    reset() {
        this.position = Vector.zero(this.dimension);
        this.velocity = this.initialVelocity(this.dimension);
    }

    reflect(normal) {
        this.velocity = Vector.reflect(this.velocity, normal);
    }
    
    increaseSpeed(factor = 1.05) {
        this.velocity = Vector.scale(this.velocity, factor);
    }

    setSpeed(speed) {
        this.baseSpeed = speed;
        // Rescale current velocity to new speed
        if (Vector.mag(this.velocity) > 0) {
            const currentDir = Vector.normalize(this.velocity);
            this.velocity = Vector.scale(currentDir, this.baseSpeed);
        }
    }
}

module.exports = Ball;
