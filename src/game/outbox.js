import { G, save, saveGame } from '../state.js';
import { OUTBOX, SEND } from '../data/missions.js';
import { story } from './story.js';
import { addRage, achieve, completeTask } from './rules.js';
import { errands } from './errands.js';
import { begin, closeDialog } from './dialogue.js';
import { fuses } from './fuses.js';

// Sending email. At the office computer E reads and F sends: F opens Compose,
// a short list of the email in OUTBOX (src/data/missions.js) that can be sent
// right now. Sending one feels good (patience back, a sound, a toast), does
// whatever that email does, and plants a reply: a thread that wants an answer
// (fuses.js), which arrives the next time leaving the office brings email, and
// starts burning then. The reply is the whole cost of sending: there is no
// limit, and nothing to wait out.
//
// What a reply does when its fuse runs out is its own email's rule (`reply.fuse`),
// read from the day as it stands then. Nothing here is rolled.
//
// A reply can be a thread to read instead of one to answer (`reply.pages`):
// several emails on one fuse. At the computer E reads the next of them, with no
// choice to make (office.page), and the last one read closes the thread.
//
//   flags  sent:<id>   times that email has been sent today
//          told:<id>   how many of those its recipient has brought up in person
//          outQ        replies on their way: [thread], until he next leaves the office
//          page:<thread id>  how many emails of a thread to read have been read
//          odYesQ, odYes:<key>, odFwd  the forward to Other Dustin (OUTBOX `od`):
//                     what he said YES to, on its way to the next act, and how it ended
//
// A reply is the thread `re:<id>:<n>` (the n-th send of that email today), and
// carries `out: <id>` and `n`, which is how it finds its email again after a reload.

const skey = (x) => 'sent:' + x.id, tkey = (x) => 'told:' + x.id, pkey = (x) => 'page:' + x.id;
const val = (v, d) => (typeof v === 'function' ? v(d) : v);
const ANSWERED = ['replied', 'all', 'met']; // how a thread is closed when he has answered it

export const outbox = {
  list: OUTBOX, // the same list, for the smoke run to add to
  last: null, // the last one sent, for the smoke run: { id, n, fell, thread }

  init() {
    this.last = null;
    // a reply made before a reload has lost its functions: fuses.js asks here for them
    fuses.owner = (x) => this.owned(x);
    this.act = story.act;
    if (this.hooked) return;
    this.hooked = true;
    // (registered after the fuses' own: a thread that arrives as an act opens starts from the beginning of its fuse)
    (G.hooks.act || (G.hooks.act = [])).push((n) => {
      const on = n > this.act;
      this.act = n;
      if (on) this.opened(n);
    });
    fuses.closed.push((x, how) => this.settle(x, how));
  },

  /**
   * An act has opened: what Other Dustin said YES to in an earlier one comes
   * back now, from its sender, burning (the `od` email in OUTBOX).
   */
  opened(n) {
    const q = story.get('odYesQ') || [], due = q.filter((y) => y.act < n);
    if (!due.length) return;
    const rest = q.filter((y) => y.act >= n);
    if (rest.length) story.set('odYesQ', rest);
    else story.clear('odYesQ');
    for (const y of due) fuses.create(y.def);
  },

  /** A YES thread is dealt with: replied to (or answered at all), it is walked back; run out, the YES happened. */
  settle(x, how) {
    // a reply is answered (at his desk, to everybody, or to their face): its email may have something to say about that (`reply.answered`)
    if (x.out && ANSWERED.includes(how)) {
      const a = this.about(x);
      if (a && a.r.answered) a.r.answered(a.d);
    }
    if (!x.yes || x.of) return; // (a reply all it set off is not the YES)
    story.set('odYes:' + x.yes, ['od', 'hr', 'everyone', 'spent'].includes(how) ? 'card' : 'undone');
  },

  /** The day, as an email's `when`, `send` and `reply.fuse` see it. */
  facts(more) {
    return {
      flag: (f) => story.get(f), job: (j) => !!save.tasks[j], done: (e) => errands.state(e).st === 2, act: story.act,
      burning: fuses.burning(), // the threads he can see burning, most urgent first
      errand: errands.tracked(), // the errand he is on (the one on the tracker), or null
      on: (e) => errands.state(e).st === 1, // an errand that has been started and not finished
      finish: (e, how) => errands.finish(e, how), // somebody finishes an errand (one of ERRANDS) for him: errands.finish
      sent: (id) => story.get('sent:' + id) || 0,
      set: (f, v) => story.set(f, v), clear: (f) => story.clear(f),
      inbox: save.inbox, // unread, as the monitor has it
      tick: (j, by) => completeTask(j, by), // a job is done: by him, or by somebody else (no points for him then)
      mail: (def) => fuses.create(def), // another email that wants an answer arrives, burning (a thread: fuses.create)
      close: (id, how) => fuses.close(id, how), // a burning thread is dealt with: its fuse stops (fuses.close)
      step: (id) => fuses.step(id), // a burning thread is one whole step further along (fuses.step)
      toast: (title, sub, kind) => G.ui.toast(title, sub, kind),
      theory: story.theory, // save.story.theory (src/game/evidence.js)
      G,
      ...more,
    };
  },

  /** The email that can be sent right now, in the order written. */
  listed() {
    const d = this.facts();
    return OUTBOX.filter((x) => !x.when || x.when(d));
  },

  /** What the computer says can be done at it, while there is something to send. */
  prompt(touch) { return SEND.prompt(touch); },

  /** F at the computer: Compose, or a word about there being nothing to send. */
  compose() {
    const can = this.listed(), d = this.facts();
    if (!can.length) {
      G.sound.sfx('blip');
      G.ui.toast(SEND.none[0], SEND.none[1]);
      return;
    }
    begin(null);
    G.sound.sfx('select');
    G.ui.dialog({
      who: SEND.who, role: SEND.role, text: SEND.text, onType: null,
      options: [...can.map((x) => ({ label: SEND.label(x.to, val(x.subj, d)) })), { label: SEND.close, leave: true }],
      onPick: (i) => {
        closeDialog();
        if (can[i]) this.send(can[i]);
        else G.sound.sfx('blip');
      },
    });
  },

  /** Send. It feels good; then whatever the email does; then its reply is on its way. */
  send(x) {
    const n = (story.get(skey(x)) || 0) + 1, was = G.rage;
    story.set(skey(x), n);
    addRage(-SEND.relief);
    G.sound.sfx('task');
    const d = this.facts({ n });
    G.ui.toast(...(val(x.toast, d) || SEND.sent(x.to)), 'ach');
    if (x.send) x.send(d);
    const thread = this.queue(x, n, d);
    achieve('sent');
    saveGame();
    this.last = { id: x.id, n, fell: was - G.rage, thread };
  },

  /** The reply to the n-th send of `x`, as a thread on its way. Returns its id, or null if nobody writes back. */
  queue(x, n, d) {
    const r = val(x.reply, d);
    if (!r) return null;
    const plain = Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v !== 'function'));
    // own: whether it came with a consequence of its own, which is not something to ask the email again when the thread is put back together
    const def = { ...SEND.reply, from: x.to, who: x.who, ...plain, id: `re:${x.id}:${n}`, out: x.id, n, subj: val(r.subj, d) || SEND.re(val(x.subj, d)), fuse: r.notches, own: typeof r.fuse === 'function' };
    story.set('outQ', [...(story.get('outQ') || []), def]);
    return def.id;
  },

  /**
   * He has left the office and email has come in: the replies come with it.
   * They arrive burning (or wait behind the sign, with everything else).
   * Returns how many.
   */
  deliver() {
    // (first, whatever an email sent today does each time he walks out: `exit`)
    const d = this.facts();
    for (const x of OUTBOX) if (x.exit && story.get(skey(x))) x.exit(d);
    const q = story.get('outQ') || [];
    if (!q.length) return 0;
    story.clear('outQ');
    for (const def of q) fuses.create(def);
    return q.length;
  },

  /** What the email a reply answers says about it now (`reply`, asked again), with the day as that thread sees it. */
  about(x) {
    const e = x.out && OUTBOX.find((o) => o.id === x.out);
    if (!e || !e.reply) return null;
    const d = this.facts({ thread: x, n: x.n });
    return { d, r: val(e.reply, d) || {} };
  },

  /** How many emails a thread to read has now: its email may say more than when it was sent (`reply.pages`, asked again). */
  pages(x, a = this.about(x)) { return (a && a.r.pages) || x.pages || 0; },

  /** A thread to read (`pages`): its next email as { i, of, from, subj, text, s }, or null when it is not one, or is read. */
  page(x) {
    const i = story.get(pkey(x)) || 0, a = x.pages ? this.about(x) : null, of = this.pages(x, a);
    if (!a || i >= of) return null;
    return { i, of, from: x.from, subj: x.subj, text: '', s: x.s, ...(a.r.page ? a.r.page(a.d, i) : null) };
  },

  /** That one has been read. True if it was the last: the thread is closed, and whatever its email says follows (`reply.read`). */
  turn(x) {
    const i = (story.get(pkey(x)) || 0) + 1;
    story.set(pkey(x), i);
    if (i < this.pages(x)) return false;
    fuses.close(x.id, 'read');
    const a = this.about(x);
    if (a && a.r.read) a.r.read(a.d);
    return true;
  },

  /** What a reply does when its fuse runs out: its email's `reply.fuse`, or null for the usual rule. */
  owned(x) {
    const e = x.out && OUTBOX.find((o) => o.id === x.out);
    if (!e || !e.reply || x.own === false || (typeof e.reply !== 'function' && !e.reply.fuse)) return null;
    return () => {
      // a reply worked out at the time of sending is worked out again here: what was decided then is on the thread (d.thread)
      const d = this.facts({ thread: x, n: x.n }), fn = (val(e.reply, d) || {}).fuse; // n: the send this is the reply to
      if (fn) fn(d);
    };
  },

  /** The recipient has something to say about it, once for each send, the next time he meets them. */
  lineFor(npc) {
    const d = this.facts();
    for (const x of OUTBOX) {
      const n = story.get(skey(x)) || 0;
      if (val(x.who, d) !== npc.id || !x.line || n <= (story.get(tkey(x)) || 0)) continue;
      const t = val(x.line, { ...d, n });
      if (!t) continue; // nothing to say about it yet: it keeps
      story.set(tkey(x), n);
      return { t, s: 0 };
    }
    return null;
  },

  /** The ending cards the day's email brought with it: they compete with the rest. */
  cards() { return OUTBOX.flatMap((x) => x.cards || []); },
};
