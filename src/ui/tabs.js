// World tabs along the top.
import { worldId } from '../core/state.js';
import { ensureAudio, sfx } from '../core/audio.js';
import { WORLDS, WORLD_ORDER } from '../worlds/index.js';
import { iconHTML } from './icons.js';
import { worldsEl } from './dom.js';
import { switchWorld } from '../app/switch-world.js';

const wl = document.getElementById('wl');
const wr = document.getElementById('wr');
function syncWedges() {
  const max = worldsEl.scrollWidth - worldsEl.clientWidth;
  wl.hidden = worldsEl.scrollLeft < 4;
  wr.hidden = worldsEl.scrollLeft > max - 4 || max <= 4;
}
worldsEl.addEventListener('scroll', syncWedges, { passive: true });
addEventListener('resize', syncWedges);
const pageWorlds = (d) => {
  worldsEl.scrollBy({ left: d * worldsEl.clientWidth * 0.7, behavior: 'smooth' });
  sfx.plip();
};
wl.addEventListener('click', () => pageWorlds(-1));
wr.addEventListener('click', () => pageWorlds(1));
export function peekWorlds() {
  /* once per visit: slide the row a little so it's obvious it scrolls */
  syncWedges();
  if (wr.hidden) return;
  wr.classList.add('hint');
  setTimeout(() => wr.classList.remove('hint'), 3200);
  setTimeout(() => {
    if (worldsEl.scrollLeft > 4) return;
    worldsEl.scrollTo({ left: 70, behavior: 'smooth' });
    setTimeout(() => worldsEl.scrollTo({ left: 0, behavior: 'smooth' }), 700);
  }, 900);
}
export function buildWorldTabs() {
  worldsEl.innerHTML = '';
  for (const id of WORLD_ORDER) {
    const w = WORLDS[id];
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'w-' + id;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', id === worldId);
    b.setAttribute('aria-label', w.label);
    b.innerHTML = iconHTML(w.tabFig, w.ic);
    b.addEventListener('click', () => {
      ensureAudio();
      switchWorld(id);
    });
    worldsEl.appendChild(b);
  }
}
