/**
 * Multi-Dimensional Vector Mathematics System
 * Supports 2D, 3D, and 4D vector operations for Pong game physics
 */

class VectorND {
    /**
     * Create a new multi-dimensional vector
     * @param {number} dimension - Number of dimensions (2, 3, or 4)
     * @param {...number} components - Vector components
     */
    constructor(dimension = 2, ...components) {
        if (dimension < 2 || dimension > 4) {
            throw new Error(`VectorND: Unsupported dimension ${dimension}. Must be 2, 3, or 4.`);
        }
        
        this.dimension = dimension;
        this.components = new Array(dimension).fill(0);
        
        // Set components from arguments
        for (let i = 0; i < Math.min(components.length, dimension); i++) {
            this.components[i] = components[i];
        }
    }
    
    /**
     * Create vector from array
     * @param {Array<number>} components - Array of components
     * @returns {VectorND} New vector
     */
    static fromArray(components) {
        return new VectorND(components.length, ...components);
    }
    
    /**
     * Create vector from object with x, y, z, w properties
     * @param {Object} obj - Object with coordinate properties
     * @returns {VectorND} New vector
     */
    static fromObject(obj) {
        const components = [];
        if (obj.x !== undefined) components.push(obj.x);
        if (obj.y !== undefined) components.push(obj.y);
        if (obj.z !== undefined) components.push(obj.z);
        if (obj.w !== undefined) components.push(obj.w);
        
        return new VectorND(components.length, ...components);
    }
    
    /**
     * Create zero vector
     * @param {number} dimension - Number of dimensions
     * @returns {VectorND} Zero vector
     */
    static zero(dimension) {
        return new VectorND(dimension);
    }
    
    /**
     * Create unit vector along specified axis
     * @param {number} dimension - Number of dimensions
     * @param {number} axis - Axis index (0=x, 1=y, 2=z, 3=w)
     * @returns {VectorND} Unit vector
     */
    static unit(dimension, axis) {
        const vector = new VectorND(dimension);
        if (axis >= 0 && axis < dimension) {
            vector.components[axis] = 1;
        }
        return vector;
    }
    
    // Accessors for readability
    get x() { return this.components[0] || 0; }
    get y() { return this.components[1] || 0; }
    get z() { return this.components[2] || 0; }
    get w() { return this.components[3] || 0; }
    
    set x(value) { this.components[0] = value; }
    set y(value) { this.components[1] = value; }
    set z(value) { this.components[2] = value; }
    set w(value) { this.components[3] = value; }
    
    /**
     * Get component by index
     * @param {number} index - Component index
     * @returns {number} Component value
     */
    get(index) {
        return this.components[index] || 0;
    }
    
    /**
     * Set component by index
     * @param {number} index - Component index
     * @param {number} value - Component value
     */
    set(index, value) {
        if (index >= 0 && index < this.dimension) {
            this.components[index] = value;
        }
    }
    
    /**
     * Clone this vector
     * @returns {VectorND} New vector with same components
     */
    clone() {
        return new VectorND(this.dimension, ...this.components);
    }
    
    /**
     * Copy components from another vector
     * @param {VectorND} other - Vector to copy from
     * @returns {VectorND} This vector for chaining
     */
    copy(other) {
        if (other.dimension !== this.dimension) {
            throw new Error('VectorND: Cannot copy vectors of different dimensions');
        }
        
        for (let i = 0; i < this.dimension; i++) {
            this.components[i] = other.components[i];
        }
        
        return this;
    }
    
    /**
     * Add another vector to this vector
     * @param {VectorND} other - Vector to add
     * @returns {VectorND} New vector result
     */
    add(other) {
        if (other.dimension !== this.dimension) {
            throw new Error('VectorND: Cannot add vectors of different dimensions');
        }
        
        const result = new VectorND(this.dimension);
        for (let i = 0; i < this.dimension; i++) {
            result.components[i] = this.components[i] + other.components[i];
        }
        
        return result;
    }
    
    /**
     * Subtract another vector from this vector
     * @param {VectorND} other - Vector to subtract
     * @returns {VectorND} New vector result
     */
    subtract(other) {
        if (other.dimension !== this.dimension) {
            throw new Error('VectorND: Cannot subtract vectors of different dimensions');
        }
        
        const result = new VectorND(this.dimension);
        for (let i = 0; i < this.dimension; i++) {
            result.components[i] = this.components[i] - other.components[i];
        }
        
        return result;
    }
    
    /**
     * Multiply vector by scalar
     * @param {number} scalar - Scalar value
     * @returns {VectorND} New vector result
     */
    multiply(scalar) {
        const result = new VectorND(this.dimension);
        for (let i = 0; i < this.dimension; i++) {
            result.components[i] = this.components[i] * scalar;
        }
        
        return result;
    }
    
    /**
     * Divide vector by scalar
     * @param {number} scalar - Scalar value
     * @returns {VectorND} New vector result
     */
    divide(scalar) {
        if (scalar === 0) {
            throw new Error('VectorND: Cannot divide by zero');
        }
        
        const result = new VectorND(this.dimension);
        for (let i = 0; i < this.dimension; i++) {
            result.components[i] = this.components[i] / scalar;
        }
        
        return result;
    }
    
    /**
     * Calculate dot product with another vector
     * @param {VectorND} other - Other vector
     * @returns {number} Dot product
     */
    dot(other) {
        if (other.dimension !== this.dimension) {
            throw new Error('VectorND: Cannot calculate dot product of vectors with different dimensions');
        }
        
        let result = 0;
        for (let i = 0; i < this.dimension; i++) {
            result += this.components[i] * other.components[i];
        }
        
        return result;
    }
    
    /**
     * Calculate cross product (3D and 4D only)
     * @param {VectorND} other - Other vector
     * @returns {VectorND} Cross product result
     */
    cross(other) {
        if (this.dimension !== 3 && this.dimension !== 4) {
            throw new Error('VectorND: Cross product only supported for 3D and 4D vectors');
        }
        
        if (other.dimension !== this.dimension) {
            throw new Error('VectorND: Cannot calculate cross product of vectors with different dimensions');
        }
        
        if (this.dimension === 3) {
            // 3D cross product
            return new VectorND(3,
                this.y * other.z - this.z * other.y,
                this.z * other.x - this.x * other.z,
                this.x * other.y - this.y * other.x
            );
        } else {
            // 4D cross product (simplified - returns orthogonal vector)
            // This is a simplified approach for 4D cross product
            const result = new VectorND(4);
            result.x = this.y * other.z - this.z * other.y;
            result.y = this.z * other.x - this.x * other.z;
            result.z = this.x * other.y - this.y * other.x;
            result.w = 0; // Simplified - real 4D cross product is more complex
            
            return result;
        }
    }
    
    /**
     * Calculate magnitude (length) of vector
     * @returns {number} Vector magnitude
     */
    magnitude() {
        let sum = 0;
        for (let i = 0; i < this.dimension; i++) {
            sum += this.components[i] * this.components[i];
        }
        return Math.sqrt(sum);
    }
    
    /**
     * Calculate squared magnitude (avoids square root)
     * @returns {number} Squared magnitude
     */
    magnitudeSquared() {
        let sum = 0;
        for (let i = 0; i < this.dimension; i++) {
            sum += this.components[i] * this.components[i];
        }
        return sum;
    }
    
    /**
     * Normalize vector to unit length
     * @returns {VectorND} Normalized vector
     */
    normalize() {
        const mag = this.magnitude();
        if (mag === 0) {
            return new VectorND(this.dimension);
        }
        
        return this.divide(mag);
    }
    
    /**
     * Calculate distance to another vector
     * @param {VectorND} other - Other vector
     * @returns {number} Distance between vectors
     */
    distanceTo(other) {
        return this.subtract(other).magnitude();
    }
    
    /**
     * Calculate squared distance to another vector (avoids square root)
     * @param {VectorND} other - Other vector
     * @returns {number} Squared distance
     */
    distanceSquaredTo(other) {
        return this.subtract(other).magnitudeSquared();
    }
    
    /**
     * Linear interpolation between this vector and another
     * @param {VectorND} other - Other vector
     * @param {number} t - Interpolation factor (0-1)
     * @returns {VectorND} Interpolated vector
     */
    lerp(other, t) {
        if (other.dimension !== this.dimension) {
            throw new Error('VectorND: Cannot interpolate vectors of different dimensions');
        }
        
        return this.add(other.subtract(this).multiply(t));
    }
    
    /**
     * Reflect vector off a surface with given normal
     * @param {VectorND} normal - Surface normal vector
     * @returns {VectorND} Reflected vector
     */
    reflect(normal) {
        if (normal.dimension !== this.dimension) {
            throw new Error('VectorND: Cannot reflect with normal of different dimension');
        }
        
        const normalizedNormal = normal.normalize();
        return this.subtract(normalizedNormal.multiply(2 * this.dot(normalizedNormal)));
    }
    
    /**
     * Project vector onto another vector
     * @param {VectorND} other - Vector to project onto
     * @returns {VectorND} Projected vector
     */
    project(other) {
        if (other.dimension !== this.dimension) {
            throw new Error('VectorND: Cannot project onto vector of different dimension');
        }
        
        const otherMagSq = other.magnitudeSquared();
        if (otherMagSq === 0) {
            return new VectorND(this.dimension);
        }
        
        const scalar = this.dot(other) / otherMagSq;
        return other.multiply(scalar);
    }
    
    /**
     * Check if vector is equal to another within tolerance
     * @param {VectorND} other - Other vector
     * @param {number} tolerance - Comparison tolerance
     * @returns {boolean} True if vectors are approximately equal
     */
    equals(other, tolerance = 1e-6) {
        if (other.dimension !== this.dimension) {
            return false;
        }
        
        for (let i = 0; i < this.dimension; i++) {
            if (Math.abs(this.components[i] - other.components[i]) > tolerance) {
                return false;
            }
        }
        
        return true;
    }
    
    /**
     * Check if vector is zero within tolerance
     * @param {number} tolerance - Comparison tolerance
     * @returns {boolean} True if vector is approximately zero
     */
    isZero(tolerance = 1e-6) {
        for (let i = 0; i < this.dimension; i++) {
            if (Math.abs(this.components[i]) > tolerance) {
                return false;
            }
        }
        return true;
    }
    
    /**
     * Convert vector to array
     * @returns {Array<number>} Array of components
     */
    toArray() {
        return [...this.components];
    }
    
    /**
     * Convert vector to object with x, y, z, w properties
     * @returns {Object} Object with coordinate properties
     */
    toObject() {
        const obj = {};
        if (this.dimension >= 1) obj.x = this.x;
        if (this.dimension >= 2) obj.y = this.y;
        if (this.dimension >= 3) obj.z = this.z;
        if (this.dimension >= 4) obj.w = this.w;
        return obj;
    }
    
    /**
     * Convert vector to string representation
     * @returns {string} String representation
     */
    toString() {
        return `Vector${this}D(${this.components.join(', ')})`;
    }
    
    /**
     * Apply function to each component
     * @param {Function} func - Function to apply
     * @returns {VectorND} New vector with transformed components
     */
    map(func) {
        const result = new VectorND(this.dimension);
        for (let i = 0; i < this.dimension; i++) {
            result.components[i] = func(this.components[i], i);
        }
        return result;
    }
    
    /**
     * Clamp vector components to range
     * @param {number} min - Minimum value
     * @param {number} max - Maximum value
     * @returns {VectorND} Clamped vector
     */
    clamp(min, max) {
        return this.map(value => Math.max(min, Math.min(max, value)));
    }
    
    /**
     * Get absolute values of all components
     * @returns {VectorND} Vector with absolute component values
     */
    abs() {
        return this.map(value => Math.abs(value));
    }
    
    /**
     * Get minimum component value
     * @returns {number} Minimum component
     */
    minComponent() {
        return Math.min(...this.components);
    }
    
    /**
     * Get maximum component value
     * @returns {number} Maximum component
     */
    maxComponent() {
        return Math.max(...this.components);
    }
    
    /**
     * Get index of minimum component
     * @returns {number} Index of minimum component
     */
    minComponentIndex() {
        let minIndex = 0;
        let minValue = this.components[0];
        
        for (let i = 1; i < this.dimension; i++) {
            if (this.components[i] < minValue) {
                minValue = this.components[i];
                minIndex = i;
            }
        }
        
        return minIndex;
    }
    
    /**
     * Get index of maximum component
     * @returns {number} Index of maximum component
     */
    maxComponentIndex() {
        let maxIndex = 0;
        let maxValue = this.components[0];
        
        for (let i = 1; i < this.dimension; i++) {
            if (this.components[i] > maxValue) {
                maxValue = this.components[i];
                maxIndex = i;
            }
        }
        
        return maxIndex;
    }
}

module.exports = VectorND;