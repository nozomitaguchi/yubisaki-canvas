// Dropper: lets marbles fall (marble run, music).
import { ctx } from '../core/canvas.js';
import { W, GY, SC } from '../core/screen.js';
import { rand, rint, clamp, dist, easeBack, rgba } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { sfx } from '../core/audio.js';
import { Fig, renderFig } from '../gfx/fig.js';
import { E } from '../sim/entities.js';
import { Prop } from './prop.js';

export class Dropper {
  constructor(x, y, kind, every) {
    this.x = x;
    this.y = y;
    this.kind = kind;
    this.every = every;
    this.t = 0.6;
    this.z = 6.5;
    this.grab = true;
    this.ci = rint(0, 5);
    this.pop = 0;
    this.max = kind === 'marble' ? 22 : 26;
  }
  update(dt) {
    this.pop = Math.min(1, this.pop + dt * 2);
    this.t -= dt;
    if (this.t <= 0) {
      this.t = this.every;
      let n = 0;
      for (const e of E) if (e instanceof Prop && e.kind === this.kind && !e.dead) n++;
      if (n < this.max) this.drop();
    }
  }
  drop() {
    const c = PALETTE[this.ci++ % PALETTE.length];
    E.push(new Prop(this.kind, this.x + rand(-2, 2), this.y + 26 * SC, { color: c, vx: rand(-12, 12) }));
  }
  draw() {
    const f = new Fig(SC),
      nc = PALETTE[this.ci % PALETTE.length];
    f.poly(
      [
        [-22, -22],
        [22, -22],
        [9, 6],
        [9, 18],
        [-9, 18],
        [-9, 6],
      ],
      '#c5d1e8',
    );
    f.line(
      [
        [-16, -14],
        [16, -14],
      ],
      1.4,
      'rgba(43,39,69,.3)',
    );
    f.circ(0, -4, 6.5, this.kind === 'marble' ? rgba(nc, 0.85) : nc, 1.6);
    renderFig(ctx, f, this.x, this.y, 1, 0, easeBack(this.pop));
  }
  hit(x, y) {
    return dist(x, y, this.x, this.y) < 30 * SC;
  }
  tap() {
    this.drop();
    sfx.plip();
  }
  hold(p) {
    this.x = clamp(p.x, 30, W - 30);
    this.y = clamp(p.y, 40, GY - 90);
  }
  release() {}
}
