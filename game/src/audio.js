// All sound is WebAudio synthesis — a hushed museum at night: soft
// chimes for tells, a low laser buzz for alarms, a UV hum for the
// torch. No audio files, no network.

let ctx = null;
let muted = false;

function ensure() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

// The chime climbs a pentatonic ladder with the streak.
export function foundSound(streak) {
  const ladder = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
  const note = ladder[Math.min(streak - 1, ladder.length - 1)] || 523.25;
  tone(note, 0.35, 'sine', 0.09);
  tone(note * 2, 0.22, 'sine', 0.035, 0.02);
}

export function alarmSound() {
  tone(196, 0.28, 'sawtooth', 0.05, 0, 130);
  tone(98, 0.34, 'square', 0.03, 0.02, 73);
}

export function uvSound() {
  tone(1244, 0.5, 'triangle', 0.04, 0, 1866);
  tone(622, 0.5, 'sine', 0.03);
}

export function clearedSound() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.5, 'sine', 0.08, i * 0.11));
}

export function lockedSound() {
  [392, 329.63, 261.63].forEach((f, i) => tone(f, 0.45, 'triangle', 0.07, i * 0.16));
}

export function clickSound() {
  tone(740, 0.07, 'triangle', 0.03);
}
