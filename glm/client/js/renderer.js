// Enhanced Three.js renderer for 2D and 3D Pong with visual effects and smooth animations
class Renderer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.scene = null;
        this.camera = null;
        this.camera3D = null;
        this.camera2D = null;
        this.renderer = null;
        this.gameObjects = {};
        this.effects = {};
        this.currentDimension = '2D';
        
        // Animation properties
        this.animationTime = 0;
        this.smoothFactor = 0.15; // For smooth interpolation
        
        // 3D camera controls
        this.cameraControls = {
            rotation: { x: 0.3, y: 0.5, z: 0 },
            distance: 15,
            autoRotate: true,
            rotationSpeed: 0.002
        };
        
        // Visual settings
        this.visualSettings = {
            ballGlow: true,
            paddleGlow: true,
            ballTrail: true,
            collisionEffects: true,
            scoreAnimations: true,
            smoothTransitions: true,
            showGrid: true,
            showDepthIndicators: true,
            showBallTrajectory: true
        };
        
        this.init();
    }
    
    init() {
        // Initialize Three.js scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000814);
        
        // Initialize cameras for both 2D and 3D views
        this.setupCameras();
        
        // Initialize renderer
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        
        // Add lighting and effects
        this.setupLighting();
        this.setupEffects();
        
        // Handle window resize
        window.addEventListener('resize', () => this.onWindowResize());
        
        // Setup mouse controls for 3D camera
        this.setupCameraControls();
        
        console.log('Enhanced 2D/3D renderer initialized');
    }
    
    setupCameras() {
        const aspect = window.innerWidth / window.innerHeight;
        
        // 2D Orthographic Camera
        const frustumSize = 12;
        this.camera2D = new THREE.OrthographicCamera(
            -frustumSize * aspect / 2, frustumSize * aspect / 2,
            frustumSize / 2, -frustumSize / 2,
            0.1, 1000
        );
        this.camera2D.position.set(0, 0, 10);
        this.camera2D.lookAt(0, 0, 0);
        
        // 3D Perspective Camera
        this.camera3D = new THREE.PerspectiveCamera(
            75, // Field of view
            aspect,
            0.1, // Near clipping plane
            1000 // Far clipping plane
        );
        this.updateCamera3DPosition();
        
        // Start with 2D camera
        this.camera = this.camera2D;
    }
    
    updateCamera3DPosition() {
        const { rotation, distance } = this.cameraControls;
        
        // Calculate camera position based on spherical coordinates
        const x = distance * Math.sin(rotation.y) * Math.cos(rotation.x);
        const y = distance * Math.sin(rotation.x);
        const z = distance * Math.cos(rotation.y) * Math.cos(rotation.x);
        
        this.camera3D.position.set(x, y, z);
        this.camera3D.lookAt(0, 0, 0);
    }
    
    setupCameraControls() {
        let isMouseDown = false;
        let mouseX = 0;
        let mouseY = 0;
        
        this.canvas.addEventListener('mousedown', (e) => {
            if (this.currentDimension === '3D') {
                isMouseDown = true;
                mouseX = e.clientX;
                mouseY = e.clientY;
                this.cameraControls.autoRotate = false;
            }
        });
        
        this.canvas.addEventListener('mouseup', () => {
            isMouseDown = false;
        });
        
        this.canvas.addEventListener('mousemove', (e) => {
            if (isMouseDown && this.currentDimension === '3D') {
                const deltaX = e.clientX - mouseX;
                const deltaY = e.clientY - mouseY;
                
                this.cameraControls.rotation.y += deltaX * 0.01;
                this.cameraControls.rotation.x += deltaY * 0.01;
                
                // Clamp vertical rotation
                this.cameraControls.rotation.x = Math.max(-Math.PI/2, Math.min(Math.PI/2, this.cameraControls.rotation.x));
                
                this.updateCamera3DPosition();
                
                mouseX = e.clientX;
                mouseY = e.clientY;
            }
        });
        
        this.canvas.addEventListener('wheel', (e) => {
            if (this.currentDimension === '3D') {
                e.preventDefault();
                this.cameraControls.distance += e.deltaY * 0.01;
                this.cameraControls.distance = Math.max(5, Math.min(30, this.cameraControls.distance));
                this.updateCamera3DPosition();
            }
        });
        
        this.canvas.addEventListener('dblclick', () => {
            if (this.currentDimension === '3D') {
                this.cameraControls.autoRotate = !this.cameraControls.autoRotate;
            }
        });
    }
    
    setupLighting() {
        // Ambient light for overall illumination
        const ambientLight = new THREE.AmbientLight(0x404040, 0.3);
        this.scene.add(ambientLight);
        
        // Main directional light
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.7);
        directionalLight.position.set(0, 0, 10);
        directionalLight.castShadow = true;
        this.scene.add(directionalLight);
        
        // Colored accent lights
        const leftLight = new THREE.PointLight(0x00ff88, 0.5, 20);
        leftLight.position.set(-8, 0, 5);
        this.scene.add(leftLight);
        
        const rightLight = new THREE.PointLight(0xff0088, 0.5, 20);
        rightLight.position.set(8, 0, 5);
        this.scene.add(rightLight);
        
        // Additional 3D lighting
        const topLight = new THREE.PointLight(0x8888ff, 0.3, 15);
        topLight.position.set(0, 8, 0);
        this.scene.add(topLight);
        
        const bottomLight = new THREE.PointLight(0xff8888, 0.3, 15);
        bottomLight.position.set(0, -8, 0);
        this.scene.add(bottomLight);
    }
    
    setupEffects() {
        // Create particle system for collision effects
        this.effects.particles = this.createParticleSystem();
        this.scene.add(this.effects.particles);
        
        // Create glow effect materials
        this.effects.glowMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.3
        });
    }
    
    createParticleSystem() {
        const particleCount = 100;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const sizes = new Float32Array(particleCount);
        
        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] = 0;
            positions[i * 3 + 1] = 0;
            positions[i * 3 + 2] = 0;
            
            colors[i * 3] = 1;
            colors[i * 3 + 1] = 1;
            colors[i * 3 + 2] = 1;
            
            sizes[i] = Math.random() * 0.1 + 0.05;
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        
        const material = new THREE.PointsMaterial({
            size: 0.1,
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending
        });
        
        return new THREE.Points(geometry, material);
    }
    
    render(gameState) {
        if (!gameState) return;
        
        this.animationTime += 0.016; // Assuming 60 FPS
        
        // Update dimension if changed
        if (gameState.dimension !== this.currentDimension) {
            this.setDimension(gameState.dimension);
        }
        
        // Clear existing game objects
        this.clearGameObjects();
        
        // Render based on dimension
        if (gameState.dimension === '2D') {
            this.render2D(gameState);
        } else if (gameState.dimension === '3D') {
            this.render3D(gameState);
        }
        
        // Update effects
        this.updateEffects(gameState);
        
        // Auto-rotate camera in 3D mode
        if (this.currentDimension === '3D' && this.cameraControls.autoRotate) {
            this.cameraControls.rotation.y += this.cameraControls.rotationSpeed;
            this.updateCamera3DPosition();
        }
        
        // Render the scene
        this.renderer.render(this.scene, this.camera);
    }
    
    setDimension(dimension) {
        this.currentDimension = dimension;
        
        if (dimension === '2D') {
            this.camera = this.camera2D;
        } else if (dimension === '3D') {
            this.camera = this.camera3D;
            this.updateCamera3DPosition();
        }
        
        console.log(`Renderer switched to ${dimension} mode`);
    }
    
    render2D(gameState) {
        const settings = gameState.settings || GAME_CONSTANTS.DEFAULT_SETTINGS;
        
        // Render play area
        this.renderPlayArea2D(settings.playAreaSize);
        
        // Render center line
        this.renderCenterLine2D(settings.playAreaSize);
        
        // Render ball with trail
        if (gameState.ball) {
            this.renderBall2D(gameState.ball);
            if (this.visualSettings.ballTrail && gameState.ball.trail) {
                this.renderBallTrail2D(gameState.ball.trail);
            }
        }
        
        // Render paddles
        if (gameState.players) {
            Object.values(gameState.players).forEach(player => {
                this.renderPaddle2D(player);
            });
        }
        
        // Render score
        if (gameState.score) {
            this.renderScore2D(gameState.score);
        }
        
        // Render collision effects
        if (gameState.effects && gameState.effects.collisions) {
            this.renderCollisionEffects2D(gameState.effects.collisions);
        }
        
        // Render score animations
        if (gameState.effects && gameState.effects.scoreAnimations) {
            this.renderScoreAnimations2D(gameState.effects.scoreAnimations);
        }
    }
    
    render3D(gameState) {
        const settings = gameState.settings || GAME_CONSTANTS.DEFAULT_SETTINGS;
        
        // Render 3D play area (cube)
        this.renderPlayArea3D(settings.playAreaSize);
        
        // Render 3D grid and depth indicators
        if (this.visualSettings.showGrid) {
            this.render3DGrid(settings.playAreaSize);
        }
        
        // Render ball with 3D effects
        if (gameState.ball) {
            this.renderBall3D(gameState.ball);
            if (this.visualSettings.ballTrail && gameState.ball.trail) {
                this.renderBallTrail3D(gameState.ball.trail);
            }
            if (this.visualSettings.showBallTrajectory) {
                this.renderBallTrajectory3D(gameState.ball);
            }
        }
        
        // Render 3D paddles for all 6 faces
        if (gameState.players) {
            Object.values(gameState.players).forEach(player => {
                this.renderPaddle3D(player);
            });
        }
        
        // Render 3D score
        if (gameState.score) {
            this.renderScore3D(gameState.score);
        }
        
        // Render 3D collision effects
        if (gameState.effects && gameState.effects.collisions) {
            this.renderCollisionEffects3D(gameState.effects.collisions);
        }
        
        // Render depth perception aids
        if (this.visualSettings.showDepthIndicators) {
            this.renderDepthIndicators3D(settings.playAreaSize);
        }
    }
    
    renderPlayArea3D(size) {
        // Create wireframe cube boundary
        const cubeGeometry = new THREE.BoxGeometry(size.x, size.y, size.z);
        const cubeMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ff88,
            wireframe: true,
            transparent: true,
            opacity: 0.2
        });
        
        const cube = new THREE.Mesh(cubeGeometry, cubeMaterial);
        this.scene.add(cube);
        this.gameObjects.boundary = cube;
        
        // Create edge highlights for better depth perception
        const edges = new THREE.EdgesGeometry(cubeGeometry);
        const edgesMaterial = new THREE.LineBasicMaterial({
            color: 0x00ff88,
            transparent: true,
            opacity: 0.6
        });
        const edgesMesh = new THREE.LineSegments(edges, edgesMaterial);
        this.scene.add(edgesMesh);
        this.gameObjects.edges = edgesMesh;
        
        // Create corner spheres for 3D reference points
        const cornerGeometry = new THREE.SphereGeometry(0.1, 8, 8);
        const cornerMaterial = new THREE.MeshPhongMaterial({
            color: 0x00ff88,
            emissive: 0x00ff88,
            emissiveIntensity: 0.3
        });
        
        const corners = [
            [-size.x/2, -size.y/2, -size.z/2], [-size.x/2, -size.y/2, size.z/2],
            [-size.x/2, size.y/2, -size.z/2], [-size.x/2, size.y/2, size.z/2],
            [size.x/2, -size.y/2, -size.z/2], [size.x/2, -size.y/2, size.z/2],
            [size.x/2, size.y/2, -size.z/2], [size.x/2, size.y/2, size.z/2]
        ];
        
        corners.forEach(([x, y, z]) => {
            const corner = new THREE.Mesh(cornerGeometry, cornerMaterial);
            corner.position.set(x, y, z);
            this.scene.add(corner);
        });
    }
    
    render3DGrid(size) {
        // Create grid planes for better depth perception
        const gridMaterial = new THREE.LineBasicMaterial({
            color: 0x444444,
            transparent: true,
            opacity: 0.3
        });
        
        // XY plane grid (front/back)
        for (let z = -size.z/2; z <= size.z/2; z += size.z/4) {
            const gridGeometry = new THREE.BufferGeometry();
            const gridPoints = [];
            
            for (let x = -size.x/2; x <= size.x/2; x += size.x/10) {
                gridPoints.push(x, -size.y/2, z);
                gridPoints.push(x, size.y/2, z);
            }
            
            for (let y = -size.y/2; y <= size.y/2; y += size.y/10) {
                gridPoints.push(-size.x/2, y, z);
                gridPoints.push(size.x/2, y, z);
            }
            
            gridGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gridPoints, 3));
            const grid = new THREE.LineSegments(gridGeometry, gridMaterial);
            this.scene.add(grid);
        }
        
        // XZ plane grid (top/bottom)
        for (let y = -size.y/2; y <= size.y/2; y += size.y/4) {
            const gridGeometry = new THREE.BufferGeometry();
            const gridPoints = [];
            
            for (let x = -size.x/2; x <= size.x/2; x += size.x/10) {
                gridPoints.push(x, y, -size.z/2);
                gridPoints.push(x, y, size.z/2);
            }
            
            for (let z = -size.z/2; z <= size.z/2; z += size.z/10) {
                gridPoints.push(-size.x/2, y, z);
                gridPoints.push(size.x/2, y, z);
            }
            
            gridGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gridPoints, 3));
            const grid = new THREE.LineSegments(gridGeometry, gridMaterial);
            this.scene.add(grid);
        }
    }
    
    renderBall3D(ball) {
        const position = ball.position || { x: 0, y: 0, z: 0 };
        const radius = ball.radius || 0.2;
        
        // Main ball with enhanced 3D material
        const ballGeometry = new THREE.SphereGeometry(radius, 32, 32);
        const ballMaterial = new THREE.MeshPhongMaterial({
            color: 0xff4444,
            emissive: 0xff4444,
            emissiveIntensity: 0.3,
            shininess: 100,
            specular: 0xffffff
        });
        
        const ballMesh = new THREE.Mesh(ballGeometry, ballMaterial);
        ballMesh.position.set(position.x, position.y, position.z || 0);
        ballMesh.castShadow = true;
        ballMesh.receiveShadow = true;
        
        // Add 3D glow effect with multiple layers
        if (this.visualSettings.ballGlow) {
            const glowGeometry = new THREE.SphereGeometry(radius * 1.8, 16, 16);
            const glowMaterial = new THREE.MeshBasicMaterial({
                color: 0xff4444,
                transparent: true,
                opacity: 0.15
            });
            
            const glow = new THREE.Mesh(glowGeometry, glowMaterial);
            ballMesh.add(glow);
            
            // Add inner glow
            const innerGlowGeometry = new THREE.SphereGeometry(radius * 1.3, 16, 16);
            const innerGlowMaterial = new THREE.MeshBasicMaterial({
                color: 0xff8888,
                transparent: true,
                opacity: 0.2
            });
            
            const innerGlow = new THREE.Mesh(innerGlowGeometry, innerGlowMaterial);
            ballMesh.add(innerGlow);
        }
        
        // Add 3D pulsing animation
        const pulseScale = 1 + Math.sin(this.animationTime * 5) * 0.08;
        ballMesh.scale.set(pulseScale, pulseScale, pulseScale);
        
        this.scene.add(ballMesh);
        this.gameObjects.ball = ballMesh;
    }
    
    renderBallTrail3D(trail) {
        if (!trail || trail.length < 2) return;
        
        const trailGeometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const sizes = [];
        
        trail.forEach((point, index) => {
            positions.push(point.position.x, point.position.y, point.position.z || 0);
            
            const opacity = (index / trail.length) * 0.6;
            colors.push(1, 0.3, 0.3, opacity);
            
            const size = (index / trail.length) * 0.15;
            sizes.push(size);
        });
        
        trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        trailGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
        trailGeometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
        
        const trailMaterial = new THREE.PointsMaterial({
            size: 0.15,
            vertexColors: true,
            transparent: true,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true
        });
        
        const trailMesh = new THREE.Points(trailGeometry, trailMaterial);
        this.scene.add(trailMesh);
        this.gameObjects.ballTrail = trailMesh;
    }
    
    renderBallTrajectory3D(ball) {
        if (!ball.position || !ball.velocity) return;
        
        // Predict future ball position
        const futurePos = VectorND.fromObject(ball.position)
            .add(VectorND.fromObject(ball.velocity).multiply(2));
        
        const trajectoryGeometry = new THREE.BufferGeometry();
        const trajectoryPoints = [];
        
        // Create trajectory line
        trajectoryPoints.push(ball.position.x, ball.position.y, ball.position.z || 0);
        trajectoryPoints.push(futurePos.x, futurePos.y, futurePos.z || 0);
        
        trajectoryGeometry.setAttribute('position', new THREE.Float32BufferAttribute(trajectoryPoints, 3));
        
        const trajectoryMaterial = new THREE.LineBasicMaterial({
            color: 0xffff00,
            transparent: true,
            opacity: 0.5,
            dashed: true
        });
        
        const trajectory = new THREE.Line(trajectoryGeometry, trajectoryMaterial);
        this.scene.add(trajectory);
        this.gameObjects.trajectory = trajectory;
    }
    
    renderPaddle3D(player) {
        const position = player.position || { x: 0, y: 0, z: 0 };
        const size = player.size || { x: 1, y: 1, z: 1 };
        
        // Determine paddle orientation based on player position
        let paddleWidth, paddleHeight, paddleDepth;
        let rotation = { x: 0, y: 0, z: 0 };
        
        if (Math.abs(position.x) > 0.5) {
            // Left/Right paddles (X-axis faces)
            paddleWidth = size.z;
            paddleHeight = size.y;
            paddleDepth = size.x;
            rotation.y = position.x > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else if (Math.abs(position.y) > 0.5) {
            // Top/Bottom paddles (Y-axis faces)
            paddleWidth = size.x;
            paddleHeight = size.z;
            paddleDepth = size.y;
            rotation.x = position.y > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else if (Math.abs(position.z) > 0.5) {
            // Front/Back paddles (Z-axis faces)
            paddleWidth = size.x;
            paddleHeight = size.y;
            paddleDepth = size.z;
            // No rotation needed for front/back
        }
        
        const paddleGeometry = new THREE.BoxGeometry(paddleWidth, paddleHeight, paddleDepth);
        
        // Color based on player type and position
        const baseColor = player.isComputer ? 0x4444ff : 0x44ff44;
        const paddleMaterial = new THREE.MeshPhongMaterial({
            color: baseColor,
            emissive: baseColor,
            emissiveIntensity: player.isComputer ? 0.1 : 0.2,
            shininess: 100,
            specular: 0xffffff
        });
        
        const paddle = new THREE.Mesh(paddleGeometry, paddleMaterial);
        paddle.position.set(position.x, position.y, position.z || 0);
        paddle.rotation.set(rotation.x, rotation.y, rotation.z);
        paddle.castShadow = true;
        paddle.receiveShadow = true;
        
        // Add 3D glow effect for human player
        if (!player.isComputer && this.visualSettings.paddleGlow) {
            const glowGeometry = new THREE.BoxGeometry(
                paddleWidth * 1.1, paddleHeight * 1.1, paddleDepth * 1.1
            );
            const glowMaterial = new THREE.MeshBasicMaterial({
                color: baseColor,
                transparent: true,
                opacity: 0.2
            });
            
            const glow = new THREE.Mesh(glowGeometry, glowMaterial);
            paddle.add(glow);
        }
        
        this.scene.add(paddle);
        this.gameObjects[player.id] = paddle;
    }
    
    renderScore3D(score) {
        // 3D score positioning around the cube
        const scorePositions = {
            'P1': { x: -6, y: 4, z: 0 },  // Left
            'P2': { x: 6, y: 4, z: 0 },   // Right
            'P3': { x: 0, y: -6, z: 0 },  // Bottom
            'P4': { x: 0, y: 6, z: 0 },   // Top
            'P5': { x: 0, y: 4, z: -6 },  // Back
            'P6': { x: 0, y: 4, z: 6 }    // Front
        };
        
        Object.keys(score).forEach(playerId => {
            const playerScore = score[playerId];
            const pos = scorePositions[playerId];
            
            if (pos && playerScore > 0) {
                // Create 3D score indicator
                const scoreGeometry = new THREE.SphereGeometry(0.3 + playerScore * 0.05, 16, 16);
                const scoreMaterial = new THREE.MeshPhongMaterial({
                    color: 0xffff00,
                    emissive: 0xffff00,
                    emissiveIntensity: 0.3
                });
                
                const scoreIndicator = new THREE.Mesh(scoreGeometry, scoreMaterial);
                scoreIndicator.position.set(pos.x, pos.y, pos.z);
                
                // Add floating animation
                const floatY = Math.sin(this.animationTime * 2 + playerScore) * 0.2;
                scoreIndicator.position.y += floatY;
                
                this.scene.add(scoreIndicator);
                this.gameObjects[`score_${playerId}`] = scoreIndicator;
            }
        });
    }
    
    renderCollisionEffects3D(collisions) {
        collisions.forEach(collision => {
            const age = Date.now() - collision.timestamp;
            const progress = age / collision.duration;
            
            if (progress < 1) {
                const scale = 1 + progress * 3;
                const opacity = 1 - progress;
                
                // Create 3D shockwave effect
                const effectGeometry = new THREE.SphereGeometry(scale * 0.5, 16, 16);
                const effectMaterial = new THREE.MeshBasicMaterial({
                    color: 0xffffff,
                    transparent: true,
                    opacity: opacity * 0.4,
                    side: THREE.DoubleSide,
                    wireframe: true
                });
                
                const effect = new THREE.Mesh(effectGeometry, effectMaterial);
                effect.position.set(
                    collision.position.x,
                    collision.position.y,
                    collision.position.z || 0
                );
                
                this.scene.add(effect);
            }
        });
    }
    
    renderDepthIndicators3D(size) {
        // Add depth perception helpers
        const indicatorMaterial = new THREE.MeshBasicMaterial({
            color: 0x888888,
            transparent: true,
            opacity: 0.3
        });
        
        // Add axis indicators
        const axisLength = size.x / 2 + 1;
        
        // X-axis (red)
        const xGeometry = new THREE.CylinderGeometry(0.02, 0.02, axisLength * 2, 8);
        const xMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        const xAxis = new THREE.Mesh(xGeometry, xMaterial);
        xAxis.rotation.z = Math.PI / 2;
        this.scene.add(xAxis);
        
        // Y-axis (green)
        const yGeometry = new THREE.CylinderGeometry(0.02, 0.02, axisLength * 2, 8);
        const yMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
        const yAxis = new THREE.Mesh(yGeometry, yMaterial);
        this.scene.add(yAxis);
        
        // Z-axis (blue)
        const zGeometry = new THREE.CylinderGeometry(0.02, 0.02, axisLength * 2, 8);
        const zMaterial = new THREE.MeshBasicMaterial({ color: 0x0000ff });
        const zAxis = new THREE.Mesh(zGeometry, zMaterial);
        zAxis.rotation.x = Math.PI / 2;
        this.scene.add(zAxis);
    }
    
    renderPlayArea2D(size) {
        // Create wireframe boundary
        const boundaryGeometry = new THREE.BoxGeometry(size.x, size.y, 0.1);
        const boundaryMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ff88,
            wireframe: true,
            transparent: true,
            opacity: 0.3
        });
        
        const boundary = new THREE.Mesh(boundaryGeometry, boundaryMaterial);
        boundary.position.z = -0.5;
        this.scene.add(boundary);
        this.gameObjects.boundary = boundary;
        
        // Create corner decorations
        const cornerSize = 0.5;
        const cornerGeometry = new THREE.BoxGeometry(cornerSize, cornerSize, 0.2);
        const cornerMaterial = new THREE.MeshPhongMaterial({
            color: 0x00ff88,
            emissive: 0x00ff88,
            emissiveIntensity: 0.2
        });
        
        const corners = [
            [-size.x/2, -size.y/2], [-size.x/2, size.y/2],
            [size.x/2, -size.y/2], [size.x/2, size.y/2]
        ];
        
        corners.forEach(([x, y]) => {
            const corner = new THREE.Mesh(cornerGeometry, cornerMaterial);
            corner.position.set(x, y, 0);
            this.scene.add(corner);
        });
    }
    
    renderCenterLine2D(size) {
        const lineGeometry = new THREE.BoxGeometry(0.1, size.y, 0.05);
        const lineMaterial = new THREE.MeshBasicMaterial({
            color: 0x444444,
            transparent: true,
            opacity: 0.5
        });
        
        const centerLine = new THREE.Mesh(lineGeometry, lineMaterial);
        centerLine.position.z = 0;
        this.scene.add(centerLine);
        this.gameObjects.centerLine = centerLine;
    }
    
    renderBall2D(ball) {
        const position = ball.position || { x: 0, y: 0, z: 0 };
        const radius = ball.radius || 0.2;
        
        // Main ball
        const ballGeometry = new THREE.SphereGeometry(radius, 16, 16);
        const ballMaterial = new THREE.MeshPhongMaterial({
            color: 0xff4444,
            emissive: 0xff4444,
            emissiveIntensity: 0.3,
            shininess: 100
        });
        
        const ballMesh = new THREE.Mesh(ballGeometry, ballMaterial);
        ballMesh.position.set(position.x, position.y, 0);
        ballMesh.castShadow = true;
        ballMesh.receiveShadow = true;
        
        // Add glow effect
        if (this.visualSettings.ballGlow) {
            const glowGeometry = new THREE.SphereGeometry(radius * 1.5, 16, 16);
            const glowMaterial = new THREE.MeshBasicMaterial({
                color: 0xff4444,
                transparent: true,
                opacity: 0.2
            });
            
            const glow = new THREE.Mesh(glowGeometry, glowMaterial);
            ballMesh.add(glow);
        }
        
        // Add pulsing animation
        const pulseScale = 1 + Math.sin(this.animationTime * 5) * 0.05;
        ballMesh.scale.set(pulseScale, pulseScale, pulseScale);
        
        this.scene.add(ballMesh);
        this.gameObjects.ball = ballMesh;
    }
    
    renderBallTrail2D(trail) {
        if (!trail || trail.length < 2) return;
        
        const trailGeometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const sizes = [];
        
        trail.forEach((point, index) => {
            positions.push(point.position.x, point.position.y, 0);
            
            const opacity = (index / trail.length) * 0.5;
            colors.push(1, 0.3, 0.3, opacity);
            
            const size = (index / trail.length) * 0.1;
            sizes.push(size);
        });
        
        trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        trailGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
        trailGeometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
        
        const trailMaterial = new THREE.PointsMaterial({
            size: 0.1,
            vertexColors: true,
            transparent: true,
            blending: THREE.AdditiveBlending
        });
        
        const trailMesh = new THREE.Points(trailGeometry, trailMaterial);
        this.scene.add(trailMesh);
        this.gameObjects.ballTrail = trailMesh;
    }
    
    renderPaddle2D(player) {
        const position = player.position || { x: 0, y: 0, z: 0 };
        const size = player.size || { x: 1, y: 1, z: 1 };
        
        // Determine paddle orientation based on player position
        const isVertical = Math.abs(position.x) > Math.abs(position.y);
        const paddleWidth = isVertical ? size.x : size.y;
        const paddleHeight = isVertical ? size.y : size.x;
        
        const paddleGeometry = new THREE.BoxGeometry(paddleWidth, paddleHeight, 0.3);
        
        // Color based on player type
        const baseColor = player.isComputer ? 0x4444ff : 0x44ff44;
        const paddleMaterial = new THREE.MeshPhongMaterial({
            color: baseColor,
            emissive: baseColor,
            emissiveIntensity: player.isComputer ? 0.1 : 0.2,
            shininess: 100
        });
        
        const paddle = new THREE.Mesh(paddleGeometry, paddleMaterial);
        paddle.position.set(position.x, position.y, 0);
        paddle.castShadow = true;
        paddle.receiveShadow = true;
        
        // Add glow effect for human player
        if (!player.isComputer && this.visualSettings.paddleGlow) {
            const glowGeometry = new THREE.BoxGeometry(paddleWidth * 1.2, paddleHeight * 1.2, 0.1);
            const glowMaterial = new THREE.MeshBasicMaterial({
                color: baseColor,
                transparent: true,
                opacity: 0.3
            });
            
            const glow = new THREE.Mesh(glowGeometry, glowMaterial);
            glow.position.z = -0.1;
            paddle.add(glow);
        }
        
        this.scene.add(paddle);
        this.gameObjects[player.id] = paddle;
    }
    
    renderScore2D(score) {
        // This would render score text - for now, we'll create simple score indicators
        const scorePositions = {
            'P1': { x: -4, y: 4 },  // Left
            'P2': { x: 4, y: 4 },   // Right
            'P3': { x: 0, y: -4 },  // Bottom
            'P4': { x: 0, y: 4 }    // Top
        };
        
        Object.keys(score).forEach(playerId => {
            const playerScore = score[playerId];
            const pos = scorePositions[playerId];
            
            if (pos && playerScore > 0) {
                // Create score indicator
                const scoreGeometry = new THREE.SphereGeometry(0.2 + playerScore * 0.1, 8, 8);
                const scoreMaterial = new THREE.MeshBasicMaterial({
                    color: 0xffff00,
                    transparent: true,
                    opacity: 0.8
                });
                
                const scoreIndicator = new THREE.Mesh(scoreGeometry, scoreMaterial);
                scoreIndicator.position.set(pos.x, pos.y, 1);
                
                this.scene.add(scoreIndicator);
                this.gameObjects[`score_${playerId}`] = scoreIndicator;
            }
        });
    }
    
    renderCollisionEffects2D(collisions) {
        collisions.forEach(collision => {
            const age = Date.now() - collision.timestamp;
            const progress = age / collision.duration;
            
            if (progress < 1) {
                const scale = 1 + progress * 2;
                const opacity = 1 - progress;
                
                const effectGeometry = new THREE.RingGeometry(0.1, scale * 0.5, 16);
                const effectMaterial = new THREE.MeshBasicMaterial({
                    color: 0xffffff,
                    transparent: true,
                    opacity: opacity * 0.5,
                    side: THREE.DoubleSide
                });
                
                const effect = new THREE.Mesh(effectGeometry, effectMaterial);
                effect.position.set(collision.position.x, collision.position.y, 0.5);
                
                this.scene.add(effect);
            }
        });
    }
    
    renderScoreAnimations2D(animations) {
        animations.forEach(animation => {
            const age = Date.now() - animation.startTime;
            const progress = age / animation.duration;
            
            if (progress < 1) {
                const scale = 1 + progress;
                const opacity = 1 - progress;
                const yOffset = progress * 2;
                
                const textGeometry = new THREE.PlaneGeometry(1, 0.5);
                const textMaterial = new THREE.MeshBasicMaterial({
                    color: 0xffff00,
                    transparent: true,
                    opacity: opacity
                });
                
                const textMesh = new THREE.Mesh(textGeometry, textMaterial);
                textMesh.position.set(0, yOffset, 2);
                textMesh.scale.set(scale, scale, scale);
                
                this.scene.add(textMesh);
            }
        });
    }
    
    updateEffects(gameState) {
        // Update particle system for collisions
        if (gameState.effects && gameState.effects.collisions) {
            this.updateParticles(gameState.effects.collisions);
        }
    }
    
    updateParticles(collisions) {
        const positions = this.effects.particles.geometry.attributes.position.array;
        const colors = this.effects.particles.geometry.attributes.color.array;
        
        // Reset particles
        for (let i = 0; i < positions.length; i += 3) {
            positions[i] = 0;
            positions[i + 1] = 0;
            positions[i + 2] = 0;
            colors[i] = 1;
            colors[i + 1] = 1;
            colors[i + 2] = 1;
        }
        
        // Update particles for active collisions
        let particleIndex = 0;
        collisions.forEach(collision => {
            const age = Date.now() - collision.timestamp;
            const progress = age / collision.duration;
            
            if (progress < 1 && particleIndex < positions.length / 3 - 3) {
                for (let i = 0; i < 10; i++) {
                    if (particleIndex < positions.length / 3) {
                        const angle = (i / 10) * Math.PI * 2;
                        const radius = progress * 2;
                        
                        positions[particleIndex * 3] = collision.position.x + Math.cos(angle) * radius;
                        positions[particleIndex * 3 + 1] = collision.position.y + Math.sin(angle) * radius;
                        positions[particleIndex * 3 + 2] = 0;
                        
                        colors[particleIndex * 3] = 1;
                        colors[particleIndex * 3 + 1] = 0.5;
                        colors[particleIndex * 3 + 2] = 0.5;
                        
                        particleIndex++;
                    }
                }
            }
        });
        
        this.effects.particles.geometry.attributes.position.needsUpdate = true;
        this.effects.particles.geometry.attributes.color.needsUpdate = true;
    }
    
    clearGameObjects() {
        // Remove all game objects from the scene
        Object.values(this.gameObjects).forEach(object => {
            if (object && object.parent) {
                this.scene.remove(object);
            }
        });
        this.gameObjects = {};
    }
    
    onWindowResize() {
        const aspect = window.innerWidth / window.innerHeight;
        const frustumSize = 12;
        
        // Update 2D camera
        this.camera2D.left = -frustumSize * aspect / 2;
        this.camera2D.right = frustumSize * aspect / 2;
        this.camera2D.top = frustumSize / 2;
        this.camera2D.bottom = -frustumSize / 2;
        this.camera2D.updateProjectionMatrix();
        
        // Update 3D camera
        this.camera3D.aspect = aspect;
        this.camera3D.updateProjectionMatrix();
        
        // Update current camera
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    // Set visual settings
    setVisualSettings(settings) {
        this.visualSettings = { ...this.visualSettings, ...settings };
    }
    
    // Get visual settings
    getVisualSettings() {
        return this.visualSettings;
    }
    
    // Dispose of resources
    dispose() {
        if (this.renderer) {
            this.renderer.dispose();
        }
        
        // Remove event listeners
        window.removeEventListener('resize', this.onWindowResize);
    }
}