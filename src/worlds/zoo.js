// World: animals.
import { W, H, GY, SC } from '../core/screen.js';
import { TAU, rand, pick, dist } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { color } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { ZOO } from '../entities/species.js';
import { burst, hearts } from '../sim/particles.js';
import { lineFrom, bez } from '../sim/lines.js';
import { jumpV, LAND } from '../sim/physics.js';
import { splashR, addSplash } from '../sim/splash.js';
import { E, capOldest } from '../sim/entities.js';
import { Walker } from '../entities/walker.js';
import { Prop } from '../entities/prop.js';
import { inkLine } from '../gfx/line-art.js';
import { sky, hill, puffCloud, grassBand } from '../gfx/scenery.js';
import { capWalkers } from '../sim/lifetime.js';

export const zooWorld = {
  label: 'どうぶつ',
  penIc: 'pencil',
  penLabel: 'みち',
  phys: LAND,
  stamps: [
    { id: 'food', ic: 'apple', label: 'えさ' },
    { id: 'animal', fig: 'elephant', label: 'どうぶつ' },
    { id: 'ball', ic: 'ball', label: 'ボール' },
  ],
  bg(g) {
    sky(g, [
      [0, '#eaeefe'],
      [0.6, '#f6effa'],
      [1, '#fff5e9'],
    ]);
    puffCloud(g, W * 0.18, H * 0.14, 26, 'rgba(255,255,255,.8)');
    puffCloud(g, W * 0.72, H * 0.1, 20, 'rgba(255,255,255,.7)');
    hill(g, GY - H * 0.13, H * 0.035, 0.004, 1, '#dcecd4');
    for (let i = 0; i < 6; i++) {
      const x = rand(30, W - 30),
        y = GY - H * 0.11 + rand(-8, 10),
        r = rand(18, 32);
      g.fillStyle = '#c4a98f';
      g.fillRect(x - 3, y - 4, 6, r * 1.1);
      g.fillStyle = pick(['#bcdcaa', '#aed39c', '#c7e3b5']);
      g.beginPath();
      g.arc(x, y - r * 0.3, r, 0, TAU);
      g.arc(x + r * 0.6, y, r * 0.7, 0, TAU);
      g.arc(x - r * 0.6, y, r * 0.7, 0, TAU);
      g.fill();
    }
    hill(g, GY - H * 0.05, H * 0.02, 0.007, 3, '#c9e5ba');
    g.strokeStyle = '#d9c2a2';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (let x = 12; x < W; x += 44) {
      g.beginPath();
      g.moveTo(x, GY - 2);
      g.lineTo(x, GY - 38);
      g.stroke();
    }
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, GY - 30);
    g.lineTo(W, GY - 30);
    g.moveTo(0, GY - 16);
    g.lineTo(W, GY - 16);
    g.stroke();
    grassBand(g, GY, '#a8d58f', '#95c97c');
    for (let i = 0; i < W / 30; i++) {
      g.fillStyle = pick(['#fff', '#ffe27a', '#ffb3c8']);
      g.beginPath();
      g.arc(rand(0, W), rand(GY + 16, H), rand(1.5, 3), 0, TAU);
      g.fill();
    }
  },
  drawLine(L, a) {
    inkLine(L, a);
  },
  onLineDone(L) {
    const w = new Walker(pick(ZOO), L.pts[0].x, L.pts[0].y - 30, { air: true });
    E.push(w);
    capWalkers();
    sfx.arp();
  },
  onStamp(id, x, y) {
    if (id === 'food') {
      E.push(new Prop('fruit', x, Math.min(y, GY - 20)));
      capOldest(Prop, 8, (p) => p.kind === 'fruit');
      sfx.plip();
    } else if (id === 'ball') {
      E.push(new Prop('ball', x, Math.min(y, GY - 30), { vx: rand(-120, 120) }));
      capOldest(Prop, 5, (p) => p.kind === 'ball');
      sfx.boing();
    } else {
      E.push(new Walker(pick(ZOO), x, Math.min(y, GY - 40), { air: true }));
      capWalkers();
      burst(x, y, color, 10, 180);
      sfx.pop();
    }
  },
  onSplash(s) {
    for (const e of E)
      if (e instanceof Walker && e.state === 'walk' && dist(e.x, e.y - e.Hh() / 2, s.x, s.y) < s.r * 2) {
        e.toAir(rand(-60, 60), -jumpV(50 * SC));
        hearts(e.x, e.y - e.Hh(), 1);
      }
  },
  seed() {
    addSplash(W * 0.26, GY * 0.38, 95 * splashR(), PALETTE[0], true);
    addSplash(W * 0.72, GY * 0.3, 110 * splashR(), PALETTE[1], true);
    addSplash(W * 0.55, GY * 0.72, 70 * splashR(), PALETTE[2], true);
    const kinds = ZOO.slice()
      .sort(() => Math.random() - 0.5)
      .slice(0, 7);
    kinds.forEach((k, i) => {
      const w = new Walker(k, W * (0.1 + i * 0.12) + rand(-20, 20), GY, { pop: 1 });
      E.push(w);
    });
    const L = lineFrom(bez({ x: W * 0.08, y: GY - 2 }, { x: W * 0.2, y: GY * 0.2 }, { x: W * 0.46, y: GY * 0.52 }), PALETTE[4]);
    const w = new Walker('monkey', 0, 0, { pop: 1 });
    w.state = 'walk';
    w.surf = { L, d: L.len * 0.35, dir: 1 };
    w.face = 1;
    E.push(w);
    E.push(new Prop('fruit', W * 0.82, GY - 14));
    E.push(new Prop('ball', W * 0.6, GY - 20));
  },
};
