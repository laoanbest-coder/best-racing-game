// Ember Ridge Grand Prix — configuration.
// Every number, name and colour here is original to this game.
export const CONFIG = {
  laps: 3,
  canvasWidth: 1280,
  canvasHeight: 720,
  // Track: a closed loop, metres. The centreline is a Catmull-Rom spline
  // through these control points; see track.js.
  trackHalfWidth: 14,
  runoffWidth: 26,
  controlPoints: [
    [0, 0],
    [250, -30],
    [500, 10],
    [660, 90],
    [730, 210],
    [690, 340],
    [560, 430],
    [400, 400],
    [290, 480],
    [110, 480],
    [-50, 400],
    [-140, 260],
    [-110, 110],
    [-40, 20],
  ],
  // Car physics (arcade, metres / seconds).
  accel: 30,
  brake: 46,
  reverseMax: 14,
  topSpeed: 62, // ~223 km/h
  offTrackTopSpeed: 30,
  offTrackDrag: 1.6,
  grip: 7.5,
  steerRate: 2.6,
  handbrakeGrip: 2.2,
  // The four cars: name, colour, silhouette, skill (AI target-speed factor).
  cars: [
    { name: 'EMBER', colour: '#e63946', accent: '#ffd166', skill: 1.0, body: 'gt' },
    { name: 'TEAL', colour: '#2a9d8f', accent: '#e9f5ec', skill: 0.985, body: 'coupe' },
    { name: 'AMBER', colour: '#f4a261', accent: '#264653', skill: 0.97, body: 'gt' },
    { name: 'VIOLET', colour: '#7b5ea7', accent: '#f1fa8c', skill: 0.955, body: 'hatch' },
  ],
  // Speed shown to the player is a little generous, like a real speedo.
  kmhFactor: 3.9,
  playerIndex: 0,
};
