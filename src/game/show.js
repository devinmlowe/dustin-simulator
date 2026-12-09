// The show. Calling places puts Dustin on headset at the stage manager's desk,
// looking at the stage; Marge calls the cues and he presses GO on each. It
// takes about a minute and a half, it cannot be failed, and whatever the day
// left behind turns up in it (SHOW in src/data/cast.js). When it is over the
// curtain call follows, with one line about how it went.
//
// There is one rule, and Marge says it before the first cue: a cue is hers to
// call. The cue light on the desk is red on her "standby" and green on her
// "go", and it is never green for anybody else. The cues are lights, sound and
// fly; they start slow, close up, run four in a row and end on the blackout,
// called alone.
//
// Time in here is show time: `pace` stretches or squeezes it, and `window` is
// how long after the light goes green a press still counts. The light goes
// green when Marge's "go" is heard, or `grace` after it was due if the speech
// engine does not say. A press that is not on green is one of: early (the next
// cue on standby runs now, wrong) or on Other Dustin's "go" (the next cue is
// his, not Dustin's).
//
// On the stage are the headliner and the three actors who live there. Every
// cue has a stage picture (`pic` in SHOW.cues): a mark and a pose for each of
// them, and they walk to it when the cue runs right. A cue that runs wrong
// gets a reaction instead (SHOW.react), from wherever they were standing: a
// wrong lights cue leaves them in the dark and whoever is nearest walks to the
// exit sign to be lit; the car horn has Gerald at the lip of the stage looking
// for the car; the drop lands on whoever is under it. The next cue that runs
// right puts them back in a picture.
//
// Cue 17. On a night the theory was presented that day (wherever: save.story.theory.end),
// the sixteenth gives the blackout and holds it, even when the Narrator is due, and
// in the dark Marge calls one more. It is not in the book: on GO the stage is drawn
// in its lines for one second (fx.wire), out of the black, and it cannot be failed.
// It stays out of the sixteen: the count, the score and Go. It is a toast when it
// runs and a line in the report. On the night the Narrator is due, the picture comes
// back to the bows lit, a little of the colour gone (`HINT`), the four on stage
// mannequins, and the Narrator already among them, his back to the house
// (src/game/narrator.js carries on from there). Otherwise it goes black again.

import * as THREE from 'three';
import { G, pick, rand } from '../state.js';
import { ZONES } from '../world/map.js';
import { SHOW, DIVA, CAST as PEOPLE } from '../data/cast.js';
import { story } from './story.js';
import { addScore, achieve } from './rules.js';
import { wanted } from './wanted.js';
import { poseHumanoid, seatHumanoid, makeHumanoid } from './models.js';

const EYE = [9.4, 2.75, -17.9], LOOK = [-1.5, 1.9, -12.6]; // from the desk, across the stage
const POOLS = [[-5.4, -13.2], [0, -12.4], [5.4, -13.2]];
const EXIT = [10.6, -9.2]; // where a light ends up when a cue is called wrong
// the drop: out of sight, in behind her, and where it lands when the cue is wrong
const DROP = { out: [0, 11.5, -14.4], in: [0, 3.6, -14.4], on: [0, 3.1, -12.2] };
// the deck the house can see: wing to wing, upstage wall to the lip of the apron
const STAGE = [-8.5, -20, 8.5, -6.5];
const CAST = ['chadwick', 'brynleigh', 'gerald']; // on with the headliner; everybody else is off
// a mark: which pool of light, as an actor facing the house has them, and where in it. `in` is toward centre stage.
const POOL = { right: 0, centre: 1, left: 2 };
const SPOT = { up: [0, -2.4], down: [0, 1.6], in: [1.7, 0], out: [-1.5, 0] };
const FRONT = [[-2.4, -5.4], [2.4, -5.4]]; // her guards, on the house floor in front of the apron
const LIP = -7.6; // how far downstage somebody goes to look for a car
const WING = [11.1, -18.2]; // by the desk, behind Dustin: for whoever lives on the stage and is not in the show
const KENNEL = [10.9, -17.5]; // and for a dog that has followed him on
const LAMP = { off: 0x1a1a1a, red: 0xff3b30, green: 0x3dff6e };
const BOWS = [0xc8781e, 0xe08a26, 0xc8781e]; // the bows' light, amber, when cue 17 brings it back for the Narrator
const HINT = 0.22; // how much of the colour has gone when it does: a hint, reached over a second and a half, then held
// the house: where somebody who is out there at places sits down, and the empty seats they can take, between the
// figures that fill it (src/game/wanted.js: six to a row, in the first six rows of the eight)
const HOUSE = [-10.5, -6.5, 10.5, 10];
const SEATS = [];
for (let row = 0; row < 8; row++) {
  const xs = row < 6 ? [2.4, 4.8, 7.1] : [2.4, 3.6, 4.8, 6, 7.1, 8.2];
  for (const x of xs) for (const sx of [-1, 1]) SEATS.push([sx * x, -2.5 + row * 1.5 + 0.25]);
}

function fade(to, secs = 0.25) {
  const el = document.getElementById('fade');
  if (!el) return;
  el.style.transitionDuration = secs + 's';
  el.style.opacity = String(to);
}

export const show = {
  on: false, window: 0.6, grace: 0.35, pace: 1,
  t: 0, ev: [], cues: [], cur: null, fake: 0, kill: 0, label: '', light: 'off', result: null,

  /** What the show puts on the stage: three pools of light, the one that misses, the drop, and the cue light. Made the first time. */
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
    this.drop = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshBasicMaterial({ color: 0x7a1420, side: THREE.DoubleSide }));
    g.add(this.drop);
    // the cue light, on the desk in front of him
    const eye = new THREE.Vector3(...EYE), dir = new THREE.Vector3(...LOOK).sub(eye).normalize();
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: LAMP.off, fog: false }));
    this.lamp.position.copy(eye).addScaledVector(dir, 0.9).add(new THREE.Vector3(0, -0.3, 0));
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: 0x0c0c0c, fog: false }));
    box.position.copy(this.lamp.position).add(new THREE.Vector3(0, -0.05, 0));
    g.add(this.lamp, box);
    G.gfx.scene.add(g);
  },

  /** Is that spot on the deck? */
  onStage(x, y, z) {
    return x > STAGE[0] && x < STAGE[2] && z > STAGE[1] && z < STAGE[3] && y > 0.4 && y < 5;
  },

  /** Who is in the show. */
  cast() {
    return G.npcs.filter((n) => n === G.diva || CAST.includes(n.id));
  },

  /** A mark, as the data spells it ('left in'), as a place on the deck. */
  mark(name) {
    const [pool, spot] = name.split(' '), i = POOL[pool], [x, z] = POOLS[i], o = SPOT[spot] || [0, 0];
    return { pool: i, x: x - Math.sign(x) * o[0], z: z + o[1] };
  },

  /** The stage picture for cue `n`, or for places when it is 0: who stands where, in what pose. */
  picture(n) {
    const pic = n ? SHOW.cues[n - 1].pic : SHOW.places;
    return Object.entries(pic).map(([who, at]) => {
      const [mark, pose] = at.split(': ');
      return { who, npc: who === 'star' ? G.diva : G.npcs.find((q) => q.id === who), pose, ...this.mark(mark) };
    });
  },

  /** Send the cast to cue `n`'s picture, with `secs` of show time to get there; none puts them on it. */
  block(n, secs = 0) {
    this.pic = n;
    for (const m of this.picture(n)) {
      const q = m.npc;
      if (!q) continue;
      if (!secs && !q.rag && q.state !== 'getup') q.pos.set(m.x, 1, m.z);
      this.send(q, m.x, m.z, m.pose, secs);
    }
  },

  /** One of the cast, to a spot and a pose, with `secs` of show time to get there. */
  send(q, x, z, pose, secs) {
    const up = !q.rag && q.state !== 'getup';
    // metres a second of show time; whoever is on the floor walks it at an ordinary pace when they are up
    q.mark = { x, z, pose, rate: up && secs ? Math.hypot(x - q.pos.x, z - q.pos.z) / secs : 3, speed: 0 };
  },

  /**
   * A cue has run wrong, and the people on stage have noticed. Who it hit goes
   * by where they are standing (the mark they are on, or on the way to), and
   * that is who is returned.
   */
  react(c) {
    const R = SHOW.react, cast = this.cast().filter((q) => q.mark);
    const nearest = ([x, z]) => cast.reduce((a, q) => (!a || Math.hypot(q.mark.x - x, q.mark.z - z) < Math.hypot(a.mark.x - x, a.mark.z - z) ? q : a), null);
    let who = null;
    if (c.k === 'lights') {
      // in the dark, all of them; and the one nearest the only light there is goes and stands in it
      who = nearest(EXIT);
      for (const q of cast) {
        if (q === who) this.send(q, EXIT[0], EXIT[1], R.lights.pose, R.walk);
        else q.mark.pose = R.lights.rest;
      }
    } else if (c.k === 'sound') {
      // there is a car in the second act. This is not the second act
      who = cast.find((q) => q.id === R.sound.who) || null;
      if (who) this.send(who, who.mark.x, LIP, R.sound.pose, R.walk);
    } else {
      who = nearest([DROP.on[0], DROP.on[2]]);
      if (who) who.mark.pose = R.fly.pose;
    }
    return who;
  },

  /** The cast is the show's for as long as it runs: on every frame, whoever is on their feet is on the way to their mark or on it. */
  direct() {
    for (const q of this.cast()) {
      if (!q.mark) continue;
      if (!this.moved.has(q)) this.moved.set(q, q.baseState);
      q.baseState = 'mark';
      q.mark.speed = q.mark.rate * this.pace;
      if (!q.rag && q.state !== 'getup') q.state = 'mark';
    }
  },

  /**
   * The stage is for the show. Her guards stand in front of it and face the
   * house; whoever is not performing is in their own part of the building, or
   * by the desk if the stage is where they live, and whoever is out in the
   * house takes an empty seat and stays in it. Run on places and on every
   * frame after, so nobody wanders or lands back on.
   */
  clear() {
    const moved = (this.moved = this.moved || new Map());
    const keep = (n) => { if (!moved.has(n)) moved.set(n, n.baseState); };
    const where = (n) => (n.rag ? n.rag.bodies.torso.translation() : n.pos);
    (G.guards || []).forEach((g, i) => {
      keep(g);
      g.baseState = 'post';
      if (g.rag) return; // on the way down; they take the post when they are up
      if (g.state !== 'getup') g.state = 'post';
      g.pos.set(FRONT[i][0], 0.05, FRONT[i][1]);
      g.yaw = 0;
    });
    for (const n of G.npcs) {
      const d = n.def;
      if (n.gone || d.entourage || d.statue || n === G.diva || CAST.includes(n.id)) continue;
      const p = where(n), on = this.onStage(p.x, p.y, p.z);
      if (n.seated || (!on && n.home !== ZONES.stage && p.x > HOUSE[0] && p.x < HOUSE[2] && p.z > HOUSE[1] && p.z < HOUSE[3] && p.y < 1.2)) {
        if (!n.seated) this.seat(n, p);
        keep(n);
        n.baseState = 'scripted';
        if (n.rag) n.getUp();
        if (n.state !== 'getup') n.state = 'scripted';
        n.pos.set(n.seated[0], 0.05, n.seated[1]);
        continue;
      }
      if (n.home === ZONES.stage) {
        keep(n);
        n.baseState = 'scripted';
        if (n.rag) { if (!on) continue; n.getUp(); }
        if (n.state !== 'getup') n.state = 'scripted';
        n.pos.set(WING[0], 1, WING[1]);
      } else if (on) {
        if (n.rag) n.getUp();
        const r = n.home.r;
        n.pos.set(rand(r[0], r[2]), n.home.y || 0, rand(r[1], r[3]));
        n.target = { x: n.pos.x, z: n.pos.z };
        n.release();
      }
    }
    for (const dog of (G.dogs && G.dogs.list) || []) if (this.onStage(dog.pos.x, dog.pos.y, dog.pos.z)) dog.snapTo(KENNEL[0] + rand(-0.4, 0.4), KENNEL[1] + rand(-0.4, 0.4), 1);
  },

  /**
   * Somebody in the house, at `p`, takes the nearest empty seat (`n.seated`: where it is), and is put back where they
   * were when they are let go. Pat From HR has a seat of her own, in row A, and is in it already.
   */
  seat(n, p) {
    const taken = new Set(G.npcs.filter((q) => q.seated).map((q) => q.seated));
    let best = n.def.hr ? [p.x, p.z] : null, bd = 1e9;
    for (const s of best ? [] : SEATS) {
      const d = Math.hypot(s[0] - p.x, s[1] - p.z);
      if (!taken.has(s) && d < bd) { bd = d; best = s; }
    }
    n.seatFrom = [p.x, p.z];
    n.seated = best || [p.x, p.z];
  },

  /** And back: the guards circle her again, whoever was by the desk is let go, whoever was seated stands where they were, and the cast is its own again. */
  unclear() {
    if (!this.moved) return;
    // she goes on with the number, centre stage, as she does after every show
    const d = G.diva;
    if (d && this.moved.has(d)) {
      this.moved.set(d, 'perform');
      if (!d.rag) d.pos.set(POOLS[1][0], 1, POOLS[1][1]);
    }
    for (const [n, base] of this.moved) {
      if (n.seated) {
        // on their feet at once: the curtain call does not move anybody about (src/main.js)
        n.seated = null;
        n.pos.set(n.seatFrom[0], 0.05, n.seatFrom[1]);
        n.target = { x: n.pos.x, z: n.pos.z };
        seatHumanoid(n.h, false);
        poseHumanoid(n.h, 'idle', 0);
        n.sync();
      }
      n.baseState = base;
      n.mark = null;
      if (n.state === 'post' || n.state === 'scripted' || n.state === 'mark') n.release();
      // a guard is back at her side at once: the curtain call does not wait for him to walk it
      const b = n.boss;
      if (b && !n.rag && !b.rag) n.pos.set(b.pos.x + Math.cos(n.slot) * 1.3, b.pos.y, b.pos.z + Math.sin(n.slot) * 1.3);
    }
    this.moved = null;
  },

  /** Put a lights cue's look on the stage; a wrong one lights the exit sign instead. */
  look(c, right) {
    const l = (c && c.def.look) || [0, 0, 0];
    this.pools.forEach((p, i) => p.material.color.setHex(right ? l[i] : 0x050505));
    this.exit.material.color.setHex(right ? 0x000000 : 0x30ff60);
  },

  /** Send the drop 'in', 'out', or 'on' her. */
  fly(to, snap = false) {
    this.dropTo = to;
    if (snap) this.drop.position.set(...DROP[to]);
  },

  head(who, text, opts) {
    const n = G.npcs.find((x) => x.id === who), v = (n && n.def.voice) || {};
    return G.voice.say({ who: `${n ? n.name : who} (headset)`, text, pitch: v.pitch || 1, rate: v.rate || 1, color: n ? n.color : '#ffe14a', seed: n ? n.seed : 3, ...opts });
  },

  /** What a cue is called: "Lights 4". */
  name(c) {
    return `${SHOW.names[c.k]} ${c.num}`;
  },

  /** Places. done() is what happens after the blackout. */
  start(done) {
    if (this.on) return;
    const S = SHOW, H = S.headset, T = S.tempo;
    this.rig();
    this.on = true; this.done = done;
    this.t = 0; this.ev = []; this.cues = []; this.cur = null; this.fake = 0; this.kill = 0; this.label = H.wait; this.light = 'off';
    this.said = {}; this.his = 0; this.notes = 0; this.wrong = []; this.fogAsked = false; this.fogKilled = false; this.held = false;
    // the theory was presented today: there is a seventeenth, after the blackout
    this.c17 = story.theory.end ? { state: 'wait', called: null } : null;
    this.hint = false;
    const at = (t, fn) => this.ev.push({ t, fn });
    const fog = story.get('fog'), house = story.get('casino') === 'house', theatre = story.get('casino') === 'theatre';
    const hr = wanted.endTier() === 'bad';

    G.mode = 'show';
    G.player.locked = true;
    this.clear();
    G.voice.hush();
    G.ui.setPrompt(null);
    G.ui.toast(S.title[0], S.title[1], 'lead');
    G.sound.sfx('task');
    this.g.visible = true;
    this.look(null, true);
    this.fly('out', true);
    wanted.crowd(true, true);
    this.pat = hr && wanted.seatPat(true);
    const d = G.diva;
    this.block(0);
    this.direct();
    const divaSays = (text) => G.voice.say({ who: d ? d.name : 'The headliner', text, pitch: 1.25, rate: 1.05, color: d ? d.color : '#ff9ad5', seed: 5 });

    const count = {};
    S.cues.forEach((def, i) => { count[def.k] = (count[def.k] || 0) + 1; this.cues.push({ n: i + 1, k: def.k, num: count[def.k], def, state: 'wait', his: false, hold: false }); });
    const standby = (c) => { if (c.state === 'wait') c.state = 'standby'; };
    const fake = (secs) => { this.head('otherdustin', H.fake); this.fake = this.t + secs; };

    at(1.2, () => this.head('marge', H.open));
    let t = T.first;
    for (const c of this.cues) {
      const n = c.n, cue = this.name(c), part = c.def.part, prev = this.cues[n - 2];
      if (part === 'fast') {
        // four in a row: one standby for all of them, then nothing but "go"
        const run = this.cues.filter((x) => x.def.part === 'fast');
        if (c === run[0]) {
          at(t, () => { this.head('marge', H.run); this.label = H.runLabel; run.forEach(standby); });
          t += T.fast.lead;
        }
        const go = t;
        at(go, () => { if (c.state === 'standby') this.call(c, H.go); });
        // his last one lands in the middle of it
        if (S.at.fake.includes(n)) at(go + T.fast.step * 0.45, () => fake(T.fast.step * 0.4));
        t = go + T.fast.step;
        continue;
      }
      const last = part === 'last', P = last ? T.last : T[part];
      if (last) t += P.pause; // and then the one called alone
      let go = t + P.lead;
      at(t, () => { this.head('marge', (last ? H.last : H.standby).replace('{cue}', cue)); this.label = H.standbyLabel.replace('{cue}', cue); standby(c); });
      // people talk over a standby
      if (n === S.at.kyle) at(t + 0.9, () => this.head('kyle', H.kyle));
      if (n === S.at.hr && hr) at(t + 0.9, () => G.voice.say({ who: 'Pat From HR (headset)', text: H.hr, pitch: 1.1, rate: 1, color: '#9fc4ff', seed: 9 }));
      if (n === S.at.pack && story.thanked('dogs')) at(t + 0.7, () => { G.sound.sfx('squeak'); G.after(1.2, () => { if (this.on) this.head('marge', H.pack); }); });
      // his second one lands just after a standby, where a "go" would be
      if (prev && prev.def.part === 'mid' && S.at.fake.includes(prev.n)) at(t + P.lead * 0.45, () => fake(P.lead * 0.4));
      if (n === S.at.diva && house) {
        // she stops the number to deal a hand to row A, and Marge holds the cue until she is done
        at(t + 0.9, () => divaSays(pick(DIVA.onStage).t));
        at(go, () => { if (c.state === 'standby') { this.head('marge', H.hold); c.hold = true; this.held = true; this.label = H.holdLabel; } });
        go += 4.6;
        at(go, () => { c.hold = false; if (c.state === 'standby') this.call(c, H.now); });
      } else {
        at(go - 1, () => { if (c.state === 'standby') this.head('marge', H.pre.replace('{cue}', cue)); });
        at(go, () => { if (c.state === 'standby') this.call(c, H.go); });
      }
      // and between cues the day arrives
      if (S.at.fake.includes(n) && part === 'slow') at(go + P.gap * 0.5, () => fake(1.4)); // his first is early and slow
      if (n === S.at.diva && theatre) at(go + 1.6, () => divaSays(H.sands));
      if (n === S.at.fog && fog === 'left') {
        at(go + 1.6, () => { G.showFog = 1; G.sound.sfx('whiteout'); this.head('marge', H.fog); this.kill = this.t + 5; this.fogAsked = true; G.ui.toast(S.fog[0], S.fog[1], 'bad'); });
        go += 4;
      }
      if (n === S.at.fog && fog === 'fixed') at(go + 1.4, () => this.head('kyle', H.fogFixed));
      t = go + (last ? 0 : P.gap);
    }
    // after the blackout
    if (this.c17) {
      // in the dark, one more. What follows waits for it (run17)
      const C = S.c17, x = this.c17;
      at(t + 2.2, () => { this.head('marge', C.standby); x.state = 'standby'; this.label = H.standbyLabel.replace('{cue}', C.name); });
      at(t + 2.2 + T.last.lead, () => { if (x.state === 'standby') { x.called = this.t; this.head('marge', C.go, { cut: true, onStart: () => { if (this.on && x.state === 'standby') this.open17(); } }); } });
      this.ev.sort((a, b) => a.t - b.t);
      this.length = t + 2.2 + T.last.lead + 12;
      return;
    }
    const ghost = story.thanked('ghost'), lou = story.thanked('lou');
    at(t + 2.2, () => {
      this.head('marge', H.close);
      this.label = '';
      if (ghost) G.after(1.4, () => G.ui.toast(S.ghost[0], S.ghost[1]));
      if (lou) G.after(ghost ? 3.4 : 1.4, () => G.ui.toast(S.lou[0], S.lou[1]));
    });
    at(t + (lou || ghost ? 8 : 6), () => this.finish());
    this.ev.sort((a, b) => a.t - b.t);
    this.length = t + (lou || ghost ? 8 : 6);
  },

  /** The end of the show, from wherever it has got to: her close, and the two who were thanked, and the curtain call. */
  close(dt = 0) {
    const S = SHOW, H = S.headset, at = (d, fn) => { this.ev.push({ t: this.t + d, fn }); this.ev.sort((a, b) => a.t - b.t); };
    const ghost = story.thanked('ghost'), lou = story.thanked('lou');
    at(dt, () => {
      this.head('marge', H.close);
      this.label = '';
      if (ghost) G.after(1.4, () => G.ui.toast(S.ghost[0], S.ghost[1]));
      if (lou) G.after(ghost ? 3.4 : 1.4, () => G.ui.toast(S.lou[0], S.lou[1]));
    });
    at(dt + (lou || ghost ? 5.8 : 3.8), () => this.finish());
  },

  /** Cue 17's light goes green. */
  open17() {
    const x = this.c17;
    x.state = 'open';
    x.goAt = this.t;
    this.label = SHOW.headset.goLabel.replace('{cue}', SHOW.c17.name);
  },

  /**
   * Cue 17 runs: 'on' (GO on green) or 'late' (it ran itself). One second of
   * the stage in its lines, out of the black; then the bows for the Narrator,
   * or the black again; then Marge.
   */
  run17(how) {
    const x = this.c17, C = SHOW.c17, fx = G.gfx.fx;
    x.state = how;
    this.label = '';
    G.sound.sfx('select');
    G.ui.toast(C.toast[how][0], C.toast[how][1]);
    const due = !!(G.narrator && G.narrator.due());
    const at = (d, fn) => { this.ev.push({ t: this.t + d, fn }); this.ev.sort((a, b) => a.t - b.t); };
    fade(0, 0);
    fx.wire = 1;
    at(1, () => {
      fx.wire = 0;
      if (due) this.bowsBack();
      else fade(story.thanked('ghost') ? 0.9 : 1, 0);
    });
    at(1.8, () => {
      const m = G.npcs.find((n) => n.id === 'marge'), d = G.voice.estimate(C.after, (m && m.def.voice && m.def.voice.rate) || 1);
      this.head('marge', C.after);
      this.close(d + 0.5);
    });
  },

  /** After cue 17, on the Narrator's night: the bows, lit, a little grey, mannequins on the marks, and him among them. */
  bowsBack() {
    this.pools.forEach((p, i) => p.material.color.setHex(BOWS[i]));
    this.exit.material.color.setHex(0x000000);
    this.dummies(true);
    this.hint = true;
    if (G.narrator) G.narrator.stand();
  },

  /**
   * The costume shop mannequin's model, one on each of the four's marks, upright, in place of them; or the four
   * again. Each stands where its actor stands, every frame, until this is called with false.
   */
  dummies(on) {
    if (on && !this.dolls) {
      const look = PEOPLE.find((d) => d.id === 'mannequin').look;
      this.dolls = [0, 1, 2, 3].map(() => { const h = makeHumanoid(look); G.gfx.scene.add(h.group); h.group.visible = false; return h; });
    }
    this.dummy = on ? this.cast().slice(0, 4) : null;
    for (const q of this.cast()) { q.group.visible = !on || !this.dummy.includes(q); if (q.h.shadow) q.h.shadow.visible = q.group.visible; }
    (this.dolls || []).forEach((h, i) => { h.group.visible = !!on && !!this.dummy[i]; });
    this.pose();
  },

  /** The mannequins where their four are. */
  pose() {
    if (!this.dummy) return;
    this.dummy.forEach((q, i) => {
      const h = this.dolls[i], g = h.group;
      g.position.set(q.pos.x, q.pos.y, q.pos.z);
      g.rotation.y = q.yaw;
      g.scale.setScalar(h.scale);
      poseHumanoid(h, 'still', 0, 0);
    });
  },

  /** Nothing of cue 17 left on the picture: the colour, the mannequins, and the Narrator waiting among them. */
  unhint() {
    if (this.hint) G.gfx.fx.grey = 0;
    this.hint = false;
    G.gfx.fx.wire = 0;
    if (this.dummy) this.dummies(false);
    if (G.narrator && !G.narrator.on) G.narrator.unstand();
  },

  /** Marge says "go". The light goes green when she is heard, or soon after if nobody says so. */
  call(c, text) {
    c.called = this.t;
    this.head('marge', text, { cut: true, onStart: () => { if (this.on && this.cues.includes(c) && c.state === 'standby' && !this.kill) this.open(c); } });
  },

  open(c) {
    c.state = 'open';
    c.goAt = this.t;
    this.cur = c;
    this.label = SHOW.headset.goLabel.replace('{cue}', this.name(c));
  },

  /** A cue has run, one way or another: 'on' | 'early' | 'late'. */
  resolve(c, how) {
    const S = SHOW, H = S.headset, cue = this.name(c);
    c.state = how;
    if (this.cur === c) this.cur = null;
    const right = how === 'on', good = right && !c.his;
    const part = c.def.part, last = part === 'last';
    // on the night the Narrator is due, the last cue leaves the bows lit: the blackout does not come (src/game/narrator.js)
    // (but not on a night with cue 17: the sixteenth gives the blackout and holds it, and the seventeenth decides)
    const bows = last && G.narrator && G.narrator.due() && !this.c17;
    if (c.k === 'lights') { if (!bows) this.look(c, right); }
    else if (c.k === 'sound') G.sound.sfx(right ? c.def.sfx : S.wrongSfx);
    else if (right) this.fly(c.def.fly);
    else { this.fly('on'); G.sound.sfx('thud'); G.after(3, () => { if (this.on && this.dropTo === 'on') this.fly(c.def.fly); }); }
    const hit = right ? null : this.react(c);
    if (right) this.block(c.n, S.walk[part]);
    // the blackout is not quite black if somebody was said good night to
    if (last && !bows) fade(story.thanked('ghost') ? 0.9 : 1, 1.6);
    const run = this.cues.some((x) => x.def.part === 'fast' && x.state === 'standby');
    this.label = last ? '' : run ? H.runLabel : H.wait;
    if (good) { addScore(S.points); if (c.k !== 'sound') G.sound.sfx('select'); G.ui.toast(S.toast.on[0].replace('{cue}', cue), `+${S.points}`); }
    else {
      if (c.k === 'lights') G.sound.sfx('error');
      const tt = right ? S.toast.his : [S.toast[how][0], S.wrong[c.k].replace('{who}', hit ? hit.name : S.react.nobody)];
      G.ui.toast(tt[0].replace('{cue}', cue), tt[1], 'bad');
    }
    if (!right) { this.wrong.push({ n: c.n, k: c.k, num: c.num, how, who: hit ? hit.name : S.react.nobody }); this.note(); }
    // Marge has one thing to say about each kind, once, when there is room to say it
    const kind = good ? 'on' : right ? 'early' : how;
    if (!this.said[kind] && part !== 'fast' && !last) { this.said[kind] = 1; G.after(0.9, () => { if (this.on) this.head('marge', H[kind]); }); }
  },

  /** Pat From HR, in row A, writes it down. Nobody reads it out. */
  note() {
    if (!this.pat) return;
    this.notes++;
    G.voice.subtitle('Pat From HR', SHOW.pat, '#9fc4ff', 2.2);
  },

  update(dt) {
    if (!this.on) return;
    const S = SHOW;
    this.clear();
    this.direct();
    this.t += dt * this.pace;
    while (this.ev.length && this.ev[0].t <= this.t) this.ev.shift().fn();
    if (!this.on) return;
    // a "go" nobody heard start still turns the light green
    if (!this.cur && !this.kill) {
      const due = this.cues.find((x) => x.state === 'standby' && x.called != null && !x.hold);
      if (due && this.t - due.called >= this.grace) this.open(due);
    }

    const press = G.input.pressed('interact');
    const c = this.cur, x = this.c17;
    if (x && (x.state === 'standby' || x.state === 'open')) {
      // cue 17: a press on green runs it, and nothing runs it wrong. A press before her "go" does nothing
      if (x.state === 'standby' && x.called != null && this.t - x.called >= this.grace) this.open17();
      if (x.state === 'open' && press) this.run17('on');
      else if (x.state === 'open' && this.t - x.goAt > this.window) this.run17('late');
    } else if (this.kill) {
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
        this.note();
      } else if (next && next.state === 'standby') this.resolve(next, 'early'); // on a standby, or while Marge is holding it
    }
    if (this.fake && this.t >= this.fake) this.fake = 0;

    // the cue light: green on her "go", red while anything is on standby
    const open = (this.cur && this.cur.state === 'open') || (x && x.state === 'open');
    this.light = this.kill ? 'off' : open ? 'green' : this.cues.some((q) => q.state === 'standby') || (x && x.state === 'standby') ? 'red' : 'off';
    // after cue 17, on the Narrator's night: a little of the colour goes, and the mannequins stand where the four do
    if (this.hint) G.gfx.fx.grey = Math.min(HINT, G.gfx.fx.grey + (dt * this.pace * HINT) / 1.5);
    this.pose();
    this.lamp.material.color.setHex(LAMP[this.light]);
    const to = DROP[this.dropTo], dp = this.drop.position, k = Math.min(1, dt * this.pace * (this.dropTo === 'on' ? 9 : 2.2));
    dp.set(dp.x + (to[0] - dp.x) * k, dp.y + (to[1] - dp.y) * k, dp.z + (to[2] - dp.z) * k);
    this.drop.visible = dp.y < 10.5;

    const key = G.input.touch ? 'USE' : 'E';
    const lamp = `<i class="cue ${this.light}"></i>`;
    G.ui.setPrompt(this.label ? key : null, this.kill ? S.headset.killLabel : lamp + S.headset.button, this.kill ? '' : this.label);
    G.gfx.camera.position.set(EYE[0], EYE[1], EYE[2]);
    G.gfx.camera.lookAt(LOOK[0], LOOK[1], LOOK[2]);
  },

  /** Blackout. Tidy the stage away and hand over to the curtain call. */
  finish() {
    const on = this.cues.filter((c) => c.state === 'on' && !c.his).length;
    this.on = false;
    this.result = {
      on, total: this.cues.length, his: this.his,
      early: this.cues.filter((c) => c.state === 'early').length, late: this.cues.filter((c) => c.state === 'late').length,
      wrong: this.wrong, notes: this.notes, fogAsked: this.fogAsked, fogKilled: this.fogKilled, held: this.held,
      c17: this.c17 && ['on', 'late'].includes(this.c17.state) ? this.c17.state : null, // not one of the sixteen
    };
    G.showResult = this.result;
    story.set('show', on);
    if (on === this.cues.length) achieve('go');
    this.tidy(true); // (what cue 17 put up stays for the Narrator, if he comes)
    G.mode = 'play';
    const done = this.done;
    this.done = null;
    if (done) done();
    if (!(G.narrator && G.narrator.on)) this.unhint();
    fade(0, 1.2);
  },

  /** Whatever the show put up comes down. Safe to call when there was none. `keep`: cue 17's picture stays up. */
  tidy(keep = false) {
    if (!keep && !(G.narrator && G.narrator.on)) this.unhint();
    this.on = false;
    this.ev = []; this.cur = null; this.kill = 0; this.fake = 0; this.light = 'off';
    G.showFog = 0;
    this.unclear();
    if (this.g) this.g.visible = false;
    wanted.crowd(false);
    if (this.pat) { wanted.seatPat(false); this.pat = false; }
    G.player.locked = false;
    G.ui.setPrompt(null);
  },
};
