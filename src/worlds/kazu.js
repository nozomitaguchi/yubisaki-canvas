// World: counting beads.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, INK, FONT, rand, dist, easeBack, rr } from '../core/util.js';
import { WHITE } from '../core/palette.js';
import { worldId } from '../core/state.js';
import { tone, PENTA, sfx } from '../core/audio.js';
import { addP, burst, say } from '../sim/particles.js';
import { lineFrom, trace } from '../sim/lines.js';
import { jumpV } from '../sim/physics.js';
import { E, alive, capOldest } from '../sim/entities.js';
import { Prop } from '../entities/prop.js';
import { inkLine } from '../gfx/line-art.js';
import { setSign } from '../ui/numpad.js';

/* ---------- まるまる: numbers as beads ---------- */
const BEAD_ALPHA = { 1: 0.72, 10: 0.8, 100: 0.86 };
const BEAD_Z = { 1: 4.3, 10: 4.2, 100: 4.1 };
const BEAD = {
  1: { r: 17, c: '#FDE68A', rim: '#CFA83A', sh: '#FFF7C7', name: 'いち' },
  10: { r: 25, c: '#8DEBD8', rim: '#24AFA3', sh: '#D9FFF6', name: 'じゅう' },
  100: { r: 33, c: '#7DD3FC', rim: '#0284C7', sh: '#DFF7FF', name: 'ひゃく' },
};
const NBEAD = {
  1: { c: '#a3abbf', rim: '#5c667e', sh: '#dde1ea' },
  10: { c: '#86a3a1', rim: '#4b6664', sh: '#d3e2e1' },
  100: { c: '#8499ad', rim: '#46607a', sh: '#d5e0ea' },
};
export const kz = {
  stallT: 0,
  terms: [],
  free: false,
  calmT: 0,
  revealAt: 0,
  ct: 0,
  bowl: null,
  sign: 1,
  merges: [],
  eqY: 130,
  eqBottom: 230,
  sayT: 0,
};
export function drawBead(g, x, y, v, sign, sc = 1, scale = SC) {
  const d = BEAD[v],
    c = sign < 0 ? NBEAD[v] : d,
    r = d.r * scale * sc;
  if (r <= 0.5) return;
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fillStyle = c.c;
  g.fill();
  g.lineWidth = Math.max(1.5, r * 0.14);
  g.strokeStyle = c.rim;
  g.stroke();
  g.fillStyle = c.sh;
  g.beginPath();
  g.ellipse(-r * 0.32, -r * 0.36, r * 0.32, r * 0.2, -0.6, 0, TAU);
  g.fill();
  if (v >= 10) {
    g.fillStyle = c.rim;
    g.font = `900 ${Math.round(r * (v >= 100 ? 0.7 : 0.92))}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(v), 0, r * 0.06);
  }
  if (sign < 0 && v < 10) {
    g.strokeStyle = c.rim;
    g.lineWidth = Math.max(1.5, r * 0.16);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-r * 0.35, 0);
    g.lineTo(r * 0.35, 0);
    g.stroke();
  }
  g.restore();
}
export class Bead extends Prop {
  constructor(v, sign, x, y, o = {}) {
    super('mbead', x, y, o);
    this.v = v;
    this.sign = sign;
    this.z = BEAD_Z[v];
    this.b.r = BEAD[v].r * SC;
    this.merge = null;
    this.sc = o.grow ? 0 : 1;
  }
  update(dt) {
    this.sc = Math.min(1, this.sc + dt * 4);
    if (this.merge) {
      const m = this.merge;
      this.b.x += (m.x - this.b.x) * Math.min(1, dt * 9);
      this.b.y += (m.y - this.b.y) * Math.min(1, dt * 9);
      return;
    }
    super.update(dt);
    if (this.dead && !this.gone) kz.free = true;
  }
  draw() {
    ctx.save();
    ctx.globalAlpha *= BEAD_ALPHA[this.v];
    drawBead(ctx, this.b.x, this.b.y, this.v, this.sign, easeBack(this.sc) * (this.merge ? 0.85 : 1));
    ctx.restore();
  }
  tap() {
    if (this.v >= 10) breakBead(this);
    else {
      this.b.vy -= jumpV(45 * SC);
      this.b.vx += rand(-60, 60);
      sfx.plip();
    }
  }
}
export class NumBubble {
  constructor(n, sign, x, y) {
    this.n = n;
    this.sign = sign;
    this.x = x;
    this.y = y;
    this.vy = 0;
    this.t = rand(0, 9);
    this.r = (24 + Math.sqrt(n) * 7) * SC;
    this.pop = 0;
    this.z = 7.6;
    this.grab = true;
    this.held = false;
    this.slots = [];
    const tens = Math.floor(n / 10),
      ones = n % 10;
    for (let i = 0; i < tens; i++) this.slots.push(10);
    for (let i = 0; i < ones; i++) this.slots.push(1);
  }
  update(dt) {
    this.t += dt;
    this.pop = Math.min(1, this.pop + dt * 3);
    if (this.held) return;
    this.vy = Math.min(this.vy + 900 * dt, 560);
    this.y += this.vy * dt;
    this.x += Math.sin(this.t * 2) * 12 * dt;
    const bw = kz.bowl;
    if (bw && this.y + this.r * 0.3 >= bw.cy) this.burst();
    if (this.y > GY) this.burst();
  }
  draw() {
    const s = easeBack(this.pop),
      r = this.r;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(s, s);
    const k = this.slots.length,
      ring = r * 0.5;
    this.slots.forEach((v, i) => {
      const a = (i / Math.max(1, k)) * TAU + this.t * 0.6,
        d = k === 1 ? 0 : ring * (v >= 10 ? 0.35 : 1);
      drawBead(ctx, Math.cos(a) * d, Math.sin(a) * d, v, this.sign, 0.62);
    });
    const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    gr.addColorStop(0, 'rgba(255,255,255,.35)');
    gr.addColorStop(0.75, 'rgba(255,255,255,.08)');
    gr.addColorStop(1, 'rgba(255,255,255,.45)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,190,220,.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, -r * 0.45, r * 0.16, r * 0.09, -0.7, 0, TAU);
    ctx.fill();
    const lbl = (this.sign < 0 ? '−' : '') + this.n;
    ctx.font = `900 ${Math.round(15 * SC)}px ${FONT}`;
    const tw = ctx.measureText(lbl).width + 12 * SC;
    rr(ctx, r * 0.55, r * 0.5, tw, 20 * SC, 10 * SC);
    ctx.fillStyle = this.sign < 0 ? '#5c667e' : INK;
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, r * 0.55 + tw / 2, r * 0.5 + 10.5 * SC);
    ctx.restore();
  }
  hit(x, y) {
    return dist(x, y, this.x, this.y) < this.r + 10;
  }
  tap() {
    this.burst();
  }
  hold(p) {
    this.held = true;
    this.x = p.x;
    this.y = p.y;
  }
  release(vx) {
    this.held = false;
    this.vy = 0;
  }
  burst() {
    if (this.dead) return;
    this.dead = true;
    this.slots.forEach((v, i) => {
      const a = rand(0, TAU),
        d = rand(0, this.r * 0.5);
      E.push(
        new Bead(v, this.sign, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d, {
          vx: Math.cos(a) * rand(40, 120),
          vy: this.vy * 0.6 + rand(-40, 60),
        }),
      );
    });
    addP({ kind: 'ring', x: this.x, y: this.y, life: 0.4, size: this.r * 0.6, color: '#fff' });
    sfx.pop();
    kz.calmT = 0;
  }
}
function removeBead(b) {
  b.dead = true;
  b.gone = true;
}
function breakBead(b) {
  if (b.v < 10 || b.dead) return;
  kz.stallT = 0;
  removeBead(b);
  const v = b.v / 10;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    E.push(
      new Bead(v, b.sign, b.b.x + Math.cos(a) * b.b.r * 0.6, b.b.y + Math.sin(a) * b.b.r * 0.6, {
        vx: Math.cos(a) * 150,
        vy: Math.sin(a) * 150 - 120,
        grow: true,
      }),
    );
  }
  say(b.b.x, b.b.y - 40, '#' + v + '×10', BEAD[b.v].rim);
  addP({ kind: 'ring', x: b.b.x, y: b.b.y, life: 0.4, size: b.b.r, color: '#fff' });
  sfx.plip();
  kz.calmT = 0;
}
function annihilate(a, c) {
  kz.stallT = 0;
  removeBead(a);
  removeBead(c);
  const x = (a.b.x + c.b.x) / 2,
    y = (a.b.y + c.b.y) / 2;
  addP({ kind: 'ring', x, y, life: 0.35, size: a.b.r, color: '#fff' });
  burst(x, y, '#ffffff', 6, 120);
  sfx.pop();
  kz.calmT = 0;
}
function linkedClusters(list) {
  const out = [],
    seen = new Set();
  for (const s0 of list) {
    if (seen.has(s0)) continue;
    const cl = [],
      q = [s0];
    seen.add(s0);
    while (q.length) {
      const a = q.pop();
      cl.push(a);
      for (const c of list)
        if (!seen.has(c) && dist(a.b.x, a.b.y, c.b.x, c.b.y) <= (a.b.r + c.b.r) * 1.35) {
          seen.add(c);
          q.push(c);
        }
    }
    out.push(cl);
  }
  return out;
}
function kazuTick(dt) {
  for (const m of kz.merges) {
    m.t += dt;
    if (m.t > 0.5 && !m.done) {
      m.done = true;
      m.beads.forEach(removeBead);
      const nv = m.v * 10;
      E.push(new Bead(nv, m.sign, m.x, m.y, { grow: true }));
      addP({ kind: 'ring', x: m.x, y: m.y, life: 0.5, size: BEAD[nv].r * SC, color: BEAD[nv].c });
      burst(m.x, m.y, BEAD[nv].c, 12, 200);
      say(m.x, m.y - 46, '#' + nv, BEAD[nv].rim);
      sfx.arp();
    }
  }
  kz.merges = kz.merges.filter((m) => !m.done);
  for (const f of alive(Bead))
    if (f.flyTo) {
      const t = f.flyTo;
      if (t.dead) {
        f.flyTo = null;
        f.merge = null;
        continue;
      }
      f.merge = { x: t.b.x, y: t.b.y };
      if (dist(f.b.x, f.b.y, t.b.x, t.b.y) < f.b.r + t.b.r) {
        f.flyTo = null;
        f.merge = null;
        annihilate(f, t);
      }
    }
  const beads = alive(Bead).filter((b) => !b.merge && !b.held);
  let busy = kz.merges.length > 0 || alive(NumBubble).length > 0;
  kz.ct -= dt;
  const check = kz.ct <= 0;
  if (check) kz.ct = 0.15;
  const P = (v) => beads.filter((b) => b.v === v && b.sign > 0),
    N = (v) => beads.filter((b) => b.v === v && b.sign < 0);
  const mixed = beads.some((b) => b.sign > 0) && beads.some((b) => b.sign < 0);
  if (mixed) {
    busy = true;
    kz.stallT += dt;
    if (kz.stallT > 1.2 && !alive(Bead).some((b) => b.flyTo)) {
      let best = null;
      for (const n of beads)
        if (n.sign < 0)
          for (const q of beads)
            if (q.sign > 0 && q.v === n.v) {
              const d = dist(n.b.x, n.b.y, q.b.x, q.b.y);
              if (!best || d < best.d) best = { n, q, d };
            }
      if (best) {
        best.n.flyTo = best.q;
        best.n.merge = { x: best.q.b.x, y: best.q.b.y };
        kz.stallT = 0;
        return;
      }
    }
    for (const v of [1, 10, 100]) {
      const Pv = P(v),
        Nv = N(v);
      if (Pv.length && Nv.length) {
        for (const n of Nv) {
          let best = null,
            bd = 1e9;
          for (const q of Pv) {
            if (q.dead) continue;
            const d = dist(n.b.x, n.b.y, q.b.x, q.b.y);
            if (d < bd) {
              bd = d;
              best = q;
            }
          }
          if (!best || n.dead) continue;
          if (bd < n.b.r + best.b.r + 5) {
            if (check) annihilate(n, best);
          } else {
            const dx = (best.b.x - n.b.x) / bd,
              dy = (best.b.y - n.b.y) / bd;
            n.b.vx += dx * 520 * dt;
            n.b.vy += dy * 520 * dt;
            best.b.vx -= dx * 260 * dt;
            best.b.vy -= dy * 260 * dt;
          }
        }
      } else if (check) {
        for (const [mine, other] of [
          [Nv, 1],
          [Pv, -1],
        ]) {
          if (!mine.length) continue;
          const big = beads.find((b) => b.sign === other && b.v > v);
          if (big) {
            breakBead(beads.filter((b) => b.sign === other && b.v > v).sort((a, c) => a.v - c.v)[0]);
            return;
          }
        }
      }
    }
  } else {
    kz.stallT = 0;
    const comps = linkedClusters(beads);
    let wanting = false;
    for (const v of [1, 10])
      for (const sg of [1, -1]) {
        const G = beads.filter((b) => b.v === v && b.sign === sg);
        if (G.length < 10) continue;
        busy = true;
        wanting = true;
        // count within a touching pile of any beads, so a じゅう in the middle doesn't split the いち
        let pick = null;
        for (const c of comps) {
          const g = c.filter((b) => b.v === v && b.sign === sg);
          if (g.length >= 10) {
            pick = g;
            break;
          }
        }
        if (!pick && kz.mstall > 1) pick = G;
        if (pick && check) {
          const cx = pick.reduce((a, b) => a + b.b.x, 0) / pick.length,
            cy = pick.reduce((a, b) => a + b.b.y, 0) / pick.length;
          const ten = pick.sort((a, c) => dist(a.b.x, a.b.y, cx, cy) - dist(c.b.x, c.b.y, cx, cy)).slice(0, 10),
            mx = ten.reduce((a, b) => a + b.b.x, 0) / 10,
            my = ten.reduce((a, b) => a + b.b.y, 0) / 10;
          ten.forEach((b) => (b.merge = { x: mx, y: my }));
          kz.merges.push({ beads: ten, v, sign: sg, x: mx, y: my, t: 0 });
          kz.mstall = 0;
          sfx.whoosh();
          return;
        }
      }
    if (wanting) kz.mstall = (kz.mstall || 0) + dt;
    else kz.mstall = 0;
  }
  const moving = beads.some((b) => Math.hypot(b.b.vx, b.b.vy) > 30);
  if (busy || moving) kz.calmT = 0;
  else kz.calmT += dt;
  if (kz.calmT > 0.5 && !kz.revealAt) kz.revealAt = clock;
  if (kz.calmT === 0) kz.revealAt = 0;
}
export function pressNumber(n) {
  if (worldId !== 'kazu') return;
  const bw = kz.bowl;
  if (!bw) return;
  kz.terms.push(kz.sign * n);
  if (kz.terms.length > 8) kz.free = true;
  const k = alive(NumBubble).length;
  E.push(new NumBubble(n, kz.sign, bw.cx + rand(-bw.R * 0.25, bw.R * 0.25) + (k % 2 ? 30 : -30) * SC, kz.eqBottom + 40 * SC - k * 12));
  if (alive(Bead).length > 150) capOldest(Bead, 150);
  tone(PENTA[Math.min(8, n - 1)], 0.3, 'triangle', 0.07);
}
function emptyBowl() {
  for (const e of E)
    if (e instanceof Bead || e instanceof NumBubble) {
      if (e instanceof Bead) burst(e.b.x, e.b.y, BEAD[e.v].c, 3, 90);
      e.dead = true;
      e.gone = true;
    }
  kz.terms = [];
  kz.free = false;
  kz.merges = [];
  kz.calmT = 0;
  kz.revealAt = 0;
  sfx.whoosh();
}
function eqText() {
  return kz.terms.map((t, i) => (i ? (t > 0 ? ' ＋ ' : ' － ') + Math.abs(t) : (t < 0 ? '－' : '') + Math.abs(t))).join('');
}
function kazuOverlay() {
  const beads = alive(Bead),
    any = beads.length || alive(NumBubble).length,
    calm = kz.revealAt > 0;
  let total = 0;
  for (const b of beads) total += b.v * b.sign;
  const cx = W / 2,
    y = kz.eqY + 34 * SC,
    fs = Math.round(38 * SC);
  let main,
    ans = null;
  if (!any && !kz.terms.length) {
    main = '？';
  } else if (kz.free || !kz.terms.length) {
    main = '＝ ';
    ans = calm ? String(total).replace('-', '－') : '？';
  } else {
    main = eqText() + ' ＝ ';
    ans = calm ? String(total).replace('-', '－') : '？';
  }
  ctx.save();
  ctx.font = `900 ${fs}px ${FONT}`;
  ctx.textBaseline = 'middle';
  const mw = ctx.measureText(main).width,
    aw = ans ? ctx.measureText(ans).width : 0,
    tw = mw + aw,
    pw = tw + 40 * SC,
    ph = fs + 26 * SC;
  rr(ctx, cx - pw / 2, y - ph / 2, pw, ph, ph / 2);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,190,220,.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = ans === null ? '#6a6485' : INK;
  if (ans === null) ctx.font = `700 ${Math.round(fs * 0.7)}px ${FONT}`;
  const x0 = cx - (ans === null ? ctx.measureText(main).width : tw) / 2;
  ctx.fillText(main, x0, y);
  if (ans !== null) {
    const pop = calm ? easeBack(Math.min(1, (clock - kz.revealAt) * 3)) : 1 + Math.sin(clock * 5) * 0.06;
    ctx.save();
    ctx.translate(x0 + mw + aw / 2, y);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.fillStyle = calm ? (total < 0 ? '#5c667e' : '#e0782f') : '#b7b1cf';
    ctx.fillText(ans, 0, 0);
    ctx.restore();
  }
  if (calm && beads.length) {
    const parts = [];
    for (const v of [100, 10, 1])
      for (const sg of [1, -1]) {
        const n = beads.filter((b) => b.v === v && b.sign === sg).length;
        if (n) parts.push([v, sg, n]);
      }
    ctx.font = `700 ${Math.round(16 * SC)}px ${FONT}`;
    const gap = 14 * SC,
      br = 11 * SC;
    const widths = parts.map(([v, sg, n]) => br * 2 + 6 + ctx.measureText(`×${n}`).width);
    let x = cx - (widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1)) / 2;
    const yy = y + ph / 2 + 18 * SC;
    parts.forEach(([v, sg, n], i) => {
      drawBead(ctx, x + br, yy, v, sg, br / (BEAD[v].r * SC));
      ctx.fillStyle = INK;
      ctx.textAlign = 'left';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      const t = `×${n}`;
      ctx.strokeText(t, x + br * 2 + 6, yy);
      ctx.fillText(t, x + br * 2 + 6, yy);
      x += widths[i] + gap;
    });
  }
  ctx.restore();
}
export const kazuWorld = {
  label: 'まるまる',
  ic: 'beads',
  penIc: 'pencil',
  penLabel: 'せん',
  phys: { g: 1900, drag: 0.06, ground: true },
  // beads and numbers are all that is drawn here and they all move: a backdrop would only add a second layer
  live: true,
  noBubbles: true,
  bare: true,
  defaultTool: 'one',
  stamps: [
    { id: 'one', ic: 'bead1', label: 'いち' },
    { id: 'ten', ic: 'bead10', label: 'じゅう' },
    { id: 'empty', ic: 'bowl', label: 'からっぽ', act: true },
  ],
  bg(g) {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#dff3f8');
    gr.addColorStop(1, '#c4e7f1');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const r = rand(8, 46);
      g.fillStyle = 'rgba(255,255,255,.28)';
      g.beginPath();
      g.arc(rand(0, W), rand(0, H), r, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.5)';
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(0, GY, W, H - GY);
    g.strokeStyle = 'rgba(120,190,220,.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, GY);
    g.lineTo(W, GY);
    g.stroke();
  },
  drawLine(L, a) {
    if (L.bowl) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 14;
      trace(L);
      ctx.stroke();
      ctx.strokeStyle = '#8fd0ea';
      ctx.lineWidth = 8;
      trace(L);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = 2.5;
      trace(L);
      ctx.stroke();
      ctx.restore();
      return;
    }
    inkLine(L, a);
  },
  onLineDone() {
    sfx.arp();
  },
  onStamp(id, x, y) {
    if (id === 'empty') {
      emptyBowl();
      return;
    }
    E.push(new Bead(id === 'ten' ? 10 : 1, kz.sign, x, Math.min(y, GY - 30), { grow: true }));
    kz.free = true;
    kz.calmT = 0;
    sfx.plip();
  },
  tick(dt) {
    kazuTick(dt);
  },
  overlay() {
    kazuOverlay();
  },
  seed() {
    kz.terms = [];
    kz.free = false;
    kz.merges = [];
    kz.calmT = 0;
    kz.revealAt = 0;
    setSign(1);
    const R0 = Math.max(80, Math.min(W * 0.28, 330, (GY - 10 - kz.eqBottom - 80) / 0.8)),
      cx = W / 2,
      cy = GY - 12 - R0 * 0.8;
    kz.bowl = { cx, cy, R: R0 };
    const pts = [{ x: cx + R0 + 14, y: cy - 10 }];
    for (let i = 0; i <= 56; i++) {
      const a = (i / 56) * Math.PI;
      pts.push({ x: cx + Math.cos(a) * R0, y: cy + Math.sin(a) * R0 * 0.8 });
    }
    pts.push({ x: cx - R0 - 14, y: cy - 10 });
    const L = lineFrom(pts, WHITE);
    L.bowl = true;
    kz.terms = [4, 9];
    E.push(new NumBubble(4, 1, cx - 40 * SC, kz.eqBottom + 30 * SC));
    E.push(new NumBubble(9, 1, cx + 40 * SC, kz.eqBottom - 50 * SC));
  },
};
