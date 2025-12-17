/**
 * BaseRenderer - Base class for all Pong renderers
 * 
 * Provides common functionality for Three.js scene setup, camera management,
 * and rendering across all game dimensions.
 */

import * as THREE from 'three';
import { COLORS } from '/shared/constants.js';

export class BaseRenderer {
  constructor(container, dimension) {
    this.container = container;
    this.dimension = dimension;
    this.playerFace = -1;
    
    // Three.js core components
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    
    // Game objects
    this.ball = null;
    this.ballTrail = [];
    this.paddles = new Map();
    this.playArea = null;
    
    // State interpolation
    this.previousState = null;
    this.currentState = null;
    this.interpolationAlpha = 0;
    this.lastStateTime = 0;
    
    // Visual effects
    this.particles = [];
    this.scoreAnimations = [];
    
    // NOTE: Do NOT call this.init() here - subclasses must call it
    // after their own properties are initialized
  }
  
  /**
   * Initialize Three.js scene, camera, renderer
   */
  init() {
    // Create scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.BACKGROUND);
    
    // Create renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.container,
      antialias: true,
      alpha: false
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    // Setup camera (overridden by subclasses)
    this.setupCamera();
    
    // Setup lighting
    this.setupLighting();
    
    // Setup play area (overridden by subclasses)
    this.setupPlayArea();
    
    // Setup ball
    this.setupBall();
    
    // Handle window resize
    window.addEventListener('resize', () => this.onWindowResize());
  }
  
  /**
   * Setup camera - override in subclasses
   */
  setupCamera() {
    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 0, 5);
  }
  
  /**
   * Setup scene lighting
   */
  setupLighting() {
    // Ambient light for base visibility
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    this.scene.add(ambientLight);
    
    // Main directional light
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.7);
    directionalLight.position.set(5, 10, 7);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    this.scene.add(directionalLight);
  }
  
  /**
   * Setup play area - override in subclasses
   */
  setupPlayArea() {
    // Implemented by subclasses
  }
  
  /**
   * Setup ball with glow effect
   */
  setupBall() {
    // Ball geometry
    const geometry = new THREE.SphereGeometry(0.1, 32, 32);
    const material = new THREE.MeshStandardMaterial({
      color: COLORS.BALL,
      emissive: COLORS.BALL,
      emissiveIntensity: 0.5
    });
    
    this.ball = new THREE.Mesh(geometry, material);
    this.scene.add(this.ball);
    
    // Add point light on ball for glow effect
    const ballLight = new THREE.PointLight(0xffffff, 0.5, 3);
    this.ball.add(ballLight);
    
    // Initialize ball trail
    this.initBallTrail();
  }
  
  /**
   * Initialize ball trail for motion visualization
   */
  initBallTrail() {
    const trailLength = 10;
    for (let i = 0; i < trailLength; i++) {
      const geometry = new THREE.SphereGeometry(0.05 * (1 - i / trailLength), 16, 16);
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.3 * (1 - i / trailLength)
      });
      const trailBall = new THREE.Mesh(geometry, material);
      trailBall.visible = false;
      this.scene.add(trailBall);
      this.ballTrail.push({
        mesh: trailBall,
        position: new THREE.Vector3()
      });
    }
  }
  
  /**
   * Update ball trail positions
   */
  updateBallTrail() {
    if (!this.ball || !this.currentState?.ball) return;
    
    // Shift trail positions
    for (let i = this.ballTrail.length - 1; i > 0; i--) {
      this.ballTrail[i].position.copy(this.ballTrail[i - 1].position);
      this.ballTrail[i].mesh.position.copy(this.ballTrail[i].position);
      this.ballTrail[i].mesh.visible = true;
    }
    
    // Set first trail position to current ball position
    if (this.ballTrail.length > 0) {
      this.ballTrail[0].position.copy(this.ball.position);
    }
  }
  
  /**
   * Create a paddle mesh
   */
  createPaddle(width, height, depth, color) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const material = new THREE.MeshStandardMaterial({
      color: color,
      emissive: color,
      emissiveIntensity: 0.2
    });
    
    const paddle = new THREE.Mesh(geometry, material);
    paddle.castShadow = true;
    paddle.receiveShadow = true;
    
    // Store dimensions for hit detection visualization
    paddle.userData.dimensions = { width, height, depth };
    
    return paddle;
  }
  
  /**
   * Get player color by face index
   */
  getPlayerColor(faceIndex) {
    const colors = [
      COLORS.PLAYER_1,
      COLORS.PLAYER_2,
      COLORS.PLAYER_3,
      COLORS.PLAYER_4,
      COLORS.PLAYER_5,
      COLORS.PLAYER_6,
      COLORS.PLAYER_7,
      COLORS.PLAYER_8
    ];
    return colors[faceIndex] || 0xffffff;
  }
  
  /**
   * Update game state from server
   */
  updateGameState(state) {
    this.previousState = this.currentState;
    this.currentState = state;
    this.lastStateTime = performance.now();
    this.interpolationAlpha = 0;
  }
  
  /**
   * Set player's face index for camera positioning
   */
  setPlayerFace(faceIndex) {
    this.playerFace = faceIndex;
    this.updateCameraForFace();
  }
  
  /**
   * Update camera position based on player's face - override in subclasses
   */
  updateCameraForFace() {
    // Implemented by subclasses
  }
  
  /**
   * Create hit particles effect
   */
  createHitParticles(position, color) {
    const particleCount = 20;
    for (let i = 0; i < particleCount; i++) {
      const geometry = new THREE.SphereGeometry(0.02, 8, 8);
      const material = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 1
      });
      
      const particle = new THREE.Mesh(geometry, material);
      particle.position.copy(position);
      
      // Random velocity
      particle.userData.velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 0.3
      );
      particle.userData.life = 1.0;
      
      this.scene.add(particle);
      this.particles.push(particle);
    }
  }
  
  /**
   * Update particles
   */
  updateParticles(deltaTime) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      
      // Update position
      particle.position.add(
        particle.userData.velocity.clone().multiplyScalar(deltaTime)
      );
      
      // Update life and opacity
      particle.userData.life -= deltaTime * 2;
      particle.material.opacity = particle.userData.life;
      
      // Remove dead particles
      if (particle.userData.life <= 0) {
        this.scene.remove(particle);
        particle.geometry.dispose();
        particle.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }
  
  /**
   * Show score animation
   */
  showScoreAnimation(playerIndex, score) {
    // This would typically use HTML overlays or sprite text
    // For now, we'll create a simple flash effect
    const color = this.getPlayerColor(playerIndex);
    const light = new THREE.PointLight(color, 2, 10);
    light.position.set(0, 0, 0);
    this.scene.add(light);
    
    const startTime = performance.now();
    this.scoreAnimations.push({
      light,
      startTime,
      duration: 500
    });
  }
  
  /**
   * Update score animations
   */
  updateScoreAnimations() {
    const now = performance.now();
    
    for (let i = this.scoreAnimations.length - 1; i >= 0; i--) {
      const anim = this.scoreAnimations[i];
      const elapsed = now - anim.startTime;
      
      if (elapsed >= anim.duration) {
        this.scene.remove(anim.light);
        this.scoreAnimations.splice(i, 1);
      } else {
        anim.light.intensity = 2 * (1 - elapsed / anim.duration);
      }
    }
  }
  
  /**
   * Interpolate between previous and current state
   */
  interpolate(deltaTime) {
    if (!this.previousState || !this.currentState) return;
    
    // Interpolation factor based on server tick rate
    const interpolationDuration = 1000 / 60; // 60 FPS server
    this.interpolationAlpha = Math.min(1, this.interpolationAlpha + deltaTime * 1000 / interpolationDuration);
  }
  
  /**
   * Get interpolated ball position
   */
  getInterpolatedBallPosition() {
    if (!this.currentState?.ball) return new THREE.Vector3(0, 0, 0);
    
    const current = this.currentState.ball.position;
    
    if (!this.previousState?.ball) {
      return this.positionToVector3(current);
    }
    
    const previous = this.previousState.ball.position;
    const alpha = this.interpolationAlpha;
    
    // Linear interpolation
    const interpolated = [];
    for (let i = 0; i < current.length; i++) {
      interpolated.push(previous[i] + (current[i] - previous[i]) * alpha);
    }
    
    return this.positionToVector3(interpolated);
  }
  
  /**
   * Convert position array to THREE.Vector3
   */
  positionToVector3(pos) {
    if (!pos) return new THREE.Vector3(0, 0, 0);
    return new THREE.Vector3(
      pos[0] || 0,
      pos[1] || 0,
      pos[2] || 0
    );
  }
  
  /**
   * Main render loop - called each frame
   */
  render(deltaTime = 1/60) {
    // Update interpolation
    this.interpolate(deltaTime);
    
    // Update ball position
    this.updateBall();
    
    // Update ball trail
    this.updateBallTrail();
    
    // Update paddles
    this.updatePaddles();
    
    // Update particles
    this.updateParticles(deltaTime);
    
    // Update score animations
    this.updateScoreAnimations();
    
    // Render scene
    this.renderer.render(this.scene, this.camera);
  }
  
  /**
   * Update ball position - override in subclasses for dimension-specific rendering
   */
  updateBall() {
    if (!this.ball || !this.currentState?.ball) return;
    
    const pos = this.getInterpolatedBallPosition();
    this.ball.position.copy(pos);
  }
  
  /**
   * Update paddle positions - override in subclasses
   */
  updatePaddles() {
    // Implemented by subclasses
  }
  
  /**
   * Handle window resize
   */
  onWindowResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    if (this.camera.isOrthographicCamera) {
      const aspect = width / height;
      const viewSize = 5;
      this.camera.left = -viewSize * aspect;
      this.camera.right = viewSize * aspect;
      this.camera.top = viewSize;
      this.camera.bottom = -viewSize;
    } else {
      this.camera.aspect = width / height;
    }
    
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
  
  /**
   * Clean up resources
   */
  dispose() {
    // Remove event listeners
    window.removeEventListener('resize', this.onWindowResize);
    
    // Dispose of all geometries and materials
    this.scene.traverse((object) => {
      if (object.geometry) {
        object.geometry.dispose();
      }
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach(m => m.dispose());
        } else {
          object.material.dispose();
        }
      }
    });
    
    // Dispose renderer
    this.renderer.dispose();
    
    // Clear references
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.ball = null;
    this.paddles.clear();
  }
}
