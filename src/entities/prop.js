// Prop: loose physical things (fruit, balls, eggs, marbles...).
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, rand, rint, pick, clamp, dist, easeBack, rgba, mix } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { world, paintCol } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { Fig, renderFig } from '../gfx/fig.js';
import { FIG } from '../gfx/figures.js';
import { DINOS } from './species.js';
import { addP, pg, burst, say } from '../sim/particles.js';
import { nearestOnLine } from '../sim/lines.js';
import { physStep, jumpV } from '../sim/physics.js';
import { E, capOldest } from '../sim/entities.js';
import { Doodle } from './doodle.js';
import { Walker } from './walker.js';
import { Flower } from './flower.js';

/* ---------- Prop: loose physical things ---------- */
const PROPS = {
  fruit: { r: 13, bounce: 0.35, fric: 0.03, solid: true, life: 70 },
  ball: { r: 17, bounce: 0.78, fric: 0.006, solid: true, life: 120 },
  balloon: { r: 30, bounce: 0.2, fric: 0.05, gs: -0.06, drag: 1, windK: 1, solid: true, life: 90 },
  flake: { r: 4, bounce: 0.1, fric: 0.2, gs: 0.3, drag: 2.5, windK: 0.5, life: 30 },
  bubble: { r: 9, bounce: 0.05, fric: 0, gs: -0.45, drag: 0.4, life: 40 },
  seed: { r: 5, bounce: 0.35, fric: 0.05, windK: 1.2, solid: true, life: 40 },
  egg: { r: 16, bounce: 0.35, fric: 0.06, solid: true, life: 90 },
  rock: { r: 12, bounce: 0.25, fric: 0.015, solid: true, life: 32 },
  star: { r: 10, bounce: 0.95, fric: 0, solid: true, life: 60 },
  jelly: { r: 14, bounce: 0.3, fric: 0.02, gs: 0.18, drag: 0.4, life: 1e9 },
  bean: { r: 4.5, bounce: 0.4, fric: 0.05, solid: true, life: 150 },
  mbead: { r: 17, bounce: 0.16, fric: 0.1, solid: true, life: 1e9 },
  marble: { r: 11, bounce: 0.45, fric: 0.004, solid: true, life: 70 },
  note: { r: 9, bounce: 0.55, fric: 0.01, solid: true, life: 40 },
  snowball: { r: 12, bounce: 0.2, fric: 0.05, solid: true, life: 110 },
  snowman: { r: 20, bounce: 0.1, fric: 0.3, solid: true, life: 150 },
  candy: { r: 12, bounce: 0.35, fric: 0.04, solid: true, life: 90 },
  donut: { r: 17, bounce: 0.5, fric: 0.03, solid: true, life: 90 },
};
export class Prop {
  constructor(kind, x, y, o = {}) {
    const d = PROPS[kind];
    this.kind = kind;
    this.color = o.color || paintCol();
    const r = (o.r || d.r) * (kind === 'flake' || kind === 'bubble' || kind === 'seed' ? 1 : SC);
    this.b = {
      x,
      y,
      vx: o.vx || 0,
      vy: o.vy || 0,
      r,
      bounce: d.bounce,
      fric: d.fric,
      gs: d.gs ?? 1,
      drag: d.drag || 0,
      windK: d.windK ?? 0.3,
      sound: kind !== 'bubble' && kind !== 'flake' && kind !== 'seed' && kind !== 'jelly' && kind !== 'bean',
    };
    this.solid = !!d.solid;
    this.life = d.life;
    this.born = clock;
    this.rot = rand(0, TAU);
    this.spin = 0;
    this.rest = 0;
    this.z = kind === 'bubble' ? 7 : 4;
    this.grab = kind !== 'flake';
    this.held = false;
    this.bites = 0;
    this.hot = o.hot || 0;
    this.tr = 0;
    this.pulse = 0;
    this.pt = rand(1, 3);
    this.lastHit = null;
    if (kind === 'rock') {
      this.shape = [];
      const n = rint(7, 10);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        this.shape.push([Math.cos(a) * rand(0.78, 1.1), Math.sin(a) * rand(0.78, 1.1)]);
      }
    }
    if (kind === 'bubble') this.b.r = o.r || rand(5, 12);
    if (kind === 'candy') {
      this.ctype = o.ctype || pick(['wrap', 'wrap', 'macaron', 'gummy', 'cookie']);
      if (this.ctype === 'gummy') this.b.bounce = 0.75;
      if (this.ctype === 'cookie') this.color = '#e0b070';
    }
    if (kind === 'note') this.color = o.color || pick(PALETTE);
    if (kind === 'egg')
      this.spots = [
        [-0.3, -0.4],
        [0.35, -0.1],
        [-0.1, 0.35],
        [0.3, 0.45],
      ].map((p) => [p[0], p[1], rand(0.1, 0.16)]);
    if (kind === 'jelly') this.color = o.color || pick(['#ffaad8', '#c8b6ff', '#9fe6ff']);
  }
  update(dt) {
    if (this.held) {
      return;
    }
    const b = this.b;
    let hit = null;
    if (this.kind === 'snowman') this.pulse = Math.max(0, this.pulse - dt * 2);
    if (this.kind === 'jelly') {
      this.pt -= dt;
      this.pulse = Math.max(0, this.pulse - dt * 2.5);
      if (this.pt <= 0) {
        this.pt = rand(1.6, 3);
        this.pulse = 1;
        b.vy -= rand(80, 130);
        b.vx += rand(-40, 40);
      }
      if (b.y < 70) b.vy += 60 * dt;
    }
    for (let i = 0; i < 3; i++) {
      const h = physStep(b, dt / 3);
      if (h) hit = h;
    }
    this.lastHit = hit;
    const spd = Math.hypot(b.vx, b.vy);
    if (hit && hit.ny < -0.3 && world.phys.g > 0) this.rot += (b.vx * dt) / b.r;
    else this.rot += this.spin * dt;
    if (hit && spd < 25 && hit.ny < -0.5) this.rest += dt;
    else this.rest = 0;
    const age = clock - this.born;
    switch (this.kind) {
      case 'bubble':
        if (b.y < -20 || (b.y < 30 && world.id === 'sea')) this.dead = true;
        break;
      case 'balloon':
        if (b.y < -b.r * 4) this.dead = true;
        b.vx += Math.sin(clock * 0.4 + this.born) * 8 * dt;
        break;
      case 'seed':
        if (this.rest > 0.35) {
          this.dead = true;
          this.plant(hit);
        }
        break;
      case 'egg':
        if (this.rest > 2.6 || (hit && this.impact > 700)) this.hatch();
        this.impact = spd;
        break;
      case 'rock':
        if (this.hot > 0) {
          this.hot = Math.max(0, this.hot - dt * 0.35);
          if (Math.random() < this.hot * 0.5)
            addP({ x: b.x, y: b.y, vx: rand(-20, 20), vy: rand(-40, -10), life: 0.5, size: 2.5, color: '#ffb347' });
        }
        if (spd > 220)
          for (const e of E)
            if (e instanceof Walker && e.state === 'walk') {
              const c = e.center();
              if (dist(c.x, c.y, b.x, b.y) < b.r + e.R()) e.bonk(b.x);
            }
        break;
      case 'star':
        this.tr -= dt;
        if (this.tr <= 0) {
          this.tr = 0.05;
          addP({ kind: 'puff', x: b.x, y: b.y, life: 0.8, size: 2.4, color: '#fff3a8' });
        }
        this.rot += dt * 2;
        break;
      case 'flake':
        if (b.y + b.r >= GY - 1 && age > 12) this.dead = true;
        break;
      case 'snowball':
        if (hit && hit.ny < -0.4 && Math.abs(b.vx) > 20 && b.r < 34 * SC) {
          b.r = Math.min(34 * SC, b.r + Math.abs(b.vx) * dt * 0.012);
        }
        break;
      case 'marble':
        if (this.scored && clock - this.scored > 1.1) {
          this.dead = true;
          burst(b.x, b.y, this.color, 6, 120);
        }
        break;
    }
    if (age > this.life + 3) this.dead = true;
    if (b.y > H + 200 || b.x < -200 || b.x > W + 200) this.dead = true;
  }
  plant(hit) {
    if (hit && hit.L && !hit.L.dead) {
      const q = nearestOnLine(hit.L, this.b.x, this.b.y + this.b.r, 20);
      if (q) {
        E.push(new Flower(0, { L: hit.L, d: q.d, color: this.color, kind: pick(['round', 'daisy', 'tulip']), r: rand(11, 15) }));
        sfx.plip();
        return;
      }
    }
    capOldest(Flower, 40, (f) => !f.vine);
    E.push(new Flower(this.b.x, { color: this.color }));
    burst(this.b.x, GY, '#a7773f', 6, 100);
    sfx.plip();
  }
  hatch() {
    if (this.dead) return;
    this.dead = true;
    const b = this.b;
    for (let i = 0; i < 10; i++)
      addP({
        kind: 'petal',
        x: b.x,
        y: b.y,
        vx: rand(-160, 160),
        vy: rand(-260, -80),
        g: pg() * 3,
        life: 1.2,
        size: rand(4, 7),
        color: '#fff8e6',
        rot: rand(0, 6),
        vr: rand(-8, 8),
      });
    capOldest(Walker, 16, (w) => !(w instanceof Doodle));
    const d = new Walker(pick(DINOS), b.x, b.y + b.r, { baby: true, scale: 0.55, air: true, vy: -jumpV(40 * SC) });
    E.push(d);
    say(b.x, b.y - 30, 'spark', '#e0782f');
    sfx.arp();
  }
  bite() {
    this.bites++;
    sfx.munch();
    if (this.bites >= 5) this.dead = true;
  }
  hit(x, y) {
    const b = this.b;
    return dist(x, y, b.x, this.kind === 'balloon' ? b.y + b.r * 0.4 : b.y) < b.r + (this.kind === 'balloon' ? 26 : 12);
  }
  tap() {
    const b = this.b;
    switch (this.kind) {
      case 'bubble':
        this.dead = true;
        addP({ kind: 'ring', x: b.x, y: b.y, life: 0.35, size: b.r });
        burst(b.x, b.y, '#ffffff', 5, 90);
        sfx.pop();
        break;
      case 'balloon':
        b.vy -= 160;
        for (let i = 0; i < 8; i++)
          addP({
            x: b.x + rand(-4, 4),
            y: b.y + b.r * 0.9,
            vx: rand(-20, 20),
            vy: rand(-80, -30),
            life: 0.5,
            size: rand(3, 5),
            color: pick(['#ffb347', '#ff7a2e', '#ffd24a']),
          });
        say(b.x, b.y - b.r - 16, 'float', '#ff7a2e');
        sfx.whoosh();
        break;
      case 'egg':
        b.vy = -jumpV(40 * SC);
        this.rest = 1.8;
        say(b.x, b.y - 30, 'bang', '#e0782f');
        sfx.plip();
        break;
      case 'jelly':
        this.pulse = 1;
        b.vy -= 160;
        say(b.x, b.y - 30, 'boing', this.color);
        sfx.boing();
        break;
      case 'snowman':
        this.pulse = 1;
        say(b.x, b.y - b.r * 3, pick(['cold', 'heart']), '#2f80ed');
        sfx.boing();
        break;
      default:
        b.vy -= jumpV(70 * SC);
        b.vx += rand(-80, 80);
        this.spin = rand(-10, 10);
        sfx.boing();
    }
  }
  hold(p) {
    this.held = true;
    this.b.x = p.x;
    this.b.y = p.y;
    this.b.vx = this.b.vy = 0;
    this.rest = 0;
  }
  release(vx, vy) {
    this.held = false;
    this.b.vx = vx;
    this.b.vy = vy;
    this.spin = vx * 0.02;
  }
  draw() {
    const b = this.b,
      age = clock - this.born,
      a = clamp((this.life + 3 - age) / 3, 0, 1),
      pop = easeBack(Math.min(1, age * 3));
    if (this.kind === 'bubble') {
      ctx.save();
      ctx.globalAlpha *= a;
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }
    const f = new Fig(1),
      r = b.r;
    switch (this.kind) {
      case 'fruit':
        f.circ(0, 0, r, '#ff6b6b');
        f.line(
          [
            [0, -r],
            [1.5, -r - 5],
          ],
          2,
        );
        f.ell(5, -r - 3, 4.5, 2.2, -0.5, '#7cc47f', 1.4);
        f.ell(-r * 0.35, -r * 0.35, r * 0.2, r * 0.12, -0.6, 'rgba(255,255,255,.8)', 1, true);
        if (this.bites) {
          for (let i = 0; i < this.bites; i++) f.circ(r * 0.9, -r * 0.5 + i * r * 0.35, r * 0.28, '#fff4e6', 1.4);
        }
        break;
      case 'ball': {
        const c = this.color;
        f.circ(0, 0, r, '#fff');
        for (let i = 0; i < 3; i++) f.wedge(r, (i * TAU) / 3, (i * TAU) / 3 + TAU / 6, i === 0 ? c : i === 1 ? '#f2b705' : '#16b5a3');
        f.circ(0, 0, r, null, 2.4);
        f.circ(0, 0, r * 0.2, '#fff', 1.2);
        break;
      }
      case 'balloon': {
        const c = this.color;
        f.line(
          [
            [-r * 0.55, r * 0.72],
            [-r * 0.28, r * 1.35],
          ],
          1.4,
        );
        f.line(
          [
            [r * 0.55, r * 0.72],
            [r * 0.28, r * 1.35],
          ],
          1.4,
        );
        f.poly(
          [
            [-r * 0.32, r * 1.32],
            [r * 0.32, r * 1.32],
            [r * 0.26, r * 1.62],
            [-r * 0.26, r * 1.62],
          ],
          '#c98a4a',
          1.8,
        );
        f.shape(c, 2.4, [
          'M',
          0,
          -r,
          'Q',
          r * 1.15,
          -r,
          r * 0.9,
          r * 0.1,
          'Q',
          r * 0.7,
          r * 0.6,
          r * 0.35,
          r * 0.8,
          'L',
          -r * 0.35,
          r * 0.8,
          'Q',
          -r * 0.7,
          r * 0.6,
          -r * 0.9,
          r * 0.1,
          'Q',
          -r * 1.15,
          -r,
          0,
          -r,
          'Z',
        ]);
        f.shape(mix(c, 0.55), 1.4, [
          'M',
          0,
          -r,
          'Q',
          r * 0.45,
          -r * 0.3,
          r * 0.15,
          r * 0.8,
          'L',
          -r * 0.15,
          r * 0.8,
          'Q',
          -r * 0.45,
          -r * 0.3,
          0,
          -r,
          'Z',
        ]);
        f.line(
          [
            [-r * 0.95, -r * 0.05],
            [r * 0.95, -r * 0.05],
          ],
          1.2,
        );
        break;
      }
      case 'flake':
        f.ell(0, 0, r, r * 0.6, 0, '#f2b705', 1);
        break;
      case 'bean':
        f.ell(0, 0, r * 1.2, r * 0.95, 0, '#f2c14e', 1.2);
        f.ell(-r * 0.35, -r * 0.3, r * 0.35, r * 0.22, -0.5, 'rgba(255,255,255,.85)', 1, true);
        break;
      case 'seed':
        f.ell(0, 0, 4.5, 6.5, 0, '#9a6a3a', 1.4);
        f.ell(-1.2, -2, 1.4, 2.8, 0, '#c99a62', 1, true);
        break;
      case 'egg':
        f.ell(0, 0, r * 0.8, r, 0, '#fff8e6');
        this.spots.forEach(([x, y, s]) => f.dot(x * r, y * r, s * r, '#9ccf8a'));
        if (this.rest > 1.2)
          f.line(
            [
              [-r * 0.7, -r * 0.05],
              [-r * 0.35, -r * 0.25],
              [-r * 0.05, 0],
              [r * 0.3, -r * 0.25],
              [r * 0.7, 0],
            ],
            1.6,
          );
        break;
      case 'rock': {
        const hc = this.hot;
        const col = hc > 0 ? `rgb(${Math.round(154 + 101 * hc)},${Math.round(147 - 25 * hc)},${Math.round(168 - 122 * hc)})` : '#9a93a8';
        f.poly(
          this.shape.map(([x, y]) => [x * r, y * r]),
          col,
          2.2,
        );
        f.line(
          [
            [-r * 0.3, -r * 0.2],
            [r * 0.1, -r * 0.35],
          ],
          1.2,
        );
        break;
      }
      case 'star': {
        const pts = [];
        for (let i = 0; i < 10; i++) {
          const aa = -Math.PI / 2 + (i * Math.PI) / 5,
            rr2 = i % 2 ? r * 0.48 : r * 1.15;
          pts.push([Math.cos(aa) * rr2, Math.sin(aa) * rr2]);
        }
        f.poly(pts, '#ffd24a', 2);
        f.dot(-r * 0.2, -r * 0.05, 1.1);
        f.dot(r * 0.25, -r * 0.05, 1.1);
        break;
      }
      case 'jelly':
        FIG.jelly(f, { t: clock + this.born, pulse: this.pulse, color: this.color });
        f.k = 1;
        break;
      case 'marble':
        f.circ(0, 0, r, rgba(this.color, 0.82));
        f.curve([-r * 0.7, r * 0.1], [0, -r * 0.9], [r * 0.6, r * 0.3], 2.4, mix(this.color, 0.6));
        f.ell(-r * 0.35, -r * 0.4, r * 0.28, r * 0.16, -0.6, 'rgba(255,255,255,.9)', 1, true);
        break;
      case 'note':
        f.circ(0, 0, r, this.color);
        f.ell(-r * 0.3, -r * 0.35, r * 0.3, r * 0.18, -0.6, 'rgba(255,255,255,.85)', 1, true);
        break;
      case 'snowball':
        f.circ(0, 0, r, '#fbfdff');
        f.dot(-r * 0.3, r * 0.2, r * 0.12, 'rgba(150,190,230,.5)');
        f.dot(r * 0.35, -r * 0.1, r * 0.1, 'rgba(150,190,230,.5)');
        f.dot(r * 0.05, r * 0.5, r * 0.09, 'rgba(150,190,230,.5)');
        break;
      case 'snowman':
        FIG.snowman(f, { r });
        break;
      case 'candy':
        FIG.candy(f, { r, c: this.color, t: this.ctype });
        break;
      case 'donut':
        FIG.donut(f, { r, c: this.color });
        break;
    }
    const rot =
      this.kind === 'snowman'
        ? Math.sin(clock * 2 + this.born) * 0.03 + (this.pulse > 0 ? Math.sin(clock * 30) * 0.08 * this.pulse : 0)
        : this.kind === 'balloon' || this.kind === 'egg'
          ? Math.sin(clock * 1.5 + this.born) * 0.06 + (this.kind === 'egg' && this.rest > 1.2 ? Math.sin(clock * 30) * 0.08 : 0)
          : this.kind === 'jelly'
            ? 0
            : this.rot;
    renderFig(
      ctx,
      f,
      b.x,
      b.y,
      1,
      rot,
      pop * (this.kind === 'jelly' ? SC * 1.3 : 1),
      a,
      world.id === 'space' ? 'rgba(255,255,255,.85)' : undefined,
    );
  }
}
export function propCollisions() {
  const L = E.filter((e) => e instanceof Prop && e.solid && !e.dead && !e.held && !e.merge);
  for (let i = 0; i < L.length; i++)
    for (let j = i + 1; j < L.length; j++) {
      if (L[i].v && L[j].v && L[i].v !== L[j].v) continue; // まる of different place values live on separate layers
      const a = L[i].b,
        c = L[j].b,
        dx = c.x - a.x,
        dy = c.y - a.y,
        R = a.r + c.r;
      if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 0.01) {
        const nx = dx / d,
          ny = dy / d,
          ov = R - d,
          ma = a.r * a.r,
          mc = c.r * c.r,
          tot = ma + mc;
        a.x -= (nx * ov * mc) / tot;
        a.y -= (ny * ov * mc) / tot;
        c.x += (nx * ov * ma) / tot;
        c.y += (ny * ov * ma) / tot;
        const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
        if (rv < 0) {
          const e = Math.min(a.bounce, c.bounce),
            jj = (-(1 + e) * rv) / (1 / ma + 1 / mc);
          a.vx -= (jj * nx) / ma;
          a.vy -= (jj * ny) / ma;
          c.vx += (jj * nx) / mc;
          c.vy += (jj * ny) / mc;
        }
      }
    }
}
