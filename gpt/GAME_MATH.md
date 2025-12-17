# 2D/3D/4D Pong — Game Model and Math

This document specifies a dimension-agnostic (N-D) model for ball motion, paddle faces, collisions, and scoring.

Related docs:
- [`gpt/ARCHITECTURE.md`](gpt/ARCHITECTURE.md:1)
- [`gpt/PROTOCOL.md`](gpt/PROTOCOL.md:1)

## Coordinate system

Let `N ∈ {2,3,4}` be the dimension.

Play area is an axis-aligned hypercube:
- extents per axis: `[-H, +H]`
- `H = playAreaHalfSize`

Ball state:
- position `p ∈ R^N`
- velocity `v ∈ R^N`

All simulation runs server-side with fixed timestep `dt`.

## Sides, slots, and normals

Each side corresponds to one axis `a` and a sign `s ∈ {-1,+1}`.

- Side plane equation: `p[a] = s * H`
- Outward normal: `n = s * e_a` (where `e_a` is axis basis vector)

### Slot mapping by dimension

#### 2D (N=2), up to 4 slots

| Slot | Side | Axis/sign | Defends line |
|---|---|---|---|
| P1 | -X | a=0, s=-1 | x = -H |
| P2 | +X | a=0, s=+1 | x = +H |
| P3 | -Y | a=1, s=-1 | y = -H |
| P4 | +Y | a=1, s=+1 | y = +H |

Paddle DOF (in-plane): 1 axis.

#### 3D (N=3), up to 6 slots

| Slot | Side | Axis/sign | Defends plane |
|---|---|---|---|
| P1 | -X | a=0, s=-1 | x = -H |
| P2 | +X | a=0, s=+1 | x = +H |
| P3 | -Y | a=1, s=-1 | y = -H |
| P4 | +Y | a=1, s=+1 | y = +H |
| P5 | -Z | a=2, s=-1 | z = -H |
| P6 | +Z | a=2, s=+1 | z = +H |

Paddle DOF (in-plane): 2 axes.

#### 4D (N=4), up to 8 slots

| Slot | Side | Axis/sign | Defends hyperplane |
|---|---|---|---|
| P1 | -X | a=0, s=-1 | x = -H |
| P2 | +X | a=0, s=+1 | x = +H |
| P3 | -Y | a=1, s=-1 | y = -H |
| P4 | +Y | a=1, s=+1 | y = +H |
| P5 | -Z | a=2, s=-1 | z = -H |
| P6 | +Z | a=2, s=+1 | z = +H |
| P7 | -W | a=3, s=-1 | w = -H |
| P8 | +W | a=3, s=+1 | w = +H |

Paddle DOF (in-plane): 3 axes.

## Paddle model

Each side `k` has:
- `kind ∈ {human, ai, wall}`
- Paddle half-sizes `hs ∈ R^(N-1)` (from settings: `paddleHalfSize`)
- Paddle center `c ∈ R^(N-1)` in **side-local in-plane coordinates**

### Side-local coordinates

For a side defined by axis `a`, define the in-plane axis list `I` as all axes except `a`, in increasing order.

Example:
- N=4, side +X has `a=0`, in-plane axes are `[Y,Z,W]`.
- N=3, side -Z has `a=2`, in-plane axes are `[X,Y]`.

Conversion between ball position `p` and side-local in-plane coordinate `q`:
- `q[j] = p[I[j]]` for `j=0..N-2`

Paddle occupies the hyper-rectangle:
- `|q[j] - c[j]| <= hs[j]` for all `j`

### Allowed paddle travel

Clamp paddle center so the paddle stays within bounds:
- For each in-plane axis `j`:
  - `c[j] ∈ [-(H - hs[j]), +(H - hs[j])]`

## Ball integration

Integrate per tick:
- `p ← p + v * dt`

Optionally renormalize speed:
- `|v| ← pointSpeed` (to keep constant speed even after angle tweaks)

## Collision detection and resolution

### When to test a side

After integration, for each axis `a`:
- If `p[a] < -H` then the ball has crossed the `-a` side.
- If `p[a] > +H` then the ball has crossed the `+a` side.

Prefer “continuous-ish” handling to avoid tunneling:
- Compute time-of-impact `tau` along the axis using previous position `p0` and current `p1`.
- Evaluate in-plane coordinates at impact for paddle hit test.

Minimal approach (acceptable for first version):
- Treat as discrete: if crossed, resolve once and clamp `p[a]` back to ±H.

### Wall behavior

If side kind is `wall`:
- Reflect normal component:
  - `v[a] ← -v[a]`
- Clamp position:
  - `p[a] ← s * H`

### Paddle behavior (human or ai)

If side kind is `human` or `ai`:

1) Compute impact in-plane coordinate `q` for that side.
2) Determine hit:
   - `hit = all_j |q[j] - c[j]| <= hs[j]`
3) If hit:
   - Reflect normal component:
     - `v[a] ← -v[a]`
   - Apply “max bounce angle” deflection using offset within paddle.
4) If miss:
   - Score event for that side (see Scoring)
   - Respawn ball

### Bounce angle model (dimension-agnostic)

Goal: allow the paddle to steer the outgoing direction by shifting the ball tangentially based on where it hit.

Let `d = N-1` be the in-plane dimension.

Compute normalized offset vector `o ∈ R^d`:
- `o[j] = clamp((q[j] - c[j]) / hs[j], -1, +1)`

Convert that into a tangential velocity adjustment in world coordinates:
- For each in-plane axis `j` mapping to world axis `I[j]`:
  - `v[I[j]] += k * o[j]`

Where `k` is chosen to respect the maximum bounce angle:
- Let `thetaMax = maxBounceAngleDeg`.
- A simple choice:
  - `k = tan(thetaMax) * |v[a]|`

Finally, renormalize `v` to `pointSpeed`.

Notes:
- This is not a physically exact reflection; it is a controllable arcade response.
- Works in any N because it only needs an in-plane axis set.

## Scoring and rounds

Minimal scoring model:
- Each side slot has an integer score.
- When the ball exits through side `Pk` and that side is `human` or `ai`:
  - increment **all other non-wall active sides** by `+1`.
  - (equivalently: the defender “loses” the rally)

Alternative (simpler bookkeeping):
- Track `misses[Pk] += 1` instead of “points for others”.

Respawn:
- Place ball at origin: `p = 0`.
- Choose direction:
  - Random unit vector in `R^N`, optionally constrained so at least one component points toward a non-wall side.
- Set `|v| = pointSpeed`.

## AI paddle model (limitations settings)

For each AI side:
- Compute target in-plane coordinate from predicted ball impact (project ball onto the side plane).
- Add error: Gaussian noise per axis with `positionErrorStd`.
- Apply reaction delay: use ball state from `reactionDelayMs` ago.
- Apply speed cap: AI paddle moves toward target with max speed = `paddleSpeed * maxSpeedMultiplier`.

## Player-local input to side-local paddle center

The server should interpret inputs from any device in a **player-local** basis `(u,v,t)`.

For each slot, define a mapping from `(u,v,t)` to the side’s in-plane axes `I` (world axes except normal). The simplest is:
- `u` maps to `I[0]`
- `v` maps to `I[1]` if present
- `t` maps to `I[2]` if present

This keeps controls consistent: every player uses the same physical input axes, regardless of which world axis they defend.

