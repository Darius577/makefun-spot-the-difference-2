// The night authenticator's rules, pure and shared verbatim between
// the browser and the Node tests. No DOM, no canvas, no clock of its
// own: the caller feeds it seconds and clicks, it answers with state.

import { generatePainting } from './scenes.js';
import { forgePainting, tellAt } from './differences.js';

export const MAX_ALARMS = 3;      // three laser trips lock the gallery
export const ALARM_PENALTY = 8;   // seconds burned per wrong click
export const UV_CHARGES = 3;      // ultraviolet torch uses per painting
export const UV_COST = 200;       // points per torch sweep
export const BASE_POINTS = 300;   // per tell, before streak bonus

export function newRound(index) {
  const painting = generatePainting(index);
  const { forgery, tells } = forgePainting(painting);
  return {
    index,
    info: painting.info,
    original: painting.objects,
    forgery,
    tells,
    found: new Set(),
    alarms: 0,
    streak: 0,
    bestStreak: 0,
    score: 0,
    uvLeft: UV_CHARGES,
    uvTellId: null,
    uvUntil: 0,
    secondsLeft: painting.info.seconds,
    elapsed: 0,
    phase: 'playing', // playing | paused | cleared | locked | swept
    lastEvent: null,  // {kind:'found'|'alarm'|'uv', tellId?, x, y, at}
  };
}

export function remaining(round) {
  return round.tells.length - round.found.size;
}

export function markAt(round, x, y) {
  if (round.phase !== 'playing') return { result: 'ignored' };
  const tell = tellAt(round.tells, x, y);
  if (tell && !round.found.has(tell.id)) {
    round.found.add(tell.id);
    round.streak += 1;
    round.bestStreak = Math.max(round.bestStreak, round.streak);
    const gained = BASE_POINTS + (round.streak - 1) * 75;
    round.score += gained;
    if (round.uvTellId === tell.id) round.uvTellId = null;
    round.lastEvent = { kind: 'found', tellId: tell.id, x: tell.x, y: tell.y, gained, at: round.elapsed };
    if (remaining(round) === 0) {
      round.phase = 'cleared';
      round.score += Math.round(round.secondsLeft) * 10;
    }
    return { result: 'found', tell, gained };
  }
  if (tell && round.found.has(tell.id)) return { result: 'already', tell };
  // A wrong mark trips the laser grid.
  round.alarms += 1;
  round.streak = 0;
  round.secondsLeft = Math.max(0, round.secondsLeft - ALARM_PENALTY);
  round.lastEvent = { kind: 'alarm', x, y, at: round.elapsed };
  if (round.alarms >= MAX_ALARMS) round.phase = 'locked';
  else if (round.secondsLeft <= 0) round.phase = 'swept';
  return { result: 'alarm', alarms: round.alarms };
}

export function useUvTorch(round) {
  if (round.phase !== 'playing' || round.uvLeft <= 0) return { result: 'ignored' };
  const unfound = round.tells.filter((t) => !round.found.has(t.id));
  if (unfound.length === 0) return { result: 'ignored' };
  // The torch reveals the tell nearest the top-left first — a
  // deterministic, learnable behaviour, never a random tease.
  const tell = unfound.slice().sort((a, b) => (a.y - b.y) || (a.x - b.x))[0];
  round.uvLeft -= 1;
  round.score = Math.max(0, round.score - UV_COST);
  round.uvTellId = tell.id;
  round.uvUntil = round.elapsed + 2.6;
  round.lastEvent = { kind: 'uv', tellId: tell.id, x: tell.x, y: tell.y, at: round.elapsed };
  return { result: 'uv', tell };
}

export function tick(round, dt) {
  if (round.phase !== 'playing') return round.phase;
  round.elapsed += dt;
  round.secondsLeft -= dt;
  if (round.uvTellId !== null && round.elapsed > round.uvUntil) round.uvTellId = null;
  if (round.secondsLeft <= 0) {
    round.secondsLeft = 0;
    round.phase = 'swept';
  }
  return round.phase;
}

export function togglePause(round) {
  if (round.phase === 'playing') round.phase = 'paused';
  else if (round.phase === 'paused') round.phase = 'playing';
  return round.phase;
}

// 1-3 brass stars per authenticated painting; 324 across the museum.
export function starsFor(round) {
  if (round.phase !== 'cleared') return 0;
  let stars = 1;
  if (round.alarms === 0) stars += 1;
  if (round.secondsLeft >= round.info.seconds * 0.35) stars += 1;
  return stars;
}
