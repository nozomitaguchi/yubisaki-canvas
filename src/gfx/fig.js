// Line-art figure system: every creature and thing is built from a few strokes.
// A Fig is a list of shapes. While a figure is being described, the shapes are written down as plain numbers;
// renderFig then draws them: first a white halo around everything, then each shape's fill and ink line.
// A figure that keeps being described with exactly the same numbers (a ball, a bead, an animal standing still)
// is painted once into a picture and stamped from then on.
import { ctx, frontCtx } from '../core/canvas.js';
import { TAU, INK } from '../core/util.js';
import { sprite, stamp, dropSprite, spritesOff } from './sprites.js';

// kinds of shape, and the steps of a free-form shape
const F_LINE = 1;
const F_QUAD = 2;
const F_CIRC = 3;
const F_ELL = 4;
const F_POLY = 5;
const F_WEDGE = 6;
const F_SHAPE = 7;
const STEP_M = 0;
const STEP_L = 1;
const STEP_Q = 2;
const STEP_Z = 3;

export class Fig {
  constructor(k) {
    this.k = k;
    /** Numbers. For each shape: kind, line width, 1 if it has no ink line, then its geometry. */
    this.n = [];
    /** Colours. For each shape: fill (or null), ink colour (or null for the figure's own ink). */
    this.s = [];
  }
  _p(kind, fill, lw, col, ns) {
    this.n.push(kind, lw ?? 2.4, ns ? 1 : 0);
    this.s.push(fill || null, col || null);
  }
  _pts(pts) {
    const k = this.k,
      n = this.n;
    n.push(pts.length);
    for (let i = 0; i < pts.length; i++) n.push(pts[i][0] * k, pts[i][1] * k);
  }
  line(pts, lw, col) {
    this._p(F_LINE, null, lw, col);
    this._pts(pts);
    return this;
  }
  curve(a, c, b, lw, col) {
    const k = this.k;
    this._p(F_QUAD, null, lw, col);
    this.n.push(a[0] * k, a[1] * k, c[0] * k, c[1] * k, b[0] * k, b[1] * k);
    return this;
  }
  circ(x, y, r, fill, lw, ns) {
    const k = this.k;
    this._p(F_CIRC, fill, lw, null, ns);
    this.n.push(x * k, y * k, Math.max(0.1, r * k));
    return this;
  }
  ell(x, y, rx, ry, rot, fill, lw, ns) {
    const k = this.k;
    this._p(F_ELL, fill, lw, null, ns);
    this.n.push(x * k, y * k, Math.max(0.1, rx * k), Math.max(0.1, ry * k), rot || 0, 0, TAU);
    return this;
  }
  poly(pts, fill, lw, ns) {
    this._p(F_POLY, fill, lw, null, ns);
    this._pts(pts);
    return this;
  }
  arcE(x, y, rx, ry, rot, a0, a1, lw, col) {
    const k = this.k;
    this._p(F_ELL, null, lw, col);
    this.n.push(x * k, y * k, rx * k, ry * k, rot || 0, a0, a1);
    return this;
  }
  star(x, y, r, ri, n, fill, lw) {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / n,
        q = i % 2 ? ri : r;
      pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]);
    }
    return this.poly(pts, fill, lw);
  }
  dot(x, y, r, col) {
    const k = this.k;
    this._p(F_CIRC, col || INK, 0, null, true);
    this.n.push(x * k, y * k, Math.max(0.6, r * k));
    return this;
  }
  wedge(r, a0, a1, fill) {
    this._p(F_WEDGE, fill, 0, null, true);
    this.n.push(r * this.k, a0, a1);
    return this;
  }
  shape(fill, lw, c, ns) {
    const k = this.k,
      n = this.n;
    this._p(F_SHAPE, fill, lw, null, ns);
    const at = n.length;
    n.push(0);
    for (let i = 0; i < c.length;) {
      const m = c[i++];
      if (m === 'M') n.push(STEP_M, c[i++] * k, c[i++] * k);
      else if (m === 'L') n.push(STEP_L, c[i++] * k, c[i++] * k);
      else if (m === 'Q') n.push(STEP_Q, c[i++] * k, c[i++] * k, c[i++] * k, c[i++] * k);
      else if (m === 'Z') n.push(STEP_Z);
    }
    n[at] = n.length - at - 1;
    return this;
  }
}

/** Where the shape after the one at n[i] starts. */
function figNext(n, i) {
  switch (n[i]) {
    case F_LINE:
    case F_POLY:
      return i + 4 + n[i + 3] * 2;
    case F_QUAD:
      return i + 9;
    case F_CIRC:
    case F_WEDGE:
      return i + 6;
    case F_ELL:
      return i + 10;
    default:
      return i + 4 + n[i + 3];
  }
}

/** Makes the shape at n[i] the current path of g. */
function figPath(g, n, i) {
  g.beginPath();
  switch (n[i]) {
    case F_LINE:
    case F_POLY: {
      const c = n[i + 3];
      let j = i + 4;
      if (c > 0) {
        g.moveTo(n[j], n[j + 1]);
        for (let q = 1; q < c; q++) {
          j += 2;
          g.lineTo(n[j], n[j + 1]);
        }
      }
      if (n[i] === F_POLY) g.closePath();
      break;
    }
    case F_QUAD:
      g.moveTo(n[i + 3], n[i + 4]);
      g.quadraticCurveTo(n[i + 5], n[i + 6], n[i + 7], n[i + 8]);
      break;
    case F_CIRC:
      g.arc(n[i + 3], n[i + 4], n[i + 5], 0, TAU);
      break;
    case F_ELL:
      g.ellipse(n[i + 3], n[i + 4], n[i + 5], n[i + 6], n[i + 7], n[i + 8], n[i + 9]);
      break;
    case F_WEDGE:
      g.moveTo(0, 0);
      g.arc(0, 0, n[i + 3], n[i + 4], n[i + 5]);
      g.closePath();
      break;
    default: {
      const end = i + 4 + n[i + 3];
      for (let j = i + 4; j < end;) {
        const m = n[j++];
        if (m === STEP_M) g.moveTo(n[j++], n[j++]);
        else if (m === STEP_L) g.lineTo(n[j++], n[j++]);
        else if (m === STEP_Q) g.quadraticCurveTo(n[j++], n[j++], n[j++], n[j++]);
        else g.closePath();
      }
    }
  }
}

/** Draws the figure at 0,0: the halo behind everything first, then each shape's fill and ink line. */
function figDraw(g, f, halo, ink) {
  const n = f.n,
    s = f.s,
    len = n.length;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = halo;
  for (let i = 0, q = 0; i < len; i = figNext(n, i), q += 2) {
    if (n[i + 2] && !s[q]) continue;
    g.lineWidth = (n[i + 1] || 1.5) + 4.5;
    figPath(g, n, i);
    g.stroke();
  }
  for (let i = 0, q = 0; i < len; i = figNext(n, i), q += 2) {
    const fill = s[q],
      inked = !n[i + 2];
    if (!fill && !inked) continue;
    figPath(g, n, i);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (inked) {
      g.strokeStyle = s[q + 1] || ink;
      g.lineWidth = n[i + 1];
      g.stroke();
    }
  }
}

/* ---------- pictures of figures that stay the same ---------- */
/** A figure is kept as a picture once it has been described this many times in a row with the same numbers. */
const FIG_KEEP_AFTER = 3;
/** Figures larger than this (px², before the screen's pixel density) are always drawn directly. */
const FIG_MAX_AREA = 300 * 300;
const FIG_SLOTS = 4096;
const figSlotHash = new Int32Array(FIG_SLOTS);
const figSlotCount = new Int32Array(FIG_SLOTS);
const figSlotAt = new Int32Array(FIG_SLOTS);
/** Kept figures by the hash of their description. */
const figKept = new Map();
const figColourIds = new Map();
let figColourSeq = 0;
let figTick = 1;
const figF64 = new Float64Array(1);
const figU32 = new Uint32Array(figF64.buffer);

function figColourId(c) {
  if (c === null) return 0;
  let id = figColourIds.get(c);
  if (id === undefined) {
    if (figColourIds.size > 4000) figColourIds.clear();
    figColourIds.set(c, (id = ++figColourSeq));
  }
  return id;
}

/** A 32-bit hash of everything that decides how the figure looks. */
function figHash(f, halo, ink) {
  const n = f.n,
    s = f.s;
  let h = n.length | 0;
  for (let i = 0; i < n.length; i++) {
    figF64[0] = n[i];
    h = Math.imul(h ^ figU32[0], 0x9e3779b1);
    h = (h << 13) | (h >>> 19);
    h = Math.imul(h ^ figU32[1], 0x85ebca6b);
    h = (h << 15) | (h >>> 17);
  }
  for (let i = 0; i < s.length; i++) h = Math.imul(((h << 5) | (h >>> 27)) ^ figColourId(s[i]), 0xc2b2ae35);
  h = Math.imul(((h << 5) | (h >>> 27)) ^ figColourId(halo), 0xc2b2ae35);
  h = Math.imul(((h << 5) | (h >>> 27)) ^ figColourId(ink), 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return h | 0;
}

function figSame(e, f, halo, ink) {
  const a = e.n,
    b = f.n,
    c = e.s,
    d = f.s;
  if (a.length !== b.length || c.length !== d.length || e.halo !== halo || e.ink !== ink) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  for (let i = 0; i < c.length; i++) if (c[i] !== d[i]) return false;
  return true;
}

/** Works out the box that the figure is drawn in (halo included). False when it has none or is too large to keep. */
function figBox(e) {
  const n = e.n;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity,
    pad = 0;
  const pt = (x, y) => {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  };
  for (let i = 0; i < n.length; i = figNext(n, i)) {
    pad = Math.max(pad, ((n[i + 1] || 1.5) + 4.5) / 2);
    switch (n[i]) {
      case F_LINE:
      case F_POLY:
        for (let j = i + 4, end = j + n[i + 3] * 2; j < end; j += 2) pt(n[j], n[j + 1]);
        break;
      case F_QUAD:
        pt(n[i + 3], n[i + 4]);
        pt(n[i + 5], n[i + 6]);
        pt(n[i + 7], n[i + 8]);
        break;
      case F_CIRC:
        pt(n[i + 3] - n[i + 5], n[i + 4] - n[i + 5]);
        pt(n[i + 3] + n[i + 5], n[i + 4] + n[i + 5]);
        break;
      case F_ELL: {
        const r = Math.max(n[i + 5], n[i + 6]);
        pt(n[i + 3] - r, n[i + 4] - r);
        pt(n[i + 3] + r, n[i + 4] + r);
        break;
      }
      case F_WEDGE:
        pt(-n[i + 3], -n[i + 3]);
        pt(n[i + 3], n[i + 3]);
        break;
      default:
        for (let j = i + 4, end = j + n[i + 3]; j < end;) {
          const m = n[j++];
          if (m === STEP_Z) continue;
          pt(n[j], n[j + 1]);
          j += 2;
          if (m === STEP_Q) {
            pt(n[j], n[j + 1]);
            j += 2;
          }
        }
    }
  }
  pad += 1.5;
  x0 = Math.floor(x0 - pad);
  y0 = Math.floor(y0 - pad);
  x1 = Math.ceil(x1 + pad);
  y1 = Math.ceil(y1 + pad);
  const area = (x1 - x0) * (y1 - y0);
  if (!(area > 0 && area <= FIG_MAX_AREA)) return false;
  e.x0 = x0;
  e.y0 = y0;
  e.x1 = x1;
  e.y1 = y1;
  return true;
}

/** The picture of figure f if it is one that stays the same, otherwise null. */
function figPicture(f, halo, ink) {
  const h = figHash(f, halo, ink);
  let e = figKept.get(h);
  if (e) {
    if (!figSame(e, f, halo, ink)) return null;
    e.at = figTick;
    return e.box ? sprite(e, e.x0, e.y0, e.x1, e.y1, e.paint) : null;
  }
  // not kept yet: has this very description come by a few times in a row?
  const slot = h & (FIG_SLOTS - 1);
  if (figSlotHash[slot] !== h || figTick - figSlotAt[slot] > 1) {
    figSlotHash[slot] = h;
    figSlotCount[slot] = 1;
    figSlotAt[slot] = figTick;
    return null;
  }
  figSlotAt[slot] = figTick;
  if (++figSlotCount[slot] < FIG_KEEP_AFTER) return null;
  e = { n: f.n, s: f.s, halo, ink, at: figTick, box: false, x0: 0, y0: 0, x1: 0, y1: 0, paint: null };
  e.box = figBox(e);
  e.paint = () => figDraw(ctx, e, halo, ink); // ctx is aimed at the picture while it is being painted
  figKept.set(h, e);
  return e.box ? sprite(e, e.x0, e.y0, e.x1, e.y1, e.paint) : null;
}

/** Call once per frame. Forgets the kept figures that are no longer being drawn. */
export function tickFigs() {
  figTick++;
  if (figTick % 64) return;
  for (const [h, e] of figKept)
    if (figTick - e.at > 120) {
      figKept.delete(h);
      dropSprite(e);
    }
}

export function renderFig(g, f, x, y, face, rot, sc = 1, alpha = 1, halo = 'rgba(255,255,255,.92)', ink = INK) {
  if (sc <= 0.01) return;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.scale(face * sc, sc);
  // a picture only stands in for the real drawing where the two look the same:
  // on the screen itself, at about full size, and when nothing shows through
  const pic = !spritesOff && g === frontCtx && sc >= 0.5 && g.globalAlpha > 0.999 ? figPicture(f, halo, ink) : null;
  if (pic) stamp(g, pic);
  else figDraw(g, f, halo, ink);
  g.restore();
}
export const bobOf = (s, amp = 1.5) => (s.moving ? -Math.abs(Math.sin(s.ph)) * amp : 0);
export function legs2(f, hx, hy, ph, stride, lw, backKnee, lift = 3) {
  for (const o of [Math.PI, 0]) {
    const a = ph + o,
      fx = hx + Math.sin(a) * stride,
      fy = -Math.max(0, Math.cos(a)) * lift;
    const kx = (hx + fx) / 2 + (backKnee ? -2.5 : 2.5),
      ky = (hy + fy) / 2;
    f.line(
      [
        [hx, hy],
        [kx, ky],
        [fx, fy],
      ],
      lw,
    );
  }
}
