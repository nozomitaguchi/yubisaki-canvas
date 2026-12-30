// How a drawn line looks: ink, pattern fills and the effect of each colour power.
import { ctx } from '../core/canvas.js';
import { clock } from '../core/clock.js';
import { TAU, rand, rgba, mix } from '../core/util.js';
import { WHITE } from '../core/palette.js';
import { world } from '../core/state.js';
import { addP } from '../sim/particles.js';
import { rawAt, pointAt, trace } from '../sim/lines.js';

export function inkLine(L, a, maxD = Infinity) {
  if (L.color === WHITE) {
    ctx.strokeStyle = `rgba(60,45,130,${0.3 * a})`;
    ctx.lineWidth = 9;
    trace(L, maxD);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(L.color, 0.9 * a);
  ctx.lineWidth = 7;
  trace(L, maxD);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${0.95 * a})`;
  ctx.lineWidth = 2.5;
  trace(L, maxD);
  ctx.stroke();
}
const patCache = {};
export function fillPattern(c) {
  if (patCache[c]) return patCache[c];
  const T = 140,
    t = document.createElement('canvas');
  t.width = t.height = T;
  const g = t.getContext('2d');
  g.fillStyle = c === WHITE ? 'rgba(255,255,255,.85)' : rgba(c, 0.28);
  g.fillRect(0, 0, T, T);
  g.strokeStyle = c === WHITE ? 'rgba(60,60,110,.72)' : mix(c, -0.35);
  g.lineWidth = 1.8;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const ink = c === WHITE ? 'rgba(90,80,150,.55)' : mix(c, -0.3),
    soft = c === WHITE ? 'rgba(255,190,210,.8)' : mix(c, 0.45);
  for (let row = 0; row < 5; row++)
    for (let col = 0; col < 5; col++) {
      const x = col * 28 + (row % 2) * 14 + 7,
        y = row * 28 + 7;
      if ((row + col) % 3 === 0) {
        g.fillStyle = soft;
        g.strokeStyle = ink;
        g.lineWidth = 1.4;
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5,
            r = i % 2 ? 2.6 : 6;
          g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
        g.stroke();
      } else {
        g.fillStyle = ink;
        g.beginPath();
        g.arc(x, y, 3.2, 0, TAU);
        g.fill();
      }
    }
  return (patCache[c] = ctx.createPattern(t, 'repeat'));
}
export function decoPts(L) {
  if (L.deco && L.deco.len === L.len) return L.deco;
  const o = [];
  for (let d = 0; d < L.len; d += 8) o.push(pointAt(L, d));
  o.len = L.len;
  return (L.deco = o);
}
/** True when the line carries a moving decoration (the ones drawPower draws). */
export function hasPowerDeco(L) {
  const pw = L.power;
  return !(pw === 'normal' || pw === 'flower' || world.id === 'ride' || L.pts.length < 2);
}
export function drawPower(L, a) {
  const pw = L.power;
  if (!hasPowerDeco(L)) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (pw === 'bounce') {
    const D = decoPts(L);
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    D.forEach((p, i) => {
      const o = (i % 2 ? 4.5 : -4.5) * (1 + Math.sin(clock * 10 + i) * 0.15),
        x = p.x - Math.sin(p.a) * o,
        y = p.y + Math.cos(p.a) * o;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
  } else if (pw === 'slide') {
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 40]);
    ctx.lineDashOffset = -clock * 140;
    trace(L);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (pw === 'flow') {
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let d = (clock * 70) % 26; d < L.len; d += 26) {
      const p = pointAt(L, d),
        c = Math.cos(p.a),
        sn = Math.sin(p.a);
      ctx.moveTo(p.x - c * 4 - sn * 4, p.y - sn * 4 + c * 4);
      ctx.lineTo(p.x + c * 2, p.y + sn * 2);
      ctx.lineTo(p.x - c * 4 + sn * 4, p.y - sn * 4 - c * 4);
    }
    ctx.stroke();
  } else if (pw === 'zap') {
    const D = decoPts(L),
      seed = Math.floor(clock * 12);
    ctx.strokeStyle = '#fff5a0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    D.forEach((p, i) => {
      const r = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453,
        o = (r - Math.floor(r) - 0.5) * 10,
        x = p.x - Math.sin(p.a) * o,
        y = p.y + Math.cos(p.a) * o;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
    if (Math.random() < L.len / 3000) {
      const p = rawAt(L, rand(0, L.len));
      addP({ x: p.x, y: p.y, vx: rand(-80, 80), vy: rand(-120, -20), life: 0.35, size: 2.5, color: '#fff5a0' });
    }
  } else if (pw === 'float') {
    if (Math.random() < L.len / 3500) {
      const p = rawAt(L, rand(0, L.len));
      addP({ x: p.x, y: p.y, vy: -rand(25, 45), vx: rand(-8, 8), life: 1.4, size: rand(2, 3.5), color: '#e4dbff' });
    }
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([2, 9]);
    ctx.lineDashOffset = clock * 20;
    trace(L);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}
