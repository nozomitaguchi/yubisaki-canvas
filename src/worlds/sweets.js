// World: sweets and ants.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC, UI_TOP } from '../core/screen.js';
import { TAU, INK, rand, pick, mix } from '../core/util.js';
import { PALETTE, WHITE } from '../core/palette.js';
import { world } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { say } from '../sim/particles.js';
import { lineFrom, trace, bez } from '../sim/lines.js';
import { E, capOldest } from '../sim/entities.js';
import { Walker } from '../entities/walker.js';
import { Prop } from '../entities/prop.js';
import { decoPts } from '../gfx/line-art.js';
import { drawPanel } from '../gfx/panel.js';
import { sky, puffCloud } from '../gfx/scenery.js';
import { kz } from './kazu.js';
import { capWalkers } from '../sim/lifetime.js';

export class Anthill {
  constructor() {
    this.z = 1.1;
    this.count = 0;
    this.wob = 0;
  }
  update(dt) {
    this.wob = Math.max(0, this.wob - dt * 2);
  }
  draw() {
    const x = world.nestX,
      w = 70 * SC;
    ctx.save();
    ctx.translate(x, GY);
    ctx.scale(1 + this.wob * 0.05, 1 - this.wob * 0.05);
    ctx.beginPath();
    ctx.moveTo(-w, 2);
    ctx.quadraticCurveTo(-w * 0.5, -w * 0.75, 0, -w * 0.72);
    ctx.quadraticCurveTo(w * 0.5, -w * 0.75, w, 2);
    ctx.closePath();
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.stroke();
    ctx.fillStyle = '#c99a6a';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#5a3a26';
    ctx.beginPath();
    ctx.ellipse(0, -w * 0.12, w * 0.22, w * 0.16, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,80,50,.5)';
    for (const [dx, dy] of [
      [-0.5, -0.2],
      [0.45, -0.3],
      [-0.2, -0.5],
      [0.25, -0.12],
    ]) {
      ctx.beginPath();
      ctx.arc(dx * w, dy * w, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  hit(x, y) {
    return Math.abs(x - world.nestX) < 70 * SC && y > GY - 55 * SC && y < GY + 4;
  }
  tap() {
    this.wob = 1;
    for (let i = 0; i < 2; i++) E.push(new Walker('ant', world.nestX + rand(-10, 10), GY, { pop: 0 }));
    capWalkers();
    say(world.nestX, GY - 60 * SC, 'heart', '#ff5c8a');
    sfx.plip();
  }
}
export const sweetsWorld = {
  label: 'おかし',
  ic: 'candy',
  penIc: 'pencil',
  penLabel: 'クリーム',
  phys: { g: 1100, drag: 0.02, ground: true },
  stamps: [
    { id: 'candy', ic: 'candy', label: 'あめ' },
    { id: 'donut', ic: 'donut', label: 'ドーナツ' },
    { id: 'ant', fig: 'ant', label: 'ありさん' },
  ],
  bg(g) {
    sky(g, [
      [0, '#ffeef5'],
      [1, '#fff6e9'],
    ]);
    puffCloud(g, W * 0.2, H * 0.14, 24, 'rgba(255,200,225,.8)');
    puffCloud(g, W * 0.7, H * 0.1, 20, 'rgba(210,225,255,.8)');
    const cake = (x, w, h, c1, c2) => {
      g.fillStyle = c1;
      g.fillRect(x, GY - h, w, h);
      g.fillStyle = c2;
      g.fillRect(x, GY - h * 0.55, w, h * 0.12);
      g.fillStyle = '#fffaf2';
      g.beginPath();
      g.moveTo(x, GY - h);
      for (let i = 0; i <= 8; i++) {
        const xx = x + (w * i) / 8;
        g.lineTo(xx, GY - h + (i % 2 ? 14 : 4));
      }
      g.lineTo(x + w, GY - h - 6);
      g.lineTo(x, GY - h - 6);
      g.fill();
      g.fillStyle = '#ff5c8a';
      g.beginPath();
      g.arc(x + w / 2, GY - h - 14, 9, 0, TAU);
      g.fill();
    };
    let x = W * 0.22;
    while (x < W) {
      const w = rand(90, 170) * SC;
      cake(x, w, rand(H * 0.12, H * 0.26), pick(['#f6d1a8', '#f3b8c8', '#d9c2f0', '#bfe3c9']), pick(['#ff8fb1', '#fff3c4', '#c98a5a']));
      x += w + rand(30, 120);
    }
    g.fillStyle = '#e3b27a';
    g.fillRect(0, GY, W, H - GY);
    g.fillStyle = 'rgba(150,95,45,.35)';
    for (let yy = GY + 16; yy < H; yy += 22)
      for (let xx = ((yy / 22) % 2) * 20 + 10; xx < W; xx += 40) {
        g.beginPath();
        g.arc(xx, yy, 2.4, 0, TAU);
        g.fill();
      }
  },
  drawLine(L, a) {
    ctx.save();
    ctx.globalAlpha *= a;
    const c = L.color === WHITE ? '#fff8ee' : mix(L.color, 0.35);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(120,70,40,.28)';
    ctx.lineWidth = 14;
    trace(L);
    ctx.stroke();
    ctx.strokeStyle = c;
    ctx.lineWidth = 11;
    trace(L);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 12]);
    trace(L);
    ctx.stroke();
    ctx.setLineDash([]);
    const D = decoPts(L);
    D.forEach((p, i) => {
      if (i % 3) return;
      const r = Math.sin(i * 12.9898) * 43758.5453,
        q = r - Math.floor(r);
      ctx.save();
      ctx.translate(p.x - Math.sin(p.a) * (q - 0.5) * 7, p.y + Math.cos(p.a) * (q - 0.5) * 7);
      ctx.rotate(q * 6);
      ctx.fillStyle = PALETTE[Math.floor(q * 6)];
      ctx.fillRect(-2.6, -1, 5.2, 2);
      ctx.restore();
    });
    ctx.restore();
  },
  onLineDone() {
    sfx.arp();
  },
  onDeliver() {
    kz.sweets = (kz.sweets || 0) + 1;
    const h = E.find((e) => e instanceof Anthill);
    if (h) h.wob = 1;
  },
  onStamp(id, x, y) {
    if (id === 'candy') {
      for (let i = 0; i < 3; i++) E.push(new Prop('candy', x + rand(-16, 16), Math.min(y, GY - 20) - i * 18, { vx: rand(-60, 60) }));
      capOldest(Prop, 24, (p) => p.kind === 'candy');
      sfx.plip();
    } else if (id === 'donut') {
      E.push(
        new Prop('donut', x, Math.min(y, GY - 30), {
          vx: rand(-60, 60),
          color: pick(['#ff8fb1', '#7cc3ff', '#8fe388', '#c9b6ff', '#fff3a8']),
        }),
      );
      capOldest(Prop, 8, (p) => p.kind === 'donut');
      sfx.boing();
    } else {
      for (let i = 0; i < 2; i++) E.push(new Walker('ant', x + rand(-14, 14), Math.min(y, GY - 20), { air: true }));
      capWalkers();
      sfx.pop();
    }
  },
  overlay() {
    drawPanel(String(kz.sweets || 0), W / 2, UI_TOP + 24 * SC, { size: 24, color: '#a0522d', icon: 'candy' });
  },
  seed() {
    kz.sweets = 0;
    this.nestX = W * 0.1;
    E.push(new Anthill());
    lineFrom(bez({ x: W * 0.3, y: GY * 0.45 }, { x: W * 0.45, y: GY * 0.3 }, { x: W * 0.62, y: GY * 0.5 }), '#ff5c8a');
    lineFrom(bez({ x: W * 0.66, y: GY * 0.62 }, { x: W * 0.78, y: GY * 0.72 }, { x: W * 0.9, y: GY - 4 }), '#ffffff');
    for (let i = 0; i < 6; i++) E.push(new Walker('ant', W * 0.1 + rand(20, W * 0.6), GY, { pop: 1 }));
    for (let i = 0; i < 4; i++) E.push(new Prop('candy', rand(W * 0.4, W * 0.9), GY - 12));
    E.push(new Prop('donut', W * 0.55, GY * 0.4, { color: '#ff8fb1' }));
  },
};
