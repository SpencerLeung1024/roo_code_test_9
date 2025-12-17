/**
 * VectorMath - N-Dimensional Vector Utilities
 * 
 * All vectors are represented as arrays of numbers.
 * Operations are dimension-agnostic, operating on arrays of any length.
 */

export const VectorMath = {
  /**
   * Create a zero vector of N dimensions
   * @param {number} n - Number of dimensions
   * @returns {number[]} Zero vector
   */
  zero(n) {
    return new Array(n).fill(0);
  },

  /**
   * Create a vector filled with a value
   * @param {number} n - Number of dimensions
   * @param {number} value - Value to fill
   * @returns {number[]} Filled vector
   */
  fill(n, value) {
    return new Array(n).fill(value);
  },

  /**
   * Clone a vector
   * @param {number[]} v - Vector to clone
   * @returns {number[]} Cloned vector
   */
  clone(v) {
    return [...v];
  },

  /**
   * Add two vectors component-wise
   * @param {number[]} a - First vector
   * @param {number[]} b - Second vector
   * @returns {number[]} Result vector
   */
  add(a, b) {
    return a.map((val, i) => val + b[i]);
  },

  /**
   * Subtract vector b from vector a
   * @param {number[]} a - First vector
   * @param {number[]} b - Second vector to subtract
   * @returns {number[]} Result vector (a - b)
   */
  subtract(a, b) {
    return a.map((val, i) => val - b[i]);
  },

  /**
   * Scale a vector by a scalar
   * @param {number[]} v - Vector to scale
   * @param {number} s - Scalar value
   * @returns {number[]} Scaled vector
   */
  scale(v, s) {
    return v.map(val => val * s);
  },

  /**
   * Multiply vectors component-wise (Hadamard product)
   * @param {number[]} a - First vector
   * @param {number[]} b - Second vector
   * @returns {number[]} Result vector
   */
  multiply(a, b) {
    return a.map((val, i) => val * b[i]);
  },

  /**
   * Divide vectors component-wise
   * @param {number[]} a - Numerator vector
   * @param {number[]} b - Denominator vector
   * @returns {number[]} Result vector
   */
  divide(a, b) {
    return a.map((val, i) => b[i] !== 0 ? val / b[i] : 0);
  },

  /**
   * Compute dot product of two vectors
   * @param {number[]} a - First vector
   * @param {number[]} b - Second vector
   * @returns {number} Dot product
   */
  dot(a, b) {
    return a.reduce((sum, val, i) => sum + val * b[i], 0);
  },

  /**
   * Compute magnitude (length) of a vector
   * @param {number[]} v - Vector
   * @returns {number} Magnitude
   */
  magnitude(v) {
    return Math.sqrt(v.reduce((sum, val) => sum + val * val, 0));
  },

  /**
   * Compute squared magnitude (avoids sqrt for comparisons)
   * @param {number[]} v - Vector
   * @returns {number} Squared magnitude
   */
  magnitudeSquared(v) {
    return v.reduce((sum, val) => sum + val * val, 0);
  },

  /**
   * Normalize vector to unit length
   * @param {number[]} v - Vector to normalize
   * @returns {number[]} Unit vector or zero vector if magnitude is 0
   */
  normalize(v) {
    const mag = this.magnitude(v);
    if (mag < 1e-10) {
      return this.zero(v.length);
    }
    return this.scale(v, 1 / mag);
  },

  /**
   * Reflect a vector off a surface with given normal
   * R = V - 2(V·N)N
   * @param {number[]} v - Incoming velocity vector
   * @param {number[]} normal - Surface normal (should be unit vector)
   * @returns {number[]} Reflected vector
   */
  reflect(v, normal) {
    const dotProduct = this.dot(v, normal);
    return this.subtract(v, this.scale(normal, 2 * dotProduct));
  },

  /**
   * Generate random unit vector in N dimensions
   * Uses Gaussian distribution for uniform distribution on hypersphere
   * @param {number} n - Number of dimensions
   * @returns {number[]} Random unit vector
   */
  randomDirection(n) {
    // Generate N random Gaussian values
    const components = [];
    for (let i = 0; i < n; i++) {
      // Box-Muller transform for Gaussian random numbers
      const u1 = Math.random();
      const u2 = Math.random();
      const gaussian = Math.sqrt(-2 * Math.log(u1 || 0.0001)) * Math.cos(2 * Math.PI * u2);
      components.push(gaussian);
    }
    return this.normalize(components);
  },

  /**
   * Clamp each component of a vector to a range
   * @param {number[]} v - Vector to clamp
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {number[]} Clamped vector
   */
  clamp(v, min, max) {
    return v.map(val => Math.max(min, Math.min(max, val)));
  },

  /**
   * Clamp each component to individual min/max arrays
   * @param {number[]} v - Vector to clamp
   * @param {number[]} minVec - Minimum values per component
   * @param {number[]} maxVec - Maximum values per component
   * @returns {number[]} Clamped vector
   */
  clampToVectors(v, minVec, maxVec) {
    return v.map((val, i) => Math.max(minVec[i], Math.min(maxVec[i], val)));
  },

  /**
   * Linear interpolation between two vectors
   * @param {number[]} a - Start vector
   * @param {number[]} b - End vector
   * @param {number} t - Interpolation factor (0-1)
   * @returns {number[]} Interpolated vector
   */
  lerp(a, b, t) {
    return a.map((val, i) => val + (b[i] - val) * t);
  },

  /**
   * Check if a point is within bounds
   * @param {number[]} point - Point to check
   * @param {number[]} min - Minimum bounds
   * @param {number[]} max - Maximum bounds
   * @returns {boolean} True if within bounds
   */
  isInBounds(point, min, max) {
    return point.every((val, i) => val >= min[i] && val <= max[i]);
  },

  /**
   * Distance between two points
   * @param {number[]} a - First point
   * @param {number[]} b - Second point
   * @returns {number} Euclidean distance
   */
  distance(a, b) {
    return this.magnitude(this.subtract(a, b));
  },

  /**
   * Remove a component from a vector (project to N-1 dimensions)
   * @param {number[]} v - Vector
   * @param {number} axisToRemove - Index of component to remove
   * @returns {number[]} Reduced dimension vector
   */
  removeComponent(v, axisToRemove) {
    return v.filter((_, i) => i !== axisToRemove);
  },

  /**
   * Insert a component into a vector (expand to N+1 dimensions)
   * @param {number[]} v - Vector
   * @param {number} axisToInsert - Index where to insert
   * @param {number} value - Value to insert
   * @returns {number[]} Expanded dimension vector
   */
  insertComponent(v, axisToInsert, value) {
    const result = [...v];
    result.splice(axisToInsert, 0, value);
    return result;
  },

  /**
   * Create a standard basis vector (1 at index, 0 elsewhere)
   * @param {number} n - Number of dimensions
   * @param {number} axis - Index of the 1
   * @returns {number[]} Basis vector
   */
  basisVector(n, axis) {
    const v = this.zero(n);
    v[axis] = 1;
    return v;
  },

  /**
   * Compute the absolute value of each component
   * @param {number[]} v - Vector
   * @returns {number[]} Vector with absolute values
   */
  abs(v) {
    return v.map(val => Math.abs(val));
  },

  /**
   * Get the index of the component with maximum absolute value
   * @param {number[]} v - Vector
   * @returns {number} Index of max absolute component
   */
  maxAbsComponent(v) {
    let maxIdx = 0;
    let maxVal = Math.abs(v[0]);
    for (let i = 1; i < v.length; i++) {
      const absVal = Math.abs(v[i]);
      if (absVal > maxVal) {
        maxVal = absVal;
        maxIdx = i;
      }
    }
    return maxIdx;
  },

  /**
   * Check if two vectors are approximately equal
   * @param {number[]} a - First vector
   * @param {number[]} b - Second vector
   * @param {number} epsilon - Tolerance
   * @returns {boolean} True if vectors are approximately equal
   */
  approximatelyEqual(a, b, epsilon = 1e-6) {
    if (a.length !== b.length) return false;
    return a.every((val, i) => Math.abs(val - b[i]) < epsilon);
  }
};

export default VectorMath;
