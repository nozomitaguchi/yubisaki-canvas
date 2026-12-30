// The eraser tool.
import { ctx } from '../core/canvas.js';
import { SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, rand, dist } from '../core/util.js';
import { tone } from '../core/audio.js';
import { addP } from '../sim/particles.js';
import { lines, setLines, setGridDirty, recalc } from '../sim/lines.js';
import { S } from '../sim/splash.js';
import { E } from '../sim/entities.js';
import { Flower } from '../entities/flower.js';
import { ClockFace } from '../worlds/clock.js';
import { isCore } from '../sim/lifetime.js';
import { active } from './pointer.js';

/* =========================================================
   eraser: rubs out lines (cutting them where the finger passes), paint and things.
   The pieces a world can't work without (bowl, cup, clock, nest, volcano…) stay.
   ========================================================= */
export let eraseSnd = 0;
export function eraseAt(p) {
  const R = 24 * SC;
  let hit = false;
  for (const L of lines.slice()) {
    if (L.dead || L.perm || !L.done || p.x < L.x0 - R || p.x > L.x1 + R || p.y < L.y0 - R || p.y > L.y1 + R) continue;
    if (!L.dense) {
      const out = [L.pts[0]];
      for (let i = 1; i < L.pts.length; i++) {
        const a0 = L.pts[i - 1],
          a1 = L.pts[i],
          n = Math.ceil(dist(a0.x, a0.y, a1.x, a1.y) / 6);
        for (let k = 1; k <= n; k++) out.push({ x: a0.x + ((a1.x - a0.x) * k) / n, y: a0.y + ((a1.y - a0.y) * k) / n });
      }
      L.pts = out;
      recalc(L);
      L.grow = L.len;
      L.dense = true;
    }
    const inside = L.pts.map((q) => dist(q.x, q.y, p.x, p.y) < R);
    if (!inside.some(Boolean)) continue;
    hit = true;
    L.dead = true;
    setGridDirty(true);
    if (L.closed || L.shape || L.fill) continue;
    const runs = [];
    let cur = null;
    L.pts.forEach((q, i) => {
      if (inside[i]) {
        cur = null;
        return;
      }
      if (!cur) {
        cur = { i0: i, pts: [] };
        runs.push(cur);
      }
      cur.pts.push({ x: q.x, y: q.y });
    });
    for (const r of runs) {
      if (r.pts.length < 2) continue;
      const N = {
        pts: r.pts,
        cum: [0],
        len: 0,
        born: L.born,
        done: true,
        doneAt: L.doneAt,
        dieAt: L.dieAt,
        seeded: L.seeded,
        color: L.color,
        power: L.power,
        grow: 0,
        animGrow: false,
        dead: false,
        closed: false,
      };
      recalc(N);
      if (N.len < 16) continue;
      N.grow = N.len;
      lines.push(N);
      const d0 = L.cum[r.i0],
        d1 = L.cum[r.i0 + r.pts.length - 1];
      for (const e of E)
        if (e instanceof Flower && e.vine === L && e.vd >= d0 && e.vd <= d1) {
          e.vine = N;
          e.vd -= d0;
        }
    }
  }
  if (lines.some((L) => L.dead)) setLines(lines.filter((L) => !L.dead));
  for (const sp of S)
    if (!sp.perm && clock - sp.born < sp.life - 0.3 && dist(sp.x, sp.y, p.x, p.y) < sp.r * 0.9 + R) {
      sp.life = clock - sp.born + 0.3;
      sp.fade = 0.3;
      hit = true;
    }
  for (const e of E)
    if (!e.dead && !e.held && e.hit && !isCore(e) && !(e instanceof ClockFace) && e.hit(p.x, p.y)) {
      const c = e.center ? e.center() : e.b ? { x: e.b.x, y: e.b.y } : { x: e.x, y: e.y };
      e.dead = true;
      hit = true;
      for (let i = 0; i < 6; i++)
        addP({
          kind: 'puff',
          x: c.x + rand(-8, 8),
          y: c.y + rand(-8, 8),
          vx: rand(-50, 50),
          vy: rand(-60, -10),
          life: 0.5,
          size: rand(4, 7),
          color: '#fff',
        });
    }
  if (hit) {
    addP({
      x: p.x + rand(-6, 6),
      y: p.y + rand(-6, 6),
      vx: rand(-40, 40),
      vy: rand(20, 80),
      g: 400,
      life: 0.5,
      size: rand(1.5, 3),
      color: 'rgba(43,39,69,.45)',
    });
    if (clock - eraseSnd > 0.12) {
      eraseSnd = clock;
      tone(rand(900, 1300), 0.05, 'triangle', 0.025);
    }
  }
}
export function drawErasers() {
  for (const a of active.values())
    if (a.mode === 'erase') {
      const R = 24 * SC;
      ctx.save();
      ctx.beginPath();
      ctx.arc(a.last.x, a.last.y, R, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fill();
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(43,39,69,.45)';
      ctx.stroke();
      ctx.restore();
    }
}
