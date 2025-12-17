class Renderer {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.meshes = {
            ball: null,
            paddles: {}, // socketId -> Mesh
            arena: null
        };
        this.dimension = 2;
        this.arenaSize = 100;
        this.paddleSize = 20;
        this.wCameraDistance = 200; // Default, updated in init
    }

    init(dimension, settings) {
        this.dimension = dimension;
        this.arenaSize = settings.arenaSize;
        this.paddleSize = settings.paddleSize;
        this.wCameraDistance = this.arenaSize * 2;

        // Cleanup existing
        if (this.renderer) {
            document.body.removeChild(this.renderer.domElement);
            this.renderer = null;
        }

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x111111);

        const aspect = window.innerWidth / window.innerHeight;
        const viewSize = this.arenaSize * 3; // Zoom out to see everything

        if (this.dimension === 2) {
            this.camera = new THREE.OrthographicCamera(
                -viewSize * aspect / 2, viewSize * aspect / 2,
                viewSize / 2, -viewSize / 2,
                0.1, 1000
            );
            this.camera.position.set(0, 0, 100);
            this.camera.lookAt(0, 0, 0);
        } else {
            // 3D and 4D use PerspectiveCamera
            this.camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
            this.camera.position.set(this.arenaSize * 1.5, this.arenaSize * 1.5, this.arenaSize * 2.5);
            this.camera.lookAt(0, 0, 0);
        }

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        document.body.appendChild(this.renderer.domElement);

        if ((this.dimension === 3 || this.dimension === 4) && typeof THREE.OrbitControls !== 'undefined') {
            this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
            this.controls.enableDamping = true;
            this.controls.dampingFactor = 0.05;
            // Require right-click for rotation to allow mouse movement for paddle control
            this.controls.mouseButtons = {
                LEFT: null,
                MIDDLE: THREE.MOUSE.DOLLY,
                RIGHT: THREE.MOUSE.ROTATE
            };
        }

        this.createArena();
        this.createBall(settings.ballRadius || 2);

        window.addEventListener('resize', () => this.onWindowResize());
    }

    project4D(x, y, z, w) {
        // Simple perspective projection from 4D to 3D
        // We assume the "4D camera" is located at (0, 0, 0, wCameraDistance) looking at (0, 0, 0, 0)
        // Or rather, looking down the W axis.
        // To avoid division by zero, we ensure w is not equal to wCameraDistance.
        // Since w is bounded by arenaSize, and wCameraDistance is 2*arenaSize, we are safe.
        
        const scale = this.wCameraDistance / (this.wCameraDistance - w);
        return {
            x: x * scale,
            y: y * scale,
            z: z * scale,
            scale: scale
        };
    }

    createArena() {
        if (this.dimension === 2) {
            const geometry = new THREE.EdgesGeometry(new THREE.PlaneGeometry(this.arenaSize * 2, this.arenaSize * 2));
            const material = new THREE.LineBasicMaterial({ color: 0x444444 });
            this.meshes.arena = new THREE.LineSegments(geometry, material);
            this.scene.add(this.meshes.arena);
        } else if (this.dimension === 3) {
            const geometry = new THREE.BoxGeometry(this.arenaSize * 2, this.arenaSize * 2, this.arenaSize * 2);
            const edges = new THREE.EdgesGeometry(geometry);
            const material = new THREE.LineBasicMaterial({ color: 0x444444 });
            this.meshes.arena = new THREE.LineSegments(edges, material);
            this.scene.add(this.meshes.arena);
        } else if (this.dimension === 4) {
            // Tesseract Wireframe
            const L = this.arenaSize;
            const vertices = [];
            // Generate 16 vertices of the hypercube
            for (let i = 0; i < 16; i++) {
                const x = (i & 1) ? L : -L;
                const y = (i & 2) ? L : -L;
                const z = (i & 4) ? L : -L;
                const w = (i & 8) ? L : -L;
                vertices.push({x, y, z, w});
            }

            const points = [];
            // Connect vertices that differ by exactly one coordinate
            for (let i = 0; i < 16; i++) {
                for (let j = i + 1; j < 16; j++) {
                    const diff = i ^ j;
                    if ((diff & (diff - 1)) === 0) { // Power of 2 means 1 bit difference
                        const p1 = this.project4D(vertices[i].x, vertices[i].y, vertices[i].z, vertices[i].w);
                        const p2 = this.project4D(vertices[j].x, vertices[j].y, vertices[j].z, vertices[j].w);
                        points.push(new THREE.Vector3(p1.x, p1.y, p1.z));
                        points.push(new THREE.Vector3(p2.x, p2.y, p2.z));
                    }
                }
            }
            
            const geometry = new THREE.BufferGeometry().setFromPoints(points);
            const material = new THREE.LineBasicMaterial({ color: 0x444444 });
            this.meshes.arena = new THREE.LineSegments(geometry, material);
            this.scene.add(this.meshes.arena);
        }
    }

    createBall(radius) {
        let geometry;
        if (this.dimension === 2) {
            geometry = new THREE.CircleGeometry(radius, 32);
        } else {
            // 3D and 4D use Sphere
            geometry = new THREE.SphereGeometry(radius, 32, 32);
        }
        const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
        this.meshes.ball = new THREE.Mesh(geometry, material);
        this.scene.add(this.meshes.ball);
    }

    update(state) {
        if (!state) return;

        if (this.controls) {
            this.controls.update();
        }

        // Update Ball
        const pos = state.ball.position;
        if (this.dimension === 2) {
            this.meshes.ball.position.set(pos[0], pos[1], 0);
        } else if (this.dimension === 3) {
            this.meshes.ball.position.set(pos[0], pos[1], pos[2]);
        } else if (this.dimension === 4) {
            const p = this.project4D(pos[0], pos[1], pos[2], pos[3]);
            this.meshes.ball.position.set(p.x, p.y, p.z);
            this.meshes.ball.scale.set(p.scale, p.scale, p.scale);
        }

        // Update Paddles
        const activeIds = new Set();
        
        Object.entries(state.players).forEach(([id, player]) => {
            activeIds.add(id);
            
            if (!this.meshes.paddles[id]) {
                this.createPaddle(id, player.side);
            }
            
            this.updatePaddlePosition(id, player);
        });

        // Remove disconnected paddles
        Object.keys(this.meshes.paddles).forEach(id => {
            if (!activeIds.has(id)) {
                this.scene.remove(this.meshes.paddles[id]);
                delete this.meshes.paddles[id];
            }
        });

        this.renderer.render(this.scene, this.camera);
    }

    createPaddle(id, side) {
        let geometry, material;
        const color = 0x00ff00; // TODO: Different colors per player

        if (this.dimension === 2) {
            const isVertical = (side === 0 || side === 1);
            const width = isVertical ? 4 : this.paddleSize;
            const height = isVertical ? this.paddleSize : 4;
            
            geometry = new THREE.PlaneGeometry(width, height);
            material = new THREE.MeshBasicMaterial({ color: color, side: THREE.DoubleSide });
        } else if (this.dimension === 3) {
            geometry = new THREE.PlaneGeometry(this.paddleSize, this.paddleSize);
            material = new THREE.MeshBasicMaterial({ color: color, side: THREE.DoubleSide, transparent: true, opacity: 0.8 });
        } else if (this.dimension === 4) {
            // 4D Paddle is a 3D Cube
            geometry = new THREE.BoxGeometry(this.paddleSize, this.paddleSize, this.paddleSize);
            material = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.6, wireframe: false });
        }

        const mesh = new THREE.Mesh(geometry, material);
        this.meshes.paddles[id] = mesh;
        this.scene.add(mesh);
    }

    updatePaddlePosition(id, player) {
        const mesh = this.meshes.paddles[id];
        const side = player.side;
        const limit = this.arenaSize;

        if (this.dimension === 2) {
            const posValue = player.position[0];
            let x = 0, y = 0;
            switch(side) {
                case 0: x = -limit; y = posValue; break;
                case 1: x = limit; y = posValue; break;
                case 2: x = posValue; y = -limit; break;
                case 3: x = posValue; y = limit; break;
            }
            mesh.position.set(x, y, 0);
        } else if (this.dimension === 3) {
            const p = player.position;
            let x = 0, y = 0, z = 0;
            
            mesh.rotation.set(0, 0, 0);

            switch(side) {
                case 0: // Left (X = -L)
                    x = -limit; y = p[0]; z = p[1];
                    mesh.rotation.y = Math.PI / 2;
                    break;
                case 1: // Right (X = +L)
                    x = limit; y = p[0]; z = p[1];
                    mesh.rotation.y = -Math.PI / 2;
                    break;
                case 2: // Bottom (Y = -L)
                    x = p[0]; y = -limit; z = p[1];
                    mesh.rotation.x = -Math.PI / 2;
                    break;
                case 3: // Top (Y = +L)
                    x = p[0]; y = limit; z = p[1];
                    mesh.rotation.x = Math.PI / 2;
                    break;
                case 4: // Back (Z = -L)
                    x = p[0]; y = p[1]; z = -limit;
                    break;
                case 5: // Front (Z = +L)
                    x = p[0]; y = p[1]; z = limit;
                    break;
            }
            mesh.position.set(x, y, z);
        } else if (this.dimension === 4) {
            const p = player.position; // [p0, p1, p2]
            let x = 0, y = 0, z = 0, w = 0;

            // Map local coords to global coords
            // Side 0/1: Fixed X. Pos: [Y, Z, W]
            // Side 2/3: Fixed Y. Pos: [X, Z, W]
            // Side 4/5: Fixed Z. Pos: [X, Y, W]
            // Side 6/7: Fixed W. Pos: [X, Y, Z]

            switch(side) {
                case 0: x = -limit; y = p[0]; z = p[1]; w = p[2]; break;
                case 1: x = limit; y = p[0]; z = p[1]; w = p[2]; break;
                case 2: x = p[0]; y = -limit; z = p[1]; w = p[2]; break;
                case 3: x = p[0]; y = limit; z = p[1]; w = p[2]; break;
                case 4: x = p[0]; y = p[1]; z = -limit; w = p[2]; break;
                case 5: x = p[0]; y = p[1]; z = limit; w = p[2]; break;
                case 6: x = p[0]; y = p[1]; z = p[2]; w = -limit; break;
                case 7: x = p[0]; y = p[1]; z = p[2]; w = limit; break;
            }

            const proj = this.project4D(x, y, z, w);
            mesh.position.set(proj.x, proj.y, proj.z);
            mesh.scale.set(proj.scale, proj.scale, proj.scale);
            
            // Rotation?
            // The paddle is a cube. In 4D it's axis aligned.
            // When projected, it might look rotated if we were doing true 4D rendering.
            // But here we are just placing a 3D cube at the projected position.
            // Since we don't have 4D rotation matrices for the mesh (it's a 3D mesh),
            // we just leave it axis aligned in 3D.
            mesh.rotation.set(0, 0, 0);
        }
    }

    onWindowResize() {
        if (!this.camera) return;
        
        const aspect = window.innerWidth / window.innerHeight;
        const viewSize = this.arenaSize * 3;

        if (this.dimension === 2) {
            this.camera.left = -viewSize * aspect / 2;
            this.camera.right = viewSize * aspect / 2;
            this.camera.top = viewSize / 2;
            this.camera.bottom = -viewSize / 2;
            this.camera.updateProjectionMatrix();
        } else {
            this.camera.aspect = aspect;
            this.camera.updateProjectionMatrix();
        }
        
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
}
