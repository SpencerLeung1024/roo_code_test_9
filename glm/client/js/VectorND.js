// Client-side VectorND mathematics system for 2D, 3D, and 4D calculations
class VectorND {
    constructor(x = 0, y = 0, z = 0, w = 0) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.w = w;
    }
    
    // Create a vector from an object with x, y, z, w properties
    static fromObject(obj) {
        return new VectorND(obj.x || 0, obj.y || 0, obj.z || 0, obj.w || 0);
    }
    
    // Create a 2D vector
    static from2D(x, y) {
        return new VectorND(x, y, 0, 0);
    }
    
    // Create a 3D vector
    static from3D(x, y, z) {
        return new VectorND(x, y, z, 0);
    }
    
    // Create a 4D vector
    static from4D(x, y, z, w) {
        return new VectorND(x, y, z, w);
    }
    
    // Clone the vector
    clone() {
        return new VectorND(this.x, this.y, this.z, this.w);
    }
    
    // Set vector components
    set(x, y, z = 0, w = 0) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.w = w;
        return this;
    }
    
    // Set from another vector
    setFromVector(vector) {
        this.x = vector.x;
        this.y = vector.y;
        this.z = vector.z;
        this.w = vector.w;
        return this;
    }
    
    // Add another vector
    add(vector) {
        return new VectorND(
            this.x + vector.x,
            this.y + vector.y,
            this.z + vector.z,
            this.w + vector.w
        );
    }
    
    // Add in place
    addInPlace(vector) {
        this.x += vector.x;
        this.y += vector.y;
        this.z += vector.z;
        this.w += vector.w;
        return this;
    }
    
    // Subtract another vector
    subtract(vector) {
        return new VectorND(
            this.x - vector.x,
            this.y - vector.y,
            this.z - vector.z,
            this.w - vector.w
        );
    }
    
    // Subtract in place
    subtractInPlace(vector) {
        this.x -= vector.x;
        this.y -= vector.y;
        this.z -= vector.z;
        this.w -= vector.w;
        return this;
    }
    
    // Multiply by scalar
    multiply(scalar) {
        return new VectorND(
            this.x * scalar,
            this.y * scalar,
            this.z * scalar,
            this.w * scalar
        );
    }
    
    // Multiply by scalar in place
    multiplyInPlace(scalar) {
        this.x *= scalar;
        this.y *= scalar;
        this.z *= scalar;
        this.w *= scalar;
        return this;
    }
    
    // Divide by scalar
    divide(scalar) {
        if (scalar === 0) {
            console.warn('VectorND: Division by zero');
            return new VectorND(0, 0, 0, 0);
        }
        return new VectorND(
            this.x / scalar,
            this.y / scalar,
            this.z / scalar,
            this.w / scalar
        );
    }
    
    // Divide by scalar in place
    divideInPlace(scalar) {
        if (scalar === 0) {
            console.warn('VectorND: Division by zero');
            return this;
        }
        this.x /= scalar;
        this.y /= scalar;
        this.z /= scalar;
        this.w /= scalar;
        return this;
    }
    
    // Get magnitude (length) of the vector
    magnitude() {
        return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
    }
    
    // Get squared magnitude (faster than magnitude for comparisons)
    magnitudeSquared() {
        return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
    }
    
    // Normalize the vector (make unit length)
    normalize() {
        const mag = this.magnitude();
        if (mag === 0) {
            return new VectorND(0, 0, 0, 0);
        }
        return this.divide(mag);
    }
    
    // Normalize in place
    normalizeInPlace() {
        const mag = this.magnitude();
        if (mag === 0) {
            return this;
        }
        return this.divideInPlace(mag);
    }
    
    // Get dot product with another vector
    dot(vector) {
        return this.x * vector.x + this.y * vector.y + this.z * vector.z + this.w * vector.w;
    }
    
    // Get 2D cross product (returns scalar)
    cross2D(vector) {
        return this.x * vector.y - this.y * vector.x;
    }
    
    // Get 3D cross product
    cross3D(vector) {
        return new VectorND(
            this.y * vector.z - this.z * vector.y,
            this.z * vector.x - this.x * vector.z,
            this.x * vector.y - this.y * vector.x,
            0
        );
    }
    
    // Get distance to another vector
    distanceTo(vector) {
        return this.subtract(vector).magnitude();
    }
    
    // Get squared distance to another vector (faster for comparisons)
    distanceSquaredTo(vector) {
        return this.subtract(vector).magnitudeSquared();
    }
    
    // Linear interpolation between this vector and another
    lerp(vector, t) {
        return this.add(vector.subtract(this).multiply(t));
    }
    
    // Linear interpolation in place
    lerpInPlace(vector, t) {
        return this.addInPlace(vector.subtract(this).multiply(t));
    }
    
    // Clamp vector components between min and max values
    clamp(min, max) {
        return new VectorND(
            Math.max(min.x, Math.min(max.x, this.x)),
            Math.max(min.y, Math.min(max.y, this.y)),
            Math.max(min.z, Math.min(max.z, this.z)),
            Math.max(min.w, Math.min(max.w, this.w))
        );
    }
    
    // Clamp in place
    clampInPlace(min, max) {
        this.x = Math.max(min.x, Math.min(max.x, this.x));
        this.y = Math.max(min.y, Math.min(max.y, this.y));
        this.z = Math.max(min.z, Math.min(max.z, this.z));
        this.w = Math.max(min.w, Math.min(max.w, this.w));
        return this;
    }
    
    // Get absolute values of all components
    absolute() {
        return new VectorND(
            Math.abs(this.x),
            Math.abs(this.y),
            Math.abs(this.z),
            Math.abs(this.w)
        );
    }
    
    // Check if vector is equal to another (with optional tolerance)
    equals(vector, tolerance = 0.0001) {
        return Math.abs(this.x - vector.x) < tolerance &&
               Math.abs(this.y - vector.y) < tolerance &&
               Math.abs(this.z - vector.z) < tolerance &&
               Math.abs(this.w - vector.w) < tolerance;
    }
    
    // Check if vector is zero (with optional tolerance)
    isZero(tolerance = 0.0001) {
        return Math.abs(this.x) < tolerance &&
               Math.abs(this.y) < tolerance &&
               Math.abs(this.z) < tolerance &&
               Math.abs(this.w) < tolerance;
    }
    
    // Get only the 2D components (x, y)
    to2D() {
        return new VectorND(this.x, this.y, 0, 0);
    }
    
    // Get only the 3D components (x, y, z)
    to3D() {
        return new VectorND(this.x, this.y, this.z, 0);
    }
    
    // Convert to plain object
    toObject() {
        return {
            x: this.x,
            y: this.y,
            z: this.z,
            w: this.w
        };
    }
    
    // Convert to array
    toArray() {
        return [this.x, this.y, this.z, this.w];
    }
    
    // Convert to string representation
    toString() {
        return `VectorND(${this.x.toFixed(3)}, ${this.y.toFixed(3)}, ${this.z.toFixed(3)}, ${this.w.toFixed(3)})`;
    }
    
    // Static utility methods
    
    // Zero vector
    static zero() {
        return new VectorND(0, 0, 0, 0);
    }
    
    // One vector
    static one() {
        return new VectorND(1, 1, 1, 1);
    }
    
    // Unit vector in X direction
    static unitX() {
        return new VectorND(1, 0, 0, 0);
    }
    
    // Unit vector in Y direction
    static unitY() {
        return new VectorND(0, 1, 0, 0);
    }
    
    // Unit vector in Z direction
    static unitZ() {
        return new VectorND(0, 0, 1, 0);
    }
    
    // Unit vector in W direction
    static unitW() {
        return new VectorND(0, 0, 0, 1);
    }
    
    // Distance between two vectors
    static distance(v1, v2) {
        return v1.distanceTo(v2);
    }
    
    // Dot product of two vectors
    static dot(v1, v2) {
        return v1.dot(v2);
    }
    
    // Cross product of two 3D vectors
    static cross3D(v1, v2) {
        return v1.cross3D(v2);
    }
    
    // Cross product of two 2D vectors (returns scalar)
    static cross2D(v1, v2) {
        return v1.cross2D(v2);
    }
    
    // Linear interpolation between two vectors
    static lerp(v1, v2, t) {
        return v1.lerp(v2, t);
    }
    
    // Reflect a vector off a surface with given normal
    static reflect(vector, normal) {
        return vector.subtract(normal.multiply(2 * vector.dot(normal)));
    }
    
    // Project vector onto another vector
    static project(vector, onto) {
        const ontoNormalized = onto.normalize();
        return ontoNormalized.multiply(vector.dot(ontoNormalized));
    }
    
    // Get angle between two vectors (in radians)
    static angleBetween(v1, v2) {
        const dotProduct = v1.dot(v2);
        const magnitudes = v1.magnitude() * v2.magnitude();
        
        if (magnitudes === 0) return 0;
        
        const cosAngle = dotProduct / magnitudes;
        // Clamp to avoid numerical errors
        const clampedCosAngle = Math.max(-1, Math.min(1, cosAngle));
        return Math.acos(clampedCosAngle);
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = VectorND;
} else {
    window.VectorND = VectorND;
}