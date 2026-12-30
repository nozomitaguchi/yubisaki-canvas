// Ladder.
import { ctx } from '../core/canvas.js';
import { W, GY, SC } from '../core/screen.js';
import { INK, clamp, easeBack } from '../core/util.js';
import { world } from '../core/state.js';
import { sfx } from '../core/audio.js';

/* ---------- shared: ladders, paint bubbles ---------- */
export class Ladder {
  constructor(x, top) {
    this.x = x;
    this.top = Math.min(top, GY - 50);
    this.z = 1.5;
    this.pop = 0;
    this.grab = true;
    this.wob = 0;
  }
  update(dt) {
    this.pop = Math.min(1, this.pop + dt * 2);
    this.wob = Math.max(0, this.wob - dt);
  }
  draw() {
    const k = easeBack(this.pop),
      top = GY - (GY - this.top) * k,
      w = 6.5 * SC,
      sw = Math.sin(this.wob * 30) * this.wob * 4;
    ctx.save();
    ctx.lineCap = 'round';
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(this.x - w + sw, top);
      ctx.lineTo(this.x - w, GY);
      ctx.moveTo(this.x + w + sw, top);
      ctx.lineTo(this.x + w, GY);
      for (let y = GY - 8 * SC; y > top + 3; y -= 9 * SC) {
        const q = ((GY - y) / (GY - top)) * sw;
        ctx.moveTo(this.x - w + q, y);
        ctx.lineTo(this.x + w + q, y);
      }
    };
    path();
    ctx.strokeStyle = world.id === 'space' ? 'rgba(40,30,110,.35)' : 'rgba(255,255,255,.9)';
    ctx.lineWidth = 5.5;
    ctx.stroke();
    path();
    ctx.strokeStyle = world.id === 'space' ? '#fff' : INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  hit(x, y) {
    return Math.abs(x - this.x) < 14 * SC && y > this.top - 6 && y < GY;
  }
  tap() {
    this.wob = 0.6;
    sfx.plip();
  }
  hold(p) {
    this.x = clamp(p.x, 20, W - 20);
    this.top = clamp(p.y, 40, GY - 50);
  }
  release() {}
}
