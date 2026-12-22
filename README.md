# Coral Coast Kart Cup

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/competitions/best-kart-racer-game-20261222-1600)

A complete, original kart racer for the browser: three sunset laps of a
seaside circuit against seven rival drivers, built with plain canvas and
WebAudio — no assets, no libraries, no network. Open `game/index.html`
in desktop Chrome and race, or serve it locally:

```sh
node serve.ts        # then open the printed port in your browser
```

## The race

- **8 racers on the grid** — you start fifth as Coral, chasing Plum,
  Midnight, Mango and Lagoon, with Bubblegum, Kiwi and Coconut behind.
- **3 laps** of the Coral Coast circuit: palm esses, a lighthouse climb,
  a hairpin, grandstands and a checkered start/finish gantry.
- **Drifting** — hold Shift/Space through corners to charge blue, then
  orange sparks; release for a tiered boost.
- **Item boxes** with a position-aware roulette: trailing racers draw
  comeback items, leaders draw defence.
  - 🌶️ **Chili Boost** — fiery speed burst
  - 🫧 **Bubble Shield** — blocks one spin-out
  - 🦑 **Ink Splash** — spins every rival ahead in range (once each)
  - 🧲 **Magnet Coins** — coins fly to you
  - 🪙 **Coin Shower** — instant coins; coins raise your top speed
- **Boost pads** on corner exits and coin arcs on the racing lines.
- **The beach cut** — a marked sandy shortcut inside the long
  right-hander. It covers extra lap at full speed, but beach umbrellas
  spin anyone who gets greedy.
- Rubber-band AI with individual skill and temperament: rivals follow
  racing lines, defend, take the shortcut, pick up items and use them.
- Lap counter, race timer, live standings, minimap, speedometer, drift
  charge meter, countdown lights, pause, and a trophy results screen.
- Synthesised engine, jingles and a marimba loop via WebAudio (M mutes).

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake · reverse |
| ← → / A D | Steer |
| Shift / Space | Hold to drift, release for boost |
| E / X / Click | Use item |
| Drag mouse | Steer assist |
| P | Pause |
| M | Mute |
| R | Restart race |

## Source layout

| File | Job |
| --- | --- |
| `game/src/config.js` | Tuning, palette, racer roster, item catalogue |
| `game/src/track.js` | Circuit construction, scenery, shortcut, minimap |
| `game/src/input.js` | Keyboard + mouse intent |
| `game/src/kart-physics.js` | Player driving, drift, pickups, bumps |
| `game/src/rival-ai.js` | Rival racing lines, rubber-banding, item use |
| `game/src/items.js` | Comeback roulette and item effects |
| `game/src/render-road.js` | Pseudo-3D road, sky, sea and hill parallax |
| `game/src/render-sprites.js` | Procedural karts, palms, lighthouse, gantry |
| `game/src/hud.js` | HUD, countdown, title and results screens |
| `game/src/particles.js` | Drift sparks, sand spray, confetti |
| `game/src/audio.js` | Synthesised engine, jingles and music |
| `game/src/shots.js` | Deterministic screenshot staging (`?shot=…`) |
| `game/src/main.js` | Race state machine and game loop |
| `main.ts` | Hands the entry in: copies game + screenshots, writes the dossier |
| `serve.ts` | Local static server for playtesting |

## Entry

Built for the make.fun competition
[best-kart-racer-game-20261222-1600](https://make.fun/competitions/best-kart-racer-game-20261222-1600).
New to make.fun? Join with this referral: https://make.fun/?ref=v0wjehd6

MIT licensed — see `LICENSE`.
