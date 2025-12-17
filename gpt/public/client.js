import * as THREE from 'three';

const $ = (sel) => /** @type {HTMLElement} */ (document.querySelector(sel));

const canvas = /** @type {HTMLCanvasElement} */ ($('#game'));
const hud = $('#hud');
const slotsEl = $('#slots');
const sideConfigEl = $('#sideConfig');

const roomIdEl = $('#roomId');
const connIdEl = $('#connId');
const isAdminEl = $('#isAdmin');
const claimedEl = $('#claimed');
const shareLinkEl = /** @type {HTMLAnchorElement} */ ($('#shareLink'));

const dimensionEl = /** @type {HTMLSelectElement} */ ($('#dimension'));
const pointSpeedEl = /** @type {HTMLInputElement} */ ($('#pointSpeed'));
const paddleSpeedEl = /** @type {HTMLInputElement} */ ($('#paddleSpeed'));
const playAreaHalfSizeEl = /** @type {HTMLInputElement} */ ($('#playAreaHalfSize'));
const maxBounceAngleDegEl = /** @type {HTMLInputElement} */ ($('#maxBounceAngleDeg'));
const applySettingsBtn = /** @type {HTMLButtonElement} */ ($('#applySettings'));
const resetRoomBtn = /** @type {HTMLButtonElement} */ ($('#resetRoom'));

/** @typedef {{ roomId: string, adminConnId: string|null, dimension: 2|3|4, sides: Record<string, {kind: 'human'|'ai'|'wall', displayConnId?: string|null, controllerConnId?: string|null }> }} RoomState */
/** @typedef {{ settingsVersion: number, settings: any }} SettingsState */

function parseUrl() {
  const url = new URL(location.href);
  const room = url.searchParams.get('room') || url.pathname.startsWith('/room/') ? url.pathname.split('/').pop() : null;
  return { room: room || null };
}

function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws`;
}

function slotIdsForDimension(d) {
  if (d === 2) return ['P1', 'P2', 'P3', 'P4'];
  if (d === 3) return ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
  return ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];
}

function slotToAxisSign(slot) {
  switch (slot) {
    case 'P1':
      return { axis: 0, sign: -1 };
    case 'P2':
      return { axis: 0, sign: +1 };
    case 'P3':
      return { axis: 1, sign: -1 };
    case 'P4':
      return { axis: 1, sign: +1 };
    case 'P5':
      return { axis: 2, sign: -1 };
    case 'P6':
      return { axis: 2, sign: +1 };
    case 'P7':
      return { axis: 3, sign: -1 };
    case 'P8':
      return { axis: 3, sign: +1 };
    default:
      return { axis: 0, sign: -1 };
  }
}

function inPlaneAxesForSide(axis, dimension) {
  const axes = [];
  for (let a = 0; a < dimension; a++) if (a !== axis) axes.push(a);
  return axes;
}

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

// --- Client state

/** @type {{ connId: string|null, roomId: string|null, isAdmin: boolean, claimedSlot: string|null, room: RoomState|null, settings: SettingsState|null, bindOffers: Record<string, any>, lastSnapshot: any }} */
const state = {
  connId: null,
  roomId: null,
  isAdmin: false,
  claimedSlot: null,
  room: null,
  settings: null,
  bindOffers: {},
  lastSnapshot: null
};

/** @type {Map<string, HTMLSelectElement>} */
const sideKindSelectBySlot = new Map();

/** @type {string} */
let sideConfigRenderKey = '';

// --- Three.js scene setup

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b10);

// Lights help 3D readability; 2D uses unlit materials.
scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const dir = new THREE.DirectionalLight(0xffffff, 0.7);
dir.position.set(2, 3, 4);
scene.add(dir);

let camera = new THREE.OrthographicCamera(-1.2, 1.2, 1.2, -1.2, 0.01, 100);
camera.position.set(0, 0, 4);
camera.lookAt(0, 0, 0);

const group = new THREE.Group();
scene.add(group);

const axesHelper = new THREE.AxesHelper(1.2);
axesHelper.visible = false;
scene.add(axesHelper);

const playfield = {
  H: 1,
  ball: null,
  paddles: new Map(),
  cube: null
};

let lastCameraKey = '';

function updatePerspectiveCameraForClaimedSlot(dimension, H) {
  if (!(camera instanceof THREE.PerspectiveCamera)) return;
  const slot = state.claimedSlot;
  if (!slot) return;
  if (dimension !== 3) return; // keep 4D as placeholder corner view

  const { axis, sign } = slotToAxisSign(slot);
  const key = `${dimension}:${H}:${slot}`;
  if (key === lastCameraKey) return;
  lastCameraKey = key;

  const dist = 3.0 * H;
  const off = 1.2 * H;

  const pos = new THREE.Vector3(off, off, off);
  if (axis === 0) pos.set(sign * dist, off, off);
  if (axis === 1) pos.set(off, sign * dist, off);
  if (axis === 2) pos.set(off, off, sign * dist);
  camera.position.copy(pos);
  camera.lookAt(0, 0, 0);
}

function resetSceneForDimension(dimension, H) {
  group.clear();
  playfield.paddles.clear();
  playfield.H = H;
  axesHelper.visible = dimension !== 2;

  if (dimension === 2) {
    camera = new THREE.OrthographicCamera(-H, H, H, -H, 0.01, 100);
    camera.position.set(0, 0, 4);
    camera.lookAt(0, 0, 0);

    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(2 * H, 2 * H)),
      new THREE.LineBasicMaterial({ color: 0x263246 })
    );
    group.add(border);
    border.position.z = 0;

    const ballGeo = new THREE.CircleGeometry(0.04 * H, 20);
    const ballMat = new THREE.MeshBasicMaterial({ color: 0x74c0fc });
    playfield.ball = new THREE.Mesh(ballGeo, ballMat);
    group.add(playfield.ball);
    playfield.ball.position.set(0, 0, 0);
  } else {
    camera = new THREE.PerspectiveCamera(55, 1, 0.01, 200);
    camera.position.set(2.4 * H, 2.1 * H, 2.8 * H);
    camera.lookAt(0, 0, 0);

    const cubeGeo = new THREE.BoxGeometry(2 * H, 2 * H, 2 * H);
    const cubeEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(cubeGeo),
      new THREE.LineBasicMaterial({ color: 0x263246 })
    );
    group.add(cubeEdges);
    playfield.cube = cubeEdges;

    const ballGeo = new THREE.SphereGeometry(0.05 * H, 18, 12);
    const ballMat = new THREE.MeshStandardMaterial({ color: 0x74c0fc, roughness: 0.35, metalness: 0.0 });
    playfield.ball = new THREE.Mesh(ballGeo, ballMat);
    group.add(playfield.ball);
  }
}

function ensurePaddleMesh(slot, dimension) {
  if (playfield.paddles.has(slot)) return playfield.paddles.get(slot);

  let mesh;
  if (dimension === 2) {
    mesh = new THREE.Mesh(
      // Unit geometry; we scale to world units per-side.
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0xb2f2bb })
    );
  } else {
    mesh = new THREE.Mesh(
      // Unit geometry; we scale to world units per-side.
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xb2f2bb, roughness: 0.6, metalness: 0.0 })
    );
  }
  group.add(mesh);
  playfield.paddles.set(slot, mesh);
  return mesh;
}

function updateRenderFromSnapshot(snapshot) {
  if (!snapshot) return;
  const d = snapshot.dimension;
  const H = state.settings?.settings?.playAreaHalfSize ?? 1;
  const thickness = 0.04 * H;

  // Reset scene if needed
  if (!playfield.ball || (d === 2 && !(camera instanceof THREE.OrthographicCamera)) || (d !== 2 && camera instanceof THREE.OrthographicCamera)) {
    resetSceneForDimension(d, H);
  }

  // Ball
  const p = snapshot.ball?.p || [];
  if (playfield.ball) {
    const x = p[0] || 0;
    const y = p[1] || 0;
    const z = p[2] || 0;
    const w = p[3] || 0;
    // For 4D placeholder rendering: fold W into X so Z stays visually independent.
    const x3 = d === 4 ? x + 0.85 * w : x;
    playfield.ball.position.set(x3, y, z);
  }

  // Paddles
  const slots = slotIdsForDimension(d);
  for (const slot of slots) {
    const paddle = snapshot.paddles?.[slot];
    if (!paddle) continue;

    const sideKind = snapshot.sides?.[slot]?.kind ?? state.room?.sides?.[slot]?.kind;
    if (sideKind === 'wall') {
      const mesh = playfield.paddles.get(slot);
      if (mesh) mesh.visible = false;
      continue;
    }

    const mesh = ensurePaddleMesh(slot, d);
    mesh.visible = true;
    const { axis, sign } = slotToAxisSign(slot);
    const I = inPlaneAxesForSide(axis, d);

    // Build a world position for the paddle center.
    // For 4D placeholder rendering we fold W into X so Z stays visually independent.
    const world3 = [0, 0, 0];
    const world4 = [0, 0, 0, 0];
    world4[axis] = sign * H;
    for (let j = 0; j < I.length; j++) {
      world4[I[j]] = paddle.center?.[j] ?? 0;
    }
    world3[0] = world4[0];
    world3[1] = world4[1];
    world3[2] = world4[2];
    if (d === 4) world3[0] += 0.85 * world4[3];
    mesh.position.set(world3[0] || 0, world3[1] || 0, world3[2] || 0);

    if (d === 2) {
      // Thin rectangle against boundary.
      const half = paddle.halfSize?.[0] ?? 0.25;
      if (axis === 0) {
        // Left/right paddles: long in Y, thin in X
        mesh.scale.set(thickness, 2 * half, 1);
        mesh.rotation.set(0, 0, 0);
      } else {
        // Top/bottom paddles: long in X, thin in Y
        mesh.scale.set(2 * half, thickness, 1);
        mesh.rotation.set(0, 0, 0);
      }
    } else {
      // In 3D: a 2D paddle => "waffle" (long x long x short)
      // In 4D: a 3D paddle => show as a cube-ish volume for readability.
      const hs = paddle.halfSize || [0.25, 0.25, 0.25];

      if (d === 3) {
        const size = [thickness, thickness, thickness];
        size[axis] = thickness;
        for (let j = 0; j < I.length; j++) {
          size[I[j]] = 2 * (hs[j] ?? hs[0] ?? 0.25);
        }
        mesh.scale.set(size[0], size[1], size[2]);
      } else {
        // d === 4: ignore which world axes these in-plane dimensions map to.
        // Just map (u,v,t) -> (x,y,z) so every paddle is a 3D block and looks consistent.
        const sx = 2 * (hs[0] ?? 0.25);
        const sy = 2 * (hs[1] ?? hs[0] ?? 0.25);
        const sz = 2 * (hs[2] ?? hs[0] ?? 0.25);
        mesh.scale.set(sx, sy, sz);
      }
    }
  }

  updatePerspectiveCameraForClaimedSlot(d, H);
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(2, Math.floor(rect.width));
  const h = Math.max(2, Math.floor(rect.height));
  renderer.setSize(w, h, false);
  if (camera instanceof THREE.PerspectiveCamera) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  } else {
    camera.updateProjectionMatrix();
  }
}

window.addEventListener('resize', resize);
resize();

function renderLoop() {
  renderer.render(scene, camera);
  requestAnimationFrame(renderLoop);
}

requestAnimationFrame(renderLoop);

// --- WebSocket

const ws = new WebSocket(wsUrl());
const urlInfo = parseUrl();
let clientSeq = 1;

/** @type {string|null} */
let preferredOriginForQr = null;

async function initPreferredOriginForQr() {
  // Default: whatever the display is using
  preferredOriginForQr = location.origin;
  try {
    const r = await fetch('/hostinfo', { cache: 'no-store' });
    if (!r.ok) return;
    const info = await r.json();
    const ips = Array.isArray(info.lanIpv4) ? info.lanIpv4 : [];
    if (ips.length > 0) {
      preferredOriginForQr = `${location.protocol}//${ips[0]}:${location.port || info.port || 5173}`;
    }
  } catch (_e) {
    // ignore; keep default origin
  }
}

initPreferredOriginForQr();

function send(msg) {
  if (ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ ...msg, t: performance.now(), seq: clientSeq++ }));
}

ws.addEventListener('open', () => {
  send({ type: 'hello', role: 'display', roomId: urlInfo.room || undefined });
});

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(String(ev.data));
  onMessage(msg);
});

function onMessage(msg) {
  if (msg.type === 'welcome') {
    state.connId = msg.connId;
    state.roomId = msg.roomId;
    state.isAdmin = !!msg.isAdmin;
    connIdEl.textContent = state.connId;
    roomIdEl.textContent = state.roomId;
    isAdminEl.textContent = state.isAdmin ? 'yes' : 'no';

    const share = new URL(location.href);
    share.searchParams.set('room', state.roomId);
    shareLinkEl.textContent = share.toString();
    shareLinkEl.href = share.toString();
    return;
  }

  if (msg.type === 'room.state') {
    state.room = msg.room;
    renderSlots();
    renderSideConfig();
    return;
  }

  if (msg.type === 'settings.state') {
    state.settings = { settingsVersion: msg.settingsVersion, settings: msg.settings };
    // Sync UI
    dimensionEl.value = String(msg.settings.dimension);
    pointSpeedEl.value = String(msg.settings.pointSpeed);
    paddleSpeedEl.value = String(msg.settings.paddleSpeed);
    playAreaHalfSizeEl.value = String(msg.settings.playAreaHalfSize);
    maxBounceAngleDegEl.value = String(msg.settings.maxBounceAngleDeg);
    // Your admin status can change when admin disconnects.
    renderHeaderBits();
    renderSideConfig();
    return;
  }

  if (msg.type === 'bind.offer') {
    state.bindOffers[msg.player] = msg.bind;
    renderSlots();
    return;
  }

  if (msg.type === 'state.snapshot') {
    state.lastSnapshot = msg;
    updateRenderFromSnapshot(msg);
    updateHud();
    return;
  }

  if (msg.type === 'error') {
    hud.textContent = `[error] ${msg.code}: ${msg.message}\n` + (hud.textContent || '');
    return;
  }
}

// --- UI actions

applySettingsBtn.addEventListener('click', () => {
  if (!state.isAdmin || !state.settings) return;
  const patch = {
    dimension: Number(dimensionEl.value),
    pointSpeed: Number(pointSpeedEl.value),
    paddleSpeed: Number(paddleSpeedEl.value),
    playAreaHalfSize: Number(playAreaHalfSizeEl.value),
    maxBounceAngleDeg: Number(maxBounceAngleDegEl.value)
  };
  send({ type: 'settings.update', expectedVersion: state.settings.settingsVersion, patch });
});

resetRoomBtn.addEventListener('click', () => {
  if (!state.isAdmin) return;
  send({ type: 'room.reset' });
});

function renderSlots() {
  const room = state.room;
  if (!room) return;
  slotsEl.innerHTML = '';
  const slots = slotIdsForDimension(room.dimension);
  for (const p of slots) {
    const s = room.sides[p];
    if (!s) continue;
    const div = document.createElement('div');
    div.className = 'slot';

    const top = document.createElement('div');
    top.className = 'slotTop';
    top.innerHTML = `<div><b>${p}</b></div><div class="tag ${s.kind}">${s.kind}</div>`;
    div.appendChild(top);

    const who = document.createElement('div');
    const owned = s.displayConnId && s.displayConnId === state.connId;
    who.className = 'small';
    who.innerHTML = `display: <span class="${owned ? '' : 'danger'}">${s.displayConnId ?? '—'}</span> · controller: ${s.controllerConnId ?? '—'}`;
    div.appendChild(who);

    const actions = document.createElement('div');
    actions.className = 'slotActions';

    const claimBtn = document.createElement('button');
    claimBtn.className = 'btn';
    claimBtn.textContent = owned ? 'Release' : 'Claim';
    claimBtn.disabled = s.kind !== 'human' || (!owned && !!s.displayConnId);
    claimBtn.addEventListener('click', () => {
      if (owned) {
        send({ type: 'slot.release' });
        state.claimedSlot = null;
      } else {
        send({ type: 'slot.claim', player: p });
        state.claimedSlot = p;
      }
      renderHeaderBits();
    });
    actions.appendChild(claimBtn);

    const bindBtn = document.createElement('button');
    bindBtn.className = 'btn';
    bindBtn.textContent = 'QR bind';
    bindBtn.disabled = !owned;
    bindBtn.addEventListener('click', () => {
      send({ type: 'bind.request', player: p });
    });
    actions.appendChild(bindBtn);

    div.appendChild(actions);

    const bind = state.bindOffers[p];
    if (bind && owned) {
      const fullUrl = new URL(bind.url, preferredOriginForQr || location.origin).toString();
      const info = document.createElement('div');
      info.className = 'small';
      info.innerHTML = `Scan to bind phone: <a href="${fullUrl}" target="_blank" rel="noreferrer">${fullUrl}</a>`;
      div.appendChild(info);

      const qrWrap = document.createElement('div');
      qrWrap.className = 'qr';
      const qrImg = document.createElement('img');
      qrImg.alt = `QR for ${p}`;
      qrImg.width = 160;
      qrImg.height = 160;
      qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(fullUrl)}`;
      qrWrap.appendChild(qrImg);
      div.appendChild(qrWrap);
    }

    slotsEl.appendChild(div);
  }

  renderHeaderBits();
}

function renderSideConfig() {
  const room = state.room;
  const settings = state.settings;
  if (!room || !settings || !sideConfigEl) return;

  const slots = slotIdsForDimension(room.dimension);

  // IMPORTANT: do not rebuild this UI at snapshot rate, or it will close open dropdowns.
  // We only rebuild when the slot list changes (dimension changes).
  const key = `dim:${room.dimension}`;
  if (key !== sideConfigRenderKey) {
    sideConfigRenderKey = key;
    sideKindSelectBySlot.clear();
    sideConfigEl.innerHTML = '';

    for (const p of slots) {
      const row = document.createElement('div');
      row.className = 'sideConfigRow';

      const label = document.createElement('div');
      label.className = 'small';
      label.innerHTML = `<b>${p}</b>`;

      const sel = document.createElement('select');
      sel.innerHTML = [
        `<option value="human">human</option>`,
        `<option value="ai">ai</option>`,
        `<option value="wall">wall</option>`
      ].join('');
      sel.addEventListener('change', () => {
        if (!state.isAdmin || !state.settings) return;
        send({
          type: 'sideConfig.update',
          expectedVersion: state.settings.settingsVersion,
          sides: { [p]: { kind: sel.value } }
        });
      });

      row.appendChild(label);
      row.appendChild(sel);
      sideConfigEl.appendChild(row);
      sideKindSelectBySlot.set(p, sel);
    }
  }

  // Update values/disabled state in-place.
  for (const p of slots) {
    const s = room.sides?.[p];
    const sel = sideKindSelectBySlot.get(p);
    if (!s || !sel) continue;
    sel.disabled = !state.isAdmin;
    if (document.activeElement !== sel) sel.value = s.kind;
  }
}

function renderHeaderBits() {
  const room = state.room;
  if (!room) return;

  // Determine current claimed slot (from room state, not only local).
  state.claimedSlot = null;
  for (const [p, s] of Object.entries(room.sides)) {
    if (s.displayConnId === state.connId) state.claimedSlot = p;
  }
  claimedEl.textContent = state.claimedSlot ?? '—';
  isAdminEl.textContent = state.connId === room.adminConnId ? 'yes' : 'no';
  state.isAdmin = state.connId === room.adminConnId;
}

function updateHud() {
  const snap = state.lastSnapshot;
  const settings = state.settings?.settings;
  if (!snap || !settings) return;
  hud.textContent = [
    `dimension=${snap.dimension} tick=${snap.tick} settingsVersion=${snap.settingsVersion}`,
    `ball p=[${snap.ball.p.map((x) => x.toFixed(3)).join(', ')}]`,
    `ball v=[${snap.ball.v.map((x) => x.toFixed(3)).join(', ')}]`,
    `scores: ${JSON.stringify(snap.scores || {})}`
  ].join('\n');
}

// --- Input

const keys = { a: false, d: false, w: false, s: false, r: false, f: false };
window.addEventListener('keydown', (e) => {
  if (e.key === 'a' || e.key === 'A') keys.a = true;
  if (e.key === 'd' || e.key === 'D') keys.d = true;
  if (e.key === 'w' || e.key === 'W') keys.w = true;
  if (e.key === 's' || e.key === 'S') keys.s = true;
  if (e.key === 'r' || e.key === 'R') keys.r = true;
  if (e.key === 'f' || e.key === 'F') keys.f = true;
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'a' || e.key === 'A') keys.a = false;
  if (e.key === 'd' || e.key === 'D') keys.d = false;
  if (e.key === 'w' || e.key === 'W') keys.w = false;
  if (e.key === 's' || e.key === 'S') keys.s = false;
  if (e.key === 'r' || e.key === 'R') keys.r = false;
  if (e.key === 'f' || e.key === 'F') keys.f = false;
});

setInterval(() => {
  if (!state.claimedSlot) return;
  const u = (keys.d ? 1 : 0) + (keys.a ? -1 : 0);
  // v is the "second" in-plane axis (Y for most slots), and t is the "third" in-plane axis (Z for 4D slots).
  const v = (keys.w ? 1 : 0) + (keys.s ? -1 : 0);
  const t = (keys.r ? 1 : 0) + (keys.f ? -1 : 0);
  send({ type: 'input.delta', player: state.claimedSlot, axes: { u, v, t } });
}, 50);

// Mouse: send absolute target while dragging.
let dragging = false;
canvas.addEventListener('pointerdown', (e) => {
  if (!state.claimedSlot) return;
  dragging = true;
  canvas.setPointerCapture(e.pointerId);
  sendMouseTarget(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  sendMouseTarget(e);
});
canvas.addEventListener('pointerup', (e) => {
  dragging = false;
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch (_e) {}
});

function sendMouseTarget(e) {
  if (!state.claimedSlot) return;
  const snap = state.lastSnapshot;
  const settings = state.settings?.settings;
  if (!snap || !settings) return;

  const rect = canvas.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

  const H = settings.playAreaHalfSize;

  // Only map 2D clearly; 3D/4D uses a simple XY mapping with v=t=0.
  const worldX = clamp(nx * H, -H, +H);
  const worldY = clamp(ny * H, -H, +H);

  const slot = state.claimedSlot;
  const { axis } = slotToAxisSign(slot);
  const I = inPlaneAxesForSide(axis, snap.dimension);

  const poseWorld = [worldX, worldY, 0];
  const target = { u: 0, v: 0, t: 0 };
  if (I[0] !== undefined) target.u = poseWorld[I[0]];
  if (I[1] !== undefined) target.v = poseWorld[I[1]];
  if (I[2] !== undefined) target.t = 0;

  send({ type: 'input.target', player: slot, target });
}

