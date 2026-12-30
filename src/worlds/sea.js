// World: the sea.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, RM, rand, pick, clamp, dist, easeBack, rgba } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { paintCol } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { Fig, renderFig } from '../gfx/fig.js';
import { FIG } from '../gfx/figures.js';
import { addP, hearts, say } from '../sim/particles.js';
import { pointAt, trace } from '../sim/lines.js';
import { splashR, addSplash } from '../sim/splash.js';
import { E, alive, capOldest } from '../sim/entities.js';
import { Walker } from '../entities/walker.js';
import { Prop } from '../entities/prop.js';

/* ---------- sea ---------- */
export class Fish {
  constructor(x, y, c, size) {
    this.x = x;
    this.y = y;
    this.color = c;
    this.size = (size || rand(14, 22)) * SC;
    this.vx = rand(-40, 40);
    this.vy = rand(-10, 10);
    this.ph = rand(0, 9);
    this.tx = x;
    this.ty = y;
    this.tt = 0;
    this.sp = rand(40, 70);
    this.z = 3;
    this.L = null;
    this.d = 0;
    this.off = 0;
    this.lat = 0;
    this.face = this.vx > 0 ? 1 : -1;
    this.pop = 0;
    this.thrown = 0;
    this.grab = true;
    this.held = false;
  }
  update(dt) {
    this.ph += dt * (6 + Math.hypot(this.vx, this.vy) * 0.05);
    if (this.held) return;
    if (this.L) {
      if (this.L.dead) this.L = null;
      else {
        this.d += 150 * dt;
        const dd = this.d - this.off;
        if (dd < 0) {
          const p = pointAt(this.L, 0);
          this.x = p.x;
          this.y = p.y;
          this.pop = 0;
          return;
        }
        this.pop = Math.min(1, this.pop + dt * 3);
        const p = pointAt(this.L, Math.min(dd, this.L.len));
        if (dd > this.L.len) {
          this.vx = Math.cos(p.a) * 130;
          this.vy = Math.sin(p.a) * 130;
          this.tt = 1.5;
          this.tx = this.x + this.vx;
          this.ty = clamp(this.y + this.vy, 80, GY - 30);
          this.L = null;
        } else {
          const nx = -Math.sin(p.a),
            ny = Math.cos(p.a);
          this.x = p.x + nx * this.lat;
          this.y = p.y + ny * this.lat;
          this.vx = Math.cos(p.a) * 150;
          this.vy = Math.sin(p.a) * 150;
          if (Math.abs(this.vx) > 5) this.face = this.vx > 0 ? 1 : -1;
        }
        return;
      }
    }
    this.pop = Math.min(1, this.pop + dt * 2.5);
    if (this.thrown > 0) {
      this.thrown -= dt;
      this.vy += 200 * dt;
      this.vx *= 1 - dt * 1.5;
      this.vy *= 1 - dt * 1.5;
    } else {
      this.tt -= dt;
      const fl = nearestFlake(this.x, this.y);
      if (fl) {
        this.tx = fl.b.x;
        this.ty = fl.b.y;
        if (dist(this.x, this.y, fl.b.x, fl.b.y) < this.size) {
          fl.dead = true;
          sfx.munch();
          if (Math.random() < 0.5) hearts(this.x, this.y - 10, 1);
        }
      } else if (this.tt <= 0) {
        this.tt = rand(2, 5);
        this.tx = clamp(this.x + rand(-320, 320), 40, W - 40);
        this.ty = clamp(this.y + rand(-150, 150), 80, GY - 30);
      }
      const dx = this.tx - this.x,
        dy = this.ty - this.y,
        dl = Math.hypot(dx, dy) || 1,
        sp = fl ? this.sp * 1.8 : this.sp;
      this.vx += ((dx / dl) * sp - this.vx) * dt * 1.4;
      this.vy += ((dy / dl) * sp * 0.7 - this.vy) * dt * 1.4;
    }
    this.x = clamp(this.x + this.vx * dt, 12, W - 12);
    this.y = clamp(this.y + this.vy * dt, 60, GY - 16);
    if (Math.abs(this.vx) > 5) this.face = this.vx > 0 ? 1 : -1;
  }
  flee(x, y, f = 1) {
    const dx = this.x - x,
      dy = this.y - y,
      d = Math.hypot(dx, dy) || 1;
    this.vx += (dx / d) * 330 * f;
    this.vy += (dy / d) * 330 * f;
    this.tx = clamp(this.x + (dx / d) * 260, 40, W - 40);
    this.ty = clamp(this.y + (dy / d) * 160, 80, GY - 30);
    this.tt = 2;
  }
  draw() {
    const s = easeBack(this.pop);
    if (s <= 0.02) return;
    const f = new Fig(1);
    FIG.fish(f, { z: this.size, ph: this.ph, color: this.color });
    renderFig(ctx, f, this.x, this.y, this.face, clamp(this.vy / 220, -0.5, 0.5) * 1, s);
  }
  hit(x, y) {
    return dist(x, y, this.x, this.y) < this.size * 1.2;
  }
  tap() {
    for (const e of E) if (e instanceof Fish && dist(e.x, e.y, this.x, this.y) < 160) e.flee(this.x, this.y);
    for (let i = 0; i < 3; i++) E.push(new Prop('bubble', this.x + rand(-8, 8), this.y, { r: rand(4, 8) }));
    sfx.plip();
  }
  hold(p) {
    this.held = true;
    this.L = null;
    this.x = p.x;
    this.y = p.y;
  }
  release(vx, vy) {
    this.held = false;
    this.vx = vx * 0.6;
    this.vy = vy * 0.6;
    this.thrown = 0.8;
  }
}
function nearestFlake(x, y) {
  let best = null,
    bd = 260;
  for (const e of E)
    if (e instanceof Prop && e.kind === 'flake' && !e.dead) {
      const d = dist(x, y, e.b.x, e.b.y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
  return best;
}
export class Swimmer {
  constructor(kind, x, y, k) {
    this.kind = kind;
    this.x = x;
    this.y0 = y;
    this.y = y;
    this.k = (k || 1) * SC;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.sp = (kind === 'whale' ? rand(10, 16) : rand(16, 30)) * SC;
    this.t = rand(0, 9);
    this.z = kind === 'whale' ? 1 : 2.5;
    this.puff = 0;
    this.boost = 0;
    this.pop = 0;
    this.state = 'swim';
    this.vx = 0;
    this.vy = 0;
    this.thrown = 0;
    this.grab = true;
    this.spin = 0;
  }
  update(dt) {
    this.t += dt;
    this.pop = Math.min(1, this.pop + dt * 2);
    this.puff = Math.max(0, this.puff - dt);
    this.boost = Math.max(0, this.boost - dt);
    if (this.state === 'held') return;
    if (this.thrown > 0) {
      this.thrown -= dt;
      this.vy += 90 * dt;
      this.vx *= 1 - dt * 1.4;
      this.vy *= 1 - dt * 1.4;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.spin *= 1 - dt * 2;
      this.y = clamp(this.y, 60, GY - 30);
      this.x = clamp(this.x, 20, W - 20);
      if (this.thrown <= 0) {
        this.y0 = this.y;
        this.spin = 0;
      }
      return;
    }
    this.x += this.dir * this.sp * (1 + this.boost * 1.6) * dt;
    this.y = this.y0 + Math.sin(this.t * 0.8) * 14;
    const m = 60 * this.k;
    if (this.x > W + m) {
      this.x = -m;
      this.y0 = rand(90, GY - 90);
    }
    if (this.x < -m) {
      this.x = W + m;
      this.y0 = rand(90, GY - 90);
    }
  }
  draw() {
    const f = new Fig(this.k);
    FIG[this.kind](f, { t: this.t, puff: this.puff > 0 ? Math.min(1, this.puff * 2) : 0 });
    renderFig(
      ctx,
      f,
      this.x,
      this.y,
      this.dir,
      Math.sin(this.t * 1.6) * 0.05 + (this.thrown > 0 ? this.spin * this.t : 0) * 0,
      easeBack(this.pop),
    );
  }
  hit(x, y) {
    const r = { whale: 36, turtle: 18, octopus: 15, puffer: 14 }[this.kind] * this.k * (this.puff > 0 ? 1.6 : 1);
    return dist(x, y, this.x, this.y) < r + 8;
  }
  tap() {
    const k = this.kind;
    if (k === 'puffer') {
      this.puff = 2.2;
      say(this.x, this.y - 30 * this.k, 'boing', '#e08a00');
      sfx.boing();
    } else if (k === 'octopus') {
      addSplash(this.x, this.y, 46 * splashR(), '#4b3b8f', true);
      for (const e of E) if (e instanceof Fish && dist(e.x, e.y, this.x, this.y) < 260) e.flee(this.x, this.y, 1.3);
      this.boost = 2;
      say(this.x, this.y - 40, 'bang', '#4b3b8f');
      sfx.whoosh();
    } else if (k === 'whale') {
      const hx = this.x + this.dir * 14 * this.k,
        hy = this.y - 24 * this.k;
      for (let i = 0; i < 26; i++)
        addP({
          x: hx,
          y: hy,
          vx: rand(-70, 70),
          vy: rand(-330, -200),
          g: 520,
          life: 1.1,
          size: rand(3, 6),
          color: pick(['#ffffff', '#bfe9ff', '#7fd0ff']),
        });
      say(this.x, this.y - 60 * this.k, 'rain', '#2f80ed');
      sfx.whoosh();
    } else {
      this.boost = 3;
      say(this.x, this.y - 30, 'swish', '#16b5a3');
      sfx.whoosh();
    }
  }
  hold(p) {
    this.state = 'held';
    this.x = p.x;
    this.y = p.y;
  }
  release(vx, vy) {
    this.state = 'swim';
    this.vx = vx * 0.5;
    this.vy = vy * 0.5;
    this.thrown = 1.2;
    if (Math.abs(vx) > 60) this.dir = vx > 0 ? 1 : -1;
  }
}
export let seaweed = [];
export const seaWorld = {
  label: 'うみ',
  penIc: 'wave',
  penLabel: 'なみ',
  phys: { g: 260, drag: 1.2, ground: true },
  // light and seaweed move underneath the paint, so nothing can be kept on the backdrop
  live: true,
  splashBlend: 'source-over',
  splashAlpha: 0.82,
  stamps: [
    { id: 'fish', fig: 'fish', label: 'さかな' },
    { id: 'bubble', ic: 'bubble', label: 'あわ' },
    { id: 'flake', ic: 'food', label: 'えさ' },
  ],
  bg(g) {
    const gr = g.createLinearGradient(0, 0, 0, GY);
    gr.addColorStop(0, '#cdf4f1');
    gr.addColorStop(0.45, '#78c7dc');
    gr.addColorStop(1, '#2e67ad');
    g.fillStyle = gr;
    // the water reaches down under the lowest dips of the sand's edge (GY + 5), so that no gap is left between them
    g.fillRect(0, 0, W, GY + 6);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(255,255,255,.07)';
      g.beginPath();
      g.arc(rand(0, W), rand(0, GY), rand(2, 10), 0, TAU);
      g.fill();
    }
    g.fillStyle = '#f1d9a6';
    g.beginPath();
    g.moveTo(0, GY + 8);
    for (let x = 0; x <= W + 30; x += 30) g.lineTo(x, GY + Math.sin(x * 0.02) * 5);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.fill();
    for (let i = 0; i < W / 14; i++) {
      g.fillStyle = pick(['#e2c38a', '#f8e8c4']);
      g.beginPath();
      g.arc(rand(0, W), rand(GY + 10, H), rand(1, 2.5), 0, TAU);
      g.fill();
    }
    seaweed = [];
    for (let x = rand(10, 60); x < W; x += rand(60, 150))
      seaweed.push({ x, h: rand(GY * 0.12, GY * 0.3), c: pick(['#3fa37a', '#57b88a', '#2e8c6e']), ph: rand(0, 9), w: rand(8, 13) });
  },
  fx() {
    if (!RM) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const x = W * (0.1 + i * 0.22) + Math.sin(clock * 0.3 + i) * 40,
          w = 40 + i * 8;
        const gr = ctx.createLinearGradient(0, 0, 0, GY);
        gr.addColorStop(0, 'rgba(255,255,255,.14)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + w, 0);
        ctx.lineTo(x + w * 2.6 - 60, GY);
        ctx.lineTo(x - 60, GY);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const s of seaweed) {
      ctx.fillStyle = s.c;
      ctx.beginPath();
      const segs = 8;
      for (let side = 0; side < 2; side++)
        for (let i = 0; i <= segs; i++) {
          const k = side ? segs - i : i,
            t = k / segs,
            sw = RM ? 0 : Math.sin(clock * 1.2 + s.ph + t * 2.5) * 16 * t;
          const x = s.x + sw + (side ? 1 : -1) * s.w * (1 - t) * 0.6 + Math.sin(t * 9 + s.ph) * 3,
            y = GY + 4 - t * s.h;
          i || side ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
      ctx.fill();
    }
  },
  drawLine(L, a) {
    ctx.strokeStyle = rgba(L.color, 0.75 * a);
    ctx.lineWidth = 7;
    trace(L);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * a})`;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([2, 14]);
    ctx.lineDashOffset = -clock * 40;
    trace(L);
    ctx.stroke();
    ctx.setLineDash([]);
  },
  onLineDone(L) {
    const n = clamp(Math.round(L.len / 60), 4, 9);
    for (let i = 0; i < n; i++) {
      const f = new Fish(L.pts[0].x, L.pts[0].y, L.color);
      f.L = L;
      f.off = i * 22;
      f.lat = rand(-14, 14);
      E.push(f);
    }
    trimFish();
    sfx.arp();
  },
  onStamp(id, x, y) {
    y = Math.min(y, GY - 20);
    if (id === 'fish') {
      const sz = rand(14, 22);
      for (let i = 0; i < 5; i++) {
        const fc = paintCol();
        const f = new Fish(x + rand(-10, 10), y + rand(-10, 10), fc, sz * rand(0.9, 1.1));
        const a = rand(0, TAU);
        f.vx = Math.cos(a) * 160;
        f.vy = Math.sin(a) * 100;
        f.tt = 1;
        f.tx = x + Math.cos(a) * 160;
        f.ty = clamp(y + Math.sin(a) * 100, 80, GY - 30);
        E.push(f);
      }
      trimFish();
      sfx.plip();
    } else if (id === 'bubble') {
      for (let i = 0; i < 7; i++) E.push(new Prop('bubble', x + rand(-14, 14), y + rand(-10, 10)));
      capOldest(Prop, 70, (p) => p.kind === 'bubble');
      sfx.pop();
    } else {
      for (let i = 0; i < 9; i++) E.push(new Prop('flake', x + rand(-30, 30), y + rand(-12, 12), { vx: rand(-30, 30) }));
      capOldest(Prop, 40, (p) => p.kind === 'flake');
      sfx.plip();
    }
  },
  dragStamp: 'bubble',
  onSplash(s) {
    for (const e of E) if (e instanceof Fish && dist(e.x, e.y, s.x, s.y) < s.r * 2.6) e.flee(s.x, s.y);
  },
  seed() {
    addSplash(W * 0.3, GY * 0.4, 90 * splashR(), PALETTE[4], true);
    addSplash(W * 0.74, GY * 0.6, 80 * splashR(), PALETTE[3], true);
    [PALETTE[3], PALETTE[5], PALETTE[4]].forEach((c, gi) => {
      const cx = W * (0.2 + gi * 0.3),
        cy = GY * (0.35 + gi * 0.15);
      for (let i = 0; i < 6; i++) {
        const f = new Fish(cx + rand(-50, 50), cy + rand(-40, 40), c);
        f.pop = 1;
        E.push(f);
      }
    });
    [
      ['whale', 1.5, 0.2],
      ['turtle', 1.3, 0.3],
      ['octopus', 1.4, 0.62],
      ['puffer', 1.3, 0.45],
    ].forEach(([k, s, yy]) => {
      const c = new Swimmer(k, rand(60, W - 60), GY * yy, s);
      c.pop = 1;
      E.push(c);
    });
    E.push(new Walker('crab', W * 0.6, GY, { pop: 1, scale: 1.3 }));
    for (let i = 0; i < 2; i++) E.push(new Prop('jelly', rand(80, W - 80), GY * rand(0.3, 0.6)));
    for (let i = 0; i < 6; i++) E.push(new Prop('bubble', rand(0, W), rand(GY * 0.3, GY)));
  },
  tick(dt) {
    this._b = (this._b || 0) - dt;
    if (this._b <= 0 && seaweed.length) {
      this._b = rand(0.6, 1.4);
      const s = pick(seaweed);
      E.push(new Prop('bubble', s.x + rand(-6, 6), GY - s.h * rand(0.3, 0.9), { r: rand(3, 7) }));
    }
  },
};
function trimFish() {
  const fs = alive(Fish);
  for (let i = 0; i < fs.length - 55; i++) fs[i].dead = true;
}
