// Enhanced Three.js renderer for 2D Pong with visual effects and smooth animations
class Renderer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.gameObjects = {};
        this.effects = {};
        
        // Animation properties
        this.animationTime = 0;
        this.smoothFactor = 0.15; // For smooth interpolation
        
        // Visual settings
        this.visualSettings = {
            ballGlow: true,
            paddleGlow: true,
            ballTrail: true,
            collisionEffects: true,
            scoreAnimations: true,
            smoothTransitions: true
        };
        
        this.init();
    }
    
    init() {
        // Initialize Three.js scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000814);
        
        // Initialize camera for 2D view
        this.setupCamera();
        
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
        
        console.log('Enhanced 2D renderer initialized');
    }
    
    setupCamera() {
        const aspect = window.innerWidth / window.innerHeight;
        const frustumSize = 12; // Size of the view area
        
        this.camera = new THREE.OrthographicCamera(
            -frustumSize * aspect / 2, frustumSize * aspect / 2,
            frustumSize / 2, -frustumSize / 2,
            0.1, 1000
        );
        
        this.camera.position.set(0, 0, 10);
        this.camera.lookAt(0, 0, 0);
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
        
        // Clear existing game objects
        this.clearGameObjects();
        
        // Render based on dimension
        if (gameState.dimension === '2D') {
            this.render2D(gameState);
        }
        
        // Update effects
        this.updateEffects(gameState);
        
        // Render the scene
        this.renderer.render(this.scene, this.camera);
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
        
        this.camera.left = -frustumSize * aspect / 2;
        this.camera.right = frustumSize * aspect / 2;
        this.camera.top = frustumSize / 2;
        this.camera.bottom = -frustumSize / 2;
        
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