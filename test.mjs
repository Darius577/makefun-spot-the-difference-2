// FAKEFRAME audit: every number in the title is checked against the
// generator for all 108 paintings, and the rules are played through
// their win / lock / sweep / torch / pause paths. No browser needed.
//   node test.mjs

import assert from 'node:assert/strict';
import {
  GALLERIES, NIGHTS, PAINTING_COUNT, TELLS, paintingInfo, titleLine, totalTells,
} from './game/src/config.js';
import { generatePainting, OBJECTS_PER_PAINTING, KIND_NAMES } from './game/src/scenes.js';
import { forgePainting } from './game/src/differences.js';
import {
  newRound, markAt, useUvTorch, tick, togglePause, remaining, starsFor,
  MAX_ALARMS, UV_CHARGES,
} from './game/src/state.js';
import { applyShot, shotPainting, SHOT_NAMES } from './game/src/shots.js';
import { PAINTED_KINDS } from './game/src/render.js';

let checks = 0;
function check(name, fn) {
  fn();
  checks++;
  console.log(`  ok ${name}`);
}

console.log(titleLine());

check('title numbers are the generator numbers', () => {
  assert.equal(PAINTING_COUNT, 108);
  assert.equal(GALLERIES.length, 18);
  assert.equal(NIGHTS.length, 6);
  assert.equal(TELLS.length, 14);
  assert.equal(totalTells(), 918);
  assert.equal(OBJECTS_PER_PAINTING, 76);
  assert.match(titleLine(), /108 paintings · 18 galleries · 14 tells · 918 differences/);
});

check('every motif kind used has a painter and a name', () => {
  const used = new Set();
  for (const g of GALLERIES) {
    for (const kind of [...g.skyKinds, ...g.midKinds, ...g.foreKinds]) used.add(kind);
  }
  for (const kind of used) {
    assert.ok(PAINTED_KINDS.includes(kind), `no painter for ${kind}`);
    assert.ok(KIND_NAMES[kind], `no name for ${kind}`);
  }
  console.log(`    ${used.size} motif kinds in use, ${PAINTED_KINDS.length} painters`);
});

check('all 108 paintings: tell counts, distinct types, spread, labels', () => {
  let tellTotal = 0;
  let objectTotal = 0;
  const typeUse = new Map();
  for (let i = 0; i < PAINTING_COUNT; i++) {
    const painting = generatePainting(i);
    const { forgery, tells } = forgePainting(painting);
    const info = paintingInfo(i);
    assert.equal(painting.objects.length, OBJECTS_PER_PAINTING, `painting ${i} objects`);
    assert.equal(tells.length, info.tells, `painting ${i} tells`);
    assert.equal(new Set(tells.map((t) => t.type)).size, tells.length, `painting ${i} distinct tell types`);
    for (const tell of tells) {
      assert.ok(tell.x >= 0 && tell.x <= 1 && tell.y >= 0 && tell.y <= 1, `painting ${i} tell in canvas`);
      assert.ok(tell.label.length > 8, `painting ${i} tell labelled`);
      typeUse.set(tell.type, (typeUse.get(tell.type) || 0) + 1);
    }
    for (let a = 0; a < tells.length; a++) {
      for (let b = a + 1; b < tells.length; b++) {
        const d = Math.hypot(tells[a].x - tells[b].x, (tells[a].y - tells[b].y) * 0.75);
        assert.ok(d > 0.055, `painting ${i} tells ${a}/${b} too close (${d.toFixed(3)})`);
      }
    }
    // The forgery differs from the original only by its tells:
    // object count moves by at most the appear/twin/vanish tells.
    const delta = forgery.length - painting.objects.length;
    const movers = tells.filter((t) => ['appear', 'twin'].includes(t.type)).length
      - tells.filter((t) => t.type === 'vanish').length;
    assert.equal(delta, movers, `painting ${i} forgery object delta`);
    tellTotal += tells.length;
    objectTotal += painting.objects.length;
  }
  assert.equal(tellTotal, 918);
  assert.equal(objectTotal, 108 * 76);
  assert.equal(typeUse.size, 14, 'every tell type is used somewhere');
  console.log(`    ${objectTotal} motifs, ${tellTotal} tells, tell use ${[...typeUse.values()].join('/')}`);
});

check('generation is deterministic', () => {
  const a = generatePainting(42);
  const b = generatePainting(42);
  assert.deepEqual(a.objects, b.objects);
  assert.deepEqual(forgePainting(a).tells, forgePainting(b).tells);
});

check('win path: mark every tell, stars and time bonus land', () => {
  const round = newRound(0);
  for (const tell of round.tells) {
    assert.equal(markAt(round, tell.x, tell.y).result, 'found');
  }
  assert.equal(round.phase, 'cleared');
  assert.equal(remaining(round), 0);
  assert.ok(round.score > 0);
  assert.ok(starsFor(round) >= 1 && starsFor(round) <= 3);
  assert.equal(markAt(round, 0.5, 0.5).result, 'ignored');
});

check('alarm path: three wrong marks lock the gallery', () => {
  const round = newRound(7);
  // A point far from every tell.
  let spot = null;
  outer: for (let x = 0.05; x < 1; x += 0.05) {
    for (let y = 0.05; y < 1; y += 0.05) {
      if (round.tells.every((t) => Math.hypot(t.x - x, (t.y - y) * 0.75) > t.r + 0.03)) {
        spot = { x, y }; break outer;
      }
    }
  }
  assert.ok(spot, 'found a clean wrong spot');
  for (let i = 0; i < MAX_ALARMS; i++) {
    assert.equal(markAt(round, spot.x, spot.y).result, 'alarm');
  }
  assert.equal(round.phase, 'locked');
  assert.equal(round.alarms, MAX_ALARMS);
});

check('sweep path: the clock runs out', () => {
  const round = newRound(3);
  tick(round, round.info.seconds + 1);
  assert.equal(round.phase, 'swept');
  assert.equal(round.secondsLeft, 0);
});

check('uv torch: charges, cost, deterministic reveal', () => {
  const round = newRound(11);
  round.score = 1000;
  for (let i = 0; i < UV_CHARGES; i++) {
    const res = useUvTorch(round);
    assert.equal(res.result, 'uv');
    assert.ok(!round.found.has(res.tell.id));
    markAt(round, res.tell.x, res.tell.y);
  }
  assert.equal(round.uvLeft, 0);
  assert.equal(useUvTorch(round).result, 'ignored');
});

check('pause freezes the sweep', () => {
  const round = newRound(5);
  togglePause(round);
  const before = round.secondsLeft;
  tick(round, 30);
  assert.equal(round.secondsLeft, before);
  togglePause(round);
  tick(round, 5);
  assert.ok(round.secondsLeft < before);
});

check('streak scoring climbs', () => {
  const round = newRound(20);
  const gains = round.tells.slice(0, 3).map((t) => markAt(round, t.x, t.y).gained);
  assert.ok(gains[1] > gains[0] && gains[2] > gains[1], gains.join(','));
});

check('screenshot scenes reach their pictured states', () => {
  for (const name of SHOT_NAMES) {
    const round = newRound(shotPainting(name));
    applyShot(round, name);
    if (name === 'cover') {
      assert.equal(round.found.size, 3);
      assert.ok(remaining(round) >= 3, 'cover keeps several tells unfound');
    }
    if (name === 'deep') assert.equal(remaining(round), 4);
    if (name === 'uv') assert.ok(round.uvTellId !== null, 'uv ring is lit');
    if (name === 'clear') assert.equal(round.phase, 'cleared');
  }
});

console.log(`\n${checks} checks passed — 108 paintings, 918 tells, all fair.`);
