// Lantern Bay circuit: a closed harbour loop with a pier shortcut.
// Pure data + geometry helpers, shared by the game, the AI and the tests.

export const WORLD = { width: 1600, height: 1000 };
export const TRACK_HALF_WIDTH = 74;
export const TOTAL_LAPS = 3;

// Centreline control points (clockwise from the start/finish straight).
export const CENTERLINE = [
  [300, 780], [520, 820], [780, 800], [1020, 830], [1240, 790],
  [1380, 660], [1330, 500], [1420, 350], [1330, 210], [1120, 160],
  [920, 230], [760, 150], [560, 190], [420, 300], [500, 450],
  [380, 560], [240, 620], [220, 720],
];

// Densify the loop with Catmull-Rom so progress/AI targets are smooth.
export function buildTrackPoints(stepsPerSpan = 14) {
  const pts = [];
  const n = CENTERLINE.length;
  for (let i = 0; i < n; i++) {
    const p0 = CENTERLINE[(i - 1 + n) % n], p1 = CENTERLINE[i];
    const p2 = CENTERLINE[(i + 1) % n], p3 = CENTERLINE[(i + 2) % n];
    for (let s = 0; s < stepsPerSpan; s++) {
      const t = s / stepsPerSpan, t2 = t * t, t3 = t2 * t;
      const cat = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t
        + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push({ x: cat(p0[0], p1[0], p2[0], p3[0]), y: cat(p0[1], p1[1], p2[1], p3[1]) });
    }
  }
  return pts;
}

export const TRACK_POINTS = buildTrackPoints();

// Item boxes sit across the racing line at these centreline fractions.
export const ITEM_BOX_FRACTIONS = [0.10, 0.30, 0.52, 0.74, 0.88];
export function itemBoxPositions() {
  const boxes = [];
  for (const f of ITEM_BOX_FRACTIONS) {
    const i = Math.floor(f * TRACK_POINTS.length) % TRACK_POINTS.length;
    const p = TRACK_POINTS[i], q = TRACK_POINTS[(i + 4) % TRACK_POINTS.length];
    const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
    for (const side of [-42, 0, 42]) {
      boxes.push({ x: p.x - (dy / len) * side, y: p.y + (dx / len) * side, taken: 0 });
    }
  }
  return boxes;
}

// Boost pads on the two straights; the pier shortcut cuts the harbour bend
// (fractions 0.55-0.66) across pale planks — faster, but narrow and slick.
export const BOOST_PAD_FRACTIONS = [0.16, 0.62, 0.86];
export const SHORTCUT = { from: 0.545, to: 0.655, halfWidth: 34 };
export function shortcutSegment() {
  const a = TRACK_POINTS[Math.floor(SHORTCUT.from * TRACK_POINTS.length)];
  const b = TRACK_POINTS[Math.floor(SHORTCUT.to * TRACK_POINTS.length)];
  return { a, b };
}

export function nearestTrackPoint(x, y, hint = -1) {
  const n = TRACK_POINTS.length;
  let best = 0, bestD = Infinity;
  const scan = (i) => {
    const p = TRACK_POINTS[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  };
  if (hint >= 0) { for (let k = -40; k <= 40; k++) scan((hint + k + n) % n); }
  else for (let i = 0; i < n; i++) scan(i);
  return { index: best, distance: Math.sqrt(bestD), point: TRACK_POINTS[best] };
}

export function distanceToSegment(x, y, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(x - (a.x + vx * t), y - (a.y + vy * t));
}

// On tarmac, on the pier shortcut, or off in the harbour grass (slow).
export function surfaceAt(x, y, hint = -1) {
  const near = nearestTrackPoint(x, y, hint);
  if (near.distance <= TRACK_HALF_WIDTH) return { kind: 'tarmac', ...near };
  const { a, b } = shortcutSegment();
  if (distanceToSegment(x, y, a, b) <= SHORTCUT.halfWidth) return { kind: 'pier', ...near };
  return { kind: 'grass', ...near };
}

export function gridSlot(place) {
  // Two columns behind the start line (centreline index 0), best at front.
  const p = TRACK_POINTS[0], q = TRACK_POINTS[6];
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
  const fx = dx / len, fy = dy / len;
  const row = Math.floor(place / 2), col = place % 2 === 0 ? -34 : 34;
  return {
    x: p.x - fx * (46 + row * 58) - fy * col,
    y: p.y - fy * (46 + row * 58) + fx * col,
    heading: Math.atan2(fy, fx),
  };
}
