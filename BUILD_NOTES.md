# FAKEFRAME build notes

Built 2026-12-16 after the contest opened (12:00 Beijing), for
best-spot-the-difference-game-20261216-0400 ($100 / 50 places,
deadline 2026-12-17 12:00 Beijing, blind rounds 12-16 18:00,
12-17 00:00 / 06:00 / 12:00). Second entry in the series: the
first (TWINLIGHT) placed 1950/9926 in blind round 1, then fell to
the top 58% in round 2 — so this build doubles the content volume
and leads with stronger visuals.

## Design

- Named mechanic: **the forger's tells** — one painting in every
  gallery is fake, and the forger is careless in exactly fourteen
  named ways (Painted Out … Fake Craquelure … Too Much Gold). The
  premise is in the loop: UV torch hint, laser-grid wrong clicks,
  alarm-sweep timer, ORIGINAL/FORGERY brass plaques, velvet rope.
- Scale, all from `game/src/config.js` and asserted in tests:
  108 paintings (18 galleries × 6 nights), 14 tells, 918
  differences (6+7+8+9+10+11 per gallery), 8,208 motifs
  (76 per painting), 46 motif painters, 324 brass stars.
- Pressure: alarm sweep 190s→110s, wrong click = −8s + a laser
  trip, 3 trips lock the gallery; UV torch ×3 at −200 points;
  streak scoring; 1–3 stars per painting.

## Verification (all run before submission)

- `node test.mjs` — 11 checks: title numbers vs generator for all
  108 paintings (tell counts, distinct types, spread, labels,
  forgery object delta), every motif kind has a painter, win /
  lock / sweep / torch / pause paths, screenshot scenes reach
  their pictured states.
- `node playthrough.mjs` — 11 steps in headless Chrome: atlas →
  gallery click → mouse finds on both panels → laser trip → UV
  torch → keyboard/pause → clear → next → Esc → timeout;
  zero page errors.
- `node shots.mjs` — 4 screenshots, 1280×800 JPEG, each ≤256 KiB,
  eyeballed: cover shows both framed pictures, 3 gold markers,
  8 still unfound, "8 TELLS LEFT" counter and the scale line.
  (First render had the gilt frame fill covering the canvas and
  the moon punching a hole in the sky; both fixed and re-shot.)
- `MAKEFUN_OUTPUT_DIR=out node main.ts` — dossier built with the
  kit's vendored `buildDossier`; vendor file byte-identical to kit;
  scale claim re-derived from config.js inside main.ts.

## Files

- `game/` — the playable game (index.html, style.css, src/*.js:
  config, random, scenes, differences, state, render, audio, shots,
  main — one clear job each).
- `main.ts` — hand-in program; `serve.ts` — local static server.
- `test.mjs`, `playthrough.mjs`, `shots.mjs`, `cdp.mjs` — checks.
- `screenshots/` — 1-one-painting-is-fake, 2-last-night-eleven-tells,
  3-uv-torch, 4-authenticated.
