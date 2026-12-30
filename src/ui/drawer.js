// The sheet for drawing your own creature.
import { TAU, INK, clamp } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { world } from '../core/state.js';
import { ensureAudio, sfx } from '../core/audio.js';
import { say } from '../sim/particles.js';
import { E } from '../sim/entities.js';
import { Doodle } from '../entities/doodle.js';
import { setMyDrawings, myDrawings, saveDrawings, spawnDoodle } from '../app/drawings.js';
import { iconHTML } from './icons.js';
import { shake } from './tools.js';
import { stopDemo } from './demo.js';

export const drawer = document.getElementById('drawer');
const pad = document.getElementById('pad');
const pgx = pad.getContext('2d');
let padColor = INK;
let padSize = 22;
let padPtr = null;
const PAD_COLORS = [INK, ...PALETTE, '#8a5a2b'];
(function buildPad() {
  const pc = document.getElementById('pcolors');
  PAD_COLORS.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw';
    b.id = 'pc-' + i;
    b.style.setProperty('--c', c);
    b.setAttribute('aria-label', 'ペンの いろ ' + (i + 1));
    b.setAttribute('aria-pressed', c === padColor);
    b.addEventListener('click', () => {
      padColor = c;
      [...pc.children].forEach((x) => x.setAttribute('aria-pressed', x === b));
    });
    pc.appendChild(b);
  });
  const thin = document.getElementById('ps-thin'),
    thick = document.getElementById('ps-thick');
  thin.addEventListener('click', () => {
    padSize = 10;
    thin.setAttribute('aria-pressed', true);
    thick.setAttribute('aria-pressed', false);
  });
  thick.addEventListener('click', () => {
    padSize = 22;
    thick.setAttribute('aria-pressed', true);
    thin.setAttribute('aria-pressed', false);
  });
})();
function padPos(e) {
  const r = pad.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * pad.width) / r.width, y: ((e.clientY - r.top) * pad.height) / r.height };
}
pad.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  try {
    pad.setPointerCapture(e.pointerId);
  } catch (err) {}
  padPtr = padPos(e);
  pgx.fillStyle = padColor;
  pgx.beginPath();
  pgx.arc(padPtr.x, padPtr.y, padSize / 2, 0, TAU);
  pgx.fill();
});
pad.addEventListener('pointermove', (e) => {
  if (!padPtr) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of evs.length ? evs : [e]) {
    const p = padPos(ev);
    pgx.strokeStyle = padColor;
    pgx.lineWidth = padSize;
    pgx.lineCap = 'round';
    pgx.lineJoin = 'round';
    pgx.beginPath();
    pgx.moveTo(padPtr.x, padPtr.y);
    pgx.lineTo(p.x, p.y);
    pgx.stroke();
    padPtr = p;
  }
});
const padEnd = () => {
  padPtr = null;
};
pad.addEventListener('pointerup', padEnd);
pad.addEventListener('pointercancel', padEnd);
const ARROW =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
export function openDrawer() {
  ensureAudio();
  stopDemo();
  drawer.hidden = false;
  document.getElementById('drhead').innerHTML = iconHTML(null, 'crayon') + ARROW + iconHTML(world.tabFig, world.ic);
  sfx.plip();
  setTimeout(() => document.getElementById('pad-done').focus(), 50);
}
function closeDrawer() {
  drawer.hidden = true;
  document.getElementById('t-own')?.focus();
}
document.getElementById('pad-cancel').addEventListener('click', closeDrawer);
drawer.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDrawer();
});
document.getElementById('pad-clear').addEventListener('click', () => {
  pgx.clearRect(0, 0, pad.width, pad.height);
});
document.getElementById('forget').addEventListener('click', () => {
  setMyDrawings([]);
  saveDrawings();
  E.forEach((e) => {
    if (e instanceof Doodle) e.leave();
  });
  closeDrawer();
  sfx.whoosh();
});
document.getElementById('photo').addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file),
    img = new Image();
  img.onload = () => {
    try {
      const cut = cutout(img);
      pgx.clearRect(0, 0, pad.width, pad.height);
      pgx.drawImage(cut, (pad.width - cut.width) / 2, (pad.height - cut.height) / 2);
    } catch (err) {
      shake(document.getElementById('photo-label'));
    }
    URL.revokeObjectURL(url);
  };
  img.onerror = () => {
    shake(document.getElementById('photo-label'));
    URL.revokeObjectURL(url);
  };
  img.src = url;
});
function cutout(img) {
  const max = 760,
    s = Math.min(max / img.width, max / img.height),
    w = Math.max(1, Math.round(img.width * s)),
    h = Math.max(1, Math.round(img.height * s));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h),
    d = id.data;
  // paper colour: median-ish of border pixels
  const rs = [],
    gs = [],
    bs = [];
  const sample = (x, y) => {
    const i = (y * w + x) * 4;
    rs.push(d[i]);
    gs.push(d[i + 1]);
    bs.push(d[i + 2]);
  };
  for (let x = 0; x < w; x += 4) {
    sample(x, 0);
    sample(x, h - 1);
    sample(x, Math.floor(h * 0.03));
    sample(x, Math.floor(h * 0.97));
  }
  for (let y = 0; y < h; y += 4) {
    sample(0, y);
    sample(w - 1, y);
    sample(Math.floor(w * 0.03), y);
    sample(Math.floor(w * 0.97), y);
  }
  const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
  const pr = med(rs),
    pgc = med(gs),
    pb = med(bs),
    pl = (pr + pgc + pb) / 3;
  // coarse brightness map to follow uneven lighting
  const gw = 16,
    gh = 16,
    grid = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++)
    for (let gx = 0; gx < gw; gx++) {
      let best = 0;
      const x0 = Math.floor((gx * w) / gw),
        x1 = Math.floor(((gx + 1) * w) / gw),
        y0 = Math.floor((gy * h) / gh),
        y1 = Math.floor(((gy + 1) * h) / gh);
      for (let y = y0; y < y1; y += 3)
        for (let x = x0; x < x1; x += 3) {
          const i = (y * w + x) * 4,
            l = (d[i] + d[i + 1] + d[i + 2]) / 3;
          if (l > best) best = l;
        }
      grid[gy * gw + gx] = Math.max(best, pl * 0.7);
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        r = d[i],
        gg = d[i + 1],
        b = d[i + 2],
        l = (r + gg + b) / 3;
      const loc = grid[Math.min(gh - 1, Math.floor((y * gh) / h)) * gw + Math.min(gw - 1, Math.floor((x * gw) / w))];
      const mx = Math.max(r, gg, b),
        mn = Math.min(r, gg, b),
        sat = mx ? (mx - mn) / mx : 0;
      const dark = (loc - l) / 55,
        colr = ((sat - 0.18) / 0.18) * (Math.hypot(r - pr, gg - pgc, b - pb) > 40 ? 1 : 0);
      const a = clamp(Math.max(dark, colr), 0, 1);
      d[i + 3] = Math.round(a * 255);
      if (a > 0 && a < 1 && dark > colr) {
        d[i] = Math.round(r * 0.8);
        d[i + 1] = Math.round(gg * 0.8);
        d[i + 2] = Math.round(b * 0.8);
      }
    }
  g.putImageData(id, 0, 0);
  return c;
}
function makeSticker(src) {
  const w = src.width,
    h = src.height,
    d = src.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2)
      if (d[(y * w + x) * 4 + 3] > 30) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0 || (x1 - x0) * (y1 - y0) < 400) return null;
  x0 = Math.max(0, x0 - 2);
  y0 = Math.max(0, y0 - 2);
  x1 = Math.min(w - 1, x1 + 2);
  y1 = Math.min(h - 1, y1 + 2);
  const cw = x1 - x0 + 1,
    ch = y1 - y0 + 1,
    s = Math.min(1, 240 / Math.max(cw, ch)),
    tw = Math.max(1, Math.round(cw * s)),
    th = Math.max(1, Math.round(ch * s)),
    pd = 8;
  const base = document.createElement('canvas');
  base.width = tw;
  base.height = th;
  base.getContext('2d').drawImage(src, x0, y0, cw, ch, 0, 0, tw, th);
  const sil = document.createElement('canvas');
  sil.width = tw;
  sil.height = th;
  const sg = sil.getContext('2d');
  sg.drawImage(base, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = '#fff';
  sg.fillRect(0, 0, tw, th);
  const out = document.createElement('canvas');
  out.width = tw + pd * 2;
  out.height = th + pd * 2;
  const og = out.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    og.drawImage(sil, pd + Math.cos(a) * 5, pd + Math.sin(a) * 5);
  }
  og.drawImage(base, pd, pd);
  return out;
}
document.getElementById('pad-done').addEventListener('click', () => {
  const st = makeSticker(pad);
  if (!st) {
    shake(pad);
    return;
  }
  let url = '';
  try {
    url = st.toDataURL('image/png');
  } catch (e) {}
  myDrawings.push({ url, img: st });
  if (myDrawings.length > 8) myDrawings.shift();
  saveDrawings();
  closeDrawer();
  pgx.clearRect(0, 0, pad.width, pad.height);
  const d = spawnDoodle(st, true);
  say(d.x, Math.max(60, d.y), 'spark', '#ff5c8a');
  sfx.arp();
});
