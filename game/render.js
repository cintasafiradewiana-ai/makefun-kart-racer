// Canvas rendering: dusk harbour, lanterns, distinct karts, readable HUD.
// The camera follows the player; the whole circuit fits the minimap.
import { TRACK_POINTS, TRACK_HALF_WIDTH, itemBoxPositions, shortcutSegment } from './track.js';
import { formatTime, ordinal, rankKarts } from './race-logic.js';

export const VIEW = { width: 1280, height: 800 };

export function drawWorld(ctx, state) {
  const cam = cameraFor(state);
  ctx.save();
  ctx.translate(VIEW.width / 2 - cam.x, VIEW.height / 2 - cam.y);
  drawHarbour(ctx); drawTrack(ctx); drawPierShortcut(ctx);
  drawBoostPads(ctx, state); drawItemBoxes(ctx, state);
  drawMines(ctx, state);
  for (const kart of [...state.karts].sort((a, b) => a.y - b.y)) drawKart(ctx, kart, state.time);
  ctx.restore();
  drawHud(ctx, state);
}

function cameraFor(state) {
  const p = state.player;
  return {
    x: Math.max(640, Math.min(960, p.x + p.vx * 0.35)),
    y: Math.max(400, Math.min(600, p.y + p.vy * 0.35)),
  };
}

function drawHarbour(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 1000);
  sky.addColorStop(0, '#1d2b53'); sky.addColorStop(0.55, '#274156'); sky.addColorStop(1, '#173a3a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1600, 1000);
  ctx.fillStyle = '#0e4d64';                       // harbour water, east
  ctx.beginPath(); ctx.moveTo(1180, 0); ctx.lineTo(1600, 0); ctx.lineTo(1600, 1000);
  ctx.lineTo(1260, 1000); ctx.quadraticCurveTo(1120, 520, 1180, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,140,.5)';
  for (let i = 0; i < 46; i++) {                   // lantern reflections
    const x = 1210 + ((i * 173) % 350), y = (i * 211) % 980;
    ctx.fillRect(x, y, 26, 3);
  }
  ctx.fillStyle = '#20513c';                       // infield grass
  ctx.beginPath(); ctx.ellipse(760, 500, 560, 330, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 90; i++) {                   // pine trees
    const x = 180 + ((i * 337) % 1120), y = 90 + ((i * 191) % 820);
    if (TRACK_POINTS.some((p, j) => j % 6 === 0 && Math.hypot(p.x - x, p.y - y) < 105)) continue;
    ctx.fillStyle = '#123524'; ctx.beginPath();
    ctx.moveTo(x, y - 26); ctx.lineTo(x - 15, y + 14); ctx.lineTo(x + 15, y + 14); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x, y - 4, 3, 0, 7); ctx.fill();
  }
}

function ribbon(ctx, width, style) {
  ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  TRACK_POINTS.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath(); ctx.stroke();
}

function drawTrack(ctx) {
  ribbon(ctx, TRACK_HALF_WIDTH * 2 + 22, '#f4f1e6');          // kerb edge
  ribbon(ctx, TRACK_HALF_WIDTH * 2 + 10, '#c8402e');
  ribbon(ctx, TRACK_HALF_WIDTH * 2, '#3c4450');                // tarmac
  ctx.setLineDash([26, 30]); ribbon(ctx, 5, 'rgba(255,240,200,.75)'); ctx.setLineDash([]);
  const s = TRACK_POINTS[0], q = TRACK_POINTS[6];
  const ang = Math.atan2(q.y - s.y, q.x - s.x);
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(ang);       // start/finish chequers
  for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14181f' : '#ffffff';
    ctx.fillRect(-14 + c * 10, -TRACK_HALF_WIDTH + r * (TRACK_HALF_WIDTH * 2 / 8),
      10, TRACK_HALF_WIDTH * 2 / 8);
  }
  ctx.restore();
  ctx.font = '700 30px system-ui'; ctx.fillStyle = '#ffe9b0'; ctx.textAlign = 'center';
  ctx.fillText('LANTERN BAY', 760, 505);
  ctx.font = '600 19px system-ui'; ctx.fillStyle = '#bfe3d8';
  ctx.fillText('pier shortcut → narrow, slick, worth it', 1010, 470);
}

function drawPierShortcut(ctx) {
  const { a, b } = shortcutSegment();
  ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 66; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = '#a87f52'; ctx.lineWidth = 54;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(70,45,25,.55)'; ctx.lineWidth = 3;
  for (let t = 0.04; t < 1; t += 0.07) {
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x + 26, y); ctx.stroke();
  }
}

function drawBoostPads(ctx, state) {
  for (const pad of state.boostPads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.heading);
    ctx.fillStyle = '#ffb703';
    for (const off of [-16, 6]) {
      ctx.beginPath(); ctx.moveTo(off, -26); ctx.lineTo(off + 22, 0); ctx.lineTo(off, 26);
      ctx.lineTo(off + 8, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawItemBoxes(ctx, state) {
  for (const box of state.boxes) {
    if (box.taken > state.time) continue;
    const bob = Math.sin(state.time * 3 + box.x) * 3;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(state.time * 1.4);
    ctx.fillStyle = '#ff5d8f'; ctx.fillRect(-15, -15, 30, 30);
    ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 3; ctx.strokeRect(-15, -15, 30, 30);
    ctx.fillStyle = '#fff'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 8); ctx.restore();
  }
}

function drawMines(ctx, state) {
  for (const mine of state.mines) {
    ctx.fillStyle = '#f72585'; ctx.beginPath(); ctx.arc(mine.x, mine.y, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('✦', mine.x, mine.y + 5);
  }
}

export function drawKart(ctx, kart, time) {
  ctx.save(); ctx.translate(kart.x, kart.y); ctx.rotate(kart.heading);
  if (kart.boost > 0) {                            // firefly boost flames
    ctx.fillStyle = 'rgba(255,183,3,.85)';
    ctx.beginPath(); ctx.moveTo(-24, -9); ctx.lineTo(-52 - Math.sin(time * 40) * 8, 0);
    ctx.lineTo(-24, 9); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(2, 6, 26, 16, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#161a20';                       // wheels
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -17], [-16, 17]]) ctx.fillRect(wx - 7, wy - 5, 14, 10);
  ctx.fillStyle = kart.color;                      // body
  ctx.beginPath(); ctx.roundRect(-24, -15, 48, 30, 10); ctx.fill();
  ctx.fillStyle = kart.accent; ctx.beginPath(); ctx.roundRect(6, -11, 18, 22, 7); ctx.fill();
  ctx.fillStyle = '#ffe0bd'; ctx.beginPath(); ctx.arc(-4, 0, 9, 0, 7); ctx.fill();  // driver
  ctx.fillStyle = kart.accent; ctx.beginPath(); ctx.arc(-4, 0, 9, Math.PI * 0.9, Math.PI * 1.9); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(20, -3, 5, 6);          // headlamp
  ctx.restore();
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(140,230,255,.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 34, 0, 7); ctx.stroke();
  }
  if (kart.isPlayer) {
    ctx.fillStyle = '#ffe45e'; ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 34); ctx.lineTo(kart.x - 9, kart.y - 48); ctx.lineTo(kart.x + 9, kart.y - 48);
    ctx.fill();
  }
  ctx.font = '700 13px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 3;
  ctx.strokeText(kart.name, kart.x, kart.y - 26); ctx.fillText(kart.name, kart.x, kart.y - 26);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,16,28,.78)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,176,.5)'; ctx.lineWidth = 2; ctx.stroke();
}

function drawHud(ctx, state) {
  const p = state.player, place = rankKarts(state.karts).indexOf(p) + 1;
  panel(ctx, 18, 16, 300, 96);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffe9b0'; ctx.font = '900 44px system-ui';
  ctx.fillText(`${ordinal(place)}`, 36, 68);
  ctx.fillStyle = '#fff'; ctx.font = '800 25px system-ui';
  ctx.fillText(`LAP ${Math.min(p.lap, 3)}/3`, 140, 52);
  ctx.font = '600 19px system-ui'; ctx.fillStyle = '#bfe3d8';
  ctx.fillText(formatTime(state.raceClock), 140, 82);
  panel(ctx, VIEW.width - 268, 16, 250, 96);        // item slot
  ctx.fillStyle = '#ff8fab'; ctx.font = '800 17px system-ui'; ctx.fillText('ITEM  [SPACE]', VIEW.width - 248, 44);
  ctx.fillStyle = '#fff'; ctx.font = '900 26px system-ui';
  ctx.fillText(p.item ? `${p.item.name}${p.itemCharges > 1 ? ' ×' + p.itemCharges : ''}` : 'drive through ?',
    VIEW.width - 248, 82);
  panel(ctx, 18, VIEW.height - 212, 218, 194);      // standings
  ctx.fillStyle = '#ffe9b0'; ctx.font = '800 17px system-ui'; ctx.fillText('STANDINGS', 36, VIEW.height - 186);
  ctx.font = '700 17px system-ui';
  rankKarts(state.karts).forEach((k, i) => {
    ctx.fillStyle = k.isPlayer ? '#ffe45e' : '#e8f4f1';
    ctx.fillText(`${i + 1}. ${k.name}`, 36, VIEW.height - 164 + i * 19);
  });
  drawMinimap(ctx, state);
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '600 16px system-ui';
  ctx.fillText('WASD / arrows drive · SHIFT drift (release = mini-turbo) · SPACE item · mouse steers · P pause · R restart',
    VIEW.width / 2, VIEW.height - 14);
  if (state.message) {
    ctx.font = '900 54px system-ui'; ctx.fillStyle = '#ffe45e';
    ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 8;
    ctx.strokeText(state.message, VIEW.width / 2, 190); ctx.fillText(state.message, VIEW.width / 2, 190);
  }
}

function drawMinimap(ctx, state) {
  const x0 = VIEW.width - 252, y0 = VIEW.height - 196, w = 234, h = 146;
  panel(ctx, x0, y0, w, h);
  const sx = (x) => x0 + 10 + (x / 1600) * (w - 20), sy = (y) => y0 + 10 + (y / 1000) * (h - 20);
  ctx.strokeStyle = '#8ecae6'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.beginPath();
  TRACK_POINTS.forEach((p, i) => i === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y)));
  ctx.closePath(); ctx.stroke();
  for (const k of state.karts) {
    ctx.fillStyle = k.isPlayer ? '#ffe45e' : k.color;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 6 : 4.5, 0, 7); ctx.fill();
  }
}
