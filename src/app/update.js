// Advances the simulation by one step.
import { W, GY } from '../core/screen.js';
import { setClock, clock } from '../core/clock.js';
import { rand } from '../core/util.js';
import { world } from '../core/state.js';
import { P, addP } from '../sim/particles.js';
import { lines, setLines, LIFE, setGridDirty, lineAlpha } from '../sim/lines.js';
import { wind, setStatics, setPlanets } from '../sim/physics.js';
import { setS, S } from '../sim/splash.js';
import { E, setE, alive } from '../sim/entities.js';
import { propCollisions } from '../entities/prop.js';
import { PaintBubble } from '../entities/paint-bubble.js';
import { setBubT, bubT, setTogetherT, togetherT, lastParty, setLastParty, party } from '../sim/party.js';
import { Gust } from '../worlds/garden.js';
import { Planet } from '../worlds/space.js';
import { ttlFor } from '../sim/lifetime.js';
import { active } from '../input/pointer.js';
import { tickDemo } from '../ui/demo.js';

export function update(dt) {
  setClock(clock + dt);
  wind.x = 0;
  for (const e of E) if (e instanceof Gust && !e.dead) wind.x += e.force();
  setPlanets(world.phys.planets ? alive(Planet) : []);
  setStatics(E.filter((e) => e.isStatic && !e.dead));
  for (const L of lines) {
    if (L.done && !L.perm) {
      const al = lineAlpha(L);
      L.ghost = al < 0.3;
      if (al <= 0) L.dead = true;
    }
    if (L.animGrow && L.grow < L.len) L.grow = Math.min(L.len, L.grow + 280 * dt);
  }
  if (lines.some((L) => L.dead)) {
    setLines(lines.filter((L) => !L.dead));
    setGridDirty(true);
  }
  setBubT(bubT - dt);
  if (bubT <= 0) {
    setBubT(rand(3.5, 7));
    if (!world.noBubbles && alive(PaintBubble).length < 4)
      E.push(new PaintBubble(rand(W * 0.08, W * 0.92), world.phys.ground ? GY - 20 : rand(GY * 0.3, GY * 0.9)));
  }
  let nl = 0;
  for (const a of active.values()) if (a.mode === 'line') nl++;
  if (nl >= 2) setTogetherT(togetherT + dt);
  else setTogetherT(0);
  if (togetherT > 0.8 && clock - lastParty > 7) {
    setLastParty(clock);
    party();
  }
  setS(S.filter((s) => clock - s.born < s.life));
  tickDemo(dt);
  world.tick && world.tick(dt);
  for (const e of E)
    if (!e.dead) {
      e.update(dt);
      if (e.ttl === undefined) e.ttl = clock + ttlFor(e);
      if (clock > e.ttl && !e.held && e.state !== 'held') {
        e.fade = (e.fade || 0) + dt / LIFE.fade;
        if (e.fade >= 1) e.dead = true;
      }
    }
  propCollisions();
  if (E.some((e) => e.dead)) setE(E.filter((e) => !e.dead));
  for (const p of P) {
    p.t += dt;
    if (p.drag) {
      p.vx *= 1 - p.drag * dt;
      p.vy *= 1 - p.drag * dt;
    }
    if (p.kind === 'leaf' || p.kind === 'petal') p.vx += wind.x * dt * 0.6;
    p.vy += p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.kind === 'snow') {
      p.vx += Math.sin(clock * 1.3 + p.x * 0.01) * 6 * dt;
      if (p.y >= GY) p.t = p.life;
    }
    if (p.kind === 'drop' && p.y >= GY) {
      p.t = p.life;
      addP({ kind: 'ring', x: p.x, y: GY, life: 0.3, size: 3, color: '#9cc3ff' });
    }
  }
  for (let i = P.length - 1; i >= 0; i--) if (P[i].t >= P[i].life) P.splice(i, 1);
}
