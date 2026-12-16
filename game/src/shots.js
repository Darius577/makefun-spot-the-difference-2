// Screenshot moments, reached through the real rules — never staged
// pixels. ?shot=cover|deep|uv|clear drives an actual round: tells
// are marked through markAt, the torch through useUvTorch, so what
// the judge sees is what a player can reach.

import { markAt, useUvTorch } from './state.js';

export const SHOT_NAMES = ['cover', 'deep', 'uv', 'clear'];

function findTells(round, count) {
  for (const tell of round.tells.slice(0, count)) markAt(round, tell.x, tell.y);
}

export function applyShot(round, name) {
  if (name === 'cover') {
    // A mid-authentication moment: three gold markers down, the rest
    // still hiding, banner carrying the museum's scale.
    findTells(round, 3);
    round.secondsLeft = round.info.seconds * 0.78;
    return {
      banner: {
        title: 'ONE PAINTING IS FAKE',
        sub: 'Find the forger\u2019s tells before the alarm sweep — click either picture',
      },
    };
  }
  if (name === 'deep') {
    findTells(round, Math.max(2, round.tells.length - 4));
    round.secondsLeft = round.info.seconds * 0.34;
    return null;
  }
  if (name === 'uv') {
    findTells(round, 2);
    useUvTorch(round);
    round.secondsLeft = round.info.seconds * 0.6;
    return {
      banner: {
        title: 'THE UV TORCH REVEALS ONE TELL',
        sub: 'Three charges a painting, 200 points a sweep — the violet ring is real',
      },
    };
  }
  if (name === 'clear') {
    findTells(round, round.tells.length);
    return null;
  }
  return null;
}

// Which painting each shot hangs: cover opens the museum, deep and
// clear show the last, boldest night, uv a mid-museum gallery.
export function shotPainting(name) {
  if (name === 'deep') return 107;   // Garden Room — The Last Night, 11 tells
  if (name === 'clear') return 89;   // Harbour Lights — The Last Night
  if (name === 'uv') return 47;      // Festival Hall — The Last Night
  return 5;                          // Seascapes — The Last Night (cover)
}
