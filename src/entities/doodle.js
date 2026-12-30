// Doodle: the child's own drawing, walking around.
import { ctx } from '../core/canvas.js';
import { W, GY, SC } from '../core/screen.js';
import { rand, clamp, easeBack } from '../core/util.js';
import { world } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { say } from '../sim/particles.js';
import { E } from '../sim/entities.js';
import { Walker } from './walker.js';
import { Prop } from './prop.js';

/* ---------- Doodle: the child's own drawing ---------- */
export class Doodle extends Walker {
  constructor(img, x, y, o = {}) {
    const ar = img.width / img.height,
      dh = ar > 1.4 ? (88 / ar) * 1.4 : 88,
      dw = dh * ar;
    super({ r: Math.min(dw, dh) * 0.32, h: dh, sp: 42, climb: true, voice: 'heart' }, x, y, o);
    this.img = img;
    this.dw = dw;
    this.dh = dh;
    this.z = 4.5;
    this.k = SC * (o.scale || 1);
    this.sw = { vx: rand(-40, 40), vy: 0, tx: x, ty: y, tt: 0, thrown: 0 };
    if (world.id === 'sea') {
      this.state = 'swim';
      this.y = clamp(y, 90, GY - 60);
    }
  }
  update(dt) {
    if (world.id !== 'sea') return super.update(dt);
    this.t += dt;
    this.pop = Math.min(1, this.pop + dt * 2.5);
    const s = this.sw;
    if (this.state === 'held') return;
    if (s.thrown > 0) {
      s.thrown -= dt;
      s.vy += 120 * dt;
      s.vx *= 1 - dt * 1.5;
      s.vy *= 1 - dt * 1.5;
    } else {
      s.tt -= dt;
      if (s.tt <= 0) {
        s.tt = rand(2, 5);
        s.tx = clamp(this.x + rand(-300, 300), 60, W - 60);
        s.ty = clamp(this.y + rand(-140, 140), 90, GY - 60);
      }
      const dx = s.tx - this.x,
        dy = s.ty - this.y,
        dl = Math.hypot(dx, dy) || 1;
      s.vx += ((dx / dl) * 55 - s.vx) * dt;
      s.vy += ((dy / dl) * 35 - s.vy) * dt;
    }
    this.x = clamp(this.x + s.vx * dt, 40, W - 40);
    this.y = clamp(this.y + s.vy * dt, 60, GY - 40);
    if (Math.abs(s.vx) > 6) this.face = s.vx > 0 ? 1 : -1;
  }
  center() {
    if (world.id === 'sea') return { x: this.x, y: this.y };
    return super.center();
  }
  hold(p) {
    if (world.id === 'sea') {
      this.state = 'held';
      this.x = p.x;
      this.y = p.y;
      return;
    }
    super.hold(p);
  }
  release(vx, vy) {
    if (world.id === 'sea') {
      this.state = 'swim';
      this.sw.vx = vx * 0.5;
      this.sw.vy = vy * 0.5;
      this.sw.thrown = 1.2;
      return;
    }
    super.release(vx, vy);
  }
  tap() {
    if (world.id === 'sea') {
      say(this.x, this.y - this.dh * this.k * 0.6, 'heart', '#ff5c8a');
      sfx.boing();
      this.sw.vy = -120;
      for (let i = 0; i < 3; i++) E.push(new Prop('bubble', this.x, this.y - 10));
      return;
    }
    super.tap();
  }
  draw() {
    const k = this.k * easeBack(this.pop) * (this.out ? 1 - this.out : 1);
    if (k <= 0.01) return;
    const dw = this.dw * k,
      dh = this.dh * k;
    ctx.save();
    if (world.id === 'sea') {
      ctx.translate(this.x, this.y);
      ctx.rotate(Math.sin(this.t * 2.4) * 0.12);
      ctx.scale(this.face, 1);
      ctx.drawImage(this.img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
      return;
    }
    const hop = this.moving ? -Math.abs(Math.sin(this.ph)) * 7 * this.k : 0,
      wob = this.moving ? Math.sin(this.ph) * 0.09 : this.state === 'air' ? 0 : Math.sin(this.t * 2) * 0.03;
    const sq = this.moving ? 1 - 0.06 * Math.cos(this.ph * 2) : 1;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot + wob);
    ctx.translate(0, hop);
    ctx.scale(this.face, sq);
    ctx.drawImage(this.img, -dw / 2, -dh, dw, dh);
    ctx.restore();
  }
  hit(x, y) {
    const c = this.center(),
      k = this.k;
    return Math.abs(x - c.x) < this.dw * k * 0.5 && Math.abs(y - c.y) < this.dh * k * 0.5;
  }
}
