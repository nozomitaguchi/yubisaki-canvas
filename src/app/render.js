// Draws one frame.
import { ctx, back, bgc } from '../core/canvas.js';
import { W, H, DPR, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { TAU, FONT, clamp, easeBack } from '../core/util.js';
import { world } from '../core/state.js';
import { P, drawEmote } from '../sim/particles.js';
import { lines, lineAlpha } from '../sim/lines.js';
import { S } from '../sim/splash.js';
import { E } from '../sim/entities.js';
import { drawPower, hasPowerDeco } from '../gfx/line-art.js';
import { syncBackdrop, inkStrength, lineLifted } from '../gfx/backdrop.js';
import { tickSprites } from '../gfx/sprites.js';
import { tickFigs } from '../gfx/fig.js';
import { beginCrossings, coverWithInk, movingAlong, movingInk } from '../gfx/crossings.js';
import { drawErasers } from '../input/eraser.js';

export let snap = null;
export function setSnap(v) {
  return (snap = v);
}
export let snapAt = 0;
export function setSnapAt(v) {
  return (snapAt = v);
}
/**
 * A world marked `live` (the sea, where light and seaweed move underneath the paint) is drawn from scratch every
 * frame. Every other world keeps background, paint and line ink on the backdrop and only draws what moves here.
 */
export function render() {
  const live = !!world.live;
  tickSprites();
  tickFigs();
  if (back.hidden !== live) back.hidden = live;
  if (!live) syncBackdrop();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (live) {
    world.under && world.under();
    ctx.drawImage(bgc, 0, 0, W, H);
  } else {
    ctx.clearRect(0, 0, W, H);
    beginCrossings();
  }
  world.fx && world.fx();
  if (live) {
    ctx.save();
    ctx.globalCompositeOperation = world.splashBlend || 'multiply';
    const wa = world.splashAlpha ?? 1;
    for (const s of S) {
      const age = clock - s.born,
        sc = easeBack(age / 0.35),
        a = clamp((s.life - age) / s.fade, 0, 1) * wa;
      ctx.globalAlpha = a;
      const sz = s.pad * 2 * sc;
      ctx.drawImage(s.c, s.x - sz / 2, s.y - sz / 2, sz, sz);
    }
    ctx.restore();
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (live)
    for (const L of lines)
      if (L.fill) {
        const a = lineAlpha(L) * Math.min(1, (clock - L.doneAt) * 3);
        ctx.save();
        ctx.globalAlpha = a * 0.92;
        ctx.beginPath();
        L.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.closePath();
        ctx.fillStyle = L.fill;
        ctx.fill();
        ctx.restore();
      }
  for (const L of lines) {
    const a = lineAlpha(L);
    if (a <= 0) continue;
    if (live) {
      world.drawLine(L, a);
      drawPower(L, a);
    } else if (lineLifted(L)) {
      // a line that is changing right now is drawn here; the ink of later lines has to cover it where they cross
      world.drawLine(L, a);
      drawPower(L, a);
      movingInk(L);
    } else {
      // the ink itself is on the backdrop; here it only has to cover the moving decoration of earlier lines
      coverWithInk(L, inkStrength(L));
      drawPower(L, a);
      if (hasPowerDeco(L)) movingAlong(L);
    }
  }
  E.sort((a, b) => a.z - b.z);
  for (const e of E) {
    if (e.fade) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - e.fade);
      e.draw();
      ctx.restore();
    } else e.draw();
  }
  for (const p of P) {
    const k = p.t / p.life,
      a = 1 - k;
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    switch (p.kind) {
      case 'heart': {
        const z = p.size * 0.55;
        ctx.translate(p.x, p.y);
        ctx.beginPath();
        ctx.moveTo(0, z * 0.55);
        ctx.bezierCurveTo(-z * 1.1, -z * 0.2, -z * 0.55, -z * 1.2, 0, -z * 0.5);
        ctx.bezierCurveTo(z * 0.55, -z * 1.2, z * 1.1, -z * 0.2, 0, z * 0.55);
        ctx.closePath();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.fill();
        break;
      }
      case 'note': {
        const z = p.size * 0.5;
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.sin(p.t * 8) * 0.2);
        ctx.lineCap = 'round';
        const nt = () => {
          ctx.beginPath();
          ctx.ellipse(-z * 0.35, z * 0.55, z * 0.42, z * 0.3, -0.4, 0, TAU);
          ctx.moveTo(z * 0.05, z * 0.5);
          ctx.lineTo(z * 0.05, -z * 0.9);
          ctx.quadraticCurveTo(z * 0.6, -z * 0.6, z * 0.55, -z * 0.1);
        };
        nt();
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.stroke();
        nt();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = p.color;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-z * 0.35, z * 0.55, z * 0.42, z * 0.3, -0.4, 0, TAU);
        ctx.fillStyle = p.color;
        ctx.fill();
        break;
      }
      case 'emo': {
        const k2 = p.t / p.life;
        ctx.globalAlpha = Math.min(1, (p.life - p.t) / 0.3);
        const sc = easeBack(Math.min(1, p.t * 5));
        ctx.translate(p.x, p.y);
        ctx.scale(sc * SC, sc * SC);
        drawEmote(ctx, p.emo, p.size, p.color);
        break;
      }
      case 'text':
        ctx.globalAlpha = Math.min(1, p.t / 0.12, (p.life - p.t) / 0.3);
        ctx.font = `900 ${p.size}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#fff';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        break;
      case 'petal':
      case 'leaf':
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, TAU);
        ctx.fill();
        break;
      case 'puff':
        ctx.globalAlpha = 0.55 * a;
        ctx.fillStyle = p.color === '#fff' ? '#fff' : p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + k * 2.2), 0, TAU);
        ctx.fill();
        break;
      case 'drop':
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.015, p.y - p.size);
        ctx.stroke();
        break;
      case 'ring':
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + k * 2.5), 0, TAU);
        ctx.stroke();
        break;
      default:
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, TAU);
        ctx.fill();
    }
    ctx.restore();
  }
  world.overlay && world.overlay();
  drawErasers();
  if (snap) {
    const k = (clock - snapAt) / 1.1;
    if (k >= 1) snap = null;
    else {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1 - k * k;
      ctx.drawImage(snap, 0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }
  }
}
