// The little celebration when two or more people draw together.
import { W, GY, SC } from '../core/screen.js';
import { rand, pick } from '../core/util.js';
import { PALETTE } from '../core/palette.js';
import { world } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { addP, say } from './particles.js';
import { jumpV } from './physics.js';
import { E } from './entities.js';
import { Walker } from '../entities/walker.js';
import { PaintBubble } from '../entities/paint-bubble.js';
import { Fish } from '../worlds/sea.js';

export let bubT = 3;
export function setBubT(v) {
  return (bubT = v);
}
export let togetherT = 0;
export function setTogetherT(v) {
  return (togetherT = v);
}
export let lastParty = -99;
export function setLastParty(v) {
  return (lastParty = v);
}
export function party() {
  say(W / 2, Math.max(90, GY * 0.3), 'heart', '#ff5c8a', 1.8);
  sfx.arp();
  setTimeout(() => sfx.arp(), 420);
  for (const e of E) {
    if (e instanceof Walker && !e.dead) {
      const c = e.center();
      if (e.state === 'walk') e.toAir(rand(-40, 40), -jumpV(rand(50, 90) * SC));
      addP({ kind: 'note', x: c.x, y: c.y - e.Hh() * 0.6 - 6, vy: -40, life: 1.3, size: 20, color: pick(PALETTE) });
    } else if (e instanceof Fish) e.flee(e.x + rand(-5, 5), e.y + 20, 0.5);
  }
  for (let i = 0; i < 3; i++) E.push(new PaintBubble(rand(W * 0.1, W * 0.9), world.phys.ground ? GY - 20 : rand(GY * 0.3, GY * 0.8)));
}
