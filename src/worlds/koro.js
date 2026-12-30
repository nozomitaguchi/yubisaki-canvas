// World: marble run.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC, UI_TOP } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, FONT, rand, pick, clamp } from '../core/util.js';
import { PALETTE, WHITE } from '../core/palette.js';
import { tone, sfx, PENTA2 } from '../core/audio.js';
import { addP, say } from '../sim/particles.js';
import { lineFrom, trace } from '../sim/lines.js';
import { E, capOldest } from '../sim/entities.js';
import { Prop } from '../entities/prop.js';
import { Dropper } from '../entities/dropper.js';
import { Bell } from '../entities/bell.js';
import { inkLine } from '../gfx/line-art.js';
import { drawPanel } from '../gfx/panel.js';
import { sky } from '../gfx/scenery.js';
import { kz } from './kazu.js';

export class Cup {
  constructor(x, y) {
    this.w = 70 * SC;
    this.h = 52 * SC;
    this.x = clamp(x, this.w, W - this.w);
    this.y = Math.min(y, GY - 4);
    this.z = 1.2;
    this.count = 0;
    this.pop = 0;
    const w = this.w,
      h = this.h,
      pts = [
        { x: this.x - w / 2 - 8, y: this.y - h - 6 },
        { x: this.x - w / 2, y: this.y - h },
      ];
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI - (i / 14) * Math.PI;
      pts.push({ x: this.x + (Math.cos(a) * w) / 2, y: this.y - h * 0.45 + Math.sin(a) * h * 0.45 });
    }
    pts.push({ x: this.x + w / 2, y: this.y - h }, { x: this.x + w / 2 + 8, y: this.y - h - 6 });
    this.L = lineFrom(pts, WHITE);
    this.L.cup = this;
  }
  update(dt) {
    this.pop = Math.min(1, this.pop + dt * 2);
    if (this.L.dead) {
      this.dead = true;
      return;
    }
    for (const e of E)
      if (e instanceof Prop && e.kind === 'marble' && !e.scored && !e.dead && !e.held) {
        const b = e.b;
        if (b.x > this.x - this.w / 2 && b.x < this.x + this.w / 2 && b.y > this.y - this.h && b.y < this.y) {
          e.scored = clock;
          this.count++;
          kz.goals = (kz.goals || 0) + 1;
          for (let i = 0; i < 18; i++)
            addP({
              kind: 'petal',
              x: this.x,
              y: this.y - this.h,
              vx: rand(-200, 200),
              vy: rand(-420, -160),
              g: 600,
              life: rand(1, 1.6),
              size: rand(4, 7),
              color: pick(PALETTE),
              rot: rand(0, 6),
              vr: rand(-8, 8),
            });
          say(this.x, this.y - this.h - 26, 'spark', '#e0782f');
          [0, 4, 7, 12].forEach((k, j) =>
            setTimeout(() => tone(PENTA2[Math.min(11, (5 + k / 2) | 0)] * (k === 12 ? 2 : 1), 0.35, 'triangle', 0.07), j * 90),
          );
        }
      }
  }
  draw() {}
  hit() {
    return false;
  }
}
export const koroWorld = {
  label: 'ころころ',
  ic: 'marble',
  penIc: 'pencil',
  penLabel: 'レール',
  phys: { g: 950, drag: 0.02, ground: true },
  // the cup shows how many marbles went in
  lineKey: (L) => (L.cup ? L.cup.count | 0 : 0),
  lineMargin: 44,
  inkFillsBox: (L) => !!L.cup, // a cup is filled in
  stamps: [
    { id: 'marble', ic: 'marble', label: 'ビーだま' },
    { id: 'bell', ic: 'bell', label: 'ベル' },
    { id: 'cup', ic: 'cup', label: 'ゴール' },
  ],
  bg(g) {
    sky(g, [
      [0, '#fff5e4'],
      [1, '#fdebd2'],
    ]);
    for (let y = 30; y < GY - 20; y += 46)
      for (let x = ((y / 46) % 2) * 23 + 10; x < W; x += 46) {
        g.fillStyle = pick(['rgba(255,140,170,.18)', 'rgba(120,180,255,.18)', 'rgba(255,210,90,.2)', 'rgba(140,210,160,.2)']);
        g.beginPath();
        g.arc(x, y, 5, 0, TAU);
        g.fill();
      }
    g.fillStyle = '#f3dcc0';
    g.fillRect(0, GY - 16, W, 16);
    g.fillStyle = '#d9a877';
    g.fillRect(0, GY, W, H - GY);
    g.strokeStyle = 'rgba(120,70,30,.28)';
    g.lineWidth = 2;
    for (let y = GY + 18; y < H; y += 22) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      for (let x = rand(0, 160); x < W; x += rand(120, 220)) {
        g.beginPath();
        g.moveTo(x, y - 22);
        g.lineTo(x, y);
        g.stroke();
      }
    }
  },
  drawLine(L, a) {
    if (L.cup) {
      const c = L.cup;
      ctx.save();
      ctx.globalAlpha *= a;
      ctx.beginPath();
      L.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,224,138,.55)';
      ctx.fill();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,.95)';
      ctx.lineWidth = 12;
      trace(L);
      ctx.stroke();
      ctx.strokeStyle = '#e0a800';
      ctx.lineWidth = 7;
      trace(L);
      ctx.stroke();
      {
        const z = 12 * SC,
          sx = c.x,
          sy = c.y - c.h * 0.42;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU - Math.PI / 2,
            r2 = i % 2 ? z * 0.45 : z;
          ctx.lineTo(sx + Math.cos(a) * r2, sy + Math.sin(a) * r2);
        }
        ctx.closePath();
        ctx.fillStyle = '#ff5c8a';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
      if (c.count) {
        ctx.font = `900 ${Math.round(15 * SC)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e0782f';
        ctx.fillText(String(c.count), c.x, c.y - c.h * 0.42 + 26 * SC);
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.strokeStyle = 'rgba(120,70,30,.45)';
    ctx.lineWidth = 11;
    trace(L);
    ctx.stroke();
    ctx.restore();
    inkLine(L, a);
  },
  onLineDone() {
    sfx.arp();
  },
  onStamp(id, x, y) {
    if (id === 'marble') {
      for (let i = 0; i < 3; i++) E.push(new Prop('marble', x + rand(-14, 14), Math.min(y, GY - 30) - i * 20, { vx: rand(-40, 40) }));
      capOldest(Prop, 30, (p) => p.kind === 'marble');
      sfx.plip();
    } else if (id === 'bell') {
      E.push(new Bell(x, y, 'bell'));
      capOldest(Bell, 8);
      sfx.plip();
    } else {
      E.push(new Cup(x, y + 30 * SC));
      capOldest(Cup, 3);
      sfx.plip();
    }
  },
  overlay() {
    drawPanel(String(kz.goals || 0), W / 2, UI_TOP + 24 * SC, { size: 24, color: '#b07800', icon: 'cup' });
  },
  seed() {
    kz.goals = 0;
    E.push(new Dropper(W * 0.1, UI_TOP + 70 * SC, 'marble', 2.6));
    lineFrom(
      [
        { x: W * 0.05, y: GY * 0.32 },
        { x: W * 0.42, y: GY * 0.44 },
      ],
      '#ffffff',
    );
    lineFrom(
      [
        { x: W * 0.5, y: GY * 0.5 },
        { x: W * 0.2, y: GY * 0.64 },
      ],
      '#2f80ed',
    );
    lineFrom(
      [
        { x: W * 0.16, y: GY * 0.8 },
        { x: W * 0.52, y: GY * 0.9 },
      ],
      '#ffffff',
    );
    E.push(new Bell(W * 0.47, GY * 0.45, 'bell'));
    E.push(new Bell(W * 0.6, GY * 0.78, 'bell'));
    E.push(new Cup(W * 0.78, GY));
  },
};
