// Line-art figure system: every creature and thing is built from a few strokes.
import { TAU, INK } from '../core/util.js';

export class Fig {
  constructor(k) {
    this.o = [];
    this.k = k;
  }
  _p(fill, lw, col, ns) {
    const p = new Path2D();
    this.o.push({ p, fill, lw: lw ?? 2.4, col, ns });
    return p;
  }
  line(pts, lw, col) {
    const k = this.k,
      p = this._p(null, lw, col);
    pts.forEach((q, i) => (i ? p.lineTo(q[0] * k, q[1] * k) : p.moveTo(q[0] * k, q[1] * k)));
    return this;
  }
  curve(a, c, b, lw, col) {
    const k = this.k,
      p = this._p(null, lw, col);
    p.moveTo(a[0] * k, a[1] * k);
    p.quadraticCurveTo(c[0] * k, c[1] * k, b[0] * k, b[1] * k);
    return this;
  }
  circ(x, y, r, fill, lw, ns) {
    const k = this.k,
      p = this._p(fill, lw, null, ns);
    p.arc(x * k, y * k, Math.max(0.1, r * k), 0, TAU);
    return this;
  }
  ell(x, y, rx, ry, rot, fill, lw, ns) {
    const k = this.k,
      p = this._p(fill, lw, null, ns);
    p.ellipse(x * k, y * k, Math.max(0.1, rx * k), Math.max(0.1, ry * k), rot || 0, 0, TAU);
    return this;
  }
  poly(pts, fill, lw, ns) {
    const k = this.k,
      p = this._p(fill, lw, null, ns);
    pts.forEach((q, i) => (i ? p.lineTo(q[0] * k, q[1] * k) : p.moveTo(q[0] * k, q[1] * k)));
    p.closePath();
    return this;
  }
  arcE(x, y, rx, ry, rot, a0, a1, lw, col) {
    const k = this.k,
      p = this._p(null, lw, col);
    p.ellipse(x * k, y * k, rx * k, ry * k, rot || 0, a0, a1);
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
    const k = this.k,
      p = this._p(col || INK, 0, null, true);
    p.arc(x * k, y * k, Math.max(0.6, r * k), 0, TAU);
    return this;
  }
  wedge(r, a0, a1, fill) {
    const k = this.k,
      p = this._p(fill, 0, null, true);
    p.moveTo(0, 0);
    p.arc(0, 0, r * k, a0, a1);
    p.closePath();
    return this;
  }
  shape(fill, lw, c, ns) {
    const k = this.k,
      p = this._p(fill, lw, null, ns);
    for (let i = 0; i < c.length;) {
      const m = c[i++];
      if (m === 'M') p.moveTo(c[i++] * k, c[i++] * k);
      else if (m === 'L') p.lineTo(c[i++] * k, c[i++] * k);
      else if (m === 'Q') p.quadraticCurveTo(c[i++] * k, c[i++] * k, c[i++] * k, c[i++] * k);
      else if (m === 'Z') p.closePath();
    }
    return this;
  }
}
export function renderFig(g, f, x, y, face, rot, sc = 1, alpha = 1, halo = 'rgba(255,255,255,.92)', ink = INK) {
  if (sc <= 0.01) return;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.scale(face * sc, sc);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = halo;
  for (const o of f.o) {
    if (o.ns && !o.fill) continue;
    g.lineWidth = (o.lw || 1.5) + 4.5;
    g.stroke(o.p);
  }
  for (const o of f.o) {
    if (o.fill) {
      g.fillStyle = o.fill;
      g.fill(o.p);
    }
    if (!o.ns) {
      g.strokeStyle = o.col || ink;
      g.lineWidth = o.lw;
      g.stroke(o.p);
    }
  }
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
