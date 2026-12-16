// FAKEFRAME entry: input, the frame loop, progress persistence and
// the ?shot= / ?painting= hooks the screenshot rig uses. Rules live
// in state.js, pixels in render.js — this file only wires them.

import { PAINTING_COUNT } from './config.js';
import { newRound, markAt, useUvTorch, tick, togglePause, starsFor } from './state.js';
import { draw, PANELS, BUTTONS, atlasCardAt, W, H } from './render.js';
import { applyShot, shotPainting } from './shots.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
document.getElementById('fallback')?.remove();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const progress = loadProgress();
let screen = 'atlas';
let round = null;
let banner = null;
let crosshair = null;
let lastPhase = null;

function loadProgress() {
  try {
    const raw = localStorage.getItem('fakeframe-progress');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return { stars: parsed.stars || {}, next: parsed.next || 0 };
    }
  } catch { /* private mode: play without persistence */ }
  return { stars: {}, next: 0 };
}

function saveProgress() {
  try { localStorage.setItem('fakeframe-progress', JSON.stringify(progress)); } catch { /* ignore */ }
}

function startPainting(index) {
  round = newRound(((index % PAINTING_COUNT) + PAINTING_COUNT) % PAINTING_COUNT);
  screen = 'play';
  banner = null;
  crosshair = null;
  lastPhase = round.phase;
}

function afterAction() {
  if (!round) return;
  if (round.phase === 'cleared' && lastPhase !== 'cleared') {
    const stars = starsFor(round);
    progress.stars[round.index] = Math.max(progress.stars[round.index] || 0, stars);
    progress.next = Math.min(PAINTING_COUNT - 1, round.index + 1);
    saveProgress();
    sfx.clearedSound();
  }
  if ((round.phase === 'locked' || round.phase === 'swept') && lastPhase === 'playing') {
    sfx.lockedSound();
  }
  lastPhase = round.phase;
}

function mark(x, y) {
  const res = markAt(round, x, y);
  if (res.result === 'found') sfx.foundSound(round.streak);
  else if (res.result === 'alarm') sfx.alarmSound();
  afterAction();
  return res;
}

function panelAt(px, py) {
  for (let i = 0; i < PANELS.length; i++) {
    const p = PANELS[i];
    if (px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h) {
      return { panel: i, x: (px - p.x) / p.w, y: (py - p.y) / p.h };
    }
  }
  return null;
}

function inButton(btn, px, py) {
  return px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h;
}

function nextPainting() {
  if (!round) { startPainting(progress.next); return; }
  if (round.phase === 'cleared') startPainting(round.index + 1);
  else if (round.phase === 'locked' || round.phase === 'swept') startPainting(round.index);
  else startPainting(round.index + 1);
}

canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * W;
  const py = ((event.clientY - rect.top) / rect.height) * H;

  if (screen === 'atlas') {
    const gi = atlasCardAt(px, py);
    if (gi >= 0) {
      // Enter at the first unauthenticated night of that gallery.
      let night = 0;
      while (night < 5 && progress.stars[gi * 6 + night]) night++;
      sfx.clickSound();
      startPainting(gi * 6 + night);
      return;
    }
    if (py > 700) { sfx.clickSound(); startPainting(progress.next); }
    return;
  }

  if (round.phase === 'paused') {
    if (inButton(BUTTONS.resume, px, py)) { togglePause(round); sfx.clickSound(); }
    return;
  }
  if (inButton(BUTTONS.uv, px, py)) {
    if (useUvTorch(round).result === 'uv') sfx.uvSound();
    afterAction();
    return;
  }
  if (inButton(BUTTONS.pause, px, py)) { togglePause(round); sfx.clickSound(); return; }
  if (inButton(BUTTONS.atlas, px, py)) { screen = 'atlas'; sfx.clickSound(); return; }
  if (inButton(BUTTONS.next, px, py)) { sfx.clickSound(); nextPainting(); return; }

  const hit = panelAt(px, py);
  if (hit && round.phase === 'playing') {
    banner = null;
    mark(hit.x, hit.y);
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (screen === 'atlas') {
    if (key === 'enter' || key === ' ') { event.preventDefault(); startPainting(progress.next); }
    return;
  }
  if (key === 'escape') { screen = 'atlas'; return; }
  if (key === 'p') { togglePause(round); return; }
  if (key === 'm') { sfx.toggleMute(); return; }
  if (key === 'enter' && round.phase !== 'playing') { nextPainting(); return; }
  if (round.phase !== 'playing') return;
  if (key === 'h' || key === 'u') {
    if (useUvTorch(round).result === 'uv') sfx.uvSound();
    afterAction();
    return;
  }
  if (key === 'tab') {
    event.preventDefault();
    crosshair = crosshair
      ? { ...crosshair, panel: 1 - crosshair.panel }
      : { panel: 0, x: 0.5, y: 0.5 };
    return;
  }
  const step = event.shiftKey ? 0.02 : 0.055;
  if (key.startsWith('arrow')) {
    event.preventDefault();
    if (!crosshair) crosshair = { panel: 0, x: 0.5, y: 0.5 };
    if (key === 'arrowleft') crosshair.x = Math.max(0.01, crosshair.x - step);
    if (key === 'arrowright') crosshair.x = Math.min(0.99, crosshair.x + step);
    if (key === 'arrowup') crosshair.y = Math.max(0.01, crosshair.y - step);
    if (key === 'arrowdown') crosshair.y = Math.min(0.99, crosshair.y + step);
    return;
  }
  if ((key === 'enter' || key === ' ') && crosshair) {
    event.preventDefault();
    banner = null;
    mark(crosshair.x, crosshair.y);
  }
});

// Boot: screenshot hook, direct painting link, or the atlas.
if (shot) {
  startPainting(shotPainting(shot));
  const applied = applyShot(round, shot);
  banner = applied?.banner || null;
  afterAction();
} else if (params.has('painting')) {
  startPainting(Number(params.get('painting')) - 1 || 0);
} else {
  round = newRound(progress.next);
}

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  if (screen === 'play' && round && !shot) {
    tick(round, dt);
    afterAction();
  }
  draw(ctx, {
    screen,
    round,
    progress,
    nextIndex: progress.next,
    crosshair,
    banner,
    now: nowMs / 1000,
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for the headless playthrough: real state, no cheats
// beyond what the rules already expose to tests.
window.__fakeframe = {
  get screen() { return screen; },
  get round() { return round; },
  startPainting,
  mark,
  useUv: () => useUvTorch(round),
  toAtlas: () => { screen = 'atlas'; },
};
