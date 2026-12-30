// Bell: rings when something hits it.
import { ctx } from '../core/canvas.js';
import { W, GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { rand, clamp, dist, easeBack } from '../core/util.js';
import { tone, pitchByY } from '../core/audio.js';
import { Fig, renderFig } from '../gfx/fig.js';
import { FIG } from '../gfx/figures.js';
import { addP } from '../sim/particles.js';

export class Bell {
  constructor(x, y, type) {
    this.x = x;
    this.y = Math.min(y, GY - 30);
    this.type = type;
    this.r = (type === 'drum' ? 22 : 15) * SC;
    this.isStatic = true;
    this.bounce = type === 'drum' ? 0.8 : 0.55;
    this.z = 3.8;
    this.grab = true;
    this.wob = 0;
    this.pop = 0;
    this.last = 0;
  }
  onHit(b, vn) {
    if (clock - this.last < 0.06) return;
    this.last = clock;
    this.wob = 1;
    if (this.type === 'drum') {
      tone(95, 0.25, 'sine', 0.22, 0.45);
      tone(190, 0.07, 'triangle', 0.05, 0.5);
    } else {
      const f = pitchByY(this.y);
      tone(f * 2, 1.2, 'sine', 0.08);
      tone(f * 5.4, 0.6, 'sine', 0.02);
    }
    addP({ kind: 'ring', x: this.x, y: this.y, life: 0.35, size: this.r * 0.7, color: this.type === 'drum' ? '#ff5c8a' : '#ffd24a' });
    addP({
      kind: 'note',
      x: this.x + rand(-10, 10),
      y: this.y - this.r - 6,
      vy: -50,
      vx: rand(-20, 20),
      life: 1,
      size: 18,
      color: this.type === 'drum' ? '#ff5c8a' : '#e0a800',
    });
  }
  update(dt) {
    this.wob = Math.max(0, this.wob - dt * 2.5);
    this.pop = Math.min(1, this.pop + dt * 2.5);
  }
  draw() {
    const f = new Fig(SC);
    FIG[this.type === 'drum' ? 'drum' : 'bell'](f, { r: this.type === 'drum' ? 22 : 15 });
    renderFig(ctx, f, this.x, this.y, 1, Math.sin(this.wob * 20) * this.wob * 0.25, easeBack(this.pop) * (1 + this.wob * 0.1));
  }
  hit(x, y) {
    return dist(x, y, this.x, this.y) < this.r + 10;
  }
  tap() {
    this.onHit(null, 200);
  }
  hold(p) {
    this.x = clamp(p.x, 20, W - 20);
    this.y = clamp(p.y, 40, GY - 30);
  }
  release() {}
}
