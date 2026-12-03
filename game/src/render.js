// Ember Ridge Grand Prix — all drawing: the circuit, the cars, the HUD
// and the screens. Everything is drawn on one canvas with plain shapes,
// so the game needs no image files at all.
import { CONFIG } from './config.js';
import { createRng } from './random.js';

const GRASS_A = '#3f7a34';
const GRASS_B = '#386e2e';
const ASPHALT = '#3a3d42';
const ASPHALT_EDGE = '#2c2f33';
const CURB_RED = '#d64545';
const CURB_WHITE = '#f2ede4';

// Scenery is scattered once, from a fixed seed, so every run paints the
// same trees, tyre stacks and crowd dots.
export function buildScenery(track, seed) {
  const rng = createRng(seed);
  const trees = [];
  const stacks = [];
  const dots = [];
  const { minX, minY, maxX, maxY } = track.bounds;
  let guard = 0;
  while (trees.length < 90 && guard < 4000) {
    guard += 1;
    const x = minX - 60 + rng() * (maxX - minX + 120);
    const y = minY - 60 + rng() * (maxY - minY + 120);
    const near = track.nearest(x, y, null);
    if (near.dist < track.runoff + 12) continue;
    trees.push({ x, y, r: 5 + rng() * 7, shade: rng() });
  }
  guard = 0;
  while (stacks.length < 26 && guard < 4000) {
    guard += 1;
    const s = track.samples[Math.floor(rng() * track.count)];
    const side = rng() > 0.5 ? 1 : -1;
    const off = track.halfWidth + 4 + rng() * 5;
    const x = s.x + -Math.sin(s.angle) * off * side;
    const y = s.y + Math.cos(s.angle) * off * side;
    stacks.push({ x, y, n: 2 + Math.floor(rng() * 3) });
  }
  for (let i = 0; i < 260; i += 1) {
    dots.push({ x: -64 + rng() * 128, y: -11 + rng() * 22, c: rng() });
  }
  return { trees, stacks, dots };
}

function drawTrackShape(ctx, track, fill, width) {
  const s = track.samples;
  ctx.beginPath();
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawCurbs(ctx, track) {
  const s = track.samples;
  for (let i = 0; i < s.length; i += 8) {
    if (Math.abs(s[i].curv) < 0.0016) continue;
    const a = s[i];
    const b = s[(i + 8) % s.length];
    const nx = -Math.sin(a.angle);
    const ny = Math.cos(a.angle);
    const side = a.curv > 0 ? 1 : -1;
    const cx = a.x + nx * track.halfWidth * side;
    const cy = a.y + ny * track.halfWidth * side;
    const dx = b.x + -Math.sin(b.angle) * track.halfWidth * side - cx;
    const dy = b.y + Math.cos(b.angle) * track.halfWidth * side - cy;
    ctx.strokeStyle = Math.floor(i / 8) % 2 === 0 ? CURB_RED : CURB_WHITE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.stroke();
  }
}

function drawStartLine(ctx, track) {
  const s = track.samples[0];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  const tx = Math.cos(s.angle);
  const ty = Math.sin(s.angle);
  const cell = 3.5;
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const dark = (row + col) % 2 === 0;
      ctx.fillStyle = dark ? '#111111' : '#f5f2ea';
      const cx = s.x + nx * (-track.halfWidth + col * cell + cell / 2) + tx * row * cell;
      const cy = s.y + ny * (-track.halfWidth + col * cell + cell / 2) + ty * row * cell;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.angle);
      ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
      ctx.restore();
    }
  }
}

function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  const len = car.body === 'hatch' ? 9.5 : car.body === 'coupe' ? 10.5 : 11;
  const wid = car.body === 'hatch' ? 5.4 : 5;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0.6, 0.8, len * 0.62, wid * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels (front pair steers visibly).
  ctx.fillStyle = '#141414';
  const steer = car.steerVis * 0.4;
  for (const [wx, wy, st] of [
    [len * 0.32, -wid / 2 - 0.4, steer],
    [len * 0.32, wid / 2 + 0.4, steer],
    [-len * 0.32, -wid / 2 - 0.4, 0],
    [-len * 0.32, wid / 2 + 0.4, 0],
  ]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(st);
    ctx.fillRect(-1.6, -1.1, 3.2, 2.2);
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = car.colour;
  roundRect(ctx, -len / 2, -wid / 2, len, wid, 1.8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, -len / 2, -wid / 2, len, wid * 0.32, 1.4);
  ctx.fill();
  // Nose stripe and number roundel.
  ctx.fillStyle = car.accent;
  ctx.fillRect(len * 0.1, -0.9, len * 0.28, 1.8);
  // Windshield, roof, rear window.
  ctx.fillStyle = '#1c2733';
  roundRect(ctx, len * 0.08, -wid * 0.36, len * 0.2, wid * 0.72, 0.8);
  ctx.fill();
  ctx.fillStyle = car.colour;
  ctx.globalAlpha = 0.85;
  roundRect(ctx, -len * 0.16, -wid * 0.34, len * 0.2, wid * 0.68, 0.8);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Rear wing.
  ctx.fillStyle = '#20242a';
  ctx.fillRect(-len / 2 - 0.7, -wid / 2 - 0.5, 1.4, wid + 1);
  // Headlights.
  ctx.fillStyle = '#fff8c9';
  ctx.fillRect(len / 2 - 0.4, -wid / 2 + 0.7, 0.8, 1.2);
  ctx.fillRect(len / 2 - 0.4, wid / 2 - 1.9, 0.8, 1.2);
  ctx.restore();
  // Player marker: a small chevron above the player's car.
  if (car.index === CONFIG.playerIndex) {
    const bob = Math.sin(time * 4) * 1.2;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(car.x, car.y - 12 + bob);
    ctx.lineTo(car.x - 4, car.y - 18 + bob);
    ctx.lineTo(car.x + 4, car.y - 18 + bob);
    ctx.closePath();
    ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWorld(ctx, state) {
  const { track, scenery, camera } = state;
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  // Grass with mow stripes.
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(camera.x - W, camera.y - H, W * 2, H * 2);
  ctx.fillStyle = GRASS_B;
  const stripe = 46;
  const top = camera.y - H;
  const startStripe = Math.floor(top / stripe) * stripe;
  for (let y = startStripe; y < camera.y + H; y += stripe * 2) {
    ctx.fillRect(camera.x - W, y, W * 2, stripe);
  }
  // Runoff, then asphalt, then edge lines.
  drawTrackShape(ctx, track, '#7a6a4f', (track.halfWidth + track.runoff) * 2);
  drawTrackShape(ctx, track, ASPHALT, track.halfWidth * 2);
  drawTrackShape(ctx, track, ASPHALT_EDGE, track.halfWidth * 2 + 1.5);
  drawTrackShape(ctx, track, ASPHALT, track.halfWidth * 2 - 1.5);
  // Centre dashes.
  ctx.strokeStyle = 'rgba(240,238,225,0.5)';
  ctx.lineWidth = 0.9;
  ctx.setLineDash([7, 9]);
  drawTrackShape(ctx, track, 'rgba(240,238,225,0.5)', 0.9);
  ctx.setLineDash([]);
  drawCurbs(ctx, track);
  drawStartLine(ctx, track);
  // Tyre stacks.
  for (const st of scenery.stacks) {
    for (let i = 0; i < st.n; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#22262b' : '#e8e4da';
      ctx.beginPath();
      ctx.arc(st.x + i * 1.2, st.y + i * 0.9, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3f45';
      ctx.beginPath();
      ctx.arc(st.x + i * 1.2, st.y + i * 0.9, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Trees with soft shadows.
  for (const t of scenery.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(t.x + 1.5, t.y + 2, t.r, t.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.shade > 0.5 ? '#2c6b24' : '#357a2a';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grandstand beside the start straight.
  const s0 = track.samples[0];
  const gx = s0.x + -Math.sin(s0.angle) * -34;
  const gy = s0.y + Math.cos(s0.angle) * -34;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(s0.angle);
  ctx.fillStyle = '#5b6068';
  ctx.fillRect(-70, -14, 140, 28);
  for (const d of scenery.dots) {
    ctx.fillStyle = d.c > 0.66 ? '#ffd166' : d.c > 0.33 ? '#f2ede4' : '#7fb3d5';
    ctx.fillRect(d.x, d.y, 2.4, 2.4);
  }
  ctx.fillStyle = '#e63946';
  ctx.fillRect(-70, -14, 140, 5);
  ctx.fillStyle = '#f2ede4';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER RIDGE', 0, -18);
  ctx.fillText('GRANDSTAND', 0, 24);
  ctx.restore();
  // Skid marks, then smoke, then cars.
  for (const mark of state.skids) {
    ctx.strokeStyle = `rgba(20,20,22,${mark.life * 0.55})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }
  for (const puff of state.smoke) {
    ctx.fillStyle = `rgba(235,235,230,${puff.life * 0.32})`;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
    ctx.fill();
  }
  const order = [...state.cars].sort((a, b) => a.y - b.y);
  for (const car of order) drawCar(ctx, car, state.time);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,14,18,0.72)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function formatTime(t) {
  if (!t || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t - Math.floor(t)) * 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function drawHUD(ctx, state) {
  const W = CONFIG.canvasWidth;
  const player = state.cars[CONFIG.playerIndex];
  const kmh = Math.round(Math.abs(player.speed) * CONFIG.kmhFactor);
  // Top-left: lap and position.
  panel(ctx, 16, 14, 250, 86);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 34, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${Math.min(player.lap, CONFIG.laps)} / ${CONFIG.laps}`, 96, 42);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('POSITION', 34, 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`P${state.position}`, 150, 76);
  // Top-right: speed.
  panel(ctx, W - 216, 14, 200, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(String(kmh), W - 78, 58);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('km/h', W - 32, 56);
  const frac = Math.min(1, Math.abs(player.speed) / CONFIG.topSpeed);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, W - 200, 74, 168, 10, 5);
  ctx.fill();
  ctx.fillStyle = frac > 0.85 ? '#e63946' : '#ffd166';
  roundRect(ctx, W - 200, 74, 168 * frac, 10, 5);
  ctx.fill();
  // Bottom-left: race time and best lap.
  panel(ctx, 16, CONFIG.canvasHeight - 78, 300, 62);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9aa3ad';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('TIME', 34, CONFIG.canvasHeight - 54);
  ctx.fillText('BEST LAP', 34, CONFIG.canvasHeight - 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(formatTime(state.raceTime), 130, CONFIG.canvasHeight - 54);
  ctx.fillStyle = player.bestLap > 0 ? '#7ee787' : '#9aa3ad';
  ctx.fillText(player.bestLap > 0 ? formatTime(player.bestLap) : '--:--.---', 130, CONFIG.canvasHeight - 28);
  if (player.offTrack) {
    ctx.fillStyle = '#ff9f43';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOW DOWN', W / 2, CONFIG.canvasHeight - 96);
  }
  drawMinimap(ctx, state);
}

function drawMinimap(ctx, state) {
  const { track } = state;
  const mw = 220;
  const mh = 132;
  const x0 = CONFIG.canvasWidth - mw - 16;
  const y0 = CONFIG.canvasHeight - mh - 16;
  panel(ctx, x0, y0, mw, mh);
  const b = track.bounds;
  const pad = 16;
  const sx = (mw - pad * 2) / (b.maxX - b.minX);
  const sy = (mh - pad * 2) / (b.maxY - b.minY);
  const sc = Math.min(sx, sy);
  const ox = x0 + pad + ((mw - pad * 2) - (b.maxX - b.minX) * sc) / 2;
  const oy = y0 + pad + ((mh - pad * 2) - (b.maxY - b.minY) * sc) / 2;
  const px = (x) => ox + (x - b.minX) * sc;
  const py = (y) => oy + (y - b.minY) * sc;
  ctx.strokeStyle = '#8b939c';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(px(track.samples[0].x), py(track.samples[0].y));
  for (let i = 1; i < track.samples.length; i += 1) ctx.lineTo(px(track.samples[i].x), py(track.samples[i].y));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#e8e4da';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.index === CONFIG.playerIndex ? '#ffd166' : car.colour;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car.index === CONFIG.playerIndex ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = '#9aa3ad';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER RIDGE', x0 + 10, y0 + 16);
}

function centreText(ctx, text, y, size, colour) {
  ctx.fillStyle = colour;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(text, CONFIG.canvasWidth / 2, y);
}

export function drawScreen(ctx, state) {
  ctx.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  if (state.screen === 'title') {
    drawWorld(ctx, state);
    ctx.fillStyle = 'rgba(10,12,16,0.62)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    centreText(ctx, 'EMBER RIDGE', 218, 84, '#ffd166');
    centreText(ctx, 'GRAND PRIX', 300, 84, '#ffffff');
    centreText(ctx, 'A 3-lap top-down circuit race  •  4 cars  •  one hairpin that bites', 352, 22, '#c9d1d9');
    panel(ctx, CONFIG.canvasWidth / 2 - 260, 396, 520, 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CLICK OR PRESS ENTER TO RACE', CONFIG.canvasWidth / 2, 436);
    ctx.fillStyle = '#9aa3ad';
    ctx.font = '16px sans-serif';
    ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SPACE handbrake', CONFIG.canvasWidth / 2, 470);
    ctx.fillText('P pause    M mute    R restart', CONFIG.canvasWidth / 2, 496);
    return;
  }
  drawWorld(ctx, state);
  if (state.screen === 'countdown') {
    centreText(ctx, String(state.countdown), 300, 150, '#ffd166');
    centreText(ctx, 'GET READY', 360, 26, '#ffffff');
    drawHUD(ctx, state);
    return;
  }
  drawHUD(ctx, state);
  if (state.screen === 'paused') {
    ctx.fillStyle = 'rgba(10,12,16,0.55)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    centreText(ctx, 'PAUSED', 330, 64, '#ffffff');
    centreText(ctx, 'Press P to keep racing', 380, 22, '#c9d1d9');
    return;
  }
  if (state.screen === 'finished') {
    ctx.fillStyle = 'rgba(10,12,16,0.55)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    const you = state.cars[CONFIG.playerIndex];
    centreText(ctx, state.position === 1 ? 'YOU WIN THE GRAND PRIX!' : 'RACE FINISHED', 210, 58, '#ffd166');
    panel(ctx, CONFIG.canvasWidth / 2 - 280, 250, 560, 220);
    const rows = [...state.cars].sort((a, b) => (a.finishTime || 9999) - (b.finishTime || 9999));
    rows.forEach((car, i) => {
      const y = 296 + i * 40;
      ctx.fillStyle = car.index === CONFIG.playerIndex ? '#ffd166' : '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}.  ${car.name}`, CONFIG.canvasWidth / 2 - 250, y);
      ctx.textAlign = 'right';
      ctx.fillText(car.finishTime ? formatTime(car.finishTime) : 'DNF', CONFIG.canvasWidth / 2 + 250, y);
    });
    centreText(ctx, `Your best lap ${formatTime(you.bestLap)} — click or press Enter to race again`, 508, 20, '#c9d1d9');
    return;
  }
  if (state.banner) {
    ctx.fillStyle = state.banner === 'FINAL LAP' ? '#ff9f43' : '#7ee787';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner, CONFIG.canvasWidth / 2, 150);
  }
}
