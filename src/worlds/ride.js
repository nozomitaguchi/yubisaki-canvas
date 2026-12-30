// World: cars, planes and the train.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, INK, rand, pick, clamp, dist, easeBack, mix, rr } from '../core/util.js';
import { PALETTE, WHITE } from '../core/palette.js';
import { paintCol } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { addP, say } from '../sim/particles.js';
import { recalc, pointAt, lineFrom, lineAlpha } from '../sim/lines.js';
import { wind, LAND } from '../sim/physics.js';
import { splashR, addSplash } from '../sim/splash.js';
import { E, capOldest } from '../sim/entities.js';
import { Prop } from '../entities/prop.js';
import { sky, puffCloud } from '../gfx/scenery.js';
import { picture } from '../gfx/sprites.js';

/* ---------- vehicles ---------- */
function drawCar(x, y, dir, c, kind, sc, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * sc, sc);
  ctx.lineJoin = 'round';
  const halo = () => {
    ctx.strokeStyle = 'rgba(255,255,255,.92)';
    ctx.lineWidth = 6;
    ctx.stroke();
  };
  const body = (fill) => {
    halo();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  };
  const wheel = (wx) => {
    ctx.save();
    ctx.translate(wx, -9);
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, TAU);
    halo();
    ctx.fillStyle = '#34324a';
    ctx.fill();
    ctx.rotate(t * 8);
    ctx.fillStyle = '#e9e6f5';
    ctx.fillRect(-4, -1.2, 8, 2.4);
    ctx.fillRect(-1.2, -4, 2.4, 8);
    ctx.restore();
  };
  const glass = 'rgba(232,244,255,.95)';
  if (kind === 'bus') {
    rr(ctx, -56, -52, 112, 42, 10);
    body(c);
    ctx.fillStyle = mix(c, 0.35);
    ctx.fillRect(-55, -22, 110, 5);
    ctx.fillStyle = glass;
    for (let i = 0; i < 5; i++) {
      rr(ctx, -49 + i * 18, -46, 13, 15, 3);
      ctx.fill();
    }
    rr(ctx, 42, -46, 10, 20, 3);
    ctx.fill();
    wheel(-34);
    wheel(34);
  } else if (kind === 'truck') {
    rr(ctx, -48, -50, 66, 40, 5);
    body(mix(c, 0.45));
    rr(ctx, 20, -40, 26, 30, 7);
    body(c);
    ctx.fillStyle = glass;
    rr(ctx, 30, -36, 12, 12, 3);
    ctx.fill();
    wheel(-32);
    wheel(-10);
    wheel(32);
  } else {
    ctx.beginPath();
    ctx.moveTo(-36, -12);
    ctx.lineTo(-36, -24);
    ctx.quadraticCurveTo(-35, -29, -27, -29);
    ctx.lineTo(-17, -29);
    ctx.lineTo(-9, -41);
    ctx.lineTo(13, -41);
    ctx.lineTo(23, -29);
    ctx.lineTo(31, -28);
    ctx.quadraticCurveTo(37, -27, 37, -18);
    ctx.lineTo(37, -12);
    ctx.closePath();
    body(c);
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(-13, -30);
    ctx.lineTo(-7, -38);
    ctx.lineTo(1, -38);
    ctx.lineTo(1, -30);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, -30);
    ctx.lineTo(5, -38);
    ctx.lineTo(11, -38);
    ctx.lineTo(18, -30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3a8';
    ctx.beginPath();
    ctx.arc(33, -21, 3, 0, TAU);
    ctx.fill();
    wheel(-21);
    wheel(21);
  }
  ctx.restore();
}
class Car {
  constructor(x, y, c, kind, dir) {
    this.x = x;
    this.y = y;
    this.color = c;
    this.kind = kind || pick(['car', 'car', 'bus', 'truck']);
    this.dir = dir || (Math.random() < 0.5 ? 1 : -1);
    this.lane = this.dir > 0 ? 0 : 1;
    this.sp = rand(70, 105);
    this.vy = 0;
    this.fall = y < this.laneY() - 2;
    this.jh = 0;
    this.jv = 0;
    this.z = this.lane ? 2 : 4;
    this.sc = (this.lane ? 0.82 : 1) * SC;
    this.t = rand(0, 9);
  }
  laneY() {
    return this.lane ? GY + 3 : GY + 16;
  }
  len() {
    return { car: 74, bus: 114, truck: 96 }[this.kind] * this.sc;
  }
  update(dt) {
    this.t += dt;
    if (this.jv || this.jh > 0) {
      this.jv -= 1400 * dt;
      this.jh += this.jv * dt;
      if (this.jh <= 0) {
        this.jh = 0;
        this.jv = 0;
      }
    }
    if (this.fall) {
      this.vy += 1300 * dt;
      this.y += this.vy * dt;
      if (this.y >= this.laneY()) {
        this.y = this.laneY();
        this.fall = false;
        this.jv = Math.min(320, this.vy * 0.25);
        sfx.thud();
      }
      return;
    }
    this.y = this.laneY();
    let sp = this.sp;
    for (const o of E)
      if (o instanceof Car && o !== this && o.lane === this.lane && !o.fall) {
        const dx = (o.x - this.x) * this.dir;
        if (dx > 0 && dx < (this.len() + o.len()) / 2 + 16) sp = Math.min(sp, o.sp * 0.85);
      }
    this.x += this.dir * sp * dt;
    if (this.dir > 0 && this.x > W + 140) this.x = -140;
    if (this.dir < 0 && this.x < -140) this.x = W + 140;
  }
  draw() {
    drawCar(this.x, this.y - this.jh, this.dir, this.color, this.kind, this.sc, this.t * this.dir);
  }
  hit(x, y) {
    return Math.abs(x - this.x) < this.len() / 2 && y < this.y + 6 && y > this.y - this.jh - 56 * this.sc;
  }
  tap() {
    this.jv = 330;
    say(this.x, this.y - 70 * this.sc, 'voice', this.color);
    sfx.honk();
  }
}
function drawPlane(c) {
  ctx.lineJoin = 'round';
  const shp = (fill, fn) => {
    ctx.beginPath();
    fn();
    ctx.strokeStyle = 'rgba(255,255,255,.92)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  };
  shp(mix(c, 0.35), () => {
    ctx.moveTo(-4, -2);
    ctx.lineTo(6, -2);
    ctx.lineTo(-6, -18);
    ctx.lineTo(-14, -18);
    ctx.closePath();
  });
  shp(c, () => {
    ctx.moveTo(-28, -4);
    ctx.lineTo(-20, -4);
    ctx.lineTo(-30, -22);
    ctx.lineTo(-37, -22);
    ctx.closePath();
  });
  shp(c, () => ctx.ellipse(0, 0, 36, 9.5, 0, 0, TAU));
  ctx.fillStyle = 'rgba(232,244,255,.95)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(-15 + i * 7, -2, 2.1, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(27, -2.5, 5, 3, -0.3, 0, TAU);
  ctx.fill();
  shp(mix(c, -0.15), () => {
    ctx.moveTo(-6, 2);
    ctx.lineTo(8, 2);
    ctx.lineTo(-8, 24);
    ctx.lineTo(-18, 24);
    ctx.closePath();
  });
}
class Plane {
  constructor(x, y, c, dir) {
    this.x = x;
    this.y = y;
    this.color = c;
    this.dir = dir || (Math.random() < 0.5 ? 1 : -1);
    this.sp = rand(85, 135);
    this.loop = 0;
    this.z = 6;
    this.t = rand(0, 9);
    this.tr = 0;
    this.px = x;
    this.py = y;
    this.rot = 0;
    this.pop = 0;
  }
  update(dt) {
    this.t += dt;
    this.pop = Math.min(1, this.pop + dt * 2.5);
    this.x += this.dir * this.sp * dt;
    let ox = 0,
      oy = 0,
      rot = Math.cos(this.t * 1.2) * 0.05;
    if (this.loop > 0) {
      this.loop -= dt;
      const ang = (1 - this.loop / 1.4) * TAU;
      ox = Math.sin(ang) * 60 * this.dir;
      oy = -(1 - Math.cos(ang)) * 60;
      rot = -ang;
    }
    this.px = this.x + ox;
    this.py = this.y + Math.sin(this.t * 1.2) * 6 + oy;
    this.rot = rot;
    this.tr -= dt;
    if (this.tr <= 0) {
      this.tr = 0.045;
      const a = this.rot * this.dir;
      addP({ kind: 'puff', x: this.px - Math.cos(a) * 34 * this.dir, y: this.py - Math.sin(a) * 34, life: 1.8, size: 4.5 });
    }
    if (this.x > W + 170) {
      this.x = -170;
      this.y = rand(70, GY * 0.5);
    }
    if (this.x < -170) {
      this.x = W + 170;
      this.y = rand(70, GY * 0.5);
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.px, this.py);
    ctx.scale(this.dir, 1);
    ctx.rotate(this.rot);
    const s = easeBack(this.pop) * SC;
    ctx.scale(s, s);
    drawPlane(this.color);
    ctx.restore();
  }
  hit(x, y) {
    return dist(x, y, this.px, this.py) < 42 * SC;
  }
  tap() {
    if (this.loop <= 0) {
      this.loop = 1.4;
      say(this.px, this.py - 40, 'spark', this.color);
      sfx.whoosh();
    }
  }
}
/** One car of a train seen from above, at x,y and turned by a. `key` names its picture (same colour, same kind). */
function drawTrainCar(x, y, a, c, head, key) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  picture(key, -29, -16, 36, 16, () => paintTrainCar(c, head));
  ctx.restore();
}
function paintTrainCar(c, head) {
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#4a4660';
  ctx.fillRect(-25, -2, 5, 4);
  ctx.beginPath();
  if (head) {
    ctx.moveTo(-21, -12);
    ctx.lineTo(16, -12);
    ctx.quadraticCurveTo(32, -10, 32, 0);
    ctx.quadraticCurveTo(32, 10, 16, 12);
    ctx.lineTo(-21, 12);
    ctx.closePath();
  } else {
    ctx.roundRect ? ctx.roundRect(-21, -12, 42, 24, 7) : rr(ctx, -21, -12, 42, 24, 7);
  }
  ctx.strokeStyle = 'rgba(255,255,255,.92)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = c;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = mix(c, 0.5);
  rr(ctx, -17, -5, head ? 30 : 34, 10, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  for (let i = 0; i < (head ? 3 : 4); i++) {
    rr(ctx, -15 + i * 8.3, -3, 5.5, 6, 2);
    ctx.fill();
  }
  if (head) {
    ctx.fillStyle = '#fff3a8';
    ctx.beginPath();
    ctx.arc(26, -4.5, 2.4, 0, TAU);
    ctx.arc(26, 4.5, 2.4, 0, TAU);
    ctx.fill();
  }
}
export class Train {
  constructor(L, c) {
    this.L = L;
    this.color = c === WHITE ? pick(PALETTE) : c;
    this.gap = 46;
    this.n = clamp(Math.floor(L.len / this.gap) - 1, 1, 5);
    this.d = 0;
    this.dir = 1;
    this.sp = 115;
    this.boost = 0;
    this.z = 5;
    this.smoke = 0;
    this.cars = [];
  }
  update(dt) {
    const L = this.L;
    if (L.dead) {
      this.dead = true;
      return;
    }
    const sp = this.sp * (this.boost > 0 ? 2.2 : 1);
    this.boost -= dt;
    this.d += sp * this.dir * dt;
    const tl = (this.n - 1) * this.gap;
    if (L.closed) this.d = ((this.d % L.len) + L.len) % L.len;
    else if (this.dir > 0 && this.d >= L.len) {
      this.dir = -1;
      this.d = L.len - tl;
    } else if (this.dir < 0 && this.d <= 0) {
      this.dir = 1;
      this.d = tl;
    }
    this.cars = [];
    for (let i = 0; i < this.n; i++) {
      let cd = this.d - i * this.gap * this.dir;
      if (L.closed) cd = ((cd % L.len) + L.len) % L.len;
      else if (cd < 0 || cd > L.len) continue;
      const p = pointAt(L, cd);
      this.cars.push({ x: p.x, y: p.y, a: p.a + (this.dir < 0 ? Math.PI : 0), head: i === 0 });
    }
    this.smoke -= dt;
    const h = this.cars.find((c) => c.head);
    if (h && this.smoke <= 0) {
      this.smoke = 0.22;
      addP({ kind: 'puff', x: h.x + Math.cos(h.a) * 10, y: h.y + Math.sin(h.a) * 10 - 6, vy: -30, life: 1.4, size: 5 });
    }
  }
  draw() {
    if (this._kcol !== this.color) {
      this._kcol = this.color;
      this._kc = 'traincar|' + this.color;
      this._kh = 'trainhead|' + this.color;
    }
    ctx.save();
    ctx.globalAlpha *= lineAlpha(this.L);
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      drawTrainCar(c.x, c.y, c.a, this.color, c.head, c.head ? this._kh : this._kc);
    }
    ctx.restore();
  }
  hit(x, y) {
    return this.cars.some((c) => dist(x, y, c.x, c.y) < 26);
  }
  tap() {
    this.boost = 2.2;
    const h = this.cars[0] || { x: 0, y: 0 };
    say(h.x, h.y - 34, 'voice', this.color);
    sfx.whistle();
  }
}
export const rideWorld = {
  label: 'のりもの',
  ic: 'train',
  penIc: 'rail',
  penLabel: 'せんろ',
  phys: LAND,
  stamps: [
    { id: 'car', ic: 'car', label: 'くるま' },
    { id: 'plane', ic: 'plane', label: 'ひこうき' },
    { id: 'balloon', ic: 'balloon', label: 'ききゅう' },
  ],
  bg(g) {
    sky(g, [
      [0, '#e5eeff'],
      [0.7, '#f1eeff'],
      [1, '#faf4ff'],
    ]);
    puffCloud(g, W * 0.12, H * 0.16, 24, 'rgba(255,255,255,.85)');
    puffCloud(g, W * 0.5, H * 0.09, 18, 'rgba(255,255,255,.75)');
    puffCloud(g, W * 0.86, H * 0.2, 28, 'rgba(255,255,255,.85)');
    let x = -10;
    while (x < W) {
      const w = rand(40, 90),
        h = rand(H * 0.07, H * 0.26),
        c = pick(['#dcd6f2', '#d3def3', '#e3dbf3']);
      g.fillStyle = c;
      g.fillRect(x, GY - 6 - h, w - 4, h);
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (let yy = GY - h + 4; yy < GY - 18; yy += 14)
        for (let xx = x + 7; xx < x + w - 12; xx += 12) if (Math.random() < 0.7) g.fillRect(xx, yy, 5, 7);
      x += w;
    }
    g.fillStyle = '#bfe0a6';
    g.fillRect(0, GY + 26, W, H - GY);
    g.fillStyle = '#656a83';
    g.fillRect(0, GY - 6, W, 32);
    g.fillStyle = '#9096ad';
    g.fillRect(0, GY - 8, W, 4);
    g.strokeStyle = '#f6e7a8';
    g.lineWidth = 3;
    g.setLineDash([18, 14]);
    g.beginPath();
    g.moveTo(0, GY + 9);
    g.lineTo(W, GY + 9);
    g.stroke();
    g.setLineDash([]);
    for (let i = 0; i < W / 26; i++) {
      g.fillStyle = pick(['#a7d38c', '#d8f0c6']);
      g.beginPath();
      g.arc(rand(0, W), rand(GY + 34, H), rand(1.5, 3), 0, TAU);
      g.fill();
    }
  },
  drawLine(L, a) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = 'rgba(141,108,82,.9)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    for (let d = 4; d < L.len; d += 11) {
      const p = pointAt(L, d),
        nx = -Math.sin(p.a) * 10,
        ny = Math.cos(p.a) * 10;
      ctx.moveTo(p.x + nx, p.y + ny);
      ctx.lineTo(p.x - nx, p.y - ny);
    }
    ctx.stroke();
    const Pn = L.pts;
    for (const off of [-5.5, 5.5]) {
      ctx.beginPath();
      for (let i = 0; i < Pn.length; i++) {
        const a0 = Pn[Math.max(0, i - 2)],
          a1 = Pn[Math.min(Pn.length - 1, i + 2)],
          ang = Math.atan2(a1.y - a0.y, a1.x - a0.x);
        const x = Pn[i].x - Math.sin(ang) * off,
          y = Pn[i].y + Math.cos(ang) * off;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = '#555a72';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  },
  onLineDone(L) {
    const a = L.pts[0],
      b = L.pts[L.pts.length - 1];
    if (L.len > 220 && dist(a.x, a.y, b.x, b.y) < 70) {
      L.pts.push({ x: a.x, y: a.y });
      recalc(L);
      L.closed = true;
    }
    if (L.len > 70) {
      E.push(new Train(L, L.color));
      sfx.whistle();
    }
  },
  onStamp(id, x, y) {
    if (id === 'car') {
      E.push(new Car(x, Math.min(y, GY), paintCol(), null, x < W / 2 ? 1 : -1));
      capOldest(Car, 12);
      sfx.pop();
    } else if (id === 'plane') {
      E.push(new Plane(x, clamp(y, 60, GY - 140), paintCol(), x < W / 2 ? 1 : -1));
      capOldest(Plane, 6);
      sfx.whoosh();
    } else {
      E.push(new Prop('balloon', x, Math.min(y, GY - 60)));
      capOldest(Prop, 6, (p) => p.kind === 'balloon');
      sfx.whoosh();
    }
  },
  onSplash(s) {
    for (const e of E) if (e instanceof Car && Math.abs(e.x - s.x) < s.r * 1.6 && s.y > GY - 160) e.tap();
  },
  tick() {
    wind.x += Math.sin(clock * 0.23) * 70;
  },
  seed() {
    addSplash(W * 0.3, GY * 0.5, 90 * splashR(), PALETTE[4], true);
    addSplash(W * 0.78, GY * 0.62, 80 * splashR(), PALETTE[3], true);
    const cx = W * 0.56,
      cy = GY * 0.52,
      rx = Math.min(W * 0.27, 360),
      ry = Math.min(GY * 0.26, 170),
      pts = [];
    for (let i = 0; i <= 96; i++) {
      const t = (i / 96) * TAU;
      pts.push({ x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry });
    }
    const L = lineFrom(pts, PALETTE[1]);
    L.closed = true;
    const tr = new Train(L, PALETTE[1]);
    tr.n = 4;
    E.push(tr);
    ['car', 'bus', 'car', 'truck'].forEach((k, i) =>
      E.push(new Car(W * (0.12 + i * 0.24), GY + 20, PALETTE[(i + 2) % 6], k, i % 2 ? -1 : 1)),
    );
    E.push(new Plane(W * 0.2, GY * 0.2, PALETTE[5], 1));
    E.push(new Plane(W * 0.8, GY * 0.12, PALETTE[0], -1));
    E.push(new Prop('balloon', W * 0.14, GY * 0.55, { color: PALETTE[4] }));
  },
};
