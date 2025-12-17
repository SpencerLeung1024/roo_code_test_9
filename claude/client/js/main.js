/**
 * Main Application Entry Point - Pong-ND
 * 
 * This file initializes the game application, sets up the renderer,
 * manages input controls, settings UI, and coordinates all client-side components.
 */

// Import renderer factory
import { createRenderer, getDimensionName } from './renderers/RendererFactory.js';

// Import shared constants
import { 
  DEFAULT_SETTINGS, 
  GAME_DIMENSIONS,
  FACES_PER_DIMENSION,
  FACE_LABELS,
  SIDE_TYPES,
  GAME_STATES,
  MESSAGE_TYPES,
  KEY_BINDINGS,
  COLORS
} from '/shared/constants.js';

/**
 * Main Game Application class
 */
class PongND {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    
    // Renderer (managed by dimension)
    this.gameRenderer = null;
    this.currentDimension = 2;
    
    // Game state
    this.gameState = null;
    this.isConnected = false;
    this.isHost = false;
    this.clientId = null;
    this.selectedFace = -1;
    
    // Settings state (for host controls)
    this.localSettings = { ...DEFAULT_SETTINGS };
    this.settingsModified = false;
    
    // WebSocket connection
    this.ws = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    
    // Phone controller state
    this.phoneConnected = false;
    this.qrCodeVisible = false;
    
    // Input state
    this.inputMode = 'keyboard';
    this.keysPressed = new Set();
    this.mousePosition = { x: 0, y: 0 };
    this.paddlePosition = [0, 0, 0];
    this.pointerLocked = false;
    this.lastInputTime = 0;
    this.inputUpdateInterval = null;
    
    // Performance tracking
    this.lastFrameTime = 0;
    this.fps = 0;
    this.deltaTime = 0;
    
    // Countdown state
    this.countdownValue = 0;
    this.countdownInterval = null;
    
    // UI state
    this.settingsPanelCollapsed = false;
    this.helpOverlayVisible = false;
    
    // Overlay elements
    this.overlayElements = {};
  }
  
  async init() {
    console.log('Initializing Pong-ND...');
    this.initRenderer(2);
    this.connectToServer();
    this.setupInputHandlers();
    this.setupUIHandlers();
    this.setupSettingsHandlers();
    this.createOverlays();
    this.startInputLoop();
    this.animate(0);
    console.log('Pong-ND initialized successfully');
  }
  
  initRenderer(dimension) {
    if (this.gameRenderer) {
      this.gameRenderer.dispose();
      this.gameRenderer = null;
    }
    this.gameRenderer = createRenderer(this.canvas, dimension);
    this.currentDimension = dimension;
    if (this.selectedFace >= 0) {
      this.gameRenderer.setPlayerFace(this.selectedFace);
    }
    this.updateHelpOverlay(dimension);
    console.log(`Initialized ${getDimensionName(dimension)} renderer`);
  }
  
  connectToServer() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    console.log(`Connecting to server at ${wsUrl}...`);
    this.updateConnectionStatus('connecting');
    
    try {
      this.ws = new WebSocket(wsUrl);
      this.ws.onopen = () => {
        console.log('WebSocket connected');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.updateConnectionStatus('connected');
      };
      this.ws.onclose = () => {
        console.log('WebSocket disconnected');
        this.isConnected = false;
        this.updateConnectionStatus('disconnected');
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++;
          console.log(`Reconnecting... attempt ${this.reconnectAttempts}`);
          setTimeout(() => this.connectToServer(), 2000);
        }
      };
      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
      this.ws.onmessage = (event) => {
        this.handleServerMessage(event.data);
      };
    } catch (error) {
      console.error('Failed to create WebSocket:', error);
      this.updateConnectionStatus('disconnected');
    }
  }
  
  handleServerMessage(data) {
    try {
      const message = JSON.parse(data);
      const { type, payload } = message;
      
      switch (type) {
        case MESSAGE_TYPES.JOIN_ROOM: this.handleJoinRoom(payload); break;
        case MESSAGE_TYPES.ROOM_UPDATE: this.handleRoomUpdate(payload); break;
        case MESSAGE_TYPES.START_GAME: this.handleGameStart(payload); break;
        case MESSAGE_TYPES.GAME_STATE: this.handleGameState(payload); break;
        case MESSAGE_TYPES.PAUSE_GAME: this.handleGamePause(payload); break;
        case MESSAGE_TYPES.RESUME_GAME: this.handleGameResume(payload); break;
        case MESSAGE_TYPES.END_GAME: this.handleGameEnd(payload); break;
        case MESSAGE_TYPES.GAME_OVER: this.handleGameEnd(payload); break;
        case MESSAGE_TYPES.SCORE_UPDATE: this.handleScoreUpdate(payload); break;
        case MESSAGE_TYPES.QR_DATA: this.handleQRData(payload); break;
        case MESSAGE_TYPES.ERROR: this.handleError(payload); break;
        default: console.log('Unknown message type:', type);
      }
    } catch (e) {
      console.error('Failed to parse server message:', e);
    }
  }
  
  sendMessage(type, payload = {}) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload, timestamp: Date.now() }));
    }
  }
  
  handleJoinRoom(payload) {
    console.log('Joined room:', payload);
    this.clientId = payload.clientId;
    this.isHost = payload.isHost;
    this.gameState = payload.currentState;
    const dimension = payload.currentState?.dimension || 2;
    if (dimension !== this.currentDimension) {
      this.initRenderer(dimension);
    }
    if (payload.currentState?.settings) {
      this.localSettings = { ...DEFAULT_SETTINGS, ...payload.currentState.settings };
    }
    this.updateLobbyUI();
  }
  
  handleRoomUpdate(payload) {
    console.log('Room update:', payload);
    this.gameState = { ...this.gameState, ...payload };
    if (payload.dimension && payload.dimension !== this.currentDimension) {
      this.initRenderer(payload.dimension);
    }
    if (payload.settings) {
      this.localSettings = { ...this.localSettings, ...payload.settings };
      this.updateSettingsUI();
    }
    // Check for phone connection status update
    if (payload.faces && this.selectedFace >= 0) {
      const myFace = payload.faces[this.selectedFace];
      if (myFace && myFace.phoneConnected !== undefined) {
        this.updatePhoneStatus(myFace.phoneConnected);
      }
    }
    // Handle returning to lobby (e.g., after reset or game end)
    if (payload.status === GAME_STATES.LOBBY) {
      document.getElementById('game-over').classList.add('hidden');
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('pause-btn')?.classList.add('hidden');
      document.getElementById('input-mode')?.classList.add('hidden');
      document.getElementById('lobby').classList.remove('hidden');
    }
    this.updateLobbyUI();
  }
  
  handleGameStart(payload) {
    console.log('Game starting! Countdown:', payload.countdown);
    if (payload.countdown > 0) {
      this.showCountdown(payload.countdown);
    } else {
      this.hideCountdown();
      document.getElementById('lobby').classList.add('hidden');
      document.getElementById('hud').classList.remove('hidden');
      document.getElementById('pause-btn')?.classList.remove('hidden');
      document.getElementById('input-mode')?.classList.remove('hidden');
      this.paddlePosition = [0, 0, 0];
      if (this.currentDimension === 4) this.showControlsReminder();
    }
  }
  
  handleGameState(payload) {
    this.gameState = { ...this.gameState, ...payload };
    if (this.gameRenderer) this.gameRenderer.updateGameState(payload);
    this.updateHUD();
  }
  
  handleScoreUpdate(payload) {
    console.log('Score update:', payload);
    // Server sends: { scoredBy, scoredOn, scores }
    const scorerIndex = payload.scoredBy;
    const scores = payload.scores;
    const score = scores && scores[scorerIndex] !== undefined ? scores[scorerIndex] : 0;
    
    if (this.gameRenderer) this.gameRenderer.showScoreAnimation(scorerIndex, score);
    this.showScoreOverlay(scorerIndex, score);
    if (this.gameState) this.gameState.scores = scores;
    this.updateHUD();
  }
  
  handleGamePause(payload) {
    console.log('Game paused by:', payload.pausedBy);
    this.showPauseOverlay(payload.pausedBy);
  }
  
  handleGameResume(payload) {
    console.log('Game resumed');
    this.hidePauseOverlay();
  }
  
  handleGameEnd(payload) {
    console.log('Game ended:', payload);
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('pause-btn')?.classList.add('hidden');
    document.getElementById('input-mode')?.classList.add('hidden');
    document.getElementById('game-over').classList.remove('hidden');
    
    const scoresDiv = document.getElementById('final-scores');
    const labels = FACE_LABELS[this.currentDimension];
    scoresDiv.innerHTML = `
      <div class="winner">Winner: ${labels[payload.winner.faceIndex]} (P${payload.winner.faceIndex + 1})</div>
      <div class="final-score-list">
        ${payload.finalScores.map((s, i) => `
          <span class="score-item" style="color: #${this.getPlayerColorHex(i)}">${labels[i]}: ${s}</span>
        `).join('')}
      </div>
    `;
  }
  
  handleQRData(payload) {
    console.log('QR data received:', payload);
    this.showQRModal(payload.dataUrl, payload.url);
  }
  
  showQRModal(dataUrl, url) {
    // Remove existing modal
    const existingModal = document.getElementById('qr-modal');
    if (existingModal) existingModal.remove();
    
    const modal = document.createElement('div');
    modal.id = 'qr-modal';
    modal.className = 'overlay';
    modal.innerHTML = `
      <div class="qr-modal-content">
        <button class="close-btn" id="close-qr-modal">&times;</button>
        <h2>📱 Connect Your Phone</h2>
        <p>Scan this QR code with your phone to use it as a controller</p>
        <div class="qr-image-container">
          ${dataUrl ? `<img src="${dataUrl}" alt="QR Code">` : '<p>Generating...</p>'}
        </div>
        <p class="qr-url-hint">Or visit: <span class="qr-url">${url || ''}</span></p>
        <div class="phone-status">
          <span class="phone-status-dot ${this.phoneConnected ? 'connected' : ''}"></span>
          <span class="phone-status-text">${this.phoneConnected ? 'Phone Connected!' : 'Waiting for phone...'}</span>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    this.qrCodeVisible = true;
    
    // Close handlers
    document.getElementById('close-qr-modal').addEventListener('click', () => this.hideQRModal());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) this.hideQRModal();
    });
  }
  
  hideQRModal() {
    const modal = document.getElementById('qr-modal');
    if (modal) modal.remove();
    this.qrCodeVisible = false;
  }
  
  updatePhoneStatus(connected) {
    this.phoneConnected = connected;
    
    // Update QR modal if visible
    const statusDot = document.querySelector('.phone-status-dot');
    const statusText = document.querySelector('.phone-status-text');
    if (statusDot && statusText) {
      statusDot.classList.toggle('connected', connected);
      statusText.textContent = connected ? 'Phone Connected!' : 'Waiting for phone...';
    }
    
    // Update player slot indicator
    const phoneIndicator = document.querySelector(`.player-slot.mine .phone-indicator`);
    if (phoneIndicator) {
      phoneIndicator.classList.toggle('connected', connected);
      phoneIndicator.textContent = connected ? '📱 Connected' : '📱 Not connected';
    }
    
    // Switch input mode if phone connected
    if (connected && this.gameState?.status === GAME_STATES.PLAYING) {
      this.inputMode = 'phone';
      this.updateInputModeIndicator();
    }
  }
  
  requestQRCode(faceIndex) {
    if (this.selectedFace >= 0 && this.selectedFace === faceIndex) {
      this.sendMessage(MESSAGE_TYPES.REQUEST_QR, { faceIndex });
    }
  }
  
  handleError(payload) {
    console.error('Server error:', payload.code, payload.message);
    this.showErrorOverlay(payload.message);
  }
  
  getPlayerColorHex(index) {
    const colors = ['00d4ff', 'ff4444', '00ff88', 'ffaa00', 'aa44ff', 'ff44aa', 'ffff00', '44ffff'];
    return colors[index] || 'ffffff';
  }
  
  createOverlays() {
    // Countdown overlay
    const countdownOverlay = document.createElement('div');
    countdownOverlay.id = 'countdown-overlay';
    countdownOverlay.className = 'overlay hidden';
    countdownOverlay.innerHTML = '<div class="countdown-number">3</div>';
    document.body.appendChild(countdownOverlay);
    this.overlayElements.countdown = countdownOverlay;
    
    // Score overlay
    const scoreOverlay = document.createElement('div');
    scoreOverlay.id = 'score-overlay';
    scoreOverlay.className = 'overlay hidden';
    scoreOverlay.innerHTML = '<div class="score-message"></div>';
    document.body.appendChild(scoreOverlay);
    this.overlayElements.score = scoreOverlay;
    
    // Pause overlay
    const pauseOverlay = document.createElement('div');
    pauseOverlay.id = 'pause-overlay';
    pauseOverlay.className = 'overlay hidden';
    pauseOverlay.innerHTML = `
      <div class="pause-content">
        <h2>PAUSED</h2>
        <p class="pause-by"></p>
        <button id="resume-btn" class="btn">Resume</button>
      </div>
    `;
    document.body.appendChild(pauseOverlay);
    this.overlayElements.pause = pauseOverlay;
    document.getElementById('resume-btn')?.addEventListener('click', () => {
      this.sendMessage(MESSAGE_TYPES.RESUME_GAME, {});
    });
    
    // Error overlay
    const errorOverlay = document.createElement('div');
    errorOverlay.id = 'error-overlay';
    errorOverlay.className = 'overlay hidden';
    errorOverlay.innerHTML = `
      <div class="error-content">
        <h2>Error</h2>
        <p class="error-message"></p>
        <button id="error-dismiss-btn" class="btn">OK</button>
      </div>
    `;
    document.body.appendChild(errorOverlay);
    this.overlayElements.error = errorOverlay;
    document.getElementById('error-dismiss-btn')?.addEventListener('click', () => this.hideErrorOverlay());
    
    // 4D labels overlay
    const labelsOverlay = document.createElement('div');
    labelsOverlay.id = 'labels-overlay';
    labelsOverlay.innerHTML = `
      <div class="view-label left-label hidden">W &lt; 0 (Ana)</div>
      <div class="view-label right-label hidden">W &gt; 0 (Kata)</div>
      <div class="w-indicator hidden">
        <div class="w-bar"><div class="w-marker"></div></div>
        <span class="w-value">W: 0.00</span>
      </div>
    `;
    document.body.appendChild(labelsOverlay);
    this.overlayElements.labels = labelsOverlay;
  }
  
  showCountdown(count) {
    const overlay = this.overlayElements.countdown;
    const numberEl = overlay.querySelector('.countdown-number');
    overlay.classList.remove('hidden');
    numberEl.textContent = count;
    numberEl.classList.add('countdown-animate');
    this.countdownValue = count;
    if (this.countdownInterval) clearInterval(this.countdownInterval);
    
    this.countdownInterval = setInterval(() => {
      this.countdownValue--;
      if (this.countdownValue > 0) {
        numberEl.textContent = this.countdownValue;
        numberEl.classList.remove('countdown-animate');
        void numberEl.offsetWidth;
        numberEl.classList.add('countdown-animate');
      } else if (this.countdownValue === 0) {
        numberEl.textContent = 'GO!';
        numberEl.classList.remove('countdown-animate');
        void numberEl.offsetWidth;
        numberEl.classList.add('countdown-animate');
      } else {
        // Countdown finished - transition to game view
        this.hideCountdown();
        document.getElementById('lobby').classList.add('hidden');
        document.getElementById('hud').classList.remove('hidden');
        document.getElementById('pause-btn')?.classList.remove('hidden');
        document.getElementById('input-mode')?.classList.remove('hidden');
        this.paddlePosition = [0, 0, 0];
        if (this.currentDimension === 4) this.showControlsReminder();
      }
    }, 1000);
  }
  
  hideCountdown() {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
    this.overlayElements.countdown?.classList.add('hidden');
  }
  
  showScoreOverlay(playerIndex, score) {
    if (playerIndex === undefined || score === undefined) return;
    const overlay = this.overlayElements.score;
    const messageEl = overlay.querySelector('.score-message');
    const labels = FACE_LABELS[this.currentDimension] || [];
    const playerLabel = labels[playerIndex] || `P${playerIndex + 1}`;
    messageEl.innerHTML = `
      <div class="scorer" style="color: #${this.getPlayerColorHex(playerIndex)}">${playerLabel} Scores!</div>
      <div class="new-score">${score}</div>
    `;
    overlay.classList.remove('hidden');
    setTimeout(() => overlay.classList.add('hidden'), 2000);
  }
  
  showPauseOverlay(pausedBy) {
    const overlay = this.overlayElements.pause;
    overlay.querySelector('.pause-by').textContent = `Paused by: ${pausedBy || 'Unknown'}`;
    overlay.classList.remove('hidden');
  }
  
  hidePauseOverlay() { this.overlayElements.pause?.classList.add('hidden'); }
  
  showErrorOverlay(message) {
    const overlay = this.overlayElements.error;
    overlay.querySelector('.error-message').textContent = message;
    overlay.classList.remove('hidden');
  }
  
  hideErrorOverlay() { this.overlayElements.error?.classList.add('hidden'); }
  
  showControlsReminder() {
    let reminder = document.querySelector('.controls-reminder');
    if (reminder) reminder.remove();
    reminder = document.createElement('div');
    reminder.className = 'controls-reminder';
    reminder.innerHTML = `<span>A/D</span>: X (left/right) &nbsp;|&nbsp; <span>W/S</span>: Y (up/down) &nbsp;|&nbsp; <span>R/F</span>: Z (forward/back)`;
    document.body.appendChild(reminder);
    setTimeout(() => reminder.remove(), 7000);
  }
  
  update4DLabels() {
    const leftLabel = document.querySelector('.left-label');
    const rightLabel = document.querySelector('.right-label');
    const wIndicator = document.querySelector('.w-indicator');
    
    if (this.currentDimension === 4) {
      leftLabel?.classList.remove('hidden');
      rightLabel?.classList.remove('hidden');
      wIndicator?.classList.remove('hidden');
      if (this.gameState?.ball?.position && this.gameState.ball.position.length >= 4) {
        const w = this.gameState.ball.position[3];
        const halfSize = (this.gameState.settings?.playAreaSize || 10) / 2;
        const normalizedW = w / halfSize;
        const wValue = document.querySelector('.w-value');
        const wMarker = document.querySelector('.w-marker');
        if (wValue) wValue.textContent = `W: ${normalizedW.toFixed(2)}`;
        if (wMarker) wMarker.style.left = `${(normalizedW + 1) / 2 * 100}%`;
      }
    } else {
      leftLabel?.classList.add('hidden');
      rightLabel?.classList.add('hidden');
      wIndicator?.classList.add('hidden');
    }
  }
  
  updateLobbyUI() {
    if (!this.gameState) return;
    const hostControls = document.getElementById('host-controls');
    if (this.isHost) {
      hostControls.classList.remove('hidden');
      this.updateSettingsUI();
    } else {
      hostControls.classList.add('hidden');
    }
    this.buildPlayerSlots();
    this.updateHostButtons();
    this.updateDimensionButtons();
  }
  
  updateHostButtons() {
    const startBtn = document.getElementById('start-game-btn');
    const resetBtn = document.getElementById('play-again-btn');
    
    if (startBtn) {
      if (this.isHost) {
        startBtn.disabled = !this.gameState.canStart;
        startBtn.textContent = 'Start Game';
        startBtn.classList.remove('waiting');
      } else {
        startBtn.disabled = true;
        startBtn.textContent = 'Waiting for Host...';
        startBtn.classList.add('waiting');
      }
    }
    
    if (resetBtn) {
      if (this.isHost) {
        resetBtn.disabled = false;
        resetBtn.textContent = 'Play Again';
        resetBtn.classList.remove('waiting');
      } else {
        resetBtn.disabled = true;
        resetBtn.textContent = 'Waiting for Host...';
        resetBtn.classList.add('waiting');
      }
    }
  }
  
  updateSettingsUI() {
    const settings = this.localSettings;
    this.updateSlider('ball-speed', settings.pointSpeed / DEFAULT_SETTINGS.pointSpeed, 'x');
    this.updateSlider('ball-speed-inc', (settings.pointSpeedIncrease || 0) * 100, '%');
    this.updateSlider('paddle-speed', settings.paddleSpeed / DEFAULT_SETTINGS.paddleSpeed, 'x');
    const paddleSize = typeof settings.paddleSize === 'object' 
      ? settings.paddleSize[`${this.currentDimension}d`] : settings.paddleSize;
    this.updateSlider('paddle-size', paddleSize || 0.25, '');
    this.updateSlider('area-size', settings.playAreaSize / DEFAULT_SETTINGS.playAreaSize, 'x');
    this.updateSlider('bounce-angle', settings.maxBounceAngle || 45, '°');
    const ai = settings.ai || DEFAULT_SETTINGS.ai;
    this.updateSlider('ai-error', ai.positionError || 0.1, '');
    this.updateSlider('ai-max-speed', (ai.maxSpeed || 6) / DEFAULT_SETTINGS.ai.maxSpeed, 'x');
    this.updateSlider('ai-delay', (ai.reactionDelay || 100) / 1000, 's');
    this.updateSlider('score-win', settings.scoreToWin || 11, '');
  }
  
  updateSlider(id, value, suffix) {
    const slider = document.getElementById(id);
    const valueEl = document.getElementById(`${id}-val`);
    if (slider) slider.value = value;
    if (valueEl) {
      if (suffix === 'x') valueEl.textContent = `${parseFloat(value).toFixed(1)}${suffix}`;
      else if (suffix === '%') valueEl.textContent = `${parseFloat(value).toFixed(0)}${suffix}`;
      else if (suffix === '°' || suffix === 's') valueEl.textContent = `${parseFloat(value).toFixed(suffix === 's' ? 2 : 0)}${suffix}`;
      else valueEl.textContent = `${parseFloat(value).toFixed(2)}`;
    }
  }
  
  updateDimensionButtons() {
    document.querySelectorAll('.dim-btn').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.dataset.dim) === this.currentDimension);
    });
  }
  
  buildPlayerSlots() {
    const slotsContainer = document.getElementById('player-slots');
    const dimension = this.gameState.dimension || 2;
    const faces = this.gameState.faces || [];
    const labels = FACE_LABELS[dimension];
    
    let html = '';
    faces.forEach((face, index) => {
      const isMine = face.playerId === this.clientId;
      const isAvailable = face.type === SIDE_TYPES.PLAYER && !face.playerId;
      const isReady = face.ready;
      const phoneConnected = face.phoneConnected || false;
      let statusClass = '', statusText = '', icon = '';
      
      if (face.type === SIDE_TYPES.WALL) {
        statusClass = 'wall'; statusText = 'Wall'; icon = '🧱';
      } else if (face.type === SIDE_TYPES.AI) {
        statusClass = 'ai'; statusText = 'AI'; icon = '🤖';
      } else if (isMine) {
        statusClass = isReady ? 'ready' : 'mine';
        statusText = isReady ? 'Ready!' : 'You (click to ready)';
        icon = '👤';
        this.selectedFace = index;
        this.phoneConnected = phoneConnected;
        if (this.gameRenderer) this.gameRenderer.setPlayerFace(index);
      } else if (face.playerId) {
        statusClass = isReady ? 'ready' : 'taken';
        statusText = isReady ? `${face.playerName} (Ready)` : face.playerName;
        icon = '👤';
      } else {
        statusClass = 'available'; statusText = 'Available'; icon = '➕';
      }
      
      html += `
        <div class="player-slot ${statusClass}" data-face="${index}" style="border-color: #${this.getPlayerColorHex(index)}">
          <span class="slot-icon">${icon}</span>
          <span class="slot-label" style="color: #${this.getPlayerColorHex(index)}">${labels[index]}</span>
          <span class="slot-status">${statusText}</span>
          ${isMine ? `
            <div class="phone-controls">
              <span class="phone-indicator ${phoneConnected ? 'connected' : ''}">${phoneConnected ? '📱 Connected' : '📱 Not connected'}</span>
              <button class="qr-btn" data-face="${index}" title="Connect phone controller">📷 QR Code</button>
            </div>
          ` : ''}
          ${this.isHost && (face.type !== SIDE_TYPES.PLAYER || !face.playerId) ? `
            <select class="side-type-select" data-face="${index}">
              <option value="${SIDE_TYPES.WALL}" ${face.type === SIDE_TYPES.WALL ? 'selected' : ''}>Wall</option>
              <option value="${SIDE_TYPES.PLAYER}" ${face.type === SIDE_TYPES.PLAYER ? 'selected' : ''}>Player</option>
              <option value="${SIDE_TYPES.AI}" ${face.type === SIDE_TYPES.AI ? 'selected' : ''}>AI</option>
            </select>
          ` : ''}
        </div>
      `;
    });
    
    slotsContainer.innerHTML = html;
    
    slotsContainer.querySelectorAll('.player-slot.available').forEach(slot => {
      slot.addEventListener('click', (e) => {
        if (e.target.classList.contains('qr-btn')) return;
        this.sendMessage(MESSAGE_TYPES.SELECT_SIDE, { faceIndex: parseInt(slot.dataset.face) });
      });
    });
    
    slotsContainer.querySelectorAll('.player-slot.mine').forEach(slot => {
      slot.addEventListener('click', (e) => {
        if (e.target.classList.contains('qr-btn')) return;
        this.sendMessage(MESSAGE_TYPES.READY, {});
      });
    });
    
    // QR button handlers
    slotsContainer.querySelectorAll('.qr-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.requestQRCode(parseInt(btn.dataset.face));
      });
    });
    
    slotsContainer.querySelectorAll('.side-type-select').forEach(select => {
      select.addEventListener('change', (e) => {
        this.sendMessage(MESSAGE_TYPES.SET_SIDE_TYPE, {
          faceIndex: parseInt(e.target.dataset.face),
          sideType: e.target.value
        });
      });
      select.addEventListener('click', (e) => e.stopPropagation());
    });
  }
  
  updateHUD() {
    if (!this.gameState) return;
    const scoreboard = document.getElementById('scoreboard');
    if (scoreboard && this.gameState.scores && Array.isArray(this.gameState.scores)) {
      const labels = FACE_LABELS[this.currentDimension] || [];
      scoreboard.innerHTML = this.gameState.scores
        .map((s, i) => `<span style="color: #${this.getPlayerColorHex(i)}">${labels[i] || `P${i+1}`}: ${s !== undefined ? s : 0}</span>`)
        .join(' | ');
    }
    const fpsCounter = document.getElementById('fps-counter');
    if (fpsCounter) fpsCounter.textContent = `FPS: ${this.fps}`;
    this.update4DLabels();
  }
  
  updateInputModeIndicator() {
    const indicator = document.getElementById('input-mode');
    const icon = indicator?.querySelector('.mode-icon');
    const text = indicator?.querySelector('.mode-text');
    if (!indicator || !icon || !text) return;
    const modes = { keyboard: { icon: '⌨️', text: 'Keyboard' }, mouse: { icon: '🖱️', text: 'Mouse' }, phone: { icon: '📱', text: 'Phone' } };
    const mode = modes[this.inputMode] || modes.keyboard;
    icon.textContent = mode.icon;
    text.textContent = mode.text;
  }
  
  setupUIHandlers() {
    document.getElementById('start-game-btn')?.addEventListener('click', () => this.sendMessage(MESSAGE_TYPES.START_GAME, {}));
    document.getElementById('play-again-btn')?.addEventListener('click', () => {
      document.getElementById('game-over').classList.add('hidden');
      document.getElementById('lobby').classList.remove('hidden');
      this.sendMessage(MESSAGE_TYPES.RESET_GAME, {});
    });
    document.getElementById('pause-btn')?.addEventListener('click', () => this.sendMessage(MESSAGE_TYPES.PAUSE_GAME, {}));
    document.getElementById('help-btn')?.addEventListener('click', () => this.toggleHelpOverlay());
    document.getElementById('close-help-btn')?.addEventListener('click', () => this.hideHelpOverlay());
    document.getElementById('controls-help-overlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'controls-help-overlay') this.hideHelpOverlay();
    });
    document.getElementById('toggle-settings-btn')?.addEventListener('click', () => this.toggleSettingsPanel());
  }
  
  setupSettingsHandlers() {
    document.querySelectorAll('.dim-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const dimension = parseInt(e.target.dataset.dim);
        if (dimension !== this.currentDimension && this.isHost) {
          this.sendMessage(MESSAGE_TYPES.SET_DIMENSION, { dimension });
        }
      });
    });
    
    const sliders = [
      { id: 'ball-speed', suffix: 'x' }, { id: 'ball-speed-inc', suffix: '%' },
      { id: 'paddle-speed', suffix: 'x' }, { id: 'paddle-size', suffix: '' },
      { id: 'area-size', suffix: 'x' }, { id: 'bounce-angle', suffix: '°' },
      { id: 'ai-error', suffix: '' }, { id: 'ai-max-speed', suffix: 'x' },
      { id: 'ai-delay', suffix: 's' }, { id: 'score-win', suffix: '' }
    ];
    
    sliders.forEach(({ id, suffix }) => {
      document.getElementById(id)?.addEventListener('input', (e) => {
        this.updateSlider(id, e.target.value, suffix);
        this.settingsModified = true;
      });
    });
    
    document.getElementById('reset-settings-btn')?.addEventListener('click', () => {
      this.localSettings = { ...DEFAULT_SETTINGS };
      this.updateSettingsUI();
      this.settingsModified = true;
    });
    
    document.getElementById('apply-settings-btn')?.addEventListener('click', () => this.applySettings());
  }
  
  applySettings() {
    if (!this.isHost || !this.settingsModified) return;
    const settings = {
      pointSpeed: parseFloat(document.getElementById('ball-speed')?.value || 1) * DEFAULT_SETTINGS.pointSpeed,
      pointSpeedIncrease: parseFloat(document.getElementById('ball-speed-inc')?.value || 1) / 100,
      paddleSpeed: parseFloat(document.getElementById('paddle-speed')?.value || 1) * DEFAULT_SETTINGS.paddleSpeed,
      paddleSize: parseFloat(document.getElementById('paddle-size')?.value || 0.25),
      playAreaSize: parseFloat(document.getElementById('area-size')?.value || 1) * DEFAULT_SETTINGS.playAreaSize,
      maxBounceAngle: parseInt(document.getElementById('bounce-angle')?.value || 45),
      scoreToWin: parseInt(document.getElementById('score-win')?.value || 11),
      ai: {
        positionError: parseFloat(document.getElementById('ai-error')?.value || 0.1),
        maxSpeed: parseFloat(document.getElementById('ai-max-speed')?.value || 1) * DEFAULT_SETTINGS.ai.maxSpeed,
        reactionDelay: parseFloat(document.getElementById('ai-delay')?.value || 0.1) * 1000
      }
    };
    this.sendMessage(MESSAGE_TYPES.SET_SETTINGS, { settings });
    this.settingsModified = false;
  }
  
  toggleSettingsPanel() {
    const panel = document.getElementById('settings-panel');
    const btn = document.getElementById('toggle-settings-btn');
    if (panel && btn) {
      this.settingsPanelCollapsed = !this.settingsPanelCollapsed;
      panel.classList.toggle('collapsed', this.settingsPanelCollapsed);
      btn.textContent = this.settingsPanelCollapsed ? '▶' : '▼';
    }
  }
  
  toggleHelpOverlay() { this.helpOverlayVisible ? this.hideHelpOverlay() : this.showHelpOverlay(); }
  showHelpOverlay() { document.getElementById('controls-help-overlay')?.classList.remove('hidden'); this.helpOverlayVisible = true; }
  hideHelpOverlay() { document.getElementById('controls-help-overlay')?.classList.add('hidden'); this.helpOverlayVisible = false; }
  
  updateHelpOverlay(dimension) {
    document.querySelectorAll('.help-dimension').forEach(s => s.classList.add('hidden'));
    document.getElementById(`help-content-${dimension}d`)?.classList.remove('hidden');
  }
  
  setupInputHandlers() {
    // Movement keys that should switch to keyboard mode
    const movementKeys = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyR', 'KeyF', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
    
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (!this.keysPressed.has(e.code)) {
        this.keysPressed.add(e.code);
        // Only switch to keyboard mode for movement keys
        if (movementKeys.has(e.code)) {
          this.inputMode = 'keyboard';
          this.updateInputModeIndicator();
        }
      }
      if (e.code === 'Space' && this.gameState?.status === GAME_STATES.LOBBY) {
        e.preventDefault();
        if (this.selectedFace >= 0) this.sendMessage(MESSAGE_TYPES.READY, {});
      }
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.gameState?.status === GAME_STATES.PLAYING) {
        this.sendMessage(MESSAGE_TYPES.PAUSE_GAME, {});
      }
      if (e.code === 'KeyH' || (e.code === 'Slash' && e.shiftKey)) this.toggleHelpOverlay();
      if (e.code === 'Escape' && this.helpOverlayVisible) this.hideHelpOverlay();
    });
    
    document.addEventListener('keyup', (e) => this.keysPressed.delete(e.code));
    
    document.addEventListener('mousemove', (e) => {
      this.mousePosition = {
        x: (e.clientX / window.innerWidth - 0.5) * 2,
        y: -(e.clientY / window.innerHeight - 0.5) * 2
      };
      if (this.gameState?.status === GAME_STATES.PLAYING && this.inputMode !== 'mouse' && this.inputMode !== 'phone') {
        this.inputMode = 'mouse';
        this.updateInputModeIndicator();
      }
    });
    
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });
  }
  
  startInputLoop() {
    this.inputUpdateInterval = setInterval(() => {
      if (this.gameState?.status === GAME_STATES.PLAYING) this.processAndSendInput();
    }, 1000 / 60);
  }
  
  processAndSendInput() {
    const dimension = this.currentDimension;
    const settings = this.gameState?.settings || this.localSettings;
    const paddleSpeed = (settings.paddleSpeed || DEFAULT_SETTINGS.paddleSpeed) / 60;
    
    // Increased keyboard speed multiplier from 0.1 to 0.5 for faster movement
    const keySpeedMultiplier = 0.5;
    
    if (this.inputMode === 'keyboard') {
      const velocity = this.calculateKeyboardVelocity();
      if (velocity[0] !== 0 || (dimension >= 3 && velocity[1] !== 0) || (dimension >= 4 && velocity[2] !== 0)) {
        this.paddlePosition[0] = Math.max(-1, Math.min(1, this.paddlePosition[0] + velocity[0] * paddleSpeed * keySpeedMultiplier));
        if (dimension >= 3) this.paddlePosition[1] = Math.max(-1, Math.min(1, this.paddlePosition[1] + velocity[1] * paddleSpeed * keySpeedMultiplier));
        if (dimension >= 4) this.paddlePosition[2] = Math.max(-1, Math.min(1, this.paddlePosition[2] + velocity[2] * paddleSpeed * keySpeedMultiplier));
        this.sendMessage(MESSAGE_TYPES.INPUT_UPDATE, { position: this.paddlePosition.slice(0, dimension - 1), velocity, inputType: 'keyboard' });
      }
    } else if (this.inputMode === 'mouse') {
      const position = dimension === 4
        ? [this.mousePosition.x, this.mousePosition.y, this.paddlePosition[2]]
        : dimension === 3 ? [this.mousePosition.x, this.mousePosition.y] : [this.mousePosition.x];
      if (dimension === 4) {
        const zVelocity = this.calculateZVelocity();
        if (zVelocity !== 0) {
          this.paddlePosition[2] = Math.max(-1, Math.min(1, this.paddlePosition[2] + zVelocity * paddleSpeed * keySpeedMultiplier));
          position[2] = this.paddlePosition[2];
        }
      }
      this.sendMessage(MESSAGE_TYPES.INPUT_UPDATE, { position, inputType: 'mouse' });
    }
  }
  
  calculateKeyboardVelocity() {
    const velocity = [0, 0, 0];
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) velocity[0] -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) velocity[0] += 1;
    if (this.currentDimension >= 3) {
      if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) velocity[1] += 1;
      if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) velocity[1] -= 1;
    }
    if (this.currentDimension >= 4) {
      if (this.keysPressed.has('KeyR')) velocity[2] += 1;
      if (this.keysPressed.has('KeyF')) velocity[2] -= 1;
    }
    return velocity;
  }
  
  calculateZVelocity() {
    let velocity = 0;
    if (this.keysPressed.has('KeyR')) velocity += 1;
    if (this.keysPressed.has('KeyF')) velocity -= 1;
    return velocity;
  }
  
  updateConnectionStatus(status) {
    const statusDot = document.querySelector('.status-dot');
    const statusText = document.querySelector('.status-text');
    if (!statusDot || !statusText) return;
    statusDot.classList.remove('connected', 'reconnecting');
    switch (status) {
      case 'connected': statusDot.classList.add('connected'); statusText.textContent = 'Connected'; break;
      case 'reconnecting': statusDot.classList.add('reconnecting'); statusText.textContent = 'Reconnecting...'; break;
      case 'disconnected': statusText.textContent = 'Disconnected'; break;
      default: statusText.textContent = 'Connecting...';
    }
  }
  
  animate(time) {
    requestAnimationFrame((t) => this.animate(t));
    this.deltaTime = (time - this.lastFrameTime) / 1000;
    this.lastFrameTime = time;
    if (this.deltaTime > 0) this.fps = Math.round(1 / this.deltaTime);
    if (this.gameRenderer) this.gameRenderer.render(this.deltaTime);
    if (Math.floor(time / 500) !== Math.floor((time - this.deltaTime * 1000) / 500)) this.updateHUD();
  }
  
  dispose() {
    if (this.inputUpdateInterval) clearInterval(this.inputUpdateInterval);
    if (this.ws) this.ws.close();
    if (this.gameRenderer) this.gameRenderer.dispose();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const game = new PongND();
  game.init();
  window.pongND = game;
});
