const Vector = require('../utils/math');

const Physics = {
    /**
     * Check for collision between a hypersphere (ball) and an axis-aligned hyperbox (paddle/wall)
     * @param {Object} ball - { position: [], radius: number }
     * @param {Object} box - { min: [], max: [] }
     * @returns {boolean}
     */
    checkSphereBoxCollision: (ball, box) => {
        // Find the closest point on the box to the ball's center
        const closestPoint = ball.position.map((val, i) => {
            return Math.max(box.min[i], Math.min(val, box.max[i]));
        });

        // Calculate distance between closest point and ball center
        const distance = Vector.dist(ball.position, closestPoint);

        return distance < ball.radius;
    },

    /**
     * Check for collision between a hypersphere (ball) and the arena boundaries (inverted box)
     * Returns the index of the dimension hit, and the sign (1 for max, -1 for min), or null if no collision
     * @param {Object} ball - { position: [], radius: number }
     * @param {number} arenaSize - Size of the arena (centered at 0)
     * @returns {Object|null} - { axis: number, direction: number } or null
     */
    checkWallCollision: (ball, arenaSize) => {
        const halfSize = arenaSize / 2;
        
        for (let i = 0; i < ball.position.length; i++) {
            if (ball.position[i] + ball.radius >= halfSize) {
                return { axis: i, direction: 1 }; // Hit positive wall
            }
            if (ball.position[i] - ball.radius <= -halfSize) {
                return { axis: i, direction: -1 }; // Hit negative wall
            }
        }
        return null;
    },

    /**
     * Get the bounding box of a paddle
     * @param {Object} player - Player object with position, side, paddleSize
     * @param {number} dimension - Game dimension (2, 3, 4)
     * @param {number} arenaSize - Size of the arena
     * @returns {Object} - { min: [], max: [] }
     */
    getPaddleBoundingBox: (player, dimension, arenaSize) => {
        // This needs to be implemented based on how paddles are defined in N-dimensions
        // For now, we'll assume the player object has enough info or we calculate it here
        // This is a placeholder logic, will be refined in Player class or here
        
        // Logic:
        // Paddle is 'flat' in the dimension it guards (thickness?)
        // Or it's a volume.
        // Let's assume it has a thickness.
        const thickness = 2; // Arbitrary thickness
        const halfSize = player.paddleSize / 2;
        const halfArena = arenaSize / 2;
        
        const min = new Array(dimension).fill(0);
        const max = new Array(dimension).fill(0);

        // The side determines which axis is fixed.
        // 0: -X, 1: +X, 2: -Y, 3: +Y, 4: -Z, 5: +Z, 6: -W, 7: +W
        const axis = Math.floor(player.side / 2);
        const isPositive = player.side % 2 === 1;

        // Set the fixed axis bounds
        const fixedPos = isPositive ? halfArena - thickness : -halfArena;
        min[axis] = fixedPos;
        max[axis] = fixedPos + thickness;

        // Set the other axes bounds based on player.position
        // player.position is lower dimensional.
        // e.g. in 3D (guarding Z), player.position is [x, y]
        // We need to map player.position indices to world indices.
        
        let posIndex = 0;
        for (let i = 0; i < dimension; i++) {
            if (i === axis) continue;
            
            // player.position[posIndex] is the center for this axis
            min[i] = player.position[posIndex] - halfSize;
            max[i] = player.position[posIndex] + halfSize;
            posIndex++;
        }

        return { min, max };
    }
};

module.exports = Physics;
