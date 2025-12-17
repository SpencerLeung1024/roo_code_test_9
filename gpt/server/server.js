/* eslint-disable no-console */

const http = require('http');
const os = require('os');
const path = require('path');

const express = require('express');
const WebSocket = require('ws');

const PORT = Number(process.env.PORT || 5173);

/** @typedef {'display'|'controller'} Role */

/** @typedef {'human'|'ai'|'wall'} SideKind */

/**
 * @typedef {{
 *   dimension: 2|3|4,
 *   pointSpeed: number,
 *   paddleSpeed: number,
 *   playAreaHalfSize: number,
 *   paddleHalfSize: number[],
 *   maxBounceAngleDeg: number,
 *   ai: { positionErrorStd: number, maxSpeedMultiplier: number, reactionDelayMs: number }
 * }} Settings
 */

function nowMs() {
  return Date.now();
}

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function vecLen(v) {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return Math.sqrt(s);
}

function vecScale(v, k) {
  return v.map((x) => x * k);
}

function vecAddInPlace(a, b) {
  for (let i = 0; i < a.length; i++) a[i] += b[i];
}

function vecSub(a, b) {
  return a.map((x, i) => x - b[i]);
}

function normalizeTo(v, targetLen) {
  const len = vecLen(v);
  if (len <= 1e-9) return v;
  const k = targetLen / len;
  for (let i = 0; i < v.length; i++) v[i] *= k;
  return v;
}

function randomUnitVecN(rand, n) {
  // Simple: sample components in [-1,1] until non-zero.
  const v = new Array(n).fill(0);
  while (true) {
    for (let i = 0; i < n; i++) v[i] = rand() * 2 - 1;
    const len = vecLen(v);
    if (len > 1e-6) return vecScale(v, 1 / len);
  }
}

function slotIdsForDimension(dimension) {
  if (dimension === 2) return ['P1', 'P2', 'P3', 'P4'];
  if (dimension === 3) return ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
  return ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];
}

function slotToAxisSign(slot) {
  // From GAME_MATH.md tables.
  // Returns { axis: 0..N-1, sign: -1|+1 }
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

function makeDefaultSettings() {
  /** @type {Settings} */
  return {
    dimension: 2,
    pointSpeed: 0.9,
    paddleSpeed: 1.1,
    playAreaHalfSize: 1.0,
    paddleHalfSize: [0.25, 0.25, 0.25],
    maxBounceAngleDeg: 40,
    ai: {
      positionErrorStd: 0.03,
      maxSpeedMultiplier: 0.75,
      reactionDelayMs: 90
    }
  };
}

function pickHalfSizeForDimension(settings) {
  return settings.paddleHalfSize.slice(0, Math.max(1, settings.dimension - 1));
}

function makeRng(seed) {
  // Deterministic LCG.
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return (s & 0xffffffff) / 0x100000000;
  };
}

function wsSend(ws, msg) {
  try {
    ws.send(JSON.stringify(msg));
  } catch (_e) {
    // ignore
  }
}

function makeError(code, message) {
  return { type: 'error', code, message };
}

function broadcast(room, predicate, msg) {
  for (const c of room.conns.values()) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    if (!predicate(c)) continue;
    wsSend(c.ws, { ...msg, serverTime: nowMs(), roomId: room.roomId });
  }
}

function sendToConn(room, connId, msg) {
  const c = room.conns.get(connId);
  if (!c) return;
  if (c.ws.readyState !== WebSocket.OPEN) return;
  wsSend(c.ws, { ...msg, serverTime: nowMs(), roomId: room.roomId });
}

function computeRoomState(room) {
  const sides = {};
  const slots = slotIdsForDimension(room.settings.dimension);
  for (const p of slots) {
    const s = room.sides[p];
    sides[p] = {
      kind: s.kind,
      displayConnId: s.displayConnId ?? null,
      controllerConnId: s.controllerConnId ?? null
    };
  }
  return {
    type: 'room.state',
    room: {
      roomId: room.roomId,
      adminConnId: room.adminConnId,
      dimension: room.settings.dimension,
      sides
    }
  };
}

function computeSettingsState(room) {
  return {
    type: 'settings.state',
    settingsVersion: room.settingsVersion,
    settings: room.settings
  };
}

function ensureSidesForDimension(room) {
  const slots = slotIdsForDimension(room.settings.dimension);
  // Remove invalid slots
  for (const k of Object.keys(room.sides)) {
    if (!slots.includes(k)) delete room.sides[k];
  }
  // Ensure existing/ defaults
  for (const p of slots) {
    if (!room.sides[p]) {
      /** @type {SideKind} */
      let kind = 'wall';
      if (p === 'P1') kind = 'human';
      else if (p === 'P2') kind = 'ai';
      room.sides[p] = {
        kind,
        displayConnId: null,
        controllerConnId: null,
        // AI memory
        ai: {
          nextReactAtMs: 0,
          desiredCenter: new Array(Math.max(1, room.settings.dimension - 1)).fill(0)
        },
        // paddle center in side-local in-plane coords
        center: new Array(Math.max(1, room.settings.dimension - 1)).fill(0),
        // input state
        input: {
          mode: 'delta',
          axes: { u: 0, v: 0, t: 0 },
          target: { u: 0, v: 0, t: 0 },
          paused: false
        }
      };
    }
  }
  // Resize centers for dimension changes
  for (const p of slots) {
    const s = room.sides[p];
    const want = Math.max(1, room.settings.dimension - 1);
    if (!Array.isArray(s.center)) s.center = [];
    if (s.center.length !== want) {
      const next = new Array(want).fill(0);
      for (let i = 0; i < Math.min(want, s.center.length); i++) next[i] = s.center[i];
      s.center = next;
    }

    if (!s.ai) s.ai = { nextReactAtMs: 0, desiredCenter: new Array(want).fill(0) };
    if (!Array.isArray(s.ai.desiredCenter)) s.ai.desiredCenter = [];
    if (s.ai.desiredCenter.length !== want) {
      const next = new Array(want).fill(0);
      for (let i = 0; i < Math.min(want, s.ai.desiredCenter.length); i++) next[i] = s.ai.desiredCenter[i];
      s.ai.desiredCenter = next;
    }
  }
}

function clampPaddleCenter(room, center) {
  const H = room.settings.playAreaHalfSize;
  const hs = pickHalfSizeForDimension(room.settings);
  const out = center.slice(0);
  for (let j = 0; j < out.length; j++) {
    const bound = H - (hs[j] ?? hs[0] ?? 0.25);
    out[j] = clamp(out[j], -bound, +bound);
  }
  return out;
}

function respawnBall(room) {
  const N = room.settings.dimension;
  room.ball.p = new Array(N).fill(0);
  const u = randomUnitVecN(room.rand, N);
  room.ball.v = vecScale(u, room.settings.pointSpeed);
}

function applyBounce(room, sideAxis, sideSign, inPlaneAxes, hitOffset01) {
  // Reflect normal component
  room.ball.v[sideAxis] = -room.ball.v[sideAxis];

  // Add tangential adjustment based on offset in paddle
  const thetaMax = (room.settings.maxBounceAngleDeg * Math.PI) / 180;
  const k = Math.tan(thetaMax) * Math.abs(room.ball.v[sideAxis]);
  for (let j = 0; j < inPlaneAxes.length; j++) {
    const axis = inPlaneAxes[j];
    room.ball.v[axis] += k * hitOffset01[j];
  }

  // Renormalize
  normalizeTo(room.ball.v, room.settings.pointSpeed);

  // Small push inward to reduce repeated boundary hits
  const H = room.settings.playAreaHalfSize;
  room.ball.p[sideAxis] = sideSign * H;
  room.ball.p[sideAxis] -= sideSign * 1e-4;
}

function stepSimulation(room, dt) {
  const N = room.settings.dimension;
  const H = room.settings.playAreaHalfSize;
  const hs = pickHalfSizeForDimension(room.settings);
  const tNowMs = Number(room.simTimeMs || 0);

  // Move paddles
  const slots = slotIdsForDimension(N);
  for (const p of slots) {
    const side = room.sides[p];
    if (!side) continue;
    if (side.kind === 'wall') continue;

    if (side.kind === 'ai') {
      // Minimal AI: track the ball projection onto the side plane.
      // Includes a small reaction delay and position noise so it isn't perfect.
      const { axis } = slotToAxisSign(p);
      const I = inPlaneAxesForSide(axis, N);

      if (!side.ai) side.ai = { nextReactAtMs: 0, desiredCenter: side.center.slice(0) };

      if (tNowMs >= (side.ai.nextReactAtMs ?? 0)) {
        const target = I.map((a) => room.ball.p[a]);
        for (let j = 0; j < target.length; j++) {
          target[j] += (room.rand() * 2 - 1) * room.settings.ai.positionErrorStd;
        }
        side.ai.desiredCenter = clampPaddleCenter(room, target);
        side.ai.nextReactAtMs =
          tNowMs + clamp(Number(room.settings.ai.reactionDelayMs || 0), 0, 5_000);
      }

      const clamped = clampPaddleCenter(room, side.ai.desiredCenter || side.center);

      // Move with speed cap
      const maxSpeed = room.settings.paddleSpeed * room.settings.ai.maxSpeedMultiplier;
      for (let j = 0; j < side.center.length; j++) {
        const delta = clamped[j] - side.center[j];
        const step = clamp(delta, -maxSpeed * dt, +maxSpeed * dt);
        side.center[j] += step;
      }
      side.center = clampPaddleCenter(room, side.center);
      continue;
    }

    // Human
    if (side.input?.paused) continue;

    if (side.input?.mode === 'target') {
      const target = [side.input.target.u, side.input.target.v, side.input.target.t].slice(0, N - 1);
      side.center = clampPaddleCenter(room, target);
    } else {
      const axes = side.input?.axes || { u: 0, v: 0, t: 0 };
      const delta = [axes.u, axes.v, axes.t].slice(0, N - 1).map((x) => x * room.settings.paddleSpeed * dt);
      vecAddInPlace(side.center, delta);
      side.center = clampPaddleCenter(room, side.center);
    }
  }

  // Integrate ball
  const dp = vecScale(room.ball.v, dt);
  vecAddInPlace(room.ball.p, dp);

  // Handle collisions (discrete)
  for (let axis = 0; axis < N; axis++) {
    if (room.ball.p[axis] < -H || room.ball.p[axis] > +H) {
      const sign = room.ball.p[axis] < -H ? -1 : +1;
      // Map axis/sign to slot
      const slot =
        axis === 0
          ? sign === -1
            ? 'P1'
            : 'P2'
          : axis === 1
            ? sign === -1
              ? 'P3'
              : 'P4'
            : axis === 2
              ? sign === -1
                ? 'P5'
                : 'P6'
              : sign === -1
                ? 'P7'
                : 'P8';

      const side = room.sides[slot];
      if (!side) {
        room.ball.v[axis] = -room.ball.v[axis];
        room.ball.p[axis] = sign * H;
        continue;
      }

      // Compute in-plane coordinate q at the boundary (discrete)
      const I = inPlaneAxesForSide(axis, N);
      const q = I.map((a) => room.ball.p[a]);

      if (side.kind === 'wall') {
        room.ball.v[axis] = -room.ball.v[axis];
        room.ball.p[axis] = sign * H;
        continue;
      }

      // Paddle hit test
      let hit = true;
      const o = new Array(I.length).fill(0);
      for (let j = 0; j < I.length; j++) {
        const half = hs[j] ?? hs[0] ?? 0.25;
        const diff = q[j] - side.center[j];
        if (Math.abs(diff) > half) {
          hit = false;
          break;
        }
        o[j] = clamp(diff / half, -1, +1);
      }

      if (hit) {
        applyBounce(room, axis, sign, I, o);
      } else {
        // Miss: defender "loses" => increment their score counter.
        room.scores[slot] = (room.scores[slot] ?? 0) + 1;
        respawnBall(room);
      }
    }
  }
}

function makeRoom(roomId) {
  const settings = makeDefaultSettings();
  /** @type {any} */
  const room = {
    roomId,
    createdAtMs: nowMs(),
    simTimeMs: 0,
    settings,
    settingsVersion: 1,
    adminConnId: null,
    conns: new Map(),
    sides: {},
    scores: {},
    bindOffers: new Map(), // code -> {player, expiresAtMs}
    nextConnNum: 1,
    tick: 0,
    rand: makeRng(0x12345678),
    ball: {
      p: [0, 0],
      v: [settings.pointSpeed, 0]
    }
  };
  ensureSidesForDimension(room);
  room.rand = makeRng((room.createdAtMs ^ 0x9e3779b9) >>> 0);
  respawnBall(room);
  return room;
}

function assignAdmin(room) {
  // Oldest connected display
  let best = null;
  for (const c of room.conns.values()) {
    if (c.role !== 'display') continue;
    if (!best || c.connectedAtMs < best.connectedAtMs) best = c;
  }
  room.adminConnId = best ? best.connId : null;
}

function slotOwnershipCheck(room, player, conn) {
  const s = room.sides[player];
  if (!s) return false;
  return s.displayConnId === conn.connId || s.controllerConnId === conn.connId;
}

function handleMessage(room, conn, msg) {
  if (!msg || typeof msg.type !== 'string') return;

  const H = room.settings.playAreaHalfSize;

  if (msg.type === 'hello') {
    // Already processed at connection; ignore.
    return;
  }

  if (msg.type === 'settings.update') {
    if (conn.connId !== room.adminConnId) {
      sendToConn(room, conn.connId, makeError('not_admin', 'Only admin may update settings'));
      return;
    }
    if (msg.expectedVersion !== room.settingsVersion) {
      sendToConn(room, conn.connId, makeError('version_conflict', 'Settings version mismatch'));
      sendToConn(room, conn.connId, computeSettingsState(room));
      return;
    }
    const patch = msg.patch || {};
    const next = { ...room.settings, ...patch };
    // Validate and clamp
    next.dimension = [2, 3, 4].includes(next.dimension) ? next.dimension : room.settings.dimension;
    next.pointSpeed = clamp(Number(next.pointSpeed || room.settings.pointSpeed), 0.05, 10);
    next.paddleSpeed = clamp(Number(next.paddleSpeed || room.settings.paddleSpeed), 0.05, 10);
    next.playAreaHalfSize = clamp(Number(next.playAreaHalfSize || room.settings.playAreaHalfSize), 0.2, 10);
    next.maxBounceAngleDeg = clamp(Number(next.maxBounceAngleDeg || room.settings.maxBounceAngleDeg), 0, 80);
    if (patch.paddleHalfSize) {
      const arr = Array.isArray(patch.paddleHalfSize) ? patch.paddleHalfSize : room.settings.paddleHalfSize;
      next.paddleHalfSize = arr.map((x) => clamp(Number(x || 0.25), 0.05, 10));
    }
    if (patch.ai) {
      next.ai = {
        ...room.settings.ai,
        ...patch.ai
      };
    }
    room.settings = next;
    room.settingsVersion += 1;
    ensureSidesForDimension(room);
    // Reset ball if dimension changed
    if (patch.dimension) respawnBall(room);
    broadcast(room, (c) => c.role === 'display', computeSettingsState(room));
    broadcast(room, (c) => c.role === 'display', computeRoomState(room));
    return;
  }

  if (msg.type === 'sideConfig.update') {
    if (conn.connId !== room.adminConnId) {
      sendToConn(room, conn.connId, makeError('not_admin', 'Only admin may update sides'));
      return;
    }
    if (msg.expectedVersion !== room.settingsVersion) {
      sendToConn(room, conn.connId, makeError('version_conflict', 'Settings version mismatch'));
      sendToConn(room, conn.connId, computeSettingsState(room));
      return;
    }
    const slots = slotIdsForDimension(room.settings.dimension);
    const patchSides = msg.sides || {};
    for (const [player, patch] of Object.entries(patchSides)) {
      if (!slots.includes(player)) continue;
      if (!room.sides[player]) continue;
      const kind = patch?.kind;
      if (!['human', 'ai', 'wall'].includes(kind)) continue;

      const prevDisplay = room.sides[player].displayConnId;
      const prevController = room.sides[player].controllerConnId;

      room.sides[player].kind = kind;
      if (kind !== 'human') {
        room.sides[player].displayConnId = null;
        room.sides[player].controllerConnId = null;

        // Clear the conn's slot pointer if we just revoked it.
        if (prevDisplay) {
          const c = room.conns.get(prevDisplay);
          if (c && c.playerSlot === player) c.playerSlot = null;
        }
        if (prevController) {
          const c = room.conns.get(prevController);
          if (c && c.playerSlot === player) c.playerSlot = null;
        }
      }

      if (kind === 'ai') {
        const want = Math.max(1, room.settings.dimension - 1);
        room.sides[player].ai = { nextReactAtMs: room.simTimeMs, desiredCenter: new Array(want).fill(0) };
      }
    }
    room.settingsVersion += 1;
    broadcast(room, (c) => c.role === 'display', computeSettingsState(room));
    broadcast(room, (c) => c.role === 'display', computeRoomState(room));
    return;
  }

  if (msg.type === 'room.reset') {
    if (conn.connId !== room.adminConnId) {
      sendToConn(room, conn.connId, makeError('not_admin', 'Only admin may reset the room'));
      return;
    }
    room.scores = {};
    respawnBall(room);
    return;
  }

  if (msg.type === 'slot.claim') {
    if (conn.role !== 'display') {
      sendToConn(room, conn.connId, makeError('bad_role', 'Only display clients may claim slots'));
      return;
    }
    const player = msg.player;
    const side = room.sides[player];
    if (!side) {
      sendToConn(room, conn.connId, makeError('bad_player', 'Invalid player slot'));
      return;
    }
    if (side.kind !== 'human') {
      sendToConn(room, conn.connId, makeError('not_human', 'Slot is not configured as human'));
      return;
    }
    if (side.displayConnId && side.displayConnId !== conn.connId) {
      sendToConn(room, conn.connId, makeError('slot_taken', 'Slot is already taken'));
      return;
    }
    // Release any other slots owned by this display
    for (const p of slotIdsForDimension(room.settings.dimension)) {
      if (room.sides[p]?.displayConnId === conn.connId) room.sides[p].displayConnId = null;
    }
    side.displayConnId = conn.connId;
    conn.playerSlot = player;

    broadcast(room, (c) => c.role === 'display', computeRoomState(room));
    sendToConn(room, conn.connId, {
      type: 'slot.state',
      player,
      claimed: true,
      displayConnId: side.displayConnId,
      controllerConnId: side.controllerConnId ?? null
    });
    return;
  }

  if (msg.type === 'slot.release') {
    if (conn.role !== 'display') return;
    if (!conn.playerSlot) return;
    const side = room.sides[conn.playerSlot];
    if (side && side.displayConnId === conn.connId) side.displayConnId = null;
    conn.playerSlot = null;
    broadcast(room, (c) => c.role === 'display', computeRoomState(room));
    return;
  }

  if (msg.type === 'bind.request') {
    if (conn.role !== 'display') {
      sendToConn(room, conn.connId, makeError('bad_role', 'Only display clients may request bind offers'));
      return;
    }
    const player = msg.player;
    const side = room.sides[player];
    if (!side || side.kind !== 'human') {
      sendToConn(room, conn.connId, makeError('bad_player', 'Invalid or non-human slot'));
      return;
    }
    if (side.displayConnId !== conn.connId) {
      sendToConn(room, conn.connId, makeError('not_owner', 'You must own the slot to bind a controller'));
      return;
    }
    const bindCode = Math.floor(room.rand() * 36 ** 4)
      .toString(36)
      .toUpperCase()
      .padStart(4, '0')
      .slice(0, 4);
    const expiresInMs = 60_000;
    room.bindOffers.set(bindCode, { player, expiresAtMs: nowMs() + expiresInMs });
    const url = `/controller?room=${encodeURIComponent(room.roomId)}&player=${encodeURIComponent(player)}&code=${encodeURIComponent(
      bindCode
    )}`;
    sendToConn(room, conn.connId, {
      type: 'bind.offer',
      player,
      bind: { bindCode, expiresInMs, url }
    });
    return;
  }

  if (msg.type === 'input.delta') {
    if (conn.role !== 'display') return;
    const player = msg.player;
    if (!slotOwnershipCheck(room, player, conn)) return;
    const side = room.sides[player];
    if (!side || side.kind !== 'human') return;
    const axes = msg.axes || {};
    side.input.mode = 'delta';
    side.input.axes = {
      u: clamp(Number(axes.u || 0), -1, +1),
      v: clamp(Number(axes.v || 0), -1, +1),
      t: clamp(Number(axes.t || 0), -1, +1)
    };
    return;
  }

  if (msg.type === 'input.target') {
    if (conn.role !== 'display') return;
    const player = msg.player;
    if (!slotOwnershipCheck(room, player, conn)) return;
    const side = room.sides[player];
    if (!side || side.kind !== 'human') return;
    const target = msg.target || {};
    side.input.mode = 'target';
    side.input.target = {
      u: clamp(Number(target.u || 0), -H, +H),
      v: clamp(Number(target.v || 0), -H, +H),
      t: clamp(Number(target.t || 0), -H, +H)
    };
    return;
  }

  if (msg.type === 'controller.pose') {
    if (conn.role !== 'controller') return;
    const player = msg.player;
    if (!slotOwnershipCheck(room, player, conn)) return;
    const side = room.sides[player];
    if (!side || side.kind !== 'human') return;
    const pose = msg.pose || {};
    side.input.mode = 'target';
    side.input.paused = !!msg.paused;
    side.input.target = {
      u: clamp(Number(pose.u || 0), -H, +H),
      v: clamp(Number(pose.v || 0), -H, +H),
      t: clamp(Number(pose.t || 0), -H, +H)
    };
    return;
  }
}

// --- HTTP + WS server

const app = express();

function getLanIpv4Candidates() {
  const nets = os.networkInterfaces();
  /** @type {string[]} */
  const ips = [];
  for (const name of Object.keys(nets)) {
    const list = nets[name] || [];
    for (const n of list) {
      if (!n) continue;
      if (n.family !== 'IPv4') continue;
      if (n.internal) continue;
      ips.push(n.address);
    }
  }
  // De-dupe deterministically
  return Array.from(new Set(ips)).sort();
}

app.use(express.static(path.join(__dirname, '..', 'public')));

// Helps the display client generate QR codes that are reachable from phones.
app.get('/hostinfo', (_req, res) => {
  res.json({
    port: PORT,
    lanIpv4: getLanIpv4Candidates()
  });
});

// Friendly aliases matching LAYOUT_AND_RUN.md
app.get('/controller', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'phone.html'));
});

app.get('/room/:roomId', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

const server = http.createServer(app);
const wss = new WebSocket.Server({ noServer: true });

/** Single-room implementation (roomId is still carried in protocol for future extension). */
const ROOM_ID = 'main';
const room = makeRoom(ROOM_ID);

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname !== '/ws') {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req);
  });
});

wss.on('connection', (ws) => {
  /** @type {any} */
  const conn = {
    ws,
    connId: `c_${room.nextConnNum++}`,
    role: /** @type {Role} */ ('display'),
    playerSlot: null,
    connectedAtMs: nowMs()
  };
  room.conns.set(conn.connId, conn);

  let helloReceived = false;
  const helloTimeout = setTimeout(() => {
    if (!helloReceived) {
      wsSend(ws, makeError('missing_hello', 'Expected hello message')); 
      try {
        ws.close();
      } catch (_e) {}
    }
  }, 3000);

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(String(data));
    } catch (_e) {
      wsSend(ws, makeError('bad_json', 'Could not parse JSON'));
      return;
    }

    if (!helloReceived) {
      if (msg?.type !== 'hello') {
        wsSend(ws, makeError('missing_hello', 'First message must be hello'));
        return;
      }
      helloReceived = true;
      clearTimeout(helloTimeout);

      conn.role = msg.role === 'controller' ? 'controller' : 'display';

      // Admin assignment: first display client gets admin lease.
      if (conn.role === 'display' && !room.adminConnId) {
        room.adminConnId = conn.connId;
      }

      // Handle controller bind
      if (conn.role === 'controller') {
        const bind = msg.bind || {};
        const player = bind.player;
        const code = String(bind.bindCode || '');
        const offer = room.bindOffers.get(code);
        if (!player || !offer || offer.player !== player || offer.expiresAtMs < nowMs()) {
          wsSend(ws, makeError('bad_bind', 'Invalid or expired bind code'));
        } else {
          room.bindOffers.delete(code);
          const side = room.sides[player];
          if (side && side.kind === 'human') {
            side.controllerConnId = conn.connId;
            conn.playerSlot = player;
          }
        }
      }

      // Welcome + initial state
      wsSend(ws, {
        type: 'welcome',
        connId: conn.connId,
        roomId: room.roomId,
        role: conn.role,
        isAdmin: conn.connId === room.adminConnId,
        settingsVersion: room.settingsVersion,
        serverTime: nowMs()
      });

      if (conn.role === 'display') {
        wsSend(ws, { ...computeRoomState(room), serverTime: nowMs(), roomId: room.roomId });
        wsSend(ws, { ...computeSettingsState(room), serverTime: nowMs(), roomId: room.roomId });
      }

      // Notify displays if roster/binds changed
      broadcast(room, (c) => c.role === 'display', computeRoomState(room));
      return;
    }

    handleMessage(room, conn, msg);
  });

  ws.on('close', () => {
    clearTimeout(helloTimeout);
    room.conns.delete(conn.connId);

    // Release slot ownerships
    for (const p of Object.keys(room.sides)) {
      const s = room.sides[p];
      if (s.displayConnId === conn.connId) s.displayConnId = null;
      if (s.controllerConnId === conn.connId) s.controllerConnId = null;
    }

    if (room.adminConnId === conn.connId) {
      assignAdmin(room);
    }
    broadcast(room, (c) => c.role === 'display', computeRoomState(room));
  });
});

// Fixed simulation tick; broadcast snapshots to displays.
const SIM_DT = 1 / 60;
const SNAPSHOT_HZ = 30;
const SNAPSHOT_EVERY_N_TICKS = Math.max(1, Math.round(60 / SNAPSHOT_HZ));

setInterval(() => {
  room.tick += 1;
  room.simTimeMs += SIM_DT * 1000;
  stepSimulation(room, SIM_DT);

  if (room.tick % SNAPSHOT_EVERY_N_TICKS !== 0) return;

  const N = room.settings.dimension;
  const hs = pickHalfSizeForDimension(room.settings);
  const paddles = {};
  for (const p of slotIdsForDimension(N)) {
    const s = room.sides[p];
    if (!s) continue;
    paddles[p] = { center: s.center.slice(0), halfSize: hs.slice(0, Math.max(1, N - 1)) };
  }

  const sides = {};
  for (const p of slotIdsForDimension(N)) {
    const s = room.sides[p];
    if (!s) continue;
    sides[p] = {
      kind: s.kind,
      displayConnId: s.displayConnId ?? null,
      controllerConnId: s.controllerConnId ?? null
    };
  }
  const snapshot = {
    type: 'state.snapshot',
    tick: room.tick,
    dimension: N,
    ball: { p: room.ball.p.slice(0), v: room.ball.v.slice(0) },
    paddles,
    sides,
    scores: room.scores,
    settingsVersion: room.settingsVersion
  };
  broadcast(room, (c) => c.role === 'display', snapshot);
}, Math.round(SIM_DT * 1000));

server.listen(PORT, () => {
  console.log(`[server] http://localhost:${PORT}`);
  console.log(`[server] ws://localhost:${PORT}/ws`);
});

