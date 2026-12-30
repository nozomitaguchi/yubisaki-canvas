// Where a later line crosses the moving decoration of an earlier one.
// Line ink lives on the backdrop, but the decoration of a power line (zigzag, arrows, sparks) moves every frame and is
// drawn on the front canvas, which lies on top of all ink. Where a later line crosses, its ink has to cover that
// decoration, as it did when everything was drawn in order on one canvas. So, in drawing order:
//   1. before a line's own decoration is drawn, the line's ink is painted onto the moving things drawn so far
//      (only onto them: 'source-atop' leaves empty parts of the front canvas empty);
//   2. after its decoration is drawn, the places it touches are remembered for the lines that follow.
// The ink comes from the world's own drawLine, kept as small square pictures ("tiles") that are only made where a
// crossing really happens and only made again when the line changes.
import { ctx, cv, aim } from '../core/canvas.js';
import { DPR } from '../core/screen.js';
import { world } from '../core/state.js';

/** Tile size in device pixels. Tiles sit on whole device pixels, so their ink matches the backdrop's exactly. */
const INK_TILE = 64;
/**
 * Each grid cell is divided into 4 × 4 squares of this size, one bit each, to tell where in the cell something is.
 * Ink is only painted over the squares where the ink and a moving thing really meet.
 */
const INK_SQUARE = 16;
/** How far (px) a power decoration reaches from the middle of its line. */
const DECO_REACH = 7;
/** How far (px) line ink reaches from the middle of its line, unless the world says otherwise (`inkReach`). */
const INK_REACH = 9;
/** No more tiles than this are kept (16 KB each). Past it, new crossings are left as they are until old lines fade. */
const INK_MAX_TILES = 1600;

let xCols = 0;
let xRows = 0;
/** Per grid cell: the number of the last frame in which something moving was drawn there… */
let xSeenAt = new Uint32Array(0);
/** …and in which of its squares (only valid for that frame). */
let xSeenBits = new Uint16Array(0);
/** Per grid cell: scratch marks and squares used while listing the cells of one line. */
let xScratch = new Uint32Array(0);
let xScratchBits = new Uint16Array(0);
/** For the four bits of a row or column of squares: the lowest and the highest one that is set. */
const X_LOW = [0, 0, 1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2, 0, 1, 0];
const X_HIGH = [0, 0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3];
let xFrame = 0;
let xSerial = 0;
let xEpoch = 1;
let xAny = false;
let xTileCount = 0;
const xPool = [];

let xOff = false;
/**
 * Switches the whole repair off or on. Without it the decoration of an earlier line shows on top of a later line
 * where the two cross: a few pixels that are hard to spot, for a good part of the frame's cost where many lines
 * tangle. app/pace.js gives it up on a device that cannot keep up.
 */
export function setCrossings(on) {
  xOff = !on;
}

/** Everything known about tiles is out of date (new canvas size or pixel density). */
export function resetCrossings() {
  xEpoch++;
  xCols = Math.ceil(cv.width / INK_TILE);
  xRows = Math.ceil(cv.height / INK_TILE);
  const n = Math.max(1, xCols * xRows);
  if (xSeenAt.length !== n) {
    xSeenAt = new Uint32Array(n);
    xSeenBits = new Uint16Array(n);
    xScratch = new Uint32Array(n);
    xScratchBits = new Uint16Array(n);
  } else xSeenAt.fill(0);
  xTileCount = 0;
  xPool.length = 0;
}

/** Call at the start of a frame, before anything is drawn on the front canvas. */
export function beginCrossings() {
  if (xCols !== Math.ceil(cv.width / INK_TILE) || xRows !== Math.ceil(cv.height / INK_TILE)) resetCrossings();
  xFrame++;
  xAny = false;
}

/** Marks the squares that the box x0,y0 – x1,y1 (px) touches: calls mark(cell, bits) for every cell it reaches. */
function squaresIn(x0, y0, x1, y1, mark) {
  const k = DPR / INK_SQUARE,
    sx0 = Math.max(0, Math.floor(x0 * k)),
    sx1 = Math.min(xCols * 4 - 1, Math.floor(x1 * k)),
    sy0 = Math.max(0, Math.floor(y0 * k)),
    sy1 = Math.min(xRows * 4 - 1, Math.floor(y1 * k));
  for (let sy = sy0; sy <= sy1; sy++) {
    const row = (sy >> 2) * xCols,
      shift = (sy & 3) << 2;
    for (let sx = sx0; sx <= sx1; sx++) mark(row + (sx >> 2), 1 << (shift + (sx & 3)));
  }
}

let xOut = null;
function noteSquare(c, bits) {
  if (xScratch[c] !== xSerial) {
    xScratch[c] = xSerial;
    xScratchBits[c] = 0;
    xOut.push(c);
  }
  xScratchBits[c] |= bits;
}

/** Lists the grid cells within `reach` px of line L into `out`, and the squares touched in each into `bits`. */
function cellsAlong(L, reach, out, bits) {
  const P = L.pts;
  xSerial++;
  out.length = 0;
  xOut = out;
  let px = P[0].x,
    py = P[0].y;
  for (let i = 0; i < P.length; i++) {
    const qx = P[i].x,
      qy = P[i].y,
      d = Math.hypot(qx - px, qy - py),
      n = Math.max(1, Math.ceil(d / 12)),
      r = reach + d / n / 2;
    for (let s = 1; s <= n; s++) {
      const x = px + ((qx - px) * s) / n,
        y = py + ((qy - py) * s) / n;
      squaresIn(x - r, y - r, x + r, y + r, noteSquare);
    }
    px = qx;
    py = qy;
  }
  bits.length = out.length;
  for (let i = 0; i < out.length; i++) bits[i] = xScratchBits[out[i]];
}

/** Lists every grid cell that touches the bounding box of line L into `out`, with all of its squares. */
function cellsInBox(L, reach, out, bits) {
  const k = DPR / INK_TILE,
    cx0 = Math.max(0, Math.floor((L.x0 - reach) * k)),
    cx1 = Math.min(xCols - 1, Math.floor((L.x1 + reach) * k)),
    cy0 = Math.max(0, Math.floor((L.y0 - reach) * k)),
    cy1 = Math.min(xRows - 1, Math.floor((L.y1 + reach) * k));
  out.length = 0;
  bits.length = 0;
  for (let cy = cy0; cy <= cy1; cy++)
    for (let cx = cx0; cx <= cx1; cx++) {
      out.push(cy * xCols + cx);
      bits.push(0xffff);
    }
}

/** The line's notes: which cells its ink and its decoration touch, and the ink tiles made so far. */
function crossingNotes(L) {
  let n = L._x;
  if (!n) n = L._x = { epoch: 0, v: -1, n: -1, ink: [], inkBits: [], deco: [], decoBits: [], tiles: null };
  const v = L._rv | 0,
    len = L.pts.length;
  if (n.epoch !== xEpoch || n.v !== v || n.n !== len) {
    if (n.epoch !== xEpoch) n.tiles = null; // tiles from another canvas size are simply forgotten
    n.epoch = xEpoch;
    n.v = v;
    n.n = len;
    const reach = world.inkReach ?? INK_REACH;
    if (world.inkFillsBox && world.inkFillsBox(L)) cellsInBox(L, reach, n.ink, n.inkBits);
    else cellsAlong(L, reach, n.ink, n.inkBits);
    cellsAlong(L, DECO_REACH, n.deco, n.decoBits);
  }
  return n;
}

function seen(c, bits) {
  if (xSeenAt[c] !== xFrame) {
    xSeenAt[c] = xFrame;
    xSeenBits[c] = bits;
  } else xSeenBits[c] |= bits;
}

/** Something that moves was just drawn at x,y (radius r) and belongs underneath the ink of the lines drawn after it. */
export function movingAt(x, y, r) {
  if (xOff) return;
  squaresIn(x - r, y - r, x + r, y + r, seen);
  xAny = true;
}

/** The decoration of line L was just drawn. */
export function movingAlong(L) {
  if (xOff) return;
  const n = crossingNotes(L),
    cells = n.deco,
    bits = n.decoBits;
  for (let i = 0; i < cells.length; i++) seen(cells[i], bits[i]);
  xAny = true;
}

/** The ink of line L itself was just drawn on the front canvas (a line whose look changes every frame). */
export function movingInk(L) {
  if (xOff) return;
  const n = crossingNotes(L),
    cells = n.ink,
    bits = n.inkBits;
  for (let i = 0; i < cells.length; i++) seen(cells[i], bits[i]);
  xAny = true;
}

function inkTile(L, notes, cell) {
  const tiles = notes.tiles || (notes.tiles = new Map());
  let t = tiles.get(cell);
  if (t) return t;
  if (xTileCount >= INK_MAX_TILES) return null;
  t = xPool.pop();
  if (!t) {
    t = document.createElement('canvas');
    t.width = t.height = INK_TILE;
  }
  const g = t.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, INK_TILE, INK_TILE);
  g.save();
  g.setTransform(DPR, 0, 0, DPR, -(cell % xCols) * INK_TILE, -Math.floor(cell / xCols) * INK_TILE);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const prev = aim(g);
  try {
    world.drawLine(L, 1);
  } finally {
    aim(prev);
    g.restore();
  }
  tiles.set(cell, t);
  xTileCount++;
  return t;
}

/**
 * Paints the ink of line L (shown at strength a) onto the moving things drawn so far this frame, and nowhere else.
 * Call it for every line, in drawing order, just before the line's own decoration.
 */
export function coverWithInk(L, a) {
  if (!xAny) return;
  const notes = crossingNotes(L),
    cells = notes.ink,
    bits = notes.inkBits;
  let open = false;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (xSeenAt[c] !== xFrame) continue;
    // the squares of this cell where the ink and something moving both are
    const m = xSeenBits[c] & bits[i];
    if (!m) continue;
    const t = inkTile(L, notes, c);
    if (!t) continue;
    if (!open) {
      open = true;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = a;
    }
    t._at = xFrame;
    // only the smallest box around those squares is painted
    const cols = (m | (m >> 4) | (m >> 8) | (m >> 12)) & 15,
      rows = (m & 15 ? 1 : 0) | (m & 0xf0 ? 2 : 0) | (m & 0xf00 ? 4 : 0) | (m & 0xf000 ? 8 : 0),
      sx = X_LOW[cols] * INK_SQUARE,
      sy = X_LOW[rows] * INK_SQUARE,
      sw = (X_HIGH[cols] + 1) * INK_SQUARE - sx,
      sh = (X_HIGH[rows] + 1) * INK_SQUARE - sy;
    ctx.drawImage(t, sx, sy, sw, sh, (c % xCols) * INK_TILE + sx, Math.floor(c / xCols) * INK_TILE + sy, sw, sh);
  }
  if (open) ctx.restore();
}

/**
 * Line L looks different now (inside the given box in px, or everywhere when no box is given): its tiles there are
 * thrown away and will be made again when they are next needed. Also call it when the line is gone.
 */
export function forgetInk(L, x0, y0, x1, y1) {
  const notes = L._x;
  if (!notes || !notes.tiles || notes.epoch !== xEpoch) return;
  const k = DPR / INK_TILE,
    all = x0 === undefined;
  for (const [cell, t] of notes.tiles) {
    if (!all) {
      const cx = cell % xCols,
        cy = Math.floor(cell / xCols);
      if (cx + 1 <= x0 * k || cx >= x1 * k || cy + 1 <= y0 * k || cy >= y1 * k) continue;
    }
    notes.tiles.delete(cell);
    xTileCount--;
    if (xPool.length < 256) xPool.push(t);
  }
}

/** Throws away the tiles of line L that no crossing has needed for a while. */
export function pruneInk(L) {
  const notes = L._x;
  if (!notes || !notes.tiles || notes.epoch !== xEpoch) return;
  for (const [cell, t] of notes.tiles)
    if (xFrame - (t._at | 0) > 240) {
      notes.tiles.delete(cell);
      xTileCount--;
      if (xPool.length < 256) xPool.push(t);
    }
}
