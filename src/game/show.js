// The show. Calling places puts Dustin on headset at the stage manager's desk,
// looking at the stage; Marge calls ten cues and he presses GO on each. It
// takes about a minute and a half, it cannot be failed, and whatever the day
// left behind turns up in it (SHOW in src/data/cast.js). When it is over the
// curtain call follows, with one card about how it went.
//
// Time in here is show time: `pace` stretches or squeezes it, and `window` is
// how long after Marge's "go" a press still counts. A press that is not on a
// cue of his is one of: early (the next cue runs now, wrong), on Other Dustin's
// "go" (the next cue is his, not Dustin's), or on a "go" Marge should not have
// called (a casino night: the headliner is dealing a hand).

import * as THREE from 'three';
import { G, pick } from '../state.js';
import { SHOW, DIVA } from '../data/cast.js';
import { story } from './story.js';
import { addScore, achieve } from './rules.js';
import { wanted } from './wanted.js';

const EYE = [9.4, 2.75, -17.9], LOOK = [-1.5, 1.9, -12.6]; // from the desk, across the stage
const POOLS = [[-5.4, -13.2], [0, -12.4], [5.4, -13.2]];
const EXIT = [10.6, -9.2]; // where a light ends up when a cue is called wrong

function fade(to, secs = 0.25) {
  const el = document.getElementById('fade');
  if (!el) return;
  el.style.transitionDuration = secs + 's';
  el.style.opacity = String(to);
}

export const show = {
  on: false, window: 0.6, pace: 1,
  t: 0, ev: [], cues: [], cur: null, fake: 0, trap: null, kill: 0, label: '', result: null,

  /** Lights on the stage floor: three pools and the one that misses. Made the first time. */
  rig() {
    if (this.g) return;
    const g = (this.g = new THREE.Group());
    const disc = (x, z, r) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.position.set(x, 1.04, z);
      g.add(m);
      return m;
    };
    this.pools = POOLS.map(([x, z]) => disc(x, z, 3));
    this.exit = disc(EXIT[0], EXIT[1], 1.1);
    G.gfx.scene.add(g);
  },

  /** Put a cue's look on the stage; a wrong one lights the exit sign instead. */
  look(n, right) {
    const c = SHOW.cues[n - 1] || [0, 0, 0];
    this.pools.forEach((p, i) => p.material.color.setHex(right ? c[i] : 0x050505));
    this.exit.material.color.setHex(right ? 0x000000 : 0x30ff60);
  },

  head(who, text) {
    const n = G.npcs.find((x) => x.id === who), v = (n && n.def.voice) || {};
    G.voice.say({ who: `${n ? n.name : who} (headset)`, text, pitch: v.pitch || 1, rate: v.rate || 1, color: n ? n.color : '#ffe14a', seed: n ? n.seed : 3 });
  },

  /** Places. done() is what happens after the blackout. */
  start(done) {
    if (this.on) return;
    const S = SHOW, H = S.headset;
    this.rig();
    this.on = true; this.done = done;
    this.t = 0; this.ev = []; this.cues = []; this.cur = null; this.fake = 0; this.trap = null; this.kill = 0; this.label = H.wait;
    this.said = {}; this.his = 0; this.fogAsked = false; this.fogKilled = false; this.trapped = false;
    const at = (t, fn) => this.ev.push({ t, fn });
    const fog = story.get('fog'), house = story.get('casino') === 'house', theatre = story.get('casino') === 'theatre';
    const hr = wanted.tier() === 'bad';

    G.mode = 'show';
    G.player.locked = true;
    G.voice.hush();
    G.ui.setPrompt(null);
    G.ui.toast(S.title[0], S.title[1], 'lead');
    G.sound.sfx('task');
    this.g.visible = true;
    this.look(0, true);
    wanted.crowd(true);
    const d = G.diva;
    if (d && !d.rag) { d.pos.set(0, 1, -12.4); d.state = 'perform'; d.baseState = 'perform'; }

    at(1.2, () => this.head('marge', H.open));
    let t = 4.5;
    S.cues.forEach((_, i) => {
      const n = i + 1, c = { n, state: 'wait', his: false, sb: t };
      this.cues.push(c);
      let go = t + 3;
      at(t, () => { this.head('marge', H.standby.replace('{n}', n)); this.label = H.standbyLabel.replace('{n}', n); c.state = 'standby'; });
      // people talk over a standby
      if (n === S.at.kyle) at(t + 0.9, () => this.head('kyle', H.kyle));
      if (n === S.at.hr && hr) at(t + 0.9, () => G.voice.say({ who: 'Pat From HR (headset)', text: H.hr, pitch: 1.1, rate: 1, color: '#9fc4ff', seed: 9 }));
      if (n === S.at.pack && story.thanked('dogs')) at(t + 0.7, () => { G.sound.sfx('squeak'); G.after(1.2, () => this.head('marge', H.pack)); });
      if (n === S.at.diva && house) {
        // she stops the number to deal a hand to row A: Marge calls it anyway, and it is not to be taken
        at(t + 0.9, () => G.voice.say({ who: d ? d.name : 'The headliner', text: pick(DIVA.onStage).t, pitch: 1.25, rate: 1.05, color: d ? d.color : '#ff9ad5', seed: 5 }));
        const called = go;
        at(called, () => { this.head('marge', H.go.replace('{n}', n)); this.trap = { c, until: called + 2.4 }; this.trapped = true; this.label = H.goLabel.replace('{n}', n); });
        at(go + 2.4, () => { this.trap = null; this.label = H.holdLabel; });
        go += 4.6;
        at(go, () => { if (c.state === 'standby') { this.head('marge', H.now); this.open(c); } });
      } else {
        at(go, () => { if (c.state === 'standby') { this.head('marge', H.go.replace('{n}', n)); this.open(c); } });
      }
      // and between cues the day arrives
      if (S.at.fake.includes(n)) at(go + 2.5, () => { this.head('otherdustin', H.fake); this.fake = this.t + 1.4; });
      if (n === S.at.diva && theatre) at(go + 2.2, () => G.voice.say({ who: d ? d.name : 'The headliner', text: H.sands, pitch: 1.25, rate: 1.05, color: d ? d.color : '#ff9ad5', seed: 5 }));
      if (n === S.at.fog && fog === 'left') {
        at(go + 1.6, () => { G.showFog = 1; G.sound.sfx('whiteout'); this.head('marge', H.fog); this.kill = this.t + 5; this.fogAsked = true; G.ui.toast(S.fog[0], S.fog[1], 'bad'); });
        go += 3;
      }
      if (n === S.at.fog && fog === 'fixed') at(go + 1.8, () => this.head('kyle', H.fogFixed));
      t = go + 5.2;
    });
    at(t, () => {
      this.head('marge', H.close);
      this.label = '';
      this.look(0, true);
      // the blackout is not quite black if somebody was said good night to
      fade(story.thanked('ghost') ? 0.9 : 1, 1.6);
      if (story.thanked('ghost')) G.after(1.4, () => G.ui.toast(S.ghost[0], S.ghost[1]));
      if (story.thanked('lou')) G.after(story.thanked('ghost') ? 3.4 : 1.4, () => G.ui.toast(S.lou[0], S.lou[1]));
    });
    at(t + (story.thanked('lou') || story.thanked('ghost') ? 6 : 4), () => this.finish());
    this.ev.sort((a, b) => a.t - b.t);
  },

  open(c) {
    c.state = 'open';
    c.goAt = this.t;
    this.cur = c;
    this.label = SHOW.headset.goLabel.replace('{n}', c.n);
  },

  /** A cue has run, one way or another: 'on' | 'early' | 'late'. */
  resolve(c, how) {
    const S = SHOW, H = S.headset;
    c.state = how;
    if (this.cur === c) this.cur = null;
    const good = how === 'on' && !c.his;
    this.look(c.n, how === 'on');
    this.label = H.wait;
    if (good) { addScore(S.points); G.sound.sfx('select'); G.ui.toast(S.toast.on[0].replace('{n}', c.n), `+${S.points}`); }
    else { G.sound.sfx('error'); const tt = c.his && how === 'on' ? S.toast.his : S.toast[how]; G.ui.toast(tt[0].replace('{n}', c.n), tt[1], 'bad'); }
    // Marge has one thing to say about each kind, once
    const kind = good ? 'on' : how === 'on' ? 'early' : how;
    if (!this.said[kind]) { this.said[kind] = 1; G.after(0.9, () => { if (this.on) this.head('marge', H[kind]); }); }
  },

  update(dt) {
    if (!this.on) return;
    const S = SHOW;
    this.t += dt * this.pace;
    while (this.ev.length && this.ev[0].t <= this.t) this.ev.shift().fn();
    if (!this.on) return;

    const press = G.input.pressed('interact');
    const c = this.cur;
    if (this.kill) {
      if (press) { this.kill = 0; this.fogKilled = true; G.showFog = 0; G.sound.sfx('select'); G.ui.toast(S.fogKilled[0], S.fogKilled[1]); }
      else if (this.t > this.kill) { this.kill = 0; G.after(4, () => { G.showFog = 0; }); }
    } else if (c && c.state === 'open') {
      if (press) this.resolve(c, 'on');
      else if (this.t - c.goAt > this.window) this.resolve(c, 'late');
    } else if (press) {
      const next = this.cues.find((x) => x.state === 'wait' || x.state === 'standby');
      if (this.fake && this.t < this.fake) {
        // that one was Other Dustin's
        this.fake = 0; this.his++;
        if (next) next.his = true;
        G.sound.sfx('error');
        G.ui.toast(S.toast.fake[0], S.toast.fake[1], 'bad');
      } else if (next && next.state === 'standby') this.resolve(next, 'early'); // on a standby, or on a go that was not to be taken
    }
    if (this.fake && this.t >= this.fake) this.fake = 0;

    const key = G.input.touch ? 'USE' : 'E';
    G.ui.setPrompt(this.label ? key : null, this.kill ? S.headset.killLabel : S.headset.button, this.kill ? '' : this.label);
    G.gfx.camera.position.set(EYE[0], EYE[1], EYE[2]);
    G.gfx.camera.lookAt(LOOK[0], LOOK[1], LOOK[2]);
  },

  /** Blackout. Tidy the stage away and hand over to the curtain call. */
  finish() {
    const on = this.cues.filter((c) => c.state === 'on' && !c.his).length;
    this.on = false;
    this.result = { on, his: this.his, early: this.cues.filter((c) => c.state === 'early').length, late: this.cues.filter((c) => c.state === 'late').length, fogAsked: this.fogAsked, fogKilled: this.fogKilled, trapped: this.trapped };
    G.showResult = this.result;
    story.set('show', on);
    if (on === this.cues.length) achieve('go');
    this.tidy();
    G.mode = 'play';
    const done = this.done;
    this.done = null;
    if (done) done();
    fade(0, 1.2);
  },

  /** Whatever the show put up comes down. Safe to call when there was none. */
  tidy() {
    this.on = false;
    this.ev = []; this.cur = null; this.kill = 0; this.fake = 0; this.trap = null;
    G.showFog = 0;
    if (this.g) this.g.visible = false;
    wanted.crowd(false);
    G.player.locked = false;
    G.ui.setPrompt(null);
  },
};
