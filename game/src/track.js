// Ember Ridge Grand Prix — the circuit.
// A closed Catmull-Rom spline through the config control points, sampled
// into a dense centreline. Everything the race needs (progress, lap
// crossings, off-track tests, AI racing line, curvature) comes from it.
import { CONFIG } from './config.js';

function catmullRom(p0, p1, p2, p3, u) {
  // Centripetal Catmull-Rom: parameter steps grow with the square root
  // of the distance, which keeps the spline from overshooting or
  // kinking where the control polygon turns sharply.
  const d01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const d12 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const d23 = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
  const t0 = 0;
  const t1 = t0 + Math.pow(d01, 0.5);
  const t2 = t1 + Math.pow(d12, 0.5);
  const t3 = t2 + Math.pow(d23, 0.5);
  const t = t1 + (t2 - t1) * u;
  const lerp = (a, b, ta, tb) => {
    const f = (t - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const a1 = lerp(p0, p1, t0, t1);
  const a2 = lerp(p1, p2, t1, t2);
  const a3 = lerp(p2, p3, t2, t3);
  const b1 = lerp(a1, a2, t0, t2);
  const b2 = lerp(a2, a3, t1, t3);
  return lerp(b1, b2, t1, t2);
}

export function buildTrack() {
  const pts = CONFIG.controlPoints;
  const n = pts.length;
  const raw = [];
  const perSegment = 90;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < perSegment; k += 1) {
      raw.push(catmullRom(p0, p1, p2, p3, k / perSegment));
    }
  }
  // Resample to even ~1.5 m spacing so progress is uniform.
  const samples = [];
  let acc = 0;
  let prev = raw[0];
  samples.push({ x: prev[0], y: prev[1], s: 0, angle: 0, curv: 0 });
  for (let i = 1; i <= raw.length; i += 1) {
    const p = raw[i % raw.length];
    const dx = p[0] - prev[0];
    const dy = p[1] - prev[1];
    acc += Math.hypot(dx, dy);
    prev = p;
    if (acc >= 1.5 || i === raw.length) {
      samples.push({ x: p[0], y: p[1], s: 0, angle: 0, curv: 0 });
      acc = 0;
    }
  }
  const count = samples.length;
  let length = 0;
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.seg = seg;
    a.s = length;
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    length += seg;
  }
  for (let i = 0; i < count; i += 1) {
    const a = samples[(i - 6 + count) % count];
    const b = samples[(i + 6) % count];
    let d = b.angle - a.angle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const dist = samples[i].s - a.s + (a.s > samples[i].s ? length : 0);
    const span = 12 * 1.5;
    samples[i].curv = d / Math.max(span, 1);
  }
  // Track bounds for the camera and minimap.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  return {
    samples,
    count,
    length,
    halfWidth: CONFIG.trackHalfWidth,
    runoff: CONFIG.runoffWidth,
    bounds: { minX, minY, maxX, maxY },
    pointAt(s) {
      const wrapped = ((s % length) + length) % length;
      let lo = 0;
      let hi = count - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (samples[mid].s <= wrapped) lo = mid;
        else hi = mid - 1;
      }
      return samples[lo];
    },
    // Nearest centreline sample to (x, y), searching a window around a
    // previous index (fast) and falling back to a full scan.
    nearest(x, y, hint) {
      const win = 80;
      let best = -1;
      let bestD = Infinity;
      const scan = (from, to) => {
        for (let k = from; k < to; k += 1) {
          const i = ((k % count) + count) % count;
          const s = samples[i];
          const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
      };
      if (hint === undefined || hint === null) scan(0, count);
      else {
        scan(hint - win, hint + win);
        if (bestD > 60 * 60) scan(0, count);
      }
      const s = samples[best];
      const dx = x - s.x;
      const dy = y - s.y;
      const dist = Math.hypot(dx, dy);
      // Signed lateral offset: positive = left of travel direction.
      const nx = -Math.sin(s.angle);
      const ny = Math.cos(s.angle);
      return { index: best, s: s.s, dist, lateral: dx * nx + dy * ny, angle: s.angle, curv: s.curv };
    },
  };
}
