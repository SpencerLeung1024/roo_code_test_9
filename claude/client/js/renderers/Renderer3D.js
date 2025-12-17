/**
 * Renderer3D - 3D Pong renderer (Cube view)
 * 
 * Uses PerspectiveCamera with orbit-like controls.
 * Play area is a cube with up to 6 paddles on each face.
 */

import * as THREE from 'three';
import { BaseRenderer } from './BaseRenderer.js';
import { COLORS, SIDE_TYPES } from '/shared/constants.js';

export class Renderer3D extends BaseRenderer {
  constructor(container) {
    super(container, 3);
    
    // 3D specific properties
    this.cubeSize = 4; // Visual cube size
    this.faceGrids = new Map();
    this.facePlanes = new Map();
    this.ballShadow = null;
    this.shadowLines = [];
    
    // Camera orbit animation
    this.cameraAngle = 0;
    this.targetCameraPosition = new THREE.Vector3();
    this.cameraLerpSpeed = 0.05;
    
    // Initialize after all properties are set
    this.init();
  }
  
  /**
   * Setup perspective camera for 3D view
   */
  setupCamera() {
    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    
    // Default position - looking at cube from corner
    this.camera.position.set(6, 4, 6);
    this.camera.lookAt(0, 0, 0);
    
    this.targetCameraPosition.copy(this.camera.position);
  }
  
  /**
   * Setup 3D lighting with shadows
   */
  setupLighting() {
    // Ambient light for base visibility
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    this.scene.add(ambientLight);
    
    // Main directional light with shadows
    const mainLight = new THREE.DirectionalLight(0xffffff, 0.6);
    mainLight.position.set(10, 15, 10);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    mainLight.shadow.camera.near = 1;
    mainLight.shadow.camera.far = 50;
    mainLight.shadow.camera.left = -10;
    mainLight.shadow.camera.right = 10;
    mainLight.shadow.camera.top = 10;
    mainLight.shadow.camera.bottom = -10;
    this.scene.add(mainLight);
    
    // Secondary fill light
    const fillLight = new THREE.DirectionalLight(0x4444ff, 0.2);
    fillLight.position.set(-5, 5, -5);
    this.scene.add(fillLight);
    
    // Point light at center for subtle glow
    const centerLight = new THREE.PointLight(0xffffff, 0.3, 10);
    centerLight.position.set(0, 0, 0);
    this.scene.add(centerLight);
  }
  
  /**
   * Setup 3D play area - wireframe cube with translucent faces
   */
  setupPlayArea() {
    const size = this.cubeSize;
    const halfSize = size / 2;
    
    // Create wireframe cube
    this.createWireframeCube(size);
    
    // Create translucent face planes
    this.createFacePlanes(size);
    
    // Create grids on each face for depth perception
    this.createFaceGrids(size);
    
    // Create ball shadow projection
    this.createBallShadow();
  }
  
  /**
   * Create wireframe cube boundary
   */
  createWireframeCube(size) {
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, size, size));
    const lineMaterial = new THREE.LineBasicMaterial({ 
      color: COLORS.WALL,
      linewidth: 2
    });
    
    const wireframe = new THREE.LineSegments(edges, lineMaterial);
    this.scene.add(wireframe);
    this.playArea = wireframe;
  }
  
  /**
   * Create translucent face planes for depth reference
   * Face indices follow physics: 2*axis + (sign > 0 ? 1 : 0)
   */
  createFacePlanes(size) {
    const halfSize = size / 2;
    
    const faceConfigs = [
      { pos: [-halfSize, 0, 0], rot: [0, Math.PI / 2, 0], label: 'Left' },    // Face 0: X- (Left)
      { pos: [halfSize, 0, 0], rot: [0, -Math.PI / 2, 0], label: 'Right' },   // Face 1: X+ (Right)
      { pos: [0, -halfSize, 0], rot: [-Math.PI / 2, 0, 0], label: 'Bottom' }, // Face 2: Y- (Bottom)
      { pos: [0, halfSize, 0], rot: [Math.PI / 2, 0, 0], label: 'Top' },      // Face 3: Y+ (Top)
      { pos: [0, 0, -halfSize], rot: [0, Math.PI, 0], label: 'Back' },        // Face 4: Z- (Back)
      { pos: [0, 0, halfSize], rot: [0, 0, 0], label: 'Front' }               // Face 5: Z+ (Front)
    ];
    
    faceConfigs.forEach((config, index) => {
      const color = this.getPlayerColor(index);
      
      const geometry = new THREE.PlaneGeometry(size, size);
      const material = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      
      const plane = new THREE.Mesh(geometry, material);
      plane.position.set(...config.pos);
      plane.rotation.set(...config.rot);
      plane.userData.faceIndex = index;
      
      this.scene.add(plane);
      this.facePlanes.set(index, plane);
    });
  }
  
  /**
   * Create grids on each face for depth perception
   * Face indices follow physics: 2*axis + (sign > 0 ? 1 : 0)
   */
  createFaceGrids(size) {
    const halfSize = size / 2;
    const divisions = 6;
    
    const faceConfigs = [
      { pos: [-halfSize - 0.01, 0, 0], rot: [0, Math.PI / 2, 0] },     // Face 0: X- (Left)
      { pos: [halfSize + 0.01, 0, 0], rot: [0, -Math.PI / 2, 0] },     // Face 1: X+ (Right)
      { pos: [0, -halfSize - 0.01, 0], rot: [-Math.PI / 2, 0, 0] },    // Face 2: Y- (Bottom)
      { pos: [0, halfSize + 0.01, 0], rot: [Math.PI / 2, 0, 0] },      // Face 3: Y+ (Top)
      { pos: [0, 0, -halfSize - 0.01], rot: [0, Math.PI, 0] },         // Face 4: Z- (Back)
      { pos: [0, 0, halfSize + 0.01], rot: [0, 0, 0] }                 // Face 5: Z+ (Front)
    ];
    
    faceConfigs.forEach((config, index) => {
      const grid = new THREE.GridHelper(size, divisions, COLORS.GRID, COLORS.GRID);
      grid.rotation.x = Math.PI / 2;
      grid.material.transparent = true;
      grid.material.opacity = 0.2;
      
      // Container to position and rotate the grid
      const gridContainer = new THREE.Group();
      gridContainer.add(grid);
      gridContainer.position.set(...config.pos);
      gridContainer.rotation.set(...config.rot);
      
      this.scene.add(gridContainer);
      this.faceGrids.set(index, gridContainer);
    });
  }
  
  /**
   * Create ball shadow for depth perception
   */
  createBallShadow() {
    // Shadow on the bottom face
    const shadowGeometry = new THREE.CircleGeometry(0.1, 32);
    const shadowMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide
    });
    
    this.ballShadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = -this.cubeSize / 2 + 0.01;
    this.scene.add(this.ballShadow);
    
    // Shadow projection lines
    const lineMaterial = new THREE.LineDashedMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.2,
      dashSize: 0.1,
      gapSize: 0.05
    });
    
    // Floor shadow line
    const floorLineGeometry = new THREE.BufferGeometry();
    const floorLine = new THREE.Line(floorLineGeometry, lineMaterial);
    this.scene.add(floorLine);
    this.shadowLines.push({ line: floorLine, target: 'floor' });
    
    // Back wall shadow line
    const backLineGeometry = new THREE.BufferGeometry();
    const backLine = new THREE.Line(backLineGeometry, lineMaterial.clone());
    this.scene.add(backLine);
    this.shadowLines.push({ line: backLine, target: 'back' });
  }
  
  /**
   * Setup ball for 3D view - glowing sphere
   */
  setupBall() {
    // Main ball
    const geometry = new THREE.SphereGeometry(0.1, 32, 32);
    const material = new THREE.MeshStandardMaterial({
      color: COLORS.BALL,
      emissive: COLORS.BALL,
      emissiveIntensity: 0.5,
      metalness: 0.3,
      roughness: 0.4
    });
    
    this.ball = new THREE.Mesh(geometry, material);
    this.ball.castShadow = true;
    this.scene.add(this.ball);
    
    // Add glow sphere
    const glowGeometry = new THREE.SphereGeometry(0.15, 32, 32);
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: COLORS.BALL,
      transparent: true,
      opacity: 0.3
    });
    
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    this.ball.add(glow);
    
    // Add point light on ball
    const ballLight = new THREE.PointLight(0xffffff, 0.5, 3);
    this.ball.add(ballLight);
    
    // Initialize ball trail
    this.initBallTrail3D();
  }
  
  /**
   * Initialize ball trail for 3D view
   */
  initBallTrail3D() {
    this.ballTrail = [];
    const trailLength = 12;
    
    for (let i = 0; i < trailLength; i++) {
      const factor = 1 - i / trailLength;
      const geometry = new THREE.SphereGeometry(0.06 * factor, 16, 16);
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.4 * factor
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
   * Create paddles for each face
   * Face indices follow physics: 2*axis + (sign > 0 ? 1 : 0)
   * 0=Left(-X), 1=Right(+X), 2=Bottom(-Y), 3=Top(+Y), 4=Back(-Z), 5=Front(+Z)
   */
  createPaddles(faces) {
    // Clear existing paddles
    this.paddles.forEach(paddle => {
      this.scene.remove(paddle);
      paddle.geometry.dispose();
      paddle.material.dispose();
    });
    this.paddles.clear();
    
    const size = this.cubeSize;
    const halfSize = size / 2;
    const paddleSize = size * 0.2; // 20% of face
    const paddleThickness = 0.08;
    
    faces.forEach((face, index) => {
      if (face.type === SIDE_TYPES.WALL) return;
      
      const color = this.getPlayerColor(index);
      let paddle;
      
      // Create paddle with appropriate orientation
      switch (index) {
        case 0: // Left face (-X)
          paddle = this.createPaddle3D(paddleThickness, paddleSize, paddleSize, color);
          paddle.position.set(-halfSize - paddleThickness / 2, 0, 0);
          paddle.userData.axes = ['y', 'z'];
          paddle.userData.faceAxis = 'x';
          paddle.userData.facePosition = -halfSize - paddleThickness / 2;
          break;
          
        case 1: // Right face (+X)
          paddle = this.createPaddle3D(paddleThickness, paddleSize, paddleSize, color);
          paddle.position.set(halfSize + paddleThickness / 2, 0, 0);
          paddle.userData.axes = ['y', 'z'];
          paddle.userData.faceAxis = 'x';
          paddle.userData.facePosition = halfSize + paddleThickness / 2;
          break;
          
        case 2: // Bottom face (-Y)
          paddle = this.createPaddle3D(paddleSize, paddleThickness, paddleSize, color);
          paddle.position.set(0, -halfSize - paddleThickness / 2, 0);
          paddle.userData.axes = ['x', 'z'];
          paddle.userData.faceAxis = 'y';
          paddle.userData.facePosition = -halfSize - paddleThickness / 2;
          break;
          
        case 3: // Top face (+Y)
          paddle = this.createPaddle3D(paddleSize, paddleThickness, paddleSize, color);
          paddle.position.set(0, halfSize + paddleThickness / 2, 0);
          paddle.userData.axes = ['x', 'z'];
          paddle.userData.faceAxis = 'y';
          paddle.userData.facePosition = halfSize + paddleThickness / 2;
          break;
          
        case 4: // Back face (-Z)
          paddle = this.createPaddle3D(paddleSize, paddleSize, paddleThickness, color);
          paddle.position.set(0, 0, -halfSize - paddleThickness / 2);
          paddle.userData.axes = ['x', 'y'];
          paddle.userData.faceAxis = 'z';
          paddle.userData.facePosition = -halfSize - paddleThickness / 2;
          break;
          
        case 5: // Front face (+Z)
          paddle = this.createPaddle3D(paddleSize, paddleSize, paddleThickness, color);
          paddle.position.set(0, 0, halfSize + paddleThickness / 2);
          paddle.userData.axes = ['x', 'y'];
          paddle.userData.faceAxis = 'z';
          paddle.userData.facePosition = halfSize + paddleThickness / 2;
          break;
      }
      
      if (paddle) {
        paddle.userData.faceIndex = index;
        paddle.userData.isOwn = index === this.playerFace;
        
        if (paddle.userData.isOwn) {
          this.addPaddleHighlight3D(paddle);
        }
        
        this.scene.add(paddle);
        this.paddles.set(index, paddle);
      }
    });
  }
  
  /**
   * Create 3D paddle (box)
   */
  createPaddle3D(width, height, depth, color) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const material = new THREE.MeshStandardMaterial({
      color: color,
      emissive: color,
      emissiveIntensity: 0.3,
      metalness: 0.5,
      roughness: 0.3
    });
    
    const paddle = new THREE.Mesh(geometry, material);
    paddle.castShadow = true;
    paddle.receiveShadow = true;
    paddle.userData.dimensions = { width, height, depth };
    paddle.userData.color = color;
    
    return paddle;
  }
  
  /**
   * Add highlight for own paddle
   */
  addPaddleHighlight3D(paddle) {
    const dims = paddle.userData.dimensions;
    
    // Wireframe outline
    const outlineGeometry = new THREE.BoxGeometry(
      dims.width * 1.1,
      dims.height * 1.1,
      dims.depth * 1.1
    );
    const outlineMaterial = new THREE.MeshBasicMaterial({
      color: paddle.userData.color,
      transparent: true,
      opacity: 0.3,
      wireframe: true
    });
    
    const outline = new THREE.Mesh(outlineGeometry, outlineMaterial);
    paddle.add(outline);
    paddle.userData.outlineMesh = outline;
    paddle.userData.pulseTime = 0;
  }
  
  /**
   * Update camera position based on player's face
   * Player sees their own face as the near face (behind them)
   * Face indices: 0=Left(-X), 1=Right(+X), 2=Bottom(-Y), 3=Top(+Y), 4=Back(-Z), 5=Front(+Z)
   */
  updateCameraForFace() {
    const distance = 8;
    const height = 3;
    
    switch (this.playerFace) {
      case 0: // Left (-X) - camera behind player, looking towards +X
        this.targetCameraPosition.set(-distance, height, 0);
        break;
      case 1: // Right (+X) - camera behind player, looking towards -X
        this.targetCameraPosition.set(distance, height, 0);
        break;
      case 2: // Bottom (-Y) - camera below, looking up
        this.targetCameraPosition.set(0, -distance, distance / 2);
        break;
      case 3: // Top (+Y) - camera above, looking down
        this.targetCameraPosition.set(0, distance, distance / 2);
        break;
      case 4: // Back (-Z) - camera behind player, looking towards +Z
        this.targetCameraPosition.set(0, height, -distance);
        break;
      case 5: // Front (+Z) - camera behind player, looking towards -Z
        this.targetCameraPosition.set(0, height, distance);
        break;
      default:
        this.targetCameraPosition.set(6, 4, 6);
    }
    
    // Update paddle highlights
    this.paddles.forEach((paddle, index) => {
      paddle.userData.isOwn = index === this.playerFace;
      
      if (paddle.userData.outlineMesh) {
        paddle.remove(paddle.userData.outlineMesh);
        paddle.userData.outlineMesh.geometry.dispose();
        paddle.userData.outlineMesh.material.dispose();
        paddle.userData.outlineMesh = null;
      }
      
      if (paddle.userData.isOwn) {
        this.addPaddleHighlight3D(paddle);
      }
    });
  }
  
  /**
   * Update ball position and shadow
   */
  updateBall() {
    if (!this.ball || !this.currentState?.ball) return;
    
    const pos = this.getInterpolatedBallPosition();
    
    // Physics uses normalized coordinates [-1, 1]
    // Visual cube uses this.cubeSize (4), so half is 2
    const visualScale = this.cubeSize / 2;
    
    this.ball.position.x = pos.x * visualScale;
    this.ball.position.y = pos.y * visualScale;
    this.ball.position.z = pos.z * visualScale;
    
    // Update shadow position
    this.updateBallShadow();
  }
  
  /**
   * Update ball shadow and projection lines
   */
  updateBallShadow() {
    if (!this.ballShadow) return;
    
    const halfSize = this.cubeSize / 2;
    
    // Position shadow on floor (Y-)
    this.ballShadow.position.x = this.ball.position.x;
    this.ballShadow.position.z = this.ball.position.z;
    this.ballShadow.position.y = -halfSize + 0.01;
    
    // Scale shadow based on height
    const heightRatio = (this.ball.position.y + halfSize) / this.cubeSize;
    const shadowScale = 1 + heightRatio * 0.5;
    this.ballShadow.scale.set(shadowScale, shadowScale, 1);
    this.ballShadow.material.opacity = 0.3 * (1 - heightRatio * 0.5);
    
    // Update shadow lines
    this.shadowLines.forEach(shadowLine => {
      const points = [];
      
      if (shadowLine.target === 'floor') {
        points.push(this.ball.position.clone());
        points.push(new THREE.Vector3(
          this.ball.position.x,
          -halfSize,
          this.ball.position.z
        ));
      } else if (shadowLine.target === 'back') {
        points.push(this.ball.position.clone());
        points.push(new THREE.Vector3(
          this.ball.position.x,
          this.ball.position.y,
          -halfSize
        ));
      }
      
      shadowLine.line.geometry.dispose();
      shadowLine.line.geometry = new THREE.BufferGeometry().setFromPoints(points);
      shadowLine.line.computeLineDistances();
    });
  }
  
  /**
   * Update paddle positions
   */
  updatePaddles() {
    if (!this.currentState?.paddles) return;
    
    // Physics uses normalized coordinates [-1, 1]
    const visualScale = this.cubeSize / 2;
    
    this.currentState.paddles.forEach((paddleState) => {
      // Use faceIndex from paddle state, not array index
      const faceIndex = paddleState.faceIndex;
      const paddle = this.paddles.get(faceIndex);
      if (!paddle) return;
      
      const gamePos = paddleState.position || [0, 0];
      const axes = paddle.userData.axes;
      const faceAxis = paddle.userData.faceAxis;
      
      // Map game position to paddle position
      if (axes) {
        if (axes.includes('x')) {
          paddle.position.x = gamePos[0] * visualScale;
        }
        if (axes.includes('y')) {
          const yIndex = axes.indexOf('y') === 0 ? 0 : 1;
          paddle.position.y = gamePos[yIndex] * visualScale;
        }
        if (axes.includes('z')) {
          const zIndex = axes.indexOf('z') === 0 ? 0 : 1;
          paddle.position.z = gamePos[zIndex] * visualScale;
        }
      }
      
      // Keep paddle on correct face
      paddle.position[faceAxis] = paddle.userData.facePosition;
      
      // Pulse animation for own paddle
      if (paddle.userData.isOwn && paddle.userData.outlineMesh) {
        paddle.userData.pulseTime += 0.05;
        const pulse = Math.sin(paddle.userData.pulseTime) * 0.1 + 0.3;
        paddle.userData.outlineMesh.material.opacity = pulse;
      }
    });
  }
  
  /**
   * Update camera with smooth interpolation
   */
  updateCamera() {
    // Smoothly interpolate camera position
    this.camera.position.lerp(this.targetCameraPosition, this.cameraLerpSpeed);
    this.camera.lookAt(0, 0, 0);
  }
  
  /**
   * Create hit particles for 3D
   */
  createHitParticles(position, color) {
    const particleCount = 25;
    
    for (let i = 0; i < particleCount; i++) {
      const geometry = new THREE.SphereGeometry(0.03, 8, 8);
      const material = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 1
      });
      
      const particle = new THREE.Mesh(geometry, material);
      particle.position.copy(position);
      
      // Random velocity in 3D
      particle.userData.velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 0.4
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
    
    // Update camera
    this.updateCamera();
    
    // Update ball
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
   * Update ball trail for 3D
   */
  updateBallTrail() {
    if (!this.ball || !this.currentState?.ball) return;
    
    for (let i = this.ballTrail.length - 1; i > 0; i--) {
      this.ballTrail[i].position.copy(this.ballTrail[i - 1].position);
      this.ballTrail[i].mesh.position.copy(this.ballTrail[i].position);
      this.ballTrail[i].mesh.visible = true;
    }
    
    if (this.ballTrail.length > 0) {
      this.ballTrail[0].position.copy(this.ball.position);
    }
  }
  
  /**
   * Handle game state update
   */
  updateGameState(state) {
    super.updateGameState(state);
    
    // Create paddles if needed
    if (state.faces && this.paddles.size === 0) {
      this.createPaddles(state.faces);
    }
    
    // Check for paddle hits
    if (state.lastHit) {
      const hitPosition = this.positionToVector3(state.lastHit.position);
      // Physics uses normalized [-1, 1], visual uses cubeSize/2
      const scale = this.cubeSize / 2;
      hitPosition.multiplyScalar(scale);
      
      const color = this.getPlayerColor(state.lastHit.faceIndex);
      this.createHitParticles(hitPosition, color);
    }
  }
}
