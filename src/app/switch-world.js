// Changing to another world.
import { namedInAddress } from '../core/flags.js';
import { setWorldId, setWorld, world, worldId, assignTool, setSeeding } from '../core/state.js';
import { P } from '../sim/particles.js';
import { setLines, setGridDirty } from '../sim/lines.js';
import { wind, setPlanets } from '../sim/physics.js';
import { setS } from '../sim/splash.js';
import { setE } from '../sim/entities.js';
import { setBubT } from '../sim/party.js';
import { WORLDS, WORLD_ORDER } from '../worlds/index.js';
import { markPermanent } from '../sim/lifetime.js';
import { spawnSavedDoodles } from './drawings.js';
import { worldsEl, palEl } from '../ui/dom.js';
import { numpadEl } from '../ui/numpad.js';
import { buildTools } from '../ui/tools.js';
import { measure, rebuildBg } from './layout.js';
import { paceNewWorld } from './pace.js';
import { active } from '../input/pointer.js';
import { startDemo, stopDemo } from '../ui/demo.js';

// The share button of a phone's browser does not send the address on show but the page's canonical link, so that names
// the world as well. The page is served with the plain address there, and search engines, which do not change worlds,
// only ever read that one.
const canonicalLink = document.querySelector('link[rel=canonical]');
const plainAddress = canonicalLink && canonicalLink.href;
const shareWorld = (id) => {
  if (canonicalLink) canonicalLink.href = plainAddress + '#' + id;
};
if (namedInAddress(WORLD_ORDER)) shareWorld(worldId);

// The address names the world on show (#sea), so passing the address on opens the same world.
// Switches that stand next to it in the #part (#sea-fps) stay where they are.
function showInAddress(id) {
  const others = location.hash
    .slice(1)
    .split(/[-&]/)
    .filter((word) => word && !WORLDS[word.toLowerCase()]);
  try {
    history.replaceState(history.state, '', '#' + [id, ...others].join('-'));
  } catch (e) {}
  shareWorld(id);
}
// The #part was typed over, or a link to another world was followed, while the page is open.
addEventListener('hashchange', () => {
  const id = namedInAddress(WORLD_ORDER);
  if (id && id !== worldId) switchWorld(id);
});

export function switchWorld(id) {
  stopDemo();
  setWorldId(id);
  setWorld(WORLDS[id]);
  try {
    localStorage.setItem('yubisaki-world', id);
  } catch (e) {}
  showInAddress(id);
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
