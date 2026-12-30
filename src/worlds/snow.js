// World: snow.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, RM, rand, clamp } from '../core/util.js';
import { sfx } from '../core/audio.js';
import { addP } from '../sim/particles.js';
import { lineFrom, bez } from '../sim/lines.js';
import { E, capOldest } from '../sim/entities.js';
import { Walker } from '../entities/walker.js';
import { Prop } from '../entities/prop.js';
import { inkLine } from '../gfx/line-art.js';
import { sky } from '../gfx/scenery.js';
import { capWalkers } from '../sim/lifetime.js';

/** How much snow lies on a finished line, 0 to 1. It piles up over 14 s, in steps too small to see (a quarter of a pixel). */
const SNOW_STEPS = 28;
const snowOn = (L) => (L.perm || L.seeded ? 1 : Math.round(clamp((clock - L.doneAt) / 14, 0, 1) * SNOW_STEPS) / SNOW_STEPS);

export const snowWorld = {
  label: 'ゆき',
  ic: 'snowflake',
  penIc: 'pencil',
  penLabel: 'さか',
  phys: { g: 900, drag: 0.05, ground: true },
  // snow slowly piles up on a finished line
  lineKey: (L) => (L.done ? snowOn(L) : -1),
  inkReach: 13, // snow piles up on top of the line
  slippery: true,
  stamps: [
    { id: 'penguin', fig: 'penguin', label: 'ペンギン' },
    { id: 'snowball', ic: 'snowball', label: 'ゆきだま' },
    { id: 'snowman', ic: 'snowman', label: 'ゆきだるま' },
  ],
  bg(g) {
    sky(g, [
      [0, '#d9e7f5'],
      [1, '#f4f8fc'],
    ]);
    const mt = (base, h, c, cap) => {
      let x = -60;
      while (x < W + 60) {
        const w = rand(160, 300),
          hh = rand(h * 0.6, h);
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x, base);
        g.lineTo(x + w / 2, base - hh);
        g.lineTo(x + w, base);
        g.fill();
        g.fillStyle = cap;
        g.beginPath();
        g.moveTo(x + w / 2, base - hh);
        g.lineTo(x + w / 2 - w * 0.14, base - hh * 0.72);
        g.lineTo(x + w / 2 - w * 0.04, base - hh * 0.78);
        g.lineTo(x + w / 2 + w * 0.05, base - hh * 0.7);
        g.lineTo(x + w / 2 + w * 0.14, base - hh * 0.72);
        g.fill();
        x += w * 0.7;
      }
    };
    mt(GY - H * 0.08, H * 0.28, '#c7d6ea', '#fff');
    mt(GY - H * 0.02, H * 0.16, '#b5c9e2', '#fff');
    for (let i = 0; i < W / 70; i++) {
      const x = rand(0, W),
        h = rand(40, 90) * SC,
        y = GY - rand(0, 16);
      g.fillStyle = '#6d9a82';
      for (let k = 0; k < 3; k++) {
        const w = h * (0.55 - k * 0.12),
          yy = y - k * h * 0.28;
        g.beginPath();
        g.moveTo(x - w / 2, yy);
        g.lineTo(x, yy - h * 0.45);
        g.lineTo(x + w / 2, yy);
        g.fill();
        g.fillStyle = '#fff';
        g.beginPath();
        g.moveTo(x - w * 0.18, yy - h * 0.3);
        g.lineTo(x, yy - h * 0.45);
        g.lineTo(x + w * 0.18, yy - h * 0.3);
        g.fill();
        g.fillStyle = '#6d9a82';
      }
    }
    g.fillStyle = '#f7fbff';
    g.fillRect(0, GY, W, H - GY);
    g.fillStyle = 'rgba(160,190,225,.35)';
    for (let i = 0; i < W / 60; i++) {
      g.beginPath();
      g.ellipse(rand(0, W), rand(GY + 10, H), rand(20, 60), rand(3, 7), 0, 0, TAU);
      g.fill();
    }
  },
  fx() {
    const n = RM ? 0 : W / 5000;
    if (Math.random() < n)
      addP({
        kind: 'snow',
        x: rand(-20, W + 20),
        y: -10,
        vx: rand(-10, 10),
        vy: rand(35, 70),
        life: 30,
        size: rand(1.8, 3.6),
        color: '#fff',
      });
    if (Math.random() < n)
      addP({
        kind: 'snow',
        x: rand(-20, W + 20),
        y: -10,
        vx: rand(-10, 10),
        vy: rand(35, 70),
        life: 30,
        size: rand(1.8, 3.6),
        color: '#fff',
      });
  },
  drawLine(L, a) {
    inkLine(L, a);
    if (!L.done) return;
    const sn = snowOn(L);
    if (sn <= 0) return;
    const Pn = L.pts;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const up = 3 + sn * 4;
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        ctx.beginPath();
        run.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y - up) : ctx.moveTo(q.x, q.y - up)));
        ctx.strokeStyle = 'rgba(160,190,225,.6)';
        ctx.lineWidth = 4 + sn * 7;
        ctx.stroke();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2.5 + sn * 6;
        ctx.stroke();
      }
      run = [];
    };
    for (let i = 1; i < Pn.length; i++) {
      const dx = Pn[i].x - Pn[i - 1].x,
        dy = Pn[i].y - Pn[i - 1].y;
      if (Math.abs(dy) < Math.abs(dx) * 1.2) {
        if (!run.length) run.push(Pn[i - 1]);
        run.push(Pn[i]);
      } else flush();
    }
    flush();
    ctx.restore();
  },
  onLineDone(L) {
    if (Math.random() < 0.5) {
      E.push(new Walker('penguin', L.pts[0].x, L.pts[0].y - 30, { air: true }));
      capWalkers();
    }
    sfx.arp();
  },
  onStamp(id, x, y) {
    if (id === 'penguin') {
      E.push(new Walker('penguin', x, Math.min(y, GY - 30), { air: true }));
      capWalkers();
      sfx.pop();
    } else if (id === 'snowball') {
      E.push(new Prop('snowball', x, Math.min(y, GY - 20), { vx: rand(-80, 80) }));
      capOldest(Prop, 10, (p) => p.kind === 'snowball');
      sfx.plip();
    } else {
      E.push(new Prop('snowman', x, Math.min(y, GY - 30)));
      capOldest(Prop, 5, (p) => p.kind === 'snowman');
      sfx.plip();
    }
  },
  seed() {
    lineFrom(bez({ x: W * 0.04, y: GY * 0.35 }, { x: W * 0.3, y: GY * 0.42 }, { x: W * 0.48, y: GY * 0.78 }), '#ffffff');
    lineFrom(
      [
        { x: W * 0.55, y: GY * 0.55 },
        { x: W * 0.8, y: GY * 0.52 },
      ],
      '#ffffff',
    );
    lineFrom(bez({ x: W * 0.8, y: GY * 0.52 }, { x: W * 0.9, y: GY * 0.6 }, { x: W * 0.97, y: GY - 4 }), '#2f80ed');
    for (let i = 0; i < 5; i++) E.push(new Walker('penguin', rand(W * 0.1, W * 0.9), GY, { pop: 1 }));
    const p1 = new Walker('penguin', W * 0.08, GY * 0.3, { pop: 1, air: true });
    E.push(p1);
    E.push(new Prop('snowman', W * 0.62, GY - 20 * SC));
    E.push(new Prop('snowball', W * 0.3, GY - 14));
  },
};
