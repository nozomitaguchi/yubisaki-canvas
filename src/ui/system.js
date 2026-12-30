// Reset, sound and full-screen buttons.
import { cv, back } from '../core/canvas.js';
import { clock } from '../core/clock.js';
import { worldId } from '../core/state.js';
import { setMuted, muted, ensureAudio, sfx } from '../core/audio.js';
import { setMyDrawings, saveDrawings } from '../app/drawings.js';
import { resize } from '../app/layout.js';
import { switchWorld } from '../app/switch-world.js';
import { setSnap, setSnapAt } from '../app/render.js';
import { stopDemo } from './demo.js';

function resetWorld() {
  const c = document.createElement('canvas');
  c.width = cv.width;
  c.height = cv.height;
  const g = c.getContext('2d');
  if (!back.hidden) g.drawImage(back, 0, 0);
  g.drawImage(cv, 0, 0);
  setSnap(c);
  setSnapAt(clock);
  setMyDrawings([]);
  saveDrawings();
  switchWorld(worldId);
  sfx.whoosh();
}
document.getElementById('clr').addEventListener('click', () => {
  ensureAudio();
  resetWorld();
});
const snd = document.getElementById('snd');
snd.addEventListener('click', () => {
  setMuted(!muted);
  ensureAudio();
  document.getElementById('wave').style.display = muted ? 'none' : '';
  document.getElementById('mute').style.display = muted ? '' : 'none';
  snd.setAttribute('aria-label', muted ? 'おとを だす' : 'おとを けす');
});
/* full screen: real fullscreen where the browser allows it (Android Chrome, PC, iPad);
   iPhone can't, so show a picture guide for "add to home screen" (opens with no browser bars) */
const fsBtn = document.getElementById('fs');
export const homeEl = document.getElementById('homeguide');
const standalone = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
if (standalone()) fsBtn.hidden = true;
fsBtn.addEventListener('click', () => {
  const de = document.documentElement,
    req = de.requestFullscreen || de.webkitRequestFullscreen,
    can = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  if (fsEl()) {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    return;
  }
  if (req && can) {
    try {
      const r = req.call(de, { navigationUI: 'hide' });
      if (r && r.catch)
        r.catch(() => {
          homeEl.hidden = false;
        });
    } catch (e) {
      homeEl.hidden = false;
    }
  } else {
    stopDemo();
    homeEl.hidden = false;
  }
});
homeEl.addEventListener('click', () => {
  homeEl.hidden = true;
});
function syncFs() {
  fsBtn.setAttribute('aria-pressed', !!fsEl());
  setTimeout(resize, 120);
}
document.addEventListener('fullscreenchange', syncFs);
document.addEventListener('webkitfullscreenchange', syncFs);
addEventListener('resize', resize);
