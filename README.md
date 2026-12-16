# FAKEFRAME — one painting in every gallery is fake: find the forger's tells

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Darius577/makefun-spot-the-difference-2/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Darius577/makefun-spot-the-difference-2/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

Made for the make.fun bounty **"Make the best spot the difference game"**
([best-spot-the-difference-game-20261216-0400](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)).

**108 paintings · 18 galleries · 14 tells · 918 differences · 8,208 painted motifs**

A forger works the museum at night. Every gallery hangs two versions
of one painting — the **ORIGINAL** on the left, last night's
**FORGERY** on the right. The forger is brilliant, and careless in
exactly fourteen ways. You are the night authenticator: find every
tell before the alarm sweep reaches the room.

## The fourteen tells

Painted Out · Painted In · Wrong Pigment · Wrong Scale · Moved ·
Mirrored · Leaning · Overworked (pattern) · Lit Wrong · Doubled ·
Heavy Outline · Washed Out · Fake Craquelure · Too Much Gold.
Each painting uses distinct tells, spread across the canvas, and the
clear screen lists the answer key in plain sentences ("The penguin
was moved") so every tell can be audited as fair.

## How to play

- **Click a difference in either picture** — the gold marker lands on
  both panels at once, and the big counter at the top drops.
- **Wrong clicks trip the laser grid**: −8 seconds each, and three
  trips lock the gallery (the red rings then show what was hiding).
- **Streaks pay**: consecutive finds are worth more; the chime climbs
  a pentatonic ladder with your streak.
- **The UV torch** (3 charges per painting, −200 points) rings one
  unfound tell in violet — real conservator's kit, not free.
- **The museum**: 18 galleries (Seascapes, Nocturnes, Festival Hall,
  Astronomy Room, Arctic Wing, Garden Room, …), each worked for six
  nights. The forger gets bolder — 6 tells on the first night, 11 on
  the last — while the alarm sweep quickens from 190s to 110s.
  Authenticate paintings for up to 3 brass stars each, 324 in all.
  Progress persists locally.

## Controls

- Mouse / touch: click either picture; buttons for UV Torch, Pause,
  Galleries, Next Painting.
- Keyboard: arrows move the crosshair (Tab switches panel),
  Enter/Space marks, H or U torch, P pause, M mute, Esc galleries.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or just open game/index.html in Chrome — fully offline, no requests
node test.mjs        # rules + content audit (all 108 paintings, 918 tells)
node playthrough.mjs # headless-Chrome playthrough, zero page errors
node shots.mjs       # regenerate the 4 screenshots (1280×800 JPEG)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build dossier
```

`?painting=N` (1–108) jumps straight to a painting;
`?shot=cover|deep|uv|clear` reaches the screenshot moments through
the real rules.

## How it is built

Pure static files under `game/`, no build step, no network, no image
or audio assets — every motif is canvas paths (46 painters), every
sound is WebAudio synthesis. Paintings are seeded procedural
generation: one object list per painting (`game/src/scenes.js`, 76
motifs each), and `game/src/differences.js` forges a copy with
distinct tells. Rules (`game/src/state.js`) are pure and shared
verbatim between the browser and the Node tests. The scale numbers
in the title come from `game/src/config.js` and are asserted against
the generator for all 108 paintings in `test.mjs` — nothing is
hand-counted.
