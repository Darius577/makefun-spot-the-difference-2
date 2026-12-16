// The forger at work. Given a painting's object list, produce the
// forgery: a mutated copy plus the answer key. Every tell in a
// painting is a distinct type, targets are spread across the canvas,
// and each tell carries a plain-sentence label so the clear screen
// can prove the forgery was fair ("The lighthouse was painted out").

import { TELLS } from './config.js';
import { mulberry32, seedForPainting, shuffled, range } from './random.js';
import { KIND_NAMES, GLOW_KINDS } from './scenes.js';

const LABELS = {
  vanish: (k) => `The ${k} was painted out`,
  appear: (k) => `A ${k} was painted in`,
  recolor: (k) => `The ${k} wears the wrong pigment`,
  resize: (k) => `The ${k} was copied at the wrong scale`,
  shift: (k) => `The ${k} was moved`,
  flip: (k) => `The ${k} is mirrored`,
  tilt: (k) => `The ${k} leans`,
  pattern: (k) => `The ${k} is overworked with pattern`,
  glow: (k) => `The ${k} is lit wrong`,
  twin: (k) => `The ${k} was doubled`,
  outline: (k) => `The ${k} has a heavy outline`,
  fade: (k) => `The ${k} is washed out`,
  crackle: (k) => `The ${k} wears fake craquelure`,
  gild: (k) => `The ${k} has too much gold`,
};

function legalTarget(tellId, obj) {
  if (tellId === 'glow') return GLOW_KINDS.has(obj.kind);
  if (tellId === 'flip') return !['sun', 'moon', 'star', 'flower', 'mushroom', 'pumpkin', 'shell', 'jar', 'barrel', 'buoy'].includes(obj.kind);
  return true;
}

// Pick spread-out targets: prefer motifs far from every tell already
// placed, so no two answers hide inside one click radius.
function chooseTargets(rng, objects, tellIds) {
  const pool = shuffled(rng, objects.slice());
  const chosen = [];
  for (const tellId of tellIds) {
    let best = null;
    for (const obj of pool) {
      if (chosen.some((c) => c.obj.id === obj.id)) continue;
      if (!legalTarget(tellId, obj)) continue;
      const nearest = chosen.reduce(
        (m, c) => Math.min(m, Math.hypot(c.obj.x - obj.x, (c.obj.y - obj.y) * 0.75)), 9);
      const score = nearest + obj.s * 0.6 + rng() * 0.02;
      if (!best || score > best.score) best = { obj, score };
    }
    if (best) chosen.push({ tellId, obj: best.obj });
  }
  return chosen;
}

export function forgePainting(painting) {
  const { info, objects } = painting;
  const rng = mulberry32((seedForPainting(info.index) ^ 0x5eedf00d) >>> 0);
  const tellIds = shuffled(rng, TELLS.map((t) => t.id)).slice(0, info.tells);
  const targets = chooseTargets(rng, objects, tellIds);

  const forgery = objects.map((o) => ({ ...o }));
  const byId = new Map(forgery.map((o) => [o.id, o]));
  const tells = [];
  let extraId = 10000;

  for (const { tellId, obj } of targets) {
    const copy = byId.get(obj.id);
    const tell = {
      id: tells.length,
      type: tellId,
      objId: obj.id,
      kind: obj.kind,
      x: obj.x,
      y: obj.y,
      r: Math.max(0.055, obj.s * 1.15),
      label: LABELS[tellId](KIND_NAMES[obj.kind] || obj.kind),
    };
    switch (tellId) {
      case 'vanish':
        copy.hidden = true;
        break;
      case 'appear': {
        // The painted-in motif sits near its anchor target's band but
        // in its own spot; the anchor itself stays untouched.
        const added = {
          ...obj,
          id: extraId++,
          x: Math.min(0.94, Math.max(0.06, obj.x + (obj.x < 0.5 ? 0.16 : -0.16))),
          y: Math.min(0.94, Math.max(0.07, obj.y + range(rng, -0.05, 0.05))),
          seed: Math.floor(rng() * 1e9),
        };
        forgery.push(added);
        tell.x = added.x; tell.y = added.y; tell.objId = added.id;
        break;
      }
      case 'recolor':
        copy.recolor = 1 + Math.floor(rng() * 5);
        break;
      case 'resize':
        copy.s = obj.s * (rng() < 0.5 ? 1.55 : 0.58);
        tell.r = Math.max(0.055, Math.max(obj.s, copy.s) * 1.15);
        break;
      case 'shift': {
        const dx = (obj.x < 0.5 ? 1 : -1) * range(rng, 0.09, 0.14);
        copy.x = Math.min(0.95, Math.max(0.05, obj.x + dx));
        tell.x = (obj.x + copy.x) / 2;
        tell.r = Math.max(0.07, Math.abs(dx) / 2 + obj.s);
        break;
      }
      case 'flip':
        copy.flip = !obj.flip;
        break;
      case 'tilt':
        copy.tilt = (rng() < 0.5 ? -1 : 1) * range(rng, 0.28, 0.42);
        break;
      case 'pattern':
        copy.pattern = 1 + Math.floor(rng() * 2); // 1 stripes, 2 spots
        break;
      case 'glow':
        copy.glow = !obj.glow;
        break;
      case 'twin': {
        const twin = {
          ...obj,
          id: extraId++,
          x: Math.min(0.95, Math.max(0.05, obj.x + (obj.x < 0.5 ? 0.11 : -0.11))),
          seed: obj.seed,
        };
        forgery.push(twin);
        tell.x = (obj.x + twin.x) / 2;
        tell.r = Math.max(0.07, 0.055 + obj.s);
        break;
      }
      case 'outline':
        copy.outline = 1;
        break;
      case 'fade':
        copy.fade = 1;
        break;
      case 'crackle':
        copy.crackle = 1;
        break;
      case 'gild':
        copy.gild = 1;
        break;
      default:
        break;
    }
    tells.push(tell);
  }

  return { forgery: forgery.filter((o) => !o.hidden), tells };
}

// Hit test in normalised canvas coordinates. Aspect correction keeps
// the click radius round on a 4:3 canvas.
export function tellAt(tells, x, y) {
  let best = null;
  for (const tell of tells) {
    const d = Math.hypot(tell.x - x, (tell.y - y) * 0.75);
    if (d <= tell.r && (!best || d < best.d)) best = { tell, d };
  }
  return best ? best.tell : null;
}
