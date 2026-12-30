// The drawing surfaces.
//  #bg  the painted backdrop: background, paint and line ink. Repainted only where something changed.
//  #cv  everything that moves, redrawn every frame on a transparent canvas on top of it.
export const cv = document.getElementById('cv');
export const back = document.getElementById('bg');
const front = cv.getContext('2d');
/** The context of the front canvas itself, whatever `ctx` is aimed at. */
export const frontCtx = front;
export const backCtx = back.getContext('2d');
/** The surface that drawing code is aimed at: the moving layer, or the backdrop while that is being repainted. */
export let ctx = front;
/** Aims drawing at another surface and returns the one that was in use, so that the caller can put it back. */
export function aim(g) {
  const prev = ctx;
  ctx = g || front;
  return prev;
}
// The world's untouched background picture, kept so that any part of the backdrop can be restored from it.
export const bgc = document.createElement('canvas');
export const bg = bgc.getContext('2d');
