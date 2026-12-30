// Watercolour splashes.
import { W, H } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, rand, rint, clamp, rgba } from '../core/util.js';
import { world, seeding } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { addP, burst } from './particles.js';
import { LIFE } from './lines.js';

export let S = [];
export function setS(v) {
  return (S = v);
}
export function makeSplash(x, y, r, c) {
  const pad = Math.ceil(r * 1.9),
    cvs = document.createElement('canvas');
  cvs.width = cvs.height = pad * 2;
  const g = cvs.getContext('2d');
  g.translate(pad, pad);
  const n = rint(16, 24),
    pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.12, 0.12);
    let q = r * rand(0.8, 1.02);
    if (Math.random() < 0.28) q *= rand(1.12, 1.4);
    pts.push([Math.cos(a) * q, Math.sin(a) * q]);
  }
  g.beginPath();
  g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i],
      q = pts[(i + 1) % n];
    g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  const gr = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.3);
  gr.addColorStop(0, rgba(c, 0.92));
  gr.addColorStop(0.7, rgba(c, 0.78));
  gr.addColorStop(1, rgba(c, 0.6));
  g.fillStyle = gr;
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = rgba(c, 0.5);
  g.stroke();
  for (let k = rint(4, 8); k > 0; k--) {
    const a = rand(0, TAU),
      d = r * rand(1.12, 1.65),
      q = r * rand(0.05, 0.13);
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, q, 0, TAU);
    g.fillStyle = rgba(c, 0.8);
    g.fill();
  }
  g.globalCompositeOperation = 'source-atop';
  for (let k = 0; k < 6; k++) {
    g.fillStyle = `rgba(255,255,255,${rand(0.06, 0.16)})`;
    g.beginPath();
    g.arc(rand(-r * 0.6, r * 0.6), rand(-r * 0.6, r * 0.6), r * rand(0.15, 0.4), 0, TAU);
    g.fill();
  }
  return {
    c: cvs,
    x,
    y,
    pad,
    born: clock,
    life: seeding ? 1e9 : LIFE.paint + LIFE.paintFade,
    fade: LIFE.paintFade,
    perm: seeding,
    color: c,
    r,
  };
}
export const splashR = () => clamp(Math.min(W, H) / 800, 0.6, 1.3);
export function addSplash(x, y, r, c, quiet) {
  const s = makeSplash(x, y, r, c);
  S.push(s);
  if (S.length > 45) {
    const i = S.findIndex((q) => !q.perm);
    if (i >= 0) S.splice(i, 1);
  }
  if (!quiet) {
    burst(x, y, c, 8, 220);
    for (let i = 0; i < 4; i++)
      addP({
        x: x + rand(-r * 0.6, r * 0.6),
        y: y + r * 0.5,
        vx: rand(-10, 10),
        vy: rand(20, 60),
        g: world.phys.g * 0.35,
        life: rand(0.8, 1.4),
        size: rand(3, 5),
        color: c,
      });
    sfx.pop();
    world.onSplash && world.onSplash(s);
  }
  return s;
}
