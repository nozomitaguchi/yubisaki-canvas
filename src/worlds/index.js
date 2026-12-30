// All worlds, in tab order.
import { namedInAddress } from '../core/flags.js';
import { setWorldId, worldId, setWorld, world, assignTool } from '../core/state.js';
import { zooWorld } from './zoo.js';
import { dinoWorld } from './dino.js';
import { rideWorld } from './ride.js';
import { seaWorld } from './sea.js';
import { gardenWorld } from './garden.js';
import { spaceWorld } from './space.js';
import { kazuWorld } from './kazu.js';
import { koroWorld } from './koro.js';
import { musicWorld } from './music.js';
import { snowWorld } from './snow.js';
import { sweetsWorld } from './sweets.js';
import { clockWorld } from './clock.js';
import { shapeWorld } from './shape.js';

export const WORLDS = {
  zoo: zooWorld,
  dino: dinoWorld,
  ride: rideWorld,
  sea: seaWorld,
  garden: gardenWorld,
  space: spaceWorld,
  kazu: kazuWorld,
  koro: koroWorld,
  music: musicWorld,
  snow: snowWorld,
  sweets: sweetsWorld,
  clock: clockWorld,
  shape: shapeWorld,
};
export const WORLD_ORDER = ['zoo', 'dino', 'ride', 'sea', 'garden', 'space', 'koro', 'music', 'snow', 'sweets', 'kazu', 'clock', 'shape'];
for (const [id, w] of Object.entries(WORLDS)) w.id = id;
WORLDS.zoo.tabFig = 'giraffe';
WORLDS.dino.tabFig = 'trex';
WORLDS.sea.tabFig = 'fish';
try {
  const s = localStorage.getItem('yubisaki-world');
  if (s && WORLDS[s]) setWorldId(s);
} catch (e) {}
// An address that names a world (#sea) opens that one, whichever was open last time.
const askedWorld = namedInAddress(WORLD_ORDER);
if (askedWorld) setWorldId(askedWorld);
setWorld(WORLDS[worldId]);
assignTool(world.defaultTool || 'pen');
