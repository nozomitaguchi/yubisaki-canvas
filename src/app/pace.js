// Keeping pace on a device that is too slow.
// What a frame costs most is pixels, and a large, dense screen has eight million of them. When frames keep coming
// late, the canvases are given fewer pixels (QUALITY 0.75, then 0.5): the picture gets a little softer and the
// movement stays smooth. On a device that keeps up nothing ever happens.
//  - A step is only kept if it helps. A screen that itself shows 30 pictures a second looks just like a slow device
//    from in here, so after a step the frames are timed again. If they did not get clearly shorter, either the step
//    does not help or there is simply more to draw than a moment ago: the step is taken back and the finer picture
//    timed once more, which tells the two apart. A step that really does not help is left alone for a good while.
//  - A new world (or the reset button) starts with little on the screen, so the finer picture gets another try.
//  - ?sharp (or #sharp) in the address switches all of this off.
import { setQUALITY } from '../core/screen.js';
import { flagOn, whenFlagsChange } from '../core/flags.js';
import { setCrossings } from '../gfx/crossings.js';
import { regrain } from './layout.js';

export const PACE_STEPS = [1, 0.75, 0.5];
/** Frames that mostly take longer than this (about 42 a second) count as not keeping up. */
const PACE_SLOW_MS = 24;
/** How long frames are watched before anything is decided. */
const PACE_WATCH_MS = 1500;
/** After a change the pictures have to be painted again; frames are not watched for this long. */
const PACE_SETTLE_MS = 2500;
/** A step down is kept if it made frames at least this much shorter. */
const PACE_HELPED = 0.85;
/** A gap this long is a pause (another tab, the system), not a slow frame. */
const PACE_PAUSE_MS = 250;
/** After a step that did not help, nothing is tried for this long; twice as long each further time, up to the cap. */
const PACE_HOLD_MS = 60000;
const PACE_HOLD_MAX_MS = 600000;

/**
 * The decisions on their own, so that they can be tested with made-up frame times.
 * `apply(quality)` is called whenever the quality should change. Feed `frame(t, dt)` every frame (ms).
 */
export function makePace(apply) {
  let level = 0;
  const seen = [];
  let seenMs = 0;
  let quietUntil = 0;
  // the usual frame time before the last step down, while that step is still on trial
  let before = 0;
  // the usual frame time at the coarser picture, while a step that did not seem to help is taken back and checked
  let after = 0;
  let holdUntil = 0;
  let fails = 0;
  // how often a new world may still try the finer picture again; a try that holds gives its turn back
  let retries = 2;
  let retrying = false;
  const set = (n, t) => {
    level = n;
    quietUntil = t + PACE_SETTLE_MS;
    seen.length = 0;
    seenMs = 0;
    apply(PACE_STEPS[n]);
  };
  return {
    get level() {
      return level;
    },
    frame(t, dt) {
      if (dt > PACE_PAUSE_MS || t < quietUntil) {
        seen.length = 0;
        seenMs = 0;
        return;
      }
      seen.push(dt);
      seenMs += dt;
      if (seenMs < PACE_WATCH_MS) return;
      // the middle value: one long hitch among quick frames is not slowness
      const usual = seen.sort((a, b) => a - b)[seen.length >> 1];
      seen.length = 0;
      seenMs = 0;
      if (before) {
        const helped = usual <= before * PACE_HELPED;
        before = 0;
        if (!helped) {
          // not clearly shorter: go back up and time the finer picture again before deciding
          after = usual;
          set(level - 1, t);
          return;
        }
      } else if (after) {
        const helped = after <= usual * PACE_HELPED;
        after = 0;
        if (helped) {
          // the finer picture is clearly slower now than the coarser one was: there was just more to draw, and the
          // step had helped after all
          retrying = false;
          set(level + 1, t);
          return;
        }
        // the screen itself is this slow, or something else is: leave it for a good while
        holdUntil = t + Math.min(PACE_HOLD_MAX_MS, PACE_HOLD_MS * 2 ** fails++);
        return;
      }
      if (usual > PACE_SLOW_MS && level < PACE_STEPS.length - 1 && t >= holdUntil) {
        before = usual;
        retrying = false;
        set(level + 1, t);
      }
    },
    newWorld(t) {
      if (retrying) retries = Math.min(2, retries + 1);
      retrying = false;
      // with the screen emptied, timings from before and after cannot be compared: what was being checked is dropped
      after = 0;
      if (before) {
        // a step down was still on trial: any step would look as if it had helped now, so it is taken back and left
        // to be judged another time
        before = 0;
        set(level - 1, t);
      } else if (level > 0 && retries > 0) {
        retries--;
        retrying = true;
        set(level - 1, t);
      }
    },
    /** Back to the finest picture, with everything that was learned forgotten. */
    reset(t) {
      before = 0;
      after = 0;
      holdUntil = 0;
      fails = 0;
      retries = 2;
      retrying = false;
      if (level > 0) set(0, t);
    },
  };
}

const pace = makePace((q) => {
  setQUALITY(q);
  // a device that is struggling also gives up the repair of line crossings, which nobody will miss
  setCrossings(q >= 1);
  regrain();
});
// (under ?debug, where tests replay recorded play, it only runs when ?pace asks for it)
const paceUnwanted = () => flagOn('sharp') || (flagOn('debug') && !flagOn('pace'));
let paceOff = paceUnwanted();
whenFlagsChange(() => {
  paceOff = paceUnwanted();
  if (paceOff) pace.reset(performance.now());
});
/** 0 when the picture is as fine as the screen, 1 or 2 when it has been made coarser. */
export const paceLevel = () => pace.level;
/** Call at the start of every frame, before anything is drawn, with the frame's time and the time since the last one (ms). */
export function paceFrame(t, dt) {
  if (!paceOff) pace.frame(t, dt);
}
/** Call when the world is about to be set up afresh. */
export function paceNewWorld() {
  if (!paceOff) pace.newWorld(performance.now());
}
