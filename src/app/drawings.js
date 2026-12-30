// The player's own drawings (kept in localStorage).
import { W, GY } from '../core/screen.js';
import { rand } from '../core/util.js';
import { world } from '../core/state.js';
import { E, alive } from '../sim/entities.js';
import { Doodle } from '../entities/doodle.js';

export let myDrawings = [];
export function setMyDrawings(v) {
  return (myDrawings = v);
}
export function saveDrawings() {
  try {
    localStorage.setItem('yubisaki-drawings', JSON.stringify(myDrawings.map((d) => d.url)));
  } catch (e) {}
}
export function loadDrawings() {
  try {
    const a = JSON.parse(localStorage.getItem('yubisaki-drawings') || '[]');
    if (Array.isArray(a))
      a.slice(-8).forEach((url) => {
        const img = new Image();
        img.src = url;
        myDrawings.push({ url, img });
      });
  } catch (e) {}
}
export function spawnDoodle(img, fresh) {
  const x = rand(W * 0.2, W * 0.8),
    y = world.phys.ground ? -rand(40, 160) : rand(GY * 0.2, GY * 0.7);
  const d = new Doodle(img, x, y, { air: true, pop: fresh ? 0 : 1 });
  if (world.id === 'space') d.spin = rand(-1, 1);
  E.push(d);
  const ds = alive(Doodle);
  for (let i = 0; i < ds.length - 8; i++) ds[i].dead = true;
  return d;
}
export function spawnSavedDoodles() {
  myDrawings.slice(-6).forEach((d) => {
    if (d.img.complete && d.img.naturalWidth) spawnDoodle(d.img);
    else d.img.onload = () => spawnDoodle(d.img);
  });
}
