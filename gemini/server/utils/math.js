/**
 * N-dimensional vector math utilities
 */

const Vector = {
    /**
     * Create a zero vector of dimension n
     * @param {number} n 
     * @returns {number[]}
     */
    zero: (n) => new Array(n).fill(0),

    /**
     * Add two vectors
     * @param {number[]} v1 
     * @param {number[]} v2 
     * @returns {number[]}
     */
    add: (v1, v2) => v1.map((val, i) => val + v2[i]),

    /**
     * Subtract v2 from v1
     * @param {number[]} v1 
     * @param {number[]} v2 
     * @returns {number[]}
     */
    sub: (v1, v2) => v1.map((val, i) => val - v2[i]),

    /**
     * Scale a vector by a scalar
     * @param {number[]} v 
     * @param {number} s 
     * @returns {number[]}
     */
    scale: (v, s) => v.map(val => val * s),

    /**
     * Calculate dot product of two vectors
     * @param {number[]} v1 
     * @param {number[]} v2 
     * @returns {number}
     */
    dot: (v1, v2) => v1.reduce((sum, val, i) => sum + val * v2[i], 0),

    /**
     * Calculate magnitude (length) of a vector
     * @param {number[]} v 
     * @returns {number}
     */
    mag: (v) => Math.sqrt(v.reduce((sum, val) => sum + val * val, 0)),

    /**
     * Normalize a vector
     * @param {number[]} v 
     * @returns {number[]}
     */
    normalize: (v) => {
        const m = Vector.mag(v);
        return m === 0 ? Vector.zero(v.length) : Vector.scale(v, 1 / m);
    },

    /**
     * Calculate distance between two vectors
     * @param {number[]} v1 
     * @param {number[]} v2 
     * @returns {number}
     */
    dist: (v1, v2) => Vector.mag(Vector.sub(v1, v2)),

    /**
     * Reflect vector v against normal n
     * r = v - 2 * (v . n) * n
     * @param {number[]} v 
     * @param {number[]} n 
     * @returns {number[]}
     */
    reflect: (v, n) => {
        const dot = Vector.dot(v, n);
        return Vector.sub(v, Vector.scale(n, 2 * dot));
    }
};

module.exports = Vector;
