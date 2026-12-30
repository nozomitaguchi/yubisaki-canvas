// The wordless demo hand that shows what a world can do.
import { W, H, GY, SC, UI_TOP } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, clamp, dist } from '../core/util.js';
import { worldId, tool } from '../core/state.js';
import { setDemoQuiet } from '../core/audio.js';
import { addP } from '../sim/particles.js';
import { E } from '../sim/entities.js';
import { Doodle } from '../entities/doodle.js';
import { Walker } from '../entities/walker.js';
import { volc } from '../worlds/dino.js';
import { clk } from '../worlds/clock.js';
import { setTool } from './tools.js';
import { active, onDown, onMove, endPointer } from '../input/pointer.js';
import { homeEl } from './system.js';
import { drawer } from './drawer.js';

/* =========================================================
   show-me hand: instead of written hints, a hand plays each world once
   (really drawing / tapping / throwing), the first time it's opened in a visit
   ========================================================= */
const handEl = document.getElementById('hand');
export let demo = null;
export let demoAt = 0;
export let lastUser = 0;
export let demoEnd = 0;
const fakeEv = (x, y) => ({ fake: true, pointerId: 'demo', clientX: x, clientY: y, preventDefault() {} });
function elCenter(sel) {
  const el = document.querySelector(sel);
  if (!el || el.offsetParent === null) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
const D = {
  tap: (x, y) => [{ op: 'move', to: { x, y } }, { op: 'down' }, { op: 'wait', dur: 0.18 }, { op: 'up' }, { op: 'wait', dur: 0.5 }],
  draw: (pts, dur = 1.2) => [{ op: 'move', to: pts[0] }, { op: 'down' }, { op: 'drag', pts, dur }, { op: 'up' }, { op: 'wait', dur: 0.7 }],
  click: (sel) => [
    { op: 'move', to: () => elCenter(sel) },
    { op: 'press' },
    { op: 'wait', dur: 0.15 },
    { op: 'click', sel },
    { op: 'wait', dur: 0.45 },
  ],
  fling: (ent) =>
    ent
      ? [
          { op: 'move', to: () => (ent.dead ? null : ent.center ? ent.center() : { x: ent.x, y: ent.y }), dur: 0.8 },
          { op: 'down' },
          { op: 'wait', dur: 0.25 },
          {
            op: 'drag',
            rel: [
              [0, 0],
              [30, -40],
              [170, -230],
            ],
            dur: 0.5,
            ease: (t) => t * t,
          },
          { op: 'up' },
          { op: 'wait', dur: 1 },
        ]
      : [],
  curve: (a, c, b, n = 24) => {
    const o = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      o.push({
        x: (1 - t) * (1 - t) * a.x + 2 * t * (1 - t) * c.x + t * t * b.x,
        y: (1 - t) * (1 - t) * a.y + 2 * t * (1 - t) * c.y + t * t * b.y,
      });
    }
    return o;
  },
};
function pickWalker(pred) {
  const ws = E.filter(
    (e) => e instanceof Walker && !(e instanceof Doodle) && !e.dead && (!pred || pred(e)) && e.x > W * 0.15 && e.x < W * 0.85,
  );
  ws.sort((a, b) => Math.abs(a.x - W / 2) - Math.abs(b.x - W / 2));
  return ws[0];
}
const DEMOS = {
  zoo: () => [
    ...D.fling(pickWalker((w) => w.state === 'walk')),
    ...D.draw(D.curve({ x: W * 0.3, y: GY * 0.62 }, { x: W * 0.5, y: GY * 0.3 }, { x: W * 0.72, y: GY * 0.58 })),
  ],
  dino: () => [...D.tap(volc.x, volc.y + 20), { op: 'wait', dur: 1 }, ...D.click('#t-egg'), ...D.tap(W * 0.38, GY * 0.35)],
  ride: () => D.draw(D.curve({ x: W * 0.15, y: GY * 0.82 }, { x: W * 0.45, y: GY * 0.35 }, { x: W * 0.8, y: GY * 0.8 }), 1.4),
  sea: () => [
    ...D.click('#t-flake'),
    ...D.tap(W * 0.4, GY * 0.3),
    ...D.draw(D.curve({ x: W * 0.2, y: GY * 0.7 }, { x: W * 0.5, y: GY * 0.4 }, { x: W * 0.8, y: GY * 0.7 })),
  ],
  garden: () => [
    ...D.draw(D.curve({ x: W * 0.25, y: GY * 0.9 }, { x: W * 0.3, y: GY * 0.35 }, { x: W * 0.6, y: GY * 0.4 })),
    ...D.click('#t-seed'),
    ...D.tap(W * 0.7, GY * 0.4),
  ],
  space: () => {
    const pts = [];
    for (let i = 0; i <= 44; i++) {
      const a = Math.PI * 0.9 + (i / 44) * TAU;
      pts.push({ x: W * 0.52 + Math.cos(a) * W * 0.3, y: GY * 0.5 + Math.sin(a) * GY * 0.32 });
    }
    return [...D.draw(pts, 1.8), ...D.fling(pickWalker((w) => w.state === 'air'))];
  },
  koro: () => [
    ...D.draw(
      [
        { x: W * 0.45, y: GY * 0.3 },
        { x: W * 0.7, y: GY * 0.5 },
      ],
      0.8,
    ),
    ...D.click('#t-marble'),
    ...D.tap(W * 0.5, GY * 0.15),
  ],
  music: () => [
    ...D.draw(
      [
        { x: W * 0.35, y: GY * 0.62 },
        { x: W * 0.62, y: GY * 0.7 },
      ],
      0.8,
    ),
    ...D.click('#t-notes'),
    ...D.tap(W * 0.45, GY * 0.3),
  ],
  snow: () => [
    ...D.draw(D.curve({ x: W * 0.3, y: GY * 0.3 }, { x: W * 0.4, y: GY * 0.55 }, { x: W * 0.65, y: GY * 0.62 }), 1),
    ...D.click('#t-penguin'),
    ...D.tap(W * 0.32, GY * 0.2),
  ],
  sweets: () => [
    ...D.click('#t-candy'),
    ...D.tap(W * 0.5, GY * 0.35),
    { op: 'wait', dur: 0.5 },
    ...D.click('#t-donut'),
    ...D.tap(W * 0.7, GY * 0.3),
  ],
  kazu: () => [...D.click('#np-3'), ...D.click('#np-5')],
  clock: () => {
    const mA = ((clk.t % 60) / 60) * TAU - Math.PI / 2,
      pts = [];
    for (let i = 0; i <= 30; i++) {
      const a = mA + (i / 30) * Math.PI;
      pts.push({ x: clk.cx + Math.cos(a) * clk.R * 0.72, y: clk.cy + Math.sin(a) * clk.R * 0.72 });
    }
    return [
      { op: 'move', to: pts[0] },
      { op: 'down' },
      { op: 'wait', dur: 0.2 },
      { op: 'drag', pts, dur: 1.6 },
      { op: 'up' },
      { op: 'wait', dur: 0.8 },
    ];
  },
  shape: () => {
    const r = Math.min(W, GY) * 0.14,
      cx = W * 0.5,
      cy = Math.max(UI_TOP + 90 * SC + r, GY * 0.28),
      pts = [];
    for (let k = 0; k <= 3; k++) {
      const a0 = -Math.PI / 2 + (k * TAU) / 3;
      if (k) {
        const p0 = pts[pts.length - 1],
          p1 = { x: cx + Math.cos(a0) * r, y: cy + Math.sin(a0) * r };
        for (let i = 1; i <= 10; i++) pts.push({ x: p0.x + ((p1.x - p0.x) * i) / 10, y: p0.y + ((p1.y - p0.y) * i) / 10 });
      } else pts.push({ x: cx + Math.cos(a0) * r, y: cy + Math.sin(a0) * r });
    }
    return D.draw(pts, 1.6);
  },
};
const demoShown = new Set();
/* each world shows its demo once per visit — not again on reset or when idle */
export function startDemo(delay) {
  if (demoShown.has(worldId)) return;
  demoShown.add(worldId);
  demoAt = clock + delay;
}
export function stopDemo() {
  if (!demo) return;
  if (demo.down) endPointer(fakeEv(demo.x, demo.y));
  if (tool !== demo.tool0) setTool(demo.tool0);
  demo = null;
  demoEnd = clock;
  setDemoQuiet(false);
  handEl.classList.remove('on', 'down');
}
export function userTouched() {
  lastUser = clock;
  demoAt = 0;
  stopDemo();
}
document.addEventListener(
  'pointerdown',
  (e) => {
    if (e.isTrusted) userTouched();
  },
  true,
);
export function tickDemo(dt) {
  if (!demo) {
    if (demoAt && clock >= demoAt && drawer.hidden && homeEl.hidden && !active.size && DEMOS[worldId]) {
      demoAt = 0;
      const steps = DEMOS[worldId]().filter(Boolean);
      if (!steps.length) {
        demoEnd = clock;
        return;
      }
      demo = { steps, i: 0, t: 0, x: W * 0.82, y: GY * 0.95, down: false, tool0: tool };
      setDemoQuiet(true);
      handEl.classList.add('on');
    }
    return;
  }
  const st = demo.steps[demo.i];
  if (!st) {
    stopDemo();
    return;
  }
  if (demo.t === 0) {
    st.x0 = demo.x;
    st.y0 = demo.y;
    if (st.op === 'down') {
      demo.down = true;
      onDown(fakeEv(demo.x, demo.y));
      handEl.classList.add('down');
      addP({ kind: 'ring', x: demo.x, y: demo.y, life: 0.4, size: 8, color: '#fff' });
    } else if (st.op === 'up') {
      demo.down = false;
      endPointer(fakeEv(demo.x, demo.y));
      handEl.classList.remove('down');
    } else if (st.op === 'press') handEl.classList.add('down');
    else if (st.op === 'click') {
      handEl.classList.remove('down');
      const el = document.querySelector(st.sel);
      if (el) el.click();
    } else if (st.op === 'drag' && st.rel)
      st.pts = st.rel.map(([dx, dy]) => ({ x: clamp(demo.x + dx, 20, W - 20), y: clamp(demo.y + dy, 20, H - 20) }));
  }
  demo.t += dt;
  const dur = st.dur !== undefined ? st.dur : st.op === 'move' ? 0.7 : 0,
    k = dur ? clamp(demo.t / dur, 0, 1) : 1;
  if (st.op === 'move') {
    const to = typeof st.to === 'function' ? st.to() : st.to;
    if (!to) {
      stopDemo();
      return;
    }
    const e2 = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    demo.x = st.x0 + (to.x - st.x0) * e2;
    demo.y = st.y0 + (to.y - st.y0) * e2;
  } else if (st.op === 'drag') {
    const pts = st.pts,
      u = (st.ease || ((t) => t))(k);
    let tot = 0;
    const seg = [];
    for (let i = 1; i < pts.length; i++) {
      const l = dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      seg.push(l);
      tot += l;
    }
    let d = u * tot,
      i = 0;
    while (i < seg.length - 1 && d > seg[i]) {
      d -= seg[i];
      i++;
    }
    const f = seg[i] ? d / seg[i] : 0;
    demo.x = pts[i].x + (pts[i + 1].x - pts[i].x) * f;
    demo.y = pts[i].y + (pts[i + 1].y - pts[i].y) * f;
    onMove(fakeEv(demo.x, demo.y));
  }
  handEl.style.transform = `translate(${demo.x - 14}px, ${demo.y - 4}px)`;
  if (k >= 1) {
    demo.i++;
    demo.t = 0;
  }
}
