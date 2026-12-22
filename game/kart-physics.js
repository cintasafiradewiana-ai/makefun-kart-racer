// Arcade kart feel: drift with intent, boost that reads, one clean spin.
import { surfaceAt } from './track.js';

export const TUNING = {
  engine: 300, reverse: 120, maxSpeed: 268, boostSpeed: 368,
  grip: 7.5, driftGrip: 2.1, turnRate: 2.55, driftTurnBonus: 1.45,
  grassDrag: 0.42, pierGrip: 3.4,
};

export function makeKart({ name, color, accent, isPlayer = false, skill = 1 }) {
  return {
    name, color, accent, isPlayer, skill,
    x: 0, y: 0, heading: 0, vx: 0, vy: 0,
    lap: 1, lastFrac: 0, progress: 0, armedLap: false, trackIndex: 0,
    raceTime: 0, lapStart: 0, lapTimes: [], finishedAt: null,
    item: null, itemCharges: 0, shield: 0, boost: 0, spin: 0,
    drifting: 0, driftCharge: 0, surface: 'tarmac', aiOffset: 0, aiWobble: Math.random() * 9,
  };
}

export function speedOf(kart) { return Math.hypot(kart.vx, kart.vy); }

// input: { throttle:-1..1, steer:-1..1, drift:boolean }
export function stepKart(kart, input, dt) {
  const surface = surfaceAt(kart.x, kart.y, kart.trackIndex);
  kart.surface = surface.kind; kart.trackIndex = surface.index;
  if (kart.spin > 0) {
    kart.spin -= dt; kart.heading += dt * 11;
    kart.vx *= Math.exp(-2.6 * dt); kart.vy *= Math.exp(-2.6 * dt);
    kart.x += kart.vx * dt; kart.y += kart.vy * dt;
    return kart;
  }
  const fx = Math.cos(kart.heading), fy = Math.sin(kart.heading);
  const forward = kart.vx * fx + kart.vy * fy;
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && forward > 150;
  kart.drifting = wantDrift ? (input.steer > 0 ? 1 : -1) : 0;
  if (wantDrift) kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
  else if (kart.driftCharge > 0) {           // release: mini-turbo
    if (kart.driftCharge > 0.55) kart.boost = Math.max(kart.boost, 0.45 + kart.driftCharge * 0.45);
    kart.driftCharge = 0;
  }
  const turn = TUNING.turnRate * (wantDrift ? TUNING.driftTurnBonus : 1)
    * Math.min(1, Math.abs(forward) / 120) * (forward < 0 ? -1 : 1);
  kart.heading += input.steer * turn * dt;

  const boosting = kart.boost > 0;
  if (boosting) kart.boost -= dt;
  const cap = boosting ? TUNING.boostSpeed : TUNING.maxSpeed;
  const power = input.throttle > 0 ? TUNING.engine : TUNING.reverse;
  let ax = Math.cos(kart.heading) * input.throttle * power;
  let ay = Math.sin(kart.heading) * input.throttle * power;
  if (boosting) { ax += Math.cos(kart.heading) * 520; ay += Math.sin(kart.heading) * 520; }
  kart.vx += ax * dt; kart.vy += ay * dt;

  // Grip kills sideways slide; drifting and the pier keep more of it.
  const nfx = Math.cos(kart.heading), nfy = Math.sin(kart.heading);
  const fwd = kart.vx * nfx + kart.vy * nfy;
  const side = -kart.vx * nfy + kart.vy * nfx;
  const grip = wantDrift ? TUNING.driftGrip
    : surface.kind === 'pier' ? TUNING.pierGrip : TUNING.grip;
  const keptSide = side * Math.exp(-grip * dt);
  let keptFwd = fwd * Math.exp(-(input.throttle === 0 ? 0.55 : 0.08) * dt);
  if (surface.kind === 'grass' && !boosting) keptFwd *= Math.exp(-1.5 * dt);
  const limit = surface.kind === 'grass' && !boosting ? cap * TUNING.grassDrag + 90 : cap;
  keptFwd = Math.max(-TUNING.reverse, Math.min(limit, keptFwd));
  kart.vx = nfx * keptFwd - nfy * keptSide;
  kart.vy = nfy * keptFwd + nfx * keptSide;
  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.x = Math.max(24, Math.min(1576, kart.x));
  kart.y = Math.max(24, Math.min(976, kart.y));
  return kart;
}

// Exactly one spin per hit; a bubble shield eats the hit instead.
export function hitKart(kart) {
  if (kart.shield > 0) { kart.shield = 0; return 'shield-popped'; }
  if (kart.spin > 0) return 'already-spinning';
  kart.spin = 0.95; kart.boost = 0; kart.driftCharge = 0;
  return 'spun';
}

export function bumpKarts(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d === 0 || d > 34) return false;
  const push = (34 - d) / 2, ux = dx / d, uy = dy / d;
  a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
  const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
  if (rel < 0) { a.vx += ux * rel * 0.6; a.vy += uy * rel * 0.6; b.vx -= ux * rel * 0.6; b.vy -= uy * rel * 0.6; }
  return true;
}
