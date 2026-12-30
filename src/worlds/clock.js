// World: the clock.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC, UI_TOP } from '../core/screen.js';
import { TAU, INK, FONT, rand, pick, clamp, dist, angNorm, rgb } from '../core/util.js';
import { tone, sfx } from '../core/audio.js';
import { say } from '../sim/particles.js';
import { LAND } from '../sim/physics.js';
import { E } from '../sim/entities.js';
import { inkLine } from '../gfx/line-art.js';
import { drawPanel } from '../gfx/panel.js';
import { hill } from '../gfx/scenery.js';

/* ---------- とけい ---------- */
export const clk = { t: 9 * 60, cx: 0, cy: 0, R: 120, anim: 0, labels: true, mode: 'min', said: -1 };
const SKY_KEYS = [
  [0, '#141a3d', '#2a2f63'],
  [4.5, '#2b2c63', '#6a5c9a'],
  [6, '#f2a28a', '#ffd9a8'],
  [8, '#9fd3ff', '#e3f3ff'],
  [12, '#8ccbff', '#dff1ff'],
  [16, '#a9d4ff', '#fff0d6'],
  [18, '#ff9f7a', '#ffd39a'],
  [19.3, '#5b4b8a', '#c98aa8'],
  [21, '#1c2150', '#3a3a78'],
  [24, '#141a3d', '#2a2f63'],
];
function lerpCol(a, b, k) {
  const A = rgb(a),
    B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}
function skyAt(h) {
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    const [h0, t0, b0] = SKY_KEYS[i],
      [h1, t1, b1] = SKY_KEYS[i + 1];
    if (h >= h0 && h <= h1) {
      const k = (h - h0) / (h1 - h0);
      return [lerpCol(t0, t1, k), lerpCol(b0, b1, k)];
    }
  }
  return [SKY_KEYS[0][1], SKY_KEYS[0][2]];
}
const ACTS = [
  [0, 'moon'],
  [6.5, 'wake'],
  [7, 'meal'],
  [8.5, 'go'],
  [12, 'meal'],
  [13, 'ball'],
  [15, 'donut'],
  [17, 'home'],
  [18.5, 'meal'],
  [19.5, 'bath'],
  [20.5, 'moon'],
];
function actAt(h) {
  let a = ACTS[0][1];
  for (const [hh, n] of ACTS) if (h >= hh) a = n;
  return a;
}
function timeText() {
  const t = Math.round(clk.t) % 1440,
    h = Math.floor(t / 60),
    m = t % 60,
    h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')}`;
}
export class ClockFace {
  constructor() {
    this.z = 0.9;
    this.grab = true;
    this.lastA = null;
    this.wob = 0;
    this.tick = -1;
  }
  update(dt) {
    if (clk.anim) {
      const step = Math.sign(clk.anim) * Math.min(Math.abs(clk.anim), dt * 90);
      clk.t = (((clk.t + step) % 1440) + 1440) % 1440;
      clk.anim -= step;
      if (Math.abs(clk.anim) < 0.01) {
        clk.anim = 0;
        this.announce();
      }
    }
    const q = Math.floor(clk.t / 5);
    if (q !== this.tick) {
      if (this.tick >= 0) tone(q % 12 === 0 ? 1047 : 1568, 0.05, 'sine', 0.03);
      this.tick = q;
    }
    this.wob = Math.max(0, this.wob - dt * 2);
  }
  announce() {
    say(clk.cx, clk.cy - clk.R - 20, '#' + timeText(), '#2f80ed');
  }
  draw() {
    const { cx, cy, R } = clk,
      t = clk.t,
      mA = ((t % 60) / 60) * TAU - Math.PI / 2,
      hA = ((t % 720) / 720) * TAU - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    const s = 1 + Math.sin(this.wob * 20) * this.wob * 0.02;
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.stroke();
    ctx.fillStyle = '#fffdf6';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU,
        big = i % 5 === 0;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * (big ? 0.86 : 0.9), Math.sin(a) * R * (big ? 0.86 : 0.9));
      ctx.lineTo(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95);
      ctx.lineWidth = big ? 3 : 1.4;
      ctx.strokeStyle = big ? INK : 'rgba(43,39,69,.4)';
      ctx.stroke();
    }
    ctx.fillStyle = INK;
    ctx.font = `900 ${Math.round(R * 0.17)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * TAU - Math.PI / 2;
      ctx.fillText(String(i), Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7 + 1);
    }
    if (clk.labels) {
      ctx.font = `700 ${Math.round(R * 0.085)}px ${FONT}`;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU - Math.PI / 2,
          x = Math.cos(a) * R * 1.13,
          y = Math.sin(a) * R * 1.13;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.strokeText(String(i * 5), x, y);
        ctx.fillStyle = '#2f80ed';
        ctx.fillText(String(i * 5), x, y);
      }
    }
    const hand = (a, len, w, col, knob) => {
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * R * 0.08, -Math.sin(a) * R * 0.08);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineWidth = w + 5;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.stroke();
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(Math.cos(a) * len, Math.sin(a) * len, w * 1.1, 0, TAU);
      ctx.fillStyle = knob;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = col;
      ctx.stroke();
    };
    hand(hA, R * 0.48, R * 0.06, INK, '#ff8a8a');
    hand(mA, R * 0.78, R * 0.038, '#2f80ed', '#bfe3ff');
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.05, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
  }
  hit(x, y) {
    return dist(x, y, clk.cx, clk.cy) < clk.R * 1.02;
  }
  hold(p) {
    const a = Math.atan2(p.y - clk.cy, p.x - clk.cx);
    if (this.lastA === null) {
      this.lastA = a;
      const hA = ((clk.t % 720) / 720) * TAU - Math.PI / 2,
        hx = clk.cx + Math.cos(hA) * clk.R * 0.48,
        hy = clk.cy + Math.sin(hA) * clk.R * 0.48;
      const mA = ((clk.t % 60) / 60) * TAU - Math.PI / 2,
        mx = clk.cx + Math.cos(mA) * clk.R * 0.78,
        my = clk.cy + Math.sin(mA) * clk.R * 0.78;
      clk.mode = dist(p.x, p.y, hx, hy) < dist(p.x, p.y, mx, my) * 0.8 ? 'hour' : 'min';
      clk.anim = 0;
      return;
    }
    const d = angNorm(a - this.lastA);
    this.lastA = a;
    clk.t = (((clk.t + (d / TAU) * (clk.mode === 'hour' ? 720 : 60)) % 1440) + 1440) % 1440;
  }
  release() {
    this.lastA = null;
    clk.t = Math.round(clk.t);
    this.announce();
    sfx.plip();
  }
  tap() {
    this.wob = 1;
    this.announce();
    sfx.boing();
  }
}
export const clockWorld = {
  label: 'とけい',
  ic: 'clock',
  penIc: 'pencil',
  penLabel: 'せん',
  phys: LAND,
  // the sky follows the time on the clock, and the clock is nearly all there is to draw: keeping a backdrop would
  // only add a second layer to put together
  live: true,
  noBubbles: true,
  bare: true,
  defaultTool: 'none',
  stamps: [
    { id: 'now', ic: 'clock', label: 'いま', act: true },
    { id: 'plus', ic: 'plus1', label: '1じかん', act: true },
    { id: 'mins', ic: 'mins', label: 'ふん', act: true },
  ],
  under() {
    const h = clk.t / 60,
      [top, bot] = skyAt(h);
    const gr = ctx.createLinearGradient(0, 0, 0, GY);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bot);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
    const night = h < 5.5 || h > 19.5 ? 1 : h < 6.5 ? 6.5 - h : h > 18.5 ? h - 18.5 : 0;
    if (night > 0) {
      ctx.fillStyle = `rgba(255,248,210,${0.8 * night})`;
      for (let i = 0; i < 60; i++) {
        const x = (i * 97.3) % W,
          y = (i * 53.7) % (GY * 0.7);
        ctx.beginPath();
        ctx.arc(x, y, (i % 3) * 0.6 + 0.8, 0, TAU);
        ctx.fill();
      }
    }
    const arc = (k) => ({ x: W * 0.08 + k * W * 0.84, y: GY * 0.78 - Math.sin(k * Math.PI) * GY * 0.62 });
    if (h >= 5.5 && h <= 18.8) {
      const p = arc((h - 5.5) / 13.3);
      ctx.fillStyle = 'rgba(255,220,120,.35)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 58 * SC, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffd54a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 34 * SC, 0, TAU);
      ctx.fill();
    } else {
      const hh = h < 12 ? h + 24 : h,
        p = arc((hh - 18.8) / 10.7);
      ctx.fillStyle = '#fff6c8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26 * SC, 0, TAU);
      ctx.fill();
      const [tp] = skyAt(h);
      ctx.fillStyle = tp;
      ctx.beginPath();
      ctx.arc(p.x + 11 * SC, p.y - 7 * SC, 22 * SC, 0, TAU);
      ctx.fill();
    }
  },
  bg(g) {
    hill(g, GY - H * 0.07, H * 0.03, 0.005, 2, 'rgba(90,150,90,.55)');
    hill(g, GY - H * 0.03, H * 0.02, 0.008, 5, 'rgba(110,170,100,.7)');
    for (let i = 0; i < 4; i++) {
      const x = W * (0.1 + i * 0.27) + rand(-30, 30),
        y = GY - 6;
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.fillRect(x - 20, y - 26, 40, 26);
      g.fillStyle = pick(['#ff8a8a', '#7cc3ff', '#ffb347', '#8fe388']);
      g.beginPath();
      g.moveTo(x - 26, y - 26);
      g.lineTo(x, y - 46);
      g.lineTo(x + 26, y - 26);
      g.fill();
      g.fillStyle = '#ffe08a';
      g.fillRect(x - 6, y - 18, 12, 10);
    }
    g.fillStyle = '#8fbf77';
    g.fillRect(0, GY, W, H - GY);
  },
  drawLine(L, a) {
    inkLine(L, a);
  },
  onLineDone() {},
  onStamp(id) {
    if (id === 'now') {
      const d = new Date(),
        target = d.getHours() * 60 + d.getMinutes();
      let diff = target - clk.t;
      if (diff > 720) diff -= 1440;
      if (diff < -720) diff += 1440;
      clk.anim = diff;
      sfx.whoosh();
    } else if (id === 'plus') {
      clk.anim += 60;
      sfx.plip();
    } else {
      clk.labels = !clk.labels;
      sfx.plip();
    }
  },
  overlay() {
    const t = Math.round(clk.t) % 1440,
      h = t / 60;
    const y = UI_TOP + 26 * SC;
    const ph = drawPanel(timeText(), W / 2, y, { size: 30, icon: h >= 6 && h < 18 ? 'sun' : 'moon' });
    drawPanel('', W / 2, y + ph / 2 + 30 * SC, { size: 30, icon: actAt(h), bg: 'rgba(255,255,255,.8)' });
  },
  seed() {
    const d = new Date();
    clk.t = d.getHours() * 60 + d.getMinutes();
    clk.anim = 0;
    clk.labels = true;
    clk.R = clamp(Math.min(W * 0.3, (GY - UI_TOP - 150 * SC) * 0.5), 80, 250);
    clk.cx = W / 2;
    clk.cy = UI_TOP + 110 * SC + clk.R + (GY - UI_TOP - 110 * SC - clk.R * 2) * 0.35;
    E.push(new ClockFace());
  },
};
