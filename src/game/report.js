// After the credits: Marge reads her show report to Dustin, in his office. It
// is staged like the HR presentation (src/game/wanted.js), from his chair, and
// nothing in it is played: she reads, and a press of GO's button skips it. The
// pack sits in if it was invited, and Pat From HR if the file was full.
//
// The report is what actually happened in the show (G.showResult), in order,
// up to REPORT.most of the cues that went wrong and then "and others", each
// with the name of whoever on stage it hit. A clean
// show still gets one thing found; a skipped show gets the one she called. A
// night with cue 17 gets its line after the sixteen.

import { G, pick } from '../state.js';
import { REPORT, SHOW } from '../data/cast.js';
import { story } from './story.js';
import { wanted } from './wanted.js';

const SEAT = { x: -16.8, z: -17.6, yaw: -Math.PI / 2 }; // his chair, facing east
const STAND = { x: -13.3, z: -16.4 }; // where a presenter stands
const PAT = { x: -13.2, z: -18.6 };
const DOGS = [[-13.9, -17.4], [-13.8, -15.5], [-14.2, -18.4]];

function fade(to, secs = 0.25) {
  const el = document.getElementById('fade');
  if (!el) return;
  el.style.transitionDuration = secs + 's';
  el.style.opacity = String(to);
}

const cueName = (k, num) => `${SHOW.names[k]} ${num}`;

export const report = {
  on: false, pace: 1, t: 0, i: 0, nextAt: 0, lines: [],

  /**
   * What is read out, as [{ who: 'marge' | 'pat', text }].
   * @param {object} d  result: the show's result, or null; skipped; pat; dogs
   */
  script({ result, skipped = false, pat = false, dogs = false }) {
    const R = REPORT, out = [], say = (text, who = 'marge') => out.push({ who, text });
    const n = (pair, k) => (k === 1 ? pair[0] : pair[1].replace('{n}', k));
    if (skipped || !result) {
      say(R.openSkipped);
      R.skipped.forEach((t) => say(t));
    } else {
      say(R.open.replace('{of}', result.total));
      const wrong = result.wrong || [];
      wrong.slice(0, R.most).forEach((w) => say(R.wrong[w.k][w.how].replace('{cue}', cueName(w.k, w.num)).replace('{who}', w.who || SHOW.react.nobody)));
      if (wrong.length > R.most) say(n(R.others, wrong.length - R.most));
      if (result.his) say(n(R.his, result.his));
      if (result.fogAsked) say(result.fogKilled ? R.fogKilled : R.fogLeft);
      if (result.held) say(R.held);
      // a clean show: she finds something anyway, and it is not his
      if (result.on >= result.total) { say(R.clean); say(pick(R.found)); }
      // and the one that was not in the book (src/game/show.js): not one of them, so after them
      if (result.c17) say(R.c17[result.c17]);
    }
    if (pat) say(R.pat, 'pat');
    if (dogs) say(R.dogs);
    say(R.close);
    return out;
  },

  /** The credits are over. done() is the next morning. */
  start(done) {
    if (this.on) return;
    const pl = G.player;
    this.on = true; this.done = done;
    this.t = 0; this.i = 0; this.nextAt = 1.6;
    const pat = G.endingTier === 'bad', pack = story.thanked('dogs') ? G.dogs.list.filter((x) => x.collected).slice(0, DOGS.length) : [];
    this.lines = this.script({ result: G.showResult, skipped: story.get('show') === 'skipped', pat, dogs: pack.length > 0 });

    G.mode = 'report';
    G.voice.hush();
    G.ui.show(null);
    G.ui.hud(true);
    G.ui.touch(G.input.touch);
    G.input.enabled = true;
    pl.locked = true;
    pl.teleport(SEAT.x, 0.1, SEAT.z, SEAT.yaw);
    // Marge comes to him, for once
    const m = (this.marge = G.npcs.find((x) => x.id === 'marge'));
    if (m) {
      this.was = { x: m.pos.x, y: m.pos.y, z: m.pos.z, yaw: m.yaw, state: m.state, base: m.baseState };
      m.pos.set(STAND.x, 0.05, STAND.z);
      m.yaw = -Math.PI / 2;
      m.state = m.baseState = 'scripted';
      m.sync();
    }
    this.pat = pat && wanted.seatPat(true, [PAT.x, 0.05, PAT.z, -Math.PI / 2]);
    this.pack = new Map(pack.map((dog, i) => { const st = { state: dog.state, next: dog.nextState }; dog.state = 'scripted'; dog.snapTo(DOGS[i][0], DOGS[i][1], 0.3); return [dog, st]; }));
    fade(1, 0);
    G.after(0.15, () => fade(0, 1.2));
    G.ui.toast(REPORT.title[0], REPORT.title[1], 'lead');
  },

  speak(l) {
    const m = this.marge, v = (m && m.def.voice) || {};
    if (l.who === 'pat') return G.voice.say({ who: 'Pat From HR', text: l.text, pitch: 0.9, rate: 1.05, color: '#9fc4ff', seed: 9 });
    return G.voice.say({ who: m ? m.name : 'Marge', text: l.text, pitch: v.pitch || 1, rate: v.rate || 1, color: m ? m.color : '#ffe14a', seed: m ? m.seed : 3 });
  },

  update(dt) {
    if (!this.on) return;
    this.t += dt * this.pace;
    if (this.t >= this.nextAt) {
      if (this.i >= this.lines.length) return this.finish();
      this.nextAt = this.t + this.speak(this.lines[this.i++]) + 0.7;
    }
    if (this.t > 0.6 && G.input.pressed('interact')) return this.finish();
    G.ui.setPrompt(G.input.touch ? 'USE' : 'E', REPORT.skip);
    const cam = G.gfx.camera;
    cam.position.set(SEAT.x, 1.25, SEAT.z);
    cam.lookAt(STAND.x, 1.35, (STAND.z + PAT.z) / 2 + 0.6);
  },

  /** Read, or skipped. Everybody goes back where they were. */
  finish() {
    if (!this.on) return;
    this.on = false;
    G.voice.hush();
    const m = this.marge, w = this.was;
    if (m && w) { m.pos.set(w.x, w.y, w.z); m.yaw = w.yaw; m.state = w.state; m.baseState = w.base; m.sync(); }
    if (this.pat) wanted.seatPat(false);
    for (const [dog, st] of this.pack || []) { dog.state = st.state; dog.nextState = st.next; }
    this.pat = false; this.pack = null; this.was = null;
    G.player.locked = false;
    G.ui.setPrompt(null);
    const done = this.done;
    this.done = null;
    if (done) done();
  },
};
