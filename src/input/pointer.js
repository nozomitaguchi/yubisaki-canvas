// Fingers on the canvas: draw, stamp, grab, throw.
import { cv } from '../core/canvas.js';
import { GY } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { INK, rand, dist } from '../core/util.js';
import { WHITE } from '../core/palette.js';
import { world, tool, paintCol } from '../core/state.js';
import { ensureAudio, sfx } from '../core/audio.js';
import { addP, say } from '../sim/particles.js';
import { lines, setLines, MAX_LINES, setGridDirty, newLine, addPt, recalc, smooth } from '../sim/lines.js';
import { splashR, addSplash } from '../sim/splash.js';
import { E } from '../sim/entities.js';
import { Prop } from '../entities/prop.js';
import { flowerLine } from '../entities/flower.js';
import { fillPattern } from '../gfx/line-art.js';
import { eraseAt } from './eraser.js';

export const active = new Map();
function pos(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function hitTest(p) {
  const list = E.filter((e) => !e.dead && e.hit && !(e.fade > 0.3)).sort((a, b) => b.z - a.z);
  for (const e of list) if (e.hit(p.x, p.y)) return e;
  return null;
}
let wakeTried = false;
export function onDown(e) {
  e.preventDefault();
  if (e.fake) return onDownAt(e);
  ensureAudio();
  if (!wakeTried) {
    wakeTried = true;
    try {
      navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => {});
    } catch (err) {}
  }
  try {
    cv.setPointerCapture(e.pointerId);
  } catch (err) {}
  onDownAt(e);
}
function onDownAt(e) {
  if (tool === 'erase') {
    const p = pos(e);
    active.set(e.pointerId, { mode: 'erase', last: p });
    eraseAt(p);
    return;
  }
  const p = pos(e),
    h = hitTest(p),
    now = performance.now();
  if (h) {
    if (h.grab) active.set(e.pointerId, { mode: 'grab', ent: h, start: p, moved: false, hist: [{ x: p.x, y: p.y, t: now }] });
    else {
      h.tap(p);
      active.set(e.pointerId, { mode: 'none' });
    }
    return;
  }
  if (tool === 'none') {
    active.set(e.pointerId, { mode: 'none' });
    return;
  }
  if (tool === 'pen') {
    const L = newLine(p);
    lines.push(L);
    active.set(e.pointerId, { mode: 'line', L, acc: 0 });
  } else if (tool === 'paint') {
    addSplash(p.x, p.y, rand(55, 85) * splashR(), paintCol());
    active.set(e.pointerId, { mode: 'paint', last: p });
  } else {
    world.onStamp(tool, p.x, p.y);
    active.set(e.pointerId, { mode: 'stamp', last: p });
  }
}
cv.addEventListener('pointerdown', onDown);
export function onMove(e) {
  const a = active.get(e.pointerId);
  if (!a) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of evs.length ? evs : [e]) {
    const p = pos(ev);
    if (a.mode === 'grab') {
      if (a.ent.dead) continue;
      const now = performance.now();
      a.hist.push({ x: p.x, y: p.y, t: now });
      while (a.hist.length > 2 && now - a.hist[0].t > 100) a.hist.shift();
      if (!a.moved && dist(p.x, p.y, a.start.x, a.start.y) > 10) {
        a.moved = true;
        sfx.plip();
      }
      if (a.moved) a.ent.hold(p);
    } else if (a.mode === 'line') {
      const d = addPt(a.L, p);
      a.acc += d;
      if (a.acc > 70) {
        a.acc = 0;
        sfx.note(p.y);
        addP({ x: p.x, y: p.y, vx: rand(-30, 30), vy: rand(-50, -10), life: 0.6, size: 3, color: '#fff' });
      }
    } else if (a.mode === 'erase') {
      const d = dist(p.x, p.y, a.last.x, a.last.y),
        n = Math.ceil(d / 10);
      for (let i = 1; i <= n; i++) eraseAt({ x: a.last.x + ((p.x - a.last.x) * i) / n, y: a.last.y + ((p.y - a.last.y) * i) / n });
      a.last = p;
    } else if (a.mode === 'paint' && dist(p.x, p.y, a.last.x, a.last.y) > 60) {
      a.last = p;
      addSplash(p.x, p.y, rand(28, 46) * splashR(), paintCol());
    } else if (a.mode === 'stamp' && world.dragStamp === tool && dist(p.x, p.y, a.last.x, a.last.y) > 34) {
      a.last = p;
      E.push(new Prop('bubble', p.x, Math.min(p.y, GY - 10)));
    }
  }
}
cv.addEventListener('pointermove', onMove);
export function endPointer(e) {
  const a = active.get(e.pointerId);
  active.delete(e.pointerId);
  if (!a) return;
  if (a.mode === 'grab') {
    if (a.ent.dead) return;
    if (!a.moved) {
      a.ent.tap(a.start);
      return;
    }
    const h0 = a.hist[0],
      h1 = a.hist[a.hist.length - 1],
      dtm = Math.max(16, h1.t - h0.t) / 1000;
    let vx = (h1.x - h0.x) / dtm,
      vy = (h1.y - h0.y) / dtm;
    const s = Math.hypot(vx, vy);
    if (s > 1600) {
      vx *= 1600 / s;
      vy *= 1600 / s;
    }
    a.ent.release(vx, vy);
    if (s > 500) sfx.whoosh();
    return;
  }
  if (a.mode === 'line') {
    const L = a.L;
    if (L.len < 40) {
      L.dead = true;
      setLines(lines.filter((x) => x !== L));
      return;
    }
    smooth(L);
    L.grow = L.len;
    L.done = true;
    L.doneAt = clock;
    const a0 = L.pts[0],
      a1 = L.pts[L.pts.length - 1];
    if (world.id !== 'ride' && L.len > (world.closeMin || 220) && dist(a0.x, a0.y, a1.x, a1.y) < 60 && world.onClosed) {
      L.pts.push({ x: a0.x, y: a0.y });
      recalc(L);
      world.onClosed(L);
    } else if (world.id === 'space' && L.len > 220 && dist(a0.x, a0.y, a1.x, a1.y) < 70) {
      L.pts.push({ x: a0.x, y: a0.y });
      recalc(L);
      L.closed = true;
    } else if (world.id !== 'ride' && L.len > 220 && dist(a0.x, a0.y, a1.x, a1.y) < 60) {
      L.pts.push({ x: a0.x, y: a0.y });
      recalc(L);
      L.closed = true;
      L.fill = fillPattern(L.color);
      const cx = L.pts.reduce((s2, q) => s2 + q.x, 0) / L.pts.length,
        cy = L.pts.reduce((s2, q) => s2 + q.y, 0) / L.pts.length;
      say(cx, cy, 'spark', L.color === WHITE ? INK : L.color);
    }
    world.onLineDone(L);
    if (L.power === 'flower' && world.id !== 'garden') flowerLine(L);
    const done = lines.filter((x) => x.done && !x.dead);
    if (done.length > MAX_LINES) {
      done[0].dead = true;
      setGridDirty(true);
    }
  }
}
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
