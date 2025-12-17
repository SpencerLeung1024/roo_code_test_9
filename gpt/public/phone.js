const $ = (sel) => /** @type {HTMLElement} */ (document.querySelector(sel));

const roomEl = $('#room');
const playerEl = $('#player');
const codeEl = $('#code');
const wsEl = $('#ws');
const debugEl = $('#debug');
const enableBtn = /** @type {HTMLButtonElement} */ ($('#enable'));
const holdBtn = /** @type {HTMLButtonElement} */ ($('#hold'));

function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws`;
}

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function parseQuery() {
  const url = new URL(location.href);
  return {
    room: url.searchParams.get('room') || 'main',
    player: url.searchParams.get('player') || 'P1',
    code: url.searchParams.get('code') || ''
  };
}

const q = parseQuery();
roomEl.textContent = q.room;
playerEl.textContent = q.player;
codeEl.textContent = q.code || '—';

// iOS requires explicit permission request.
async function requestMotionPermission() {
  // DeviceOrientationEvent.requestPermission exists on iOS Safari.
  // @ts-ignore
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    // @ts-ignore
    const r = await DeviceOrientationEvent.requestPermission();
    if (r !== 'granted') throw new Error('Permission not granted');
  }
}

/**
 * Controller pose model for this scaffold:
 * - We use orientation angles (deg) as a stable proxy for position.
 * - Calibrated origin is set on button release.
 */
const controller = {
  connected: false,
  paused: false,
  lastAngles: { alpha: 0, beta: 0, gamma: 0 },
  originAngles: { alpha: 0, beta: 0, gamma: 0 },
  calibrated: false,
  seq: 1
};

const ws = new WebSocket(wsUrl());

function send(msg) {
  if (ws.readyState !== WebSocket.OPEN) return;
  ws.send(
    JSON.stringify({
      ...msg,
      t: performance.now(),
      seq: controller.seq++
    })
  );
}

ws.addEventListener('open', () => {
  wsEl.textContent = 'open';
  send({
    type: 'hello',
    role: 'controller',
    roomId: q.room,
    bind: { bindCode: q.code, player: q.player }
  });
});

ws.addEventListener('close', () => {
  wsEl.textContent = 'closed';
});

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(String(ev.data));
  if (msg.type === 'welcome') {
    controller.connected = true;
    wsEl.textContent = `welcome (${msg.connId})`;
  }
  if (msg.type === 'error') {
    wsEl.textContent = `error: ${msg.code}`;
    debugEl.textContent = `${msg.message}`;
  }
});

enableBtn.addEventListener('click', async () => {
  try {
    await requestMotionPermission();
    enableBtn.textContent = 'Motion enabled';
    enableBtn.disabled = true;
  } catch (e) {
    enableBtn.textContent = 'Motion permission failed';
    debugEl.textContent = String(e);
  }
});

// Hold-to-pause + recalibrate on release.
function setPaused(paused) {
  controller.paused = paused;
  holdBtn.textContent = paused ? 'PAUSED (release to recalibrate)' : 'Hold to pause + recalibrate';
}

holdBtn.addEventListener('pointerdown', (e) => {
  holdBtn.setPointerCapture(e.pointerId);
  setPaused(true);
});

holdBtn.addEventListener('pointerup', (e) => {
  try {
    holdBtn.releasePointerCapture(e.pointerId);
  } catch (_e) {}
  // Set origin on release
  controller.originAngles = { ...controller.lastAngles };
  controller.calibrated = true;
  setPaused(false);
});

holdBtn.addEventListener('pointercancel', () => {
  setPaused(false);
});

// Orientation -> pose mapping
// Scale is chosen so typical phone tilt maps into about [-1,+1] (server clamps anyway).
const SCALE = 1 / 35; // deg -> world units

let lastSendMs = 0;
const SEND_INTERVAL_MS = 33; // ~30Hz

window.addEventListener('deviceorientation', (ev) => {
  controller.lastAngles = {
    alpha: Number(ev.alpha || 0),
    beta: Number(ev.beta || 0),
    gamma: Number(ev.gamma || 0)
  };

  const t = performance.now();
  if (t - lastSendMs < SEND_INTERVAL_MS) return;
  lastSendMs = t;

  if (!controller.connected) return;

  const rel = controller.calibrated
    ? {
        alpha: controller.lastAngles.alpha - controller.originAngles.alpha,
        beta: controller.lastAngles.beta - controller.originAngles.beta,
        gamma: controller.lastAngles.gamma - controller.originAngles.gamma
      }
    : { ...controller.lastAngles };

  // Map to player-local axes (u,v,t)
  // u: left/right tilt (gamma), v: front/back tilt (beta), t: yaw (alpha)
  const pose = {
    u: clamp(rel.gamma * SCALE, -1.2, +1.2),
    v: clamp(rel.beta * SCALE, -1.2, +1.2),
    t: clamp(rel.alpha * SCALE, -1.2, +1.2)
  };

  send({ type: 'controller.pose', player: q.player, pose, paused: controller.paused });
  debugEl.textContent = [
    `paused=${controller.paused} calibrated=${controller.calibrated}`,
    `angles αβγ = ${controller.lastAngles.alpha.toFixed(1)} ${controller.lastAngles.beta.toFixed(1)} ${controller.lastAngles.gamma.toFixed(1)}`,
    `pose uvt = ${pose.u.toFixed(3)} ${pose.v.toFixed(3)} ${pose.t.toFixed(3)}`
  ].join('\n');
});

