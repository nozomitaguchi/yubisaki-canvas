// World: shapes.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC, UI_TOP } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, INK, FONT, rand, clamp, easeBack, angNorm, rgba, rr } from '../core/util.js';
import { WHITE } from '../core/palette.js';
import { paintCol, seeding } from '../core/state.js';
import { tone, sfx, PENTA2 } from '../core/audio.js';
import { lines, recalc, lineFrom, lineAlpha } from '../sim/lines.js';
import { LAND } from '../sim/physics.js';
import { inkLine } from '../gfx/line-art.js';

/* ---------- かたち ---------- */
function segDist(p, a, b) {
  const ex = b.x - a.x,
    ey = b.y - a.y,
    l2 = ex * ex + ey * ey || 1,
    t = clamp(((p.x - a.x) * ex + (p.y - a.y) * ey) / l2, 0, 1);
  return Math.hypot(p.x - a.x - ex * t, p.y - a.y - ey * t);
}
function rdp(pts, eps) {
  if (pts.length < 3) return pts.slice();
  let dm = 0,
    idx = 0;
  const a = pts[0],
    b = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i], a, b);
    if (d > dm) {
      dm = d;
      idx = i;
    }
  }
  if (dm > eps) {
    const r1 = rdp(pts.slice(0, idx + 1), eps),
      r2 = rdp(pts.slice(idx), eps);
    return r1.slice(0, -1).concat(r2);
  }
  return [a, b];
}
const SHAPE_NAMES = { 3: 'tri', 5: 'penta', 6: 'hexa' };
function classifyShape(pts) {
  const n = pts.length,
    cx = pts.reduce((a, p) => a + p.x, 0) / n,
    cy = pts.reduce((a, p) => a + p.y, 0) / n;
  const rs = pts.map((p) => Math.hypot(p.x - cx, p.y - cy)),
    mr = rs.reduce((a, b) => a + b, 0) / n,
    cv = Math.sqrt(rs.reduce((a, r) => a + (r - mr) ** 2, 0) / n) / mr;
  let per = 0;
  for (let i = 1; i < n; i++) per += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let far = 0;
  for (let i = 0; i < n; i++) if (rs[i] > rs[far]) far = i;
  const rot = pts.slice(far).concat(pts.slice(0, far + 1));
  let v = rdp(rot, per * 0.04);
  v.pop();
  const merged = [];
  for (const p of v) {
    if (!merged.length || Math.hypot(p.x - merged[merged.length - 1].x, p.y - merged[merged.length - 1].y) > per * 0.07) merged.push(p);
  }
  if (merged.length > 2 && Math.hypot(merged[0].x - merged[merged.length - 1].x, merged[0].y - merged[merged.length - 1].y) < per * 0.07)
    merged.pop();
  while (merged.length > 3) {
    let si = -1,
      sl = 1e9;
    for (let i = 0; i < merged.length; i++) {
      const a = merged[i],
        b = merged[(i + 1) % merged.length],
        l = Math.hypot(b.x - a.x, b.y - a.y);
      if (l < sl) {
        sl = l;
        si = i;
      }
    }
    if (sl > per * 0.12) break;
    const a = merged[si],
      b = merged[(si + 1) % merged.length];
    merged.splice(si, 1, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    merged.splice((si + 1) % merged.length, 1);
  }
  let changed = true;
  while (changed && merged.length > 3) {
    changed = false;
    for (let i = 0; i < merged.length; i++) {
      const a = merged[(i - 1 + merged.length) % merged.length],
        b = merged[i],
        c = merged[(i + 1) % merged.length];
      const a1 = Math.atan2(a.y - b.y, a.x - b.x),
        a2 = Math.atan2(c.y - b.y, c.x - b.x);
      const ang = Math.abs(angNorm(a1 - a2));
      if (ang > Math.PI * 0.84) {
        merged.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  const k = merged.length;
  let err = 1;
  if (k >= 3) {
    let sm = 0;
    for (const q of pts) {
      let m = 1e9;
      for (let i = 0; i < k; i++) {
        const d = segDist(q, merged[i], merged[(i + 1) % k]);
        if (d < m) m = d;
      }
      sm += m;
    }
    err = sm / pts.length / per;
  }
  if (err > 0.012 && cv < 0.2) return { kind: 'circle', name: 'circle', cx, cy, r: mr, corners: [] };
  if (k === 3) return { kind: 'poly', name: 'tri', corners: merged };
  if (k === 4) {
    const sd = merged.map((p, i) => Math.hypot(merged[(i + 1) % 4].x - p.x, merged[(i + 1) % 4].y - p.y)),
      d1 = Math.hypot(merged[2].x - merged[0].x, merged[2].y - merged[0].y),
      d2 = Math.hypot(merged[3].x - merged[1].x, merged[3].y - merged[1].y);
    const name =
      Math.max(...sd) / Math.min(...sd) < 1.3 && Math.abs(d1 - d2) / Math.max(d1, d2) < 0.18
        ? 'square'
        : Math.abs(d1 - d2) / Math.max(d1, d2) < 0.18
          ? 'rect'
          : 'quad';
    return { kind: 'poly', name, corners: merged };
  }
  if (SHAPE_NAMES[k]) return { kind: 'poly', name: SHAPE_NAMES[k], corners: merged };
  if (cv < 0.2) return { kind: 'circle', name: 'circle', cx, cy, r: mr, corners: [] };
  return { kind: 'free', name: 'free', corners: [] };
}
function applyShape(L, info) {
  if (info.kind === 'circle') {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * TAU;
      pts.push({ x: info.cx + Math.cos(a) * info.r, y: info.cy + Math.sin(a) * info.r });
    }
    L.pts = pts;
  } else if (info.kind === 'poly') {
    L.pts = info.corners.map((p) => ({ x: p.x, y: p.y })).concat([{ x: info.corners[0].x, y: info.corners[0].y }]);
  }
  recalc(L);
  L.closed = true;
  const c = L.color === WHITE ? '#7b5cff' : L.color;
  L.fill = rgba(c, 0.25);
  L.shape = { name: info.name, corners: info.corners, born: clock, said: 0 };
  const cx = L.pts.reduce((a, p) => a + p.x, 0) / L.pts.length,
    cy = L.pts.reduce((a, p) => a + p.y, 0) / L.pts.length;
  L.shape.cx = cx;
  L.shape.cy = cy;
  sfx.arp();
}
/* panel: a small copy of the shape with its corners dotted, and how many corners it has */
function shapePanel(L, cx, y) {
  const sh = L.shape,
    n = sh.corners.length,
    fs = Math.round(30 * SC),
    box = 44 * SC,
    txt = sh.name === 'free' ? '？' : String(n);
  ctx.save();
  ctx.font = `900 ${fs}px ${FONT}`;
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(txt).width,
    pw = box + 14 * SC + tw + 40 * SC,
    ph = box + 18 * SC;
  rr(ctx, cx - pw / 2, y - ph / 2, pw, ph, ph / 2);
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(43,39,69,.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const q of L.pts) {
    x0 = Math.min(x0, q.x);
    y0 = Math.min(y0, q.y);
    x1 = Math.max(x1, q.x);
    y1 = Math.max(y1, q.y);
  }
  const k = box / Math.max(1, x1 - x0, y1 - y0),
    bx = cx - pw / 2 + 20 * SC + box / 2,
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2,
    map = (q) => [bx + (q.x - mx) * k, y + (q.y - my) * k];
  ctx.beginPath();
  L.pts.forEach((q, i) => {
    const [a, b] = map(q);
    i ? ctx.lineTo(a, b) : ctx.moveTo(a, b);
  });
  ctx.closePath();
  ctx.fillStyle = rgba(L.color === WHITE ? '#7b5cff' : L.color, 0.3);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke();
  for (const q of sh.corners) {
    const [a, b] = map(q);
    ctx.beginPath();
    ctx.arc(a, b, 4.5 * SC, 0, TAU);
    ctx.fillStyle = '#ff7a2e';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }
  ctx.fillStyle = '#ff7a2e';
  ctx.textAlign = 'left';
  ctx.fillText(txt, bx + box / 2 + 14 * SC, y + 1);
  ctx.restore();
}
function makeShape(kind, x, y) {
  const s = rand(55, 85) * SC,
    c = paintCol();
  let pts = [];
  if (kind === 'circ') {
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * TAU;
      pts.push({ x: x + Math.cos(a) * s, y: y + Math.sin(a) * s });
    }
  } else {
    const n = kind === 'tri' ? 3 : 4,
      r0 = rand(0, TAU);
    for (let i = 0; i <= n; i++) {
      const a = r0 + (i / n) * TAU + (n === 4 ? Math.PI / 4 : -Math.PI / 2) - r0 * (n === 4 ? 1 : 0.15);
      pts.push({ x: x + Math.cos(a) * s * (n === 4 ? 1.1 : 1.2), y: y + Math.sin(a) * s * (n === 4 ? 1.1 : 1.2) });
    }
  }
  const L = lineFrom(pts, c);
  applyShape(L, classifyShape(pts));
  if (seeding) {
    L.shape.born = clock - 10;
    L.shape.said = 99;
  }
  return L;
}
export const shapeWorld = {
  label: 'かたち',
  ic: 'shapes',
  penIc: 'pencil',
  penLabel: 'かたち',
  phys: LAND,
  bare: true,
  bareTools: ['pen', 'erase'],
  stamps: [
    { id: 'tri', ic: 'tri', label: 'さんかく' },
    { id: 'sq', ic: 'sq', label: 'しかく' },
    { id: 'circ', ic: 'circ', label: 'まる' },
  ],
  bg(g) {
    g.fillStyle = '#fffdf6';
    g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 32) {
      g.strokeStyle = x % 160 === 0 ? 'rgba(47,128,237,.2)' : 'rgba(47,128,237,.09)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x + 0.5, 0);
      g.lineTo(x + 0.5, GY);
      g.stroke();
    }
    for (let y = 0; y < GY; y += 32) {
      g.strokeStyle = y % 160 === 0 ? 'rgba(47,128,237,.2)' : 'rgba(47,128,237,.09)';
      g.beginPath();
      g.moveTo(0, y + 0.5);
      g.lineTo(W, y + 0.5);
      g.stroke();
    }
    g.fillStyle = '#e8eefc';
    g.fillRect(0, GY, W, H - GY);
    g.strokeStyle = 'rgba(47,128,237,.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, GY);
    g.lineTo(W, GY);
    g.stroke();
  },
  closeMin: 140,
  onClosed(L) {
    applyShape(L, classifyShape(L.pts));
  },
  drawLine(L, a) {
    inkLine(L, a);
  },
  onLineDone() {},
  onStamp(id, x, y) {
    makeShape(id, x, Math.min(y, GY - 80 * SC));
  },
  tick() {
    for (const L of lines)
      if (L.shape) {
        const sh = L.shape,
          n = sh.corners.length,
          k = Math.floor((clock - sh.born - 0.5) / 0.45) + 1;
        if (k > sh.said && k <= n) {
          sh.said = k;
          tone(PENTA2[Math.min(11, 3 + k)], 0.25, 'triangle', 0.07);
        }
      }
  },
  overlay() {
    let last = null;
    for (const L of lines) if (L.shape && (!last || L.shape.born > last.shape.born)) last = L;
    for (const L of lines)
      if (L.shape) {
        const sh = L.shape,
          age = clock - sh.born;
        sh.corners.forEach((p, i) => {
          const t0 = 0.5 + i * 0.45;
          if (age < t0) return;
          const s = easeBack(Math.min(1, (age - t0) * 4)) * lineAlpha(L),
            r = 13 * SC * s;
          if (r < 1) return;
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, TAU);
          ctx.fillStyle = '#ff7a2e';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#fff';
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = `900 ${Math.round(15 * SC * s)}px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(i + 1), p.x, p.y + 1);
          ctx.restore();
        });
      }
    if (last && clock - last.shape.born < 7) shapePanel(last, W / 2, UI_TOP + 30 * SC);
  },
  seed() {
    makeShape('tri', W * 0.22, GY * 0.55);
    makeShape('sq', W * 0.5, GY * 0.6);
    makeShape('circ', W * 0.78, GY * 0.55);
  },
};
