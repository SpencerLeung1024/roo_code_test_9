/**
 * ThreeJSCanvas.js - Main Three.js renderer setup
 * Handles scene, camera, renderer initialization and animation loop
 */

class ThreeJSCanvas {
    constructor(containerId = 'game-canvas-container') {
        this.container = document.getElementById(containerId);
        this.canvas = document.getElementById('game-canvas');
        
        // Three.js core components
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        
        // Animation loop
        this.isAnimating = false;
        this.animationId = null;
        this.lastFrameTime = 0;
        
        // Lighting
        this.lights = {
            ambient: null,
            directional: null,
            point: null
        };
        
        // Performance monitoring
        this.frameCount = 0;
        this.lastFpsUpdate = 0;
        this.fps = 0;
        
        this.init();
    }
    
    /**
     * Initialize Three.js scene, camera, and renderer
     */
    init() {
        if (!this.container || !this.canvas) {
            console.error('Canvas container or canvas element not found');
            return;
        }
        
        // Create scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a0a);
        
        // Create camera
        this.setupCamera();
        
        // Create renderer
        this.setupRenderer();
        
        // Setup lighting
        this.setupLighting();
        
        // Handle window resize
        this.setupResizeHandler();
        
        console.log('Three.js canvas initialized successfully');
    }
    
    /**
     * Setup camera based on container dimensions
     */
    setupCamera() {
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        const aspect = width / height;
        
        // Use perspective camera for 3D rendering
        this.camera = new THREE.PerspectiveCamera(
            75, // Field of view
            aspect,
            0.1, // Near plane
            1000 // Far plane
        );
        
        // Default camera position
        this.camera.position.set(0, 0, 5);
        this.camera.lookAt(0, 0, 0);
    }
    
    /**
     * Setup WebGL renderer
     */
    setupRenderer() {
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance'
        });
        
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        
        // Configure renderer settings
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0;
    }
    
    /**
     * Setup scene lighting
     */
    setupLighting() {
        // Ambient light for overall illumination
        this.lights.ambient = new THREE.AmbientLight(0x404040, 0.4);
        this.scene.add(this.lights.ambient);
        
        // Directional light for shadows and highlights
        this.lights.directional = new THREE.DirectionalLight(0xffffff, 0.8);
        this.lights.directional.position.set(5, 5, 5);
        this.lights.directional.castShadow = true;
        
        // Configure shadow properties
        this.lights.directional.shadow.mapSize.width = 2048;
        this.lights.directional.shadow.mapSize.height = 2048;
        this.lights.directional.shadow.camera.near = 0.5;
        this.lights.directional.shadow.camera.far = 50;
        this.lights.directional.shadow.camera.left = -10;
        this.lights.directional.shadow.camera.right = 10;
        this.lights.directional.shadow.camera.top = 10;
        this.lights.directional.shadow.camera.bottom = -10;
        
        this.scene.add(this.lights.directional);
        
        // Point light for additional illumination
        this.lights.point = new THREE.PointLight(0x4080ff, 0.5, 100);
        this.lights.point.position.set(-5, -5, 5);
        this.scene.add(this.lights.point);
    }
    
    /**
     * Setup window resize handler
     */
    setupResizeHandler() {
        window.addEventListener('resize', () => {
            this.handleResize();
        });
    }
    
    /**
     * Handle window resize
     */
    handleResize() {
        if (!this.camera || !this.renderer) return;
        
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        
        this.renderer.setSize(width, height);
    }
    
    /**
     * Start animation loop
     */
    startAnimationLoop(renderCallback) {
        if (this.isAnimating) return;
        
        this.isAnimating = true;
        this.lastFrameTime = performance.now();
        
        const animate = (currentTime) => {
            if (!this.isAnimating) return;
            
            // Calculate delta time
            const deltaTime = (currentTime - this.lastFrameTime) / 1000; // Convert to seconds
            this.lastFrameTime = currentTime;
            
            // Update FPS counter
            this.updateFPS(currentTime);
            
            // Call render callback
            if (renderCallback) {
                renderCallback(deltaTime, currentTime);
            }
            
            // Render the scene
            this.render();
            
            // Continue animation loop
            this.animationId = requestAnimationFrame(animate);
        };
        
        this.animationId = requestAnimationFrame(animate);
    }
    
    /**
     * Update FPS counter
     */
    updateFPS(currentTime) {
        this.frameCount++;
        
        if (currentTime - this.lastFpsUpdate >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.lastFpsUpdate = currentTime;
        }
    }
    
    /**
     * Stop animation loop
     */
    stopAnimationLoop() {
        this.isAnimating = false;
        
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }
    
    /**
     * Render the scene
     */
    render() {
        if (!this.scene || !this.camera || !this.renderer) return;
        
        this.renderer.render(this.scene, this.camera);
    }
    
    /**
     * Clear the scene
     */
    clearScene() {
        if (!this.scene) return;
        
        // Remove all objects from scene except lights
        const objectsToRemove = [];
        this.scene.traverse((object) => {
            if (object instanceof THREE.Light) return;
            if (object === this.scene) return;
            objectsToRemove.push(object);
        });
        
        objectsToRemove.forEach((object) => {
            this.scene.remove(object);
            // Dispose geometry and material to free memory
            if (object.geometry) object.geometry.dispose();
            if (object.material) {
                if (Array.isArray(object.material)) {
                    object.material.forEach(material => material.dispose());
                } else {
                    object.material.dispose();
                }
            }
        });
    }
    
    /**
     * Set camera position and look-at target
     */
    setCamera(position, lookAt = new THREE.Vector3(0, 0, 0)) {
        if (!this.camera) return;
        
        this.camera.position.copy(position);
        this.camera.lookAt(lookAt);
    }
    
    /**
     * Switch to orthographic camera (for 2D rendering)
     */
    setOrthographicCamera(left, right, top, bottom, near = 0.1, far = 1000) {
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        
        this.camera = new THREE.OrthographicCamera(
            left, right, top, bottom, near, far
        );
        
        this.camera.position.z = 5;
        this.camera.lookAt(0, 0, 0);
    }
    
    /**
     * Switch back to perspective camera
     */
    setPerspectiveCamera() {
        this.setupCamera();
    }
    
    /**
     * Get current FPS
     */
    getFPS() {
        return this.fps;
    }
    
    /**
     * Get renderer info
     */
    getRendererInfo() {
        if (!this.renderer) return null;
        return this.renderer.info;
    }
    
    /**
     * Dispose of Three.js resources
     */
    dispose() {
        this.stopAnimationLoop();
        this.clearScene();
        
        if (this.renderer) {
            this.renderer.dispose();
            this.renderer = null;
        }
        
        this.scene = null;
        this.camera = null;
    }
    
    /**
     * Get scene for external access
     */
    getScene() {
        return this.scene;
    }
    
    /**
     * Get camera for external access
     */
    getCamera() {
        return this.camera;
    }
    
    /**
     * Get renderer for external access
     */
    getRenderer() {
        return this.renderer;
    }
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ThreeJSCanvas;
}