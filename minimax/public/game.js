class PongGame {
    constructor(canvasId, dimension = 2) {
        this.dimension = dimension;
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        
        // Renderer selection
        this.useThreeJS = typeof THREE !== 'undefined' && this.dimension > 2;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        
        this.gameObjects = {
            ball: null,
            paddles: [],
            boundaries: []
        };
        
        // Game state
        this.isRunning = false;
        this.isPaused = false;
        this.gameState = null;
        this.players = [];
        this.localPlayerId = null;
        
        // Game settings
        this.settings = {
            ballSpeed: 5,
            paddleSpeed: 8,
            paddleSize: 20,
            maxBounceAngle: 45,
            fieldSize: 100
        };
        
        // Input handling
        this.inputState = {
            keyboard: {},
            mouse: { x: 0, y: 0 },
            phone: null
        };
        
        // Initialize renderer based on dimension
        if (this.useThreeJS) {
            this.setupThreeJS();
        } else {
            this.setup2DCanvas();
        }
        
        this.setupEventListeners();
    }

    setup2DCanvas() {
        // Initialize 2D canvas context and game objects
        this.create2DGameObjects();
        
        // Set up canvas resize
        this.onWindowResize();
        
        // Start animation loop for 2D
        this.animate();
    }

    create2DGameObjects() {
        // Create simple game objects for 2D rendering
        this.gameObjects.ball = {
            x: 0,
            y: 0,
            vx: 2,
            vy: 1,
            position: [0, 0, 0] // Add position array for compatibility
        };
        this.gameObjects.paddles = [];
        
        const maxPlayers = this.dimension * 2;
        for (let i = 0; i < maxPlayers; i++) {
            this.gameObjects.paddles.push({
                x: i === 0 ? -this.settings.fieldSize/2 :
                   i === 1 ? this.settings.fieldSize/2 : 0,
                y: 0,
                position: [i === 0 ? -this.settings.fieldSize/2 :
                          i === 1 ? this.settings.fieldSize/2 : 0, 0, 0],
                side: `P${i + 1}`
            });
        }
    }

    setupThreeJS() {
        if (typeof THREE === 'undefined') {
            console.error('Three.js not loaded');
            return;
        }

        // Scene setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000510);

        // Camera setup based on dimension
        this.setupCamera();

        // Renderer setup
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true
        });
        this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        // Lighting
        this.setupLighting();

        // Game objects
        this.createGameObjects();

        // Animation loop
        this.animate();
    }

    setupCamera() {
        const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
        
        if (this.dimension === 2) {
            // Orthographic camera for 2D
            const frustumSize = 200;
            this.camera = new THREE.OrthographicCamera(
                frustumSize * aspect / -2,
                frustumSize * aspect / 2,
                frustumSize / 2,
                frustumSize / -2,
                0.1,
                1000
            );
            this.camera.position.set(0, 0, 100);
            this.camera.lookAt(0, 0, 0);
        } else {
            // Perspective camera for 3D/4D
            this.camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
            if (this.dimension === 3) {
                this.camera.position.set(150, 150, 150);
                this.camera.lookAt(0, 0, 0);
            } else if (this.dimension === 4) {
                // For 4D, we'll simulate with multiple camera angles
                this.camera.position.set(200, 200, 200);
                this.camera.lookAt(0, 0, 0);
            }
        }
    }

    setupLighting() {
        // Ambient light
        const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
        this.scene.add(ambientLight);

        // Directional light
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(100, 100, 100);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        this.scene.add(directionalLight);

        // Point lights for better illumination
        const pointLight1 = new THREE.PointLight(0x4fc3f7, 0.5, 200);
        pointLight1.position.set(-100, 100, 100);
        this.scene.add(pointLight1);

        const pointLight2 = new THREE.PointLight(0x66bb6a, 0.5, 200);
        pointLight2.position.set(100, -100, -100);
        this.scene.add(pointLight2);
    }

    createGameObjects() {
        this.createBall();
        this.createPaddles();
        this.createBoundaries();
        this.createGrid();
    }

    createBall() {
        const geometry = new THREE.SphereGeometry(3, 16, 16);
        const material = new THREE.MeshPhongMaterial({
            color: 0xffffff,
            emissive: 0x111111,
            shininess: 100
        });
        
        this.gameObjects.ball = new THREE.Mesh(geometry, material);
        this.gameObjects.ball.castShadow = true;
        this.gameObjects.ball.receiveShadow = true;
        this.scene.add(this.gameObjects.ball);

        // Add glow effect
        const glowGeometry = new THREE.SphereGeometry(5, 16, 16);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0x4fc3f7,
            transparent: true,
            opacity: 0.3
        });
        const glow = new THREE.Mesh(glowGeometry, glowMaterial);
        this.gameObjects.ball.add(glow);
    }

    createPaddles() {
        const maxPlayers = this.dimension * 2;
        const colors = [
            0xff5722, 0x2196f3, 0x4caf50, 0xff9800,
            0x9c27b0, 0xe91e63, 0x607d8b, 0x795548
        ];

        for (let i = 0; i < maxPlayers; i++) {
            const geometry = this.dimension === 2 
                ? new THREE.BoxGeometry(this.settings.paddleSize, this.settings.paddleSize, 5)
                : new THREE.BoxGeometry(this.settings.paddleSize, this.settings.paddleSize, this.settings.paddleSize);
            
            const material = new THREE.MeshPhongMaterial({
                color: colors[i % colors.length],
                transparent: true,
                opacity: 0.8
            });
            
            const paddle = new THREE.Mesh(geometry, material);
            paddle.castShadow = true;
            paddle.receiveShadow = true;
            
            // Position paddle based on side
            this.positionPaddle(paddle, i);
            
            this.gameObjects.paddles.push(paddle);
            this.scene.add(paddle);
        }
    }

    positionPaddle(paddle, sideIndex) {
        const fieldSize = this.settings.fieldSize;
        
        switch (sideIndex) {
            case 0: // P1 - Left
                paddle.position.set(-fieldSize/2, 0, 0);
                break;
            case 1: // P2 - Right
                paddle.position.set(fieldSize/2, 0, 0);
                break;
            case 2: // P3 - Top (if 3D/4D)
                if (this.dimension >= 3) {
                    paddle.position.set(0, fieldSize/2, 0);
                }
                break;
            case 3: // P4 - Bottom (if 3D/4D)
                if (this.dimension >= 3) {
                    paddle.position.set(0, -fieldSize/2, 0);
                }
                break;
            case 4: // P5 - Front (if 4D)
                if (this.dimension === 4) {
                    paddle.position.set(0, 0, fieldSize/2);
                }
                break;
            case 5: // P6 - Back (if 4D)
                if (this.dimension === 4) {
                    paddle.position.set(0, 0, -fieldSize/2);
                }
                break;
        }
    }

    createBoundaries() {
        const fieldSize = this.settings.fieldSize;
        const boundaryColor = 0x333333;
        
        // Create boundary lines/walls
        for (let i = 0; i < this.dimension; i++) {
            for (let j = 0; j < 2; j++) {
                const geometry = new THREE.BoxGeometry(2, fieldSize, 2);
                const material = new THREE.MeshBasicMaterial({
                    color: boundaryColor,
                    transparent: true,
                    opacity: 0.5
                });
                
                const boundary = new THREE.Mesh(geometry, material);
                
                // Position boundaries
                if (i === 0) { // X boundaries
                    boundary.position.set(
                        j === 0 ? -fieldSize/2 : fieldSize/2,
                        0, 0
                    );
                } else if (i === 1 && this.dimension >= 3) { // Y boundaries
                    boundary.position.set(
                        0,
                        j === 0 ? -fieldSize/2 : fieldSize/2,
                        0
                    );
                } else if (i === 2 && this.dimension === 4) { // Z boundaries
                    boundary.position.set(
                        0, 0,
                        j === 0 ? -fieldSize/2 : fieldSize/2
                    );
                }
                
                this.gameObjects.boundaries.push(boundary);
                this.scene.add(boundary);
            }
        }
    }

    createGrid() {
        const gridHelper = new THREE.GridHelper(this.settings.fieldSize, 20, 0x444444, 0x222222);
        this.scene.add(gridHelper);

        if (this.dimension >= 3) {
            const gridHelperY = new THREE.GridHelper(this.settings.fieldSize, 20, 0x444444, 0x222222);
            gridHelperY.rotation.z = Math.PI / 2;
            this.scene.add(gridHelperY);
        }
    }

    setupEventListeners() {
        // Keyboard events
        document.addEventListener('keydown', (e) => {
            this.inputState.keyboard[e.code] = true;
        });

        document.addEventListener('keyup', (e) => {
            this.inputState.keyboard[e.code] = false;
        });

        // Mouse events
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.inputState.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            this.inputState.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        });

        // Window resize
        window.addEventListener('resize', () => {
            this.onWindowResize();
        });
    }

    onWindowResize() {
        // Handle both Three.js and 2D canvas resizing
        if (this.useThreeJS && this.camera && this.renderer) {
            const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
            
            if (this.dimension === 2) {
                const frustumSize = 200;
                this.camera.left = frustumSize * aspect / -2;
                this.camera.right = frustumSize * aspect / 2;
                this.camera.top = frustumSize / 2;
                this.camera.bottom = frustumSize / -2;
            } else {
                this.camera.aspect = aspect;
            }
            
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        }
        
        // Update 2D canvas size
        if (this.ctx) {
            const rect = this.canvas.getBoundingClientRect();
            this.canvas.width = rect.width;
            this.canvas.height = rect.height;
        }
    }

    update() {
        if (!this.isRunning || this.isPaused) return;

        // Update ball physics
        this.updateBall();

        // Update paddles
        this.updatePaddles();

        // Check collisions
        this.checkCollisions();
    }

    updateBall() {
        if (!this.gameObjects.ball) return;

        const ball = this.gameObjects.ball;
        
        // Update ball position
        if (this.gameState && this.gameState.ball) {
            const ballData = this.gameState.ball;
            if (ballData.position) {
                ball.position.set(
                    ballData.position[0] || 0,
                    ballData.position[1] || 0,
                    ballData.position[2] || 0
                );
            }
        }
    }

    updatePaddles() {
        this.gameObjects.paddles.forEach((paddle, index) => {
            if (index < this.players.length) {
                const player = this.players[index];
                if (player && player.position) {
                    paddle.position.set(
                        player.position[0] || paddle.position.x,
                        player.position[1] || paddle.position.y,
                        player.position[2] || paddle.position.z
                    );
                }
            }
        });
    }

    checkCollisions() {
        // Ball-paddle collision detection
        // Ball-boundary collision detection
        // Scoring logic
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        
        this.update();
        this.render();
    }

    render() {
        if (this.useThreeJS && this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        } else if (this.ctx) {
            this.render2D();
        }
    }

    render2D() {
        // Clear canvas
        this.ctx.fillStyle = '#000510';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw field grid
        this.draw2DGrid();
        
        // Draw game objects
        this.draw2DObjects();
    }

    draw2DObjects() {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const scale = Math.min(this.canvas.width, this.canvas.height) / (this.settings.fieldSize * 2);
        
        // Draw ball
        if (this.gameObjects.ball) {
            this.ctx.fillStyle = '#fff';
            this.ctx.beginPath();
            this.ctx.arc(
                centerX + this.gameObjects.ball.x * scale,
                centerY - this.gameObjects.ball.y * scale,
                5, 0, Math.PI * 2
            );
            this.ctx.fill();
        }
        
        // Draw paddles
        this.gameObjects.paddles.forEach((paddle, index) => {
            const colors = ['#ff5722', '#2196f3', '#4caf50', '#ff9800'];
            this.ctx.fillStyle = colors[index % colors.length];
            
            const x = centerX + paddle.x * scale;
            const y = centerY - paddle.y * scale;
            const size = this.settings.paddleSize * scale;
            
            this.ctx.fillRect(x - size/2, y - size/2, size, size);
        });
        
        // Draw field boundaries
        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(
            centerX - this.settings.fieldSize * scale,
            centerY - this.settings.fieldSize * scale,
            this.settings.fieldSize * 2 * scale,
            this.settings.fieldSize * 2 * scale
        );
        }
        
        draw2DGrid() {
            const centerX = this.canvas.width / 2;
            const centerY = this.canvas.height / 2;
            const scale = Math.min(this.canvas.width, this.canvas.height) / (this.settings.fieldSize * 2);
            
            // Draw center lines
            this.ctx.strokeStyle = '#333';
            this.ctx.lineWidth = 1;
            
            // Vertical center line
            this.ctx.beginPath();
            this.ctx.moveTo(centerX, 0);
            this.ctx.lineTo(centerX, this.canvas.height);
            this.ctx.stroke();
            
            // Horizontal center line
            this.ctx.beginPath();
            this.ctx.moveTo(0, centerY);
            this.ctx.lineTo(this.canvas.width, centerY);
            this.ctx.stroke();
            
            // Draw field boundaries
            this.ctx.strokeStyle = '#555';
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(
                centerX - this.settings.fieldSize * scale,
                centerY - this.settings.fieldSize * scale,
                this.settings.fieldSize * 2 * scale,
                this.settings.fieldSize * 2 * scale
            );
        }

    // Public methods
    start() {
        this.isRunning = true;
        this.isPaused = false;
    }

    pause() {
        this.isPaused = true;
    }

    resume() {
        this.isPaused = false;
    }

    stop() {
        this.isRunning = false;
        this.isPaused = false;
    }

    updateGameState(gameState) {
        this.gameState = gameState;
        this.players = gameState.players || [];
        
        // Update ball
        if (gameState.ball && this.gameObjects.ball) {
            if (this.useThreeJS && this.gameObjects.ball.position && this.gameObjects.ball.position.set) {
                // Three.js 3D object
                this.gameObjects.ball.position.set(
                    gameState.ball.position[0] || 0,
                    gameState.ball.position[1] || 0,
                    gameState.ball.position[2] || 0
                );
            } else {
                // 2D canvas object
                this.gameObjects.ball.x = gameState.ball.position[0] || 0;
                this.gameObjects.ball.y = gameState.ball.position[1] || 0;
                if (gameState.ball.position) {
                    this.gameObjects.ball.position[0] = this.gameObjects.ball.x;
                    this.gameObjects.ball.position[1] = this.gameObjects.ball.y;
                }
            }
        }
    }

    setLocalPlayer(playerId) {
        this.localPlayerId = playerId;
    }

    getKeyboardControls() {
        switch (this.dimension) {
            case 2:
                return 'A, D';
            case 3:
                return 'A, D (X-axis), W, S (Y-axis)';
            case 4:
                return 'A, D (X-axis), W, S (Y-axis), R, F (Z-axis)';
            default:
                return 'A, D';
        }
    }

    resizeCanvas(width, height) {
        this.canvas.width = width;
        this.canvas.height = height;
        
        // Only set renderer size if Three.js renderer exists (3D/4D games)
        if (this.renderer) {
            this.renderer.setSize(width, height);
        }
        
        this.onWindowResize();
    }

    destroy() {
        if (this.renderer) {
            this.renderer.dispose();
        }
        // Clean up Three.js objects
        this.scene = null;
        this.camera = null;
        this.renderer = null;
    }
}

// Make PongGame available globally
window.PongGame = PongGame;