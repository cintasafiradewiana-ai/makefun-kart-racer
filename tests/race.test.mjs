// Node tests: a full AI Grand Prix must finish, laps/items/spin must behave.
import assert from 'node:assert';
import { TRACK_POINTS, TOTAL_LAPS, gridSlot, itemBoxPositions } from '../game/track.js';
import { makeKart, stepKart, hitKart } from '../game/kart-physics.js';
import { updateProgress, rankKarts, rollItem } from '../game/race-logic.js';
import { aiInput, collectItemBox, useItem } from '../game/items-and-ai.js';

const names = ['You', 'Mira', 'Bimo', 'Sinta', 'Raka', 'Laras', 'Damar', 'Nara'];
const karts = names.map((name, i) => {
  const kart = makeKart({ name, color: '#fff', accent: '#000', isPlayer: i === 0, skill: 1 - i * 0.012 });
  Object.assign(kart, gridSlot(i));
  kart.aiOffset = (i % 2 === 0 ? -1 : 1) * (14 + i * 3);
  return kart;
});
const boxes = itemBoxPositions(), mines = [];
let clock = 0, itemsUsed = 0;
const dt = 1 / 30;
while (clock < 420 && !karts.every((k) => k.finishedAt)) {
  clock += dt;
  for (const kart of karts) {
    kart.raceTime = clock;
    if (kart.finishedAt) continue;
    const input = aiInput(kart, karts, dt);
    if (input.useItem && useItem(kart, karts, mines)) itemsUsed++;
    stepKart(kart, input, dt);
    updateProgress(kart, kart.trackIndex, TRACK_POINTS.length);
    if (kart.lap > TOTAL_LAPS && !kart.finishedAt) kart.finishedAt = clock;
    collectItemBox(kart, boxes, karts, clock);
  }
}
assert.ok(karts.every((k) => k.finishedAt), `all 8 karts finish (clock=${clock.toFixed(0)}s)`);
assert.ok(clock < 300, `race finishes in reasonable time (${clock.toFixed(0)}s)`);
assert.ok(itemsUsed >= 3, `items get used (${itemsUsed})`);
const order = rankKarts(karts);
assert.equal(order.length, 8);
console.log(`full race: winner ${order[0].name} in ${order[0].finishedAt.toFixed(1)}s, `
  + `last ${order[7].name} ${order[7].finishedAt.toFixed(1)}s, items used ${itemsUsed}`);

// Lap farming guard: crossing the line without visiting the far side.
const cheat = makeKart({ name: 'Cheat', color: '#fff', accent: '#000' });
cheat.raceTime = 10;
updateProgress(cheat, Math.floor(TRACK_POINTS.length * 0.95), TRACK_POINTS.length);
updateProgress(cheat, 2, TRACK_POINTS.length);
assert.equal(cheat.lap, 1, 'no lap without the far side');

// Roulette: trailers can draw triple fireflies, leaders cannot.
let leaderTriple = 0, trailerTriple = 0;
for (let i = 0; i < 4000; i++) {
  if (rollItem(1, 8).id === 'triple') leaderTriple++;
  if (rollItem(8, 8).id === 'triple') trailerTriple++;
}
assert.equal(leaderTriple, 0); assert.ok(trailerTriple > 200);

// One clean spin; a bubble eats exactly one hit.
const victim = makeKart({ name: 'V', color: '#fff', accent: '#000' });
victim.shield = 5;
assert.equal(hitKart(victim), 'shield-popped'); assert.equal(victim.spin, 0);
assert.equal(hitKart(victim), 'spun'); assert.ok(victim.spin > 0);
assert.equal(hitKart(victim), 'already-spinning');

// Drift release gives a mini-turbo.
const drifter = makeKart({ name: 'D', color: '#fff', accent: '#000' });
drifter.x = 520; drifter.y = 820; drifter.heading = 0; drifter.vx = 260;
for (let i = 0; i < 21; i++) stepKart(drifter, { throttle: 1, steer: 0.6, drift: true }, dt);
stepKart(drifter, { throttle: 1, steer: 0, drift: false }, dt);
assert.ok(drifter.boost > 0, 'drift release boosts');

console.log('race tests passed: full Grand Prix finishes, laps/items/spin/drift hold');
