/**
 * QRCodeGenerator.js - QR code generation for phone connections
 * Handles dynamic QR code generation, connection URL encoding, and display logic
 */

class QRCodeGenerator {
    constructor() {
        this.qrCodeContainer = null;
        this.qrCodeCanvas = null;
        this.currentQRCode = null;
        this.connectionURL = null;
        this.isVisible = false;
        
        // QR code generation settings
        this.settings = {
            size: 200,
            margin: 2,
            colorDark: '#000000',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H // High error correction
        };
        
        this.init();
    }
    
    /**
     * Initialize QR code generator
     */
    init() {
        this.createContainer();
        console.log('QR Code Generator initialized');
    }
    
    /**
     * Create QR code container element
     */
    createContainer() {
        // Create container div
        this.qrCodeContainer = document.createElement('div');
        this.qrCodeContainer.id = 'qr-code-container';
        this.qrCodeContainer.className = 'qr-code-container';
        this.qrCodeContainer.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0, 0, 0, 0.9);
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
            z-index: 1000;
            display: none;
            text-align: center;
            border: 2px solid #00ff00;
        `;
        
        // Create title
        const title = document.createElement('h3');
        title.textContent = 'Connect Your Phone';
        title.style.cssText = `
            color: #00ff00;
            margin: 0 0 10px 0;
            font-family: Arial, sans-serif;
        `;
        this.qrCodeContainer.appendChild(title);
        
        // Create QR code canvas container
        const canvasContainer = document.createElement('div');
        canvasContainer.id = 'qr-code-canvas-container';
        this.qrCodeContainer.appendChild(canvasContainer);
        
        // Create instructions
        const instructions = document.createElement('p');
        instructions.textContent = 'Scan this QR code with your phone to use it as a controller';
        instructions.style.cssText = `
            color: #ffffff;
            margin: 10px 0 0 0;
            font-size: 14px;
            font-family: Arial, sans-serif;
        `;
        this.qrCodeContainer.appendChild(instructions);
        
        // Create close button
        const closeButton = document.createElement('button');
        closeButton.textContent = 'Close';
        closeButton.style.cssText = `
            margin-top: 15px;
            padding: 8px 16px;
            background: #ff0000;
            color: white;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            font-family: Arial, sans-serif;
        `;
        closeButton.addEventListener('click', () => this.hide());
        this.qrCodeContainer.appendChild(closeButton);
        
        // Add to document body
        document.body.appendChild(this.qrCodeContainer);
    }
    
    /**
     * Generate connection URL for phone controller
     */
    generateConnectionURL(serverAddress, playerId, gameId = null) {
        const protocol = window.location.protocol;
        const hostname = window.location.hostname;
        const port = window.location.port;
        
        // Build base URL
        let baseURL = `${protocol}//${hostname}`;
        if (port && port !== '80' && port !== '443') {
            baseURL += `:${port}`;
        }
        
        // Add phone controller path
        baseURL += '/phone';
        
        // Create connection parameters
        const params = new URLSearchParams({
            playerId: playerId,
            server: serverAddress || `${hostname}:${port || '80'}`
        });
        
        if (gameId) {
            params.append('gameId', gameId);
        }
        
        // Add timestamp to prevent caching
        params.append('t', Date.now());
        
        this.connectionURL = `${baseURL}?${params.toString()}`;
        return this.connectionURL;
    }
    
    /**
     * Generate QR code for current connection URL
     */
    generateQRCode(connectionURL) {
        return new Promise((resolve, reject) => {
            try {
                // Clear previous QR code
                this.clearQRCode();
                
                // Generate new QR code
                this.currentQRCode = new QRCode(
                    document.getElementById('qr-code-canvas-container'),
                    {
                        ...this.settings,
                        text: connectionURL
                    }
                );
                
                // Store canvas reference
                const canvas = document.querySelector('#qr-code-canvas-container canvas');
                if (canvas) {
                    this.qrCodeCanvas = canvas;
                    this.styleCanvas(canvas);
                }
                
                resolve(this.currentQRCode);
            } catch (error) {
                console.error('Error generating QR code:', error);
                reject(error);
            }
        });
    }
    
    /**
     * Style the QR code canvas
     */
    styleCanvas(canvas) {
        canvas.style.cssText = `
            border: 2px solid #00ff00;
            border-radius: 5px;
            background: white;
        `;
    }
    
    /**
     * Show QR code container
     */
    show(connectionURL = null) {
        if (connectionURL) {
            this.connectionURL = connectionURL;
        }
        
        if (!this.connectionURL) {
            console.error('No connection URL set for QR code');
            return;
        }
        
        // Generate QR code if needed
        if (!this.currentQRCode) {
            this.generateQRCode(this.connectionURL)
                .then(() => {
                    this.qrCodeContainer.style.display = 'block';
                    this.isVisible = true;
                })
                .catch(error => {
                    console.error('Failed to generate QR code:', error);
                });
        } else {
            this.qrCodeContainer.style.display = 'block';
            this.isVisible = true;
        }
    }
    
    /**
     * Hide QR code container
     */
    hide() {
        this.qrCodeContainer.style.display = 'none';
        this.isVisible = false;
    }
    
    /**
     * Toggle QR code visibility
     */
    toggle() {
        if (this.isVisible) {
            this.hide();
        } else {
            this.show();
        }
    }
    
    /**
     * Update QR code with new connection URL
     */
    update(connectionURL) {
        this.connectionURL = connectionURL;
        this.clearQRCode();
        return this.generateQRCode(connectionURL);
    }
    
    /**
     * Clear current QR code
     */
    clearQRCode() {
        const container = document.getElementById('qr-code-canvas-container');
        if (container) {
            container.innerHTML = '';
        }
        this.currentQRCode = null;
        this.qrCodeCanvas = null;
    }
    
    /**
     * Get current connection URL
     */
    getConnectionURL() {
        return this.connectionURL;
    }
    
    /**
     * Check if QR code is currently visible
     */
    isQRCodeVisible() {
        return this.isVisible;
    }
    
    /**
     * Set QR code generation settings
     */
    setSettings(settings) {
        this.settings = { ...this.settings, ...settings };
    }
    
    /**
     * Get current QR code settings
     */
    getSettings() {
        return { ...this.settings };
    }
    
    /**
     * Create a QR code data URL for embedding in other elements
     */
    generateDataURL(connectionURL, size = 200) {
        return new Promise((resolve, reject) => {
            try {
                // Create temporary container
                const tempContainer = document.createElement('div');
                tempContainer.style.display = 'none';
                document.body.appendChild(tempContainer);
                
                // Generate QR code
                const qrCode = new QRCode(tempContainer, {
                    ...this.settings,
                    text: connectionURL,
                    size: size
                });
                
                // Wait for generation and get canvas
                setTimeout(() => {
                    const canvas = tempContainer.querySelector('canvas');
                    if (canvas) {
                        const dataURL = canvas.toDataURL('image/png');
                        document.body.removeChild(tempContainer);
                        resolve(dataURL);
                    } else {
                        document.body.removeChild(tempContainer);
                        reject(new Error('Failed to generate QR code canvas'));
                    }
                }, 100);
                
            } catch (error) {
                reject(error);
            }
        });
    }
    
    /**
     * Dispose of QR code generator resources
     */
    dispose() {
        this.clearQRCode();
        
        if (this.qrCodeContainer && this.qrCodeContainer.parentNode) {
            this.qrCodeContainer.parentNode.removeChild(this.qrCodeContainer);
        }
        
        this.qrCodeContainer = null;
        this.connectionURL = null;
        this.currentQRCode = null;
        this.qrCodeCanvas = null;
    }
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = QRCodeGenerator;
}