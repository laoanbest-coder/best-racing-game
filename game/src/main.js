// Ember Ridge Grand Prix — game state, race logic and the main loop.
// Screens: title -> countdown -> racing -> finished, with a pause overlay.
// The loop runs on requestAnimationFrame; the race itself is plain
// fixed-logic steps so a screenshot seed replays the same picture.
import { CONFIG } from './config.js';
import { buildTrack } from './track.js';
import { makeCar, stepCar, driveAI, separateCars, raceProgress } from './cars.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { buildScenery, drawScreen, formatTime } from './render.js';
import { setupShot } from './shots.js';

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const track = buildTrack();
  const scenery = buildScenery(track, 7);
  const audio = createAudio();
  const input = createInput(canvas);

  const state = {
    screen: 'title',
    time: 0,
    raceTime: 0,
    countdown: 3,
    countdownT: 0,
    goT: 0,
    banner: '',
    bannerT: 0,
    position: 4,
    track,
    scenery,
    cars: CONFIG.cars.map((def, i) => makeCar(def, i)),
    skids: [],
    smoke: [],
    camera: { x: 0, y: 0, zoom: 2.1 },
    finishDelay: 0,
    over: false,
  };

  function placeOnGrid() {
    for (const car of state.cars) {
      const row = car.index < 2 ? 0 : 1;
      const col = car.index % 2 === 0 ? -1 : 1;
      const s = track.length - 16 - row * 13;
      const at = track.pointAt(s);
      const lat = col * 6.5;
      car.x = at.x + -Math.sin(at.angle) * lat;
      car.y = at.y + Math.cos(at.angle) * lat;
      car.vx = 0;
      car.vy = 0;
      car.heading = at.angle;
      car.speed = 0;
      car.lap = 1;
      car.crossings = 0;
      car.progress = s;
      car.nearestIndex = 0;
      car.maxS = s;
      car.prevS = s;
      car.finished = false;
      car.finishTime = 0;
      car.lapStart = 0;
      car.lastLap = 0;
      car.bestLap = 0;
      car.offTrack = false;
      car.drifting = false;
    }
    state.skids = [];
    state.smoke = [];
    state.raceTime = 0;
    state.position = 4;
    state.banner = '';
    state.over = false;
    state.finishDelay = 0;
    const p = state.cars[CONFIG.playerIndex];
    state.camera.x = p.x;
    state.camera.y = p.y;
    updatePositions();
  }

  function startCountdown() {
    placeOnGrid();
    state.screen = 'countdown';
    state.countdown = 3;
    state.countdownT = 0;
    state.goT = 0;
    audio.ensure();
    audio.countBeep(false);
  }

  function updatePositions() {
    const order = [...state.cars].sort((a, b) => raceProgress(b, track) - raceProgress(a, track));
    state.position = order.findIndex((c) => c.index === CONFIG.playerIndex) + 1;
  }

  function onCrossing(car) {
    car.crossings += 1;
    if (car.crossings === 1) {
      car.lapStart = state.raceTime;
      return;
    }
    const lapTime = state.raceTime - car.lapStart;
    car.lastLap = lapTime;
    if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = state.raceTime;
    car.lap = Math.min(car.crossings, CONFIG.laps);
    if (car.crossings > CONFIG.laps) {
      car.finished = true;
      car.finishTime = state.raceTime;
      if (car.index === CONFIG.playerIndex) {
        state.banner = 'FINISH!';
        state.bannerT = 1.6;
        state.finishDelay = 1.6;
        audio.fanfare();
      }
    } else if (car.index === CONFIG.playerIndex) {
      if (car.crossings === CONFIG.laps) {
        state.banner = 'FINAL LAP';
        state.bannerT = 2;
      }
      audio.lapChime();
    }
  }

  function playerDrive() {
    const held = input.held;
    const steer = (held.has('left') ? -1 : 0) + (held.has('right') ? 1 : 0);
    const throttle = (held.has('up') ? 1 : 0) + (held.has('down') ? -1 : 0);
    return { throttle, steer, brake: held.has('brake') };
  }

  function recordSkids(car, prevX, prevY) {
    if (!car.drifting) return;
    const bx = Math.cos(car.heading);
    const by = Math.sin(car.heading);
    const rx = car.x - bx * 4;
    const ry = car.y - by * 4;
    const nx = -Math.sin(car.heading);
    const ny = Math.cos(car.heading);
    for (const side of [-1, 1]) {
      state.skids.push({
        x1: prevX - bx * 4 + nx * side * 2.4,
        y1: prevY - by * 4 + ny * side * 2.4,
        x2: rx + nx * side * 2.4,
        y2: ry + ny * side * 2.4,
        life: 1,
      });
    }
    if (state.skids.length > 500) state.skids.splice(0, state.skids.length - 500);
  }

  function spawnSmoke(car) {
    if (state.smoke.length > 90) return;
    const bx = Math.cos(car.heading);
    const by = Math.sin(car.heading);
    state.smoke.push({
      x: car.x - bx * 5 + (Math.random() - 0.5) * 3,
      y: car.y - by * 5 + (Math.random() - 0.5) * 3,
      r: 2 + Math.random() * 2,
      life: 1,
    });
  }

  function update(dt) {
    state.time += dt;
    if (state.bannerT > 0) {
      state.bannerT -= dt;
      if (state.bannerT <= 0) state.banner = '';
    }
    if (state.screen === 'title') {
      const s0 = track.samples[0];
      state.camera.x = s0.x + Math.sin(state.time * 0.12) * 30;
      state.camera.y = s0.y + Math.cos(state.time * 0.09) * 20;
      if (input.wasPressed('confirm') || input.consumeClick()) startCountdown();
      return;
    }
    if (state.screen === 'countdown') {
      state.countdownT += dt;
      const n = 3 - Math.floor(state.countdownT);
      if (n !== state.countdown && n >= 1) {
        state.countdown = n;
        audio.countBeep(false);
      }
      if (state.countdownT >= 3) {
        state.screen = 'racing';
        state.goT = 0.7;
        audio.countBeep(true);
      }
      return;
    }
    if (state.screen === 'paused') {
      if (input.wasPressed('pause')) state.screen = 'racing';
      return;
    }
    if (state.screen === 'finished') {
      if (input.wasPressed('confirm') || input.consumeClick()) startCountdown();
      return;
    }
    // Racing.
    if (input.wasPressed('pause')) {
      state.screen = 'paused';
      return;
    }
    if (input.wasPressed('restart')) {
      startCountdown();
      return;
    }
    state.raceTime += dt;
    if (state.goT > 0) state.goT -= dt;
    const player = state.cars[CONFIG.playerIndex];
    for (const car of state.cars) {
      const prevX = car.x;
      const prevY = car.y;
      // After the player finishes, the player car cruises on autopilot
      // while the rivals race on to the line.
      const drive =
        car.index === CONFIG.playerIndex && !player.finished
          ? playerDrive()
          : driveAI(car, track, dt, state.time);
      const { crossed } = stepCar(car, drive, dt, track);
      if (crossed) onCrossing(car);
      recordSkids(car, prevX, prevY);
      if ((car.drifting || car.offTrack) && Math.abs(car.speed) > 18) spawnSmoke(car);
    }
    separateCars(state.cars);
    updatePositions();
    for (const m of state.skids) m.life -= dt * 0.22;
    state.skids = state.skids.filter((m) => m.life > 0);
    for (const p of state.smoke) {
      p.life -= dt * 1.4;
      p.r += dt * 6;
    }
    state.smoke = state.smoke.filter((p) => p.life > 0);
    // Camera follows the player with a little look-ahead.
    const look = 0.35;
    const tx = player.x + player.vx * look;
    const ty = player.y + player.vy * look;
    const k = Math.min(1, dt * 4.5);
    state.camera.x += (tx - state.camera.x) * k;
    state.camera.y += (ty - state.camera.y) * k;
    audio.setEngine(Math.min(1, Math.abs(player.speed) / CONFIG.topSpeed), true);
    audio.setSkid(player.drifting);
    // The race ends when every car has finished, or 60 s after the
    // player finished, when stragglers are marked DNF.
    if (player.finished) {
      const allDone = state.cars.every((c) => c.finished);
      const timedOut = state.raceTime - player.finishTime > 60;
      if (allDone || timedOut) {
        for (const car of state.cars) {
          if (!car.finished) {
            car.finished = true;
            car.finishTime = 0;
          }
        }
        state.screen = 'finished';
        state.over = true;
      }
    }
  }

  function render() {
    drawScreen(ctx, state);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (input.wasPressed('mute')) audio.toggleMute();
    update(dt);
    render();
    input.endFrame();
    requestAnimationFrame(frame);
  }

  // Screenshot mode: a fixed scene, one render, then signal readiness.
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  placeOnGrid();
  if (shot) {
    setupShot(shot, state, track);
    render();
    window.__shotReady = true;
    return { state, track, startCountdown, render };
  }
  requestAnimationFrame(frame);
  return { state, track, startCountdown, render };
}

// Expose the time formatter for the finished screen's use elsewhere.
export { formatTime };
