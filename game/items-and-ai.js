// Item effects + rival drivers who take a racing line, drift the hairpins,
// use what they pick up, and rubber-band just enough to keep comebacks alive.
import { TRACK_POINTS, TRACK_HALF_WIDTH } from './track.js';
import { rollItem, placeOf } from './race-logic.js';

export function collectItemBox(kart, boxes, karts, now) {
  if (kart.item) return null;
  for (const box of boxes) {
    if (box.taken > now) continue;
    if (Math.hypot(box.x - kart.x, box.y - kart.y) < 30) {
      box.taken = now + 4;                       // respawns after 4 s
      kart.item = rollItem(placeOf(karts, kart), karts.length);
      kart.itemCharges = kart.item.id === 'triple' ? 3 : 1;
      return kart.item;
    }
  }
  return null;
}

export function useItem(kart, karts, mines) {
  if (!kart.item || kart.spin > 0) return null;
  const item = kart.item;
  if (item.id === 'firefly' || item.id === 'triple') kart.boost = Math.max(kart.boost, 1.15);
  else if (item.id === 'bubble') kart.shield = 12;
  else if (item.id === 'confetti') {
    mines.push({
      x: kart.x - Math.cos(kart.heading) * 36,
      y: kart.y - Math.sin(kart.heading) * 36,
      owner: kart, armedAt: kart.raceTime + 0.8,
    });
  } else if (item.id === 'magnet') {
    const ahead = karts.filter((k) => k !== kart && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    if (ahead) {
      const dx = ahead.x - kart.x, dy = ahead.y - kart.y, d = Math.hypot(dx, dy) || 1;
      kart.vx += (dx / d) * 240; kart.vy += (dy / d) * 240;
      kart.boost = Math.max(kart.boost, 0.7);
    } else kart.boost = Math.max(kart.boost, 0.9);
  }
  kart.itemCharges -= 1;
  if (kart.itemCharges <= 0) kart.item = null;
  return item;
}

function angleWrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

// A rival aims at a point up the centreline, offset to its own line,
// brakes for hairpins, drifts when the bend is sharp and fast.
export function aiInput(kart, karts, dt) {
  const n = TRACK_POINTS.length;
  const lookAhead = 9 + Math.floor(Math.hypot(kart.vx, kart.vy) / 26);
  const target = TRACK_POINTS[(kart.trackIndex + lookAhead) % n];
  const after = TRACK_POINTS[(kart.trackIndex + lookAhead + 8) % n];
  const dx = after.x - target.x, dy = after.y - target.y, len = Math.hypot(dx, dy) || 1;
  kart.aiWobble += dt * 0.35;
  const offset = kart.aiOffset + Math.sin(kart.aiWobble) * 16;
  const tx = target.x - (dy / len) * offset, ty = target.y + (dx / len) * offset;
  const desired = Math.atan2(ty - kart.y, tx - kart.x);
  const error = angleWrap(desired - kart.heading);
  const steer = Math.max(-1, Math.min(1, error * 2.4));
  const sharp = Math.abs(error) > 0.85;
  const player = karts.find((k) => k.isPlayer);
  const gap = player ? kart.progress - player.progress : 0;
  const rubberBand = Math.max(0.9, Math.min(1.08, 1 - gap * 0.35));
  const throttle = sharp && Math.hypot(kart.vx, kart.vy) > 205 ? 0.25 : 1;
  return {
    throttle: throttle * kart.skill * rubberBand,
    steer,
    drift: Math.abs(error) > 0.55 && Math.hypot(kart.vx, kart.vy) > 175,
    useItem: Boolean(kart.item) && Math.random() < dt * 0.5,
    offsetLimit: TRACK_HALF_WIDTH - 22,
  };
}
