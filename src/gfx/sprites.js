// Small pictures painted once and stamped many times.
// A thing that looks the same from one frame to the next (a flower in bloom, a leaf, a ball) is painted into its own
// little canvas the first time and then stamped with a single drawImage, turned and scaled as needed.
// Pictures that have not been used for a while are thrown away when the store grows past its budget.
// Opening the page with ?nosprite paints everything directly instead, to compare the two.
import { ctx, aim } from '../core/canvas.js';
import { DPR } from '../core/screen.js';
import { flagOn } from '../core/flags.js';

/** Upper limit for all stored pictures together, in bytes of pixels. */
const SPRITE_BUDGET = 48 << 20;
const spriteStore = new Map();
let spriteBytes = 0;
let spriteTick = 0;
let spriteRes = 0;
export const spritesOff = flagOn('nosprite');

/** Pictures are painted finer than the screen so that they stay crisp when turned or placed between pixels. */
const spriteResFor = () => Math.ceil(DPR * 1.5);

/** Call once per frame. */
export function tickSprites() {
  spriteTick++;
  if (spriteRes !== spriteResFor()) {
    // the screen density changed: everything has to be painted again
    spriteStore.clear();
    spriteBytes = 0;
    spriteRes = spriteResFor();
  }
  if (spriteBytes > SPRITE_BUDGET) {
    const oldestFirst = [...spriteStore.entries()].sort((a, b) => a[1].used - b[1].used);
    for (const [key, s] of oldestFirst) {
      if (spriteBytes <= SPRITE_BUDGET * 0.7 || s.used >= spriteTick - 2) break;
      spriteStore.delete(key);
      spriteBytes -= s.size;
    }
  }
}

// Sizes are rounded to steps of about 10%, so that things of nearly the same size can share one picture.
const SIZE_STEP_LOG = Math.log(1.1);
/** The number of the size step that v falls into. */
export const stepOf = (v) => Math.round(Math.log(v) / SIZE_STEP_LOG);
/** The size that step i stands for. */
export const sizeAt = (i) => Math.pow(1.1, i);

/**
 * The picture for `key` (a text, or any object that stands for the thing). `paint()` draws it with the usual drawing
 * code, which is aimed at the picture meanwhile, and must stay inside the box x0,y0 – x1,y1 (px).
 */
export function sprite(key, x0, y0, x1, y1, paint) {
  let s = spriteStore.get(key);
  if (!s) {
    if (!spriteRes) spriteRes = spriteResFor();
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil((x1 - x0) * spriteRes));
    c.height = Math.max(1, Math.ceil((y1 - y0) * spriteRes));
    const g = c.getContext('2d');
    g.scale(spriteRes, spriteRes);
    g.translate(-x0, -y0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const prev = aim(g);
    try {
      paint();
    } finally {
      aim(prev);
    }
    s = { c, x0, y0, w: c.width / spriteRes, h: c.height / spriteRes, size: c.width * c.height * 4, used: spriteTick };
    spriteStore.set(key, s);
    spriteBytes += s.size;
  }
  s.used = spriteTick;
  return s;
}

/** Forgets the picture for `key`. */
export function dropSprite(key) {
  const s = spriteStore.get(key);
  if (!s) return;
  spriteStore.delete(key);
  spriteBytes -= s.size;
}

/** Stamps a picture so that its 0,0 lands on x,y (the current transform and alpha apply). */
export function stamp(g, s, x = 0, y = 0) {
  g.drawImage(s.c, x + s.x0, y + s.y0, s.w, s.h);
}

/**
 * Draws what `paint()` draws: from the stored picture for `key`, which is painted on first use.
 * `paint()` must always draw the same thing for the same key and stay inside the box x0,y0 – x1,y1 (px).
 * While things are being drawn see-through (something is fading), it paints directly instead: a see-through picture
 * would hide the places where its shapes overlap, and the fade would look different from before.
 */
export function picture(key, x0, y0, x1, y1, paint) {
  if (spritesOff || ctx.globalAlpha < 0.999) paint();
  else stamp(ctx, sprite(key, x0, y0, x1, y1, paint));
}
