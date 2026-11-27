# Solstice Wing — Golden Hour Flight

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/jnesarimas-create/flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/jnesarimas-create/flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A make.fun `best-flight-game-20261126-0057` entry: a complete offline 3D
flight game in a desktop browser. Pilot the SW-04 **Albatross** twin-boom
turbo-glider over a golden-hour volcanic archipelago at sunset.

## Missions

- **Archipelago Slalom** (1) — thread 12 beacon rings through sea arches and
  around islands; ring chains multiply the score, skimming the ocean within
  12 m pays a bonus, thermals lift you.
- **Lighthouse Supply Drop** (2) — drop crates on 5 island targets with a
  ballistic arc; scored by accuracy.
- **Free Flight** (3) — explore with atmosphere presets
  (`?preset=golden|monsoon|starlit`); each preset re-lights the whole
  scene — sky gradient, sun, lighting, fog and ocean tint.

## Play

Open `game/index.html` (or `node serve.ts`, then http://localhost:8080).
Playable within 3 seconds of loading. No network requests, no external
fonts or libraries — vendored Three.js r128 under `game/vendor/`, procedural
textures and Web Audio synthesis, everything else our own code.

- **W/S** pitch, **A/D** bank, **Q/E** rudder, **Shift** afterburner,
  **Space** airbrake (or drop a crate in Supply Drop — Space is the only
  drop trigger; clicking never drops, so a click can't pull up and skip the
  drop sound)
- **Mouse yoke** — move the mouse to steer, hold to pull up (any keyboard
  flight key switches the yoke off, with a small centre deadzone)
- **C** camera (chase / cockpit / wingtip), **P** pause, **R** restart
  (works while playing, paused, or on the debrief card), **M** mute,
  **H** controls (toggle — press H again to close; Enter resumes a paused
  run, it never restarts one), **1/2/3** mission (restarts into the
  chosen mission)

HUD: airspeed, altitude, heading compass, artificial horizon, live G-meter
(peak G on the debrief card), afterburner gauge, mission panel, next-ring distance. End of every run: a
Flight Debrief Card with score, medal, accuracy, peak G, max airspeed and
skim time.

## Verify

```sh
MAKEFUN_OUTPUT_DIR=out1 node main.ts
MAKEFUN_OUTPUT_DIR=out2 node main.ts
diff -rq out1 out2   # must be empty (deterministic)
```

## Screenshots

1. `01-cover-archipelago.jpg` — chase view, ring chain over the archipelago
2. `02-title-flyby.jpg` — title screen over the sunset flyby
3. `03-cockpit-skim.jpg` — cockpit view, water skim
4. `04-debrief-summary.jpg` — Flight Debrief Card
