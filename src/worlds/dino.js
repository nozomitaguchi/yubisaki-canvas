// World: dinosaurs and the volcano.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC } from '../core/screen.js';
import { TAU, INK, rand, rint, pick, dist } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { sfx } from '../core/audio.js';
import { Fig, renderFig } from '../gfx/fig.js';
import { FIG } from '../gfx/figures.js';
import { DINOS } from '../entities/species.js';
import { addP, say } from '../sim/particles.js';
import { lineFrom, bez } from '../sim/lines.js';
import { LAND } from '../sim/physics.js';
import { splashR, addSplash } from '../sim/splash.js';
import { E, capOldest } from '../sim/entities.js';
import { Walker } from '../entities/walker.js';
import { Prop } from '../entities/prop.js';
import { inkLine } from '../gfx/line-art.js';
import { sky, hill, puffCloud, grassBand } from '../gfx/scenery.js';
import { capWalkers } from '../sim/lifetime.js';

/* ---------- dino extras ---------- */
export let volc = { x: 0, y: 0 };
export class Volcano {
  constructor() {
    this.z = 0.5;
    this.next = rand(9, 14);
    this.glow = 0;
    this.sm = 0;
  }
  update(dt) {
    this.next -= dt;
    this.glow = Math.max(0, this.glow - dt * 0.5);
    this.sm -= dt;
    if (this.next <= 0) this.erupt();
    if (this.sm <= 0) {
      this.sm = 0.45;
      addP({
        kind: 'puff',
        x: volc.x + rand(-8, 8),
        y: volc.y - 6,
        vx: rand(-10, 10),
        vy: rand(-35, -20),
        life: 2.6,
        size: rand(6, 9),
        color: 'rgba(120,110,130,1)',
      });
    }
  }
  erupt() {
    this.next = rand(14, 22);
    this.glow = 1;
    for (let i = rint(6, 9); i > 0; i--)
      E.push(new Prop('rock', volc.x + rand(-10, 10), volc.y - 8, { vx: rand(-300, 300), vy: -rand(650, 950), hot: 1, r: rand(8, 16) }));
    for (let i = 0; i < 30; i++)
      addP({
        x: volc.x,
        y: volc.y,
        vx: rand(-200, 200),
        vy: rand(-600, -250),
        g: 900,
        life: rand(0.8, 1.4),
        size: rand(3, 6),
        color: pick(['#ff7a2e', '#ffb347', '#ff4d2e']),
      });
    capOldest(Prop, 30, (p) => p.kind === 'rock');
    say(volc.x, volc.y - 40, 'bang', '#e0482f');
    sfx.boom();
  }
  draw() {
    const g = 0.3 + this.glow * 0.7;
    const gr = ctx.createRadialGradient(volc.x, volc.y, 2, volc.x, volc.y, 60 * SC);
    gr.addColorStop(0, `rgba(255,140,60,${g})`);
    gr.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(volc.x, volc.y, 60 * SC, 0, TAU);
    ctx.fill();
  }
  hit(x, y) {
    return dist(x, y, volc.x, volc.y + 20) < 50 * SC;
  }
  tap() {
    this.erupt();
  }
}
class Ptero {
  constructor(x, y) {
    this.x = x;
    this.y0 = y;
    this.y = y;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.sp = rand(70, 110) * SC;
    this.t = rand(0, 9);
    this.swoop = 0;
    this.z = 6;
    this.k = SC * 1.4;
  }
  update(dt) {
    this.t += dt;
    this.x += this.dir * this.sp * dt;
    let y = this.y0 + Math.sin(this.t * 1.1) * 10;
    if (this.swoop > 0) {
      this.swoop -= dt;
      const k = 1 - this.swoop / 1.6;
      y += Math.sin(k * Math.PI) * Math.min(GY * 0.45, 220);
    }
    this.y = y;
    if (this.x > W + 80) {
      this.x = -80;
      this.y0 = rand(60, GY * 0.4);
    }
    if (this.x < -80) {
      this.x = W + 80;
      this.y0 = rand(60, GY * 0.4);
    }
  }
  draw() {
    const f = new Fig(this.k);
    FIG.ptero(f, { t: this.t });
    renderFig(ctx, f, this.x, this.y, this.dir, this.swoop > 0 ? Math.cos((1 - this.swoop / 1.6) * Math.PI) * 0.5 : 0);
  }
  hit(x, y) {
    return dist(x, y, this.x, this.y) < 30 * this.k;
  }
  tap() {
    if (this.swoop <= 0) {
      this.swoop = 1.6;
      say(this.x, this.y - 30, 'voice', '#e0782f');
      sfx.zap();
    }
  }
}
export const dinoWorld = {
  label: 'きょうりゅう',
  penIc: 'pencil',
  penLabel: 'みち',
  phys: LAND,
  stamps: [
    { id: 'egg', ic: 'egg', label: 'たまご' },
    { id: 'rock', ic: 'rock', label: 'いわ' },
    { id: 'erupt', ic: 'volcano', label: 'かざん' },
  ],
  bg(g) {
    sky(g, [
      [0, '#ffe7cf'],
      [0.55, '#ffd9bd'],
      [1, '#f7e6c9'],
    ]);
    puffCloud(g, W * 0.2, H * 0.12, 22, 'rgba(255,255,255,.7)');
    hill(g, GY - H * 0.16, H * 0.05, 0.003, 2, '#f0cdb4');
    const vw = Math.min(W * 0.36, 420),
      vh = Math.min(H * 0.32, 250);
    volc = { x: W * 0.8, y: GY - vh };
    g.fillStyle = '#c99a86';
    g.beginPath();
    g.moveTo(volc.x - vw / 2, GY);
    g.quadraticCurveTo(volc.x - vw * 0.12, GY - vh * 0.6, volc.x - 22, volc.y);
    g.lineTo(volc.x + 22, volc.y);
    g.quadraticCurveTo(volc.x + vw * 0.12, GY - vh * 0.6, volc.x + vw / 2, GY);
    g.fill();
    g.fillStyle = '#e4604a';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(volc.x + s * 8, volc.y);
      g.quadraticCurveTo(volc.x + s * 18, volc.y + vh * 0.25, volc.x + s * 12, volc.y + vh * 0.42);
      g.lineTo(volc.x + s * 4, volc.y + vh * 0.4);
      g.quadraticCurveTo(volc.x + s * 8, volc.y + vh * 0.2, volc.x, volc.y);
      g.fill();
    }
    g.strokeStyle = 'rgba(43,39,69,.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(volc.x - vw / 2, GY);
    g.quadraticCurveTo(volc.x - vw * 0.12, GY - vh * 0.6, volc.x - 22, volc.y);
    g.lineTo(volc.x + 22, volc.y);
    g.quadraticCurveTo(volc.x + vw * 0.12, GY - vh * 0.6, volc.x + vw / 2, GY);
    g.stroke();
    for (let i = 0; i < 7; i++) {
      const x = rand(20, W * 0.62),
        h = rand(50, 110);
      g.strokeStyle = '#8fae6e';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x, GY);
      g.quadraticCurveTo(x + 6, GY - h * 0.5, x + 3, GY - h);
      g.stroke();
      g.fillStyle = pick(['#9cc48a', '#86b877']);
      for (let j = 0; j < 6; j++) {
        const a = -Math.PI / 2 + (j - 2.5) * 0.5;
        g.beginPath();
        g.ellipse(x + 3 + Math.cos(a) * 18, GY - h + Math.sin(a) * 12, 20, 5, a, 0, TAU);
        g.fill();
      }
    }
    grassBand(g, GY, '#d2b77f', '#9cc48a');
    for (let i = 0; i < W / 22; i++) {
      g.fillStyle = pick(['#c2a56d', '#e2cb99', '#b08f5a']);
      g.beginPath();
      g.ellipse(rand(0, W), rand(GY + 14, H), rand(2, 5), rand(1.5, 3), 0, 0, TAU);
      g.fill();
    }
  },
  drawLine(L, a) {
    inkLine(L, a);
  },
  onLineDone(L) {
    const w = new Walker(pick(DINOS), L.pts[0].x, L.pts[0].y - 40, { air: true });
    E.push(w);
    capWalkers();
    sfx.arp();
  },
  onStamp(id, x, y) {
    if (id === 'egg') {
      E.push(new Prop('egg', x, Math.min(y, GY - 30)));
      capOldest(Prop, 6, (p) => p.kind === 'egg');
      sfx.plip();
    } else if (id === 'rock') {
      for (let i = 0; i < 4; i++)
        E.push(new Prop('rock', x + rand(-30, 30), Math.min(y, GY - 40) - i * 30, { r: rand(8, 16), vx: rand(-60, 60) }));
      capOldest(Prop, 30, (p) => p.kind === 'rock');
      sfx.thud();
    } else {
      const v = E.find((e) => e instanceof Volcano);
      v && v.erupt();
    }
  },
  onSplash(s) {
    for (const e of E)
      if (e instanceof Walker && e.state === 'walk' && dist(e.x, e.y - e.Hh() / 2, s.x, s.y) < s.r * 2) {
        e.roar = 1;
        say(e.x, e.y - e.Hh() - 10, e.spec.voice, INK);
      }
  },
  seed() {
    addSplash(W * 0.25, GY * 0.35, 90 * splashR(), PALETTE[2], true);
    addSplash(W * 0.52, GY * 0.6, 80 * splashR(), PALETTE[5], true);
    E.push(new Volcano());
    DINOS.forEach((k, i) => E.push(new Walker(k, W * (0.1 + i * 0.17) + rand(-20, 20), GY, { pop: 1 })));
    lineFrom(bez({ x: W * 0.05, y: GY - 2 }, { x: W * 0.25, y: GY * 0.25 }, { x: W * 0.5, y: GY * 0.45 }), PALETTE[0]);
    E.push(new Prop('egg', W * 0.62, GY - 20));
    E.push(new Ptero(W * 0.3, GY * 0.2));
    E.push(new Ptero(W * 0.7, GY * 0.15));
  },
};
