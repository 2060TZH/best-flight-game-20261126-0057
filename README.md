# SKYLINE COURIER — Night City Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/2060TZH/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/2060TZH/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

An original pseudo-3D night flight game for make.fun `best-flight-game-20261126-0057`, written from scratch for the round-3 entry.

Fly a courier jet through a neon city after dark: take off from the runway, thread all 10 glowing rings in order between the towers, cross the river under the searchlights, then bring her home onto the landing strip before the 180-second clock runs out. Three lives. Fuel burns fast at full throttle — every ring you thread tops the tanks up. Land under 175 kt for the touchdown bonus.

## How to play

- **↑ / ↓ or W / S** — climb / dive
- **← / → or A / D** — bank / turn
- **Shift** — throttle up, **Ctrl** — throttle down
- **Mouse** — hold and point to steer
- **Space** — start / pause, **R** — restart, **H** — help, **M** — mute

## Run it

Static files only, no build step, no network:

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are posed with `?shot=start|play|ring|win&seed=1` — each one plays the real rules forward with the autopilot, so every frame is a real game state.

## Files

- `game/index.html` — the page; `game/src/` — config and palette, seeded RNG, the night city, the flight rules, input, synthesised WebAudio, the perspective renderer, screenshot poses, main loop.
- `main.ts` — the program entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — 4 real renders, `1-play.jpg` is the cover.

Original idea, art, sounds and name. MIT licensed.
