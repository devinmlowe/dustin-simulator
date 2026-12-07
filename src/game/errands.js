import { G, save, saveGame, stat } from '../state.js';
import { ERRANDS, DOG_THREAD, HEARD } from '../data/missions.js';
import { PACK, THEORY_THREAD } from '../data/cast.js';
import { story } from './story.js';
import { threads } from './threads.js';
import { TASKS_FOR_ENDING, addScore, addRage, achieve, dustinSays, tasksDone, canCallPlaces } from './rules.js';
import { inRect } from '../world/map.js';

// Errands: small jobs with a beginning and an end, kept in a notebook. The
// script is in src/data/missions.js. This file keeps track of how far each one
// has got, says what is on screen about it, and knows where the arrow goes.
//
// state, per errand: st 0 not started | 1 on | 2 done; step: which step;
// have: Dustin has come across the thing it needs.

const OFFICE = { x: -15.4, y: 1.5, z: -17.4 };
const DUMPSTER = [-8.85, -36.05, -6.15, -34.15];

function S(id) {
  const all = save.errands || (save.errands = {});
  return all[id] || (all[id] = { st: 0, step: 0, have: 0 });
}
const whoIs = (id) => G.npcs.find((n) => n.id === id) || (G.dogs && G.dogs.byId(id)) || null;
const fill = (t, v) => String(t).replace(/\{(\w+)\}/g, (_, k) => v[k]);

export const errands = {
  list: ERRANDS,
  t: 0,
  nudged: -1,
  nudgeT: 0,

  init() {
    if (!save.errands) save.errands = {};
    if (!save.notes) save.notes = [];
    this.fixtures = G.world.fixtures;
    // a new act can bring new errands with it
    const acts = G.hooks.act || (G.hooks.act = []);
    if (!this.listening) { this.listening = true; acts.push(() => this.refresh()); }
  },

  /** Has this errand turned up yet? One that has not is nowhere: no arrow, no email, no opener. */
  available(e) {
    if (S(e.id).st) return true;
    if (e.after && S(e.after).st !== 2) return false;
    if ((e.act || 0) > story.act) return false;
    return !e.needs || !!e.needs({ flag: (id) => story.get(id), job: (id) => !!save.tasks[id], done: (id) => S(id).st === 2, act: story.act });
  },

  state(id) { return S(id); },
  step(e) { return e.steps[Math.min(S(e.id).step, e.steps.length - 1)]; },
  doneCount() { return ERRANDS.filter((e) => S(e.id).st === 2).length; },

  /** The line under the title: what to do now. */
  text(e) {
    const s = S(e.id), st = this.step(e);
    return st.bring && !s.have ? st.seek : st.text;
  },

  // ------------------------------------------------------------- progress ---

  start(e, quiet = false) {
    const s = S(e.id);
    if (s.st) return;
    s.st = 1;
    s.step = 0;
    save.track = e.id;
    saveGame();
    const st = this.step(e);
    if (!quiet) {
      G.sound.sfx('select');
      G.ui.toast('New errand: ' + e.title, this.text(e), 'lead');
    }
    // he has already seen one of these somewhere
    if (st.bring && s.have && !this.holding(st.bring)) this.connect(e, st);
    this.refresh();
  },

  advance(e) {
    const s = S(e.id);
    if (s.st === 2) return;
    s.st = 1;
    s.step++;
    if (s.step >= e.steps.length) return this.finish(e);
    save.track = e.id;
    saveGame();
    G.sound.sfx('select');
    G.ui.toast(e.title, this.text(e), 'lead');
    this.refresh();
  },

  /**
   * Done. `how`, when somebody else did it for him: { by: a word about that,
   * ahead of the errand's last one; share: how much of the reward is his }.
   * It is done all the same, for everything that asks whether it is.
   */
  finish(e, how = {}) {
    const s = S(e.id), reward = Math.round(e.reward * (how.share ?? 1));
    s.st = 2;
    s.step = e.steps.length;
    if (save.track === e.id) save.track = null;
    saveGame();
    G.ui.banner('HANDLED.', e.title, how.by ? `${how.by} ${e.done}` : e.done, '+' + reward);
    G.sound.sfx('achieve');
    addScore(reward);
    addRage(-10);
    stat('errands');
    achieve('errand1');
    if (this.doneCount() >= ERRANDS.length) achieve('errands');
    this.refresh();
  },

  /** Both halves of a lead are now known. */
  connect(e, st) {
    G.sound.sfx('task');
    G.ui.toast('That connects: ' + e.title, st.text, 'lead');
    if (st.click) G.after(0.5, () => { if (G.mode === 'play') dustinSays(st.click); });
  },

  note(text) {
    if (!text || save.notes.includes(text)) return;
    save.notes.push(text);
    if (save.notes.length > 12) save.notes.shift();
    saveGame();
    G.ui.toast('Noted.', text, 'lead');
    this.refresh();
  },

  holding(type) {
    const h = G.player.held;
    return !!h && h.type === type;
  },

  // ------------------------------------------------------------ happenings ---

  /** He picked something up. Does anybody want one of these? */
  onPickup(prop) {
    for (const e of ERRANDS) {
      const s = S(e.id);
      if (s.st === 2 || s.have) continue;
      const st = e.steps.find((x) => x.bring === prop.type);
      if (!st) continue;
      s.have = 1;
      saveGame();
      if (s.st === 1) this.connect(e, st);
      else {
        if (st.found) dustinSays(st.found);
        this.note(st.note);
      }
    }
  },

  /** Somebody said something worth writing down. */
  onHeard(npc, line) {
    const t = (line && line.t) || '';
    for (const h of HEARD) {
      if (h.who !== npc.id || !t.includes(h.has) || (h.unless && save.tasks[h.unless])) continue;
      this.note(h.note);
    }
  },

  /** What somebody with something on their mind opens with, or null. */
  opener(id) {
    for (const e of ERRANDS) {
      const s = S(e.id), st = this.step(e);
      if (e.who !== id || s.st === 2 || !e.ask || !this.available(e)) continue;
      if (s.st === 0) return e.ask;
      if (st.bring && st.to === id && !this.holding(st.bring)) return e.ask; // still waiting
    }
    return null;
  },

  /** Extra things Dustin can say to this person: [{ label, say, answer, then }]. */
  optionsFor(id) {
    const out = [];
    for (const e of ERRANDS) {
      const s = S(e.id);
      if (s.st === 2 || !this.available(e)) continue;
      const st = this.step(e);
      if (st.bring && st.to === id && this.holding(st.bring)) {
        // the thing they want is in his hand, asked for or not
        out.push({ label: st.say, say: st.say, answer: st.answer, then: () => { this.takeHeld(); s.have = 1; this.advance(e); } });
      } else if (s.st === 0 && e.who === id) {
        out.push({ label: e.accept, say: e.accept, answer: e.okay, then: () => this.start(e) });
      } else if (s.st === 1 && st.talk === id) {
        out.push({ label: st.say, say: st.say, answer: st.answer, then: () => this.advance(e) });
      }
    }
    return out;
  },

  /** Somebody who wanted something has had it. */
  fed(id) {
    return ERRANDS.some((e) => S(e.id).st === 2 && e.steps.some((x) => x.bring && x.to === id));
  },

  /** Whatever he was carrying has been handed over. */
  takeHeld() {
    const p = G.player.held;
    if (!p) return;
    G.player.held = null;
    G.props.remove(p);
  },

  /** What E says on a fixture while an errand wants it used, or null. */
  fixtureLabel(f) {
    for (const e of ERRANDS) {
      const st = this.step(e);
      if (S(e.id).st === 1 && st.use === f.id && st.label) return st.label;
    }
    return null;
  },

  /** He used a fixture. True if an errand was waiting for that. */
  useFixture(f) {
    for (const e of ERRANDS) {
      const st = this.step(e);
      if (S(e.id).st !== 1 || st.use !== f.id) continue;
      if (st.toast) G.ui.toast(st.toast[0], st.toast[1] || '');
      this.advance(e);
      return true;
    }
    return false;
  },

  /** Something the game noticed by itself. */
  feat(name) {
    for (const e of ERRANDS) {
      const s = S(e.id);
      if (s.st === 2 || !this.available(e)) continue;
      if (this.step(e).feat === name) { this.advance(e); return true; }
    }
    return false;
  },

  /** A dog has spoken to him for the first time. */
  dogsMet() {
    if (save.dogsMet) return;
    save.dogsMet = 1;
    if (!this.tracked()) save.track = 'dogs';
    saveGame();
    this.note(DOG_THREAD.met);
  },

  // --------------------------------------------------------------- showing ---

  tracked() {
    let e = ERRANDS.find((x) => x.id === save.track && S(x.id).st === 1);
    if (!e && save.track !== 'dogs') e = ERRANDS.find((x) => S(x.id).st === 1);
    return e || null;
  },

  /** Where a step happens, if that is a place: { x, y, z, label }. */
  target(e) {
    const st = this.step(e), id = st.to || st.talk;
    if (id) {
      if (st.bring && !this.holding(st.bring)) return null; // nothing to take them yet
      const w = whoIs(id);
      if (!w || w.gone) return null;
      const c = w.rag ? w.center() : w.pos;
      return { x: c.x, y: c.y + (w.rag ? 0.9 : w.height ? w.height + 0.9 : 2.3), z: c.z, label: w.name.toUpperCase() };
    }
    if (st.use) {
      const f = this.fixtures.find((x) => x.id === st.use);
      return f ? { x: f.x, y: f.y + 0.9, z: f.z, label: 'HERE' } : null;
    }
    return null;
  },

  /** How the dog business stands, or null when there is nothing to say about it. */
  dogThread() {
    const D = G.dogs, p = save.pack, T = DOG_THREAD;
    if (!D || !save.dogsMet) return null;
    if (p.done) return D.showReady() ? { id: 'dogs', title: T.title, text: T.show, target: { ...OFFICE, label: 'THE DOGS' }, urgent: false } : null;
    const n = D.packCount();
    let text, target = null;
    if (D.hunting) text = T.hunt;
    else if (D.beatReady()) { text = T.word; target = { ...OFFICE, label: 'THE DOGS' }; }
    else if (D.list.some((d) => d.state === 'follow')) { text = T.walk; target = { ...OFFICE, label: 'YOUR OFFICE' }; }
    else if (p.beat === 0 && n < PACK.critical) text = D.count() ? T.more : T.first;
    else text = T.wait;
    // urgent: it goes on screen whatever else he is in the middle of
    return { id: 'dogs', title: T.title, text: fill(text, { n, need: PACK.critical, total: D.total }), target, urgent: D.hunting || text === T.word };
  },

  /** The one thing on screen: { title, text, target }. */
  tracker() {
    const e = this.tracked(), d = this.dogThread();
    // THE THEORY, only ever when he has picked it in the notebook (src/game/evidence.js)
    const ev = G.evidence && G.evidence.tracked();
    if (ev) return ev;
    const th = threads.tracked();
    if (th) return th;
    if (e) return { title: e.title, text: this.text(e), target: this.target(e), also: d && d.urgent ? 'Also: ' + d.text : '', alsoTarget: d && d.urgent ? d.target : null };
    if (d && (save.track === 'dogs' || d.target || d.urgent)) return d;
    const done = tasksDone();
    if (canCallPlaces()) {
      const f = this.fixtures.find((x) => x.id === 'smdesk');
      return { title: 'Call places', text: "Enough is done. Marge's desk, stage left.", target: { x: f.x, y: f.y + 0.9, z: f.z, label: 'CALL PLACES' } };
    }
    return { title: `Today: ${done}/${TASKS_FOR_ENDING} jobs`, text: (document.body.classList.contains('touch') ? 'MAP' : 'M') + ' shows the list. Ten done, then call places at Marge\'s desk.', target: null };
  },

  /** Everything that gets an arrow: the tracked place, people with something to ask, dogs worth meeting. */
  targets() {
    const out = [], pp = G.player.pos;
    const tr = this.tracker();
    if (tr.target) out.push({ key: 'track', ...tr.target });
    if (tr.alsoTarget) out.push({ key: 'dogs', ...tr.alsoTarget });
    for (const e of ERRANDS) {
      if (S(e.id).st !== 0 || !e.who || !this.available(e)) continue;
      const w = whoIs(e.who);
      if (!w || w.gone || w.rag || w.distTo(pp) > 45) continue;
      out.push({ key: 'ask-' + e.id, x: w.pos.x, y: w.pos.y + (w.height ? w.height + 0.9 : 2.3), z: w.pos.z, label: '?' });
    }
    for (const t of threads.targets()) if (!out.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < 0.5)) out.push(t);
    if (G.dogs && !save.pack.done) {
      for (const d of G.dogs.list) {
        if (d.collected || d.distTo(pp) > 28 || out.some((o) => o.key.startsWith('ask-') && Math.hypot(o.x - d.pos.x, o.z - d.pos.z) < 0.5)) continue;
        out.push({ key: 'dog-' + d.id, x: d.pos.x, y: d.pos.y + d.height + 0.9, z: d.pos.z, label: '' });
      }
    }
    return out;
  },

  /** For the notebook beside the map. */
  journal() {
    const out = [];
    for (const e of ERRANDS) if (S(e.id).st === 1) out.push({ title: e.title, text: this.text(e), on: e.id === save.track });
    const ths = threads.steps();
    for (const t of ths) if (!t.done) out.push({ title: t.title, text: t.text, on: save.track === 't:' + t.id });
    const d = this.dogThread();
    if (d) out.push({ title: d.title, text: d.text, on: save.track === 'dogs' });
    const th = G.evidence && G.evidence.entry(); // THE THEORY, a page of its own
    if (th) out.push(th);
    for (const n of save.notes.slice(-7).reverse()) out.push({ note: n });
    for (const t of ths) if (t.done) out.push({ title: t.title, text: t.text, done: true });
    for (const e of ERRANDS) if (S(e.id).st === 2) out.push({ title: e.title, text: e.done, done: true });
    const pick = th ? THEORY_THREAD.pick[document.body.classList.contains('touch') ? 'touch' : 'keys'] : '';
    return { entries: out, done: this.doneCount(), total: ERRANDS.length, pick };
  },

  refresh() {
    this.t = 0;
    if (G.hooks.refreshTasks) G.hooks.refreshTasks();
  },

  /** A thrown thing has come to rest. Was that the dumpster, from the roof? */
  landed(prop) {
    if (!prop.fromRoof) return;
    const t = prop.body.translation();
    if (inRect(DUMPSTER, t.x, t.z) && t.y < 1.5) {
      prop.fromRoof = false;
      achieve('hoops');
      this.feat('dumpster');
    }
  },

  update(dt) {
    this.t -= dt;
    threads.update(dt);
    const p = G.player.pos;
    if (this.t <= 0) {
      this.t = 0.2;
      // places that give him ideas
      for (const e of ERRANDS) {
        if (!e.spot || S(e.id).st || !this.available(e)) continue;
        if (inRect(e.spot.r, p.x, p.z) && p.y >= (e.spot.yMin ?? -9) && G.mode === 'play' && G.meltdown <= 0) {
          dustinSays(e.spot.say);
          this.start(e);
        }
      }
      // things thrown off the roof
      for (const pr of G.props.list) {
        if (!pr.fromRoof || pr.held) continue;
        const v = pr.body.linvel();
        if (Math.hypot(v.x, v.y, v.z) < 0.6) { this.landed(pr); pr.fromRoof = false; }
      }
      // the dogs have got to the next chapter and nobody has been to look
      const D = G.dogs, beat = save.pack.beat;
      if (D && save.dogsMet && D.beatReady() && this.nudged !== beat) {
        this.nudgeT += 0.2;
        if (this.nudgeT > 6 && G.mode === 'play') {
          this.nudged = beat;
          this.nudgeT = 0;
          if (!this.tracked()) save.track = 'dogs';
          if (!inRect([-20, -22, -12, -14], p.x, p.z)) G.ui.toast(DOG_THREAD.nudge[0], DOG_THREAD.nudge[1], 'lead');
        }
      } else this.nudgeT = 0;
      this.leads = this.targets();
      if (G.beacons) G.beacons.setLeads(this.leads);
    }
    // the line on screen, and which way
    const tr = this.tracker();
    let ang = null, dist = 0, dy = 0;
    if (tr.target) {
      const dx = tr.target.x - p.x, dz = tr.target.z - p.z, yaw = G.player.yaw;
      dist = Math.hypot(dx, dz);
      dy = tr.target.y - 1.5 - p.y;
      ang = Math.atan2(dx * Math.cos(yaw) - dz * Math.sin(yaw), -dx * Math.sin(yaw) - dz * Math.cos(yaw));
    }
    G.ui.setTracker(tr.title, tr.text, ang, dist, dy, tr.also || '');
  },
};
