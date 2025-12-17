const VectorN = require('../physics/VectorN');
const BoundingBoxN = require('./BoundingBoxN');
const { GAME_SETTINGS } = require('../../../shared/constants');

/**
 * Ball object for multi-dimensional Pong
 * Handles physics, collision detection, and movement
 */
class Ball {
  /**
   * @param {number} dimension - Game dimension (2, 3, or 4)
   * @param {VectorN} initialPosition - Initial position
   * @param {VectorN} initialVelocity - Initial velocity
   */
  constructor(dimension, initialPosition, initialVelocity) {
    if (dimension < 2 || dimension > 4) {
      throw new Error(`Unsupported dimension: ${dimension}. Only 2D, 3D, and 4D are supported`);
    }
    
    this.dimension = dimension;
    this.position = initialPosition || VectorN.zero(dimension);
    this.velocity = initialVelocity || VectorN.zero(dimension);
    this.radius = GAME_SETTINGS.BALL_RADIUS;
    this.maxSpeed = GAME_SETTINGS.BALL_MAX_SPEED;
    
    // Game area bounds will be set when game starts
    this.bounds = null;
    
    // Collision detection
    this.boundingBox = null;
    this.updateBoundingBox();
  }

  /**
   * Update the ball's bounding box based on current position
   */
  updateBoundingBox() {
    const min = this.position.clone().subtract(VectorN.zero(this.dimension).fill(this.radius));
    const max = this.position.clone().add(VectorN.zero(this.dimension).fill(this.radius));
    this.boundingBox = new BoundingBoxN(min, max);
  }

  /**
   * Set the game area bounds
   * @param {BoundingBoxN} bounds - Game area bounds
   */
  setBounds(bounds) {
    if (bounds.dimension !== this.dimension) {
      throw new Error(`Bounds dimension mismatch: ${bounds.dimension} vs ${this.dimension}`);
    }
    this.bounds = bounds;
  }

  /**
   * Update ball position based on velocity
   * @param {number} deltaTime - Time delta since last update
   */
  update(deltaTime) {
    // Apply friction
    this.velocity.multiply(GAME_SETTINGS.FRICTION);
    
    // Limit maximum speed
    const speed = this.velocity.magnitude();
    if (speed > this.maxSpeed) {
      this.velocity.normalize().multiply(this.maxSpeed);
    }
    
    // Update position
    const displacement = this.velocity.clone().multiply(deltaTime);
    this.position.add(displacement);
    
    // Update bounding box
    this.updateBoundingBox();
    
    // Check boundary collisions
    this.checkBoundaryCollisions();
  }

  /**
   * Check and handle collisions with game boundaries
   */
  checkBoundaryCollisions() {
    if (!this.bounds) {
      return;
    }
    
    let collisionOccurred = false;
    const normal = VectorN.zero(this.dimension);
    
    // Check each dimension for boundary collision
    for (let i = 0; i < this.dimension; i++) {
      if (this.position.components[i] - this.radius <= this.bounds.min.components[i]) {
        this.position.components[i] = this.bounds.min.components[i] + this.radius;
        this.velocity.components[i] = Math.abs(this.velocity.components[i]);
        normal.set(i, -1);
        collisionOccurred = true;
      } else if (this.position.components[i] + this.radius >= this.bounds.max.components[i]) {
        this.position.components[i] = this.bounds.max.components[i] - this.radius;
        this.velocity.components[i] = -Math.abs(this.velocity.components[i]);
        normal.set(i, 1);
        collisionOccurred = true;
      }
    }
    
    if (collisionOccurred) {
      // Apply some energy loss on boundary collision
      this.velocity.multiply(0.95);
    }
  }

  /**
   * Check collision with a paddle
   * @param {Paddle} paddle - Paddle to check collision with
   * @returns {boolean} True if collision occurred
   */
  checkPaddleCollision(paddle) {
    if (!paddle.boundingBox) {
      return false;
    }
    
    // Check if ball intersects with paddle bounding box
    if (!paddle.boundingBox.intersectsSphere(this.position, this.radius)) {
      return false;
    }
    
    // Get collision normal from paddle
    const normal = paddle.getCollisionNormal(this.position);
    
    // Reflect ball velocity
    this.velocity.reflect(normal);
    
    // Add some speed based on paddle movement
    const paddleVelocity = paddle.getVelocity();
    if (paddleVelocity.magnitude() > 0.01) {
      this.velocity.add(paddleVelocity.clone().multiply(0.5));
    }
    
    // Limit speed after collision
    const speed = this.velocity.magnitude();
    if (speed > this.maxSpeed) {
      this.velocity.normalize().multiply(this.maxSpeed);
    }
    
    // Move ball outside of paddle to prevent sticking
    this.resolvePaddleCollision(paddle);
    
    return true;
  }

  /**
   * Resolve paddle collision by moving ball outside paddle
   * @param {Paddle} paddle - Paddle that was hit
   */
  resolvePaddleCollision(paddle) {
    const paddleCenter = paddle.getPosition();
    const direction = this.position.clone().subtract(paddleCenter).normalize();
    
    // Move ball just outside paddle bounds
    const newPosition = paddleCenter.clone().add(
      direction.multiply(paddle.getSize().magnitude() / 2 + this.radius + 0.01)
    );
    
    this.position = newPosition;
    this.updateBoundingBox();
  }

  /**
   * Reset ball to center with random velocity
   * @param {VectorN} center - Center position
   */
  reset(center) {
    this.position = center.clone();
    
    // Generate random velocity
    const velocity = VectorN.zero(this.dimension);
    const baseSpeed = GAME_SETTINGS.BALL_SPEED;
    
    // Random direction in first two dimensions
    const angle = Math.random() * Math.PI * 2;
    velocity.components[0] = Math.cos(angle) * baseSpeed;
    velocity.components[1] = Math.sin(angle) * baseSpeed;
    
    // Add small random components for higher dimensions
    for (let i = 2; i < this.dimension; i++) {
      velocity.components[i] = (Math.random() - 0.5) * baseSpeed * 0.5;
    }
    
    this.velocity = velocity;
    this.updateBoundingBox();
  }

  /**
   * Get ball position
   * @returns {VectorN} Current position
   */
  getPosition() {
    return this.position.clone();
  }

  /**
   * Get ball velocity
   * @returns {VectorN} Current velocity
   */
  getVelocity() {
    return this.velocity.clone();
  }

  /**
   * Set ball velocity
   * @param {VectorN} velocity - New velocity
   */
  setVelocity(velocity) {
    if (velocity.dimension !== this.dimension) {
      throw new Error(`Velocity dimension mismatch: ${velocity.dimension} vs ${this.dimension}`);
    }
    this.velocity = velocity.clone();
  }

  /**
   * Get ball radius
   * @returns {number} Ball radius
   */
  getRadius() {
    return this.radius;
  }

  /**
   * Get ball state for network transmission
   * @returns {Object} Ball state
   */
  getState() {
    return {
      position: this.position.toArray(),
      velocity: this.velocity.toArray(),
      radius: this.radius
    };
  }

  /**
   * Set ball state from network data
   * @param {Object} state - Ball state
   */
  setState(state) {
    this.position = VectorN.from(state.position);
    this.velocity = VectorN.from(state.velocity);
    this.radius = state.radius;
    this.updateBoundingBox();
  }

  /**
   * Clone the ball
   * @returns {Ball} New ball copy
   */
  clone() {
    const ball = new Ball(this.dimension, this.position, this.velocity);
    ball.radius = this.radius;
    ball.maxSpeed = this.maxSpeed;
    if (this.bounds) {
      ball.bounds = this.bounds.clone();
    }
    return ball;
  }
}

module.exports = Ball;