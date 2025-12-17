/**
 * PhysicsEngine - N-Dimensional Physics System for Pong
 *
 * Handles ball movement, collision detection, and paddle interactions
 * for 2D, 3D, and 4D game variants.
 *
 * Coordinate Space:
 * - All axes normalized to [-1, 1]
 * - Ball position: N-dimensional array
 * - Ball velocity: N-dimensional array (direction * speed)
 *
 * Face Indexing Formula: faceIndex = 2 * axis + (sign > 0 ? 1 : 0)
 * Each axis has: negative side at even index, positive side at odd index
 *
 * 2D (4 faces):
 *   0=Left(-X), 1=Right(+X), 2=Bottom(-Y), 3=Top(+Y)
 *
 * 3D (6 faces):
 *   0=Left(-X), 1=Right(+X), 2=Bottom(-Y), 3=Top(+Y), 4=Back(-Z), 5=Front(+Z)
 *
 * 4D (8 faces):
 *   0=Left(-X), 1=Right(+X), 2=Bottom(-Y), 3=Top(+Y),
 *   4=Back(-Z), 5=Front(+Z), 6=Ana(-W), 7=Kata(+W)
 */

import { VectorMath } from './VectorMath.js';
import { SIDE_TYPES } from '../../shared/constants.js';

/**
 * Physics event types returned from update
 */
export const PHYSICS_EVENTS = {
  WALL_BOUNCE: 'wall_bounce',
  PADDLE_HIT: 'paddle_hit',
  SCORE: 'score',
  RESET: 'reset'
};

/**
 * PhysicsEngine class - handles N-dimensional game physics
 */
export class PhysicsEngine {
  /**
   * Create a physics engine
   * @param {number} dimension - 2, 3, or 4
   * @param {Object} settings - Game settings
   */
  constructor(dimension, settings) {
    this.dimension = dimension;
    this.settings = settings;
    
    // Number of faces = 2 * dimensions
    this.numFaces = 2 * dimension;
    
    // Normalized play area: [-1, 1] on all axes
    this.boundaryMin = -1;
    this.boundaryMax = 1;
    
    // Small epsilon to push ball away from walls after collision
    this.collisionEpsilon = 0.001;
    
    // Maximum bounce angle in radians (from perpendicular)
    this.maxBounceAngle = (settings.maxBounceAngle || 75) * Math.PI / 180;
    
    // Get paddle size for current dimension
    const dimensionKey = `${dimension}d`;
    this.paddleSize = settings.paddleSize?.[dimensionKey] || 0.3;
    
    console.log(`[PhysicsEngine] Created for ${dimension}D with ${this.numFaces} faces`);
    console.log(`[PhysicsEngine] Paddle size: ${this.paddleSize}, Max bounce: ${settings.maxBounceAngle}°`);
  }

  /**
   * Get the axis index for a given face
   * @param {number} faceIndex - Face index (0 to 2*dimension - 1)
   * @returns {number} Axis index (0=X, 1=Y, 2=Z, 3=W)
   */
  getFaceAxis(faceIndex) {
    return Math.floor(faceIndex / 2);
  }

  /**
   * Get the sign for a given face (-1 for negative, +1 for positive)
   * @param {number} faceIndex - Face index
   * @returns {number} -1 or +1
   */
  getFaceSign(faceIndex) {
    return (faceIndex % 2 === 0) ? -1 : 1;
  }

  /**
   * Get the normal vector for a face (pointing inward)
   * @param {number} faceIndex - Face index
   * @returns {number[]} Normal vector
   */
  getFaceNormal(faceIndex) {
    const axis = this.getFaceAxis(faceIndex);
    const sign = this.getFaceSign(faceIndex);
    const normal = VectorMath.zero(this.dimension);
    // Inward normal: opposite of face direction
    normal[axis] = -sign;
    return normal;
  }

  /**
   * Main physics update - call each tick
   * @param {Object} gameState - Current game state
   * @param {number} deltaTime - Time since last update in seconds
   * @returns {Array} Array of physics events that occurred
   */
  update(gameState, deltaTime) {
    const events = [];
    const ball = gameState.ball;
    const speed = this.settings.pointSpeed;
    
    // Move ball
    const velocity = ball.velocity;
    const movement = VectorMath.scale(velocity, deltaTime);
    ball.position = VectorMath.add(ball.position, movement);
    
    // Check for boundary collisions on all axes
    for (let axis = 0; axis < this.dimension; axis++) {
      const pos = ball.position[axis];
      
      if (pos <= this.boundaryMin) {
        // Hit negative side of this axis
        const faceIndex = axis * 2; // e.g., 0=left, 2=bottom
        const event = this.handleBoundaryCollision(gameState, faceIndex, axis, -1);
        if (event) events.push(event);
      } else if (pos >= this.boundaryMax) {
        // Hit positive side of this axis
        const faceIndex = axis * 2 + 1; // e.g., 1=right, 3=top
        const event = this.handleBoundaryCollision(gameState, faceIndex, axis, 1);
        if (event) events.push(event);
      }
    }
    
    return events;
  }

  /**
   * Handle a boundary collision
   * @param {Object} gameState - Game state
   * @param {number} faceIndex - Which face was hit
   * @param {number} axis - Which axis
   * @param {number} sign - Direction (-1 or +1)
   * @returns {Object|null} Physics event
   */
  handleBoundaryCollision(gameState, faceIndex, axis, sign) {
    const ball = gameState.ball;
    const sideType = gameState.getSideType(faceIndex);
    
    console.log(`[PhysicsEngine] Ball hit face ${faceIndex} (axis ${axis}, sign ${sign}), type: ${sideType}`);
    
    if (sideType === SIDE_TYPES.WALL) {
      // Simple wall bounce - reflect velocity on this axis
      return this.bounceOffWall(ball, axis, sign);
    } else {
      // Player or AI face - check paddle collision
      const paddlePosition = gameState.getPaddlePosition(faceIndex);
      
      if (this.checkPaddleCollision(ball, paddlePosition, axis)) {
        // Hit the paddle!
        return this.bounceOffPaddle(ball, paddlePosition, axis, sign);
      } else {
        // Missed the paddle - score!
        return this.handleScore(ball, faceIndex);
      }
    }
  }

  /**
   * Bounce ball off a wall (simple reflection)
   * @param {Object} ball - Ball state
   * @param {number} axis - Axis of collision
   * @param {number} sign - Direction (-1 or +1)
   * @returns {Object} Wall bounce event
   */
  bounceOffWall(ball, axis, sign) {
    // Reflect velocity on this axis
    ball.velocity[axis] = -ball.velocity[axis];
    
    // Push ball back inside boundary
    const boundary = sign > 0 ? this.boundaryMax : this.boundaryMin;
    ball.position[axis] = boundary - sign * this.collisionEpsilon;
    
    console.log(`[PhysicsEngine] Wall bounce on axis ${axis}`);
    
    return {
      type: PHYSICS_EVENTS.WALL_BOUNCE,
      axis,
      position: VectorMath.clone(ball.position)
    };
  }

  /**
   * Check if ball is within paddle bounds
   * @param {Object} ball - Ball state
   * @param {number[]} paddlePosition - Paddle position (N-1 dimensions)
   * @param {number} collisionAxis - The axis perpendicular to the paddle face
   * @returns {boolean} True if ball hit paddle
   */
  checkPaddleCollision(ball, paddlePosition, collisionAxis) {
    // Get ball position on the paddle plane (remove collision axis)
    const ballOnPlane = VectorMath.removeComponent(ball.position, collisionAxis);
    
    // Paddle bounds (paddle position is center, paddleSize is half-extent)
    const halfSize = this.paddleSize;
    
    // Check each tangent axis
    for (let i = 0; i < ballOnPlane.length; i++) {
      const paddleCoord = paddlePosition[i] || 0;
      const ballCoord = ballOnPlane[i];
      
      // Is ball within paddle range on this axis?
      if (Math.abs(ballCoord - paddleCoord) > halfSize) {
        console.log(`[PhysicsEngine] Paddle miss: ball at ${ballCoord}, paddle at ${paddleCoord} ± ${halfSize}`);
        return false;
      }
    }
    
    console.log(`[PhysicsEngine] Paddle hit! Ball on plane: [${ballOnPlane.join(', ')}], Paddle: [${paddlePosition.join(', ')}]`);
    return true;
  }

  /**
   * Bounce ball off a paddle with angle modification
   * @param {Object} ball - Ball state
   * @param {number[]} paddlePosition - Paddle position
   * @param {number} axis - Collision axis
   * @param {number} sign - Direction (-1 or +1)
   * @returns {Object} Paddle hit event
   */
  bounceOffPaddle(ball, paddlePosition, axis, sign) {
    // Get current speed (preserve energy)
    const speed = VectorMath.magnitude(ball.velocity);
    
    // Get ball position on paddle plane
    const ballOnPlane = VectorMath.removeComponent(ball.position, axis);
    
    // Calculate offset from paddle center, normalized to [-1, 1]
    const halfSize = this.paddleSize;
    const offset = [];
    for (let i = 0; i < ballOnPlane.length; i++) {
      const paddleCoord = paddlePosition[i] || 0;
      const ballCoord = ballOnPlane[i];
      // Normalize offset: -1 at left edge, 0 at center, +1 at right edge
      const normalizedOffset = (ballCoord - paddleCoord) / halfSize;
      offset.push(Math.max(-1, Math.min(1, normalizedOffset)));
    }
    
    // Calculate new velocity direction
    // Start with basic reflection on collision axis
    const newVelocity = VectorMath.clone(ball.velocity);
    newVelocity[axis] = -ball.velocity[axis];
    
    // Add angle modification based on hit offset
    // The tangent components get adjusted based on where ball hit paddle
    let tangentIdx = 0;
    for (let i = 0; i < this.dimension; i++) {
      if (i !== axis) {
        // Add contribution from offset
        const angleContribution = offset[tangentIdx] * Math.sin(this.maxBounceAngle);
        newVelocity[i] += angleContribution * speed * 0.5;
        tangentIdx++;
      }
    }
    
    // Normalize and scale to preserve speed (with optional increase)
    const speedIncrease = this.settings.pointSpeedIncrease || 0;
    const newSpeed = Math.min(
      speed + speedIncrease,
      this.settings.maxPointSpeed || speed * 2
    );
    
    ball.velocity = VectorMath.scale(VectorMath.normalize(newVelocity), newSpeed);
    
    // Push ball back inside boundary
    const boundary = sign > 0 ? this.boundaryMax : this.boundaryMin;
    ball.position[axis] = boundary - sign * this.collisionEpsilon;
    
    console.log(`[PhysicsEngine] Paddle bounce! Offset: [${offset.join(', ')}], New velocity: [${ball.velocity.map(v => v.toFixed(2)).join(', ')}]`);
    
    return {
      type: PHYSICS_EVENTS.PADDLE_HIT,
      faceIndex: axis * 2 + (sign > 0 ? 1 : 0),
      axis,
      offset,
      position: VectorMath.clone(ball.position)
    };
  }

  /**
   * Handle a score (ball passed paddle)
   * @param {Object} ball - Ball state
   * @param {number} faceIndex - Face that was scored on
   * @returns {Object} Score event
   */
  handleScore(ball, faceIndex) {
    console.log(`[PhysicsEngine] SCORE! Face ${faceIndex} was scored on.`);
    
    return {
      type: PHYSICS_EVENTS.SCORE,
      faceIndex,
      position: VectorMath.clone(ball.position)
    };
  }

  /**
   * Reset ball to center with random direction
   * @param {Object} ball - Ball state to reset
   * @param {number} excludeFace - Optional face to avoid (ball goes away from this face)
   */
  resetBall(ball, excludeFace = null) {
    // Reset position to center
    ball.position = VectorMath.zero(this.dimension);
    
    // Generate random direction
    let direction = VectorMath.randomDirection(this.dimension);
    
    // If excluding a face, ensure ball goes away from it
    if (excludeFace !== null) {
      const excludeAxis = this.getFaceAxis(excludeFace);
      const excludeSign = this.getFaceSign(excludeFace);
      
      // If ball is heading toward excluded face, flip that component
      if (Math.sign(direction[excludeAxis]) === excludeSign) {
        direction[excludeAxis] = -direction[excludeAxis];
      }
    }
    
    // Ensure direction has some component on each axis (avoid boring straight shots)
    const minComponent = 0.1;
    for (let i = 0; i < this.dimension; i++) {
      if (Math.abs(direction[i]) < minComponent) {
        direction[i] = (Math.random() > 0.5 ? 1 : -1) * minComponent;
      }
    }
    
    // Normalize and apply speed
    direction = VectorMath.normalize(direction);
    const speed = this.settings.pointSpeed;
    ball.velocity = VectorMath.scale(direction, speed);
    
    console.log(`[PhysicsEngine] Ball reset. Direction: [${direction.map(d => d.toFixed(2)).join(', ')}], Speed: ${speed}`);
    
    return {
      type: PHYSICS_EVENTS.RESET,
      position: VectorMath.clone(ball.position),
      velocity: VectorMath.clone(ball.velocity)
    };
  }

  /**
   * Get valid paddle movement bounds for a player on a face
   * Paddle position is (N-1) dimensional, moving within the face plane
   * @param {number} faceIndex - Face index
   * @returns {Object} { min, max } bounds for paddle position
   */
  getPaddleBounds(faceIndex) {
    const paddleDimension = this.dimension - 1;
    
    // Paddle can move from -(1-paddleSize) to +(1-paddleSize)
    // This keeps the paddle fully within the [-1, 1] boundary
    const maxExtent = 1 - this.paddleSize;
    
    return {
      min: VectorMath.fill(paddleDimension, -maxExtent),
      max: VectorMath.fill(paddleDimension, maxExtent)
    };
  }

  /**
   * Clamp paddle position to valid bounds
   * @param {number[]} position - Paddle position
   * @param {number} faceIndex - Face the paddle is on
   * @returns {number[]} Clamped position
   */
  clampPaddlePosition(position, faceIndex) {
    const bounds = this.getPaddleBounds(faceIndex);
    return VectorMath.clampToVectors(position, bounds.min, bounds.max);
  }

  /**
   * Convert normalized position [-1, 1] to world units
   * @param {number[]} normalizedPos - Position in normalized space
   * @returns {number[]} Position in world units
   */
  toWorldPosition(normalizedPos) {
    const playAreaSize = this.settings.playAreaSize || 10;
    const halfSize = playAreaSize / 2;
    return VectorMath.scale(normalizedPos, halfSize);
  }

  /**
   * Convert world position to normalized space [-1, 1]
   * @param {number[]} worldPos - Position in world units
   * @returns {number[]} Position in normalized space
   */
  toNormalizedPosition(worldPos) {
    const playAreaSize = this.settings.playAreaSize || 10;
    const halfSize = playAreaSize / 2;
    return VectorMath.scale(worldPos, 1 / halfSize);
  }

  /**
   * Update settings (e.g., after configuration change)
   * @param {Object} newSettings - New settings object
   */
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    this.maxBounceAngle = (this.settings.maxBounceAngle || 75) * Math.PI / 180;
    
    const dimensionKey = `${this.dimension}d`;
    this.paddleSize = this.settings.paddleSize?.[dimensionKey] || 0.3;
    
    console.log(`[PhysicsEngine] Settings updated. Paddle size: ${this.paddleSize}`);
  }
}

export default PhysicsEngine;
