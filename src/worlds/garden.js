// World: garden, clouds and wind.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC } from '../core/screen.js';
import { TAU, INK, rand, pick, clamp, dist, mix } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { paintCol } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { Fig, renderFig } from '../gfx/fig.js';
import { FIG } from '../gfx/figures.js';
import { addP, petals, say } from '../sim/particles.js';
import { pointAt, lineFrom, trace, bez } from '../sim/lines.js';
import { wind, LAND } from '../sim/physics.js';
import { splashR, addSplash } from '../sim/splash.js';
import { E, alive, capOldest } from '../sim/entities.js';
import { Prop } from '../entities/prop.js';
import { leaf, Flower } from '../entities/flower.js';
import { sky, hill, puffCloud, grassBand } from '../gfx/scenery.js';

class Cloud {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.life = 5;
    this.t = 0;
    this.z = 8;
    this.w = rand(120, 160) * SC;
    this.drip = 0;
  }
  update(dt) {
    this.t += dt;
    if (this.t > this.life) this.dead = true;
    this.x += (Math.sin(this.t) * 6 + wind.x * 0.12) * dt;
    this.drip -= dt;
    if (this.drip <= 0 && this.t < this.life - 0.6) {
      this.drip = 0.03;
      addP({
        kind: 'drop',
        x: this.x + rand(-this.w * 0.38, this.w * 0.38),
        y: this.y + 22,
        vy: rand(500, 650),
        vx: wind.x * 0.25,
        life: 3,
        size: 11,
        color: '#6fa8ff',
      });
    }
    let n = 0;
    for (const f of E)
      if (f instanceof Flower && !f.vine && !f.dead) {
        n++;
        if (Math.abs(f.x - this.x) < this.w * 0.55) f.hT = Math.min(f.hT + 32 * dt, f.hMax, GY * 0.8);
      }
    if (this.t < this.life - 0.6 && Math.random() < dt * 0.8 && n < 40)
      E.push(new Flower(clamp(this.x + rand(-this.w * 0.45, this.w * 0.45), 10, W - 10), { color: paintCol(), hT: rand(50, 110) }));
  }
  draw() {
    const a = Math.min(1, this.t * 3, (this.life - this.t) * 2),
      w = this.w;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(this.x, this.y);
    ctx.fillStyle = 'rgba(165,175,205,.45)';
    ctx.beginPath();
    ctx.ellipse(0, 18, w * 0.5, 10, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    for (const [cx, cy, r] of [
      [-w * 0.3, 6, w * 0.2],
      [0, -8, w * 0.28],
      [w * 0.3, 6, w * 0.2],
      [-w * 0.12, 10, w * 0.22],
      [w * 0.14, 10, w * 0.22],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-12, 2, 3, 0, TAU);
    ctx.arc(12, 2, 3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 7, 6, 0.3, Math.PI - 0.3);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,140,170,.5)';
    ctx.beginPath();
    ctx.arc(-21, 9, 4, 0, TAU);
    ctx.arc(21, 9, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  hit(x, y) {
    return dist(x, y, this.x, this.y) < this.w * 0.4;
  }
  tap() {
    this.life = Math.max(this.life, this.t + 3);
    say(this.x, this.y - 50, 'rain', '#2f80ed');
    sfx.plip();
  }
}
export class Gust {
  constructor(x) {
    this.dir = x < W / 2 ? 1 : -1;
    this.t = 0;
    this.life = 2.8;
    this.z = 0;
    this.lf = 0;
  }
  force() {
    return this.dir * 950 * Math.sin(Math.PI * clamp(this.t / this.life, 0, 1));
  }
  update(dt) {
    this.t += dt;
    if (this.t > this.life) this.dead = true;
    this.lf -= dt;
    if (this.lf <= 0) {
      this.lf = 0.04;
      addP({
        kind: 'leaf',
        x: this.dir > 0 ? -10 : W + 10,
        y: rand(40, GY - 20),
        vx: this.dir * rand(300, 520),
        vy: rand(-40, 40),
        life: rand(1.6, 2.6),
        size: rand(4, 7),
        color: pick(['#8cc97a', '#b5dc8f', '#f2c14e']),
        rot: rand(0, 6),
        vr: rand(-8, 8),
      });
    }
    for (const e of E) if (e instanceof Flyer) e.vx += this.force() * dt * 0.9;
  }
  draw() {}
}
export class Flyer {
  constructor(x, y, c, bee) {
    this.x = x;
    this.y = y;
    this.color = c || pick(PALETTE);
    this.bee = !!bee;
    this.vx = 0;
    this.vy = 0;
    this.tgt = null;
    this.rest = 0;
    this.ph = rand(0, 9);
    this.z = 7;
    this.tt = 0;
    this.flee = 0;
    this.wx = x;
    this.wy = y;
    this.face = 1;
    this.t = rand(0, 9);
  }
  update(dt) {
    this.t += dt;
    this.ph += dt * (this.rest > 0 ? 4 : 15);
    this.tt -= dt;
    this.flee -= dt;
    if (this.rest > 0) {
      this.rest -= dt;
      if (Math.abs(wind.x) > 300) this.rest = 0;
      if (this.tgt && !this.tgt.dead) {
        const h = this.tgt.head();
        this.x = h.x;
        this.y = h.y - this.tgt.r * 0.35;
      }
      return;
    }
    if (this.tt <= 0 || (this.tgt && this.tgt.dead)) {
      const fl = E.filter((e) => e instanceof Flower && e.bloom > 0.8 && !e.dead);
      this.tgt = fl.length && Math.random() < 0.75 ? pick(fl) : null;
      this.wx = rand(40, W - 40);
      this.wy = rand(80, GY - 90);
      this.tt = rand(4, 8);
    }
    let tx = this.wx,
      ty = this.wy;
    if (this.tgt && this.flee <= 0) {
      const h = this.tgt.head();
      tx = h.x;
      ty = h.y - this.tgt.r * 0.35;
      if (dist(this.x, this.y, tx, ty) < 8) {
        this.rest = rand(1.5, 3.5);
        this.tt = this.rest + 0.1;
        return;
      }
    }
    const dx = tx - this.x,
      dy = ty - this.y,
      d = Math.hypot(dx, dy) || 1,
      sp = this.flee > 0 ? 240 : this.bee ? 95 : 70;
    this.vx += ((dx / d) * sp - this.vx) * dt * 2;
    this.vy += ((dy / d) * sp - this.vy) * dt * 2;
    this.x = clamp(this.x + this.vx * dt, -30, W + 30);
    this.y = clamp(this.y + this.vy * dt + Math.sin(this.ph * 0.35) * (this.bee ? 0.4 : 0.8), 30, GY - 10);
    if (Math.abs(this.vx) > 4) this.face = this.vx > 0 ? 1 : -1;
  }
  draw() {
    if (this.bee) {
      const f = new Fig(1.3 * SC);
      FIG.bee(f, { t: this.t });
      renderFig(ctx, f, this.x, this.y, this.face, Math.sin(this.ph) * 0.08);
      return;
    }
    const flap = 0.22 + 0.78 * Math.abs(Math.sin(this.ph));
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.face * 0.15);
    ctx.scale(1.15 * SC, 1.15 * SC);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * flap, 1);
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.ellipse(9, -5, 9, 7, -0.45, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = mix(this.color, 0.4);
      ctx.beginPath();
      ctx.ellipse(7, 6, 6, 5, 0.45, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.arc(11, -6, 2.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.2, 8, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.quadraticCurveTo(-3, -13, -5, -14);
    ctx.moveTo(0, -7);
    ctx.quadraticCurveTo(3, -13, 5, -14);
    ctx.stroke();
    ctx.restore();
  }
  hit(x, y) {
    return dist(x, y, this.x, this.y) < 22;
  }
  tap() {
    this.flee = 1.6;
    this.rest = 0;
    this.tgt = null;
    const a = rand(0, TAU);
    this.wx = clamp(this.x + Math.cos(a) * 300, 40, W - 40);
    this.wy = clamp(this.y - Math.abs(Math.sin(a)) * 200, 60, GY - 90);
    this.tt = 1.6;
    say(this.x, this.y - 26, this.bee ? 'swish' : 'heart', this.bee ? '#c98a00' : this.color);
    sfx.plip();
  }
}
export const gardenWorld = {
  label: 'おはな',
  ic: 'tulip',
  penIc: 'vine',
  penLabel: 'つる',
  phys: LAND,
  // a vine shows only as far as it has grown, and its newest leaves are still unfolding
  lineShown: (L) => L.grow,
  lineTail: 80,
  inkReach: 24, // leaves stick out from the vine
  stamps: [
    { id: 'seed', ic: 'seed', label: 'たね' },
    { id: 'rain', ic: 'rain', label: 'あめ' },
    { id: 'wind', ic: 'wind', label: 'かぜ' },
  ],
  bg(g) {
    sky(g, [
      [0, '#fff4e2'],
      [0.55, '#fbf5ea'],
      [1, '#eef8e4'],
    ]);
    const sx = W * 0.86,
      sy = Math.min(H * 0.15, 120),
      gr = g.createRadialGradient(sx, sy, 10, sx, sy, 110);
    gr.addColorStop(0, 'rgba(255,221,120,.95)');
    gr.addColorStop(0.35, 'rgba(255,228,150,.6)');
    gr.addColorStop(1, 'rgba(255,228,150,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(sx, sy, 110, 0, TAU);
    g.fill();
    puffCloud(g, W * 0.2, H * 0.12, 22, 'rgba(255,255,255,.85)');
    hill(g, GY - H * 0.1, H * 0.03, 0.005, 2, '#e3f1d6');
    hill(g, GY - H * 0.04, H * 0.015, 0.009, 5, '#d4ebc3');
    grassBand(g, GY, '#c69a6c', '#86c26f');
    for (let i = 0; i < W / 20; i++) {
      g.fillStyle = pick(['#b58a5e', '#d8b186', '#a67b50']);
      g.beginPath();
      g.ellipse(rand(0, W), rand(GY + 14, H), rand(2, 5), rand(1.5, 3), 0, 0, TAU);
      g.fill();
    }
  },
  drawLine(L, a) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#4f9a55';
    ctx.lineWidth = 4.5;
    trace(L, L.grow);
    ctx.stroke();
    let side = 1;
    for (let d = 14; d < L.grow; d += 24) {
      const p = pointAt(L, d);
      leaf(p.x, p.y, p.a + side * 1.05, Math.min(1, (L.grow - d) / 40) * 11);
      side *= -1;
    }
    ctx.restore();
  },
  onLineDone(L) {
    L.animGrow = true;
    let k = 0;
    for (let d = 50; d < L.len; d += 70, k++)
      E.push(new Flower(0, { L, d, color: L.color, kind: pick(['round', 'daisy', 'tulip']), r: rand(11, 15), delay: k * 0.15 }));
    E.push(new Flower(0, { L, d: L.len, color: L.color, kind: pick(['round', 'daisy']), r: 16, delay: k * 0.15 }));
    sfx.arp();
  },
  onStamp(id, x, y) {
    if (id === 'seed') {
      for (let i = 0; i < 3; i++) E.push(new Prop('seed', x + rand(-24, 24), Math.min(y, GY - 10) + rand(-10, 10), { vx: rand(-60, 60) }));
      sfx.plip();
    } else if (id === 'rain') {
      E.push(new Cloud(x, clamp(y, 70, GY - 200)));
      capOldest(Cloud, 4);
      sfx.whoosh();
    } else {
      E.push(new Gust(x));
      say(x, y, 'swish', '#16b5a3');
      sfx.whoosh();
    }
  },
  onSplash(s) {
    for (const e of E)
      if (e instanceof Flower && e.kind !== 'sun') {
        const h = e.head();
        if (dist(h.x, h.y, s.x, s.y) < s.r * 1.6 && e.color !== s.color) {
          e.color = s.color;
          petals(h.x, h.y, s.color, 5);
        }
      }
  },
  seed() {
    addSplash(W * 0.3, GY * 0.42, 90 * splashR(), PALETTE[4], true);
    addSplash(W * 0.66, GY * 0.3, 80 * splashR(), PALETTE[3], true);
    ['sun', 'round', 'tulip', 'daisy', 'round', 'tulip', 'daisy', 'round'].forEach((k, i) => {
      const hT = rand(70, 170);
      E.push(
        new Flower(W * (0.08 + i * 0.12) + rand(-14, 14), {
          kind: k,
          h: 1,
          hT,
          bloom: 1,
          color: k === 'sun' ? null : PALETTE[(i * 2) % 6],
        }),
      );
    });
    const L = lineFrom(bez({ x: W * 0.18, y: GY * 0.9 }, { x: W * 0.4, y: GY * 0.05 }, { x: W * 0.72, y: GY * 0.55 }), PALETTE[0]);
    L.grow = 0;
    L.animGrow = true;
    this.onLineDone(L);
    for (let i = 0; i < 3; i++) E.push(new Flyer(rand(60, W - 60), rand(80, GY * 0.6), PALETTE[i * 2 + 1]));
    E.push(new Flyer(W * 0.5, GY * 0.4, null, true));
  },
  tick() {
    const nf = alive(Flower).length,
      nb = E.filter((e) => e instanceof Flyer && !e.bee && !e.dead).length;
    if (nb < Math.min(8, 2 + Math.floor(nf / 6)) && Math.random() < 0.01)
      E.push(new Flyer(Math.random() < 0.5 ? -20 : W + 20, rand(80, GY * 0.6)));
  },
};
