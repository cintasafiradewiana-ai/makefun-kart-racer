// Lantern Bay Grand Prix — race flow: grid, countdown, 3 laps, items,
// drift mini-turbos, pier shortcut, finish order and podium. Keyboard+mouse.
import { TRACK_POINTS, TOTAL_LAPS, BOOST_PAD_FRACTIONS, gridSlot, itemBoxPositions } from './track.js';
import { makeKart, stepKart, hitKart, bumpKarts } from './kart-physics.js';
import { updateProgress, rankKarts, formatTime, ordinal } from './race-logic.js';
import { collectItemBox, useItem, aiInput } from './items-and-ai.js';
import { drawWorld, VIEW } from './render.js';

const RACERS = [
  ['You', '#ffd60a', '#e63946', true, 1],
  ['Mira', '#ef476f', '#ffd166', false, 1.0],
  ['Bimo', '#06d6a0', '#073b4c', false, 0.985],
  ['Sinta', '#118ab2', '#ffd166', false, 0.97],
  ['Raka', '#9b5de5', '#f1fa8c', false, 0.96],
  ['Laras', '#f15bb5', '#00f5d4', false, 0.945],
  ['Damar', '#00bbf9', '#fee440', false, 0.93],
  ['Nara', '#80ed99', '#22577a', false, 0.915],
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keys = new Set();
let mouse = null, state = null, last = performance.now(), audio = null, muted = false;

function freshRace() {
  const karts = RACERS.map(([name, color, accent, isPlayer, skill], i) => {
    const kart = makeKart({ name, color, accent, isPlayer, skill });
    const slot = gridSlot(i);
    Object.assign(kart, slot);
    kart.aiOffset = (i % 2 === 0 ? -1 : 1) * (14 + i * 3);
    return kart;
  });
  return {
    karts, player: karts[0], boxes: itemBoxPositions(), mines: [],
    boostPads: BOOST_PAD_FRACTIONS.map((f) => {
      const i = Math.floor(f * TRACK_POINTS.length), p = TRACK_POINTS[i], q = TRACK_POINTS[i + 5];
      return { x: p.x, y: p.y, heading: Math.atan2(q.y - p.y, q.x - p.x) };
    }),
    time: 0, raceClock: 0, countdown: 3.6, message: '3', finished: false, paused: false,
  };
}

function beep(freq, dur = 0.12, type = 'sine', gain = 0.05) {
  if (muted) return;
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  const osc = audio.createOscillator(), g = audio.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  osc.connect(g).connect(audio.destination); osc.start(); osc.stop(audio.currentTime + dur);
}

function playerInput() {
  let steer = (keys.has('arrowright') || keys.has('d') ? 1 : 0)
    - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
  if (mouse && steer === 0) {                     // mouse steering
    const p = state.player;
    const want = Math.atan2(mouse.y - VIEW.height / 2, mouse.x - VIEW.width / 2);
    let diff = want - p.heading;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    steer = Math.max(-1, Math.min(1, diff * 1.8));
  }
  return {
    throttle: (keys.has('arrowup') || keys.has('w') || mouse?.down ? 1 : 0)
      - (keys.has('arrowdown') || keys.has('s') ? 1 : 0),
    steer,
    drift: keys.has('shift'),
  };
}

function stepRace(dt) {
  state.time += dt;
  if (state.countdown > 0) {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    state.message = state.countdown > 0 ? String(Math.max(1, after)) : 'GO!';
    if (after !== before) beep(state.countdown > 0 ? 440 : 880, 0.18, 'square');
    if (state.countdown <= -0.7) state.message = '';
    return;
  }
  if (state.message === 'GO!' && state.raceClock > 0.8) state.message = '';
  state.raceClock += dt;
  for (const kart of state.karts) {
    kart.raceTime = state.raceClock;
    if (kart.finishedAt) { stepKart(kart, { throttle: 0.4, steer: 0, drift: false }, dt); continue; }
    const input = kart.isPlayer ? playerInput() : aiInput(kart, state.karts, dt);
    if (!kart.isPlayer && input.useItem) useItem(kart, state.karts, state.mines);
    stepKart(kart, input, dt);
    const beforeLap = kart.lap;
    updateProgress(kart, kart.trackIndex, TRACK_POINTS.length);
    if (kart.lap > beforeLap && kart.isPlayer) {
      state.message = kart.lap > TOTAL_LAPS ? 'FINISH!' : `LAP ${kart.lap}/3`;
      beep(660, 0.2, 'triangle');
    }
    if (kart.lap > TOTAL_LAPS && !kart.finishedAt) kart.finishedAt = state.raceClock;
    for (const pad of state.boostPads) {
      if (Math.hypot(pad.x - kart.x, pad.y - kart.y) < 44) kart.boost = Math.max(kart.boost, 0.8);
    }
    const got = collectItemBox(kart, state.boxes, state.karts, state.time);
    if (got && kart.isPlayer) beep(990, 0.14, 'triangle');
  }
  for (let i = 0; i < state.karts.length; i++)
    for (let j = i + 1; j < state.karts.length; j++) bumpKarts(state.karts[i], state.karts[j]);
  state.mines = state.mines.filter((mine) => {
    if (state.raceClock < mine.armedAt) return true;
    const victim = state.karts.find((k) => k !== mine.owner
      && Math.hypot(k.x - mine.x, k.y - mine.y) < 28);
    if (!victim) return true;
    const result = hitKart(victim);
    if (victim.isPlayer) { state.message = result === 'shield-popped' ? 'BUBBLE POPPED!' : 'SPUN OUT!'; beep(180, 0.3, 'sawtooth'); }
    return false;
  });
  if (state.player.finishedAt && !state.finished) {
    state.finished = true;
    const place = rankKarts(state.karts).indexOf(state.player) + 1;
    state.message = place === 1 ? '🏆 YOU WIN THE LANTERN CUP!' : `FINISHED ${ordinal(place)}`;
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'triangle'), i * 140));
  }
}

function drawPodium() {
  const order = rankKarts(state.karts);
  ctx.fillStyle = 'rgba(8,12,24,.72)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b0'; ctx.font = '900 52px system-ui';
  ctx.fillText('LANTERN BAY GRAND PRIX — RESULTS', VIEW.width / 2, 130);
  ctx.font = '800 28px system-ui';
  order.forEach((k, i) => {
    ctx.fillStyle = k.isPlayer ? '#ffe45e' : '#e8f4f1';
    const best = k.lapTimes.length ? formatTime(Math.min(...k.lapTimes)) : '--:--.-';
    ctx.fillText(`${ordinal(i + 1)}  ${k.name}   ${k.finishedAt ? formatTime(k.finishedAt) : 'racing…'}   best lap ${best}`,
      VIEW.width / 2, 205 + i * 46);
  });
  ctx.fillStyle = '#bfe3d8'; ctx.font = '700 24px system-ui';
  ctx.fillText('Press R to race again — try the pier shortcut on lap 3', VIEW.width / 2, 640);
}

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (!state.paused) stepRace(dt);
  drawWorld(ctx, state);
  if (state.finished) drawPodium();
  if (state.paused) {
    ctx.fillStyle = 'rgba(8,12,24,.6)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 56px system-ui';
    ctx.fillText('PAUSED — P to resume', VIEW.width / 2, VIEW.height / 2);
  }
  requestAnimationFrame(frame);
}

addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  if (key === ' ' || key === 'enter') { const used = useItem(state.player, state.karts, state.mines); if (used) beep(740, 0.15, 'triangle'); }
  if (key === 'r') state = freshRace();
  if (key === 'p') state.paused = !state.paused;
  if (key === 'm') muted = !muted;
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - r.left) * VIEW.width / r.width, y: (e.clientY - r.top) * VIEW.height / r.height, down: mouse?.down };
});
canvas.addEventListener('pointerdown', () => { if (mouse) mouse.down = true; });
addEventListener('pointerup', () => { if (mouse) mouse.down = false; });
canvas.addEventListener('dblclick', () => useItem(state.player, state.karts, state.mines));

state = freshRace();
requestAnimationFrame(frame);
