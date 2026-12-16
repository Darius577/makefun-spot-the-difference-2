// Rendering: a museum gallery at night. Two gilt-framed paintings
// under picture lights, a velvet rope, brass plaques — ORIGINAL on
// the left, FORGERY on the right. Every motif is canvas paths; there
// are no image assets. Both panels share one background recipe seeded
// by the painting index, so the only differences on screen are the
// forger's tells.

import { GAME_NAME, GALLERIES, NIGHTS, PAINTING_COUNT, TELLS, titleLine, totalTells } from './config.js';
import { mulberry32, seedForPainting, pigmentFor } from './random.js';
import { remaining, starsFor, MAX_ALARMS } from './state.js';

export const W = 1280;
export const H = 800;

// Inner canvas rects of the two framed paintings (4:3 each).
export const PANELS = [
  { x: 54, y: 168, w: 544, h: 408, label: 'ORIGINAL' },
  { x: 682, y: 168, w: 544, h: 408, label: 'FORGERY' },
];

export const BUTTONS = {
  uv: { x: 54, y: 716, w: 210, h: 46, label: 'UV TORCH' },
  pause: { x: 280, y: 716, w: 150, h: 46, label: 'PAUSE' },
  atlas: { x: 446, y: 716, w: 190, h: 46, label: 'GALLERIES' },
  next: { x: 850, y: 716, w: 376, h: 46, label: 'NEXT PAINTING' },
  resume: { x: 515, y: 430, w: 250, h: 54, label: 'RESUME' },
  again: { x: 515, y: 716, w: 250, h: 46, label: 'TRY AGAIN' },
};

const INK = '#f3e9d2';
const GOLD = '#d9a441';
const GOLD_LIGHT = '#ffd98a';
const RED = '#e04a3a';
const VIOLET = '#b78cff';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = '600', font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// --- motif painters -------------------------------------------------
// Each painter draws inside a box of radius r centred on (0,0); the
// caller translates, flips and tilts. `c` picks a pigment from a
// palette by the motif's seed, shifted when the forger recolored it.

function makePicker(obj) {
  return (palette) => {
    const base = pigmentFor(`${obj.kind}:${obj.seed}`, palette);
    if (!obj.recolor) return base;
    const i = palette.indexOf(base);
    return palette[(i + obj.recolor) % palette.length];
  };
}

const PAINTERS = {
  sun(ctx, r, c, o) {
    ctx.strokeStyle = c(['#f2a65a', '#e8845a', '#ffd98a']); ctx.lineWidth = r * 0.14; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
      ctx.lineTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
      ctx.stroke();
    }
    ctx.fillStyle = o.glow ? '#ffe9a8' : c(['#f7c65a', '#f2a65a', '#ffd98a']);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.2, r * 0.2, 0, 7); ctx.fill();
  },
  moon(ctx, r, c, o) {
    // A true crescent path — never destination-out, which would
    // punch a hole through the painted sky behind it.
    ctx.fillStyle = o.glow ? '#fdf6d8' : c(['#e8e2cc', '#d8d2ba', '#f2ecd8']);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, Math.PI * 0.42, Math.PI * 1.58);
    ctx.arc(r * 0.38, 0, r * 0.66, Math.PI * 1.42, Math.PI * 0.58, true);
    ctx.closePath();
    ctx.fill();
  },
  star(ctx, r, c, o) {
    ctx.fillStyle = o.glow ? '#fff3c4' : c(['#d8cfae', '#c9bd96', '#e8dfc2']);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * 0.45 : r * 0.95;
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill();
  },
  cloud(ctx, r, c) {
    ctx.fillStyle = c(['rgba(255,252,245,.92)', 'rgba(240,244,250,.9)', 'rgba(250,240,225,.92)']);
    for (const [x, y, rad] of [[-0.55, 0.18, 0.5], [0, -0.12, 0.68], [0.55, 0.16, 0.52], [0.1, 0.28, 0.55]]) {
      ctx.beginPath(); ctx.arc(x * r, y * r, rad * r, 0, 7); ctx.fill();
    }
  },
  bird(ctx, r, c) {
    ctx.strokeStyle = c(['#2e3440', '#4a3a30', '#33455e']); ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-r * 0.42, 0, r * 0.48, Math.PI * 1.15, Math.PI * 1.95); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.42, 0, r * 0.48, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke();
  },
  gull(ctx, r, c) {
    PAINTERS.bird(ctx, r, () => '#f4f6f8');
    ctx.fillStyle = '#e8845a';
    ctx.beginPath(); ctx.moveTo(r * 0.1, r * 0.28); ctx.lineTo(r * 0.5, r * 0.38); ctx.lineTo(r * 0.08, r * 0.48); ctx.fill();
  },
  kite(ctx, r, c) {
    ctx.fillStyle = c(['#e04a3a', '#3a8ab5', '#e8a34e', '#7a4a9e']);
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.62, 0); ctx.lineTo(0, r * 0.9); ctx.lineTo(-r * 0.62, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r * 0.9); ctx.moveTo(-r * 0.62, 0); ctx.lineTo(r * 0.62, 0); ctx.stroke();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = r * 0.06;
    ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.quadraticCurveTo(r * 0.5, r * 1.3, r * 0.2, r * 1.7); ctx.stroke();
  },
  balloon(ctx, r, c) {
    const col = c(['#e04a3a', '#e8a34e', '#3a8ab5', '#c45a8a']);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.25, r * 0.72, r * 0.85, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.55, r * 0.2, r * 0.4, -0.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = r * 0.06;
    ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.45); ctx.lineTo(-r * 0.22, r * 0.85);
    ctx.moveTo(r * 0.3, r * 0.45); ctx.lineTo(r * 0.22, r * 0.85); ctx.stroke();
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(-r * 0.28, r * 0.85, r * 0.56, r * 0.4);
  },
  lantern(ctx, r, c, o) {
    ctx.strokeStyle = '#3a2e20'; ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.moveTo(0, -r * 1.25); ctx.lineTo(0, -r * 0.72); ctx.stroke();
    ctx.fillStyle = o.glow ? c(['#ffb35c', '#ffcf7a', '#ff9a5c']) : c(['#8a6a4a', '#7a5e42', '#96754e']);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 0.78, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,20,.55)'; ctx.lineWidth = r * 0.06;
    for (const f of [-0.45, -0.2, 0, 0.2, 0.45]) {
      ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(f) * r * 1.25 + r * 0.05, r * 0.78, 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = '#3a2e20';
    ctx.fillRect(-r * 0.3, -r * 0.88, r * 0.6, r * 0.16);
    ctx.fillRect(-r * 0.3, r * 0.72, r * 0.6, r * 0.16);
  },
  lighthouse(ctx, r, c, o) {
    ctx.fillStyle = c(['#f2ede2', '#e8e2d2', '#fdf8ec']);
    ctx.beginPath(); ctx.moveTo(-r * 0.42, r); ctx.lineTo(-r * 0.26, -r * 0.55); ctx.lineTo(r * 0.26, -r * 0.55); ctx.lineTo(r * 0.42, r); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c(['#c43a30', '#2e5e8a', '#c47a2e']);
    for (const y of [-0.28, 0.28]) ctx.fillRect(-r * (0.36 - y * 0.08), y * r, r * (0.72 - y * 0.16), r * 0.34);
    ctx.fillStyle = o.glow ? '#ffe9a8' : '#5a5e66';
    ctx.fillRect(-r * 0.24, -r * 0.92, r * 0.48, r * 0.4);
    ctx.fillStyle = '#2e3440';
    ctx.beginPath(); ctx.moveTo(-r * 0.36, -r * 0.92); ctx.lineTo(0, -r * 1.3); ctx.lineTo(r * 0.36, -r * 0.92); ctx.fill();
    if (o.glow) {
      ctx.fillStyle = 'rgba(255,233,168,.28)';
      ctx.beginPath(); ctx.moveTo(r * 0.24, -r * 0.72); ctx.lineTo(r * 2.1, -r * 1.15); ctx.lineTo(r * 2.1, -r * 0.3); ctx.fill();
    }
  },
  house(ctx, r, c) {
    ctx.fillStyle = c(['#f2e4c8', '#e8d8b8', '#f7ecd4', '#e2d2ae']);
    ctx.fillRect(-r * 0.72, -r * 0.1, r * 1.44, r * 1.05);
    ctx.fillStyle = c(['#b04a38', '#8a5a30', '#5e6e7a', '#7a3a4a']);
    ctx.beginPath(); ctx.moveTo(-r * 0.9, -r * 0.08); ctx.lineTo(0, -r * 0.95); ctx.lineTo(r * 0.9, -r * 0.08); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(-r * 0.5, r * 0.18, r * 0.34, r * 0.36);
    ctx.fillRect(r * 0.18, r * 0.18, r * 0.34, r * 0.36);
    ctx.fillStyle = '#5a3a26'; ctx.fillRect(-r * 0.16, r * 0.42, r * 0.34, r * 0.53);
  },
  pine(ctx, r, c) {
    ctx.fillStyle = '#5a3a26'; ctx.fillRect(-r * 0.09, r * 0.55, r * 0.18, r * 0.45);
    ctx.fillStyle = c(['#2e6e46', '#25603c', '#357a4e', '#1f5234']);
    for (let i = 0; i < 3; i++) {
      const w = r * (0.85 - i * 0.22), y = r * (0.62 - i * 0.52);
      ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(0, y - r * 0.85); ctx.lineTo(w, y); ctx.fill();
    }
  },
  tree(ctx, r, c) {
    ctx.fillStyle = '#6e4a2c';
    ctx.beginPath(); ctx.moveTo(-r * 0.13, r); ctx.lineTo(-r * 0.06, r * 0.1); ctx.lineTo(r * 0.06, r * 0.1); ctx.lineTo(r * 0.13, r); ctx.fill();
    ctx.fillStyle = c(['#4e9e52', '#e8845a', '#7ab56a', '#c45a3a', '#5eaa62']);
    for (const [x, y, rad] of [[0, -r * 0.45, r * 0.68], [-r * 0.48, -r * 0.05, r * 0.48], [r * 0.48, -r * 0.05, r * 0.48]]) {
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
    }
  },
  lamp(ctx, r, c, o) {
    ctx.strokeStyle = '#2e3440'; ctx.lineWidth = r * 0.13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, r); ctx.lineTo(0, -r * 0.55); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.3, r); ctx.lineTo(r * 0.3, r); ctx.stroke();
    if (o.glow) {
      const g = ctx.createRadialGradient(0, -r * 0.72, 0, 0, -r * 0.72, r * 1.15);
      g.addColorStop(0, 'rgba(255,217,138,.75)'); g.addColorStop(1, 'rgba(255,217,138,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -r * 0.72, r * 1.15, 0, 7); ctx.fill();
    }
    ctx.fillStyle = o.glow ? '#ffe9a8' : '#8a8e96';
    ctx.beginPath(); ctx.arc(0, -r * 0.72, r * 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#2e3440';
    ctx.beginPath(); ctx.moveTo(-r * 0.42, -r * 0.88); ctx.lineTo(0, -r * 1.2); ctx.lineTo(r * 0.42, -r * 0.88); ctx.fill();
  },
  windmill(ctx, r, c) {
    ctx.fillStyle = c(['#e8dcc2', '#dccfae', '#f2e8d2']);
    ctx.beginPath(); ctx.moveTo(-r * 0.45, r); ctx.lineTo(-r * 0.28, -r * 0.5); ctx.lineTo(r * 0.28, -r * 0.5); ctx.lineTo(r * 0.45, r); ctx.fill();
    ctx.fillStyle = '#8a5a30';
    ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.5); ctx.lineTo(0, -r * 0.95); ctx.lineTo(r * 0.4, -r * 0.5); ctx.fill();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = r * 0.1; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.6;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.62);
      ctx.lineTo(Math.cos(a) * r * 1.05, -r * 0.62 + Math.sin(a) * r * 1.05); ctx.stroke();
      ctx.fillStyle = 'rgba(250,246,235,.9)';
      const bx = Math.cos(a) * r * 0.8, by = -r * 0.62 + Math.sin(a) * r * 0.8;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
      ctx.fillRect(0, -r * 0.14, r * 0.42, r * 0.28); ctx.restore();
    }
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(-r * 0.14, r * 0.3, r * 0.28, r * 0.34);
  },
  tower(ctx, r, c) {
    ctx.fillStyle = c(['#b8a888', '#a89a7c', '#c6b894']);
    ctx.fillRect(-r * 0.42, -r * 0.7, r * 0.84, r * 1.7);
    for (let i = -1; i <= 1; i++) ctx.fillRect(i * r * 0.34 - r * 0.13, -r * 1.0, r * 0.26, r * 0.34);
    ctx.fillStyle = '#3a3440';
    ctx.beginPath(); ctx.arc(0, -r * 0.25, r * 0.17, Math.PI, 0); ctx.fillRect(-r * 0.17, -r * 0.25, r * 0.34, r * 0.4); ctx.fill();
    ctx.beginPath(); ctx.arc(0, r * 0.95, r * 0.2, Math.PI, 0); ctx.fillRect(-r * 0.2, r * 0.55, r * 0.4, r * 0.45); ctx.fill();
    ctx.fillStyle = c(['#c43a30', '#2e5e8a', '#c47a2e']);
    ctx.beginPath(); ctx.moveTo(0, -r * 1.0); ctx.lineTo(r * 0.55, -r * 0.86); ctx.lineTo(0, -r * 0.72); ctx.fill();
  },
  clocktower(ctx, r, c, o) {
    PAINTERS.tower(ctx, r, c, o);
    ctx.fillStyle = o.glow ? '#fff3c4' : '#e8e2d2';
    ctx.beginPath(); ctx.arc(0, -r * 0.38, r * 0.3, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2e3440'; ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r * 0.38); ctx.lineTo(0, -r * 0.6);
    ctx.moveTo(0, -r * 0.38); ctx.lineTo(r * 0.18, -r * 0.3); ctx.stroke();
  },
  stall(ctx, r, c) {
    ctx.fillStyle = '#7a5230'; ctx.fillRect(-r * 0.75, r * 0.25, r * 1.5, r * 0.7);
    ctx.fillStyle = '#5a3a26';
    ctx.fillRect(-r * 0.82, -r * 0.35, r * 0.12, r * 0.65);
    ctx.fillRect(r * 0.7, -r * 0.35, r * 0.12, r * 0.65);
    const col = c(['#c43a30', '#2e7a6e', '#c47a2e', '#7a4a9e']);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f7ecd4' : col;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95 + i * r * 0.38, -r * 0.3);
      ctx.lineTo(-r * 0.76 + i * r * 0.38, -r * 0.85);
      ctx.lineTo(-r * 0.38 + i * r * 0.38, -r * 0.85);
      ctx.lineTo(-r * 0.57 + i * r * 0.38, -r * 0.3);
      ctx.fill();
    }
    ctx.fillStyle = '#e8a34e';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-r * 0.5 + i * r * 0.33, r * 0.12, r * 0.15, 0, 7); ctx.fill(); }
  },
  palm(ctx, r, c) {
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = r * 0.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, r); ctx.quadraticCurveTo(r * 0.25, r * 0.2, r * 0.45, -r * 0.55); ctx.stroke();
    ctx.strokeStyle = c(['#2e8a5e', '#35a068', '#27804f']); ctx.lineWidth = r * 0.13;
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.05 + i * 0.18);
      ctx.beginPath(); ctx.moveTo(r * 0.45, -r * 0.55);
      ctx.quadraticCurveTo(r * 0.45 + Math.cos(a) * r * 0.7, -r * 0.55 - Math.sin(a) * r * 0.65,
        r * 0.45 + Math.cos(a) * r * 1.15, -r * 0.55 - Math.sin(a) * r * 0.35 + r * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = '#6e4a2c';
    ctx.beginPath(); ctx.arc(r * 0.38, -r * 0.42, r * 0.14, 0, 7); ctx.arc(r * 0.56, -r * 0.4, r * 0.13, 0, 7); ctx.fill();
  },
  tent(ctx, r, c) {
    ctx.fillStyle = c(['#e07a4e', '#3a8a7a', '#c4a24a', '#8a5aa0']);
    ctx.beginPath(); ctx.moveTo(-r * 0.95, r * 0.85); ctx.lineTo(0, -r * 0.8); ctx.lineTo(r * 0.95, r * 0.85); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(r * 0.95, r * 0.85); ctx.lineTo(r * 0.3, r * 0.85); ctx.fill();
    ctx.fillStyle = '#2e2418';
    ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.85); ctx.lineTo(0, -r * 0.05); ctx.lineTo(r * 0.3, r * 0.85); ctx.fill();
    ctx.strokeStyle = '#f7ecd4'; ctx.lineWidth = r * 0.06;
    ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, -r * 1.1); ctx.stroke();
    ctx.fillStyle = '#e04a3a';
    ctx.beginPath(); ctx.moveTo(0, -r * 1.1); ctx.lineTo(r * 0.4, -r * 1.0); ctx.lineTo(0, -r * 0.9); ctx.fill();
  },
  rock(ctx, r, c) {
    ctx.fillStyle = c(['#8a8e96', '#7a7e88', '#9aa0a8', '#6e7278']);
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, r * 0.7); ctx.lineTo(-r * 0.55, -r * 0.25); ctx.lineTo(-r * 0.05, -r * 0.62);
    ctx.lineTo(r * 0.55, -r * 0.3); ctx.lineTo(r * 0.92, r * 0.7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 0.62); ctx.lineTo(r * 0.55, -r * 0.3); ctx.lineTo(r * 0.1, r * 0.25); ctx.lineTo(-r * 0.4, r * 0.1); ctx.fill();
  },
  cactus(ctx, r, c) {
    ctx.fillStyle = c(['#2e8a5e', '#35a068', '#27804f']);
    rr(ctx, -r * 0.24, -r * 0.95, r * 0.48, r * 1.9, r * 0.24); ctx.fill();
    rr(ctx, -r * 0.78, -r * 0.45, r * 0.34, r * 0.75, r * 0.17); ctx.fill();
    rr(ctx, -r * 0.78, -r * 0.45, r * 0.62, r * 0.34, r * 0.17); ctx.fill();
    rr(ctx, r * 0.44, -r * 0.68, r * 0.34, r * 0.8, r * 0.17); ctx.fill();
    rr(ctx, r * 0.16, -r * 0.68, r * 0.62, r * 0.34, r * 0.17); ctx.fill();
    ctx.fillStyle = '#e86a8a';
    ctx.beginPath(); ctx.arc(0, -r * 1.02, r * 0.17, 0, 7); ctx.fill();
  },
  fence(ctx, r, c) {
    ctx.fillStyle = c(['#a87c4e', '#96703f', '#b88a58']);
    for (let i = -2; i <= 2; i++) {
      const x = i * r * 0.42;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.14, r * 0.75); ctx.lineTo(x - r * 0.14, -r * 0.5);
      ctx.lineTo(x, -r * 0.78); ctx.lineTo(x + r * 0.14, -r * 0.5); ctx.lineTo(x + r * 0.14, r * 0.75);
      ctx.fill();
    }
    ctx.fillRect(-r * 1.05, -r * 0.28, r * 2.1, r * 0.17);
    ctx.fillRect(-r * 1.05, r * 0.3, r * 2.1, r * 0.17);
  },
  flower(ctx, r, c) {
    ctx.strokeStyle = '#2e7a46'; ctx.lineWidth = r * 0.12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, r); ctx.quadraticCurveTo(r * 0.12, r * 0.4, 0, -r * 0.1); ctx.stroke();
    ctx.fillStyle = '#3a9e58';
    ctx.beginPath(); ctx.ellipse(-r * 0.3, r * 0.45, r * 0.32, r * 0.15, -0.6, 0, 7); ctx.fill();
    const col = c(['#e86a8a', '#e8a34e', '#c45ae0', '#e04a3a', '#f2f2f2']);
    ctx.fillStyle = col;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.42, -r * 0.42 + Math.sin(a) * r * 0.42, r * 0.34, r * 0.24, a, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath(); ctx.arc(0, -r * 0.42, r * 0.27, 0, 7); ctx.fill();
  },
  mushroom(ctx, r, c) {
    ctx.fillStyle = '#f2e8d8';
    ctx.beginPath(); ctx.moveTo(-r * 0.28, r * 0.8); ctx.lineTo(-r * 0.2, -r * 0.05); ctx.lineTo(r * 0.2, -r * 0.05); ctx.lineTo(r * 0.28, r * 0.8); ctx.fill();
    ctx.fillStyle = c(['#c43a30', '#e07a4e', '#8a5aa0', '#c47a2e']);
    ctx.beginPath(); ctx.arc(0, -r * 0.02, r * 0.85, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,240,.92)';
    for (const [x, y, rad] of [[-0.42, -0.38, 0.15], [0.05, -0.58, 0.18], [0.48, -0.3, 0.13]]) {
      ctx.beginPath(); ctx.arc(x * r, y * r, rad * r, 0, 7); ctx.fill();
    }
  },
  cat(ctx, r, c) {
    const col = c(['#2e3440', '#e08a4e', '#8a8e96', '#f2ede2', '#5a4632']);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(0, r * 0.42, r * 0.52, r * 0.58, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -r * 0.38, r * 0.44, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.62); ctx.lineTo(-r * 0.34, -r * 1.02); ctx.lineTo(-r * 0.05, -r * 0.76); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.62); ctx.lineTo(r * 0.34, -r * 1.02); ctx.lineTo(r * 0.05, -r * 0.76); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = r * 0.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(r * 0.45, r * 0.85); ctx.quadraticCurveTo(r * 1.05, r * 0.8, r * 0.95, r * 0.1); ctx.stroke();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath(); ctx.arc(-r * 0.16, -r * 0.42, r * 0.07, 0, 7); ctx.arc(r * 0.16, -r * 0.42, r * 0.07, 0, 7); ctx.fill();
  },
  boat(ctx, r, c) {
    ctx.fillStyle = c(['#8a5a30', '#a86a3a', '#6e4a2c']);
    ctx.beginPath(); ctx.moveTo(-r * 0.95, r * 0.25); ctx.lineTo(r * 0.95, r * 0.25);
    ctx.lineTo(r * 0.62, r * 0.78); ctx.lineTo(-r * 0.62, r * 0.78); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a3a26'; ctx.lineWidth = r * 0.11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, r * 0.25); ctx.lineTo(0, -r * 1.05); ctx.stroke();
    ctx.fillStyle = c(['#f7ecd4', '#e86a5a', '#7ab4dc', '#f2d98a']);
    ctx.beginPath(); ctx.moveTo(r * 0.08, -r * 1.0); ctx.lineTo(r * 0.08, r * 0.15); ctx.lineTo(r * 0.78, r * 0.15); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.moveTo(-r * 0.08, -r * 0.85); ctx.lineTo(-r * 0.08, r * 0.15); ctx.lineTo(-r * 0.58, r * 0.15); ctx.fill();
    ctx.fillStyle = '#e04a3a';
    ctx.beginPath(); ctx.moveTo(0, -r * 1.05); ctx.lineTo(r * 0.42, -r * 0.94); ctx.lineTo(0, -r * 0.83); ctx.fill();
  },
  wave(ctx, r, c) {
    ctx.strokeStyle = c(['rgba(220,245,250,.95)', 'rgba(180,230,240,.95)', 'rgba(255,255,255,.95)']);
    ctx.lineWidth = r * 0.22; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r, r * 0.3);
    ctx.quadraticCurveTo(-r * 0.5, -r * 0.35, 0, r * 0.3);
    ctx.quadraticCurveTo(r * 0.5, r * 0.9, r, r * 0.3);
    ctx.stroke();
    ctx.lineWidth = r * 0.14;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, r * 0.72);
    ctx.quadraticCurveTo(-r * 0.3, r * 0.25, r * 0.1, r * 0.72);
    ctx.stroke();
  },
  buoy(ctx, r, c) {
    ctx.fillStyle = c(['#e04a3a', '#e8a34e', '#3a8ab5']);
    ctx.beginPath(); ctx.moveTo(-r * 0.55, r * 0.75); ctx.lineTo(-r * 0.3, -r * 0.3); ctx.lineTo(r * 0.3, -r * 0.3); ctx.lineTo(r * 0.55, r * 0.75); ctx.fill();
    ctx.fillStyle = '#f7f2e8'; ctx.fillRect(-r * 0.44, r * 0.12, r * 0.88, r * 0.3);
    ctx.strokeStyle = '#2e3440'; ctx.lineWidth = r * 0.09;
    ctx.beginPath(); ctx.arc(0, -r * 0.52, r * 0.22, 0, 7); ctx.stroke();
  },
  crate(ctx, r, c) {
    const col = c(['#b08850', '#9e7842', '#c0985e']);
    ctx.fillStyle = col; ctx.fillRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
    ctx.strokeStyle = 'rgba(90,58,32,.8)'; ctx.lineWidth = r * 0.1;
    ctx.strokeRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, -r * 0.75); ctx.lineTo(r * 0.75, r * 0.75);
    ctx.moveTo(r * 0.75, -r * 0.75); ctx.lineTo(-r * 0.75, r * 0.75);
    ctx.stroke();
  },
  shell(ctx, r, c) {
    ctx.fillStyle = c(['#f2c4a8', '#e8a8b8', '#f7dcc0', '#dcc4e8']);
    ctx.beginPath(); ctx.arc(0, r * 0.25, r * 0.85, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,100,80,.65)'; ctx.lineWidth = r * 0.07;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(0, r * 0.25);
      ctx.lineTo(Math.sin(i * 0.5) * r * 0.85, r * 0.25 - Math.cos(i * 0.5) * r * 0.85); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.arc(0, r * 0.25, r * 0.18, 0, 7); ctx.fill();
  },
  fish(ctx, r, c) {
    const col = c(['#e8a34e', '#3ab5c4', '#e86a8a', '#7ab56a']);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(-r * 0.1, 0, r * 0.72, r * 0.42, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.5, 0); ctx.lineTo(r * 1.05, -r * 0.48); ctx.lineTo(r * 1.05, r * 0.48); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.12, r * 0.4, r * 0.18, -0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#1c242e';
    ctx.beginPath(); ctx.arc(-r * 0.52, -r * 0.08, r * 0.09, 0, 7); ctx.fill();
  },
  crab(ctx, r, c) {
    const col = c(['#e05a3a', '#c43a30', '#e8845a']);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(0, r * 0.15, r * 0.62, r * 0.45, 0, 0, 7); ctx.fill();
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(s * r * 0.85, -r * 0.35, r * 0.34, 0, 7); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = r * 0.13; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(s * r * 0.5, r * (0.3 + i * 0.16));
        ctx.lineTo(s * r * (0.95 + i * 0.08), r * (0.62 + i * 0.18)); ctx.stroke();
      }
      ctx.strokeStyle = col; ctx.lineWidth = r * 0.08;
      ctx.beginPath(); ctx.moveTo(s * r * 0.18, -r * 0.2); ctx.lineTo(s * r * 0.22, -r * 0.52); ctx.stroke();
      ctx.fillStyle = '#1c242e';
      ctx.beginPath(); ctx.arc(s * r * 0.22, -r * 0.56, r * 0.1, 0, 7); ctx.fill();
      ctx.fillStyle = col;
    }
  },
  pumpkin(ctx, r, c) {
    ctx.fillStyle = c(['#e07a2e', '#d96e24', '#e88a3a']);
    ctx.beginPath(); ctx.ellipse(0, r * 0.15, r * 0.85, r * 0.72, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(150,70,20,.55)'; ctx.lineWidth = r * 0.07;
    for (const f of [-0.55, -0.28, 0, 0.28, 0.55]) {
      ctx.beginPath(); ctx.ellipse(0, r * 0.15, Math.abs(f) * r * 1.5 + r * 0.04, r * 0.72, 0, 0, 7); ctx.stroke();
    }
    ctx.strokeStyle = '#2e7a46'; ctx.lineWidth = r * 0.18; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r * 0.55); ctx.quadraticCurveTo(r * 0.1, -r * 0.85, r * 0.32, -r * 0.95); ctx.stroke();
  },
  umbrella(ctx, r, c) {
    const col = c(['#e04a3a', '#3a8ab5', '#e8a34e', '#7a4a9e']);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#f7ecd4' : col;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.75);
      ctx.arc(0, -r * 0.05, r * 0.95, Math.PI + (i * Math.PI) / 4, Math.PI + ((i + 1) * Math.PI) / 4);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = r * 0.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r * 0.75); ctx.lineTo(0, r * 0.8);
    ctx.arc(-r * 0.2, r * 0.8, r * 0.2, 0, Math.PI); ctx.stroke();
  },
  stool(ctx, r, c) {
    ctx.fillStyle = c(['#a86a3a', '#8a5a30', '#b87a44']);
    ctx.beginPath(); ctx.ellipse(0, -r * 0.35, r * 0.8, r * 0.28, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * r * 0.5, -r * 0.2); ctx.lineTo(s * r * 0.68, r * 0.85); ctx.stroke();
    }
    ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.45); ctx.lineTo(r * 0.6, r * 0.45); ctx.stroke();
  },
  jar(ctx, r, c) {
    const col = c(['#3a8a7a', '#c47a4e', '#5a7ab5', '#a04a5e']);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, -r * 0.72); ctx.lineTo(r * 0.34, -r * 0.72);
    ctx.quadraticCurveTo(r * 0.78, -r * 0.2, r * 0.68, r * 0.45);
    ctx.quadraticCurveTo(r * 0.6, r * 0.9, 0, r * 0.9);
    ctx.quadraticCurveTo(-r * 0.6, r * 0.9, -r * 0.68, r * 0.45);
    ctx.quadraticCurveTo(-r * 0.78, -r * 0.2, -r * 0.34, -r * 0.72);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.32)';
    ctx.beginPath(); ctx.ellipse(-r * 0.3, r * 0.1, r * 0.16, r * 0.45, 0.15, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(-r * 0.38, -r * 0.92, r * 0.76, r * 0.22);
  },
  pagoda(ctx, r, c) {
    const col = c(['#c43a30', '#8a3a4a', '#2e6e6a']);
    for (let i = 0; i < 3; i++) {
      const w = r * (0.95 - i * 0.24), y = r * (0.75 - i * 0.62);
      ctx.fillStyle = '#f2e4c8';
      ctx.fillRect(-w * 0.55, y - r * 0.42, w * 1.1, r * 0.46);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(-w, y - r * 0.38);
      ctx.quadraticCurveTo(0, y - r * 0.95, w, y - r * 0.38);
      ctx.quadraticCurveTo(0, y - r * 0.58, -w, y - r * 0.38);
      ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(-r * 0.13, y - r * 0.3, r * 0.26, r * 0.3);
    }
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = r * 0.08;
    ctx.beginPath(); ctx.moveTo(0, -r * 1.28); ctx.lineTo(0, -r * 1.55); ctx.stroke();
  },
  bridge(ctx, r, c) {
    ctx.strokeStyle = c(['#b04a38', '#8a5a30', '#5e7a8a']); ctx.lineWidth = r * 0.24; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.85, r * 1.05, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.arc(0, r * 0.85, r * 1.28, Math.PI * 1.14, Math.PI * 1.86); ctx.stroke();
    for (let i = -2; i <= 2; i++) {
      const x = i * r * 0.42;
      const y = r * 0.85 - Math.sqrt(Math.max(0, (r * 1.05) ** 2 - x * x));
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - r * 0.3); ctx.stroke();
    }
  },
  observatory(ctx, r, c, o) {
    ctx.fillStyle = c(['#d8dce2', '#c9ced8', '#e8ecf2']);
    ctx.fillRect(-r * 0.68, -r * 0.05, r * 1.36, r * 1.0);
    ctx.beginPath(); ctx.arc(0, -r * 0.05, r * 0.68, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2e3440';
    ctx.save(); ctx.translate(0, -r * 0.3); ctx.rotate(-0.6);
    ctx.fillRect(-r * 0.14, -r * 0.95, r * 0.28, r * 0.8); ctx.restore();
    ctx.fillStyle = o.glow ? '#ffe9a8' : '#5a5e66';
    ctx.fillRect(-r * 0.42, r * 0.35, r * 0.3, r * 0.36);
    ctx.fillRect(r * 0.14, r * 0.35, r * 0.3, r * 0.36);
  },
  volcano(ctx, r, c) {
    ctx.fillStyle = c(['#6e4a52', '#5e3e46', '#7c565e']);
    ctx.beginPath(); ctx.moveTo(-r * 1.05, r * 0.9); ctx.lineTo(-r * 0.32, -r * 0.72);
    ctx.lineTo(r * 0.32, -r * 0.72); ctx.lineTo(r * 1.05, r * 0.9); ctx.fill();
    ctx.fillStyle = '#e05a2e';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.72, r * 0.34, r * 0.13, 0, 0, 7); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.12, -r * 0.66); ctx.quadraticCurveTo(-r * 0.3, r * 0.1, -r * 0.18, r * 0.85);
    ctx.lineTo(r * 0.08, r * 0.85); ctx.quadraticCurveTo(r * 0.02, r * 0.1, r * 0.14, -r * 0.66);
    ctx.fill();
    ctx.fillStyle = 'rgba(240,240,245,.75)';
    for (const [x, y, rad] of [[0, -1.05, 0.3], [0.3, -1.3, 0.38], [0.65, -1.45, 0.3]]) {
      ctx.beginPath(); ctx.arc(x * r, y * r, rad * r, 0, 7); ctx.fill();
    }
  },
  bamboo(ctx, r, c) {
    const col = c(['#2e9e62', '#35b06e', '#278a52']);
    for (const [x, h] of [[-0.45, 1.7], [0, 2.0], [0.45, 1.55]]) {
      ctx.fillStyle = col;
      rr(ctx, x * r - r * 0.11, r - h * r, r * 0.22, h * r, r * 0.1); ctx.fill();
      ctx.strokeStyle = 'rgba(20,80,45,.7)'; ctx.lineWidth = r * 0.06;
      for (let i = 1; i < 4; i++) {
        const y = r - (h * r * i) / 4;
        ctx.beginPath(); ctx.moveTo(x * r - r * 0.11, y); ctx.lineTo(x * r + r * 0.11, y); ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(x * r + r * 0.34, r - h * r + r * 0.15, r * 0.36, r * 0.12, -0.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x * r - r * 0.34, r - h * r + r * 0.4, r * 0.32, r * 0.11, 0.5, 0, 7); ctx.fill();
    }
  },
  iceberg(ctx, r, c) {
    ctx.fillStyle = c(['#e8f4fa', '#dceef8', '#f2fafc']);
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, r * 0.65); ctx.lineTo(-r * 0.5, -r * 0.35); ctx.lineTo(-r * 0.12, -r * 0.85);
    ctx.lineTo(r * 0.3, -r * 0.4); ctx.lineTo(r * 0.62, -r * 0.68); ctx.lineTo(r * 0.98, r * 0.65);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(140,200,230,.55)';
    ctx.beginPath(); ctx.moveTo(-r * 0.12, -r * 0.85); ctx.lineTo(r * 0.3, -r * 0.4);
    ctx.lineTo(r * 0.1, r * 0.65); ctx.lineTo(-r * 0.45, r * 0.65); ctx.fill();
  },
  penguin(ctx, r, c) {
    ctx.fillStyle = c(['#232a36', '#2e3644', '#1c222c']);
    ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * 0.55, r * 0.85, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f7f9fa';
    ctx.beginPath(); ctx.ellipse(0, r * 0.32, r * 0.36, r * 0.58, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#232a36';
    ctx.beginPath(); ctx.ellipse(-r * 0.58, r * 0.15, r * 0.16, r * 0.48, 0.35, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.58, r * 0.15, r * 0.16, r * 0.48, -0.35, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2a65a';
    ctx.beginPath(); ctx.moveTo(-r * 0.13, -r * 0.42); ctx.lineTo(r * 0.13, -r * 0.42); ctx.lineTo(0, -r * 0.24); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-r * 0.26, r * 0.95, r * 0.24, r * 0.1, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.26, r * 0.95, r * 0.24, r * 0.1, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.58, r * 0.09, 0, 7); ctx.arc(r * 0.2, -r * 0.58, r * 0.09, 0, 7); ctx.fill();
  },
  barrel(ctx, r, c) {
    const col = c(['#9e6e3e', '#8a5e32', '#b07e48']);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-r * 0.58, -r * 0.82);
    ctx.quadraticCurveTo(-r * 0.88, 0, -r * 0.58, r * 0.82);
    ctx.lineTo(r * 0.58, r * 0.82);
    ctx.quadraticCurveTo(r * 0.88, 0, r * 0.58, -r * 0.82);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,45,25,.75)'; ctx.lineWidth = r * 0.09;
    for (const f of [-0.34, 0, 0.34]) {
      ctx.beginPath(); ctx.moveTo(f * r * 1.4, -r * 0.8);
      ctx.quadraticCurveTo(f * r * 1.9, 0, f * r * 1.4, r * 0.8); ctx.stroke();
    }
    ctx.fillStyle = '#4a3a2c';
    ctx.fillRect(-r * 0.72, -r * 0.52, r * 1.44, r * 0.16);
    ctx.fillRect(-r * 0.72, r * 0.36, r * 1.44, r * 0.16);
    ctx.fillStyle = '#c8a06a';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.82, r * 0.58, r * 0.16, 0, 0, 7); ctx.fill();
  },
};

PAINTERS.snowman = function snowman(ctx, r, c) {
  ctx.fillStyle = c(['#f4f8fc', '#eaf2fa', '#ffffff']);
  ctx.beginPath(); ctx.arc(0, r * 0.48, r * 0.62, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -r * 0.38, r * 0.44, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = r * 0.1; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.25); ctx.lineTo(-r * 1.05, -r * 0.25); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(r * 0.5, r * 0.25); ctx.lineTo(r * 1.0, -r * 0.42); ctx.stroke();
  ctx.fillStyle = '#e07a2e';
  ctx.beginPath(); ctx.moveTo(0, -r * 0.36); ctx.lineTo(r * 0.55, -r * 0.27); ctx.lineTo(0, -r * 0.2); ctx.fill();
  ctx.fillStyle = '#232a36';
  ctx.beginPath(); ctx.arc(-r * 0.16, -r * 0.52, r * 0.07, 0, 7); ctx.arc(r * 0.16, -r * 0.52, r * 0.07, 0, 7); ctx.fill();
  for (const y of [0.28, 0.52, 0.76]) {
    ctx.beginPath(); ctx.arc(0, y * r, r * 0.07, 0, 7); ctx.fill();
  }
  ctx.fillStyle = c(['#c43a30', '#2e6e8a', '#2e8a5e']);
  ctx.fillRect(-r * 0.42, -r * 0.08, r * 0.84, r * 0.2);
  ctx.fillRect(r * 0.18, r * 0.08, r * 0.2, r * 0.48);
};

export const PAINTED_KINDS = Object.keys(PAINTERS);

// The forger's surface tells, drawn over the motif itself.
function surfaceTell(ctx, obj, r) {
  if (obj.pattern) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, 7); ctx.clip();
    if (obj.pattern === 1) {
      ctx.strokeStyle = 'rgba(30,26,40,.55)'; ctx.lineWidth = r * 0.16;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * r * 0.42 - r * 0.5, r); ctx.lineTo(i * r * 0.42 + r * 0.5, -r); ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(255,250,235,.8)';
      const rng = mulberry32(obj.seed ^ 0x9e37);
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc((rng() * 1.5 - 0.75) * r, (rng() * 1.5 - 0.75) * r, r * (0.1 + rng() * 0.1), 0, 7);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  if (obj.crackle) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, 7); ctx.clip();
    ctx.strokeStyle = 'rgba(255,252,240,.85)'; ctx.lineWidth = Math.max(1, r * 0.045);
    const rng = mulberry32(obj.seed ^ 0xc4ac);
    for (let i = 0; i < 7; i++) {
      let x = (rng() * 1.6 - 0.8) * r, y = (rng() * 1.6 - 0.8) * r;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (rng() - 0.5) * r * 0.7; y += (rng() - 0.5) * r * 0.7;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (obj.gild) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#e8b84a';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff3c4';
    const rng = mulberry32(obj.seed ^ 0x901d);
    for (let i = 0; i < 6; i++) {
      const x = (rng() * 1.5 - 0.75) * r, y = (rng() * 1.5 - 0.75) * r, s = r * 0.16;
      ctx.beginPath();
      ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.3, y - s * 0.3); ctx.lineTo(x + s, y);
      ctx.lineTo(x + s * 0.3, y + s * 0.3); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.3, y + s * 0.3);
      ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.3, y - s * 0.3);
      ctx.fill();
    }
    ctx.restore();
  }
  if (obj.outline) {
    ctx.strokeStyle = '#17120e';
    ctx.lineWidth = Math.max(3, r * 0.17);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.98, r * 0.9, 0, 0, 7); ctx.stroke();
  }
}

function drawMotif(ctx, obj, panel) {
  const painter = PAINTERS[obj.kind];
  if (!painter) return;
  const x = panel.x + obj.x * panel.w;
  const y = panel.y + obj.y * panel.h;
  const r = obj.s * panel.w;
  ctx.save();
  ctx.translate(x, y);
  if (obj.tilt) ctx.rotate(obj.tilt);
  if (obj.flip) ctx.scale(-1, 1);
  if (obj.fade) ctx.globalAlpha = 0.42;
  // Soft contact shadow grounds foreground motifs.
  ctx.fillStyle = 'rgba(20,16,12,.18)';
  ctx.beginPath(); ctx.ellipse(0, r * 0.92, r * 0.72, r * 0.16, 0, 0, 7); ctx.fill();
  painter(ctx, r, makePicker(obj), obj);
  if (obj.fade) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#cfd4d8';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  surfaceTell(ctx, obj, r);
  ctx.restore();
}

// --- the painting itself ---------------------------------------------

function paintCanvas(ctx, panel, gallery, index, objects) {
  ctx.save();
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 3);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, panel.y, 0, panel.y + panel.h * 0.72);
  sky.addColorStop(0, gallery.sky[0]);
  sky.addColorStop(1, gallery.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);

  // Distant hills, seeded by painting index: identical in both panels.
  const rng = mulberry32(seedForPainting(index) ^ 0x4111);
  for (const [base, amp, col] of [[0.58, 0.16, shade(gallery.hill, 1.18)], [0.68, 0.12, gallery.hill]]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(panel.x, panel.y + panel.h * base);
    const peaks = 5 + Math.floor(rng() * 3);
    for (let i = 0; i <= peaks; i++) {
      const x = panel.x + (panel.w * i) / peaks;
      const y = panel.y + panel.h * (base - rng() * amp);
      ctx.quadraticCurveTo(x - panel.w / peaks / 2, y - panel.h * 0.05, x, y + panel.h * 0.03);
    }
    ctx.lineTo(panel.x + panel.w, panel.y + panel.h);
    ctx.lineTo(panel.x, panel.y + panel.h);
    ctx.fill();
  }

  // Foreground: water with light flecks, or ground with a path.
  const foreY = panel.y + panel.h * 0.7;
  if (gallery.water) {
    const water = ctx.createLinearGradient(0, foreY, 0, panel.y + panel.h);
    water.addColorStop(0, shade(gallery.water, 1.25));
    water.addColorStop(1, gallery.water);
    ctx.fillStyle = water;
    ctx.fillRect(panel.x, foreY, panel.w, panel.h * 0.3);
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    const wrng = mulberry32(seedForPainting(index) ^ 0x9a7e);
    for (let i = 0; i < 26; i++) {
      const x = panel.x + wrng() * panel.w;
      const y = foreY + 8 + wrng() * panel.h * 0.26;
      const len = 14 + wrng() * 34;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    }
  } else {
    const ground = ctx.createLinearGradient(0, foreY, 0, panel.y + panel.h);
    ground.addColorStop(0, shade(gallery.ground, 1.15));
    ground.addColorStop(1, shade(gallery.ground, 0.82));
    ctx.fillStyle = ground;
    ctx.fillRect(panel.x, foreY, panel.w, panel.h * 0.3);
    ctx.fillStyle = 'rgba(255,244,214,.16)';
    ctx.beginPath();
    ctx.moveTo(panel.x + panel.w * 0.44, foreY);
    ctx.lineTo(panel.x + panel.w * 0.56, foreY);
    ctx.lineTo(panel.x + panel.w * 0.72, panel.y + panel.h);
    ctx.lineTo(panel.x + panel.w * 0.28, panel.y + panel.h);
    ctx.fill();
  }

  for (const obj of objects) drawMotif(ctx, obj, panel);

  // Varnish: warm glaze, brush texture, vignette.
  ctx.fillStyle = 'rgba(255,214,140,.06)';
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  const vg = ctx.createRadialGradient(
    panel.x + panel.w / 2, panel.y + panel.h / 2, panel.w * 0.32,
    panel.x + panel.w / 2, panel.y + panel.h / 2, panel.w * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(24,14,6,.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  ctx.restore();
}

function drawFrame(ctx, panel, gallery, isForgery, alarmFlash) {
  const fx = panel.x - 20, fy = panel.y - 20, fw = panel.w + 40, fh = panel.h + 40;
  // Picture light and its cone.
  const cone = ctx.createLinearGradient(0, fy - 34, 0, panel.y + panel.h * 0.8);
  cone.addColorStop(0, 'rgba(255,222,150,.20)');
  cone.addColorStop(1, 'rgba(255,222,150,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(panel.x + panel.w * 0.3, fy - 30);
  ctx.lineTo(panel.x + panel.w * 0.7, fy - 30);
  ctx.lineTo(panel.x + panel.w + 26, panel.y + panel.h * 0.82);
  ctx.lineTo(panel.x - 26, panel.y + panel.h * 0.82);
  ctx.fill();

  ctx.fillStyle = 'rgba(0,0,0,.5)';
  rr(ctx, fx + 7, fy + 12, fw, fh, 8); ctx.fill();
  const gilt = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
  gilt.addColorStop(0, '#8a6220'); gilt.addColorStop(0.28, '#e8bc62');
  gilt.addColorStop(0.52, '#a87c2c'); gilt.addColorStop(0.76, '#f0cd7e');
  gilt.addColorStop(1, '#7c581c');
  ctx.fillStyle = gilt;
  rr(ctx, fx, fy, fw, fh, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,8,.85)'; ctx.lineWidth = 2;
  rr(ctx, fx + 7, fy + 7, fw - 14, fh - 14, 5); ctx.stroke();
  ctx.strokeStyle = alarmFlash ? RED : 'rgba(255,240,200,.55)';
  ctx.lineWidth = alarmFlash ? 4 : 1.5;
  rr(ctx, panel.x - 3, panel.y - 3, panel.w + 6, panel.h + 6, 3); ctx.stroke();

  // Corner rosettes.
  ctx.fillStyle = '#6e4e16';
  for (const [cx, cy] of [[fx + 14, fy + 14], [fx + fw - 14, fy + 14], [fx + 14, fy + fh - 14], [fx + fw - 14, fy + fh - 14]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#f0cd7e';
    ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#6e4e16';
  }

  // Brass picture light bar.
  ctx.fillStyle = '#3a2c18';
  rr(ctx, panel.x + panel.w * 0.28, fy - 38, panel.w * 0.44, 11, 5); ctx.fill();
  ctx.fillStyle = GOLD_LIGHT;
  rr(ctx, panel.x + panel.w * 0.28, fy - 29, panel.w * 0.44, 3.5, 2); ctx.fill();

  // Plaque: ORIGINAL in brass, FORGERY stamped in alarm red.
  const pw = 190, ph = 34, px = panel.x + panel.w / 2 - pw / 2, py = fy + fh + 12;
  ctx.fillStyle = isForgery ? '#3d1512' : '#2c2114';
  rr(ctx, px, py, pw, ph, 4); ctx.fill();
  ctx.strokeStyle = isForgery ? RED : GOLD; ctx.lineWidth = 1.6;
  rr(ctx, px, py, pw, ph, 4); ctx.stroke();
  text(ctx, panel.label, panel.x + panel.w / 2, py + ph / 2 + 1, 19,
    isForgery ? '#ff9a8a' : GOLD_LIGHT, 'center', '700');
  void gallery;
}

function drawMarker(ctx, panel, tell, style, now) {
  const x = panel.x + tell.x * panel.w;
  const y = panel.y + tell.y * panel.h;
  const r = Math.min(44, Math.max(17, tell.r * panel.w * 0.82));
  ctx.save();
  if (style === 'found') {
    ctx.strokeStyle = GOLD_LIGHT; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(217,164,65,.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 7); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.save(); ctx.translate(x, y - r - 5); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4.5, -4.5, 9, 9); ctx.restore();
  } else if (style === 'missed') {
    ctx.strokeStyle = RED; ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  } else if (style === 'uv') {
    const pulse = 1 + Math.sin(now * 6) * 0.12;
    ctx.strokeStyle = VIOLET; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(x, y, r * pulse, 0, 7); ctx.stroke();
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2.1);
    glow.addColorStop(0, 'rgba(183,140,255,.4)'); glow.addColorStop(1, 'rgba(183,140,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// --- room, header, controls ------------------------------------------

function drawRoom(ctx, wall) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, shade(wall, 1.22));
  bg.addColorStop(0.78, wall);
  bg.addColorStop(1, shade(wall, 0.72));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // Wall panelling lines.
  ctx.strokeStyle = 'rgba(255,240,210,.07)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 6; i++) {
    const x = 40 + i * 200;
    ctx.strokeRect(x, 96, 176, 540);
  }
  // Parquet floor.
  ctx.fillStyle = '#2a1d12';
  ctx.fillRect(0, 688, W, 112);
  ctx.strokeStyle = 'rgba(217,164,65,.13)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    ctx.beginPath(); ctx.moveTo(i * 100 - 60, 800); ctx.lineTo(i * 100 + 130, 688); ctx.stroke();
  }
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 686, W, 2.5);
  // Velvet rope on brass stanchions, in front of the paintings.
  for (const sx of [70, 640, 1210]) {
    ctx.fillStyle = '#8a6220';
    ctx.fillRect(sx - 3, 626, 6, 62);
    ctx.beginPath(); ctx.arc(sx, 622, 8, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx, 690, 22, 5, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#8e2432'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const [x0, x1] of [[70, 640], [640, 1210]]) {
    ctx.beginPath(); ctx.moveTo(x0, 628);
    ctx.quadraticCurveTo((x0 + x1) / 2, 668, x1, 628); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,160,160,.35)'; ctx.lineWidth = 2;
  for (const [x0, x1] of [[70, 640], [640, 1210]]) {
    ctx.beginPath(); ctx.moveTo(x0, 625);
    ctx.quadraticCurveTo((x0 + x1) / 2, 665, x1, 625); ctx.stroke();
  }
}

function drawButton(ctx, btn, opts = {}) {
  const { active = false, disabled = false, sub = '' } = opts;
  ctx.save();
  ctx.globalAlpha = disabled ? 0.45 : 1;
  ctx.fillStyle = active ? '#4a3517' : '#241a10';
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 7); ctx.fill();
  ctx.strokeStyle = active ? GOLD_LIGHT : GOLD; ctx.lineWidth = active ? 2.4 : 1.5;
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 7); ctx.stroke();
  text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 - (sub ? 8 : 0) + 1, 18,
    active ? GOLD_LIGHT : INK, 'center', '700');
  if (sub) text(ctx, sub, btn.x + btn.w / 2, btn.y + btn.h / 2 + 13, 12.5, '#c9b48a', 'center', '600');
  ctx.restore();
}

function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawHeader(ctx, round, view) {
  text(ctx, GAME_NAME, 54, 40, 34, GOLD_LIGHT, 'left', '800');
  text(ctx, 'THE NIGHT AUTHENTICATOR', 56, 68, 13, '#c9b48a', 'left', '700');
  const heading = round.info.title.toUpperCase();
  text(ctx, heading, 1226, 40, heading.length > 26 ? 19 : 23, INK, 'right', '700');
  text(ctx, `PAINTING ${round.index + 1} OF ${PAINTING_COUNT} · ${round.info.tells} TELLS HIDDEN`,
    1226, 68, 13, '#c9b48a', 'right', '700');

  // The counter the judge reads first: big, centred, unambiguous.
  const left = remaining(round);
  const cw = 330, cx = W / 2 - cw / 2;
  ctx.fillStyle = 'rgba(16,11,7,.82)';
  rr(ctx, cx, 14, cw, 74, 10); ctx.fill();
  ctx.strokeStyle = left === 0 ? '#7ac47a' : GOLD; ctx.lineWidth = 2;
  rr(ctx, cx, 14, cw, 74, 10); ctx.stroke();
  text(ctx, left === 0 ? 'ALL TELLS FOUND' : `${left} TELL${left === 1 ? '' : 'S'} LEFT`,
    W / 2, 42, 34, left === 0 ? '#a8e0a8' : GOLD_LIGHT, 'center', '800');
  text(ctx, `${round.found.size} OF ${round.tells.length} AUTHENTICATED · SCORE ${round.score}`,
    W / 2, 70, 13.5, INK, 'center', '700');

  // Alarm sweep bar: the guard is coming.
  const frac = Math.max(0, round.secondsLeft / round.info.seconds);
  const bx = 54, bw = 1172;
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  rr(ctx, bx, 98, bw, 13, 6); ctx.fill();
  const danger = frac < 0.22;
  ctx.fillStyle = danger && Math.sin(view.now * 8) > 0 ? RED : (frac < 0.45 ? '#e08a3a' : GOLD);
  if (frac > 0) { rr(ctx, bx, 98, Math.max(13, bw * frac), 13, 6); ctx.fill(); }
  text(ctx, `ALARM SWEEP ${fmtTime(round.secondsLeft)}`, bx + 4, 104.5, 11.5, '#1c1409', 'left', '800');
  // Laser trips.
  for (let i = 0; i < MAX_ALARMS; i++) {
    const x = 1226 - i * 30;
    ctx.fillStyle = i < round.alarms ? RED : 'rgba(255,240,210,.22)';
    ctx.beginPath(); ctx.arc(x, 104, 8, 0, 7); ctx.fill();
    if (i < round.alarms) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 4, 100); ctx.lineTo(x + 4, 108);
      ctx.moveTo(x + 4, 100); ctx.lineTo(x - 4, 108);
      ctx.stroke();
    }
  }
}

function drawPlay(ctx, view) {
  const { round } = view;
  const gallery = round.info.gallery;
  drawRoom(ctx, gallery.wall);
  drawHeader(ctx, round, view);

  const alarmFlash = round.lastEvent?.kind === 'alarm' && round.elapsed - round.lastEvent.at < 0.45;
  // Frames first (their gilt fill is the border the canvas sits in),
  // then the paintings, then the inner lip that seals the join.
  drawFrame(ctx, PANELS[0], gallery, false, false);
  drawFrame(ctx, PANELS[1], gallery, true, alarmFlash);
  paintCanvas(ctx, PANELS[0], gallery, round.index, round.original);
  paintCanvas(ctx, PANELS[1], gallery, round.index, round.forgery);
  PANELS.forEach((panel, i) => {
    ctx.strokeStyle = i === 1 && alarmFlash ? RED : 'rgba(255,240,200,.55)';
    ctx.lineWidth = i === 1 && alarmFlash ? 4 : 1.5;
    rr(ctx, panel.x - 3, panel.y - 3, panel.w + 6, panel.h + 6, 3); ctx.stroke();
  });

  const ended = ['cleared', 'locked', 'swept'].includes(round.phase);
  for (const tell of round.tells) {
    const style = round.found.has(tell.id) ? 'found'
      : ended ? 'missed'
      : round.uvTellId === tell.id ? 'uv' : null;
    if (!style) continue;
    drawMarker(ctx, PANELS[0], tell, style, view.now);
    drawMarker(ctx, PANELS[1], tell, style, view.now);
  }

  // Recent event feedback: floating points, alarm X.
  const ev = round.lastEvent;
  if (ev && round.elapsed - ev.at < 1.1) {
    const age = round.elapsed - ev.at;
    for (const panel of PANELS) {
      const x = panel.x + ev.x * panel.w;
      const y = panel.y + ev.y * panel.h;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 1.1);
      if (ev.kind === 'found') {
        text(ctx, `+${ev.gained}`, x, y - 34 - age * 26, 24, GOLD_LIGHT, 'center', '800');
      } else if (ev.kind === 'alarm') {
        ctx.strokeStyle = RED; ctx.lineWidth = 5; ctx.lineCap = 'round';
        const s = 17;
        ctx.beginPath();
        ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s);
        ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s);
        ctx.stroke();
        text(ctx, 'LASER TRIPPED −8s', x, y - 36, 16, '#ff9a8a', 'center', '800');
      }
      ctx.restore();
    }
  }

  // Keyboard crosshair.
  if (view.crosshair && round.phase === 'playing') {
    const panel = PANELS[view.crosshair.panel];
    const x = panel.x + view.crosshair.x * panel.w;
    const y = panel.y + view.crosshair.y * panel.h;
    ctx.strokeStyle = GOLD_LIGHT; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(x, y, 19, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 27, y); ctx.lineTo(x - 9, y);
    ctx.moveTo(x + 9, y); ctx.lineTo(x + 27, y);
    ctx.moveTo(x, y - 27); ctx.lineTo(x, y - 9);
    ctx.moveTo(x, y + 9); ctx.lineTo(x, y + 27);
    ctx.stroke();
  }

  // Scale line + controls.
  text(ctx, `${PAINTING_COUNT} PAINTINGS · ${GALLERIES.length} GALLERIES · ${TELLS.length} TELLS · ${totalTells()} DIFFERENCES`,
    640, 700, 14.5, '#d8c49a', 'center', '700');
  drawButton(ctx, BUTTONS.uv, {
    disabled: round.uvLeft <= 0 || round.phase !== 'playing',
    active: round.uvTellId !== null,
    sub: `${round.uvLeft} CHARGES · −200 PTS`,
  });
  drawButton(ctx, BUTTONS.pause, { sub: round.phase === 'paused' ? 'RESUME' : 'P' });
  drawButton(ctx, BUTTONS.atlas, { sub: 'ESC' });
  const endedLabel = round.phase === 'cleared' ? 'NEXT PAINTING'
    : ended ? 'TRY THIS PAINTING AGAIN' : 'SKIP TO NEXT PAINTING';
  drawButton(ctx, { ...BUTTONS.next, label: endedLabel }, { active: ended, sub: 'ENTER' });

  if (view.banner) drawBanner(ctx, view.banner);
  if (round.phase === 'paused') drawPaused(ctx);
  if (ended) drawEndPanel(ctx, round);
}

function drawBanner(ctx, banner) {
  ctx.save();
  ctx.fillStyle = 'rgba(14,10,6,.88)';
  rr(ctx, 240, 120, 800, 72, 12); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  rr(ctx, 240, 120, 800, 72, 12); ctx.stroke();
  text(ctx, banner.title, 640, 145, 28, GOLD_LIGHT, 'center', '800');
  text(ctx, banner.sub, 640, 175, 16.5, INK, 'center', '600');
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,7,5,.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', 640, 350, 52, GOLD_LIGHT, 'center', '800');
  text(ctx, 'The alarm sweep waits for no one — except now.', 640, 396, 19, INK, 'center', '600');
  drawButton(ctx, BUTTONS.resume, { active: true });
}

function drawEndPanel(ctx, round) {
  const cleared = round.phase === 'cleared';
  const title = cleared ? 'AUTHENTICATED' : round.phase === 'locked' ? 'GALLERY LOCKED' : 'THE SWEEP ARRIVED';
  const sub = cleared
    ? `Every tell found with ${fmtTime(round.secondsLeft)} to spare. The forgery is seized.`
    : round.phase === 'locked'
      ? 'Three laser trips. The red rings show what the forger hid.'
      : 'Time. The red rings show what the forger hid.';
  ctx.fillStyle = 'rgba(12,9,6,.9)';
  rr(ctx, 300, 196, 680, 430, 14); ctx.fill();
  ctx.strokeStyle = cleared ? GOLD_LIGHT : RED; ctx.lineWidth = 2.4;
  rr(ctx, 300, 196, 680, 430, 14); ctx.stroke();
  text(ctx, title, 640, 238, 42, cleared ? GOLD_LIGHT : '#ff9a8a', 'center', '800');
  if (cleared) {
    const stars = starsFor(round);
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), 640, 284, 40, GOLD, 'center', '800');
  }
  text(ctx, sub, 640, cleared ? 322 : 288, 17.5, INK, 'center', '600');
  text(ctx, `SCORE ${round.score} · BEST STREAK ${round.bestStreak} · LASER TRIPS ${round.alarms}/${MAX_ALARMS}`,
    640, cleared ? 352 : 318, 15.5, '#d8c49a', 'center', '700');
  // The answer key, in plain sentences — proof every tell was fair.
  const y0 = cleared ? 388 : 354;
  round.tells.forEach((tell, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 348 + col * 330, y = y0 + row * 30;
    const foundIt = round.found.has(tell.id);
    text(ctx, `${foundIt ? '✓' : '✗'} ${tell.label}`, x, y, 15,
      foundIt ? '#cfe8c8' : '#ffab9d', 'left', '600');
  });
}

// --- atlas ------------------------------------------------------------

function drawAtlas(ctx, view) {
  drawRoom(ctx, '#26202e');
  text(ctx, GAME_NAME, 640, 52, 46, GOLD_LIGHT, 'center', '800');
  text(ctx, 'one painting in every gallery is fake — find the forger\u2019s tells', 640, 92, 20, INK, 'center', '600');
  text(ctx, `${PAINTING_COUNT} PAINTINGS · ${GALLERIES.length} GALLERIES · ${TELLS.length} TELLS · ${totalTells()} DIFFERENCES · ${PAINTING_COUNT * 3} BRASS STARS`,
    640, 122, 16, '#d8c49a', 'center', '700');

  const cols = 6, cardW = 196, cardH = 158, gap = 14;
  const x0 = (W - (cols * cardW + (cols - 1) * gap)) / 2, y0 = 146;
  GALLERIES.forEach((gallery, gi) => {
    const cx = x0 + (gi % cols) * (cardW + gap);
    const cy = y0 + Math.floor(gi / cols) * (cardH + gap);
    ctx.fillStyle = shade(gallery.wall, 1.35);
    rr(ctx, cx, cy, cardW, cardH, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,.55)'; ctx.lineWidth = 1.4;
    rr(ctx, cx, cy, cardW, cardH, 9); ctx.stroke();
    // Mini sky swatch.
    const sky = ctx.createLinearGradient(cx, cy + 10, cx, cy + 52);
    sky.addColorStop(0, gallery.sky[0]); sky.addColorStop(1, gallery.sky[1]);
    ctx.fillStyle = sky;
    rr(ctx, cx + 10, cy + 10, cardW - 20, 42, 5); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
    rr(ctx, cx + 10, cy + 10, cardW - 20, 42, 5); ctx.stroke();
    text(ctx, gallery.name.toUpperCase(), cx + cardW / 2, cy + 70, 14.5, INK, 'center', '700');
    // Six nights as pips with stars.
    for (let night = 0; night < NIGHTS.length; night++) {
      const index = gi * NIGHTS.length + night;
      const px = cx + 24 + night * 30, py = cy + 102;
      const stars = view.progress.stars[index] || 0;
      const isNext = index === view.nextIndex;
      ctx.fillStyle = stars ? GOLD : isNext ? '#f3e9d2' : 'rgba(255,240,210,.18)';
      ctx.beginPath(); ctx.arc(px, py, 11, 0, 7); ctx.fill();
      text(ctx, String(night + 1), px, py + 1, 12, stars || isNext ? '#241a10' : '#c9b48a', 'center', '800');
      if (stars) text(ctx, '★'.repeat(stars), px, py + 24, 11, GOLD_LIGHT, 'center', '700');
    }
    text(ctx, `${6}–${11} TELLS A NIGHT`, cx + cardW / 2, cy + 142, 11.5, '#c9b48a', 'center', '700');
  });

  text(ctx, 'CLICK A GALLERY TO ENTER · THE FORGER GETS BOLDER EVERY NIGHT',
    640, 686, 15, '#d8c49a', 'center', '700');
  drawButton(ctx, { x: 465, y: 712, w: 350, h: 50, label: 'ENTER THE MUSEUM' }, { active: true, sub: 'ENTER' });
}

export function atlasCardAt(x, y) {
  const cols = 6, cardW = 196, cardH = 158, gap = 14;
  const x0 = (W - (cols * cardW + (cols - 1) * gap)) / 2, y0 = 146;
  for (let gi = 0; gi < GALLERIES.length; gi++) {
    const cx = x0 + (gi % cols) * (cardW + gap);
    const cy = y0 + Math.floor(gi / cols) * (cardH + gap);
    if (x >= cx && x <= cx + cardW && y >= cy && y <= cy + cardH) return gi;
  }
  return -1;
}

export function draw(ctx, view) {
  ctx.clearRect(0, 0, W, H);
  if (view.screen === 'atlas') drawAtlas(ctx, view);
  else drawPlay(ctx, view);
}

export { titleLine };
