/**
 * PhoneController - Accelerometer/Gyroscope Input Handler
 * 
 * Manages device orientation and motion sensors for phone-based paddle control.
 * Supports iOS 13+ permission requirements and provides touch fallback.
 */

export class PhoneController {
  constructor() {
    // Calibration baseline
    this.calibration = {
      alpha: 0,  // Rotation around Z axis (compass)
      beta: 0,   // Tilt front/back
      gamma: 0   // Tilt left/right
    };
    
    // Current orientation
    this.orientation = {
      alpha: 0,
      beta: 0,
      gamma: 0
    };
    
    // Calculated position (normalized -1 to 1)
    this.position = [0, 0, 0];
    
    // Sensor support flags
    this.sensorsSupported = false;
    this.permissionGranted = false;
    this.useTouch = false;
    
    // Touch fallback state
    this.touchStart = { x: 0, y: 0 };
    this.touchPosition = [0, 0, 0];
    
    // Event handlers
    this.handleOrientation = this.handleOrientation.bind(this);
    this.handleTouchStart = this.handleTouchStart.bind(this);
    this.handleTouchMove = this.handleTouchMove.bind(this);
    
    // Check sensor availability
    this.checkSensorSupport();
  }
  
  /**
   * Check if device orientation sensors are supported
   */
  checkSensorSupport() {
    if (window.DeviceOrientationEvent) {
      // iOS 13+ requires explicit permission
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        this.sensorsSupported = true;
        this.requiresPermission = true;
      } else {
        // Android and older iOS
        this.sensorsSupported = true;
        this.requiresPermission = false;
      }
    } else {
      this.sensorsSupported = false;
      this.useTouch = true;
    }
    
    return this.sensorsSupported;
  }
  
  /**
   * Request permission for device motion/orientation (required on iOS 13+)
   * Must be called from a user gesture (click/tap)
   */
  async requestPermission() {
    if (!this.sensorsSupported) {
      console.log('[PhoneController] Sensors not supported, using touch fallback');
      this.useTouch = true;
      return false;
    }
    
    if (this.requiresPermission) {
      try {
        // iOS 13+ permission request
        const permission = await DeviceOrientationEvent.requestPermission();
        if (permission === 'granted') {
          this.permissionGranted = true;
          this.startListening();
          return true;
        } else {
          console.log('[PhoneController] Permission denied, using touch fallback');
          this.useTouch = true;
          return false;
        }
      } catch (error) {
        console.error('[PhoneController] Permission request error:', error);
        this.useTouch = true;
        return false;
      }
    } else {
      // No permission needed (Android, older iOS)
      this.permissionGranted = true;
      this.startListening();
      return true;
    }
  }
  
  /**
   * Start listening to device orientation events
   */
  startListening() {
    if (this.useTouch) {
      document.addEventListener('touchstart', this.handleTouchStart, { passive: false });
      document.addEventListener('touchmove', this.handleTouchMove, { passive: false });
      return;
    }
    
    window.addEventListener('deviceorientation', this.handleOrientation);
    console.log('[PhoneController] Started listening to device orientation');
  }
  
  /**
   * Stop listening to events
   */
  stopListening() {
    window.removeEventListener('deviceorientation', this.handleOrientation);
    document.removeEventListener('touchstart', this.handleTouchStart);
    document.removeEventListener('touchmove', this.handleTouchMove);
  }
  
  /**
   * Handle device orientation event
   */
  handleOrientation(event) {
    this.orientation.alpha = event.alpha || 0;
    this.orientation.beta = event.beta || 0;
    this.orientation.gamma = event.gamma || 0;
    
    this.updatePosition();
  }
  
  /**
   * Update calculated position based on orientation
   */
  updatePosition() {
    // Calculate delta from calibration
    let deltaAlpha = this.orientation.alpha - this.calibration.alpha;
    let deltaBeta = this.orientation.beta - this.calibration.beta;
    let deltaGamma = this.orientation.gamma - this.calibration.gamma;
    
    // Normalize alpha (wraps at 360)
    if (deltaAlpha > 180) deltaAlpha -= 360;
    if (deltaAlpha < -180) deltaAlpha += 360;
    
    // X axis: phone tilt left/right (gamma angle, -90 to 90)
    // Map to -1 to 1 with some sensitivity scaling
    const xRange = 45; // degrees of tilt for full range
    this.position[0] = this.clamp(deltaGamma / xRange, -1, 1);
    
    // Y axis: phone tilt forward/back (beta angle, -90 to 90)
    const yRange = 45; // degrees of tilt for full range
    this.position[1] = this.clamp(-deltaBeta / yRange, -1, 1);
    
    // Z axis: phone rotation (alpha angle or compass)
    // This is less reliable, use a smaller range
    const zRange = 90; // degrees of rotation for full range
    this.position[2] = this.clamp(deltaAlpha / zRange, -1, 1);
  }
  
  /**
   * Handle touch start for fallback
   */
  handleTouchStart(event) {
    if (event.target.id === 'calibrate-btn') return;
    
    const touch = event.touches[0];
    this.touchStart.x = touch.clientX;
    this.touchStart.y = touch.clientY;
  }
  
  /**
   * Handle touch move for fallback
   */
  handleTouchMove(event) {
    if (event.target.id === 'calibrate-btn') return;
    event.preventDefault();
    
    const touch = event.touches[0];
    const dx = touch.clientX - this.touchStart.x;
    const dy = touch.clientY - this.touchStart.y;
    
    // Convert touch drag to position
    const sensitivity = 0.005;
    this.touchPosition[0] = this.clamp(this.touchPosition[0] + dx * sensitivity, -1, 1);
    this.touchPosition[1] = this.clamp(this.touchPosition[1] - dy * sensitivity, -1, 1);
    
    // Update start position for continuous dragging
    this.touchStart.x = touch.clientX;
    this.touchStart.y = touch.clientY;
    
    this.position = [...this.touchPosition];
  }
  
  /**
   * Calibrate - store current orientation as zero position
   */
  calibrate() {
    this.calibration.alpha = this.orientation.alpha;
    this.calibration.beta = this.orientation.beta;
    this.calibration.gamma = this.orientation.gamma;
    
    // Reset position
    this.position = [0, 0, 0];
    this.touchPosition = [0, 0, 0];
    
    console.log('[PhoneController] Calibrated at:', this.calibration);
    
    // Vibration feedback if available
    if (navigator.vibrate) {
      navigator.vibrate(50);
    }
    
    return this.calibration;
  }
  
  /**
   * Get current phone position relative to calibrated center
   * @returns {number[]} Position array [x, y, z] in range [-1, 1]
   */
  getPosition() {
    return [...this.position];
  }
  
  /**
   * Get raw orientation data
   */
  getRawOrientation() {
    return { ...this.orientation };
  }
  
  /**
   * Check if using touch fallback
   */
  isUsingTouch() {
    return this.useTouch;
  }
  
  /**
   * Check if sensors are available and permission granted
   */
  isReady() {
    return this.permissionGranted || this.useTouch;
  }
  
  /**
   * Clamp value to range
   */
  clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
  
  /**
   * Clean up
   */
  dispose() {
    this.stopListening();
  }
}

export default PhoneController;
