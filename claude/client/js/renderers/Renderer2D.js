/**
 * Renderer2D - 2D Pong renderer (Classic view)
 * 
 * Uses OrthographicCamera for true 2D view.
 * Play area is a square with up to 4 paddles on each side.
 */

import * as THREE from 'three';
import { BaseRenderer } from './BaseRenderer.js';
import { COLORS, SIDE_TYPES } from '/shared/constants.js';

export class Renderer2D extends BaseRenderer {
  constructor(container) {
    super(container, 2);
    
    // 2D specific properties
    this.gridLines = [];
    this.scoreLabels = [];
    this.playAreaSize = 4; // Visual size in units
    
    // Initialize after all properties are set
    this.init();
  }
  
  /**
   * Setup orthographic camera for 2D view
   */
  setupCamera() {
    const aspect = window.innerWidth / window.innerHeight;
    const viewSize = 5;
    
    this.camera = new THREE.OrthographicCamera(
      -viewSize * aspect,  // left
      viewSize * aspect,   // right
      viewSize,            // top
      -viewSize,           // bottom
      0.1,                 // near
      100                  // far
    );
    
    // Position camera above, looking down at play area
    this.camera.position.set(0, 0, 10);
    this.camera.lookAt(0, 0, 0);
  }
  
  /**
   * Setup 2D lighting - simpler than 3D
   */
  setupLighting() {
    // Simple ambient light for 2D
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    this.scene.add(ambientLight);
    
    // Subtle directional light for paddle depth
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.3);
    directionalLight.position.set(0, 0, 10);
    this.scene.add(directionalLight);
  }
  
  /**
   * Setup 2D play area - square boundary
   */
  setupPlayArea() {
    const size = this.playAreaSize;
    const halfSize = size / 2;
    
    // Create boundary lines
    const boundaryMaterial = new THREE.LineBasicMaterial({ 
      color: COLORS.WALL,
      linewidth: 2
    });
    
    // Four sides of the square
    const points = [
      new THREE.Vector3(-halfSize, -halfSize, 0),
      new THREE.Vector3(halfSize, -halfSize, 0),
      new THREE.Vector3(halfSize, halfSize, 0),
      new THREE.Vector3(-halfSize, halfSize, 0),
      new THREE.Vector3(-halfSize, -halfSize, 0) // Close the loop
    ];
    
    const boundaryGeometry = new THREE.BufferGeometry().setFromPoints(points);
    const boundary = new THREE.Line(boundaryGeometry, boundaryMaterial);
    this.scene.add(boundary);
    
    // Create center line (dashed)
    this.createCenterLine();
    
    // Create grid for reference
    this.createGrid();
    
    // Create corner markers
    this.createCornerMarkers();
    
    // Store play area reference
    this.playArea = boundary;
  }
  
  /**
   * Create dashed center line
   */
  createCenterLine() {
    const size = this.playAreaSize;
    const halfSize = size / 2;
    
    // Vertical center line
    const verticalMaterial = new THREE.LineDashedMaterial({
      color: COLORS.GRID,
      dashSize: 0.2,
      gapSize: 0.1
    });
    
    const verticalPoints = [
      new THREE.Vector3(0, -halfSize, 0),
      new THREE.Vector3(0, halfSize, 0)
    ];
    
    const verticalGeometry = new THREE.BufferGeometry().setFromPoints(verticalPoints);
    const verticalLine = new THREE.Line(verticalGeometry, verticalMaterial);
    verticalLine.computeLineDistances();
    this.scene.add(verticalLine);
    
    // Horizontal center line
    const horizontalPoints = [
      new THREE.Vector3(-halfSize, 0, 0),
      new THREE.Vector3(halfSize, 0, 0)
    ];
    
    const horizontalGeometry = new THREE.BufferGeometry().setFromPoints(horizontalPoints);
    const horizontalLine = new THREE.Line(horizontalGeometry, verticalMaterial.clone());
    horizontalLine.computeLineDistances();
    this.scene.add(horizontalLine);
  }
  
  /**
   * Create subtle grid for positioning reference
   */
  createGrid() {
    const size = this.playAreaSize;
    const halfSize = size / 2;
    const gridDivisions = 8;
    const step = size / gridDivisions;
    
    const gridMaterial = new THREE.LineBasicMaterial({
      color: COLORS.GRID,
      transparent: true,
      opacity: 0.3
    });
    
    // Vertical lines
    for (let i = 1; i < gridDivisions; i++) {
      const x = -halfSize + i * step;
      const points = [
        new THREE.Vector3(x, -halfSize, -0.1),
        new THREE.Vector3(x, halfSize, -0.1)
      ];
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const line = new THREE.Line(geometry, gridMaterial);
      this.scene.add(line);
      this.gridLines.push(line);
    }
    
    // Horizontal lines
    for (let i = 1; i < gridDivisions; i++) {
      const y = -halfSize + i * step;
      const points = [
        new THREE.Vector3(-halfSize, y, -0.1),
        new THREE.Vector3(halfSize, y, -0.1)
      ];
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const line = new THREE.Line(geometry, gridMaterial);
      this.scene.add(line);
      this.gridLines.push(line);
    }
  }
  
  /**
   * Create corner markers for better boundary visibility
   */
  createCornerMarkers() {
    const size = this.playAreaSize;
    const halfSize = size / 2;
    const markerSize = 0.2;
    
    const markerMaterial = new THREE.MeshBasicMaterial({
      color: COLORS.WALL,
      transparent: true,
      opacity: 0.5
    });
    
    const corners = [
      { x: -halfSize, y: -halfSize },
      { x: halfSize, y: -halfSize },
      { x: halfSize, y: halfSize },
      { x: -halfSize, y: halfSize }
    ];
    
    corners.forEach(corner => {
      const geometry = new THREE.CircleGeometry(markerSize / 2, 16);
      const marker = new THREE.Mesh(geometry, markerMaterial);
      marker.position.set(corner.x, corner.y, -0.05);
      this.scene.add(marker);
    });
  }
  
  /**
   * Setup ball for 2D view - circle from above
   */
  setupBall() {
    // Ball as a circle (cylinder seen from above)
    const geometry = new THREE.CircleGeometry(0.08, 32);
    const material = new THREE.MeshBasicMaterial({
      color: COLORS.BALL
    });
    
    this.ball = new THREE.Mesh(geometry, material);
    this.ball.position.z = 0.1; // Slightly above the play area
    this.scene.add(this.ball);
    
    // Add glow effect using a larger transparent circle
    const glowGeometry = new THREE.CircleGeometry(0.15, 32);
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: COLORS.BALL,
      transparent: true,
      opacity: 0.3
    });
    
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.position.z = -0.01;
    this.ball.add(glow);
    
    // Initialize ball trail for 2D
    this.initBallTrail2D();
  }
  
  /**
   * Initialize ball trail for 2D view
   */
  initBallTrail2D() {
    this.ballTrail = [];
    const trailLength = 8;
    
    for (let i = 0; i < trailLength; i++) {
      const geometry = new THREE.CircleGeometry(0.05 * (1 - i / trailLength), 16);
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.4 * (1 - i / trailLength)
      });
      
      const trailBall = new THREE.Mesh(geometry, material);
      trailBall.position.z = 0.05;
      trailBall.visible = false;
      this.scene.add(trailBall);
      this.ballTrail.push({
        mesh: trailBall,
        position: new THREE.Vector3()
      });
    }
  }
  
  /**
   * Create paddles for each side
   * Face indices follow physics convention: 2*axis + (sign > 0 ? 1 : 0)
   * 0=Left(-X), 1=Right(+X), 2=Bottom(-Y), 3=Top(+Y)
   */
  createPaddles(faces) {
    // Clear existing paddles
    this.paddles.forEach(paddle => {
      this.scene.remove(paddle);
      paddle.geometry.dispose();
      paddle.material.dispose();
    });
    this.paddles.clear();
    
    const size = this.playAreaSize;
    const halfSize = size / 2;
    const paddleLength = size * 0.25; // 25% of side
    const paddleThickness = 0.1;
    
    faces.forEach((face, index) => {
      if (face.type === SIDE_TYPES.WALL) return; // No paddle for walls
      
      const color = this.getPlayerColor(index);
      let paddle;
      
      switch (index) {
        case 0: // Left side (-X) - vertical paddle
          paddle = this.createPaddle2D(paddleThickness, paddleLength, color);
          paddle.position.set(-halfSize - paddleThickness / 2, 0, 0.1);
          paddle.userData.axis = 'y';
          paddle.userData.positionOffset = new THREE.Vector3(-halfSize - paddleThickness / 2, 0, 0.1);
          break;
          
        case 1: // Right side (+X) - vertical paddle
          paddle = this.createPaddle2D(paddleThickness, paddleLength, color);
          paddle.position.set(halfSize + paddleThickness / 2, 0, 0.1);
          paddle.userData.axis = 'y';
          paddle.userData.positionOffset = new THREE.Vector3(halfSize + paddleThickness / 2, 0, 0.1);
          break;
          
        case 2: // Bottom side (-Y) - horizontal paddle (y = min)
          paddle = this.createPaddle2D(paddleLength, paddleThickness, color);
          paddle.position.set(0, -halfSize - paddleThickness / 2, 0.1);
          paddle.userData.axis = 'x';
          paddle.userData.positionOffset = new THREE.Vector3(0, -halfSize - paddleThickness / 2, 0.1);
          break;
          
        case 3: // Top side (+Y) - horizontal paddle (y = max)
          paddle = this.createPaddle2D(paddleLength, paddleThickness, color);
          paddle.position.set(0, halfSize + paddleThickness / 2, 0.1);
          paddle.userData.axis = 'x';
          paddle.userData.positionOffset = new THREE.Vector3(0, halfSize + paddleThickness / 2, 0.1);
          break;
      }
      
      if (paddle) {
        paddle.userData.faceIndex = index;
        paddle.userData.isOwn = index === this.playerFace;
        
        // Highlight own paddle
        if (paddle.userData.isOwn) {
          this.addPaddleHighlight(paddle);
        }
        
        this.scene.add(paddle);
        this.paddles.set(index, paddle);
      }
    });
  }
  
  /**
   * Create a 2D paddle (rectangle)
   */
  createPaddle2D(width, height, color) {
    const geometry = new THREE.PlaneGeometry(width, height);
    const material = new THREE.MeshBasicMaterial({
      color: color,
      side: THREE.DoubleSide
    });
    
    const paddle = new THREE.Mesh(geometry, material);
    paddle.userData.dimensions = { width, height };
    paddle.userData.color = color;
    
    return paddle;
  }
  
  /**
   * Add highlight effect to own paddle
   */
  addPaddleHighlight(paddle) {
    const dims = paddle.userData.dimensions;
    const glowGeometry = new THREE.PlaneGeometry(
      dims.width * 1.3,
      dims.height * 1.3
    );
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: paddle.userData.color,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide
    });
    
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.position.z = -0.01;
    paddle.add(glow);
    
    // Pulsing animation setup
    paddle.userData.glowMesh = glow;
    paddle.userData.pulseTime = 0;
  }
  
  /**
   * Update camera for player's face (2D doesn't need much adjustment)
   */
  updateCameraForFace() {
    // In 2D, we might slightly tint or highlight the player's side
    // but otherwise keep the same view
    this.paddles.forEach((paddle, index) => {
      paddle.userData.isOwn = index === this.playerFace;
      
      // Update highlight
      if (paddle.userData.glowMesh) {
        paddle.remove(paddle.userData.glowMesh);
        paddle.userData.glowMesh.geometry.dispose();
        paddle.userData.glowMesh.material.dispose();
        paddle.userData.glowMesh = null;
      }
      
      if (paddle.userData.isOwn) {
        this.addPaddleHighlight(paddle);
      }
    });
  }
  
  /**
   * Update ball position and visual effects
   */
  updateBall() {
    if (!this.ball || !this.currentState?.ball) return;
    
    const pos = this.getInterpolatedBallPosition();
    
    // Physics uses normalized coordinates [-1, 1]
    // Visual space is [-playAreaSize/2, playAreaSize/2] = [-2, 2]
    const visualScale = this.playAreaSize / 2;
    
    const visualX = pos.x * visualScale;
    const visualY = pos.y * visualScale;
    
    this.ball.position.x = visualX;
    this.ball.position.y = visualY;
  }
  
  /**
   * Update paddle positions from game state
   */
  updatePaddles() {
    if (!this.currentState?.paddles) return;
    
    // Physics uses normalized coordinates [-1, 1]
    // Visual space is [-playAreaSize/2, playAreaSize/2] = [-2, 2]
    const visualScale = this.playAreaSize / 2;
    
    this.currentState.paddles.forEach((paddleState) => {
      // Use faceIndex from paddle state, not array index
      const faceIndex = paddleState.faceIndex;
      const paddle = this.paddles.get(faceIndex);
      if (!paddle) return;
      
      // Convert paddle position from normalized to visual coordinates
      const gamePos = paddleState.position || [0];
      const visualPos = gamePos[0] * visualScale;
      
      if (paddle.userData.axis === 'x') {
        paddle.position.x = visualPos;
      } else {
        paddle.position.y = visualPos;
      }
      
      // Update pulse animation for own paddle
      if (paddle.userData.isOwn && paddle.userData.glowMesh) {
        paddle.userData.pulseTime += 0.05;
        const pulse = Math.sin(paddle.userData.pulseTime) * 0.1 + 0.3;
        paddle.userData.glowMesh.material.opacity = pulse;
      }
    });
  }
  
  /**
   * Update ball trail for 2D
   */
  updateBallTrail() {
    if (!this.ball || !this.currentState?.ball) return;
    
    // Shift trail positions
    for (let i = this.ballTrail.length - 1; i > 0; i--) {
      this.ballTrail[i].position.copy(this.ballTrail[i - 1].position);
      this.ballTrail[i].mesh.position.x = this.ballTrail[i].position.x;
      this.ballTrail[i].mesh.position.y = this.ballTrail[i].position.y;
      this.ballTrail[i].mesh.visible = true;
    }
    
    // Set first trail position to current ball position
    if (this.ballTrail.length > 0) {
      this.ballTrail[0].position.set(
        this.ball.position.x,
        this.ball.position.y,
        0
      );
    }
  }
  
  /**
   * Create hit particles for 2D
   */
  createHitParticles(position, color) {
    const particleCount = 15;
    
    for (let i = 0; i < particleCount; i++) {
      const geometry = new THREE.CircleGeometry(0.03, 8);
      const material = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 1
      });
      
      const particle = new THREE.Mesh(geometry, material);
      particle.position.set(position.x, position.y, 0.2);
      
      // Random velocity in 2D
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.1 + Math.random() * 0.2;
      particle.userData.velocity = new THREE.Vector3(
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0
      );
      particle.userData.life = 1.0;
      
      this.scene.add(particle);
      this.particles.push(particle);
    }
  }
  
  /**
   * Main render loop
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
   * Handle game state update
   */
  updateGameState(state) {
    super.updateGameState(state);
    
    // Create paddles if faces are defined and paddles don't exist
    if (state.faces && this.paddles.size === 0) {
      this.createPaddles(state.faces);
    }
    
    // Check for paddle hits to create particles
    if (state.lastHit) {
      const hitPosition = this.positionToVector3(state.lastHit.position);
      // Physics uses normalized coordinates [-1, 1], visual space is [-2, 2]
      const visualScale = this.playAreaSize / 2;
      hitPosition.multiplyScalar(visualScale);
      
      const color = this.getPlayerColor(state.lastHit.faceIndex);
      this.createHitParticles(hitPosition, color);
    }
  }
}
