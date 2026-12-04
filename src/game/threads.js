import { G, save } from '../state.js';
import { THREADS } from '../data/cast.js';
import { story } from './story.js';
import { addScore, addRage, dustinSays } from './rules.js';
import { begin, closeDialog, dustinThen, npcThen, openBeat } from './dialogue.js';

// Threads: the people with a story of their own that runs through the day,
// a beat in each act, and a thank-you at the end of it if Dustin saw it
// through. The words are THREADS in src/data/cast.js; this is what moves them
// along. A thread is never an obstacle: nothing waits on it but its own ending.
//
// Kyle: he gave the fog machine apple juice and has not said.
//   flags  kyleLine   he has said his line about the noise
//          kyleHint   Dustin has reason to wonder (the line, or the email)
//          fog        fixed | covered | left: what Dustin did about the machine
//          kyleTold   Kyle has owned up (1), or been told not now ('later')

const K = THREADS.kyle;
const who = (id) => G.npcs.find((n) => n.id === id);

export const threads = {
  t: 0,
  last: {},

  init() {
    this.fixtures = G.world.fixtures;
    this.last = {};
    for (const s of this.steps()) this.last[s.id] = s.text;
  },

  // ----------------------------------------------------------------- kyle ---

  /** Where Kyle's business stands: null (nothing yet) | find | machine | wait | tell | done. */
  kyleStep() {
    if (story.has('kyleTold')) return 'done';
    const fog = story.get('fog');
    if (!story.has('kyleHint') && !fog) return null;
    if (story.act >= 2) return 'tell';
    if (fog) return 'wait';
    return story.act >= 1 ? 'machine' : 'find';
  },

  /** What Dustin did about the fog machine. */
  setFog(v) {
    const M = K.machine;
    story.set('fog', v);
    G.ui.toast(M[v][0], M[v][1], v === 'left' ? '' : 'ach');
    G.sound.sfx(v === 'left' ? 'blip' : 'task');
    if (v === 'fixed') { addScore(300); addRage(-10); }
    if (v === 'covered') addScore(150);
    this.refresh();
  },

  /** E on the fog machine. */
  lookAtFog() {
    const M = K.machine;
    if (story.get('kyleTold') === 1 || story.get('fog') === 'fixed') return dustinSays(M.done);
    const tools = !!(save.tasks.wrench && save.tasks.gaff);
    begin(null);
    dustinThen(M.say, () => {
      const opts = [
        { label: tools ? M.fix : `${M.fix} ${M.noTools}`, fn: () => {
          if (!tools) return dustinThen(M.noToolsSay, () => closeDialog());
          closeDialog();
          G.hooks.openMini('fog', ({ ok }) => (ok ? this.setFog('fixed') : G.ui.toast(M.gaveUp[0], M.gaveUp[1], 'bad')));
        } },
        { label: M.cover, fn: () => dustinThen(M.cover, () => { closeDialog(); this.setFog('covered'); }) },
        { label: M.leave, fn: () => dustinThen(M.leave, () => { closeDialog(); this.setFog('left'); }) },
      ];
      G.ui.dialog({
        who: M.who, role: M.role, text: M.say,
        options: opts.map((o) => ({ label: o.label })).concat([{ label: 'Walk away.', leave: true }]),
        onPick: (i) => (i < opts.length ? opts[i].fn() : closeDialog()),
        onType: null,
      });
    });
  },

  /** Kyle has said it. What he says next depends on what Dustin had already done. */
  kyleTold(npc, i) {
    if (K.beat.opts[i][2] === 'later') {
      story.set('kyleTold', 'later');
      this.refresh();
      return closeDialog();
    }
    const fog = story.get('fog') || 'left';
    if (!story.get('fog')) story.set('fog', 'left');
    npcThen(npc, { t: K.after[fog], s: 0 }, () => {
      story.set('kyleTold', 1);
      if (fog !== 'left') this.thanked('kyle', npc.name);
      this.refresh();
      closeDialog();
    });
  },

  // -------------------------------------------------------------- shared ---

  /** Somebody noticed. */
  thanked(id, name) {
    if (!story.thank(id)) return;
    G.ui.banner('THANK YOU.', name, THREADS.thanked, '+500');
    G.sound.sfx('achieve');
    addScore(500);
    addRage(-20);
  },

  /** A written line that goes ahead of this person's own, once. Called as they open their mouth. */
  lineFor(npc) {
    if (npc.id === 'kyle' && story.act === 0 && !story.has('kyleLine') && !story.get('fog')) {
      story.set('kyleLine');
      story.set('kyleHint');
      G.after(3, () => G.errands.note(K.hintNote));
      return K.hint;
    }
    return null;
  },

  /** Talking to them now starts a scene, not a chat. True if it did. */
  talk(npc) {
    if (npc.id === 'kyle' && this.kyleStep() === 'tell') {
      openBeat(npc, K.beat, (i) => this.kyleTold(npc, i));
      return true;
    }
    return false;
  },

  /** E on something a thread cares about. True if it was. */
  useFixture(f) {
    if (f.id !== 'fog') return false;
    this.lookAtFog();
    return true;
  },

  /** Something for the ghost light to say, if it has noticed. */
  ghostLine() {
    return story.act >= 1 && !story.get('fog') && !story.has('kyleTold') ? K.ghost : null;
  },

  /** Every thread that has started: { id, title, text, target, done }. */
  steps() {
    const out = [];
    const k = this.kyleStep(), S = K.steps;
    if (k === 'done') out.push({ id: 'kyle', title: K.title, text: story.get('kyleTold') === 'later' ? S.later : S.done[story.get('fog') || 'left'], done: true });
    else if (k === 'find') out.push({ id: 'kyle', title: K.title, text: S.find, target: null });
    else if (k === 'wait') out.push({ id: 'kyle', title: K.title, text: S.wait, target: null, quiet: true });
    else if (k === 'machine') {
      const f = this.fixtures.find((x) => x.id === 'fog');
      out.push({ id: 'kyle', title: K.title, text: S.machine, target: { x: f.x, y: f.y + 0.9, z: f.z, label: 'HERE' } });
    } else if (k === 'tell') {
      const n = who('kyle');
      out.push({ id: 'kyle', title: K.title, text: S.tell, target: n && !n.gone ? { x: n.pos.x, y: n.pos.y + 2.3, z: n.pos.z, label: 'KYLE' } : null });
    }
    return out;
  },

  /** The one to put at the top of the screen, if he is following one. */
  tracked() {
    const open = this.steps().filter((s) => !s.done && !s.quiet);
    return open.find((s) => save.track === 't:' + s.id) || null;
  },

  /** Arrows, whether or not he is following it. */
  targets() {
    return this.steps().filter((s) => s.target && !s.done).map((s) => ({ key: 'thread-' + s.id, ...s.target }));
  },

  refresh() {
    this.t = 0;
    if (G.errands) G.errands.refresh();
  },

  /** A thread that has moved on says so, and goes to the top of the screen. */
  update(dt) {
    this.t -= dt;
    if (this.t > 0 || G.mode !== 'play') return;
    this.t = 0.5;
    for (const s of this.steps()) {
      if (this.last[s.id] === s.text) continue;
      this.last[s.id] = s.text;
      if (s.done || s.quiet) { if (save.track === 't:' + s.id) save.track = null; continue; }
      save.track = 't:' + s.id;
      G.sound.sfx('select');
      G.ui.toast(s.title, s.text, 'lead');
    }
  },
};
