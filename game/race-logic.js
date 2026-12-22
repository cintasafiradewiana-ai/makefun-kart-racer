// Pure race rules: progress, laps, positions, item roulette, finish order.
// No DOM here, so Node tests can simulate a whole Grand Prix.

export const ITEMS = [
  { id: 'firefly', name: 'Firefly Boost', blurb: 'A jar of fireflies shoves you forward.' },
  { id: 'bubble', name: 'Bubble Shield', blurb: 'One hit pops the bubble, not you.' },
  { id: 'confetti', name: 'Confetti Mine', blurb: 'Dropped behind; spins whoever touches it.' },
  { id: 'magnet', name: 'Lantern Magnet', blurb: 'Pulls you toward the kart ahead.' },
  { id: 'triple', name: 'Triple Fireflies', blurb: 'Three boosts, fired one at a time.' },
];

// Comeback-weighted roulette: leaders get defence, trailers get speed.
export function rollItem(place, fieldSize, rand = Math.random) {
  const behind = fieldSize <= 1 ? 0 : (place - 1) / (fieldSize - 1);
  const weights = [
    2 + behind * 7,          // firefly
    6 - behind * 4,          // bubble
    4,                       // confetti
    1 + behind * 5,          // magnet
    behind * behind * 6,     // triple (only when really behind)
  ];
  let total = weights.reduce((a, b) => a + b, 0), pick = rand() * total;
  for (let i = 0; i < ITEMS.length; i++) { pick -= weights[i]; if (pick <= 0) return ITEMS[i]; }
  return ITEMS[0];
}

// Progress in "track lengths": lap + fraction around the centreline.
// Crossing the line only counts after the kart has visited the far side,
// so wiggling over start/finish cannot farm laps.
export function updateProgress(kart, index, trackLength) {
  const frac = index / trackLength;
  if (frac > 0.4 && frac < 0.75) kart.armedLap = true;
  if (kart.armedLap && kart.lastFrac > 0.85 && frac < 0.15) {
    kart.lap += 1; kart.armedLap = false;
    kart.lapTimes.push(kart.raceTime - kart.lapStart); kart.lapStart = kart.raceTime;
  }
  kart.lastFrac = frac;
  kart.progress = (kart.lap - 1) + frac;
  return kart.progress;
}

export function rankKarts(karts) {
  return [...karts].sort((a, b) => {
    if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
    if (a.finishedAt) return -1;
    if (b.finishedAt) return 1;
    return b.progress - a.progress;
  });
}

export function placeOf(karts, kart) {
  return rankKarts(karts).indexOf(kart) + 1;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(place) {
  return place + (['th', 'st', 'nd', 'rd'][place % 10 <= 3 && Math.floor(place % 100 / 10) !== 1 ? place % 10 : 0] || 'th');
}
