// Fitting the canvas and the ground line to the window.
import { cv, back, bgc, bg } from '../core/canvas.js';
import { W, setW, H, setH, setDPR, DPR, QUALITY, setGY, setSC, SC, setUI_TOP } from '../core/screen.js';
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
const density = () => Math.min(2, window.devicePixelRatio || 1) * QUALITY;
function sizeCanvases() {
  setDPR(density());
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  back.width = cv.width;
  back.height = cv.height;
}
export function resize() {
  setW(innerWidth);
  setH(innerHeight);
  sizeCanvases();
  measure();
  rebuildBg();
  for (const e of E) {
    if (e.x !== undefined && e.x > W) e.x = W - 30;
    if (e.b && e.b.x > W) e.b.x = W - 30;
  }
}
// The scenery as it was painted, kept while the canvases are coarser than that: coarser pictures are made from it,
// and when the quality goes back up it is put back exactly as it was.
let sceneryKept = null;
/**
 * QUALITY changed: the canvases get more or fewer pixels and nothing else changes. The scenery is not painted again
 * (its clouds and stars are placed at random and would jump); the picture there is is resampled instead.
 */
export function regrain() {
  if (Math.abs(density() - DPR) < 1e-6) return;
  if (!sceneryKept || bgc.width > sceneryKept.width) {
    sceneryKept = document.createElement('canvas');
    sceneryKept.width = bgc.width;
    sceneryKept.height = bgc.height;
    sceneryKept.getContext('2d').drawImage(bgc, 0, 0);
  }
  sizeCanvases();
  bgc.width = cv.width;
  bgc.height = cv.height;
  bg.setTransform(1, 0, 0, 1, 0, 0);
  bg.imageSmoothingQuality = 'high';
  bg.drawImage(sceneryKept, 0, 0, bgc.width, bgc.height);
  bg.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (bgc.width >= sceneryKept.width) sceneryKept = null;
  invalidateBackdrop();
}
export function rebuildBg() {
  sceneryKept = null;
  bgc.width = Math.round(W * DPR);
  bgc.height = Math.round(H * DPR);
  bg.setTransform(DPR, 0, 0, DPR, 0, 0);
  world.bg(bg);
  paper(bg, world.id === 'space');
  invalidateBackdrop();
}
