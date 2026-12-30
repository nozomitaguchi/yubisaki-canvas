// Small picture signs drawn on the canvas.
import { ctx } from '../core/canvas.js';
import { SC } from '../core/screen.js';
import { INK, FONT, rr } from '../core/util.js';
import { iconCanvas } from '../ui/icons.js';

/* ---------- shared: droppers, cups, bells, panels ---------- */
export function drawPanel(text, cx, y, o = {}) {
  const fs = Math.round((o.size || 30) * SC);
  ctx.save();
  ctx.font = `900 ${fs}px ${FONT}`;
  ctx.textBaseline = 'middle';
  const iw = o.icon ? fs * 1.35 : 0,
    gap = o.icon && text ? 8 * SC : 0,
    tw = text ? ctx.measureText(text).width : 0,
    pw = Math.max(iw + gap + tw + 36 * SC, fs + 22 * SC),
    ph = fs + 22 * SC;
  rr(ctx, cx - pw / 2, y - ph / 2, pw, ph, ph / 2);
  ctx.fillStyle = o.bg || 'rgba(255,255,255,.88)';
  ctx.fill();
  ctx.strokeStyle = o.stroke || 'rgba(43,39,69,.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const x0 = cx - (iw + gap + tw) / 2;
  if (o.icon) ctx.drawImage(iconCanvas(o.icon), x0, y - iw / 2, iw, iw);
  ctx.fillStyle = o.color || INK;
  ctx.textAlign = 'left';
  if (text) ctx.fillText(text, x0 + iw + gap, y + 1);
  ctx.restore();
  return ph;
}
