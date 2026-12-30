// Paint bubbles that float by; popping one makes a splash.
import { ctx } from '../core/canvas.js';
import { W, GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, rand, pick, clamp, dist, easeBack } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { world } from '../core/state.js';
import { addP, pg, say } from '../sim/particles.js';
import { wind, jumpV } from '../sim/physics.js';
import { makeSplash, addSplash } from '../sim/splash.js';
import { E } from '../sim/entities.js';
import { Doodle } from './doodle.js';
import { Walker } from './walker.js';
import { Prop } from './prop.js';
import { Fish } from '../worlds/sea.js';

export class PaintBubble {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.r = rand(24, 36) * SC;
    this.color = pick(PALETTE);
    this.inner = makeSplash(0, 0, this.r * 0.5, this.color);
    this.t = rand(0, 9);
    this.vy = world.phys.ground ? -rand(14, 26) : rand(-15, 15);
    this.vx = rand(-14, 14);
    this.z = 7.5;
    this.pop = 0;
    this.grab = true;
    this.held = false;
    this.born = clock;
  }
  update(dt) {
    this.t += dt;
    this.pop = Math.min(1, this.pop + dt * 2);
    if (this.held) return;
    this.x += (this.vx + Math.sin(this.t * 0.7) * 14 + wind.x * 0.12) * dt;
    this.y += this.vy * dt + Math.sin(this.t * 1.1) * 0.3;
    if (this.x < this.r) {
      this.x = this.r;
      this.vx = Math.abs(this.vx);
    }
    if (this.x > W - this.r) {
      this.x = W - this.r;
      this.vx = -Math.abs(this.vx);
    }
    if (!world.phys.ground) {
      if (this.y < this.r || this.y > GY - this.r) this.vy *= -1;
      this.y = clamp(this.y, this.r, GY - this.r);
    }
    if (this.y < -this.r * 2 || clock - this.born > 70) this.dead = true;
  }
  draw() {
    const s = easeBack(this.pop),
      r = this.r;
    ctx.save();
    ctx.translate(this.x, this.y + Math.sin(this.t * 2) * 2);
    ctx.scale(s * (1 + Math.sin(this.t * 3) * 0.02), s * (1 - Math.sin(this.t * 3) * 0.02));
    ctx.save();
    ctx.rotate(this.t * 0.5);
    const sz = this.inner.pad * 2 * 0.85;
    ctx.globalAlpha *= 0.92;
    ctx.drawImage(this.inner.c, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
    const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    gr.addColorStop(0, 'rgba(255,255,255,.3)');
    gr.addColorStop(0.7, 'rgba(255,255,255,.06)');
    gr.addColorStop(1, 'rgba(255,255,255,.4)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(255,120,200,.45)';
    ctx.beginPath();
    ctx.arc(0, 0, r - 3, 0.3 + this.t * 0.3, 1.5 + this.t * 0.3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90,220,255,.45)';
    ctx.beginPath();
    ctx.arc(0, 0, r - 3, 2.6 + this.t * 0.3, 3.8 + this.t * 0.3);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, -r * 0.45, r * 0.16, r * 0.09, -0.7, 0, TAU);
    ctx.fill();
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
  release(vx, vy) {
    this.held = false;
    this.vx = vx * 0.15;
    this.vy = world.phys.ground ? Math.min(-10, vy * 0.15) : vy * 0.15;
  }
  burst() {
    if (this.dead) return;
    this.dead = true;
    const r = this.r;
    addSplash(this.x, this.y, r * 2.3, this.color);
    addP({ kind: 'ring', x: this.x, y: this.y, life: 0.4, size: r * 0.6, color: '#fff' });
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU),
        v = rand(120, 320);
      addP({
        x: this.x,
        y: this.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: pg() * 3,
        life: rand(0.6, 1.1),
        size: rand(3, 6),
        color: this.color,
        drag: 1,
      });
    }
    for (const e of E) {
      if (e === this || e.dead) continue;
      if (e instanceof Prop && !e.held) {
        const dx = e.b.x - this.x,
          dy = e.b.y - this.y,
          d = Math.hypot(dx, dy) || 1;
        if (d < r * 5) {
          const k = (1 - d / (r * 5)) * 420;
          e.b.vx += (dx / d) * k;
          e.b.vy += (dy / d) * k;
        }
      } else if (e instanceof Walker && (e.state === 'walk' || e.state === 'air') && !(world.id === 'sea' && e instanceof Doodle)) {
        const c = e.center(),
          dx = c.x - this.x,
          dy = c.y - this.y,
          d = Math.hypot(dx, dy) || 1;
        if (d < r * 4) {
          if (e.state === 'walk') e.toAir((dx / d) * 160, -jumpV(50 * SC));
          else {
            e.b.vx += (dx / d) * 200;
            e.b.vy += (dy / d) * 200;
          }
        }
      } else if (e instanceof Fish && dist(e.x, e.y, this.x, this.y) < r * 5) e.flee(this.x, this.y);
    }
    say(this.x, this.y - r - 8, 'bang', this.color);
  }
}
