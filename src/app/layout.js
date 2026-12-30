// Fitting the canvas and the ground line to the window.
import { cv, back, bgc, bg } from '../core/canvas.js';
import { W, setW, H, setH, setDPR, DPR, setGY, setSC, SC, setUI_TOP } from '../core/screen.js';
import { clamp } from '../core/util.js';
import { world } from '../core/state.js';
import { E } from '../sim/entities.js';
import { paper } from '../gfx/scenery.js';
import { invalidateBackdrop } from '../gfx/backdrop.js';
import { kz } from '../worlds/kazu.js';
import { worldsEl, dockEl } from '../ui/dom.js';
import { numpadEl } from '../ui/numpad.js';

export function measure() {
  const r = dockEl.getBoundingClientRect();
  const top = r.top || H - 100;
  setGY(Math.round(clamp(Math.min(H * 0.87, top - 14), H * 0.55, H - 60)));
  setSC(clamp(Math.min(W, H) / 760, 0.72, 1.25));
  const tb = Math.max(worldsEl.getBoundingClientRect().bottom, document.querySelector('.sys').getBoundingClientRect().bottom) + 8;
  numpadEl.style.top = tb + 'px';
  setUI_TOP(tb);
  if (!numpadEl.hidden) {
    const nb = numpadEl.getBoundingClientRect().bottom;
    kz.eqY = nb + 10;
    kz.eqBottom = kz.eqY + 110 * SC;
  }
}
export function resize() {
  setDPR(Math.min(2, window.devicePixelRatio || 1));
  setW(innerWidth);
  setH(innerHeight);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  back.width = cv.width;
  back.height = cv.height;
  measure();
  rebuildBg();
  for (const e of E) {
    if (e.x !== undefined && e.x > W) e.x = W - 30;
    if (e.b && e.b.x > W) e.b.x = W - 30;
  }
}
export function rebuildBg() {
  bgc.width = Math.round(W * DPR);
  bgc.height = Math.round(H * DPR);
  bg.setTransform(DPR, 0, 0, DPR, 0, 0);
  world.bg(bg);
  paper(bg, world.id === 'space');
  invalidateBackdrop();
}
