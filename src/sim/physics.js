// Bodies falling, bouncing and colliding with lines, ground, planets.
import { W, GY } from '../core/screen.js';
import { clock } from '../core/clock.js';
import { rand, pick, clamp } from '../core/util.js';
import { world } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { addP } from './particles.js';
import { CELL, grid, gridDirty, setGq, gq, gk, rebuildGrid } from './lines.js';

export const wind = { x: 0 };
export let statics = [];
export function setStatics(v) {
  return (statics = v);
}
export let planets = [];
export function setPlanets(v) {
  return (planets = v);
}
function reflect(b, nx, ny, bounce, fric) {
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + bounce) * vn * nx;
    b.vy -= (1 + bounce) * vn * ny;
    const tx = -ny,
      ty = nx,
      vt = b.vx * tx + b.vy * ty;
    b.vx -= vt * tx * fric;
    b.vy -= vt * ty * fric;
    if (-vn > 260 && b.sound) sfx.thud(-vn / 900);
  }
}
function collide(b) {
  const ph = world.phys;
  let hit = null;
  if (ph.ground && b.y + b.r > GY) {
    b.y = GY - b.r;
    reflect(b, 0, -1, b.bounce, b.fric);
    if (Math.abs(b.vy) < 30) b.vy = 0;
    hit = { nx: 0, ny: -1, ground: true };
  }
  if (b.x < b.r) {
    b.x = b.r;
    if (b.vx < 0) b.vx = -b.vx * 0.6;
  }
  if (b.x > W - b.r) {
    b.x = W - b.r;
    if (b.vx > 0) b.vx = -b.vx * 0.6;
  }
  if (ph.box) {
    if (b.y < b.r + 4) {
      b.y = b.r + 4;
      if (b.vy < 0) b.vy = -b.vy * 0.8;
    }
    if (b.y > GY - b.r) {
      b.y = GY - b.r;
      if (b.vy > 0) b.vy = -b.vy * 0.8;
    }
  }
  const R = b.r + 3;
  if (gridDirty) rebuildGrid();
  setGq(gq + 1);
  const cx0 = Math.floor((b.x - R) / CELL),
    cx1 = Math.floor((b.x + R) / CELL),
    cy0 = Math.floor((b.y - R) / CELL),
    cy1 = Math.floor((b.y + R) / CELL);
  for (let gx = cx0; gx <= cx1; gx++)
    for (let gy = cy0; gy <= cy1; gy++) {
      const arr = grid.get(gk(gx, gy));
      if (!arr) continue;
      for (const e of arr) {
        if (e.q === gq) continue;
        e.q = gq;
        const L = e.L;
        if (L.dead || L.ghost) continue;
        const a = L.pts[e.i - 1],
          c = L.pts[e.i];
        if (!a || !c) continue;
        const ex = c.x - a.x,
          ey = c.y - a.y,
          l2 = ex * ex + ey * ey || 1,
          t = clamp(((b.x - a.x) * ex + (b.y - a.y) * ey) / l2, 0, 1);
        const px = a.x + ex * t,
          py = a.y + ey * t,
          dx = b.x - px,
          dy = b.y - py,
          d = Math.hypot(dx, dy);
        if (d < R) {
          let nx, ny;
          if (d > 1e-4) {
            nx = dx / d;
            ny = dy / d;
          } else {
            const l = Math.sqrt(l2);
            nx = -ey / l;
            ny = ex / l;
          }
          b.x = px + nx * R;
          b.y = py + ny * R;
          const pw = L.power,
            vIn = -(b.vx * nx + b.vy * ny);
          reflect(b, nx, ny, pw === 'bounce' ? Math.max(b.bounce, 0.9) : b.bounce, pw === 'slide' || world.slippery ? 0 : b.fric);
          if (world.onLineHit && vIn > 70 && clock - (L.lastHit || 0) > 0.07) {
            L.lastHit = clock;
            world.onLineHit(L, px, py, vIn, b);
          }
          if (pw === 'bounce') {
            const vn = b.vx * nx + b.vy * ny,
              need = 520;
            if (vn < need) {
              b.vx += nx * (need - vn);
              b.vy += ny * (need - vn);
              if (b.sound || b.walker) {
                sfx.boing();
                addP({ kind: 'ring', x: px, y: py, life: 0.3, size: 6, color: '#f2b705' });
              }
            }
          } else if (pw === 'flow') {
            const l = Math.sqrt(l2),
              tx = ex / l,
              ty = ey / l,
              vt = b.vx * tx + b.vy * ty;
            if (vt < 200) {
              b.vx += tx * (200 - vt) * 0.3;
              b.vy += ty * (200 - vt) * 0.3;
            }
          } else if (pw === 'zap') {
            if (Math.random() < 0.35) {
              b.vx += nx * 280;
              b.vy += ny * 280 - 100;
              for (let k = 0; k < 4; k++)
                addP({
                  x: px,
                  y: py,
                  vx: rand(-160, 160),
                  vy: rand(-200, -40),
                  life: 0.35,
                  size: 2.5,
                  color: pick(['#fff5a0', '#ffb347', '#ffffff']),
                });
            }
          } else if (pw === 'float') {
            b.floatT = 2;
          }
          if (!hit || ny < hit.ny) hit = { nx, ny, L };
        }
      }
    }
  for (const st of statics) {
    const dx = b.x - st.x,
      dy = b.y - st.y,
      d = Math.hypot(dx, dy) || 1,
      R2 = b.r + st.r;
    if (d < R2) {
      const nx = dx / d,
        ny = dy / d,
        vIn = -(b.vx * nx + b.vy * ny);
      b.x = st.x + nx * R2;
      b.y = st.y + ny * R2;
      reflect(b, nx, ny, st.bounce ?? 0.6, 0.02);
      if (vIn > 60 && st.onHit) st.onHit(b, vIn);
      if (!hit) hit = { nx, ny, st };
    }
  }
  if (ph.planets)
    for (const pl of planets) {
      const dx = b.x - pl.x,
        dy = b.y - pl.y,
        d = Math.hypot(dx, dy) || 1,
        R2 = b.r + pl.r;
      if (d < R2) {
        const nx = dx / d,
          ny = dy / d;
        b.x = pl.x + nx * R2;
        b.y = pl.y + ny * R2;
        reflect(b, nx, ny, b.bounce, b.fric);
        hit = { nx, ny, planet: pl };
      }
    }
  return hit;
}
export function physStep(b, dt) {
  const ph = world.phys;
  let ax = wind.x * (b.windK ?? 0.3),
    ay = ph.g * (b.gs ?? 1);
  if (b.floatT > 0) {
    b.floatT -= dt;
    if (ph.g > 0) ay = -ph.g * 0.14;
  }
  if (ph.planets)
    for (const pl of planets) {
      const dx = pl.x - b.x,
        dy = pl.y - b.y,
        d2 = dx * dx + dy * dy,
        d = Math.sqrt(d2) || 1,
        a = pl.GM / Math.max(d2, pl.r * pl.r);
      ax += (dx / d) * a;
      ay += (dy / d) * a;
    }
  b.vx += ax * dt;
  b.vy += ay * dt;
  const dr = ph.drag + (b.drag || 0);
  if (dr) {
    const k = Math.max(0, 1 - dr * dt);
    b.vx *= k;
    b.vy *= k;
  }
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > 1800) {
    b.vx *= 1800 / sp;
    b.vy *= 1800 / sp;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  return collide(b);
}
export const jumpV = (h) => Math.sqrt(2 * Math.max(world.phys.g, 500) * h);
export const LAND = { g: 1300, drag: 0.02, ground: true };
