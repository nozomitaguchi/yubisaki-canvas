// World: music.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC, UI_TOP } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, rand, clamp, rgba } from '../core/util.js';
import { WHITE } from '../core/palette.js';
import { tone, sfx, pitchByY } from '../core/audio.js';
import { addP } from '../sim/particles.js';
import { lineFrom } from '../sim/lines.js';
import { E, capOldest } from '../sim/entities.js';
import { Prop } from '../entities/prop.js';
import { Dropper } from '../entities/dropper.js';
import { Bell } from '../entities/bell.js';
import { inkLine } from '../gfx/line-art.js';
import { sky } from '../gfx/scenery.js';

export const INST = {
  '#ffffff': [
    'ピアノ',
    (f) => {
      tone(f, 0.6, 'triangle', 0.09);
      tone(f * 2, 0.3, 'sine', 0.03);
    },
  ],
  '#7b5cff': [
    'ハープ',
    (f) => {
      tone(f, 0.9, 'sine', 0.08);
      tone(f * 1.5, 0.6, 'sine', 0.02);
    },
  ],
  '#2f80ed': [
    'もっきん',
    (f) => {
      tone(f * 2, 0.22, 'sine', 0.11);
      tone(f * 8, 0.05, 'sine', 0.02);
    },
  ],
  '#16b5a3': [
    'ベル',
    (f) => {
      tone(f * 2, 1.4, 'sine', 0.07);
      tone(f * 5.4, 0.8, 'sine', 0.02);
    },
  ],
  '#f2b705': [
    'トイピアノ',
    (f) => {
      tone(f, 0.18, 'square', 0.04);
    },
  ],
  '#ff5c8a': [
    'オルゴール',
    (f) => {
      tone(f * 4, 0.7, 'sine', 0.05);
      tone(f * 8, 0.3, 'sine', 0.015);
    },
  ],
  '#ff7a2e': [
    'たいこ',
    (f) => {
      tone(80 + f * 0.04, 0.22, 'sine', 0.22, 0.4);
    },
  ],
};
export const musicWorld = {
  label: 'おんがく',
  ic: 'note',
  penIc: 'pencil',
  penLabel: 'がっき',
  phys: { g: 700, drag: 0.02, ground: true },
  // a string that was just struck vibrates for 0.7 s; it is drawn with the moving things until it has been still for a while
  lineLive: (L) => clock - (L.vib || -9) < 1.5,
  inkReach: 12, // a plucked string swings sideways
  stamps: [
    { id: 'notes', ic: 'notes', label: 'おとだま' },
    { id: 'machine', ic: 'dropper', label: 'おとマシン' },
    { id: 'drum', ic: 'drum', label: 'たいこ' },
  ],
  bg(g) {
    sky(g, [
      [0, '#fdf7ff'],
      [1, '#eef4ff'],
    ]);
    g.strokeStyle = 'rgba(123,92,255,.13)';
    g.lineWidth = 1.5;
    for (let s0 = 90; s0 < GY - 60; s0 += 120)
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.moveTo(0, s0 + k * 12);
        g.lineTo(W, s0 + k * 12);
        g.stroke();
      }
    g.fillStyle = 'rgba(123,92,255,.13)';
    g.strokeStyle = 'rgba(123,92,255,.13)';
    g.lineWidth = 3;
    for (let i = 0; i < W / 180; i++) {
      const x = rand(0, W),
        y = rand(90, GY - 40),
        z = 14 * SC;
      g.beginPath();
      g.ellipse(x, y, z * 0.6, z * 0.42, -0.4, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(x + z * 0.5, y - 2);
      g.lineTo(x + z * 0.5, y - z * 2);
      g.quadraticCurveTo(x + z * 1.2, y - z * 1.6, x + z * 1.1, y - z);
      g.stroke();
    }
    g.fillStyle = '#f1e8ff';
    g.fillRect(0, GY, W, H - GY);
    const kw = 34;
    for (let x = 0; x < W; x += kw) {
      g.fillStyle = '#fff';
      g.fillRect(x + 1, GY + 6, kw - 2, H - GY);
      if ([0, 1, 3, 4, 5].includes(Math.floor(x / kw) % 7)) {
        g.fillStyle = '#3a3a5a';
        g.fillRect(x + kw * 0.65, GY + 6, kw * 0.7, (H - GY) * 0.55);
      }
    }
  },
  drawLine(L, a) {
    const v = clock - (L.vib || -9),
      env = v < 0.7 ? 1 - v / 0.7 : 0;
    ctx.save();
    ctx.globalAlpha *= a;
    if (env > 0) {
      const Pn = L.pts;
      ctx.beginPath();
      for (let i = 0; i < Pn.length; i++) {
        const p0 = Pn[Math.max(0, i - 1)],
          p1 = Pn[Math.min(Pn.length - 1, i + 1)],
          ang = Math.atan2(p1.y - p0.y, p1.x - p0.x),
          d = L.cum[i] || 0;
        const o = Math.sin((Math.PI * d) / Math.max(1, L.len)) * Math.sin(v * 55) * 7 * env;
        const x = Pn[i].x - Math.sin(ang) * o,
          y = Pn[i].y + Math.cos(ang) * o;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = L.color === WHITE ? 'rgba(60,45,130,.35)' : rgba(L.color, 0.9);
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.restore();
    inkLine(L, a);
  },
  onLineHit(L, x, y, vn, b) {
    const inst = INST[L.color] || INST[WHITE];
    inst[1](pitchByY(y));
    L.vib = clock;
    addP({ kind: 'note', x, y: y - 10, vy: -60, vx: rand(-20, 20), life: 1, size: 18, color: L.color === WHITE ? '#7b5cff' : L.color });
  },
  onLineDone() {},
  onStamp(id, x, y) {
    if (id === 'notes') {
      for (let i = 0; i < 3; i++) E.push(new Prop('note', x + rand(-14, 14), Math.min(y, GY - 30) - i * 18, { vx: rand(-30, 30) }));
      capOldest(Prop, 40, (p) => p.kind === 'note');
    } else if (id === 'machine') {
      E.push(new Dropper(x, clamp(y, UI_TOP + 40, GY - 100), 'note', 1.5));
      capOldest(Dropper, 3);
      sfx.plip();
    } else {
      E.push(new Bell(x, y, 'drum'));
      capOldest(Bell, 8);
    }
  },
  seed() {
    const d = new Dropper(W * 0.12, UI_TOP + 60 * SC, 'note', 1.5);
    E.push(d);
    const cols = ['#ffffff', '#2f80ed', '#16b5a3', '#f2b705', '#ff5c8a', '#7b5cff', '#ffffff'];
    for (let i = 0; i < 7; i++) {
      const x0 = W * 0.08 + i * W * 0.115,
        y0 = UI_TOP + (140 + i * 38) * SC;
      lineFrom(
        [
          { x: x0, y: y0 },
          { x: x0 + W * 0.09, y: y0 + 14 * SC },
        ],
        cols[i],
      );
    }
    E.push(new Bell(W * 0.9, GY - 40 * SC, 'drum'));
  },
};
