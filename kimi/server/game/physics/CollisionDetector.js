const VectorN = require('./VectorN');

/**
 * N-dimensional collision detection system
 * Handles ball-to-paddle and ball-to-boundary collisions
 * Supports different paddle shapes per dimension
 */
class CollisionDetector {
  /**
   * @param {number} dimension - Game dimension (2, 3, or 4)
   */
  constructor(dimension) {
    if (dimension < 2 || dimension > 4) {
      throw new Error(`Unsupported dimension: ${dimension}. Only 2D, 3D, and 4D are supported`);
    }
    
    this.dimension = dimension;
  }

  /**
   * Check collision between ball and paddle
   * @param {Ball} ball - Game ball
   * @param {Paddle} paddle - Game paddle
   * @returns {Object|null} Collision data or null if no collision
   */
  checkBallPaddleCollision(ball, paddle) {
    if (!ball.boundingBox || !paddle.boundingBox) {
      return null;
    }
    
    // Quick bounding box check
    if (!this.checkBoundingBoxCollision(ball.boundingBox, paddle.boundingBox)) {
      return null;
    }
    
    // Detailed collision detection based on dimension
    if (this.dimension === 2) {
      return this.checkBallPaddleCollision2D(ball, paddle);
    } else if (this.dimension === 3) {
      return this.checkBallPaddleCollision3D(ball, paddle);
    } else {
      return this.checkBallPaddleCollision4D(ball, paddle);
    }
  }

  /**
   * Check 2D ball-paddle collision
   * @param {Ball} ball - Game ball
   * @param {Paddle} paddle - Game paddle
   * @returns {Object|null} Collision data
   */
  checkBallPaddleCollision2D(ball, paddle) {
    const ballPos = ball.position;
    const paddlePos = paddle.position;
    const paddleSize = paddle.size;
    
    // Calculate closest point on paddle to ball center
    const closestPoint = this.getClosestPointOnBox(ballPos, paddlePos, paddleSize);
    
    // Check distance from ball center to closest point
    const distanceVector = ballPos.clone().subtract(closestPoint);
    const distanceSquared = distanceVector.magnitudeSquared();
    const radiusSquared = ball.radius * ball.radius;
    
    if (distanceSquared <= radiusSquared) {
      // Collision detected
      const normal = this.getCollisionNormal(ballPos, closestPoint);
      const penetrationDepth = Math.sqrt(radiusSquared) - Math.sqrt(distanceSquared);
      
      return {
        collided: true,
        normal: normal,
        penetrationDepth: penetrationDepth,
        contactPoint: closestPoint,
        paddle: paddle
      };
    }
    
    return null;
  }

  /**
   * Check 3D ball-paddle collision
   * @param {Ball} ball - Game ball
   * @param {Paddle} paddle - Game paddle
   * @returns {Object|null} Collision data
   */
  checkBallPaddleCollision3D(ball, paddle) {
    // Similar to 2D but with 3D calculations
    const ballPos = ball.position;
    const paddlePos = paddle.position;
    const paddleSize = paddle.size;
    
    // Calculate closest point on 3D box to ball center
    const closestPoint = this.getClosestPointOnBox(ballPos, paddlePos, paddleSize);
    
    // Check distance
    const distanceVector = ballPos.clone().subtract(closestPoint);
    const distanceSquared = distanceVector.magnitudeSquared();
    const radiusSquared = ball.radius * ball.radius;
    
    if (distanceSquared <= radiusSquared) {
      const normal = this.getCollisionNormal(ballPos, closestPoint);
      const penetrationDepth = Math.sqrt(radiusSquared) - Math.sqrt(distanceSquared);
      
      return {
        collided: true,
        normal: normal,
        penetrationDepth: penetrationDepth,
        contactPoint: closestPoint,
        paddle: paddle
      };
    }
    
    return null;
  }

  /**
   * Check 4D ball-paddle collision
   * @param {Ball} ball - Game ball
   * @param {Paddle} paddle - Game paddle
   * @returns {Object|null} Collision data
   */
  checkBallPaddleCollision4D(ball, paddle) {
    // 4D collision detection (conceptual)
    const ballPos = ball.position;
    const paddlePos = paddle.position;
    const paddleSize = paddle.size;
    
    // Calculate closest point on 4D hyper-box to ball center
    const closestPoint = this.getClosestPointOnBox(ballPos, paddlePos, paddleSize);
    
    // Check distance in 4D space
    const distanceVector = ballPos.clone().subtract(closestPoint);
    const distanceSquared = distanceVector.magnitudeSquared();
    const radiusSquared = ball.radius * ball.radius;
    
    if (distanceSquared <= radiusSquared) {
      const normal = this.getCollisionNormal(ballPos, closestPoint);
      const penetrationDepth = Math.sqrt(radiusSquared) - Math.sqrt(distanceSquared);
      
      return {
        collided: true,
        normal: normal,
        penetrationDepth: penetrationDepth,
        contactPoint: closestPoint,
        paddle: paddle
      };
    }
    
    return null;
  }

  /**
   * Get closest point on box to a point
   * @param {VectorN} point - Point to check
   * @param {VectorN} boxCenter - Box center
   * @param {VectorN} boxSize - Box size
   * @returns {VectorN} Closest point on box
   */
  getClosestPointOnBox(point, boxCenter, boxSize) {
    const closestPoint = VectorN.zero(this.dimension);
    const halfSize = boxSize.clone().multiply(0.5);
    
    for (let i = 0; i < this.dimension; i++) {
      const min = boxCenter.components[i] - halfSize.components[i];
      const max = boxCenter.components[i] + halfSize.components[i];
      
      closestPoint.components[i] = Math.max(min, Math.min(max, point.components[i]));
    }
    
    return closestPoint;
  }

  /**
   * Get collision normal vector
   * @param {VectorN} point1 - First point
   * @param {VectorN} point2 - Second point
   * @returns {VectorN} Normalized normal vector
   */
  getCollisionNormal(point1, point2) {
    const normal = point1.clone().subtract(point2);
    const magnitude = normal.magnitude();
    
    if (magnitude > 0) {
      normal.multiply(1 / magnitude);
    } else {
      // Default normal if points are the same
      normal.components[0] = 1;
    }
    
    return normal;
  }

  /**
   * Check collision between two bounding boxes
   * @param {BoundingBoxN} box1 - First bounding box
   * @param {BoundingBoxN} box2 - Second bounding box
   * @returns {boolean} True if boxes intersect
   */
  checkBoundingBoxCollision(box1, box2) {
    if (box1.dimension !== box2.dimension) {
      return false;
    }
    
    for (let i = 0; i < box1.dimension; i++) {
      if (box1.max.components[i] < box2.min.components[i] || 
          box1.min.components[i] > box2.max.components[i]) {
        return false;
      }
    }
    
    return true;
  }

  /**
   * Check ball collision with game boundaries
   * @param {Ball} ball - Game ball
   * @param {BoundingBoxN} bounds - Game boundaries
   * @returns {Object|null} Collision data or null
   */
  checkBallBoundaryCollision(ball, bounds) {
    const ballPos = ball.position;
    const radius = ball.radius;
    
    let collisionOccurred = false;
    const normal = VectorN.zero(this.dimension);
    const contactPoint = ballPos.clone();
    
    // Check each dimension
    for (let i = 0; i < this.dimension; i++) {
      if (ballPos.components[i] - radius <= bounds.min.components[i]) {
        contactPoint.components[i] = bounds.min.components[i];
        normal.components[i] = -1;
        collisionOccurred = true;
      } else if (ballPos.components[i] + radius >= bounds.max.components[i]) {
        contactPoint.components[i] = bounds.max.components[i];
        normal.components[i] = 1;
        collisionOccurred = true;
      }
    }
    
    if (collisionOccurred) {
      return {
        collided: true,
        normal: normal,
        contactPoint: contactPoint,
        penetrationDepth: radius
      };
    }
    
    return null;
  }

  /**
   * Resolve ball-paddle collision
   * @param {Ball} ball - Game ball
   * @param {Object} collision - Collision data
   * @param {number} maxBounceAngle - Maximum bounce angle
   */
  resolveBallPaddleCollision(ball, collision, maxBounceAngle) {
    if (!collision || !collision.collided) {
      return;
    }
    
    // Reflect ball velocity
    const normal = collision.normal;
    const velocity = ball.velocity;
    
    // Calculate reflection
    const dotProduct = velocity.dot(normal);
    const reflection = normal.clone().multiply(2 * dotProduct);
    velocity.subtract(reflection);
    
    // Add paddle-based direction variation
    if (collision.paddle) {
      const paddleVelocity = collision.paddle.getVelocity();
      const relativeVelocity = paddleVelocity.clone().multiply(0.5);
      velocity.add(relativeVelocity);
      
      // Add position-based angle variation
      const paddleCenter = collision.paddle.getCenter();
      const relativePos = ball.position.clone().subtract(paddleCenter);
      
      // Only apply variation in allowed movement axes
      const movementAxes = collision.paddle.getMovementAxes();
      for (const axis of movementAxes) {
        if (Math.abs(relativePos.components[axis]) > 0.01) {
          const factor = relativePos.components[axis] / (collision.paddle.size.components[axis] / 2);
          velocity.components[axis] += factor * maxBounceAngle * 0.1;
        }
      }
    }
    
    // Limit maximum speed after collision
    const speed = velocity.magnitude();
    const maxSpeed = ball.maxSpeed || 0.05;
    
    if (speed > maxSpeed) {
      velocity.normalize().multiply(maxSpeed);
    }
  }

  /**
   * Resolve ball-boundary collision
   * @param {Ball} ball - Game ball
   * @param {Object} collision - Collision data
   */
  resolveBallBoundaryCollision(ball, collision) {
    if (!collision || !collision.collided) {
      return;
    }
    
    // Reflect velocity
    const normal = collision.normal;
    const velocity = ball.velocity;
    
    const dotProduct = velocity.dot(normal);
    const reflection = normal.clone().multiply(2 * dotProduct);
    velocity.subtract(reflection);
    
    // Apply some energy loss
    velocity.multiply(0.95);
  }

  /**
   * Predict collision time between ball and paddle
   * @param {Ball} ball - Game ball
   * @param {Paddle} paddle - Game paddle
   * @returns {number|null} Estimated time to collision or null
   */
  predictBallPaddleCollision(ball, paddle) {
    // Simple linear prediction
    const relativePos = paddle.position.clone().subtract(ball.position);
    const relativeVel = paddle.velocity.clone().subtract(ball.velocity);
    
    const approachSpeed = relativeVel.magnitude();
    if (approachSpeed < 0.001) {
      return null;
    }
    
    const distance = relativePos.magnitude();
    const estimatedTime = distance / approachSpeed;
    
    // Check if ball is moving towards paddle
    const dotProduct = relativePos.dot(relativeVel);
    if (dotProduct > 0) {
      return null; // Moving away
    }
    
    return Math.max(0, estimatedTime);
  }

  /**
   * Get collision manifold for multiple contacts
   * @param {Ball} ball - Game ball
   * @param {Array} paddles - Array of paddles
   * @returns {Array} Array of collision data
   */
  getCollisionManifold(ball, paddles) {
    const collisions = [];
    
    for (const paddle of paddles) {
      const collision = this.checkBallPaddleCollision(ball, paddle);
      if (collision) {
        collisions.push(collision);
      }
    }
    
    // Sort by penetration depth (deepest first)
    collisions.sort((a, b) => b.penetrationDepth - a.penetrationDepth);
    
    return collisions;
  }
}

module.exports = CollisionDetector;