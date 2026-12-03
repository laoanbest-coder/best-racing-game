// Ember Ridge Grand Prix — car physics and the AI drivers.
// One arcade model drives the player and the three rivals: accelerate
// along the heading, steer harder at low speed, bleed lateral velocity
// for grip, lose speed off the asphalt. Rivals chase a point ahead on
// the centreline and brake for corners by their curvature.
//
// Velocity lives apart from the heading, so a car can slide: grip bleeds
// the lateral part away each step, and the handbrake bleeds it slower,
// which is what makes a drift.
import { CONFIG } from './config.js';

export function makeCar(def, index) {
  return {
    index,
    name: def.name,
    colour: def.colour,
    accent: def.accent,
    body: def.body,
    skill: def.skill,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    heading: 0,
    speed: 0, // signed forward speed, for the HUD and the engine note
    lap: 1,
    crossings: 0, // start-line crossings: 1 = lap 1 under way, 4 = finished
    progress: 0,
    nearestIndex: 0,
    maxS: 0,
    prevS: 0,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    offTrack: false,
    drifting: false,
    steerVis: 0,
    // AI state
    lane: (index - 1.5) * 4.5,
    wobble: 0,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// One physics step shared by player and AI. `drive` is
// { throttle: -1..1, steer: -1..1, brake: bool }.
// Returns { crossed: true } on a forward start-line crossing.
export function stepCar(car, drive, dt, track) {
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const forward = car.vx * fx + car.vy * fy;
  const lateral = -car.vx * fy + car.vy * fx;

  const top = car.offTrack ? CONFIG.offTrackTopSpeed : CONFIG.topSpeed;
  let fwd = forward;
  if (drive.throttle > 0) fwd += CONFIG.accel * drive.throttle * dt;
  if (drive.throttle < 0) fwd += CONFIG.brake * drive.throttle * dt;
  if (drive.brake) fwd -= CONFIG.brake * 0.7 * dt;
  if (drive.throttle === 0 && !drive.brake) fwd -= Math.sign(fwd) * 6 * dt;
  if (car.offTrack) fwd -= fwd * CONFIG.offTrackDrag * dt;
  if (fwd > top) fwd = Math.max(top, fwd - 40 * dt);
  if (fwd < -CONFIG.reverseMax) fwd = -CONFIG.reverseMax;
  if (Math.abs(fwd) < 0.4 && drive.throttle === 0) fwd = 0;

  // Steering: full lock at crawling speed, less as speed rises.
  const speedFactor = Math.min(1, Math.abs(fwd) / 18);
  const steerAuthority = CONFIG.steerRate * (0.35 + 0.65 * (1 - speedFactor * 0.55));
  car.heading += drive.steer * steerAuthority * speedFactor * dt * (fwd < 0 ? -1 : 1);
  car.steerVis += (drive.steer - car.steerVis) * Math.min(1, dt * 8);

  // Grip bleeds the lateral slide away; the handbrake bleeds it slower.
  const grip = drive.brake ? CONFIG.handbrakeGrip : CONFIG.grip;
  const lat = lateral * Math.exp(-grip * dt);
  car.drifting = Math.abs(lat) > 9 && Math.abs(fwd) > 14;
  const nfx = Math.cos(car.heading);
  const nfy = Math.sin(car.heading);
  car.vx = nfx * fwd + -nfy * lat;
  car.vy = nfy * fwd + nfx * lat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = fwd;

  // Track position, lap and off-track state.
  const near = track.nearest(car.x, car.y, car.nearestIndex);
  car.nearestIndex = near.index;
  car.progress = near.s;
  car.offTrack = near.dist > track.halfWidth;
  let crossed = false;
  if (near.s > car.maxS && near.s - car.maxS < track.length / 2) car.maxS = near.s;
  if (car.prevS > track.length - 120 && near.s < 60 && fwd > 2 && car.maxS > track.length * 0.5) {
    crossed = true;
    car.maxS = near.s;
  }
  car.prevS = near.s;
  return { crossed, near };
}

// Rival AI: aim at a point ahead on the centreline, brake for corners.
export function driveAI(car, track, dt, time) {
  const look = 14 + Math.abs(car.speed) * 0.9;
  const target = track.pointAt(car.progress + look);
  const ahead = track.pointAt(car.progress + look + 26);
  const corner = Math.abs(ahead.curv);
  const cornerSpeed = 62 / (1 + corner * 160);
  const targetSpeed = Math.min(CONFIG.topSpeed, cornerSpeed) * car.skill;
  car.wobble = Math.sin(time * 0.9 + car.index * 2.4) * 1.5;
  const tx = target.x + -Math.sin(target.angle) * (car.lane + car.wobble);
  const ty = target.y + Math.cos(target.angle) * (car.lane + car.wobble);
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = wrapAngle(want - car.heading);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  let throttle = 1;
  if (car.speed > targetSpeed) throttle = 0;
  if (Math.abs(diff) > 1.1 && car.speed > 12) throttle = 0.25;
  return { throttle, steer, brake: Math.abs(diff) > 1.6 && car.speed > 16 };
}

// Soft circle push between two cars so they cannot overlap.
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 11;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg;
        b.speed = avg;
      }
    }
  }
}

// Race progress for standings: laps completed plus metres this lap.
// Cars still behind the line at the start count negative.
export function raceProgress(car, track) {
  if (car.crossings <= 0) return car.progress - track.length;
  return (car.crossings - 1) * track.length + car.progress;
}
