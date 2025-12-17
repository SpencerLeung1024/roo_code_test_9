/**
 * N-dimensional vector class for multi-dimensional Pong
 * Supports operations for any dimension (2D, 3D, 4D)
 */
class VectorN {
  /**
   * @param {number[]} components - Array of vector components
   */
  constructor(components) {
    if (!Array.isArray(components) || components.length === 0) {
      throw new Error('VectorN requires a non-empty array of components');
    }
    this.components = [...components];
    this.dimension = components.length;
  }

  /**
   * Fill all components with a specific value
   * @param {number} value - Value to fill with
   * @returns {VectorN} This vector (for chaining)
   */
  fill(value) {
    for (let i = 0; i < this.dimension; i++) {
      this.components[i] = value;
    }
    return this;
  }

  /**
   * Create a zero vector of specified dimension
   * @param {number} dimension - Number of dimensions
   * @returns {VectorN} Zero vector
   */
  static zero(dimension) {
    return new VectorN(new Array(dimension).fill(0));
  }

  /**
   * Create a vector from an array or another vector
   * @param {number[]|VectorN} data - Source data
   * @returns {VectorN} New vector
   */
  static from(data) {
    if (data instanceof VectorN) {
      return new VectorN(data.components);
    }
    if (Array.isArray(data)) {
      return new VectorN(data);
    }
    throw new Error('Cannot create VectorN from provided data');
  }

  /**
   * Add another vector to this vector
   * @param {VectorN} other - Vector to add
   * @returns {VectorN} This vector (for chaining)
   */
  add(other) {
    if (other.dimension !== this.dimension) {
      throw new Error(`Dimension mismatch: ${this.dimension} vs ${other.dimension}`);
    }
    for (let i = 0; i < this.dimension; i++) {
      this.components[i] += other.components[i];
    }
    return this;
  }

  /**
   * Subtract another vector from this vector
   * @param {VectorN} other - Vector to subtract
   * @returns {VectorN} This vector (for chaining)
   */
  subtract(other) {
    if (other.dimension !== this.dimension) {
      throw new Error(`Dimension mismatch: ${this.dimension} vs ${other.dimension}`);
    }
    for (let i = 0; i < this.dimension; i++) {
      this.components[i] -= other.components[i];
    }
    return this;
  }

  /**
   * Multiply vector by a scalar
   * @param {number} scalar - Scalar value
   * @returns {VectorN} This vector (for chaining)
   */
  multiply(scalar) {
    for (let i = 0; i < this.dimension; i++) {
      this.components[i] *= scalar;
    }
    return this;
  }

  /**
   * Calculate dot product with another vector
   * @param {VectorN} other - Vector to dot with
   * @returns {number} Dot product
   */
  dot(other) {
    if (other.dimension !== this.dimension) {
      throw new Error(`Dimension mismatch: ${this.dimension} vs ${other.dimension}`);
    }
    let sum = 0;
    for (let i = 0; i < this.dimension; i++) {
      sum += this.components[i] * other.components[i];
    }
    return sum;
  }

  /**
   * Calculate magnitude (length) of vector
   * @returns {number} Magnitude
   */
  magnitude() {
    let sum = 0;
    for (let i = 0; i < this.dimension; i++) {
      sum += this.components[i] * this.components[i];
    }
    return Math.sqrt(sum);
  }

  /**
   * Normalize vector to unit length
   * @returns {VectorN} This vector (for chaining)
   */
  normalize() {
    const mag = this.magnitude();
    if (mag > 0) {
      this.multiply(1 / mag);
    }
    return this;
  }

  /**
   * Create a copy of this vector
   * @returns {VectorN} New vector copy
   */
  clone() {
    return new VectorN([...this.components]);
  }

  /**
   * Get component at specific index
   * @param {number} index - Component index
   * @returns {number} Component value
   */
  get(index) {
    if (index < 0 || index >= this.dimension) {
      throw new Error(`Index ${index} out of bounds for dimension ${this.dimension}`);
    }
    return this.components[index];
  }

  /**
   * Set component at specific index
   * @param {number} index - Component index
   * @param {number} value - New value
   * @returns {VectorN} This vector (for chaining)
   */
  set(index, value) {
    if (index < 0 || index >= this.dimension) {
      throw new Error(`Index ${index} out of bounds for dimension ${this.dimension}`);
    }
    this.components[index] = value;
    return this;
  }

  /**
   * Convert to array
   * @returns {number[]} Array of components
   */
  toArray() {
    return [...this.components];
  }

  /**
   * Convert to string representation
   * @returns {string} String representation
   */
  toString() {
    return `VectorN(${this.dimension})[${this.components.join(', ')}]`;
  }

  /**
   * Check if vector is approximately equal to another
   * @param {VectorN} other - Vector to compare
   * @param {number} epsilon - Tolerance (default: 0.0001)
   * @returns {boolean} True if approximately equal
   */
  equals(other, epsilon = 0.0001) {
    if (other.dimension !== this.dimension) {
      return false;
    }
    for (let i = 0; i < this.dimension; i++) {
      if (Math.abs(this.components[i] - other.components[i]) > epsilon) {
        return false;
      }
    }
    return true;
  }

  /**
   * Linear interpolation between two vectors
   * @param {VectorN} start - Start vector
   * @param {VectorN} end - End vector
   * @param {number} t - Interpolation factor (0-1)
   * @returns {VectorN} Interpolated vector
   */
  static lerp(start, end, t) {
    if (start.dimension !== end.dimension) {
      throw new Error('Cannot lerp vectors of different dimensions');
    }
    const result = start.clone();
    const diff = end.clone().subtract(start);
    result.add(diff.multiply(t));
    return result;
  }

  /**
   * Reflect vector around normal
   * @param {VectorN} normal - Normal vector (should be normalized)
   * @returns {VectorN} Reflected vector
   */
  reflect(normal) {
    if (normal.dimension !== this.dimension) {
      throw new Error(`Dimension mismatch: ${this.dimension} vs ${normal.dimension}`);
    }
    const dotProduct = this.dot(normal);
    const reflection = normal.clone().multiply(2 * dotProduct);
    this.subtract(reflection);
    return this;
  }
}

module.exports = VectorN;