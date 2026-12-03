// Ember Ridge Grand Prix — deterministic screenshot scenes.
// ?shot=start|race|drift|finish places the cars, the HUD and the
// scenery in a fixed state and renders one frame, so the screenshots
// are reproducible renders of the game's own code.
import { CONFIG } from './config.js';
import { raceProgress } from './cars.js';

function placeAtS(state, track, car, s, lateral, speed, headingOff = 0) {
  const at = track.pointAt(s);
  car.x = at.x + -Math.sin(at.angle) * lateral;
  car.y = at.y + Math.cos(at.angle) * lateral;
  car.heading = at.angle + headingOff;
  const fwd = Math.cos(car.heading);
  const fwdY = Math.sin(car.heading);
  car.vx = fwd * speed;
  car.vy = fwdY * speed;
  car.speed = speed;
  car.progress = at.s;
  car.nearestIndex = 0;
  car.maxS = at.s;
  car.prevS = at.s;
  car.offTrack = false;
  car.drifting = false;
}

function aimCamera(state, car) {
  state.camera.x = car.x + car.vx * 0.35;
  state.camera.y = car.y + car.vy * 0.35;
  state.camera.zoom = 2.1;
}

function seedSkids(state, track, s, lateral, count) {
  // A fading arc of skid marks along the centreline behind a point.
  for (let i = 0; i < count; i += 1) {
    const a = track.pointAt(s - i * 2.2);
    const b = track.pointAt(s - (i + 1) * 2.2);
    for (const side of [-1, 1]) {
      const nx = -Math.sin(a.angle);
      const ny = Math.cos(a.angle);
      state.skids.push({
        x1: a.x + nx * (lateral + side * 2.4),
        y1: a.y + ny * (lateral + side * 2.4),
        x2: b.x + -Math.sin(b.angle) * (lateral + side * 2.4),
        y2: b.y + Math.cos(b.angle) * (lateral + side * 2.4),
        life: 0.35 + 0.65 * (1 - i / count),
      });
    }
  }
}

function seedSmoke(state, car, count) {
  const bx = Math.cos(car.heading);
  const by = Math.sin(car.heading);
  for (let i = 0; i < count; i += 1) {
    state.smoke.push({
      x: car.x - bx * (5 + i * 2.4) + (i % 3 - 1) * 3,
      y: car.y - by * (5 + i * 2.4) + (i % 2 === 0 ? 3 : -3),
      r: 1.8 + i * 0.55,
      life: 0.35 + 0.45 * (1 - i / count),
    });
  }
}

function setPositions(state, track) {
  const order = [...state.cars].sort((a, b) => raceProgress(b, track) - raceProgress(a, track));
  state.position = order.findIndex((c) => c.index === CONFIG.playerIndex) + 1;
}

export function setupShot(name, state, track) {
  const [p, r1, r2, r3] = state.cars;
  state.time = 0;
  state.skids = [];
  state.smoke = [];
  state.banner = '';
  state.bannerT = 0;
  if (name === 'start') {
    // The grid on the start straight, countdown at 3, checkered line ahead.
    state.screen = 'countdown';
    state.countdown = 3;
    state.countdownT = 0;
    state.raceTime = 0;
    aimCamera(state, p);
    return;
  }
  if (name === 'race') {
    // Lap 2, a fast sweeper at speed, the player chasing the leader.
    state.screen = 'racing';
    state.raceTime = 94.236;
    const sMid = track.length * 0.3;
    placeAtS(state, track, p, sMid - 26, -5, 46);
    placeAtS(state, track, r1, sMid + 30, 4, 48);
    placeAtS(state, track, r2, sMid - 64, 6, 44);
    placeAtS(state, track, r3, sMid - 108, -6, 42);
    for (const c of [p, r1, r2, r3]) {
      c.crossings = 2;
      c.lap = 2;
      c.lapStart = 33.1;
      c.bestLap = 61.4;
    }
    p.bestLap = 61.402;
    seedSkids(state, track, sMid - 20, -5, 14);
    seedSmoke(state, p, 4);
    setPositions(state, track);
    aimCamera(state, p);
    return;
  }
  if (name === 'drift') {
    // The hairpin: the player sideways through the apex, smoke and rubber.
    state.screen = 'racing';
    state.raceTime = 158.71;
    // The hairpin: the tightest corner in the first half of the lap.
    let apex = 0;
    let bestCurv = 0;
    for (let i = 0; i < track.count; i += 1) {
      const s = track.samples[i];
      if (s.s < track.length * 0.1 || s.s > track.length * 0.5) continue;
      const c = Math.abs(s.curv);
      if (c > bestCurv) {
        bestCurv = c;
        apex = i;
      }
    }
    const sApex = track.samples[apex].s;
    placeAtS(state, track, p, sApex + 4, 2, 30, 0.6);
    p.drifting = true;
    placeAtS(state, track, r1, sApex - 34, -5, 34);
    placeAtS(state, track, r2, sApex - 72, 5, 33);
    placeAtS(state, track, r3, sApex - 110, -4, 31);
    for (const c of [p, r1, r2, r3]) {
      c.crossings = 3;
      c.lap = 3;
      c.lapStart = 96.4;
      c.bestLap = 60.9;
    }
    p.bestLap = 60.918;
    seedSkids(state, track, sApex + 2, 2, 26);
    seedSmoke(state, p, 9);
    setPositions(state, track);
    aimCamera(state, p);
    return;
  }
  if (name === 'finish') {
    // The results screen: the player wins the Grand Prix.
    state.screen = 'finished';
    state.raceTime = 187.443;
    placeAtS(state, track, p, 10, -4, 52);
    placeAtS(state, track, r1, track.length - 26, 5, 50);
    placeAtS(state, track, r2, track.length - 70, -5, 49);
    placeAtS(state, track, r3, track.length - 118, 4, 48);
    p.crossings = 4;
    p.lap = 3;
    p.finished = true;
    p.finishTime = 187.443;
    p.bestLap = 60.918;
    r1.crossings = 4;
    r1.lap = 3;
    r1.finished = true;
    r1.finishTime = 188.902;
    r1.bestLap = 61.305;
    r2.crossings = 4;
    r2.lap = 3;
    r2.finished = true;
    r2.finishTime = 189.618;
    r2.bestLap = 61.88;
    r3.crossings = 4;
    r3.lap = 3;
    r3.finished = true;
    r3.finishTime = 191.204;
    r3.bestLap = 62.41;
    state.position = 1;
    aimCamera(state, p);
    return;
  }
  // Unknown shot name: fall back to the title screen.
  state.screen = 'title';
  aimCamera(state, p);
}
