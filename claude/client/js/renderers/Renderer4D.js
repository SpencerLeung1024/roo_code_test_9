/**
 * Renderer4D - 4D Pong renderer (Tesseract/Hypercube view)
 * 
 * Uses dual 3D cube projection to visualize 4D space:
 * - Left viewport: W < 0 space (one 3D "slice")
 * - Right viewport: W > 0 space (another 3D "slice")
 * - Ball appears in one or both based on W position
 * 
 * Additional visualizations:
 * - W-axis color gradient (blue to green to red)
 * - Tesseract wireframe minimap
 * - W-axis indicator bar
 */

import * as THREE from 'three';
import { BaseRenderer } from './BaseRenderer.js';
import { COLORS, SIDE_TYPES } from '/shared/constants.js';

export class Renderer4D extends BaseRenderer {
  constructor(container) {
    super(container, 4);
    
    // 4D specific properties
    this.cubeSize = 3; // Size of each 3D cube representation
    this.spacing = 4;  // Space between the two cubes
    
    // Dual scene setup
    this.leftScene = null;  // W < 0
    this.rightScene = null; // W > 0
    this.leftCamera = null;
    this.rightCamera = null;
    
    // Tesseract minimap
    this.minimapScene = null;
    this.minimapCamera = null;
    this.tesseractLines = null;
    this.minimapBall = null;
    
    // W-axis indicator
    this.wIndicator = null;
    
    // Dual ball representations
    this.leftBall = null;
    this.rightBall = null;
    
    // Dual cube structures
    this.leftCube = null;
    this.rightCube = null;
    
    // Paddles for both spaces
    this.leftPaddles = new Map();
    this.rightPaddles = new Map();
    
    // Initialize base renderer first (creates main scene, renderer)
    this.init();
    
    // Then initialize 4D specific setup
    this.init4D();
  }
  
  /**
   * Initialize 4D specific components
   */
  init4D() {
    // Create separate scenes for left and right views
    this.leftScene = new THREE.Scene();
    this.leftScene.background = new THREE.Color(0x050510);
    
    this.rightScene = new THREE.Scene();
    this.rightScene.background = new THREE.Color(0x100505);
    
    // Setup cameras for dual views
    this.setupDualCameras();
    
    // Setup left cube (W < 0)
    this.setupCube(this.leftScene, -this.spacing / 2, 'left');
    
    // Setup right cube (W > 0)
    this.setupCube(this.rightScene, this.spacing / 2, 'right');
    
    // Setup balls in both scenes
    this.setupDualBalls();
    
    // Setup tesseract minimap
    this.setupMinimapScene();
    
    // Setup W-axis indicator in main scene
    this.setupWIndicator();
    
    // Add label text
    this.setupLabels();
  }
  
  /**
   * Override base init - we use multiple scenes
   */
  init() {
    // Create main scene (for UI elements)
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
    this.renderer.autoClear = false; // We'll manually clear for multiple renders
    
    // Main camera for UI
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    this.camera.position.z = 1;
    
    window.addEventListener('resize', () => this.onWindowResize());
  }
  
  /**
   * Setup cameras for dual cube views
   */
  setupDualCameras() {
    const aspect = (window.innerWidth / 2) / (window.innerHeight * 0.7);
    
    // Left camera
    this.leftCamera = new THREE.PerspectiveCamera(50, aspect, 0.1, 100);
    this.leftCamera.position.set(4, 3, 4);
    this.leftCamera.lookAt(0, 0, 0);
    
    // Right camera
    this.rightCamera = new THREE.PerspectiveCamera(50, aspect, 0.1, 100);
    this.rightCamera.position.set(4, 3, 4);
    this.rightCamera.lookAt(0, 0, 0);
  }
  
  /**
   * Setup a 3D cube for one W-space
   */
  setupCube(scene, offsetX, side) {
    const size = this.cubeSize;
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    scene.add(ambientLight);
    
    const mainLight = new THREE.DirectionalLight(0xffffff, 0.6);
    mainLight.position.set(5, 10, 7);
    scene.add(mainLight);
    
    // Wireframe cube
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, size, size));
    const edgeColor = side === 'left' ? 0x4444ff : 0xff4444;
    const lineMaterial = new THREE.LineBasicMaterial({ color: edgeColor });
    const wireframe = new THREE.LineSegments(edges, lineMaterial);
    scene.add(wireframe);
    
    // Store reference
    if (side === 'left') {
      this.leftCube = wireframe;
    } else {
      this.rightCube = wireframe;
    }
    
    // Face grids
    this.createFaceGrids4D(scene, size, side);
  }
  
  /**
   * Create face grids for a cube
   */
  createFaceGrids4D(scene, size, side) {
    const halfSize = size / 2;
    const divisions = 4;
    const gridColor = side === 'left' ? 0x222244 : 0x442222;
    
    const faceConfigs = [
      { pos: [-halfSize - 0.01, 0, 0], rot: [0, Math.PI / 2, 0] },
      { pos: [halfSize + 0.01, 0, 0], rot: [0, -Math.PI / 2, 0] },
      { pos: [0, halfSize + 0.01, 0], rot: [Math.PI / 2, 0, 0] },
      { pos: [0, -halfSize - 0.01, 0], rot: [-Math.PI / 2, 0, 0] },
      { pos: [0, 0, halfSize + 0.01], rot: [0, 0, 0] },
      { pos: [0, 0, -halfSize - 0.01], rot: [0, Math.PI, 0] }
    ];
    
    faceConfigs.forEach((config) => {
      const grid = new THREE.GridHelper(size, divisions, gridColor, gridColor);
      grid.rotation.x = Math.PI / 2;
      grid.material.transparent = true;
      grid.material.opacity = 0.2;
      
      const container = new THREE.Group();
      container.add(grid);
      container.position.set(...config.pos);
      container.rotation.set(...config.rot);
      scene.add(container);
    });
  }
  
  /**
   * Setup balls in both scenes
   */
  setupDualBalls() {
    // Left ball (W < 0)
    this.leftBall = this.createBall4D();
    this.leftScene.add(this.leftBall);
    
    // Right ball (W > 0)
    this.rightBall = this.createBall4D();
    this.rightScene.add(this.rightBall);
    
    // Initialize trails for both
    this.leftBallTrail = this.createBallTrail4D(this.leftScene);
    this.rightBallTrail = this.createBallTrail4D(this.rightScene);
  }
  
  /**
   * Create a ball for 4D view
   */
  createBall4D() {
    const geometry = new THREE.SphereGeometry(0.1, 32, 32);
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 1
    });
    
    const ball = new THREE.Mesh(geometry, material);
    
    // Add glow
    const glowGeometry = new THREE.SphereGeometry(0.15, 32, 32);
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.3
    });
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    ball.add(glow);
    
    // Point light
    const light = new THREE.PointLight(0xffffff, 0.4, 2);
    ball.add(light);
    
    return ball;
  }
  
  /**
   * Create ball trail for a scene
   */
  createBallTrail4D(scene) {
    const trail = [];
    const trailLength = 8;
    
    for (let i = 0; i < trailLength; i++) {
      const factor = 1 - i / trailLength;
      const geometry = new THREE.SphereGeometry(0.05 * factor, 16, 16);
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.3 * factor
      });
      
      const trailBall = new THREE.Mesh(geometry, material);
      trailBall.visible = false;
      scene.add(trailBall);
      trail.push({
        mesh: trailBall,
        position: new THREE.Vector3()
      });
    }
    
    return trail;
  }
  
  /**
   * Setup tesseract minimap scene
   */
  setupMinimapScene() {
    this.minimapScene = new THREE.Scene();
    this.minimapScene.background = new THREE.Color(0x0a0a0a);
    
    // Orthographic camera for minimap
    const aspect = 1;
    const viewSize = 3;
    this.minimapCamera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
    this.minimapCamera.position.set(4, 3, 4);
    this.minimapCamera.lookAt(0, 0, 0);
    
    // Create tesseract wireframe
    this.createTesseract();
    
    // Ball indicator in minimap
    const ballGeometry = new THREE.SphereGeometry(0.08, 16, 16);
    const ballMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.minimapBall = new THREE.Mesh(ballGeometry, ballMaterial);
    this.minimapScene.add(this.minimapBall);
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.minimapScene.add(ambientLight);
  }
  
  /**
   * Create tesseract (4D hypercube) wireframe
   */
  createTesseract() {
    // A tesseract has 16 vertices and 32 edges
    // We'll project 4D to 3D using parallel projection
    
    const size = 1;
    const innerSize = 0.5;
    
    // Generate vertices of a tesseract
    const vertices = [];
    for (let w = -1; w <= 1; w += 2) {
      for (let z = -1; z <= 1; z += 2) {
        for (let y = -1; y <= 1; y += 2) {
          for (let x = -1; x <= 1; x += 2) {
            // Simple 4D to 3D projection
            // Using w to scale the inner/outer cube
            const scale = w < 0 ? innerSize : size;
            vertices.push(new THREE.Vector3(x * scale, y * scale, z * scale));
          }
        }
      }
    }
    
    // Define edges: connect vertices that differ in exactly one coordinate
    const edges = [];
    for (let i = 0; i < 16; i++) {
      for (let j = i + 1; j < 16; j++) {
        // Count differing bits
        const diff = i ^ j;
        if (diff === 1 || diff === 2 || diff === 4 || diff === 8) {
          edges.push([i, j]);
        }
      }
    }
    
    // Create line geometry
    const material = new THREE.LineBasicMaterial({
      color: 0x666666,
      transparent: true,
      opacity: 0.6
    });
    
    const points = [];
    edges.forEach(([a, b]) => {
      points.push(vertices[a], vertices[b]);
    });
    
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    this.tesseractLines = new THREE.LineSegments(geometry, material);
    this.minimapScene.add(this.tesseractLines);
    
    // Store vertices for animation
    this.tesseractVertices = vertices;
  }
  
  /**
   * Setup W-axis indicator bar
   */
  setupWIndicator() {
    // We'll render this as part of the UI overlay
    // Store indicator state
    this.wIndicatorState = {
      value: 0,
      ballW: 0
    };
  }
  
  /**
   * Setup labels for the dual views
   */
  setupLabels() {
    // Labels are rendered using HTML overlays or canvas
    // We'll track label positions
    this.labelPositions = {
      left: { x: window.innerWidth * 0.25, y: 30 },
      right: { x: window.innerWidth * 0.75, y: 30 }
    };
  }
  
  /**
   * Create paddles for 4D - including W-axis faces
   * Faces 0-5: X±, Y±, Z± (appear in both W-views)
   * Faces 6-7: W± (appear only in their respective W-view)
   */
  createPaddles(faces) {
    // Clear existing paddles
    this.leftPaddles.forEach(p => {
      this.leftScene.remove(p);
      p.geometry.dispose();
      p.material.dispose();
    });
    this.rightPaddles.forEach(p => {
      this.rightScene.remove(p);
      p.geometry.dispose();
      p.material.dispose();
    });
    this.leftPaddles.clear();
    this.rightPaddles.clear();
    
    const size = this.cubeSize;
    const halfSize = size / 2;
    const paddleSize = size * 0.2;
    const paddleThickness = 0.08;
    
    faces.forEach((face, index) => {
      if (face.type === SIDE_TYPES.WALL) return;
      
      const color = this.getPlayerColor(index);
      
      // Standard 3D faces (appear in both views)
      if (index < 6) {
        this.createPaddles3DFace(index, color, paddleSize, paddleThickness, halfSize);
      } 
      // W-axis faces (appear only in one view)
      else if (index === 6) {
        // W- face: appears as the "floor" of left cube
        this.createPaddleWMinus(color, paddleSize, paddleThickness, halfSize);
      } else if (index === 7) {
        // W+ face: appears as the "floor" of right cube
        this.createPaddleWPlus(color, paddleSize, paddleThickness, halfSize);
      }
    });
  }
  
  /**
   * Create paddles for standard 3D faces (appear in both W views)
   * Face indices follow physics: 2*axis + (sign > 0 ? 1 : 0)
   */
  createPaddles3DFace(index, color, paddleSize, paddleThickness, halfSize) {
    const configs = {
      0: { // Left (-X)
        dims: [paddleThickness, paddleSize, paddleSize],
        pos: [-halfSize - paddleThickness / 2, 0, 0],
        axes: ['y', 'z']
      },
      1: { // Right (+X)
        dims: [paddleThickness, paddleSize, paddleSize],
        pos: [halfSize + paddleThickness / 2, 0, 0],
        axes: ['y', 'z']
      },
      2: { // Bottom (-Y)
        dims: [paddleSize, paddleThickness, paddleSize],
        pos: [0, -halfSize - paddleThickness / 2, 0],
        axes: ['x', 'z']
      },
      3: { // Top (+Y)
        dims: [paddleSize, paddleThickness, paddleSize],
        pos: [0, halfSize + paddleThickness / 2, 0],
        axes: ['x', 'z']
      },
      4: { // Back (-Z)
        dims: [paddleSize, paddleSize, paddleThickness],
        pos: [0, 0, -halfSize - paddleThickness / 2],
        axes: ['x', 'y']
      },
      5: { // Front (+Z)
        dims: [paddleSize, paddleSize, paddleThickness],
        pos: [0, 0, halfSize + paddleThickness / 2],
        axes: ['x', 'y']
      }
    };
    
    const config = configs[index];
    if (!config) return;
    
    // Create for left scene
    const leftPaddle = this.createPaddleBox(config.dims, color);
    leftPaddle.position.set(...config.pos);
    leftPaddle.userData = { faceIndex: index, axes: config.axes, isOwn: index === this.playerFace };
    this.leftScene.add(leftPaddle);
    this.leftPaddles.set(index, leftPaddle);
    
    // Create for right scene
    const rightPaddle = this.createPaddleBox(config.dims, color);
    rightPaddle.position.set(...config.pos);
    rightPaddle.userData = { faceIndex: index, axes: config.axes, isOwn: index === this.playerFace };
    this.rightScene.add(rightPaddle);
    this.rightPaddles.set(index, rightPaddle);
  }
  
  /**
   * Create W- face paddle (in left view only)
   */
  createPaddleWMinus(color, paddleSize, paddleThickness, halfSize) {
    // W- paddle is visualized as a 3D cube in the "center" of the left space
    // It guards the boundary where ball exits towards W-
    const dims = [paddleSize, paddleSize, paddleSize];
    const paddle = this.createPaddleBox(dims, color);
    paddle.position.set(0, 0, 0);
    paddle.userData = { faceIndex: 6, axes: ['x', 'y', 'z'], isOwn: this.playerFace === 6 };
    
    // Make it slightly transparent to show it's in "W space"
    paddle.material.transparent = true;
    paddle.material.opacity = 0.7;
    
    this.leftScene.add(paddle);
    this.leftPaddles.set(6, paddle);
  }
  
  /**
   * Create W+ face paddle (in right view only)
   */
  createPaddleWPlus(color, paddleSize, paddleThickness, halfSize) {
    const dims = [paddleSize, paddleSize, paddleSize];
    const paddle = this.createPaddleBox(dims, color);
    paddle.position.set(0, 0, 0);
    paddle.userData = { faceIndex: 7, axes: ['x', 'y', 'z'], isOwn: this.playerFace === 7 };
    
    paddle.material.transparent = true;
    paddle.material.opacity = 0.7;
    
    this.rightScene.add(paddle);
    this.rightPaddles.set(7, paddle);
  }
  
  /**
   * Create a paddle box mesh
   */
  createPaddleBox(dims, color) {
    const geometry = new THREE.BoxGeometry(...dims);
    const material = new THREE.MeshStandardMaterial({
      color: color,
      emissive: color,
      emissiveIntensity: 0.2,
      metalness: 0.5,
      roughness: 0.3
    });
    
    const paddle = new THREE.Mesh(geometry, material);
    paddle.userData.color = color;
    paddle.userData.dimensions = { width: dims[0], height: dims[1], depth: dims[2] };
    
    return paddle;
  }
  
  /**
   * Get W-position based color (blue -> green -> red)
   */
  getWColor(w) {
    // w ranges from -1 to 1
    // -1 = blue (0x0000ff)
    //  0 = green (0x00ff00)
    // +1 = red (0xff0000)
    
    const t = (w + 1) / 2; // Normalize to 0-1
    
    let r, g, b;
    if (t < 0.5) {
      // Blue to green
      const factor = t * 2;
      r = 0;
      g = Math.floor(255 * factor);
      b = Math.floor(255 * (1 - factor));
    } else {
      // Green to red
      const factor = (t - 0.5) * 2;
      r = Math.floor(255 * factor);
      g = Math.floor(255 * (1 - factor));
      b = 0;
    }
    
    return (r << 16) | (g << 8) | b;
  }
  
  /**
   * Update ball position and appearance based on W
   */
  updateBall() {
    if (!this.currentState?.ball) return;
    
    const pos = this.currentState.ball.position;
    if (!pos || pos.length < 4) return;
    
    // Physics uses normalized coordinates [-1, 1]
    const visualScale = this.cubeSize / 2;
    
    const x = pos[0] * visualScale;
    const y = pos[1] * visualScale;
    const z = pos[2] * visualScale;
    const w = pos[3]; // Already normalized [-1, 1]
    
    // Update W indicator
    this.wIndicatorState.ballW = w;
    
    // Color based on W position
    const wColor = this.getWColor(w);
    
    // Left ball (W < 0 space)
    if (this.leftBall) {
      this.leftBall.position.set(x, y, z);
      
      // Opacity based on how much ball is in W < 0 space
      const leftOpacity = w < 0 ? 1 : Math.max(0, 1 - w * 2);
      this.leftBall.material.opacity = leftOpacity;
      this.leftBall.material.color.setHex(wColor);
      this.leftBall.material.emissive.setHex(wColor);
      this.leftBall.visible = leftOpacity > 0.05;
      
      // Scale based on W (smaller when farther in W)
      const leftScale = 1 + (w < 0 ? Math.abs(w) * 0.5 : -w * 0.3);
      this.leftBall.scale.set(leftScale, leftScale, leftScale);
    }
    
    // Right ball (W > 0 space)
    if (this.rightBall) {
      this.rightBall.position.set(x, y, z);
      
      // Opacity based on how much ball is in W > 0 space
      const rightOpacity = w > 0 ? 1 : Math.max(0, 1 + w * 2);
      this.rightBall.material.opacity = rightOpacity;
      this.rightBall.material.color.setHex(wColor);
      this.rightBall.material.emissive.setHex(wColor);
      this.rightBall.visible = rightOpacity > 0.05;
      
      // Scale based on W
      const rightScale = 1 + (w > 0 ? w * 0.5 : w * 0.3);
      this.rightBall.scale.set(rightScale, rightScale, rightScale);
    }
    
    // Update minimap ball
    if (this.minimapBall) {
      // Project 4D position to 3D for minimap
      const innerScale = 0.5;
      const outerScale = 1;
      const wScale = innerScale + (w + 1) / 2 * (outerScale - innerScale);
      
      this.minimapBall.position.set(
        pos[0] * wScale,
        pos[1] * wScale,
        pos[2] * wScale
      );
      this.minimapBall.material.color.setHex(wColor);
    }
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
      const leftPaddle = this.leftPaddles.get(faceIndex);
      const rightPaddle = this.rightPaddles.get(faceIndex);
      
      const gamePos = paddleState.position || [0, 0, 0];
      
      // Update left paddle
      if (leftPaddle) {
        this.updatePaddlePosition(leftPaddle, gamePos, visualScale);
      }
      
      // Update right paddle
      if (rightPaddle) {
        this.updatePaddlePosition(rightPaddle, gamePos, visualScale);
      }
    });
  }
  
  /**
   * Update a single paddle's position
   */
  updatePaddlePosition(paddle, gamePos, visualScale) {
    const axes = paddle.userData.axes;
    if (!axes) return;
    
    const halfSize = this.cubeSize / 2;
    
    // For W-axis faces (6, 7), position is in X, Y, Z
    if (paddle.userData.faceIndex === 6 || paddle.userData.faceIndex === 7) {
      paddle.position.x = gamePos[0] * visualScale;
      paddle.position.y = gamePos[1] * visualScale;
      paddle.position.z = gamePos[2] * visualScale;
    } else {
      // For standard faces, map based on axes
      axes.forEach((axis, i) => {
        if (gamePos[i] !== undefined) {
          paddle.position[axis] = gamePos[i] * visualScale;
        }
      });
    }
  }
  
  /**
   * Update camera for player's face
   * Camera is positioned behind the player (on their side) looking inward
   * Face indices: 0=Left(-X), 1=Right(+X), 2=Bottom(-Y), 3=Top(+Y), 4=Back(-Z), 5=Front(+Z), 6=Ana(-W), 7=Kata(+W)
   */
  updateCameraForFace() {
    const distance = 5;
    const height = 2;
    
    // Position both cameras based on player face
    // Camera should be behind the player's face, looking inward
    let targetPos;
    
    switch (this.playerFace) {
      case 0: targetPos = new THREE.Vector3(-distance, height, 0); break;  // Left (-X) - camera behind at -X
      case 1: targetPos = new THREE.Vector3(distance, height, 0); break;   // Right (+X) - camera behind at +X
      case 2: targetPos = new THREE.Vector3(0, -distance, distance/2); break; // Bottom (-Y) - camera below
      case 3: targetPos = new THREE.Vector3(0, distance, distance/2); break;  // Top (+Y) - camera above
      case 4: targetPos = new THREE.Vector3(0, height, -distance); break;  // Back (-Z) - camera behind at -Z
      case 5: targetPos = new THREE.Vector3(0, height, distance); break;   // Front (+Z) - camera behind at +Z
      case 6: // Ana (-W) face - focus on left view
        targetPos = new THREE.Vector3(distance * 0.8, height, distance * 0.8);
        break;
      case 7: // Kata (+W) face - focus on right view
        targetPos = new THREE.Vector3(distance * 0.8, height, distance * 0.8);
        break;
      default:
        targetPos = new THREE.Vector3(distance, height, distance);
    }
    
    this.leftCamera.position.copy(targetPos);
    this.leftCamera.lookAt(0, 0, 0);
    
    this.rightCamera.position.copy(targetPos);
    this.rightCamera.lookAt(0, 0, 0);
    
    // Update paddle highlights
    [this.leftPaddles, this.rightPaddles].forEach(paddleMap => {
      paddleMap.forEach((paddle, index) => {
        paddle.userData.isOwn = index === this.playerFace;
        
        if (paddle.userData.isOwn) {
          paddle.material.emissiveIntensity = 0.5;
        } else {
          paddle.material.emissiveIntensity = 0.2;
        }
      });
    });
  }
  
  /**
   * Update ball trails
   */
  updateBallTrail() {
    this.updateTrail(this.leftBallTrail, this.leftBall);
    this.updateTrail(this.rightBallTrail, this.rightBall);
  }
  
  /**
   * Update a single trail
   */
  updateTrail(trail, ball) {
    if (!trail || !ball) return;
    
    for (let i = trail.length - 1; i > 0; i--) {
      trail[i].position.copy(trail[i - 1].position);
      trail[i].mesh.position.copy(trail[i].position);
      trail[i].mesh.visible = ball.visible;
      trail[i].mesh.material.color.copy(ball.material.color);
    }
    
    if (trail.length > 0) {
      trail[0].position.copy(ball.position);
    }
  }
  
  /**
   * Animate tesseract rotation
   */
  animateTesseract(deltaTime) {
    if (this.tesseractLines) {
      this.tesseractLines.rotation.y += deltaTime * 0.2;
      this.tesseractLines.rotation.x += deltaTime * 0.1;
    }
  }
  
  /**
   * Handle window resize for 4D view
   */
  onWindowResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    // Update main renderer
    this.renderer.setSize(width, height);
    
    // Update dual cameras
    const aspect = (width / 2) / (height * 0.75);
    this.leftCamera.aspect = aspect;
    this.leftCamera.updateProjectionMatrix();
    this.rightCamera.aspect = aspect;
    this.rightCamera.updateProjectionMatrix();
    
    // Update minimap camera
    this.minimapCamera.aspect = 1;
    this.minimapCamera.updateProjectionMatrix();
    
    // Update label positions
    this.labelPositions = {
      left: { x: width * 0.25, y: 30 },
      right: { x: width * 0.75, y: 30 }
    };
  }
  
  /**
   * Main render loop for 4D
   */
  render(deltaTime = 1/60) {
    // Update interpolation
    this.interpolate(deltaTime);
    
    // Update ball
    this.updateBall();
    
    // Update trails
    this.updateBallTrail();
    
    // Update paddles
    this.updatePaddles();
    
    // Animate tesseract
    this.animateTesseract(deltaTime);
    
    // Clear the canvas
    this.renderer.clear();
    
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    // Render left view (W < 0) - left side of screen
    this.renderer.setViewport(0, height * 0.15, width / 2, height * 0.75);
    this.renderer.setScissor(0, height * 0.15, width / 2, height * 0.75);
    this.renderer.setScissorTest(true);
    this.renderer.render(this.leftScene, this.leftCamera);
    
    // Render right view (W > 0) - right side of screen
    this.renderer.setViewport(width / 2, height * 0.15, width / 2, height * 0.75);
    this.renderer.setScissor(width / 2, height * 0.15, width / 2, height * 0.75);
    this.renderer.render(this.rightScene, this.rightCamera);
    
    // Render minimap - bottom left corner
    const minimapSize = Math.min(width, height) * 0.15;
    this.renderer.setViewport(10, 10, minimapSize, minimapSize);
    this.renderer.setScissor(10, 10, minimapSize, minimapSize);
    this.renderer.render(this.minimapScene, this.minimapCamera);
    
    // Reset scissor test
    this.renderer.setScissorTest(false);
  }
  
  /**
   * Handle game state update
   */
  updateGameState(state) {
    super.updateGameState(state);
    
    // Create paddles if needed
    if (state.faces && this.leftPaddles.size === 0) {
      this.createPaddles(state.faces);
    }
  }
  
  /**
   * Dispose of 4D specific resources
   */
  dispose() {
    // Dispose left scene
    this.leftScene?.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach(m => m.dispose());
        } else {
          object.material.dispose();
        }
      }
    });
    
    // Dispose right scene
    this.rightScene?.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach(m => m.dispose());
        } else {
          object.material.dispose();
        }
      }
    });
    
    // Dispose minimap scene
    this.minimapScene?.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach(m => m.dispose());
        } else {
          object.material.dispose();
        }
      }
    });
    
    // Call parent dispose
    super.dispose();
  }
}
