// The painted backdrop.
// The world's background, the paint splashes, the pattern fills and the ink of the lines change rarely, so they
// are kept on their own canvas underneath the things that move. Every frame each painted item is compared with
// how it was painted last time, and only the rectangles where something changed are painted again:
// background first, then every item that touches the rectangle, in the usual order.
// When a lot changes at once this ends up repainting everything, which is what the old code did every frame.
import { backCtx, bgc, aim } from '../core/canvas.js';
import { DPR } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { clamp, easeBack } from '../core/util.js';
import { world } from '../core/state.js';
import { lines, lineAlpha } from '../sim/lines.js';
import { S } from '../sim/splash.js';
import { resetCrossings, forgetInk, pruneInk } from './crossings.js';

/** Fades are painted in this many steps, so a fading item is repainted about a dozen times a second. */
const STEPS = 64;
/** How far (px) a line's look can reach outside the bounding box of its points. */
const MARGIN = 26;
/** How far back from its end (px) a line's look can change when it grows. */
const TAIL = 30;
/** Two rectangles are joined when the joined one is at most this many times the area of the two on their own. */
const JOIN_WASTE = 1.1;

let paintedWorld = null;
let paintedBase = null;
let full = true;
let tick = 0;
// what is on the backdrop now, in paint order
let recS = [];
let recF = [];
let recL = [];
let nextS = [];
let nextF = [];
let nextL = [];
// rectangles to repaint, in device pixels: x0, y0, x1, y1
const dirty = [];

/** The whole backdrop has to be painted again (new background, new size, another world). */
export function invalidateBackdrop() {
  full = true;
  resetCrossings();
}

function mark(x0, y0, x1, y1) {
  let a0 = Math.max(0, Math.floor(x0 * DPR)),
    b0 = Math.max(0, Math.floor(y0 * DPR)),
    a1 = Math.min(backCtx.canvas.width, Math.ceil(x1 * DPR)),
    b1 = Math.min(backCtx.canvas.height, Math.ceil(y1 * DPR));
  if (a1 <= a0 || b1 <= b0) return;
  // Join it with a rectangle it touches when the joined rectangle is hardly bigger than the two apart.
  // (Painting an overlap twice is harmless, a rectangle is always painted from scratch; it only costs time.)
  for (let i = 0; i < dirty.length;) {
    const c0 = dirty[i],
      d0 = dirty[i + 1],
      c1 = dirty[i + 2],
      d1 = dirty[i + 3];
    if (a0 <= c1 && a1 >= c0 && b0 <= d1 && b1 >= d0) {
      const u0 = Math.min(a0, c0),
        v0 = Math.min(b0, d0),
        u1 = Math.max(a1, c1),
        v1 = Math.max(b1, d1);
      if ((u1 - u0) * (v1 - v0) <= ((a1 - a0) * (b1 - b0) + (c1 - c0) * (d1 - d0)) * JOIN_WASTE) {
        a0 = u0;
        b0 = v0;
        a1 = u1;
        b1 = v1;
        dirty.splice(i, 4);
        i = 0;
        continue;
      }
    }
    i += 4;
  }
  dirty.push(a0, b0, a1, b1);
}
const markRec = (r) => mark(r.x0, r.y0, r.x1, r.y1);

/** Bounding box of line L from distance d0 along it to its end. */
function tailBox(L, d0, out) {
  const P = L.pts,
    C = L.cum;
  let i = P.length - 1,
    x0 = P[i].x,
    y0 = P[i].y,
    x1 = x0,
    y1 = y0;
  for (i--; i >= 0; i--) {
    const p = P[i];
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
    if (C[i] < d0) break;
  }
  out.x0 = x0;
  out.y0 = y0;
  out.x1 = x1;
  out.y1 = y1;
}
const box = { x0: 0, y0: 0, x1: 0, y1: 0 };

function collect() {
  tick++;
  // ---- paint splashes
  const wa = world.splashAlpha ?? 1;
  for (const s of S) {
    const age = clock - s.born,
      sc = easeBack(age / 0.35),
      a = Math.round(clamp((s.life - age) / s.fade, 0, 1) * wa * STEPS) / STEPS,
      h = s.pad * sc + 1;
    let r = s._bk;
    if (!r) {
      r = s._bk = { o: s, a, sc, x0: s.x - h, y0: s.y - h, x1: s.x + h, y1: s.y + h, t: 0 };
      markRec(r);
    } else if (r.a !== a || r.sc !== sc) {
      markRec(r);
      r.a = a;
      r.sc = sc;
      r.x0 = s.x - h;
      r.y0 = s.y - h;
      r.x1 = s.x + h;
      r.y1 = s.y + h;
      markRec(r);
    }
    r.t = tick;
    nextS.push(r);
  }
  // ---- pattern fills of closed loops
  for (const L of lines) {
    if (!L.fill) continue;
    const a = Math.round(lineAlpha(L) * Math.min(1, (clock - L.doneAt) * 3) * STEPS) / STEPS,
      v = L._rv | 0,
      n = L.pts.length;
    let r = L._bf;
    if (!r) {
      r = L._bf = { o: L, a, v, n, fill: L.fill, x0: L.x0 - 2, y0: L.y0 - 2, x1: L.x1 + 2, y1: L.y1 + 2, t: 0 };
      markRec(r);
    } else if (r.a !== a || r.v !== v || r.n !== n || r.fill !== L.fill) {
      markRec(r);
      r.a = a;
      r.v = v;
      r.n = n;
      r.fill = L.fill;
      r.x0 = L.x0 - 2;
      r.y0 = L.y0 - 2;
      r.x1 = L.x1 + 2;
      r.y1 = L.y1 + 2;
      markRec(r);
    }
    r.t = tick;
    nextF.push(r);
  }
  // ---- line ink
  const m = world.lineMargin ?? MARGIN,
    tail = world.lineTail ?? TAIL,
    keyOf = world.lineKey,
    shownOf = world.lineShown,
    liveOf = world.lineLive;
  for (const L of lines) {
    // a line whose look changes every frame is left off the backdrop and drawn with the moving things
    const lift = liveOf ? !!liveOf(L) : false,
      a = lift ? 0 : Math.round(lineAlpha(L) * STEPS) / STEPS,
      v = L._rv | 0,
      n = L.pts.length,
      d = shownOf ? shownOf(L) : L.len,
      k = keyOf ? keyOf(L) : 0;
    let r = L._bl;
    if (!r) {
      r = L._bl = { o: L, a, v, n, d, k, lift, done: L.done, color: L.color, x0: L.x0 - m, y0: L.y0 - m, x1: L.x1 + m, y1: L.y1 + m, t: 0 };
      if (a > 0) markRec(r);
    } else if (r.a !== a || r.v !== v || r.n !== n || r.d !== d || r.k !== k || r.done !== L.done || r.color !== L.color) {
      const grew = r.a === a && r.v === v && r.k === k && r.done === L.done && r.color === L.color && n >= r.n && d >= r.d && r.n > 1;
      if (grew) {
        // only the end of the line changed: repaint just that part
        tailBox(L, Math.min(r.d, d) - tail, box);
        if (a > 0) mark(box.x0 - m, box.y0 - m, box.x1 + m, box.y1 + m);
        forgetInk(L, box.x0 - m, box.y0 - m, box.x1 + m, box.y1 + m);
      } else {
        if (r.a > 0) markRec(r);
        // a fade only changes how strongly the ink is shown, which the tiles do not record
        if (r.v !== v || r.n !== n || r.d !== d || r.k !== k || r.done !== L.done || r.color !== L.color) forgetInk(L);
        else if ((tick & 63) === 0) pruneInk(L);
      }
      r.a = a;
      r.v = v;
      r.n = n;
      r.d = d;
      r.k = k;
      r.lift = lift;
      r.done = L.done;
      r.color = L.color;
      r.x0 = L.x0 - m;
      r.y0 = L.y0 - m;
      r.x1 = L.x1 + m;
      r.y1 = L.y1 + m;
      if (!grew && a > 0) markRec(r);
    }
    r.t = tick;
    nextL.push(r);
  }
  // ---- whatever was painted before and is gone now
  for (const r of recS) if (r.t !== tick) (markRec(r), (r.o._bk = null));
  for (const r of recF) if (r.t !== tick) (markRec(r), (r.o._bf = null));
  for (const r of recL)
    if (r.t !== tick) {
      if (r.a > 0) markRec(r);
      r.o._bl = null;
      forgetInk(r.o);
    }
  let t = recS;
  recS = nextS;
  nextS = t;
  nextS.length = 0;
  t = recF;
  recF = nextF;
  nextF = t;
  nextF.length = 0;
  t = recL;
  recL = nextL;
  nextL = t;
  nextL.length = 0;
}

/** Paints one rectangle (device pixels) of the backdrop from scratch. */
function paint(px0, py0, px1, py1) {
  const g = backCtx,
    pw = px1 - px0,
    ph = py1 - py0,
    x0 = px0 / DPR,
    y0 = py0 / DPR,
    x1 = px1 / DPR,
    y1 = py1 / DPR;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.beginPath();
  g.rect(px0, py0, pw, ph);
  g.clip();
  const prev = aim(g);
  if (world.under) {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    world.under();
    g.setTransform(1, 0, 0, 1, 0, 0);
  } else g.clearRect(px0, py0, pw, ph);
  g.drawImage(bgc, px0, py0, pw, ph, px0, py0, pw, ph);
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.globalCompositeOperation = world.splashBlend || 'multiply';
  for (const r of recS) {
    if (r.a <= 0 || r.x1 <= x0 || r.x0 >= x1 || r.y1 <= y0 || r.y0 >= y1) continue;
    const s = r.o,
      sz = s.pad * 2 * r.sc;
    if (sz <= 0) continue;
    g.globalAlpha = r.a;
    g.drawImage(s.c, s.x - sz / 2, s.y - sz / 2, sz, sz);
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const r of recF) {
    if (r.a <= 0 || r.x1 <= x0 || r.x0 >= x1 || r.y1 <= y0 || r.y0 >= y1) continue;
    const P = r.o.pts;
    g.globalAlpha = r.a * 0.92;
    g.beginPath();
    g.moveTo(P[0].x, P[0].y);
    for (let i = 1; i < P.length; i++) g.lineTo(P[i].x, P[i].y);
    g.closePath();
    g.fillStyle = r.o.fill;
    g.fill();
  }
  g.globalAlpha = 1;
  for (const r of recL) {
    if (r.a <= 0 || r.x1 <= x0 || r.x0 >= x1 || r.y1 <= y0 || r.y0 >= y1) continue;
    world.drawLine(r.o, r.a);
  }
  aim(prev);
  g.restore();
}

/** How strongly the ink of line L is painted on the backdrop right now (fades go in steps). */
export function inkStrength(L) {
  return L._bl ? L._bl.a : 0;
}

/** Whether line L is left off the backdrop this frame (see the world's `lineLive`), to be drawn with the moving things. */
export function lineLifted(L) {
  return L._bl ? L._bl.lift : false;
}

/** Running totals, for the ?fps display and the tests: frames, full repaints, rectangles and the share of the screen repainted. */
export const backdropStats = { frames: 0, fulls: 0, rects: 0, share: 0 };

/** Brings the backdrop up to date. Call once per frame, before the moving things are drawn. */
export function syncBackdrop() {
  const base = world.baseKey ? world.baseKey() : 0;
  if (paintedWorld !== world || paintedBase !== base) full = true;
  paintedWorld = world;
  paintedBase = base;
  collect();
  const cw = backCtx.canvas.width,
    ch = backCtx.canvas.height;
  let area = 0;
  for (let i = 0; i < dirty.length; i += 4) area += (dirty[i + 2] - dirty[i]) * (dirty[i + 3] - dirty[i + 1]);
  if (area > cw * ch * 0.6) full = true;
  backdropStats.frames++;
  if (full) {
    backdropStats.fulls++;
    backdropStats.share += 1;
    paint(0, 0, cw, ch);
  } else {
    backdropStats.rects += dirty.length / 4;
    backdropStats.share += area / (cw * ch);
    for (let i = 0; i < dirty.length; i += 4) paint(dirty[i], dirty[i + 1], dirty[i + 2], dirty[i + 3]);
  }
  dirty.length = 0;
  full = false;
}
