// Painting generation. One painting = one object list in normalised
// canvas coordinates (x, y in 0..1, s = radius as a fraction of the
// canvas width). The original panel draws this list as-is; the
// forgery panel draws a mutated copy (differences.js). Because both
// panels share the list, everything that is NOT a tell is identical
// down to the last brushstroke — every difference is fair.

import { paintingInfo } from './config.js';
import { mulberry32, seedForPainting, pick, range } from './random.js';

export const KIND_NAMES = {
  sun: 'sun', cloud: 'cloud', bird: 'bird', kite: 'kite', moon: 'moon',
  star: 'star', lantern: 'lantern', balloon: 'balloon', gull: 'gull',
  lighthouse: 'lighthouse', house: 'house', pine: 'pine', lamp: 'lamp',
  windmill: 'windmill', tower: 'tower', stall: 'market stall', palm: 'palm',
  tent: 'tent', rock: 'rock', cactus: 'cactus', tree: 'tree', fence: 'fence',
  flower: 'flower', mushroom: 'mushroom', cat: 'cat', boat: 'boat',
  wave: 'wave', buoy: 'buoy', crate: 'crate', shell: 'shell', fish: 'fish',
  crab: 'crab', pumpkin: 'pumpkin', umbrella: 'umbrella', stool: 'stool',
  jar: 'jar', pagoda: 'pagoda', bridge: 'bridge', observatory: 'observatory',
  clocktower: 'clock tower', volcano: 'volcano', bamboo: 'bamboo',
  iceberg: 'iceberg', penguin: 'penguin', barrel: 'barrel', snowman: 'snowman',
};

// Kinds that can burn or go dark — the only legal targets of the
// Lit Wrong tell, plus the sun and moon.
export const GLOW_KINDS = new Set(['lamp', 'lantern', 'lighthouse', 'sun', 'moon', 'star', 'observatory', 'clocktower']);

const BANDS = [
  { key: 'skyKinds', count: 15, yLo: 0.07, yHi: 0.33, sLo: 0.028, sHi: 0.056 },
  { key: 'midKinds', count: 23, yLo: 0.40, yHi: 0.66, sLo: 0.056, sHi: 0.102 },
  { key: 'foreKinds', count: 38, yLo: 0.68, yHi: 0.94, sLo: 0.034, sHi: 0.074 },
];

// Objects per painting: 15 + 23 + 38 = 76 motifs on every canvas.
export const OBJECTS_PER_PAINTING = BANDS.reduce((n, b) => n + b.count, 0);

function placeBand(rng, gallery, band, startId) {
  const kinds = gallery[band.key];
  const placed = [];
  for (let i = 0; i < band.count; i++) {
    // A few tries to keep motifs from sitting exactly on each other;
    // a busy canvas is the point, a stacked one is not.
    let best = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      const cand = {
        id: startId + i,
        kind: pick(rng, kinds),
        x: range(rng, 0.05, 0.95),
        y: range(rng, band.yLo, band.yHi),
        s: range(rng, band.sLo, band.sHi),
        flip: rng() < 0.5,
        seed: Math.floor(rng() * 1e9),
        glow: false,
        tilt: 0,
        pattern: 0,
        outline: 0,
        fade: 0,
        crackle: 0,
        gild: 0,
      };
      cand.glow = GLOW_KINDS.has(cand.kind) && rng() < 0.72;
      const nearest = placed.reduce(
        (m, o) => Math.min(m, Math.hypot(o.x - cand.x, (o.y - cand.y) * 0.75)), 9);
      if (!best || nearest > best.nearest) best = { cand, nearest };
      if (nearest > 0.085) break;
    }
    placed.push(best.cand);
  }
  // Painter's order: higher on the canvas first, so foreground
  // motifs overlap the middle distance, never the reverse.
  return placed.sort((a, b) => a.y - b.y);
}

export function generatePainting(index) {
  const info = paintingInfo(index);
  const rng = mulberry32(seedForPainting(index));
  const objects = [];
  let nextId = 0;
  for (const band of BANDS) {
    const placed = placeBand(rng, info.gallery, band, nextId);
    nextId += band.count;
    objects.push(...placed);
  }
  return { info, objects };
}

// The museum-wide motif census, computed — never hand-counted.
export function museumObjectTotal(paintingCount) {
  return paintingCount * OBJECTS_PER_PAINTING;
}
