// Short-lived sparkles, hearts and the wordless speech bubbles.
import { TAU, INK, rand, pick } from '../core/util.js';
import { world } from '../core/state.js';

export const P = [];
export function addP(o) {
  if (P.length > 800) P.shift();
  P.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, t: 0, life: 1, size: 8, color: '#fff', kind: 'dot', rot: 0, vr: 0, drag: 0 }, o));
}
export const pg = () => world.phys.g * 0.25;
export function burst(x, y, c, n = 10, sp = 170) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU),
      s = rand(0.35, 1) * sp;
    addP({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: pg(), life: rand(0.45, 0.9), size: rand(3, 7), color: c, drag: 1.6 });
  }
}
export function hearts(x, y, n = 3) {
  for (let i = 0; i < n; i++)
    addP({
      kind: 'heart',
      x: x + rand(-16, 16),
      y,
      vx: rand(-30, 30),
      vy: rand(-95, -55),
      life: 1.2,
      size: rand(16, 24),
      color: pick(['#ff5c8a', '#ff8fb1', '#ff7a2e']),
    });
}
export function petals(x, y, c, n = 12) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU),
      s = rand(60, 200);
    addP({
      kind: 'petal',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 60,
      g: 140,
      life: rand(0.9, 1.5),
      size: rand(5, 8),
      color: c,
      rot: rand(0, 6),
      vr: rand(-6, 6),
      drag: 1.8,
    });
  }
}
/* Wordless reactions: a little bubble with a picture in it. '#text' shows digits/symbols only (numbers, times). */
export function say(x, y, emo, c, k = 1) {
  if (emo && emo[0] === '#') addP({ kind: 'text', x, y, vy: -45, life: 1.6, text: emo.slice(1), size: 24, color: c || INK });
  else addP({ kind: 'emo', emo, x, y, vy: -38, life: 1.3, size: 17 * k, color: c || INK });
}
export function drawEmote(g, emo, z, col) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.arc(0, 0, z, 0, TAU);
  g.moveTo(-z * 0.35, z * 0.9);
  g.lineTo(-z * 0.55, z * 1.35);
  g.lineTo(z * 0.05, z * 0.95);
  g.fillStyle = 'rgba(255,255,255,.94)';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(43,39,69,.18)';
  g.stroke();
  g.fillStyle = col;
  g.strokeStyle = col;
  g.lineWidth = z * 0.16;
  const u = z / 10;
  switch (emo) {
    case 'heart':
      g.beginPath();
      g.moveTo(0, 5 * u);
      g.bezierCurveTo(-8 * u, -1 * u, -5 * u, -8 * u, 0, -4 * u);
      g.bezierCurveTo(5 * u, -8 * u, 8 * u, -1 * u, 0, 5 * u);
      g.fill();
      break;
    case 'voice':
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(-5 * u, 0, (3 + i * 3.2) * u, -0.75, 0.75);
        g.stroke();
      }
      g.beginPath();
      g.arc(-5 * u, 0, 1.6 * u, 0, TAU);
      g.fill();
      break;
    case 'bang':
      g.beginPath();
      g.moveTo(0, -6.5 * u);
      g.lineTo(0, 1.5 * u);
      g.lineWidth = z * 0.26;
      g.stroke();
      g.beginPath();
      g.arc(0, 5.5 * u, 1.6 * u, 0, TAU);
      g.fill();
      g.lineWidth = z * 0.1;
      for (const s2 of [-1, 1]) {
        g.beginPath();
        g.moveTo(s2 * 4.5 * u, -5 * u);
        g.lineTo(s2 * 7 * u, -7.5 * u);
        g.moveTo(s2 * 5.5 * u, 0);
        g.lineTo(s2 * 8.5 * u, 0);
        g.stroke();
      }
      break;
    case 'zap':
      g.beginPath();
      g.moveTo(1.5 * u, -8 * u);
      g.lineTo(-4.5 * u, 1 * u);
      g.lineTo(-0.5 * u, 1 * u);
      g.lineTo(-2 * u, 8 * u);
      g.lineTo(4.5 * u, -1.5 * u);
      g.lineTo(0.5 * u, -1.5 * u);
      g.closePath();
      g.fill();
      break;
    case 'spark': {
      const st = (x, y, r) => {
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU - Math.PI / 2,
            rr2 = i % 2 ? r * 0.36 : r;
          g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
        }
        g.closePath();
        g.fill();
      };
      st(-1 * u, 1 * u, 7 * u);
      st(5.5 * u, -5 * u, 3 * u);
      break;
    }
    case 'swish':
      [
        [-6, -4, 6],
        [-3, 0, 9],
        [-7, 4, 5],
      ].forEach(([x, y, l]) => {
        g.beginPath();
        g.moveTo(x * u, y * u);
        g.lineTo((x + l) * u, y * u);
        g.stroke();
      });
      break;
    case 'boing':
      g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const t = i / 24,
          x = (-7 + t * 14) * u,
          y = Math.sin(t * TAU * 2) * 4 * u;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      break;
    case 'float':
      [
        [-3, 4, 2.6],
        [2, -1, 2.2],
        [-1, -6, 1.7],
      ].forEach(([x, y, r]) => {
        g.beginPath();
        g.arc(x * u, y * u, r * u, 0, TAU);
        g.lineWidth = z * 0.1;
        g.stroke();
      });
      break;
    case 'rain':
      [
        [-4, -1],
        [1, 2],
        [5, -3],
      ].forEach(([x, y]) => {
        g.beginPath();
        g.moveTo(x * u, (y - 4) * u);
        g.quadraticCurveTo((x + 3) * u, (y + 1) * u, x * u, (y + 3) * u);
        g.quadraticCurveTo((x - 3) * u, (y + 1) * u, x * u, (y - 4) * u);
        g.fill();
      });
      break;
    case 'cold':
      g.lineWidth = z * 0.11;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI;
        g.beginPath();
        g.moveTo(Math.cos(a) * 7 * u, Math.sin(a) * 7 * u);
        g.lineTo(-Math.cos(a) * 7 * u, -Math.sin(a) * 7 * u);
        g.stroke();
      }
      break;
    case 'hup':
      [
        [-3, -3, 0.3],
        [3.5, 1, -0.3],
      ].forEach(([x, y, r]) => {
        g.save();
        g.translate(x * u, y * u);
        g.rotate(r);
        g.beginPath();
        g.moveTo(0, -4 * u);
        g.quadraticCurveTo(3 * u, 1 * u, 0, 3 * u);
        g.quadraticCurveTo(-3 * u, 1 * u, 0, -4 * u);
        g.fillStyle = '#6fa8ff';
        g.fill();
        g.restore();
      });
      break;
    case 'ouch':
      g.lineWidth = z * 0.12;
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * TAU * 2.2,
          r = (1 + (i / 40) * 6.5) * u;
        i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.stroke();
      break;
    case 'note':
      g.beginPath();
      g.ellipse(-2.5 * u, 4 * u, 3.4 * u, 2.5 * u, -0.4, 0, TAU);
      g.fill();
      g.lineWidth = z * 0.12;
      g.beginPath();
      g.moveTo(0.6 * u, 3.5 * u);
      g.lineTo(0.6 * u, -7 * u);
      g.quadraticCurveTo(5 * u, -5 * u, 4.5 * u, -1 * u);
      g.stroke();
      break;
    default:
      g.beginPath();
      g.arc(0, 0, 3 * u, 0, TAU);
      g.fill();
  }
}
