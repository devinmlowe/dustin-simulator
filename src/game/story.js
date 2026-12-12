import { G, save, saveGame } from '../state.js';
import { BRIEF } from '../data/cast.js';
import { OUTBOX } from '../data/missions.js';

const BRIEF_MAX = 600; // characters: the relay caps a whole request, and the rules matter more than this does

// The story: what the day remembers. Flags are things that happened today,
// thanks are the people who said it, act is how far the day has got. All of it
// lives under save.story, so an old save simply starts with none.

function S() {
  const s = save.story || (save.story = {});
  if (typeof s.act !== 'number') s.act = 0;
  if (!s.flags) s.flags = {};
  if (!s.thanks) s.thanks = {};
  if (!s.early) s.early = {};
  if (!s.mail) s.mail = {};
  if (!s.seen) s.seen = {}; // everybody who has ever said thank you, on any day
  if (!s.last) s.last = {}; // what the day before was like: for the one who remembers
  return s;
}

export const story = {
  get act() { return S().act; },
  /** The day moves on. Anything that changes with the time of day listens on G.hooks.act. */
  setAct(n) {
    const s = S();
    if (s.act === n) return;
    s.act = n;
    saveGame();
    for (const fn of G.hooks.act || []) fn(n);
  },
  /** Story email already read today: { id: 1 }. */
  get mail() { return S().mail; },
  /** Jobs done before their act: { id: 1 } until the act opens and the list catches up. */
  get early() { return S().early; },
  /**
   * Where the day stands, for somebody about to improvise a line: a sentence
   * or two, the general ones first. Trimmed from the end to fit.
   */
  brief(npc) {
    const d = npc.def || {};
    if (d.hr || d.statue || d.entourage) return '';
    const facts = {
      act: this.act, flag: (f) => this.get(f), thanked: (w) => this.thanked(w),
      town: this.get('casino') === 'house' && this.act > (this.get('foldAct') ?? 9),
      // THE THEORY (src/game/evidence.js): open, and not dropped for the day
      theory: { open: !!(S().theory && S().theory.open && !S().theory.dropped), stage: (S().theory && S().theory.stage) || 0 },
      who: npc.id,
    };
    const mine = (who) => who === 'all' || who === npc.id || (who === 'dogs' && !!d.dog) || (who === 'others' && npc.id !== 'diva');
    let out = '';
    for (const [who, when, text] of BRIEF) {
      if (!mine(who) || !when(facts)) continue;
      if (out.length + text.length + 1 > BRIEF_MAX) break;
      out += (out ? ' ' : '') + text;
    }
    // and the email Dustin has sent them today (OUTBOX: `brief`)
    for (const x of OUTBOX) {
      const who = typeof x.who === 'function' ? x.who(facts) : x.who; // (somebody different each time: HR's complaint)
      if (!x.brief || who !== npc.id || !this.get('sent:' + x.id)) continue;
      if (out.length + x.brief.length + 1 > BRIEF_MAX) break;
      out += (out ? ' ' : '') + x.brief;
    }
    return out;
  },

  /** The five who can notice. */
  everyone: ['kyle', 'marge', 'lou', 'ghost', 'dogs'],
  /** Has this one ever said thank you, today or on a day before it? */
  seen(who) { return !!(S().seen[who] || S().thanks[who]); },
  /** All five have, over however many days it took, and the ending for that has not been had yet. */
  seenAll() { return !S().seenDone && this.everyone.every((w) => this.seen(w)); },
  /** That ending has been had. The day goes on repeating; the ordinary endings come back. */
  seenDone() { S().seenDone = 1; saveGame(); },
  get last() { return S().last; },
  /**
   * The Cosmic Landfill (src/game/theory.js, src/game/evidence.js): { stage, end, open, evidence, dropped, ... }.
   * Everything carries over from day to day but `end`, how the presentation went today, `dropped`, and `archived`.
   */
  get theory() { const s = S(); return s.theory || (s.theory = { stage: 0 }); },

  /**
   * The same day, again. The day's own flags and thank-yous go; who has ever
   * said thank you stays, and so does a little of what yesterday was like.
   */
  newDay() {
    const s = S();
    for (const w of Object.keys(s.thanks)) s.seen[w] = 1;
    s.last = { fog: s.flags.fog || null, casino: s.flags.casino || null, night: !!s.thanks.ghost, stop: !!s.seenDone };
    s.act = 0;
    s.flags = {};
    s.thanks = {};
    s.early = {};
    s.mail = {};
    s.last.theory = (s.theory && s.theory.end) || null; // the ghost light's first line remembers it
    if (s.theory) { delete s.theory.end; delete s.theory.dropped; delete s.theory.archived; }
    saveGame();
    for (const fn of G.hooks.act || []) fn(0);
  },
  has: (flag) => !!S().flags[flag],
  get: (flag) => S().flags[flag],
  /** Something happened. `value` for a flag with more than one way to go. */
  set(flag, value = 1) {
    const f = S().flags;
    if (f[flag] === value) return;
    f[flag] = value;
    saveGame();
  },
  /** Today's flags whose names start with `prefix`, in the order they were first set. */
  keys: (prefix) => Object.keys(S().flags).filter((k) => k.startsWith(prefix)),
  clear(flag) {
    const f = S().flags;
    if (!(flag in f)) return;
    delete f[flag];
    saveGame();
  },
  /** He complained to HR about them, and has not owned up: no thank-you today (OUTBOX `hr`). */
  complained: (who) => ['stands', 'told'].includes(S().flags['hrNamed:' + who]),
  /** Somebody noticed. */
  thank(who) {
    const t = S().thanks;
    if (t[who] || this.complained(who)) return false;
    t[who] = 1;
    saveGame();
    return true;
  },
  thanked: (who) => !!S().thanks[who],
  thanks: () => Object.keys(S().thanks),
};
