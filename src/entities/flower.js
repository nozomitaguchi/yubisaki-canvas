// Flowers, and the pink line that grows them.
import { ctx } from '../core/canvas.js';
import { GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, RM, rand, pick, clamp, dist, easeBack, mix } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { paintCol } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { petals } from '../sim/particles.js';
import { rawAt, lineAlpha } from '../sim/lines.js';
import { wind } from '../sim/physics.js';
import { E } from '../sim/entities.js';
import { picture, stepOf, sizeAt } from '../gfx/sprites.js';

/* ---------- garden ---------- */
const leafKeys = [];
/** A leaf of length ~1.9·s, drawn from its stalk end at x,y. */
export function leaf(x, y, ang, s) {
  if (s <= 0.5) return;
  // leaves of nearly the same size share one picture
  const i = stepOf(s),
    sb = sizeAt(i),
    k = s / sb;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(k, k);
  picture(leafKeys[i + 8] || (leafKeys[i + 8] = 'leaf|' + i), -2, -sb * 0.42 - 2, sb * 1.9 + 2, sb * 0.42 + 2, () => paintLeaf(sb));
  ctx.restore();
}
function paintLeaf(s) {
  ctx.fillStyle = '#72c06b';
  ctx.beginPath();
  ctx.ellipse(s * 0.9, 0, s, s * 0.42, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#4e9a54';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(s * 1.7, 0);
  ctx.stroke();
}
/** An open flower head of radius r around 0,0. */
function paintBloom(r, n, kind, c) {
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 1.2;
  if (kind === 'tulip') {
    ctx.fillStyle = mix(c, -0.08);
    ctx.beginPath();
    ctx.ellipse(-r * 0.38, -r * 0.1, r * 0.42, r * 0.78, -0.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r * 0.38, -r * 0.1, r * 0.42, r * 0.78, 0.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = mix(c, 0.18);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.2, r * 0.45, r * 0.85, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  } else {
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.rotate((i / n) * TAU);
      ctx.beginPath();
      if (kind === 'daisy') ctx.ellipse(r * 0.62, 0, r * 0.55, r * 0.17, 0, 0, TAU);
      else if (kind === 'sun') ctx.ellipse(r * 0.78, 0, r * 0.5, r * 0.2, 0, 0, TAU);
      else ctx.ellipse(r * 0.5, 0, r * 0.52, r * 0.4, 0, 0, TAU);
      ctx.fillStyle = i % 2 ? mix(c, 0.18) : c;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = kind === 'sun' ? '#7a4b25' : '#ffd24a';
    ctx.beginPath();
    ctx.arc(0, 0, r * (kind === 'sun' ? 0.48 : 0.3), 0, TAU);
    ctx.fill();
    if (kind === 'sun') {
      ctx.fillStyle = '#5a3418';
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          d = r * 0.3 * Math.sqrt(i / 9);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.05, 0, TAU);
        ctx.fill();
      }
    }
  }
}
/** The head of flower fl at x,y. */
function drawBloom(fl, x, y, rot) {
  const r = fl.r,
    bloom = fl.bloom;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (bloom < 0.12) {
    ctx.fillStyle = '#6fbf6a';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.28, r * 0.4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }
  // an open flower never changes, so it is painted once and stamped from then on;
  // flowers of the same kind and colour and nearly the same size share one picture
  if (fl._pc !== fl.color) {
    fl._pc = fl.color;
    fl._pi = stepOf(r);
    fl._pk = `bloom|${fl.kind}|${fl.n}|${fl.color}|${fl._pi}`;
  }
  const rb = sizeAt(fl._pi),
    s = easeBack((bloom - 0.12) / 0.88) * (r / rb),
    half = rb * 1.32 + 2;
  ctx.scale(s, s);
  picture(fl._pk, -half, -half, half, half, () => paintBloom(rb, fl.n, fl.kind, fl.color));
  ctx.restore();
}
export class Flower {
  constructor(x, o = {}) {
    this.x = x;
    this.y = o.y ?? GY;
    this.vine = o.L || null;
    this.vd = o.d || 0;
    this.kind = o.kind || pick(['round', 'round', 'daisy', 'tulip', 'sun']);
    this.color = this.kind === 'sun' && !o.color ? '#f5b800' : o.color || pick(PALETTE);
    this.h = o.h ?? 0;
    this.hT = (o.hT || rand(70, 170)) * SC;
    if (o.h) this.h = this.hT;
    this.hMax = this.hT * 1.7;
    this.bloom = o.bloom ?? 0;
    this.r = (o.r || (this.kind === 'sun' ? rand(20, 26) : rand(13, 19))) * SC;
    this.ph = rand(0, 9);
    this.n = this.kind === 'daisy' ? 12 : this.kind === 'sun' ? 16 : 5;
    this.z = this.vine ? 3.5 : 2;
    this.delay = o.delay || 0;
    this.born = clock;
  }
  update(dt) {
    if (this.vine) {
      if (this.vine.dead) {
        this.dead = true;
        return;
      }
      const p = rawAt(this.vine, this.vd);
      this.x = p.x;
      this.y = p.y;
      if (this.vine.grow >= this.vd && clock - this.born > this.delay) this.bloom = Math.min(1, this.bloom + dt * 1.3);
      return;
    }
    this.y = GY;
    if (this.h < this.hT) this.h = Math.min(this.hT, this.h + 70 * dt);
    if (this.h > this.hT * 0.8) this.bloom = Math.min(1, this.bloom + dt * 0.9);
  }
  head() {
    if (this.vine) return { x: this.x, y: this.y, sw: 0 };
    const sw =
      (RM ? 0 : Math.sin(clock * 1.3 + this.ph) * 0.06) + clamp(wind.x / 900, -1, 1) * 0.4 * (1 + Math.sin(clock * 9 + this.ph) * 0.15);
    return { x: this.x + Math.sin(sw) * this.h, y: GY - Math.cos(sw) * this.h, sw };
  }
  draw() {
    const a = this.vine ? lineAlpha(this.vine) : 1;
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    const hd = this.head();
    if (!this.vine && this.h > 2) {
      ctx.strokeStyle = '#5aa35f';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.x, GY);
      ctx.quadraticCurveTo(this.x, GY - this.h * 0.5, hd.x, hd.y);
      ctx.stroke();
      const ls = Math.min(1, this.h / 80) * 13 * SC;
      leaf(this.x + (hd.x - this.x) * 0.12, GY - this.h * 0.28, -0.5 + hd.sw, ls);
      leaf(this.x + (hd.x - this.x) * 0.3, GY - this.h * 0.52, Math.PI + 0.5 + hd.sw, ls * 0.9);
    }
    drawBloom(this, hd.x, hd.y, hd.sw + (this.kind === 'tulip' ? 0 : this.ph));
    ctx.restore();
  }
  hit(x, y) {
    const h = this.head();
    return this.bloom > 0.2 && dist(x, y, h.x, h.y) < this.r + 14;
  }
  tap() {
    const h = this.head();
    petals(h.x, h.y, this.color, 14);
    this.bloom = 0.15;
    if (this.kind !== 'sun') {
      const c = paintCol();
      this.color = c !== this.color ? c : pick(PALETTE);
    }
    sfx.note(h.y);
  }
}
export function flowerLine(L) {
  let k = 0;
  for (let d = 30; d < L.len; d += 46, k++)
    E.push(
      new Flower(0, {
        L,
        d,
        color: pick(['#ff5c8a', '#ff8fb1', '#ffd1e0', '#ffffff']),
        kind: pick(['round', 'daisy']),
        r: rand(8, 11),
        delay: k * 0.12,
      }),
    );
}
