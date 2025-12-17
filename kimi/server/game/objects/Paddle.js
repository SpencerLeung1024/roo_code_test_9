const VectorN = require('../physics/VectorN');
const BoundingBoxN = require('./BoundingBoxN');
const { GAME_SETTINGS } = require('../../../shared/constants');

/**
 * Paddle object for multi-dimensional Pong
 * Handles player/AI paddle movement and collision
 */
class Paddle {
  /**
   * @param {number} dimension - Game dimension (2, 3, or 4)
   * @param {number} side - Which side this paddle guards (0-3 for 2D, 0-5 for 3D, 0-7 for 4D)
   * @param {VectorN} position - Initial position
   * @param {VectorN} size - Paddle size in each dimension
   */
  constructor(dimension, side, position, size) {
    if (dimension < 2 || dimension > 4) {
      throw new Error(`Unsupported dimension: ${dimension}. Only 2D, 3D, and 4D are supported`);
    }
    
    this.dimension = dimension;
    this.side = side;
    this.position = position || VectorN.zero(dimension);
    this.size = size || this.getDefaultSize();
    this.velocity = VectorN.zero(dimension);
    
    // Game area bounds
    this.bounds = null;
    
    // Movement constraints based on side
    this.movementAxes = this.getMovementAxes();
    
    // Collision detection
    this.boundingBox = null;
    this.updateBoundingBox();
    
    // Player/AI properties
    this.playerType = 'human'; // 'human', 'computer', or 'wall'
    this.targetPosition = this.position.clone();
  }

  /**
   * Get default paddle size based on dimension
   * @returns {VectorN} Default size
   */
  getDefaultSize() {
    const paddleSize = GAME_SETTINGS.PADDLE_SIZE_2D;
    const size = VectorN.zero(this.dimension).fill(paddleSize);
    
    // Make paddle thinner in the axis it guards
    const guardAxis = this.getGuardAxis();
    size.components[guardAxis] = paddleSize * 0.2;
    
    return size;
  }

  /**
   * Get the axis this paddle guards
   * @returns {number} Guard axis index
   */
  getGuardAxis() {
    // Map sides to guard axes based on dimension
    if (this.dimension === 2) {
      // 2D: sides 0,2 guard X axis; sides 1,3 guard Y axis
      return this.side % 2;
    } else if (this.dimension === 3) {
      // 3D: more complex mapping for cube faces
      const axisMap = [0, 0, 1, 1, 2, 2]; // X, X, Y, Y, Z, Z
      return axisMap[this.side] || 0;
    } else {
      // 4D: even more complex mapping
      const axisMap = [0, 0, 1, 1, 2, 2, 3, 3]; // X, X, Y, Y, Z, Z, W, W
      return axisMap[this.side] || 0;
    }
  }

  /**
   * Get axes this paddle can move along
   * @returns {number[]} Array of axis indices
   */
  getMovementAxes() {
    const guardAxis = this.getGuardAxis();
    const axes = [];
    
    // Paddle can move in all axes except the one it guards
    for (let i = 0; i < this.dimension; i++) {
      if (i !== guardAxis) {
        axes.push(i);
      }
    }
    
    return axes;
  }

  /**
   * Get the normal vector for collision response
   * @param {VectorN} ballPosition - Ball position for context
   * @returns {VectorN} Normal vector
   */
  getCollisionNormal(ballPosition) {
    const normal = VectorN.zero(this.dimension);
    const guardAxis = this.getGuardAxis();
    
    // Determine which direction the paddle faces
    const center = this.getCenter();
    if (ballPosition.components[guardAxis] < center.components[guardAxis]) {
      normal.components[guardAxis] = -1;
    } else {
      normal.components[guardAxis] = 1;
    }
    
    return normal;
  }

  /**
   * Update paddle bounding box
   */
  updateBoundingBox() {
    this.boundingBox = BoundingBoxN.fromCenterSize(this.position, this.size);
  }

  /**
   * Set game area bounds
   * @param {BoundingBoxN} bounds - Game area bounds
   */
  setBounds(bounds) {
    if (bounds.dimension !== this.dimension) {
      throw new Error(`Bounds dimension mismatch: ${bounds.dimension} vs ${this.dimension}`);
    }
    this.bounds = bounds;
  }

  /**
   * Move paddle based on input
   * @param {VectorN} input - Input direction (only movement axes are used)
   * @param {number} deltaTime - Time delta
   */
  move(input, deltaTime) {
    if (input.dimension !== this.dimension) {
      throw new Error(`Input dimension mismatch: ${input.dimension} vs ${this.dimension}`);
    }
    
    // Only allow movement in allowed axes
    const movement = VectorN.zero(this.dimension);
    for (const axis of this.movementAxes) {
      movement.components[axis] = input.components[axis];
    }
    
    // Calculate target velocity
    const targetVelocity = movement.multiply(GAME_SETTINGS.PADDLE_SPEED);
    
    // Smooth velocity change
    this.velocity.lerp(targetVelocity, 0.1);
    
    // Limit maximum speed
    const speed = this.velocity.magnitude();
    if (speed > GAME_SETTINGS.PADDLE_MAX_SPEED) {
      this.velocity.normalize().multiply(GAME_SETTINGS.PADDLE_MAX_SPEED);
    }
    
    // Update position
    const displacement = this.velocity.clone().multiply(deltaTime);
    this.position.add(displacement);
    
    // Constrain to bounds
    this.constrainToBounds();
    
    // Update bounding box
    this.updateBoundingBox();
  }

  /**
   * Constrain paddle position to game bounds
   */
  constrainToBounds() {
    if (!this.bounds) {
      return;
    }
    
    const halfSize = this.size.clone().multiply(0.5);
    
    for (let i = 0; i < this.dimension; i++) {
      // Only constrain axes that this paddle can move in
      if (this.movementAxes.includes(i)) {
        const minBound = this.bounds.min.components[i] + halfSize.components[i];
        const maxBound = this.bounds.max.components[i] - halfSize.components[i];
        
        this.position.components[i] = Math.max(minBound, 
          Math.min(maxBound, this.position.components[i]));
      }
    }
  }

  /**
   * Update AI paddle (simple tracking)
   * @param {Ball} ball - Game ball
   * @param {number} deltaTime - Time delta
   */
  updateAI(ball, deltaTime) {
    if (this.playerType !== 'computer') {
      return;
    }
    
    const ballPos = ball.getPosition();
    const paddleCenter = this.getCenter();
    
    // Calculate target position based on ball position
    const target = this.position.clone();
    
    // Only track in allowed movement axes
    for (const axis of this.movementAxes) {
      const ballCoord = ballPos.components[axis];
      const paddleCoord = paddleCenter.components[axis];
      
      // Add some error for more human-like behavior
      const error = (Math.random() - 0.5) * GAME_SETTINGS.COMPUTER_ERROR;
      const targetCoord = ballCoord + error;
      
      // Limit AI reaction speed
      const diff = targetCoord - paddleCoord;
      const maxMove = GAME_SETTINGS.COMPUTER_MAX_SPEED * deltaTime;
      
      if (Math.abs(diff) > maxMove) {
        target.components[axis] = this.position.components[axis] + 
          Math.sign(diff) * maxMove;
      } else {
        target.components[axis] = this.position.components[axis] + diff;
      }
    }
    
    // Move towards target
    const direction = target.subtract(this.position).normalize();
    this.move(direction, deltaTime);
  }

  /**
   * Set player type
   * @param {string} type - 'human', 'computer', or 'wall'
   */
  setPlayerType(type) {
    if (!['human', 'computer', 'wall'].includes(type)) {
      throw new Error(`Invalid player type: ${type}`);
    }
    this.playerType = type;
  }

  /**
   * Get paddle position
   * @returns {VectorN} Current position
   */
  getPosition() {
    return this.position.clone();
  }

  /**
   * Get paddle center position
   * @returns {VectorN} Center position
   */
  getCenter() {
    return this.position.clone();
  }

  /**
   * Get paddle velocity
   * @returns {VectorN} Current velocity
   */
  getVelocity() {
    return this.velocity.clone();
  }

  /**
   * Get paddle size
   * @returns {VectorN} Paddle size
   */
  getSize() {
    return this.size.clone();
  }

  /**
   * Set paddle position
   * @param {VectorN} position - New position
   */
  setPosition(position) {
    if (position.dimension !== this.dimension) {
      throw new Error(`Position dimension mismatch: ${position.dimension} vs ${this.dimension}`);
    }
    this.position = position.clone();
    this.updateBoundingBox();
  }

  /**
   * Get paddle state for network transmission
   * @returns {Object} Paddle state
   */
  getState() {
    return {
      position: this.position.toArray(),
      velocity: this.velocity.toArray(),
      size: this.size.toArray(),
      side: this.side,
      playerType: this.playerType
    };
  }

  /**
   * Set paddle state from network data
   * @param {Object} state - Paddle state
   */
  setState(state) {
    this.position = VectorN.from(state.position);
    this.velocity = VectorN.from(state.velocity);
    this.size = VectorN.from(state.size);
    this.side = state.side;
    this.playerType = state.playerType;
    this.updateBoundingBox();
  }

  /**
   * Clone the paddle
   * @returns {Paddle} New paddle copy
   */
  clone() {
    const paddle = new Paddle(this.dimension, this.side, this.position, this.size);
    paddle.velocity = this.velocity.clone();
    paddle.playerType = this.playerType;
    paddle.targetPosition = this.targetPosition.clone();
    if (this.bounds) {
      paddle.bounds = this.bounds.clone();
    }
    return paddle;
  }
}

module.exports = Paddle;