// Walker: every creature with legs.
import { ctx } from '../core/canvas.js';
import { W, H, GY, SC } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { INK, rand, pick, clamp, dist, easeBack, angNorm } from '../core/util.js';
import { PALETTE, WALKABLE } from '../core/palette.js';
import { world } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { Fig, renderFig } from '../gfx/fig.js';
import { FIG } from '../gfx/figures.js';
import { SPECIES } from './species.js';
import { addP, hearts, say } from '../sim/particles.js';
import { lines, rawAt, pointAt, nearestOnLine } from '../sim/lines.js';
import { physStep, jumpV } from '../sim/physics.js';
import { E, capOldest } from '../sim/entities.js';
import { Prop } from './prop.js';
import { Flower } from './flower.js';
import { Ladder } from './ladder.js';

/* ---------- Walker: every creature with legs ---------- */
export class Walker {
  constructor(sp, x, y, o = {}) {
    this.spec = typeof sp === 'string' ? SPECIES[sp] : sp;
    this.kind = typeof sp === 'string' ? sp : 'doodle';
    this.k = (this.spec.k || 1) * SC * (o.scale || 1) * rand(0.92, 1.08);
    this.baby = !!o.baby;
    this.x = x;
    this.y = y;
    this.face = o.face || (Math.random() < 0.5 ? -1 : 1);
    this.speed = this.spec.sp * rand(0.85, 1.15) * SC * (o.baby ? 0.85 : 1);
    this.t = rand(0, 9);
    this.ph = rand(0, 6);
    this.rot = 0;
    this.spin = 0;
    this.pop = o.pop ?? 0;
    this.idle = 0;
    this.cool = 1;
    this.stuck = 0;
    this.eatT = 0;
    this.kickCd = 0;
    this.roar = 0;
    this.out = 0;
    this.accent = o.accent || pick(PALETTE);
    this.state = 'walk';
    this.surf = null;
    this.planet = null;
    this.pth = 0;
    this.moving = false;
    this.b = { x, y: y - this.R(), vx: 0, vy: 0, r: this.R(), bounce: 0.3, fric: 0.14, windK: 0.25, walker: true };
    this.carry = 0;
    this.carryT = 0;
    this.lad = null;
    this.talkT = 0;
    this.z = 3;
    this.grab = true;
    if (o.air || y < GY - 6 || !world.phys.ground) this.toAir(o.vx || 0, o.vy || 0);
    else this.y = GY;
  }
  R() {
    return this.spec.r * this.k;
  }
  Hh() {
    return this.spec.h * this.k;
  }
  leave() {
    if (!this.out) this.out = 0.001;
  }
  center() {
    const h = this.Hh() * 0.5;
    return { x: this.x + Math.sin(this.rot) * h, y: this.y - Math.cos(this.rot) * h };
  }
  toAir(vx, vy) {
    this.state = 'air';
    const c = this.center();
    this.b.x = c.x;
    this.b.y = Math.min(c.y, this.y - this.R() - 1);
    this.b.vx = vx;
    this.b.vy = vy;
    this.b.r = this.R();
    this.surf = null;
    this.planet = null;
    this.cool = 1.2;
    this.stuck = 0;
    this.moving = false;
  }
  setDirOnLine() {
    const a = pointAt(this.surf.L, this.surf.d).a;
    this.surf.dir = Math.cos(a) * this.face >= 0 ? 1 : -1;
  }
  land(hit) {
    const b = this.b;
    this.spin = 0;
    if (hit.planet) {
      this.state = 'planet';
      this.planet = hit.planet;
      this.pth = Math.atan2(b.y - hit.planet.y, b.x - hit.planet.x);
      this.placePlanet();
      return;
    }
    if (hit.L) {
      const q = nearestOnLine(hit.L, b.x, b.y + b.r, b.r + 14);
      if (q && q.y < GY - 2) {
        this.state = 'walk';
        this.surf = { L: hit.L, d: q.d, dir: 1 };
        this.setDirOnLine();
        this.x = q.x;
        this.y = q.y;
        this.cool = 0.6;
        return;
      }
    }
    this.state = 'walk';
    this.surf = null;
    this.x = b.x;
    this.y = GY;
  }
  placePlanet() {
    const pl = this.planet;
    this.x = pl.x + Math.cos(this.pth) * pl.r;
    this.y = pl.y + Math.sin(this.pth) * pl.r;
    this.rot = this.pth + Math.PI / 2;
  }
  canStand(hit) {
    if (hit.planet) return true;
    if (hit.st || world.phys.g <= 0) return false;
    if (hit.L && !WALKABLE[hit.L.power]) return false;
    if (hit.L && world.slippery && hit.ny > -0.93) return false;
    return hit.ny < -0.5;
  }
  talk(text, c) {
    if (clock - this.talkT < 1.2) return;
    this.talkT = clock;
    const cc = this.center();
    say(cc.x, cc.y - this.Hh() * 0.6 - 10, text, c || INK);
  }
  update(dt) {
    this.t += dt;
    this.pop = Math.min(1, this.pop + dt * 2.5);
    this.cool -= dt;
    this.kickCd -= dt;
    this.roar = Math.max(0, this.roar - dt);
    if (this.out) {
      this.out += dt * 2.5;
      if (this.out >= 1) this.dead = true;
    }
    if (this.state === 'held') {
      this.ph += dt * 14;
      return;
    }
    if (this.state === 'air') {
      const b = this.b;
      let hit = null;
      for (let i = 0; i < 3; i++) {
        const h = physStep(b, dt / 3);
        if (h) hit = h;
      }
      const spd = Math.hypot(b.vx, b.vy);
      this.rot += this.spin * dt;
      if (world.phys.g > 0) this.spin *= 1 - dt * 1.5;
      this.x = b.x;
      this.y = b.y + b.r;
      this.ph += dt * 12;
      if (hit && hit.L) {
        const pw = hit.L.power;
        if (pw === 'slide' || (world.slippery && hit.ny < -0.2)) {
          this.rot = Math.atan2(hit.nx, -hit.ny);
          this.spin = 0;
          if (Math.abs(b.vx) > 20) this.face = b.vx > 0 ? 1 : -1;
          this.talk('swish', '#2f80ed');
        } else if (pw === 'zap') this.talk('zap', '#ff7a2e');
        else if (pw === 'float') this.talk('float', '#7b5cff');
        else if (pw === 'bounce') this.talk('boing', '#d99a00');
      }
      if (hit && this.canStand(hit) && spd < 300) {
        this.land(hit);
        return;
      }
      if (hit && spd < 45) this.stuck += dt;
      else this.stuck = 0;
      if (this.stuck > 1) {
        b.vy = -jumpV(60 * SC);
        b.vx = rand(-140, 140);
        this.stuck = 0;
      }
      if (b.y > H + 200 || b.x < -300 || b.x > W + 300) {
        b.x = rand(60, W - 60);
        b.y = -60;
        b.vx = b.vy = 0;
      }
      return;
    }
    if (this.state === 'planet') {
      const pl = this.planet;
      if (!pl || pl.dead) {
        this.toAir(0, 0);
        return;
      }
      if (this.idle > 0) {
        this.idle -= dt;
        this.moving = false;
      } else {
        this.pth += ((this.face * this.speed) / pl.r) * dt;
        this.moving = true;
        if (Math.random() < dt * 0.12) this.idle = rand(0.6, 2);
        if (Math.random() < dt * 0.06) this.face *= -1;
      }
      this.placePlanet();
      if (this.moving) this.ph += (dt * this.speed) / (3.2 * this.k);
      return;
    }
    if (this.state === 'climb') {
      const l = this.lad;
      if (!l || l.dead) {
        this.toAir(0, 0);
        return;
      }
      this.x = l.x;
      this.y -= this.speed * 0.9 * dt;
      this.moving = true;
      this.ph += (dt * this.speed) / (2 * this.k);
      this.rot *= 0.8;
      if (this.y <= l.top) {
        this.y = l.top;
        let best = null;
        for (const L of lines) {
          if (!L.done || L.dead || !WALKABLE[L.power]) continue;
          const q = nearestOnLine(L, this.x, l.top, 28);
          if (q && (!best || q.dist < best.q.dist)) best = { L, q };
        }
        if (best) {
          this.state = 'walk';
          this.surf = { L: best.L, d: best.q.d, dir: 1 };
          this.setDirOnLine();
          const p = rawAt(best.L, best.q.d);
          this.x = p.x;
          this.y = p.y;
          this.cool = 2;
        } else {
          this.toAir(this.face * 110, -jumpV(30 * SC));
          this.talk('hup');
        }
      }
      return;
    }
    // walking
    if (this.surf) {
      this.walkLine(dt);
    } else {
      this.walkGround(dt);
    }
    this.pickBean(dt);
    if (this.moving) this.ph += (dt * this.speed) / (3.2 * this.k);
  }
  walkGround(dt) {
    this.y = GY;
    this.rot *= Math.max(0, 1 - dt * 10);
    if (this.eatT > 0) {
      this.eatT -= dt;
      this.moving = false;
      if (this.food && !this.food.dead && Math.random() < dt * 2.2) {
        this.food.bite();
        hearts(this.x, this.y - this.Hh() - 8, 1);
      }
      return;
    }
    if (this.spec.nest && world.nestX !== undefined) {
      let tx = null;
      if (this.carry) tx = world.nestX;
      else {
        const c = nearestLoose(this.x, this.spec.carryKinds, 520);
        if (c) tx = c.b.x;
      }
      if (tx !== null && Math.abs(tx - this.x) > 5) {
        this.face = tx > this.x ? 1 : -1;
        this.idle = 0;
        this.x = clamp(this.x + this.face * this.speed * (this.carry ? 0.75 : 1.4) * dt, 20, W - 20);
        this.moving = true;
        return;
      }
    }
    const food = world.id === 'zoo' && !this.baby ? nearestFruit(this.x) : null;
    if (food) {
      const dx = food.b.x - this.x;
      this.face = dx > 0 ? 1 : -1;
      this.idle = 0;
      if (Math.abs(dx) < this.R() + food.b.r + 4) {
        this.eatT = rand(1.2, 2);
        this.food = food;
        this.moving = false;
        return;
      }
      this.x += this.face * this.speed * 1.8 * dt;
      this.moving = true;
    } else if (this.idle > 0) {
      this.idle -= dt;
      this.moving = false;
    } else {
      this.x += this.face * this.speed * dt;
      this.moving = true;
      if (Math.random() < dt * 0.15) this.idle = rand(0.8, 2.5);
      if (Math.random() < dt * 0.07) this.face *= -1;
    }
    if (this.x < 26) {
      this.x = 26;
      this.face = 1;
    }
    if (this.x > W - 26) {
      this.x = W - 26;
      this.face = -1;
    }
    this.kick();
    if (this.spec.climb && this.cool <= 0 && this.moving)
      for (const l of E)
        if (l instanceof Ladder && !l.dead && Math.abs(l.x - this.x) < 4 && l.top < GY - 30) {
          if (Math.random() < 0.75) {
            this.state = 'climb';
            this.lad = l;
            this.cool = 3;
            return;
          }
          this.cool = 1;
          break;
        }
    if (this.cool <= 0 && this.moving) {
      for (const L of lines) {
        if (!L.done || L.dead || L.ghost || L.y1 < GY - 14 || !WALKABLE[L.power]) continue;
        const q = nearestOnLine(L, this.x + this.face * 4, GY - 3, 9);
        if (!q) continue;
        const a = pointAt(L, q.d).a;
        let dir = Math.cos(a) * this.face >= 0 ? 1 : -1;
        if (q.d < 3) dir = 1;
        if (q.d > L.len - 3) dir = -1;
        if (Math.cos(a) * dir * this.face < -0.1) continue;
        if (Math.sin(a) * dir > 0.05 || Math.abs(Math.sin(a)) > 0.88) continue;
        this.surf = { L, d: q.d, dir };
        this.cool = 2;
        break;
      }
    }
  }
  walkLine(dt) {
    const L = this.surf.L;
    if (L.dead) {
      this.toAir(0, 0);
      return;
    }
    const p = pointAt(L, this.surf.d),
      dx = Math.cos(p.a) * this.surf.dir,
      dy = Math.sin(p.a) * this.surf.dir;
    if (Math.abs(Math.sin(p.a)) > 0.9) {
      this.toAir(dx * 60, dy * 60);
      return;
    }
    const flow = L.power === 'flow';
    if (flow) {
      this.surf.dir = 1;
      this.idle = 0;
    }
    if (this.idle > 0) {
      this.idle -= dt;
      this.moving = false;
    } else {
      this.surf.d += this.surf.dir * this.speed * (flow ? 2.6 : clamp(1 + dy * 0.7, 0.45, 1.8)) * dt;
      this.moving = true;
      if (!flow && Math.random() < dt * 0.08) this.idle = rand(0.6, 1.8);
      if (!flow && Math.random() < dt * 0.025) {
        this.surf.dir *= -1;
      }
    }
    if (this.surf.d < 0 || this.surf.d > L.len) {
      const g = world.phys.g > 0 ? 60 : 0;
      this.toAir(dx * this.speed * 1.4, dy * this.speed * 1.4 - g);
      return;
    }
    const q = pointAt(L, this.surf.d);
    this.x = q.x;
    this.y = q.y;
    if (this.y >= GY - 1 && world.phys.ground) {
      this.surf = null;
      this.y = GY;
      this.cool = 2;
      return;
    }
    if (Math.abs(dx) > 0.2) this.face = dx >= 0 ? 1 : -1;
    const th = Math.atan2(dy, dx),
      tr = clamp(angNorm(this.face > 0 ? th : th - Math.PI), -0.7, 0.7);
    this.rot += (tr - this.rot) * Math.min(1, dt * 10);
    this.kick();
  }
  kick() {
    if (this.kickCd > 0) return;
    const c = this.center();
    for (const e of E)
      if (e instanceof Prop && e.kind === 'ball' && !e.held) {
        const b = e.b;
        if (dist(b.x, b.y, c.x, c.y) < b.r + this.R() + 4) {
          b.vx = this.face * rand(260, 420);
          b.vy = -rand(280, 460);
          this.kickCd = 0.8;
          if (clock - (e.said || -9) > 1.2) {
            e.said = clock;
            sfx.boing();
            say(b.x, b.y - 30, 'boing', e.color);
          }
          break;
        }
      }
  }
  pickBean(dt) {
    if (!this.spec.carry) return;
    const kinds = this.spec.carryKinds || ['bean'];
    if (this.carry && this.spec.nest) {
      if (world.nestX !== undefined && this.state === 'walk' && !this.surf && Math.abs(this.x - world.nestX) < 26) {
        this.carry = 0;
        this.carryItem = null;
        hearts(this.x, this.y - 20, 2);
        this.talk('heart', '#ff5c8a');
        sfx.arp();
        world.onDeliver && world.onDeliver(this);
      }
      return;
    }
    if (this.carry) {
      this.carryT -= dt;
      if (this.carryT <= 0 && this.state === 'walk' && !this.surf) {
        this.carry = 0;
        capOldest(Flower, 40, (f) => !f.vine);
        E.push(
          new Flower(this.x + this.face * 8, {
            kind: pick(['round', 'daisy', 'tulip']),
            hT: rand(26, 60),
            r: rand(7, 10),
            color: pick(PALETTE),
          }),
        );
        this.talk('spark', '#ff5c8a');
        sfx.plip();
      }
      return;
    }
    for (const e of E)
      if (e instanceof Prop && kinds.includes(e.kind) && !e.dead && !e.held && dist(e.b.x, e.b.y, this.x, this.y - 4) < 12 * SC + e.b.r) {
        e.dead = true;
        this.carry = clock;
        this.carryItem = { kind: e.kind, color: e.color, ctype: e.ctype };
        this.carryT = rand(7, 13);
        sfx.plip();
        for (let i = 0; i < 5; i++)
          addP({ x: this.x, y: this.y - 36 * this.k, vx: rand(-60, 60), vy: rand(-90, -30), life: 0.5, size: 2.5, color: '#ffe27a' });
        break;
      }
  }
  bonk(from) {
    if (this.state === 'air' || this.state === 'held') return;
    this.toAir(Math.sign(this.x - from) * 120 || 80, -jumpV(45 * SC));
    this.spin = rand(-6, 6);
    say(this.x, this.y - this.Hh() - 10, 'ouch', '#e0482f');
  }
  hit(x, y) {
    const c = this.center();
    return Math.abs(x - c.x) < Math.max(this.R() * 1.5, 16) && Math.abs(y - c.y) < Math.max(this.Hh() * 0.55, 18);
  }
  tap() {
    const c = this.center(),
      v = this.spec.voice;
    say(c.x, c.y - this.Hh() * 0.6 - 14, this.baby ? 'heart' : Array.isArray(v) ? pick(v) : v, this.spec.ink ? this.accent : INK);
    sfx.boing();
    this.roar = 0.8;
    this.talkT = clock;
    if (this.carry) {
      const it = this.carryItem || { kind: 'bean' };
      this.carry = 0;
      this.carryItem = null;
      const pr = new Prop(it.kind, this.x, this.y - 40 * this.k, { vx: this.face * 140, vy: -jumpV(110 * SC), color: it.color });
      if (it.ctype) pr.ctype = it.ctype;
      E.push(pr);
    }
    if (world.id === 'zoo') hearts(c.x, c.y - this.Hh() * 0.5, 2);
    if (this.state === 'walk') this.toAir(this.face * 60, -jumpV(80 * SC));
    else if (this.state === 'planet') {
      const nx = Math.cos(this.pth),
        ny = Math.sin(this.pth);
      this.toAir(nx * 300 - ny * this.face * 60, ny * 300 + nx * this.face * 60);
      this.spin = this.face * 3;
    } else this.spin += 6;
  }
  hold(p) {
    if (this.state !== 'held') {
      this.surf = null;
      this.planet = null;
    }
    this.state = 'held';
    this.x = p.x;
    this.y = p.y + this.Hh() * 0.5;
    this.rot *= 0.8;
    this.moving = false;
  }
  release(vx, vy) {
    this.state = 'walk';
    this.rot = 0;
    this.toAir(vx, vy);
    this.spin = clamp(vx * 0.005, -9, 9);
  }
  figState() {
    return {
      k: this.k,
      ph: this.ph,
      t: this.t,
      moving: this.moving,
      air: this.state === 'air' || this.state === 'held',
      roar: this.roar > 0,
      accent: this.accent,
      climb: this.state === 'climb',
      carry: !!this.carry,
      carryItem: this.carryItem,
    };
  }
  draw() {
    const s = this.figState();
    let yo = 0,
      rot = this.rot;
    if (this.spec.hop && this.moving) yo = -Math.abs(Math.sin(this.ph)) * 9 * this.k;
    if (this.spec.waddle && this.moving) rot += Math.sin(this.ph) * 0.14;
    if (this.eatT > 0) yo += Math.sin(this.t * 18) * 1.2;
    const f = new Fig(this.k);
    FIG[this.spec.fig](f, s);
    const sc = easeBack(this.pop) * (this.out ? 1 - this.out : 1);
    const ox = Math.sin(rot) * -yo,
      oy = Math.cos(rot) * yo;
    renderFig(ctx, f, this.x + ox, this.y + oy, this.face, rot, sc, 1, this.spec.halo, this.spec.ink);
  }
}
function nearestLoose(x, kinds, maxD) {
  let best = null,
    bd = maxD;
  for (const e of E)
    if (e instanceof Prop && kinds.includes(e.kind) && !e.dead && !e.held && e.b.y + e.b.r > GY - 6 && Math.abs(e.b.vx) < 80) {
      const d = Math.abs(e.b.x - x);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
  return best;
}
function nearestFruit(x) {
  let best = null,
    bd = 460;
  for (const e of E)
    if (e instanceof Prop && e.kind === 'fruit' && !e.dead && !e.held && e.b.y + e.b.r > GY - 4 && Math.abs(e.b.vx) < 60) {
      const d = Math.abs(e.b.x - x);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
  return best;
}
