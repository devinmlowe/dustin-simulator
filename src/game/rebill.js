// THE THEORY's marquee (src/game/evidence.js). From stage 3, the next time
// Dustin goes into the theatre and comes back out, the headliner's name on the
// marquee is a different one from the list, for the rest of the day. She is
// whoever it says she is, as always: the star herself, her guards' lines, the
// job on the list and the ending cards all say the new name, and nobody
// remarks on it. It is evidence (`marquee`), written once; the next morning
// the bill is the one the game loaded with.
//
// Her name is baked into the cast's strings when the game loads (src/data/cast.js
// reads BILL), so changing it is a walk over those strings: every "Lyza X",
// "Ms. X" and "LYZA X" becomes the new one.

import { G } from '../state.js';
import { BILL, FIRST, LASTS } from '../data/marquee.js';
import * as CAST from '../data/cast.js';
import { TASKS } from './rules.js';
import { story } from './story.js';
import { inRect } from '../world/map.js';

const THEATRE = [-20, -30, 20, 20]; // the building, wall to wall
const ROOF = 4.4; // above this, on top of it: neither in nor out

/** Every string in a tree of plain objects and arrays, with `swap` done to it. */
function walk(o, swap, seen) {
  if (!o || typeof o !== 'object' || seen.has(o)) return;
  const proto = Object.getPrototypeOf(o);
  if (proto !== Object.prototype && proto !== Array.prototype && proto !== null) return;
  seen.add(o);
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === 'string') { const w = swap(v); if (w !== v) o[k] = w; }
    else if (v && typeof v === 'object') walk(v, swap, seen);
  }
}

export const rebill = {
  orig: BILL.last, went: false,

  /** Her name is `last` now, everywhere it is written. */
  set(last) {
    const old = BILL.last;
    if (!last || last === old) return;
    const pairs = [[`${FIRST} ${old}`, `${FIRST} ${last}`], [`Ms. ${old}`, `Ms. ${last}`], [`${FIRST} ${old}`.toUpperCase(), `${FIRST} ${last}`.toUpperCase()]];
    const swap = (s) => pairs.reduce((a, [f, t]) => (a.includes(f) ? a.split(f).join(t) : a), s);
    const seen = new WeakSet();
    for (const k of Object.keys(CAST)) walk(CAST[k], swap, seen);
    walk(TASKS, swap, seen);
    BILL.last = last;
    BILL.star = `${FIRST} ${last}`;
    BILL.lines = [BILL.lines[0], swap(BILL.lines[1])];
    if (G.diva) G.diva.name = BILL.star;
    if (G.casino) G.casino.refresh(); // the sign itself
    if (G.errands) G.errands.refresh();
  },

  /** Every frame of play: in, and out again. */
  update() {
    const ev = G.evidence;
    if (!ev || !ev.thin() || story.has('rebilled')) { this.went = false; return; }
    const p = G.player.pos, inside = inRect(THEATRE, p.x, p.z);
    if (inside && p.y < ROOF) this.went = true;
    else if (!inside && this.went) this.swap();
  },

  /** Out again: somebody else is on the marquee. */
  swap() {
    this.went = false;
    const s = story.theory, old = BILL.star, others = LASTS.filter((l) => l !== BILL.last);
    const last = others[(Math.random() * others.length) | 0];
    this.set(last);
    story.set('rebilled', last);
    if (!(s.evidence || []).includes('marquee')) s.marquee = [old, BILL.star];
    G.evidence.found('marquee');
  },

  /** A new day: the bill the game loaded with. */
  newDay() {
    this.went = false;
    this.set(this.orig);
  },
};
