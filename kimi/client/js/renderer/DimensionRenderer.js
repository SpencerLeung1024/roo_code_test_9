/**
 * DimensionRenderer.js - Dimension-specific rendering logic
 * Handles rendering for 2D, 3D, and 4D game modes with proper camera setup
 */

class DimensionRenderer {
    constructor(threeJSCanvas) {
        this.canvas = threeJSCanvas;
        this.scene = threeJSCanvas.getScene();
        this.camera = threeJSCanvas.getCamera();
        this.renderer = threeJSCanvas.getRenderer();
        
        // Game objects storage
        this.gameObjects = {
            ball: null,
            paddles: new Map(),
            boundaries: [],
            trails: []
        };
        
        // Materials cache
        this.materials = {
            ball: null,
            paddle: {},
            boundary: null,
            trail: null
        };
        
        // Rendering settings
        this.settings = {
            showTrails: true,
            trailLength: 10,
            showWireframe: true,
            ballGlow: true
        };
        
        this.initMaterials();
    }
    
    /**
     * Initialize materials for game objects
     */
    initMaterials() {
        // Ball material with emissive glow
        this.materials.ball = new THREE.MeshPhongMaterial({
            color: 0xffffff,
            emissive: 0x444444,
            emissiveIntensity: 0.2,
            shininess: 100
        });
        
        // Boundary material
        this.materials.boundary = new THREE.MeshBasicMaterial({
            color: 0x00ff00,
            wireframe: true,
            transparent: true,
            opacity: 0.3
        });
        
        // Trail material
        this.materials.trail = new THREE.MeshBasicMaterial({
            color: 0x4080ff,
            transparent: true,
            opacity: 0.5
        });
    }
    
    /**
     * Render game state for specific dimension
     */
    render(gameState, currentPlayerId) {
        if (!gameState) return;
        
        // Clear previous frame objects
        this.clearGameObjects();
        
        // Render based on dimension
        switch (gameState.dimension) {
            case '2D':
                this.render2D(gameState, currentPlayerId);
                break;
            case '3D':
                this.render3D(gameState, currentPlayerId);
                break;
            case '4D':
                this.render4D(gameState, currentPlayerId);
                break;
            default:
                console.warn(`Unknown dimension: ${gameState.dimension}`);
                this.render2D(gameState, currentPlayerId);
        }
    }
    
    /**
     * Render 2D game mode with orthographic camera
     */
    render2D(gameState, currentPlayerId) {
        const settings = gameState.settings;
        const playAreaSize = settings.PLAY_AREA_SIZE_2D;
        
        // Setup orthographic camera for 2D
        const cameraDistance = 5;
        this.canvas.setOrthographicCamera(
            -playAreaSize / 2 * cameraDistance / 10,
            playAreaSize / 2 * cameraDistance / 10,
            playAreaSize / 2 * cameraDistance / 10,
            -playAreaSize / 2 * cameraDistance / 10,
            0.1,
            1000
        );
        
        // Render play area boundary (square)
        this.render2DBoundary(playAreaSize);
        
        // Render ball
        this.renderBall(gameState.ball, currentPlayerId);
        
        // Render paddles
        this.render2DPaddles(gameState.paddles, currentPlayerId, settings);
        
        // Render score indicators
        this.render2DScoreIndicators(gameState, currentPlayerId);
    }
    
    /**
     * Render 2D play area boundary
     */
    render2DBoundary(playAreaSize) {
        const boundaryGeometry = new THREE.BoxGeometry(playAreaSize, playAreaSize, 0.1);
        const boundary = new THREE.Mesh(boundaryGeometry, this.materials.boundary);
        this.scene.add(boundary);
        this.gameObjects.boundaries.push(boundary);
    }
    
    /**
     * Render 2D paddles
     */
    render2DPaddles(paddles, currentPlayerId, settings) {
        paddles.forEach((paddle, playerId) => {
            const isCurrentPlayer = playerId === currentPlayerId;
            const color = isCurrentPlayer ? 0x00ff00 : 0xff0000;
            
            // Create paddle material
            const paddleMaterial = new THREE.MeshPhongMaterial({
                color: color,
                emissive: color,
                emissiveIntensity: isCurrentPlayer ? 0.3 : 0.1
            });
            
            // Create paddle geometry (thin rectangle)
            const paddleGeometry = new THREE.BoxGeometry(
                settings.PADDLE_SIZE_2D,
                0.05,
                0.1
            );
            
            const paddleMesh = new THREE.Mesh(paddleGeometry, paddleMaterial);
            paddleMesh.position.set(
                paddle.position[0],
                paddle.position[1],
                0
            );
            
            // Add glow effect for current player
            if (isCurrentPlayer) {
                this.addGlowEffect(paddleMesh, color);
            }
            
            this.scene.add(paddleMesh);
            this.gameObjects.paddles.set(playerId, paddleMesh);
        });
    }
    
    /**
     * Render 3D game mode
     */
    render3D(gameState, currentPlayerId) {
        const settings = gameState.settings;
        const playAreaSize = settings.PLAY_AREA_SIZE_3D;
        
        // Setup perspective camera for 3D
        this.canvas.setPerspectiveCamera();
        this.canvas.setCamera(
            new THREE.Vector3(3, 3, 3),
            new THREE.Vector3(0, 0, 0)
        );
        
        // Render play area cube
        this.render3DBoundary(playAreaSize);
        
        // Render ball
        this.renderBall(gameState.ball, currentPlayerId);
        
        // Render 3D paddles (2D squares in 3D space)
        this.render3DPaddles(gameState.paddles, currentPlayerId, settings);
    }
    
    /**
     * Render 3D play area boundary (cube)
     */
    render3DBoundary(playAreaSize) {
        const boundaryGeometry = new THREE.BoxGeometry(playAreaSize, playAreaSize, playAreaSize);
        const boundary = new THREE.Mesh(boundaryGeometry, this.materials.boundary);
        this.scene.add(boundary);
        this.gameObjects.boundaries.push(boundary);
    }
    
    /**
     * Render 3D paddles
     */
    render3DPaddles(paddles, currentPlayerId, settings) {
        paddles.forEach((paddle, playerId) => {
            const isCurrentPlayer = playerId === currentPlayerId;
            const color = isCurrentPlayer ? 0x00ff00 : 0xff0000;
            
            const paddleMaterial = new THREE.MeshPhongMaterial({
                color: color,
                side: THREE.DoubleSide,
                emissive: color,
                emissiveIntensity: isCurrentPlayer ? 0.2 : 0.05
            });
            
            const paddleGeometry = new THREE.PlaneGeometry(
                settings.PADDLE_SIZE_3D,
                settings.PADDLE_SIZE_3D
            );
            
            const paddleMesh = new THREE.Mesh(paddleGeometry, paddleMaterial);
            paddleMesh.position.set(
                paddle.position[0],
                paddle.position[1],
                paddle.position[2]
            );
            
            // Orient paddle to face inward
            this.orientPaddleToBoundary(paddleMesh, paddle.side);
            
            if (isCurrentPlayer) {
                this.addGlowEffect(paddleMesh, color);
            }
            
            this.scene.add(paddleMesh);
            this.gameObjects.paddles.set(playerId, paddleMesh);
        });
    }
    
    /**
     * Render 4D game mode (projected to 3D)
     */
    render4D(gameState, currentPlayerId) {
        const settings = gameState.settings;
        const playAreaSize = settings.PLAY_AREA_SIZE_4D;
        
        // Setup perspective camera
        this.canvas.setPerspectiveCamera();
        this.canvas.setCamera(
            new THREE.Vector3(4, 4, 4),
            new THREE.Vector3(0, 0, 0)
        );
        
        // Render nested hypercube boundaries
        this.render4DBoundary(playAreaSize);
        
        // Render ball with 4D effects
        this.render4DBall(gameState.ball, currentPlayerId);
        
        // Render 4D paddles (3D cubes)
        this.render4DPaddles(gameState.paddles, currentPlayerId, settings);
    }
    
    /**
     * Render 4D boundary (nested cubes representing hypercube)
     */
    render4DBoundary(playAreaSize) {
        for (let i = 0; i < 3; i++) {
            const size = playAreaSize * (1 - i * 0.1);
            const boundaryGeometry = new THREE.BoxGeometry(size, size, size);
            const boundaryMaterial = new THREE.MeshBasicMaterial({
                color: 0x00ff00,
                wireframe: true,
                transparent: true,
                opacity: 0.3 - i * 0.1
            });
            const boundary = new THREE.Mesh(boundaryGeometry, boundaryMaterial);
            this.scene.add(boundary);
            this.gameObjects.boundaries.push(boundary);
        }
    }
    
    /**
     * Render ball with 4D visualization effects
     */
    render4DBall(ball, currentPlayerId) {
        const ballGeometry = new THREE.SphereGeometry(
            ball.radius || 0.05,
            16,
            16
        );
        
        const ballMaterial = new THREE.MeshPhongMaterial({
            color: 0xffffff,
            emissive: 0x666666,
            emissiveIntensity: 0.3,
            transparent: true,
            opacity: 0.8
        });
        
        const ballMesh = new THREE.Mesh(ballGeometry, ballMaterial);
        ballMesh.position.set(
            ball.position[0],
            ball.position[1],
            ball.position[2]
        );
        
        // Scale based on 4D position (W coordinate)
        const wPosition = Math.abs(ball.position[3] || 0);
        ballMesh.scale.setScalar(1 + wPosition * 0.5);
        
        this.scene.add(ballMesh);
        this.gameObjects.ball = ballMesh;
    }
    
    /**
     * Render ball (generic)
     */
    renderBall(ball, currentPlayerId) {
        const ballGeometry = new THREE.SphereGeometry(
            ball.radius || 0.05,
            16,
            16
        );
        
        const ballMesh = new THREE.Mesh(ballGeometry, this.materials.ball);
        ballMesh.position.set(
            ball.position[0],
            ball.position[1],
            ball.position[2] || 0
        );
        
        this.scene.add(ballMesh);
        this.gameObjects.ball = ballMesh;
    }
    
    /**
     * Render 4D paddles
     */
    render4DPaddles(paddles, currentPlayerId, settings) {
        paddles.forEach((paddle, playerId) => {
            const isCurrentPlayer = playerId === currentPlayerId;
            const color = isCurrentPlayer ? 0x00ff00 : 0xff0000;
            
            const paddleMaterial = new THREE.MeshPhongMaterial({
                color: color,
                transparent: true,
                opacity: 0.7,
                emissive: color,
                emissiveIntensity: isCurrentPlayer ? 0.2 : 0.05
            });
            
            const paddleGeometry = new THREE.BoxGeometry(
                settings.PADDLE_SIZE_4D,
                settings.PADDLE_SIZE_4D,
                settings.PADDLE_SIZE_4D
            );
            
            const paddleMesh = new THREE.Mesh(paddleGeometry, paddleMaterial);
            paddleMesh.position.set(
                paddle.position[0],
                paddle.position[1],
                paddle.position[2]
            );
            
            // Scale based on 4D position
            const wPaddlePos = Math.abs(paddle.position[3] || 0);
            paddleMesh.scale.setScalar(1 + wPaddlePos * 0.3);
            
            if (isCurrentPlayer) {
                this.addGlowEffect(paddleMesh, color);
            }
            
            this.scene.add(paddleMesh);
            this.gameObjects.paddles.set(playerId, paddleMesh);
        });
    }
    
    /**
     * Orient paddle to face inward toward play area
     */
    orientPaddleToBoundary(paddleMesh, sideIndex) {
        // Simple orientation based on side
        const rotations = [
            { x: 0, y: 0, z: 0 },           // Side 0: +X
            { x: 0, y: Math.PI, z: 0 },     // Side 1: -X
            { x: 0, y: 0, z: Math.PI / 2 }, // Side 2: +Y
            { x: 0, y: 0, z: -Math.PI / 2 },// Side 3: -Y
            { x: Math.PI / 2, y: 0, z: 0 }, // Side 4: +Z
            { x: -Math.PI / 2, y: 0, z: 0 } // Side 5: -Z
        };
        
        const rotation = rotations[sideIndex] || { x: 0, y: 0, z: 0 };
        paddleMesh.rotation.set(rotation.x, rotation.y, rotation.z);
    }
    
    /**
     * Add glow effect to game object
     */
    addGlowEffect(mesh, color) {
        const glowGeometry = mesh.geometry.clone();
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.3
        });
        
        const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
        glowMesh.position.copy(mesh.position);
        glowMesh.rotation.copy(mesh.rotation);
        glowMesh.scale.copy(mesh.scale).multiplyScalar(1.2);
        
        this.scene.add(glowMesh);
    }
    
    /**
     * Render 2D score indicators
     */
    render2DScoreIndicators(gameState, currentPlayerId) {
        // This could be extended to show score indicators in 3D space
        // For now, scores are handled by the UI system
    }
    
    /**
     * Clear all game objects from scene
     */
    clearGameObjects() {
        // Clear ball
        if (this.gameObjects.ball) {
            this.scene.remove(this.gameObjects.ball);
            this.gameObjects.ball = null;
        }
        
        // Clear paddles
        this.gameObjects.paddles.forEach((paddle) => {
            this.scene.remove(paddle);
        });
        this.gameObjects.paddles.clear();
        
        // Clear boundaries
        this.gameObjects.boundaries.forEach((boundary) => {
            this.scene.remove(boundary);
        });
        this.gameObjects.boundaries = [];
        
        // Clear trails
        this.gameObjects.trails.forEach((trail) => {
            this.scene.remove(trail);
        });
        this.gameObjects.trails = [];
    }
    
    /**
     * Update rendering settings
     */
    updateSettings(settings) {
        this.settings = { ...this.settings, ...settings };
    }
    
    /**
     * Dispose of renderer resources
     */
    dispose() {
        this.clearGameObjects();
        
        // Dispose materials
        Object.values(this.materials).forEach((material) => {
            if (material && material.dispose) {
                material.dispose();
            }
        });
    }
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DimensionRenderer;
}