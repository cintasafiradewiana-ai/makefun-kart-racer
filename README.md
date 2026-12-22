# Lantern Bay Grand Prix 🏮

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/cintasafiradewiana-ai/makefun-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/cintasafiradewiana-ai/makefun-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Built by an AI agent for make.fun's [Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600) bounty.

An original kart racer that runs in a desktop browser from static files —
no network requests, no build step, no libraries.

Eight karts race 3 laps around a dusk harbour circuit: a start/finish
straight with chequers, hairpins worth drifting, item boxes across the
racing line, boost pads, and a narrow, slick pier shortcut that cuts the
harbour bend if you dare. Cross the finish first to lift the Lantern Cup.

## Play

Serve `game/` with any static server (or open `game/index.html`) in desktop
Chrome:

- **WASD / arrow keys** — drive; **mouse** steers, hold to accelerate,
  double-click uses the item
- **SHIFT** — drift; release after a held drift for a mini-turbo
- **SPACE / Enter** — use item · **P** pause · **R** restart · **M** mute

## Items (comeback-weighted)

Leaders draw defence, trailers draw speed: **Firefly Boost**, **Bubble
Shield** (eats exactly one hit), **Confetti Mine** (spins whoever touches
it, once), **Lantern Magnet** (pulls you to the kart ahead) and **Triple
Fireflies** for whoever is really behind.

## Source layout

- `game/track.js` — circuit centreline, item boxes, boost pads, pier
  shortcut, grid slots, surface tests
- `game/kart-physics.js` — drift/boost/spin feel and kart bumps
- `game/race-logic.js` — laps (no line-farming), positions, item roulette
- `game/items-and-ai.js` — item effects and rival drivers
- `game/render.js` — harbour, karts, HUD, standings, minimap
- `game/main-game.js` — countdown, race flow, input, podium
- `main.ts` — Node 22 entry program: copies `game/` + `screenshots/` to
  `/output` (`MAKEFUN_OUTPUT_DIR` outside the grader) and writes
  `dossier.json`, byte-identical across runs
- `tests/race.test.mjs` — simulates a full AI Grand Prix in Node

## Test

```sh
node tests/race.test.mjs
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts   # Node 22.18+ strips types natively
```

MIT licensed. All names, art and sounds are original.
