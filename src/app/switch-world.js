// Changing to another world.
import { setWorldId, setWorld, world, assignTool, setSeeding } from '../core/state.js';
import { P } from '../sim/particles.js';
import { setLines, setGridDirty } from '../sim/lines.js';
import { wind, setPlanets } from '../sim/physics.js';
import { setS } from '../sim/splash.js';
import { setE } from '../sim/entities.js';
import { setBubT } from '../sim/party.js';
import { WORLDS } from '../worlds/index.js';
import { markPermanent } from '../sim/lifetime.js';
import { spawnSavedDoodles } from './drawings.js';
import { worldsEl, palEl } from '../ui/dom.js';
import { numpadEl } from '../ui/numpad.js';
import { buildTools } from '../ui/tools.js';
import { measure, rebuildBg } from './layout.js';
import { paceNewWorld } from './pace.js';
import { active } from '../input/pointer.js';
import { startDemo, stopDemo } from '../ui/demo.js';

export function switchWorld(id) {
  stopDemo();
  setWorldId(id);
  setWorld(WORLDS[id]);
  try {
    localStorage.setItem('yubisaki-world', id);
  } catch (e) {}
  [...worldsEl.children].forEach((b) => b.setAttribute('aria-selected', b.id === 'w-' + id));
  const sel = document.getElementById('w-' + id);
  if (sel && sel.scrollIntoView)
    try {
      sel.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    } catch (e) {}
  assignTool(world.defaultTool || 'pen');
  buildTools();
  palEl.classList.toggle('noglyph', id === 'music');
  active.clear();
  numpadEl.hidden = id !== 'kazu';
  setE([]);
  setLines([]);
  setS([]);
  P.length = 0;
  setPlanets([]);
  wind.x = 0;
  setGridDirty(true);
  setBubT(3);
  paceNewWorld();
  measure();
  rebuildBg();
  setSeeding(true);
  world.seed();
  setSeeding(false);
  markPermanent();
  spawnSavedDoodles();
  startDemo(1.2);
}
