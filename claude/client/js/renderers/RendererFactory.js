/**
 * RendererFactory - Factory for creating dimension-specific renderers
 * 
 * Creates the appropriate renderer based on game dimension.
 */

import { Renderer2D } from './Renderer2D.js';
import { Renderer3D } from './Renderer3D.js';
import { Renderer4D } from './Renderer4D.js';

/**
 * Create a renderer for the specified dimension
 * @param {HTMLCanvasElement} container - The canvas element
 * @param {number} dimension - The game dimension (2, 3, or 4)
 * @returns {BaseRenderer} The appropriate renderer instance
 */
export function createRenderer(container, dimension) {
  switch (dimension) {
    case 2:
      return new Renderer2D(container);
    case 3:
      return new Renderer3D(container);
    case 4:
      return new Renderer4D(container);
    default:
      console.warn(`Unknown dimension ${dimension}, defaulting to 2D`);
      return new Renderer2D(container);
  }
}

/**
 * Check if a renderer supports a specific dimension
 * @param {number} dimension - The dimension to check
 * @returns {boolean} Whether the dimension is supported
 */
export function isDimensionSupported(dimension) {
  return dimension === 2 || dimension === 3 || dimension === 4;
}

/**
 * Get the display name for a dimension
 * @param {number} dimension - The dimension
 * @returns {string} Human-readable name
 */
export function getDimensionName(dimension) {
  switch (dimension) {
    case 2:
      return '2D Classic';
    case 3:
      return '3D Cube';
    case 4:
      return '4D Hypercube';
    default:
      return `${dimension}D`;
  }
}

/**
 * Get description for a dimension
 * @param {number} dimension - The dimension
 * @returns {string} Description of the game mode
 */
export function getDimensionDescription(dimension) {
  switch (dimension) {
    case 2:
      return 'Classic 2D Pong with up to 4 players on a square';
    case 3:
      return '3D Pong in a cube with up to 6 players';
    case 4:
      return '4D Pong in a hypercube with up to 8 players';
    default:
      return '';
  }
}
