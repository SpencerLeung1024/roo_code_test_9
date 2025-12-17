const VectorN = require('../physics/VectorN');

/**
 * N-dimensional bounding box for collision detection
 * Supports variable dimensions for 2D, 3D, and 4D games
 */
class BoundingBoxN {
  /**
   * @param {VectorN} min - Minimum bounds (bottom-left-back-ana corner)
   * @param {VectorN} max - Maximum bounds (top-right-front-kata corner)
   */
  constructor(min, max) {
    if (!(min instanceof VectorN) || !(max instanceof VectorN)) {
      throw new Error('BoundingBoxN requires VectorN instances for min and max');
    }
    if (min.dimension !== max.dimension) {
      throw new Error(`Dimension mismatch: ${min.dimension} vs ${max.dimension}`);
    }
    
    this.min = min;
    this.max = max;
    this.dimension = min.dimension;
    
    // Validate that min <= max in all dimensions
    for (let i = 0; i < this.dimension; i++) {
      if (min.components[i] > max.components[i]) {
        throw new Error(`Invalid bounds: min[${i}] > max[${i}]`);
      }
    }
  }

  /**
   * Create a bounding box from center and size
   * @param {VectorN} center - Center point
   * @param {VectorN} size - Size in each dimension
   * @returns {BoundingBoxN} New bounding box
   */
  static fromCenterSize(center, size) {
    if (center.dimension !== size.dimension) {
      throw new Error('Center and size must have same dimension');
    }
    
    const halfSize = size.clone().multiply(0.5);
    const min = center.clone().subtract(halfSize);
    const max = center.clone().add(halfSize);
    
    return new BoundingBoxN(min, max);
  }

  /**
   * Create a bounding box from min coordinates and size
   * @param {VectorN} min - Minimum corner
   * @param {VectorN} size - Size in each dimension
   * @returns {BoundingBoxN} New bounding box
   */
  static fromMinSize(min, size) {
    if (min.dimension !== size.dimension) {
      throw new Error('Min and size must have same dimension');
    }
    
    const max = min.clone().add(size);
    return new BoundingBoxN(min, max);
  }

  /**
   * Get the size of the bounding box in each dimension
   * @returns {VectorN} Size vector
   */
  getSize() {
    return this.max.clone().subtract(this.min);
  }

  /**
   * Get the center of the bounding box
   * @returns {VectorN} Center point
   */
  getCenter() {
    return VectorN.lerp(this.min, this.max, 0.5);
  }

  /**
   * Check if this bounding box contains a point
   * @param {VectorN} point - Point to check
   * @returns {boolean} True if point is inside
   */
  contains(point) {
    if (point.dimension !== this.dimension) {
      return false;
    }
    
    for (let i = 0; i < this.dimension; i++) {
      if (point.components[i] < this.min.components[i] || 
          point.components[i] > this.max.components[i]) {
        return false;
      }
    }
    return true;
  }

  /**
   * Check if this bounding box intersects with another
   * @param {BoundingBoxN} other - Other bounding box
   * @returns {boolean} True if boxes intersect
   */
  intersects(other) {
    if (other.dimension !== this.dimension) {
      return false;
    }
    
    for (let i = 0; i < this.dimension; i++) {
      if (this.max.components[i] < other.min.components[i] || 
          this.min.components[i] > other.max.components[i]) {
        return false;
      }
    }
    return true;
  }

  /**
   * Check if this bounding box intersects with a sphere
   * @param {VectorN} center - Sphere center
   * @param {number} radius - Sphere radius
   * @returns {boolean} True if box intersects sphere
   */
  intersectsSphere(center, radius) {
    if (center.dimension !== this.dimension) {
      return false;
    }
    
    // Find closest point on box to sphere center
    const closestPoint = VectorN.zero(this.dimension);
    
    for (let i = 0; i < this.dimension; i++) {
      if (center.components[i] < this.min.components[i]) {
        closestPoint.components[i] = this.min.components[i];
      } else if (center.components[i] > this.max.components[i]) {
        closestPoint.components[i] = this.max.components[i];
      } else {
        closestPoint.components[i] = center.components[i];
      }
    }
    
    // Check if closest point is within sphere radius
    const distanceSquared = center.clone().subtract(closestPoint).magnitudeSquared();
    return distanceSquared <= (radius * radius);
  }

  /**
   * Check if this bounding box contains a sphere completely
   * @param {VectorN} center - Sphere center
   * @param {number} radius - Sphere radius
   * @returns {boolean} True if sphere is completely inside
   */
  containsSphere(center, radius) {
    if (center.dimension !== this.dimension) {
      return false;
    }
    
    for (let i = 0; i < this.dimension; i++) {
      if (center.components[i] - radius < this.min.components[i] || 
          center.components[i] + radius > this.max.components[i]) {
        return false;
      }
    }
    return true;
  }

  /**
   * Expand bounding box by a margin in all directions
   * @param {number} margin - Margin to add
   * @returns {BoundingBoxN} This bounding box (for chaining)
   */
  expand(margin) {
    for (let i = 0; i < this.dimension; i++) {
      this.min.components[i] -= margin;
      this.max.components[i] += margin;
    }
    return this;
  }

  /**
   * Expand bounding box by a margin vector
   * @param {VectorN} margin - Margin vector
   * @returns {BoundingBoxN} This bounding box (for chaining)
   */
  expandVector(margin) {
    if (margin.dimension !== this.dimension) {
      throw new Error(`Margin dimension mismatch: ${margin.dimension} vs ${this.dimension}`);
    }
    
    for (let i = 0; i < this.dimension; i++) {
      this.min.components[i] -= margin.components[i];
      this.max.components[i] += margin.components[i];
    }
    return this;
  }

  /**
   * Clone the bounding box
   * @returns {BoundingBoxN} New bounding box copy
   */
  clone() {
    return new BoundingBoxN(this.min.clone(), this.max.clone());
  }

  /**
   * Convert to string representation
   * @returns {string} String representation
   */
  toString() {
    return `BoundingBoxN(${this.dimension})[${this.min.toString()} - ${this.max.toString()}]`;
  }

  /**
   * Check if this bounding box is approximately equal to another
   * @param {BoundingBoxN} other - Bounding box to compare
   * @param {number} epsilon - Tolerance (default: 0.0001)
   * @returns {boolean} True if approximately equal
   */
  equals(other, epsilon = 0.0001) {
    if (other.dimension !== this.dimension) {
      return false;
    }
    return this.min.equals(other.min, epsilon) && this.max.equals(other.max, epsilon);
  }

  /**
   * Get the surface normal for a point on the boundary
   * @param {VectorN} point - Point on or near the boundary
   * @returns {VectorN} Normal vector pointing outward
   */
  getSurfaceNormal(point) {
    if (point.dimension !== this.dimension) {
      throw new Error(`Point dimension mismatch: ${point.dimension} vs ${this.dimension}`);
    }
    
    const normal = VectorN.zero(this.dimension);
    const center = this.getCenter();
    const closestDistance = Infinity;
    
    // Find which face the point is closest to
    for (let i = 0; i < this.dimension; i++) {
      const distanceToMin = Math.abs(point.components[i] - this.min.components[i]);
      const distanceToMax = Math.abs(point.components[i] - this.max.components[i]);
      
      if (distanceToMin < distanceToMax) {
        // Closer to min face
        if (distanceToMin < closestDistance) {
          normal.components.fill(0);
          normal.components[i] = -1;
        }
      } else {
        // Closer to max face
        if (distanceToMax < closestDistance) {
          normal.components.fill(0);
          normal.components[i] = 1;
        }
      }
    }
    
    return normal;
  }
}

module.exports = BoundingBoxN;