// Lines drawn by fingers: geometry, lifetime and the grid used for collisions.
import { ctx } from '../core/canvas.js';
import { clock } from '../core/clock.js';
import { clamp } from '../core/util.js';
import { POWER } from '../core/palette.js';
import { color, seeding } from '../core/state.js';

export let lines = [];
export function setLines(v) {
  return (lines = v);
}
/* How long things stay before fading away naturally (seconds). */
export const LIFE = {
  line: 20,
  lineFade: 5,
  paint: 15,
  paintFade: 5,
  item: 20,
  creature: 30,
  doodle: 45,
  fade: 2,
  seed: 14,
  seedJitter: 6,
};
export const MAX_LINES = 40;
export const CELL = 48;
export let grid = new Map();
export let gridDirty = true;
export function setGridDirty(v) {
  return (gridDirty = v);
}
export let gq = 0;
export function setGq(v) {
  return (gq = v);
}
export const gk = (cx, cy) => (cx + 2048) * 8192 + (cy + 2048);
function gridAdd(L, i) {
  const a = L.pts[i - 1],
    c = L.pts[i],
    e = { L, i, q: 0 };
  const x0 = Math.floor(Math.min(a.x, c.x) / CELL),
    x1 = Math.floor(Math.max(a.x, c.x) / CELL),
    y0 = Math.floor(Math.min(a.y, c.y) / CELL),
    y1 = Math.floor(Math.max(a.y, c.y) / CELL);
  for (let cx = x0; cx <= x1; cx++)
    for (let cy = y0; cy <= y1; cy++) {
      const k = gk(cx, cy);
      let arr = grid.get(k);
      if (!arr) grid.set(k, (arr = []));
      arr.push(e);
    }
}
export function rebuildGrid() {
  grid.clear();
  for (const L of lines) if (!L.dead) for (let i = 1; i < L.pts.length; i++) gridAdd(L, i);
  gridDirty = false;
}
function bbox(L) {
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const p of L.pts) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  L.x0 = x0;
  L.x1 = x1;
  L.y0 = y0;
  L.y1 = y1;
}
export function newLine(p) {
  return {
    pts: [p],
    cum: [0],
    len: 0,
    born: clock,
    done: false,
    doneAt: 0,
    color,
    power: POWER[color] || 'normal',
    grow: 0,
    animGrow: false,
    dead: false,
    closed: false,
    x0: p.x,
    x1: p.x,
    y0: p.y,
    y1: p.y,
  };
}
export function addPt(L, p) {
  const q = L.pts[L.pts.length - 1],
    d = Math.hypot(p.x - q.x, p.y - q.y);
  if (d < 3) return 0;
  L.pts.push(p);
  L.len += d;
  L.cum.push(L.len);
  if (!L.animGrow) L.grow = L.len;
  if (p.x < L.x0) L.x0 = p.x;
  if (p.x > L.x1) L.x1 = p.x;
  if (p.y < L.y0) L.y0 = p.y;
  if (p.y > L.y1) L.y1 = p.y;
  if (!gridDirty) gridAdd(L, L.pts.length - 1);
  return d;
}
export function recalc(L) {
  gridDirty = true;
  L._rv = (L._rv | 0) + 1; // the points were replaced: tells the backdrop to repaint the whole line
  L.deco = null;
  L.cum = [0];
  L.len = 0;
  for (let i = 1; i < L.pts.length; i++) {
    L.len += Math.hypot(L.pts[i].x - L.pts[i - 1].x, L.pts[i].y - L.pts[i - 1].y);
    L.cum.push(L.len);
  }
  bbox(L);
}
export function smooth(L, passes = 2) {
  for (let k = 0; k < passes; k++) {
    const p = L.pts,
      q = [p[0]];
    for (let i = 1; i < p.length - 1; i++)
      q.push({ x: (p[i - 1].x + p[i].x * 2 + p[i + 1].x) / 4, y: (p[i - 1].y + p[i].y * 2 + p[i + 1].y) / 4 });
    if (p.length > 1) q.push(p[p.length - 1]);
    L.pts = q;
  }
  recalc(L);
}
export function rawAt(L, d) {
  const Pn = L.pts,
    C = L.cum,
    n = Pn.length;
  if (n === 1) return { x: Pn[0].x, y: Pn[0].y };
  d = clamp(d, 0, L.len);
  let lo = 0,
    hi = n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (C[m] <= d) lo = m;
    else hi = m;
  }
  const t = (d - C[lo]) / (C[hi] - C[lo] || 1),
    a = Pn[lo],
    b = Pn[hi];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
export function pointAt(L, d) {
  const w = (x) => (L.closed && L.len ? ((x % L.len) + L.len) % L.len : x);
  const p = rawAt(L, d),
    q1 = rawAt(L, w(d - 7)),
    q2 = rawAt(L, w(d + 7));
  p.a = Math.atan2(q2.y - q1.y, q2.x - q1.x);
  return p;
}
export function lineFrom(pts, c) {
  const L = {
    perm: seeding,
    pts,
    cum: [0],
    len: 0,
    born: clock,
    done: true,
    doneAt: clock,
    color: c,
    power: POWER[c] || 'normal',
    grow: 0,
    animGrow: false,
    dead: false,
    closed: false,
  };
  recalc(L);
  L.grow = L.len;
  lines.push(L);
  return L;
}
export function lineAlpha(L) {
  if (L.perm || !L.done) return 1;
  return clamp(((L.dieAt !== undefined ? L.dieAt : L.doneAt + LIFE.line) + LIFE.lineFade - clock) / LIFE.lineFade, 0, 1);
}
export function trace(L, maxD = Infinity) {
  const Pn = L.pts;
  ctx.beginPath();
  ctx.moveTo(Pn[0].x, Pn[0].y);
  for (let i = 1; i < Pn.length; i++) {
    if (L.cum[i] > maxD) {
      const p = rawAt(L, maxD);
      ctx.lineTo(p.x, p.y);
      break;
    }
    ctx.lineTo(Pn[i].x, Pn[i].y);
  }
}
export function bez(p0, p1, p2, n = 60) {
  const o = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      u = 1 - t;
    o.push({ x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y });
  }
  return o;
}
export function nearestOnLine(L, x, y, maxD) {
  if (L.pts.length < 2 || x < L.x0 - maxD || x > L.x1 + maxD || y < L.y0 - maxD || y > L.y1 + maxD) return null;
  let best = null,
    bd = maxD;
  const Pn = L.pts;
  for (let i = 1; i < Pn.length; i++) {
    const a = Pn[i - 1],
      c = Pn[i],
      ex = c.x - a.x,
      ey = c.y - a.y,
      l2 = ex * ex + ey * ey || 1;
    const t = clamp(((x - a.x) * ex + (y - a.y) * ey) / l2, 0, 1),
      px = a.x + ex * t,
      py = a.y + ey * t,
      d = Math.hypot(x - px, y - py);
    if (d < bd) {
      bd = d;
      best = { d: L.cum[i - 1] + Math.sqrt(l2) * t, dist: d, x: px, y: py };
    }
  }
  return best;
}
