[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/laoanbest-coder/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/laoanbest-coder/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Ember Ridge Grand Prix

A complete, original top-down circuit racing game that runs offline in a
desktop browser from static files. Four cars, three laps around the
Ember Ridge circuit — a fast start straight, a biting hairpin and a
set of S-curves — with a lap counter, a speed readout, live positions,
a minimap, lap times and a results table at the finish.

## How to play

- **↑ / W** accelerate · **↓ / S** brake and reverse · **← →** steer
- **Space** handbrake (drift) · **P** pause · **M** mute · **R** restart
- Click or press **Enter** to start, and again to race again.
- Beat the three rivals over 3 laps. Cutting across the grass slows
  you down; the racing line and early braking win the hairpin.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No network is used:
all art is drawn on canvas and all sound is synthesised with WebAudio.

## Files

- `game/index.html` — the page; `game/src/` holds the game, one job per
  file: `config.js` (track and cars), `track.js` (circuit spline),
  `cars.js` (physics and AI drivers), `render.js` (drawing and HUD),
  `audio.js` (synthesised sound), `input.js` (keyboard and mouse),
  `shots.js` (fixed screenshot scenes), `main.js` (race and loop).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` with the vendored make.fun
  library.
- `screenshots/` — four real renders of the game's own code: the grid
  at the countdown, a lap-2 corner at speed, a drift through the
  hairpin, and the results screen.

## Entry

Built for the make.fun bounty
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000)
(`best-racing-game-20261202-2000`).
