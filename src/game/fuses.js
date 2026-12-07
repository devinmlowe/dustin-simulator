import { G, save, saveGame } from '../state.js';
import { IMPORTANT, FUSE } from '../data/missions.js';
import { story } from './story.js';
import { addRage } from './rules.js';
import { errands } from './errands.js';
import { begin, closeDialog, dialogOpen, show, dustinThen, npcThen } from './dialogue.js';

// Fuses: email that wants an answer and does not get one comes back.
//
// An important email that has been offered and ignored is a thread, and a
// thread burns. There is no clock, so it burns on what Dustin does: every time
// he walks out of his office, one notch on each; every time an act opens, a
// whole step on each. A thread has its own notches per step (`fuse`, 1 to 3),
// and three steps:
//
//   1  a follow-up, at the front of the queue. The one warning.
//   2  the sender comes to find him, when they can. Answer it there (it
//      closes, and costs more than replying would have) or brush them off,
//      which is step 3 at once. It goes on burning while they look for him.
//   3  whatever happens: `consequence` if the thread has one, or the rule in
//      spend(). The thread closes.
//
// Replying at the computer (office.triage) closes a thread at any step.
// Which step comes next, and which consequence, follow from the day and never
// from chance (only the size of a reply all's pile is rolled, as the inbox's
// own is). Nothing on screen says how far along a thread is.
//
//   flags  imp:<id>   the email: open (burning) | replied | all | met (answered
//                     in person) | od | hr | everyone | spent (its consequence)
//                     | read (a thread to read, read to the end: outbox.js)
//                     | fwd (forwarded to Other Dustin: outbox.js)
//                     | closed (by another system)
//          fuse:<id>  { step, notch, mail: what a thread made during the day
//                     is, so it survives a reload }
//          odAnswered whose email Other Dustin answered first (the ending card)
//          dark:<id>  archived with the big red key (office.archive) while it
//                     still wanted an answer. It burns on, where he cannot see
//                     it: not in the queue, not in burning() or on the monitor.
//                     It skips its follow-up, so the next he hears is the visit.
//
// While the Out of Office sign is up (flag `ooo`, office.js) nothing new
// arrives: a thread made then waits behind the sign, and so does the pile
// from a sender's reply all. The fuses themselves go on burning.
//
// For other systems: create(def), close(id), step(id), burning(), and `closed`
// to hear of any thread being dealt with (replied to, answered in person, run
// out, or closed by another system). A thread's
// `consequence` is a function, and a function does not survive a reload: a
// system whose threads have one sets `owner`, and is asked for it again.

const key = (id) => 'imp:' + id, fkey = (id) => 'fuse:' + id, dkey = (id) => 'dark:' + id;
const made = {}; // threads made today, by id, with whatever functions they came with
const FREE = ['idle', 'wander', 'accost', 'talk', 'wait', 'deflated', 'getup']; // an NPC nobody else is using
const short = (x) => x.from.replace(/ \(.*\)$/, ''); // "Steve (Rentals)" in a sentence

export const fuses = {
  visit: null, // { id, npc, phase: 'walk' | 'talk', picked, answered }
  coolT: 0,
  act: 0,
  last: null, // the last thread to run out, for the smoke run: { id, how }
  owner: null, // (thread) => its consequence, for a thread that names its email (`out`: outbox.js)
  closed: [], // (thread, how) => what another system does when a thread is dealt with, however that was

  init() {
    for (const k of Object.keys(made)) delete made[k];
    this.drop();
    this.act = story.act;
    this.last = null;
    if (this.hooked) return;
    this.hooked = true;
    (G.hooks.act || (G.hooks.act = [])).push((n) => {
      // the day moving on is the deadline (the same morning again is not: its flags are gone)
      const on = n > this.act;
      this.act = n;
      if (!on) return;
      for (const x of this.live()) this.step(x.id);
    });
  },

  /** A thread by id: one of IMPORTANT, or one made during the day. */
  def(id) {
    const x = IMPORTANT.find((m) => m.id === id) || made[id];
    if (x) return x;
    const f = story.get(fkey(id));
    return f && f.mail ? (made[id] = this.whole({ ...f.mail, id })) : null;
  },

  /** A thread that follows from another (`of`) says what that one said, unless it says otherwise. */
  whole(def) {
    const x = { ...(def.of ? this.def(def.of) : null), ...def };
    delete x.act;
    if (!x.consequence && x.out && this.owner) {
      const fn = this.owner(x);
      if (fn) x.consequence = fn;
    }
    return x;
  },

  /** Every thread there is today: IMPORTANT as far as the act has got (and its `needs`), then the ones made since. */
  threads() {
    const day = story.keys('fuse:').filter((k) => (story.get(k) || {}).mail).map((k) => this.def(k.slice(5)));
    const d = { act: story.act, theory: story.theory };
    return [...IMPORTANT.filter((x) => (x.act || 0) <= story.act && (!x.needs || x.needs(d))), ...day];
  },

  /** How far along a thread is. Never shown. */
  at(id) { return story.get(fkey(id)) || { step: 0, notch: 0 }; },
  per(x) { return Math.min(3, Math.max(1, x.fuse || FUSE.notches)); },

  /** Every thread with a fuse going, seen or not, most urgent (furthest along) first. */
  live() {
    const far = (x) => { const f = this.at(x.id); return f.step + f.notch / this.per(x) / 2; };
    return this.threads().filter((x) => story.get(key(x.id)) === 'open').map((x, i) => [x, far(x), i])
      .sort((a, b) => b[1] - a[1] || a[2] - b[2]).map((a) => a[0]);
  },

  /** The burning threads he can see: what the monitor counts and the queue brings back. */
  burning() { return this.live().filter((x) => !story.get(dkey(x.id))); },
  /** The ones burning where he cannot: archived, and never answered. */
  dark() { return this.live().filter((x) => story.get(dkey(x.id))); },

  /**
   * Everything that wants an answer is archived: what is burning, and what
   * has arrived and not been offered yet (its fuse starts here). Returns how many went.
   */
  darken() {
    const went = [...this.burning(), ...this.threads().filter((x) => !story.get(key(x.id)))];
    for (const x of went) {
      story.set(key(x.id), 'open');
      story.set(dkey(x.id));
    }
    this.redraw();
    return went.length;
  },

  /**
   * Another system's thread: { id, from, who, subj, fuse, s, back, line, saw,
   * all, bump, visit, thanks, of, consequence(d) }. It arrives burning. Made
   * again while it is still about (after a reload), it gets its functions back
   * and its fuse is left where it was.
   */
  create(def) {
    const x = (made[def.id] = this.whole(def));
    if (story.get(key(def.id))) return x;
    if (G.office && G.office.keep(def)) return x; // the sign is on his door: it arrives when that comes down
    story.set(fkey(def.id), { step: 0, notch: 0, mail: Object.fromEntries(Object.entries(def).filter(([, v]) => typeof v !== 'function')) });
    story.set(key(def.id), 'open');
    this.redraw();
    return x;
  },

  /** A thread is dealt with, however that happened: its fuse stops. False if it was not burning. */
  close(id, how = 'closed') {
    if (story.get(key(id)) !== 'open') return false;
    story.set(key(id), how);
    const x = this.def(id);
    if (x) for (const fn of this.closed) fn(x, how);
    const v = this.visit;
    if (v && v.id === id && !v.picked) {
      // its sender was on the way, or had just started talking: there is nothing left to say
      if (v.phase === 'talk') closeDialog(false);
      this.home();
    }
    this.redraw();
    return true;
  },

  /** One notch on every burning thread: he has walked out of his office. */
  burn() {
    for (const x of this.live()) {
      const f = this.at(x.id);
      if (f.notch + 1 >= this.per(x)) this.step(x.id);
      else story.set(fkey(x.id), { ...f, notch: f.notch + 1 });
    }
  },

  /** A thread one whole step further along. */
  step(id) {
    const x = this.def(id);
    if (!x || story.get(key(id)) !== 'open') return;
    // one that was archived never sends its follow-up: the next step is the visit
    const f = this.at(id), step = story.get(dkey(id)) ? Math.max(2, f.step + 1) : f.step + 1;
    if (step >= 3) return this.spend(x);
    story.set(fkey(id), { ...f, step, notch: 0 });
    if (step === 1 && G.office) delete G.office.passed[id]; // the follow-up is at the front, even if he has just ignored it
  },

  /** What the day looks like to a thread that has run out. */
  facts(x) {
    return {
      flag: (f) => story.get(f), job: (j) => !!save.tasks[j], done: (e) => errands.state(e).st === 2,
      act: story.act, burning: this.burning().length, dark: this.dark().length, thread: x,
      theory: story.theory, toast: (title, sub, kind) => G.ui.toast(title, sub, kind),
    };
  },

  /**
   * The fuse has run out. The thread's own consequence, or the first of these
   * that holds: by the evening Other Dustin answers it; Marge and the board go
   * to HR; anybody else replies all.
   */
  spend(x) {
    const how = x.consequence ? 'spent' : story.act >= 2 ? 'od' : FUSE.hr.includes(x.who) ? 'hr' : 'everyone';
    this.close(x.id, how);
    this.last = { id: x.id, how };
    if (how === 'spent') x.consequence(this.facts(x));
    else if (how === 'od') {
      if (!story.get('odAnswered')) story.set('odAnswered', short(x));
      G.ui.toast(...FUSE.od(short(x), x.subj), 'bad');
      G.sound.sfx('error');
    } else if (how === 'hr') {
      const w = G.wanted;
      G.ui.toast(...FUSE.escalated(short(x)), 'bad');
      if (w.busy) { w.level = w.level + 1; w.note(1); } // HR has him already: it goes on the file all the same
      else w.add(1, 'an email escalated');
    } else {
      const [a, b] = FUSE.all, n = a + Math.floor(Math.random() * (b - a + 1));
      const came = G.office.arrive(n); // or it waits behind the sign, with the thread
      const root = x.root || x.subj;
      this.create({ id: x.id + '+', of: x.id, root, subj: FUSE.re(root) });
      G.ui.toast(...(came ? FUSE.everyone(short(x), n, save.inbox) : FUSE.everyoneHeld(short(x))), 'bad');
      G.sound.sfx('error');
    }
    saveGame();
    this.redraw();
  },

  redraw() { if (G.office && G.office.canvas) G.office.draw(); },

  // ---------------------------------------------------------- the visit ---

  /** Can anybody walk up to him and start talking? */
  reachable() {
    return G.mode === 'play' && G.meltdown <= 0 && !G.meeting && !G.showTasks && !dialogOpen() && !this.taken();
  },

  /** HR has him, or the show does. */
  taken() { return !!((G.wanted && G.wanted.busy) || (G.show && G.show.on)); },

  update(dt) {
    const v = this.visit;
    if (!v) {
      this.coolT -= dt;
      if (this.coolT > 0 || !this.reachable()) return;
      for (const x of this.live()) {
        const n = this.at(x.id).step === 2 && G.npcs.find((p) => p.id === x.who);
        if (!n || n.gone || n.rag || !FREE.includes(n.state)) continue; // they cannot get away just now: the visit waits
        this.visit = { id: x.id, npc: n, phase: 'walk' };
        n.afterGoto = 'scripted';
        n.gotoT = 0;
        break;
      }
      return;
    }
    const n = v.npc, p = G.player.pos;
    if (v.phase === 'talk') {
      // the conversation is over. Walking away from it was not an answer; neither was brushing them off.
      if (dialogOpen()) return;
      this.home();
      if (!v.answered) this.brush(v.id);
      return;
    }
    if (story.get(key(v.id)) !== 'open' || n.gone) return this.home(); // answered at his desk while they were on the way
    if (G.meeting || this.taken() || (G.mode !== 'play' && G.mode !== 'dialogue')) return this.home(); // somebody else has him
    if (n.rag) return; // somebody shoved them. They are still coming.
    if (dialogOpen()) return; // he is talking to somebody (them, perhaps). They can wait that long.
    // straight at him, the way HR comes; and when they get stuck they are simply there
    const dx = p.x - n.pos.x, dz = p.z - n.pos.z, d = Math.hypot(dx, dz) || 1;
    n.target = { x: p.x - (dx / d) * 1.4, z: p.z - (dz / d) * 1.4, y: p.y };
    if (n.state !== 'goto') { n.state = 'goto'; n.gotoT = n.gotoT || 0; }
    if (d < 2.2 && this.reachable()) this.talk(v);
  },

  /** They have found him: one line about the email, and two things to do about it. */
  talk(v) {
    const x = this.def(v.id), n = v.npc, line = x.visit || FUSE.visit;
    if (Math.abs(n.pos.y - G.player.pos.y) > 1) n.pos.y = G.player.pos.y;
    v.phase = 'talk';
    begin(n);
    const bye = (t) => npcThen(n, { t, s: 0 }, () => closeDialog(false), { stupid: false });
    npcThen(n, { t: line, s: 0 }, () => {
      show(line, FUSE.opts.map((label, i) => ({ label, leave: i === 1 })), (i) => {
        if (this.visit !== v) return;
        v.picked = true;
        G.ui.dialog(null);
        if (i === 0) {
          // answered, out loud, with them standing there
          v.answered = true;
          this.close(v.id, 'met');
          addRage(FUSE.answer);
          G.sound.sfx('task');
          dustinThen(FUSE.say, () => bye(x.back || FUSE.back));
        } else dustinThen(FUSE.brush, () => bye(FUSE.brushed)); // and what that leads to, once they have gone
      }, null);
    }, { stupid: false });
  },

  /** The visit has been made and got nothing: on to whatever happens. */
  brush(id) {
    const x = this.def(id);
    if (x && story.get(key(id)) === 'open') this.spend(x);
  },

  /** The visit is over, one way or another: they walk back to where they belong. */
  home() {
    const v = this.visit;
    if (!v) return;
    this.visit = null;
    this.coolT = 4;
    const n = v.npc;
    if (n.gone || n.rag || (n.state !== 'goto' && n.state !== 'scripted')) return;
    const r = n.home.r;
    n.target = { x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2, y: n.home.y || 0 };
    n.afterGoto = n.baseState || 'idle';
    n.gotoT = 0;
    n.state = 'goto';
    n.cool = Math.max(n.cool, 25);
  },

  /** Forget the visit without sending anybody anywhere (a new game). */
  drop() {
    const v = this.visit;
    this.visit = null;
    this.coolT = 0;
    if (v && !v.npc.gone && !v.npc.rag && (v.npc.state === 'goto' || v.npc.state === 'scripted')) v.npc.release();
  },
};
