// Test hook: with ?debug in the address, the replay test can read the state of the simulation.
import { W, H, DPR, GY, SC, UI_TOP } from './core/screen.js';
import { flagOn } from './core/flags.js';
import { clock } from './core/clock.js';
import { worldId, world, tool, color, seeding } from './core/state.js';
import { muted, demoQuiet, lastBonk } from './core/audio.js';
import { P } from './sim/particles.js';
import { lines } from './sim/lines.js';
import { wind, statics, planets } from './sim/physics.js';
import { S } from './sim/splash.js';
import { E } from './sim/entities.js';
import { bubT, togetherT, lastParty } from './sim/party.js';
import { volc } from './worlds/dino.js';
import { seaweed } from './worlds/sea.js';
import { spaceStars } from './worlds/space.js';
import { kz } from './worlds/kazu.js';
import { clk } from './worlds/clock.js';
import { myDrawings } from './app/drawings.js';
import { eraseSnd } from './input/eraser.js';
import { active } from './input/pointer.js';
import { demo, demoAt, demoEnd, lastUser, userTouched } from './ui/demo.js';
import { backdropStats } from './gfx/backdrop.js';
import { makePace, paceLevel } from './app/pace.js';
import { setQUALITY } from './core/screen.js';
import { regrain } from './app/layout.js';
import { setCrossings } from './gfx/crossings.js';

if (flagOn('debug')) {
  window.__dbg = {
    get E() {
      return E;
    },
    get lines() {
      return lines;
    },
    get S() {
      return S;
    },
    get P() {
      return P;
    },
    get g() {
      return {
        W,
        H,
        GY,
        SC,
        DPR,
        clock,
        worldId,
        tool,
        color,
        windX: wind.x,
        UI_TOP,
        bubT,
        togetherT,
        lastParty,
        demoAt,
        demoEnd,
        demoQuiet,
        lastUser,
        muted,
        seeding,
        eraseSnd,
        lastBonk,
        volcX: volc.x,
        volcY: volc.y,
        nStatics: statics.length,
        nPlanets: planets.length,
        nSeaweed: seaweed.length,
        nStars: spaceStars.length,
        nDrawings: myDrawings.length,
        nestX: world.nestX,
      };
    },
    kz,
    clk,
    active,
    get demo() {
      return demo;
    },
    userTouched,
    backdropStats,
    makePace,
    paceLevel,
    setQuality(q) {
      setQUALITY(q);
      setCrossings(q >= 1);
      regrain();
    },
  };
}
