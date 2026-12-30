// World: space, planets and rockets.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, INK, RM, rand, pick, clamp, dist, easeBack, rgba, mix } from '../core/util.js';
import { PALETTE, WHITE } from '../core/palette.js';
import { paintCol } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { Fig, renderFig } from '../gfx/fig.js';
import { FIG } from '../gfx/figures.js';
import { movingAt } from '../gfx/crossings.js';
import { addP, say } from '../sim/particles.js';
import { pointAt, trace } from '../sim/lines.js';
import { setPlanets } from '../sim/physics.js';
import { splashR, addSplash } from '../sim/splash.js';
import { E, alive, capOldest } from '../sim/entities.js';
import { Walker } from '../entities/walker.js';
import { Prop } from '../entities/prop.js';
import { capWalkers } from '../sim/lifetime.js';

/* ---------- space extras ---------- */
export class Planet {
  constructor(x, y, r, c) {
    this.x = x;
    this.y = y;
    this.r = r;
    this.color = c;
    this.GM = 520 * r * r;
    this.ring = Math.random() < 0.5;
    this.t = rand(0, 9);
    this.wob = 0;
    this.z = 1;
    this.grab = true;
    this.pop = 0;
    this.pat = Math.random() < 0.5 ? 'band' : 'crater';
    this.cr = Array.from({ length: 4 }, () => [rand(-0.5, 0.5), rand(-0.5, 0.5), rand(0.1, 0.2)]);
  }
  update(dt) {
    this.t += dt;
    this.wob = Math.max(0, this.wob - dt);
    this.pop = Math.min(1, this.pop + dt * 2);
  }
  draw() {
    const s = easeBack(this.pop),
      w = 1 + Math.sin(this.wob * 25) * this.wob * 0.12,
      r = this.r;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(s * w, s / w);
    const ring = (front) => {
      if (!this.ring) return;
      ctx.save();
      ctx.rotate(-0.35);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.6, r * 0.42, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.strokeStyle = mix(this.color, 0.45);
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    };
    ring(false);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (this.pat === 'band') {
      ctx.fillStyle = mix(this.color, 0.3);
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(-r, i * r * 0.38 - r * 0.08, r * 2, r * 0.16);
      }
    } else {
      ctx.fillStyle = mix(this.color, -0.12);
      for (const [cx, cy, cr] of this.cr) {
        ctx.beginPath();
        ctx.arc(cx * r, cy * r, cr * r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.35, r * 0.55, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-r * 0.22, r * 0.05, 2.6, 0, TAU);
    ctx.arc(r * 0.22, r * 0.05, 2.6, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, r * 0.12, r * 0.12, 0.3, Math.PI - 0.3);
    ctx.stroke();
    ring(true);
    ctx.restore();
  }
  hit(x, y) {
    return dist(x, y, this.x, this.y) < this.r;
  }
  tap() {
    this.wob = 0.7;
    say(this.x, this.y - this.r - 16, 'boing', this.color);
    sfx.boing();
  }
  hold(p) {
    this.x = clamp(p.x, this.r, W - this.r);
    this.y = clamp(p.y, this.r, GY - this.r);
  }
  release() {}
}
export class Rocket {
  constructor(L, c) {
    this.L = L;
    this.accent = c === WHITE ? pick(PALETTE) : c;
    this.d = 0;
    this.sp = 260;
    this.state = 'ride';
    this.x = L.pts[0].x;
    this.y = L.pts[0].y;
    this.a = 0;
    this.vx = 0;
    this.vy = 0;
    this.z = 6;
    this.fl = 0;
    this.boost = 0;
  }
  update(dt) {
    this.fl -= dt;
    this.boost = Math.max(0, this.boost - dt);
    if (this.state === 'ride') {
      if (this.L.dead) {
        this.state = 'fly';
        this.vx = Math.cos(this.a) * this.sp;
        this.vy = Math.sin(this.a) * this.sp;
      } else {
        this.d += this.sp * (this.boost > 0 ? 1.8 : 1) * dt;
        if (this.L.closed) this.d %= this.L.len; /* a loop is an orbit: keep going round */
        const p = pointAt(this.L, Math.min(this.d, this.L.len));
        this.x = p.x;
        this.y = p.y;
        this.a = p.a;
        if (!this.L.closed && this.d >= this.L.len) {
          this.state = 'fly';
          this.vx = Math.cos(this.a) * this.sp;
          this.vy = Math.sin(this.a) * this.sp;
        }
      }
    } else {
      const k = 1 + dt * 1.2;
      this.vx *= k;
      this.vy *= k;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.a = Math.atan2(this.vy, this.vx);
      if (this.x < -120 || this.x > W + 120 || this.y < -120 || this.y > H + 120) this.dead = true;
    }
    if (this.fl <= 0) {
      this.fl = 0.03;
      const bx = this.x - Math.cos(this.a) * 22 * SC,
        by = this.y - Math.sin(this.a) * 22 * SC;
      addP({
        x: bx,
        y: by,
        vx: -Math.cos(this.a) * 90 + rand(-25, 25),
        vy: -Math.sin(this.a) * 90 + rand(-25, 25),
        life: 0.45,
        size: rand(3, 6),
        color: pick(['#ffd24a', '#ff7a2e', '#fff3a8']),
      });
    }
  }
  draw() {
    const f = new Fig(SC * 1.3);
    FIG.rocket(f, { accent: this.accent });
    renderFig(ctx, f, this.x, this.y, 1, this.a, 1, 1, 'rgba(255,255,255,.85)');
  }
  hit(x, y) {
    return dist(x, y, this.x, this.y) < 30 * SC;
  }
  tap() {
    this.boost = 2;
    say(this.x, this.y - 30, 'swish', this.accent);
    sfx.whoosh();
  }
}
export let spaceStars = [];
export const spaceWorld = {
  label: 'うちゅう',
  ic: 'planet',
  penIc: 'sparkle',
  penLabel: 'きどう',
  phys: { g: 0, drag: 0.02, ground: false, box: true, planets: true },
  splashBlend: 'screen',
  splashAlpha: 0.7,
  stamps: [
    { id: 'planet', ic: 'planet', label: 'わくせい' },
    { id: 'star', ic: 'star', label: 'ほし' },
    { id: 'astro', fig: 'astronaut', label: 'ともだち' },
  ],
  bg(g) {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0d1033');
    gr.addColorStop(0.6, '#1c1650');
    gr.addColorStop(1, '#2d1c5e');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    for (const [x, y, r, c] of [
      [W * 0.2, H * 0.3, 260, 'rgba(123,92,255,.22)'],
      [W * 0.75, H * 0.65, 300, 'rgba(22,181,163,.16)'],
      [W * 0.6, H * 0.15, 200, 'rgba(255,92,138,.14)'],
    ]) {
      const n = g.createRadialGradient(x, y, 0, x, y, r);
      n.addColorStop(0, c);
      n.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = n;
      g.fillRect(0, 0, W, H);
    }
    spaceStars = [];
    for (let i = 0; i < (W * H) / 2400; i++) {
      const s = { x: rand(0, W), y: rand(0, H), r: rand(0.4, 1.6), ph: rand(0, 9) };
      g.fillStyle = `rgba(255,255,255,${rand(0.3, 0.9)})`;
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, TAU);
      g.fill();
      if (Math.random() < 0.08) spaceStars.push(s);
    }
    g.strokeStyle = 'rgba(255,255,255,.12)';
    g.setLineDash([4, 10]);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, GY);
    g.lineTo(W, GY);
    g.stroke();
    g.setLineDash([]);
  },
  fx() {
    if (RM) return;
    ctx.save();
    for (const s of spaceStars) {
      const a = 0.4 + 0.6 * Math.abs(Math.sin(clock * 1.5 + s.ph));
      ctx.fillStyle = `rgba(255,248,200,${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 1.6, 0, TAU);
      ctx.fill();
      movingAt(s.x, s.y, s.r * 1.6); // the twinkle belongs underneath any line that passes over it
    }
    ctx.restore();
    if (Math.random() < 0.004) {
      const x = rand(0, W),
        y = rand(0, GY * 0.5);
      for (let i = 0; i < 14; i++)
        addP({ kind: 'puff', x: x - i * 9, y: y - i * 4, vx: 380, vy: 170, life: 0.6 - i * 0.02, size: 2.2, color: '#fff' });
    }
  },
  drawLine(L, a) {
    ctx.strokeStyle = rgba(L.color, 0.3 * a);
    ctx.lineWidth = 12;
    trace(L);
    ctx.stroke();
    ctx.strokeStyle = rgba(L.color, 0.95 * a);
    ctx.lineWidth = 4;
    trace(L);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.95 * a})`;
    ctx.lineWidth = 1.5;
    trace(L);
    ctx.stroke();
  },
  onLineDone(L) {
    if (L.len > 60) {
      E.push(new Rocket(L, L.color));
      sfx.zap();
    }
  },
  onStamp(id, x, y) {
    y = Math.min(y, GY - 20);
    if (id === 'planet') {
      const r = rand(46, 80) * SC;
      const pl = new Planet(clamp(x, r, W - r), clamp(y, r + 10, GY - r), r, paintCol());
      E.push(pl);
      const ps = alive(Planet);
      if (ps.length > 4) {
        ps[0].dead = true;
      }
      sfx.boing();
    } else if (id === 'star') {
      for (let i = 0; i < 3; i++) {
        const a = rand(0, TAU);
        E.push(
          new Prop('star', x + Math.cos(a) * 10, y + Math.sin(a) * 10, {
            vx: Math.cos(a) * rand(120, 220),
            vy: Math.sin(a) * rand(120, 220),
          }),
        );
      }
      capOldest(Prop, 24, (p) => p.kind === 'star');
      sfx.zap();
    } else {
      const k = Math.random() < 0.6 ? 'astronaut' : 'alien';
      const w = new Walker(k, x, y, { air: true, vx: rand(-60, 60), vy: rand(-60, 60) });
      w.spin = rand(-1.5, 1.5);
      E.push(w);
      capWalkers();
      sfx.pop();
    }
  },
  onSplash(s) {
    for (const e of E)
      if (e instanceof Prop && e.kind === 'star') {
        const dx = e.b.x - s.x,
          dy = e.b.y - s.y,
          d = Math.hypot(dx, dy) || 1;
        if (d < s.r * 3) {
          e.b.vx += (dx / d) * 200;
          e.b.vy += (dy / d) * 200;
        }
      }
  },
  seed() {
    addSplash(W * 0.22, GY * 0.3, 90 * splashR(), PALETTE[0], true);
    addSplash(W * 0.8, GY * 0.7, 80 * splashR(), PALETTE[2], true);
    const r1 = Math.min(W, H) * 0.1,
      r2 = Math.min(W, H) * 0.075;
    const p1 = new Planet(W * 0.3, GY * 0.56, r1, '#ff9f6b'),
      p2 = new Planet(W * 0.74, GY * 0.38, r2, '#7cc3ff');
    p1.pop = p2.pop = 1;
    p1.ring = false;
    p2.ring = true;
    E.push(p1, p2);
    setPlanets([p1, p2]);
    const a1 = new Walker('astronaut', 0, 0, { pop: 1 });
    a1.state = 'planet';
    a1.planet = p1;
    a1.pth = -Math.PI / 2 - 0.4;
    a1.placePlanet();
    E.push(a1);
    const a2 = new Walker('alien', 0, 0, { pop: 1 });
    a2.state = 'planet';
    a2.planet = p2;
    a2.pth = -Math.PI / 2 + 0.3;
    a2.placePlanet();
    E.push(a2);
    const a3 = new Walker('astronaut', W * 0.55, GY * 0.2, { pop: 1, air: true, vx: 30, vy: 10 });
    a3.spin = 0.8;
    E.push(a3);
    for (let i = 0; i < 5; i++) {
      const d = r1 * rand(1.6, 2.2),
        a = rand(0, TAU),
        v = Math.sqrt(p1.GM / d);
      const s = new Prop('star', p1.x + Math.cos(a) * d, p1.y + Math.sin(a) * d, { vx: -Math.sin(a) * v, vy: Math.cos(a) * v });
      E.push(s);
    }
  },
};
