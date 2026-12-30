// ?fps (or #fps) in the address shows how fast frames are being drawn: a few numbers at the left edge.
//   frames a second · the longest gap between two frames (ms) · time spent computing and drawing a frame (ms)
//   · the size of the canvas in pixels (and the quality, when app/pace.js has lowered it)
//   · how much of the backdrop was repainted per frame
import { cv } from '../core/canvas.js';
import { flagOn, whenFlagsChange } from '../core/flags.js';
import { backdropStats } from '../gfx/backdrop.js';
import { paceLevel, PACE_STEPS } from '../app/pace.js';

export let fpsOn = flagOn('fps');
let fpsEl = null;
let fpsCount = 0;
let fpsMs = 0;
let fpsWorst = 0;
let fpsWork = 0;
let fpsShownAt = 0;
let fpsShare = 0;
let fpsFrames = 0;
whenFlagsChange(() => {
  fpsOn = flagOn('fps');
  if (!fpsOn && fpsEl) {
    fpsEl.remove();
    fpsEl = null;
  }
});

/** Call once per frame with the frame's time, the time since the last frame and the time this one took to make (ms). */
export function fpsFrame(t, dt, work) {
  if (!fpsEl) {
    fpsEl = document.createElement('div');
    fpsEl.style.cssText =
      'position:fixed;left:8px;top:50%;z-index:40;padding:4px 9px;border-radius:9px;background:rgba(43,39,69,.78);color:#fff;' +
      'font:600 12px/1.5 ui-monospace,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums;white-space:pre;pointer-events:none';
    document.body.appendChild(fpsEl);
    fpsShownAt = t;
    fpsCount = fpsMs = fpsWorst = fpsWork = 0;
    fpsShare = backdropStats.share;
    fpsFrames = backdropStats.frames;
  }
  fpsCount++;
  fpsMs += dt;
  fpsWork += work;
  if (dt > fpsWorst) fpsWorst = dt;
  if (t - fpsShownAt < 500 || !fpsMs) return;
  const frames = backdropStats.frames - fpsFrames,
    share = frames > 0 ? (backdropStats.share - fpsShare) / frames : 0,
    level = paceLevel();
  fpsEl.textContent =
    `${Math.round((1000 * fpsCount) / fpsMs)} fps\n` +
    `最長 ${fpsWorst.toFixed(0)} ms\n` +
    `計算 ${(fpsWork / fpsCount).toFixed(1)} ms\n` +
    `${cv.width}×${cv.height}${level ? ' (' + PACE_STEPS[level] * 100 + '%)' : ''}\n` +
    `背景 ${(share * 100).toFixed(0)}%`;
  fpsShownAt = t;
  fpsCount = fpsMs = fpsWorst = fpsWork = 0;
  fpsShare = backdropStats.share;
  fpsFrames = backdropStats.frames;
}
