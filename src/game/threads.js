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
//
// Marge: the report. It is an errand (`report` in missions.js) that only turns
// up once the sandwich is back, form 12-B is filed and a production meeting has
// been sat through. This file reads the binder and plays her scene.
//   flags  metSat     a production meeting sat through to the end (dialogue.js)
//          report     good | neutral | bad: what page 94 said when he read it
//          margeGap   she has mentioned the gap he left in it
//
// Lou: has never seen a show. A line in the morning, a line in the afternoon,
// and in the evening an errand (`comp` in missions.js): a ticket from the box
// office. Lou says thank you after the show, so it is only in the ending.
//   flags  louM, louA   the morning and afternoon lines have been said
//          louWear      and the one about what to wear

const K = THREADS.kyle, M = THREADS.marge, LOU = THREADS.lou;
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

  // ---------------------------------------------------------------- marge ---

  /** E on the binder. A press a page; the last page is what HR thinks of him. */
  readReport() {
    const e = G.errands.list.find((x) => x.id === 'report'), s = G.errands.state('report');
    const tier = G.wanted.tier();
    if (s.st === 1 && s.step === 0) {
      this.page = this.page || 0;
      const pg = M.pages[this.page] || M.last[tier];
      G.sound.sfx('select');
      G.ui.toast(pg[0], pg[1], this.page >= M.pages.length && tier !== 'bad' ? 'ach' : '');
      if (this.page++ < M.pages.length) return;
      this.page = 0;
      story.set('report', tier);
      G.errands.advance(e);
    } else if (story.get('report')) {
      // again, later: the last page keeps up with the file
      const was = story.get('report');
      G.sound.sfx('select');
      G.ui.toast(M.last[tier][0], M.last[tier][1], tier !== 'bad' ? 'ach' : '');
      if (was === 'bad' && tier !== 'bad') {
        story.set('report', tier);
        G.after(2.5, () => G.ui.toast(M.revised[0], M.revised[1], 'lead'));
        if (s.st === 2) G.after(5, () => this.thanked('marge', 'Marge'));
      }
    } else {
      G.sound.sfx('blip');
      G.ui.toast(M.closed[0], M.closed[1]);
    }
  },

  /** He has told her he read it. */
  margeTold(npc) {
    const e = G.errands.list.find((x) => x.id === 'report');
    closeDialog();
    G.errands.advance(e);
    if (story.get('report') !== 'bad') G.after(4.5, () => this.thanked('marge', npc.name));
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
    if (npc.id === 'lou') {
      const comp = G.errands.state('comp').st;
      if (story.act === 0 && !story.has('louM') && !story.has('louA')) { story.set('louM'); return LOU.morning; }
      if (story.act >= 1 && !story.has('louA')) {
        story.set('louA');
        G.after(3, () => G.errands.note(LOU.note));
        return LOU.afternoon;
      }
      if (comp === 2 && !story.has('louWear')) { story.set('louWear'); return LOU.wear; }
    }
    if (npc.id === 'marge' && story.has('walkout') && !story.has('metSat') && !story.has('margeGap')) {
      story.set('margeGap');
      return M.gap;
    }
    return null;
  },

  /** Talking to them now starts a scene, not a chat. True if it did. */
  talk(npc) {
    if (npc.id === 'kyle' && this.kyleStep() === 'tell') {
      openBeat(npc, K.beat, (i) => this.kyleTold(npc, i));
      return true;
    }
    const r = G.errands.state('report');
    if (npc.id === 'marge' && r.st === 1 && r.step === 1) {
      openBeat(npc, M.beat, () => this.margeTold(npc));
      return true;
    }
    return false;
  },

  /** E on something a thread cares about. True if it was. */
  useFixture(f) {
    if (f.id === 'fog') this.lookAtFog();
    else if (f.id === 'report') this.readReport();
    else return false;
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
    // Lou
    const comp = G.errands.state('comp').st, lou = who('lou');
    const atLou = lou && !lou.gone ? { x: lou.pos.x, y: lou.pos.y + 2.3, z: lou.pos.z, label: 'LOU' } : null;
    if (story.thanked('lou')) out.push({ id: 'lou', title: LOU.title, text: LOU.steps.done, done: true });
    else if (story.has('louA')) {
      // from here it is the errand's to tell; until that turns up, this
      const f = this.fixtures.find((x) => x.id === 'comps');
      if (!comp && story.act >= 2) out.push({ id: 'lou', title: LOU.title, text: LOU.steps.comps, target: { x: f.x, y: f.y + 0.9, z: f.z, label: 'HERE' } });
      else if (!comp) out.push({ id: 'lou', title: LOU.title, text: LOU.steps.never, target: null, quiet: true });
    } else if (story.has('louM')) {
      if (story.act >= 1) out.push({ id: 'lou', title: LOU.title, text: LOU.steps.again, target: atLou });
      else out.push({ id: 'lou', title: LOU.title, text: LOU.steps.back, target: null, quiet: true });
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
    // Lou has the ticket: the thank-you is for after the show
    if (G.errands.state('comp').st === 2) story.thank('lou');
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
