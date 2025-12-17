const socket = io();
const statusDiv = document.getElementById('status');
const connectBtn = document.getElementById('connectBtn');
const recalibrateBtn = document.getElementById('recalibrateBtn');

// Parse query params
const urlParams = new URLSearchParams(window.location.search);
const roomId = urlParams.get('roomId');
const playerId = urlParams.get('playerId');

if (!roomId || !playerId) {
    statusDiv.innerText = 'Error: Missing room or player ID';
    connectBtn.style.display = 'none';
}

let isConnected = false;
let position = { x: 0, y: 0, z: 0 };
let velocity = { x: 0, y: 0, z: 0 };
let lastTime = 0;
let isCalibrating = false;

// Connect to room
socket.on('connect', () => {
    console.log('Connected to server');
    socket.emit('joinRoom', { roomId, playerId, isMobile: true });
});

socket.on('joinedRoom', (data) => {
    statusDiv.innerText = `Connected as ${playerId}`;
    isConnected = true;
    connectBtn.style.display = 'none';
    recalibrateBtn.style.display = 'block';
});

socket.on('error', (msg) => {
    statusDiv.innerText = `Error: ${msg}`;
});

// Permission request for iOS 13+
connectBtn.addEventListener('click', async () => {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        try {
            const response = await DeviceMotionEvent.requestPermission();
            if (response === 'granted') {
                startSensors();
            } else {
                statusDiv.innerText = 'Permission denied';
            }
        } catch (e) {
            statusDiv.innerText = 'Error requesting permission: ' + e;
        }
    } else {
        startSensors();
    }
});

function startSensors() {
    window.addEventListener('devicemotion', handleMotion);
    statusDiv.innerText = 'Sensors active. Hold red button to recalibrate.';
    connectBtn.style.display = 'none';
    recalibrateBtn.style.display = 'block';
}

function handleMotion(event) {
    if (isCalibrating) return;

    const now = Date.now();
    if (lastTime === 0) {
        lastTime = now;
        return;
    }
    const dt = (now - lastTime) / 1000; // seconds
    lastTime = now;

    // Simple integration (very prone to drift)
    // acceleration includes gravity, accelerationIncludingGravity
    // We want linear acceleration (acceleration without gravity) if available
    const acc = event.acceleration; 

    if (acc) {
        // Threshold to reduce noise
        const threshold = 0.1;
        const ax = Math.abs(acc.x) > threshold ? acc.x : 0;
        const ay = Math.abs(acc.y) > threshold ? acc.y : 0;
        const az = Math.abs(acc.z) > threshold ? acc.z : 0;

        velocity.x += ax * dt;
        velocity.y += ay * dt;
        velocity.z += az * dt;

        position.x += velocity.x * dt;
        position.y += velocity.y * dt;
        position.z += velocity.z * dt;

        // Send to server
        socket.emit('phoneInput', {
            roomId,
            playerId,
            position: { ...position }
        });
    }
}

recalibrateBtn.addEventListener('mousedown', startCalibration);
recalibrateBtn.addEventListener('touchstart', startCalibration);

recalibrateBtn.addEventListener('mouseup', endCalibration);
recalibrateBtn.addEventListener('touchend', endCalibration);

function startCalibration(e) {
    e.preventDefault();
    isCalibrating = true;
    recalibrateBtn.innerText = 'Calibrating...';
    recalibrateBtn.style.backgroundColor = '#ffc107';
}

function endCalibration(e) {
    e.preventDefault();
    isCalibrating = false;
    
    // Reset position and velocity
    position = { x: 0, y: 0, z: 0 };
    velocity = { x: 0, y: 0, z: 0 };
    lastTime = Date.now(); // Reset time to avoid large dt jump

    recalibrateBtn.innerText = 'Hold to Recalibrate';
    recalibrateBtn.style.backgroundColor = '#dc3545';
    
    statusDiv.innerText = 'Recalibrated!';
    setTimeout(() => {
        statusDiv.innerText = 'Sensors active.';
    }, 1000);
}
