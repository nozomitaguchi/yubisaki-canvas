// How long things stay before they fade away.
import { clock } from '../core/clock.js';
import { rand } from '../core/util.js';
import { worldId, world } from '../core/state.js';
import { lines, LIFE } from './lines.js';
import { S } from './splash.js';
import { E, capOldest } from './entities.js';
import { Doodle } from '../entities/doodle.js';
import { Walker } from '../entities/walker.js';
import { Flower } from '../entities/flower.js';
import { Dropper } from '../entities/dropper.js';
import { Volcano } from '../worlds/dino.js';
import { Train } from '../worlds/ride.js';
import { Fish, Swimmer } from '../worlds/sea.js';
import { Gust, Flyer } from '../worlds/garden.js';
import { Rocket } from '../worlds/space.js';
import { Bead, NumBubble } from '../worlds/kazu.js';
import { Cup } from '../worlds/koro.js';
import { Anthill } from '../worlds/sweets.js';
import { ClockFace } from '../worlds/clock.js';

export function ttlFor(e) {
  if (e instanceof Flower && e.vine) return Infinity;
  if (e instanceof Bead || e instanceof NumBubble) return Infinity;
  if (
    e instanceof Train ||
    e instanceof Rocket ||
    e instanceof Gust ||
    e instanceof Volcano ||
    e instanceof Cup ||
    e instanceof ClockFace ||
    e instanceof Anthill
  )
    return Infinity;
  if (e instanceof Doodle) return LIFE.doodle;
  if (e instanceof Walker || e instanceof Fish || e instanceof Swimmer || e instanceof Flyer) return LIFE.creature;
  return LIFE.item;
}
export const isCore = (e) =>
  e instanceof Volcano ||
  e instanceof Cup ||
  e instanceof ClockFace ||
  e instanceof Anthill ||
  e instanceof Bead ||
  e instanceof NumBubble ||
  (e instanceof Dropper && (worldId === 'koro' || worldId === 'music'));
export function markPermanent() {
  /* the starting scene shows what the world can do, then clears itself so small screens get room to play */
  const end = () => clock + LIFE.seed + rand(0, LIFE.seedJitter);
  for (const e of E) if (e.ttl === undefined) e.ttl = isCore(e) ? Infinity : end();
  for (const L of lines) {
    if (L.bowl || L.cup) {
      L.perm = true;
      continue;
    }
    L.perm = false;
    L.seeded = true;
    L.dieAt = end();
  }
  for (const s of S)
    if (s.perm) {
      s.perm = false;
      s.life = LIFE.seed + rand(0, LIFE.seedJitter) + s.fade;
    }
}
export function capWalkers() {
  capOldest(Walker, world.walkerCap || 20, (w) => !(w instanceof Doodle));
}
