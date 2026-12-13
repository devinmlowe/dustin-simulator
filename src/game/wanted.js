import * as THREE from 'three';
import { G, save, saveGame, settings, pick, clamp, rand, mulberry } from '../state.js';
import { inRect } from '../world/map.js';
import { HR } from '../data/cast.js';
import { INBOX, PREREAD } from '../data/missions.js';
import { prereads } from './prereads.js';
import { NPC } from './npc.js';
import { makeHumanoid, poseHumanoid, seatHumanoid } from './models.js';
import { achieve, addScore, addRage } from './rules.js';
import { closeDialog } from './dialogue.js';
import { story } from './story.js';

// The wanted level: what everybody else thinks of Dustin. Rage is what he
// feels; this is the file Human Resources keeps on him. Trouble fills a row of
// marks under the patience meter, and it wears off if he keeps his head down
// (faster in his office). At four marks HR comes looking. At five, or when she
// finds him, he is in his office for a presentation on professionalism.
//
// He can sit through it (the file gets lighter), or shove the presenter and
// make for the door before she is back up. That is the renegade exit, and what
// happens next is one of four scenarios, chosen by how far the story has got:
//
//   conga     always. Every attempt on a door brings another rep from another
//             decade of workplace training; at five they form a conga line
//             across the door, and go down like dominoes.
//   blackout  once he has talked to Marge. The booth takes the shove as a cue:
//             blackout, and he is on stage, mid-presentation, in front of a full
//             house. Out through a stage door, with HR after him.
//   dogs      once the dog saga is done. The pack votes him into sensitivity
//             training, taught by the dog with the Squeaky. Steal the Squeaky.
//   swat      once all the others have happened (the dogs only if there was a
//             dog saga to have). The fly crew comes
//             down through the ceiling and flies him out like scenery.
//
// The one he has seen least goes next, so nothing repeats while there is
// something he has not seen (save.hr.seen counts them).
//
// HR is the day's boss, so there are two numbers. The file (save.wanted) is
// the heat he is under now: it wears off, and it decides when HR comes. The
// record (save.hr.record) is what was written down today: everything that goes
// on the file goes on the record, and nothing takes it off but rescuing a
// stray or sitting through a presentation. It never wears off, and at the end
// of the day it, not the file, picks the ending: good, neutral or bad.
//
// The presentation fights back. While it plays his rage rises, faster on every
// slide (the ordinary rise and fall of the meter is off until it is over).
// Some slides end in a pop quiz: three answers, a few seconds, and the right
// one is always the most HR one. Right, and the next slide goes easier on him;
// wrong or too slow, and there is one more slide. A meltdown in front of HR
// gets him written up: the file is full, one mark of it stays for the rest of
// the day (the floor), HR takes one of his coffees out of the production
// meeting, and it goes on the record. Each visit in a day is longer and faster
// and takes less off (BOSS, by visit).
//
// The performance review is the last of them. Calling places with a record
// that is not good gets one first: the hardest presentation, with nothing off
// for sitting through it. Get through it and the ending is one band better
// than the record says; get written up and it is the bad one; escape and the
// record stands, with a card about how he left.
//
// It costs email too. Email arrives when he leaves his office, and the
// presentation is in his office, so sitting through it would be free and
// walking out of it would not: the wrong way round. So every slide brings
// INBOX.slide more unread while he sits there (not with the Out of Office sign
// up: flag `ooo`), counted on a badge in the slide's corner because his
// monitor is behind him; and when it is over, sat through or written up,
// everything he has ignored burns a notch, as if he had stepped out once
// (fuses.js). Walking out of it costs none of that (office.training).
//
// The floor has a second source. A mark put on with hold() raises it too, and
// nothing takes the file below it until the act changes: replying all to an
// email is one ("everyone saw it"). Those are kept in the day's flags
// (`allFloor`). Write-ups and held marks together stop at WANTED.floorMax, so
// the floor by itself never reaches the level at which HR comes looking.

export const WANTED = {
  max: 5,
  lookAt: 4, // HR comes looking
  hrAt: 5, // HR has found him
  giveUp: 3.5, // she stops looking if it drops below this before she gets there
  decay: 1 / 75, // marks a second, keeping his head down
  officeDecay: 3, // times faster in his office
  quietAfter: 10, // seconds after trouble before it starts to wear off
  sat: [3, 2, 1], // marks off the file for sitting through it: the day's first visit, its second, any after
  escaped: 3, // where the file is after a renegade exit
  cooldown: 120, // seconds before HR comes back after either
  quiet: 3, // from here up, nobody walks over to talk to him
  floorMax: 3, // the most that write-ups and held marks can keep on the file: one short of HR coming to look
};

// The record: what was written down today.
export const RECORD = {
  good: 2, // below this the day was good
  bad: 5, // from here up it was bad
  sat: [1.5, 1, 0.5], // off the record for sitting through it, by visit
  writeup: 2, // on the record for a write-up, on top of the meltdown's own
};

// The presentation as a boss. The lists are by visit in the day: first, second, third and later.
// The review is the third at its worst, with one more quiz.
export const BOSS = {
  slides: [6, 7, 8],
  drip: 1, // rage a second on the first slide
  step: 0.3, // and this much more on each slide after it
  mult: [1, 1.2, 1.4], // the whole drip, by visit
  quizzes: [1, 2, 2],
  reviewQuizzes: 3,
  quizT: 4, // seconds to answer, counted from when the question has been asked
  // While HR asks the question the clock holds, full: until the synthesizer says she has finished saying it, or,
  // when she is not heard (Voices not on Speech, no voices, the line failed or was cut off), for as long as she would
  // take to say it (Voice.estimate: a seven-word question is about three and a half seconds). The synthesizer
  // is waited on for that long and `holdMore` seconds more at most: it does not always say when it has finished.
  holdMore: 6,
  slow: 0.2, // the drip on the slide after a right answer
  intro: 2.5, // seconds on the title slide
  gap: 1.5, // seconds for what HR says about the answer
};

// Trouble, and what it is worth. Negative helps.
export const TROUBLE = {
  shove: 0.3, shoveLaw: 0.45, hit: 0.3, meltdown: 1.5, hvac: 0.15, lunch: 0.5, stealDog: 1, rescueDog: -0.5,
};

const ROOM = [-20, -22, -12, -14]; // Dustin's office
// the two doors: into the dressing room (north) and prop storage (south). `in`: just inside, where a rep stands to block it
const DOORS = [{ x: -16.4, z: -14, inZ: -14.75, dir: -1 }, { x: -16.4, z: -22, inZ: -21.25, dir: 1 }];
const SEAT = { x: -16.8, z: -17.6, yaw: -Math.PI / 2 }; // facing east, at the slides
const STAND = { x: -13.3, z: -16.4 };
const _f = new THREE.Vector3();
const STAGE = { x: 0, z: -12.6 }; // his mark, centre stage

export const wanted = {
  len: 30, // seconds of presentation (the smoke run shortens it)
  scene: null,
  seek: null, // the rep who is looking for him
  quizVoice: null, // the smoke run's stand-in for the synthesizer, for the quiz's question: ({ text, end(spoken) }) => {}
  diverted: null, // he has named somebody to HR: { rep, v: { id, key, name, who }, phase: walk | talk | done, t, slide }
  quietT: 0,
  coolT: 0,
  shown: -1,
  cost: null, // what the last presentation cost in email, for the smoke run: { slides, junk }

  get level() { return save.wanted || 0; },
  set level(v) {
    const before = this.marks;
    save.wanted = clamp(v, this.floor, WANTED.max);
    // the file has got to three marks: HR sends something to read first (prereads.js)
    if (before < PREREAD.hrAt && this.marks >= PREREAD.hrAt) prereads.fileReached();
  },
  /** Marks that cannot come off: one for each write-up (for the day), and the held ones (until the act changes). */
  get floor() { return Math.min(WANTED.floorMax, ((save.hr && save.hr.writeups) || 0) + (story.get('allFloor') || 0)); },
  /** What was written down today. Nothing wears it off. */
  get record() { return (save.hr && save.hr.record) || 0; },
  set record(v) { save.hr.record = Math.max(0, v); },
  /** Sips HR has taken out of the production meeting: one, on a day with a write-up. */
  get coffee() { return save.hr && save.hr.writeups ? 1 : 0; },
  /** The presentation is playing: the meter is HR's until it is over. */
  get dripping() { return !!this.scene && this.scene.phase === 'talk'; },
  /** Seconds a slide is up. */
  get per() { return this.len / HR.slides.length; },
  get marks() { return Math.floor(this.level + 1e-6); },
  get busy() { return !!this.scene; },
  get quietMarks() { return WANTED.quiet; },
  /** Everybody knows he complained to HR about somebody, and nobody walks over to talk to him: for the rest of the act (OUTBOX `hr`). */
  get shunned() { const a = story.get('hrShun'); return typeof a === 'number' && a === story.act; },
  trouble: TROUBLE,

  /** 'good' | 'neutral' | 'bad': the band the record is in. */
  tier() {
    const r = this.record;
    return r < RECORD.good ? 'good' : r < RECORD.bad ? 'neutral' : 'bad';
  },
  /** Which ending the day has earned: what the review made of the record, if there was one. */
  endTier() { return story.get('verdict') || this.tier(); },

  init(scene) {
    if (typeof save.wanted !== 'number') save.wanted = 0;
    if (!save.hr) save.hr = { visits: 0, sat: 0, escaped: 0, seen: {} };
    // held marks last as long as the act does
    if (!this.hooked) { this.hooked = true; (G.hooks.act || (G.hooks.act = [])).push(() => story.clear('allFloor')); }
    for (const k of ['record', 'writeups', 'today']) if (typeof save.hr[k] !== 'number') save.hr[k] = 0; // a save from before there was a record
    if (this.reps) return this.reset();
    const ctx = { scene, phys: G.phys, voice: G.voice, player: G.player, sound: G.sound };
    this.reps = HR.reps.map((r, i) => {
      const n = new NPC({ id: 'hr' + i, name: r.name, role: r.role, zone: 'lobby', hr: true, silent: true, noTall: true, lines: [], look: r.look, voice: { pitch: 0.9 + i * 0.12, rate: 1.05 } }, ctx);
      G.npcs.push(n);
      hide(n);
      return n;
    });
    // the slides, on the office wall behind the presenter
    const c = (this.slideCanvas = document.createElement('canvas'));
    c.width = 256; c.height = 160;
    this.slideTex = new THREE.CanvasTexture(c);
    this.slideTex.colorSpace = THREE.SRGBColorSpace;
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.2), new THREE.MeshBasicMaterial({ map: this.slideTex }));
    this.board.position.set(-12.17, 1.85, -17.6);
    this.board.rotation.y = -Math.PI / 2;
    this.board.visible = false;
    scene.add(this.board);
    this.el = document.getElementById('wanted');
  },

  /** New game, or New Game+: a clean file. */
  reset() {
    if (this.scene) this.end(); // the day can end mid-scene (the blackout is a walk from Marge's desk): tidy it all away
    story.clear('hrPass'); // and nothing is owed to a day that is over
    for (const r of this.reps || []) hide(r);
    if (this.board) this.board.visible = false;
    this.scene = null;
    this.seek = null;
    this.diverted = null;
    this.after = null;
    this.quietT = this.coolT = 0;
    this.shown = -1;
  },

  /** The same morning again: a clean file, no record, and the coffee back. */
  newDay() {
    save.wanted = 0;
    Object.assign(save.hr, { record: 0, writeups: 0, today: 0 });
  },

  /**
   * Something Dustin did. Somebody saw. What goes on the file goes on the
   * record; what comes off the file comes off the record only when `rec` says
   * so (a rescued stray does).
   */
  add(n, why, rec = n > 0) {
    if (this.scene || !n) return;
    const before = this.marks;
    this.level = this.level + n;
    if (n > 0) this.quietT = WANTED.quietAfter;
    const now = this.marks;
    if (now > before && HR.notice[now]) G.ui.toast(HR.notice[now][0], HR.notice[now][1], 'bad');
    if (why) this.last = why;
    if (rec) this.note(n);
    else if (now !== before) saveGame();
  },

  /** On the record (or off it). The first thing written down each day is announced. */
  note(n) {
    this.record = this.record + n;
    if (n > 0 && !story.get('recorded')) {
      story.set('recorded');
      G.ui.toast(HR.recorded[0], HR.recorded[1], 'bad');
    }
    saveGame();
  },

  /** A meltdown. In front of HR, mid-presentation, it is a write-up; anywhere else it is trouble. */
  melted() {
    if (this.dripping) return this.writeUp();
    this.add(TROUBLE.meltdown, 'meltdown');
  },

  /** Trouble that sticks: `n` marks that cannot wear off until the act changes. */
  hold(n, why) {
    story.set('allFloor', (story.get('allFloor') || 0) + n);
    if (!this.scene) return this.add(n, why);
    this.level = this.level + n; // in the middle of a presentation: it goes on the file, and the record, all the same
    this.note(n);
  },

  update(dt) {
    this.coolT = Math.max(0, this.coolT - dt);
    // the review is over, and he is on his feet: places, as he asked
    if (this.after && !this.scene && G.meltdown <= 0 && G.mode === 'play') {
      const f = this.after;
      this.after = null;
      if (story.get('review')) f();
    }
    if (this.scene) this.updateScene(dt);
    else {
      const p = G.player.pos, inOffice = inRect(ROOM, p.x, p.z) && p.y < 4;
      this.quietT -= dt;
      if (this.quietT <= 0 && this.level > 0) {
        const before = this.marks;
        this.level = this.level - WANTED.decay * dt * (inOffice ? WANTED.officeDecay : 1);
        if (this.marks !== before) saveGame();
      }
      this.updateDivert(dt);
      this.updateSeek(dt);
    }
    this.hud();
  },

  hud() {
    if (!this.el) return;
    const l = this.level, key = Math.round(l * 4);
    if (key === this.shown) return;
    this.shown = key;
    this.el.hidden = l <= 0.01;
    const m = this.marks;
    this.el.firstElementChild.textContent = HR.label[Math.min(m, HR.label.length - 1)];
    [...this.el.querySelectorAll('i')].forEach((x, i) => {
      x.className = i < m ? 'on' : i === m && l - m > 0.25 ? 'part' : '';
    });
    this.el.classList.toggle('hot', m >= WANTED.lookAt);
  },

  // ------------------------------------------------------------ looking ---

  updateSeek(dt) {
    const p = G.player.pos;
    if (!this.seek) {
      if (this.coolT > 0) return;
      if (this.level >= WANTED.hrAt - 1e-6) return this.tryBegin();
      if (this.diverted) return; // she is busy with somebody he named. Five marks and she drops it (begin)
      if (this.level >= WANTED.lookAt) {
        // somebody comes looking, from the front door
        const r = this.reps[0];
        show(r, 0, 0.05, 17, Math.PI);
        r.target = { x: p.x, z: p.z, y: p.y };
        r.state = 'goto';
        r.afterGoto = 'scripted';
        r.gotoT = 0;
        this.seek = r;
        r.say({ t: pick(HR.coming), s: 0 }, { stupid: false });
      }
      return;
    }
    const r = this.seek;
    if (this.level < WANTED.giveUp) {
      r.say({ t: 'Never mind. It can wait. It will wait.', s: 0 }, { stupid: false });
      this.seek = null;
      G.after(2.5, () => { if (!this.scene) hide(r); });
      return;
    }
    if (this.level >= WANTED.hrAt - 1e-6) return this.tryBegin(); // five marks: wherever she has got to
    if (r.rag) return; // somebody shoved her. That is not helping.
    // straight at him, and when she gets stuck she is simply there: HR finds you
    const dx = p.x - r.pos.x, dz = p.z - r.pos.z, d = Math.hypot(dx, dz) || 1;
    r.target = { x: p.x - (dx / d) * 1.4, z: p.z - (dz / d) * 1.4, y: p.y };
    if (r.state !== 'goto') { r.state = 'goto'; r.gotoT = r.gotoT || 0; }
    if (d < 2.2) this.tryBegin();
  },

  // ----------------------------------------------------- a complaint ---
  // He has emailed HR about somebody (OUTBOX `hr`, src/data/missions.js).

  /** Who he would name: whoever last cost him patience today, if they are about. { id, key, name, who } or null. */
  victim() {
    const id = story.get('hrLast');
    if (!id) return null;
    const n = G.npcs.find((p) => p.id === id);
    if (n) return n.gone || n.def.hr || n.def.calming ? null : { id, key: id, name: n.name, who: n };
    const dog = G.dogs && G.dogs.byId(id); // a dog's thank-you is the pack's
    return dog ? { id, key: 'dogs', name: dog.name, who: dog } : null;
  },

  /**
   * The first complaints of the day: she turns round, the file drops to
   * `file`, and the rep who was coming for him gives the presentation to
   * them instead, for as long as his would have taken.
   */
  divert(v, file) {
    const r = this.seek || this.reps[0];
    this.seek = null;
    this.level = Math.min(this.level, file);
    if (this.scene || !v) return;
    if (r.gone) show(r, 0, 0.05, 17, Math.PI); // (she had not set out yet: from the front door)
    this.diverted = { rep: r, v, phase: 'walk', t: this.len, slide: -1, slideT: 0 };
    r.state = 'post';
    if (!r.rag) r.say({ t: HR.divert.turn, s: 0 }, { stupid: false });
  },

  updateDivert(dt) {
    const v = this.diverted;
    if (!v) return;
    const r = v.rep, w = v.v.who;
    if (v.phase === 'done') {
      if ((v.t -= dt) <= 0) this.undivert();
      return;
    }
    if (r.rag) return; // somebody shoved her. She will get up. She has a clipboard.
    if (w.gone) return this.undivert();
    const dx = w.pos.x - r.pos.x, dz = w.pos.z - r.pos.z, d = Math.hypot(dx, dz) || 1;
    if (v.phase === 'walk' || d > 3) {
      // to them, the way she comes for him: when she gets stuck she is simply there
      if (d < 1.8 && r.state !== 'goto') {
        v.phase = 'talk';
        if (v.slide < 0) { v.slideT = 0.6; if (G.npcs.includes(w)) w.remember(`HR gave you a presentation: "${HR.divert.open}"`); }
      } else {
        v.phase = 'walk';
        r.target = { x: w.pos.x - (dx / d) * 1.2, z: w.pos.z - (dz / d) * 1.2, y: w.pos.y };
        if (r.state !== 'goto') { r.state = 'goto'; r.afterGoto = 'post'; r.gotoT = 0; }
        return;
      }
    }
    // stood over them with the clipboard, saying the slides at them
    r.yaw = Math.atan2(dx, dz);
    v.t -= dt;
    if ((v.slideT -= dt) > 0) return;
    v.slide++;
    v.slideT = this.per;
    if (v.t <= 0 || v.slide > HR.slides.length) {
      v.phase = 'done';
      v.t = 2.5;
      r.say({ t: HR.divert.done, s: 0 }, { stupid: false });
      return;
    }
    r.say({ t: v.slide === 0 ? HR.divert.open : HR.slides[v.slide - 1].say, s: 0 }, { stupid: false });
  },

  /** The presentation to somebody else is over: she goes, unless she has been needed for him since. */
  undivert() {
    const v = this.diverted;
    this.diverted = null;
    if (v && !this.scene && this.seek !== v.rep) hide(v.rep);
  },

  /** A mediation: the third complaint of the day. The presentation happens anyway, with them sat next to him. */
  mediate(v) {
    if (this.scene) return false;
    if (this.diverted) this.undivert();
    this.begin(false, v);
    return true;
  },

  /** Sit them next to him, facing the slides. Returns { v, back() }, which puts them back where they belong. */
  seat(v) {
    const w = v.who, x = SEAT.x, z = SEAT.z + 1.1;
    if (!w || w.gone) return null;
    if (G.npcs.includes(w)) {
      if (w.rag) standUp(w);
      w.pos.set(x, 0.05, z);
      w.yaw = SEAT.yaw;
      w.state = 'post';
      w.sync();
      w.remember('HR held a mediation in Dustin\'s office. You were sat next to him. It was about his complaint about you.');
      return {
        v,
        back() {
          if (w.gone || w.rag || w.state !== 'post') return;
          const r = w.home.r;
          w.target = { x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2, y: w.home.y || 0 };
          w.afterGoto = w.baseState || 'idle';
          w.gotoT = 0;
          w.state = 'goto';
        },
      };
    }
    // a dog: the way the pack's own meeting holds them (dogsStart)
    const st = { state: w.state, next: w.nextState };
    w.state = 'scripted';
    w.snapTo(x, z, 0.3);
    return { v, back() { if (w.state === 'scripted') { w.state = st.state; w.nextState = st.next; } } };
  },

  // ------------------------------------------------------- presentation ---

  tryBegin() {
    if (G.mode === 'dialogue') closeDialog();
    if (G.showTasks && G.hooks.foldMap) G.hooks.foldMap(); // HR does not wait for him to finish reading
    if (G.mode !== 'play' || G.meltdown > 0 || G.meeting || G.showTasks) return;
    this.begin();
  },

  /** Places has been called with a record that is not good, and there has been no review yet today. */
  reviewDue() { return this.record >= RECORD.good && !story.get('review'); },

  /** The performance review, then `after` (places, again). False if HR already has him. */
  review(after) {
    if (this.scene) return false;
    this.begin(true);
    this.after = after;
    return true;
  },

  /**
   * The slides for this visit: the usual six, more of them on later visits, and which ones end in a quiz.
   * THE THEORY at stage 3 (src/game/evidence.js) adds one, HR.existential: the first presentation after that has it
   * for certain, before the slide that says there is a quiz (theory.hrSlide remembers it has been shown), and after
   * that it is one of the later visits' slides, by chance. Its quiz is its own and asked nowhere else, and it takes
   * the place of the quiz that slide would have had: the visit has as many as ever.
   */
  deck(v, review) {
    const base = HR.slides, extra = BOSS.slides[v] - base.length, ex = HR.existential;
    const th = G.evidence && G.evidence.office() ? story.theory : null;
    const more = shuffle(th ? [...HR.more, ex] : HR.more).slice(0, extra);
    const sure = th && !th.hrSlide && !more.includes(ex) ? [ex] : [];
    const d = [...base.slice(0, 4), ...more, ...sure, ...base.slice(4)].map((sl) => ({ ...sl }));
    const at = [d.length - 2, 1, 3].slice(0, review ? BOSS.reviewQuizzes : BOSS.quizzes[v]);
    const qs = shuffle(HR.quiz);
    const e = d.findIndex((sl) => sl.id === ex.id);
    // the slide that says there is a quiz always has one, unless HR asks it a slide early, on hers; the others come earlier
    if (e >= 0) {
      at[0] = e;
      th.hrSlide = 1;
      saveGame();
    }
    at.forEach((i, k) => { d[i].quiz = i === e ? ex.quiz : qs[k]; });
    return d;
  },

  begin(review = false, pair = null) {
    const pl = G.player;
    this.seek = null;
    this.diverted = null; // whoever she was presenting to, she has stopped
    save.hr.visits = (save.hr.visits || 0) + 1;
    if (!review) save.hr.today = (save.hr.today || 0) + 1;
    const v = review ? BOSS.slides.length - 1 : clamp(save.hr.today, 1, BOSS.slides.length) - 1;
    saveGame();
    G.voice.hush();
    if (pl.held) { const held = pl.held; pl.held = null; G.props.release(held, { x: pl.pos.x, y: pl.pos.y + 1, z: pl.pos.z }, { x: 0, y: 0, z: 0 }, false); }
    pl.hop = null;
    pl.teleport(SEAT.x, 0.1, SEAT.z, SEAT.yaw);
    pl.pitch = 0.05;
    G.gfx.fx.flash = 1;
    G.flashOut = 0.9;
    const r = this.reps[0];
    for (const x of this.reps) hide(x);
    show(r, STAND.x, 0.05, STAND.z, -Math.PI / 2);
    this.board.position.set(-12.17, 1.85, -17.6);
    this.board.rotation.y = -Math.PI / 2;
    this.board.visible = true;
    const s = (this.scene = {
      phase: 'talk', t: 0, blocks: 0, blockCd: false, spawned: 1, spawnCd: 0, scenario: this.pickScenario(), door: null,
      review, v, deck: this.deck(v, review), slide: -1, slideT: Math.min(BOSS.intro, this.per), quiz: null, slow: false, slowNext: false, right: 0, wrong: 0,
      junk: 0, shown: 0, badge: '', told: false, // the email it has cost, the slides that cost it, and whether he has been told leaving is free
      starred: prereads.presentation(), // he read up for it: the right answers are starred, this once
      pair: pair && this.seat(pair), // a mediation: the one he complained about, sat next to him (and how to put them back)
    });
    G.hrBusy = true;
    const call = review ? HR.review.call : HR.call;
    G.ui.toast(call[0], call[1], 'bad');
    G.sound.sfx('error');
    // the title slide: where the record is kept
    const n = Math.ceil(this.record - 1e-6);
    s.title = review
      ? { title: HR.review.title, sub: HR.review.sub.replace('{band}', HR.review.band[this.tier()]) }
      : { title: HR.record.title, sub: (n === 1 ? HR.record.one : HR.record.sub).replace('{n}', n) };
    this.drawSlide(s.title);
    G.after(0.6, () => { if (this.scene === s && s.phase === 'talk' && !r.rag) r.say({ t: review ? HR.review.open : s.pair ? HR.mediate : HR.open, s: 0 }, { stupid: false }); });
    // THE THEORY's board is up behind the presenter (src/game/evidence.js): once
    G.after(5, () => { const w = this.scene === s && s.phase === 'talk' && !r.rag && G.evidence && G.evidence.hrWall(); if (w) r.say({ t: w, s: 0 }, { stupid: false }); });
  },

  /** Which renegade exits the story has unlocked, best first. */
  eligible() {
    const seen = (save.hr && save.hr.seen) || {}, st = save.stats || {};
    const out = ['conga'];
    if ((st.talk_marge || 0) >= 1) out.push('blackout');
    if (save.pack && save.pack.done && G.dogs && G.dogs.count() >= 2) out.push('dogs');
    // the finale: only once every other one has played out. The dogs are left
    // out of that when there is no dog saga to have; the blackout never is.
    const need = ['conga', 'blackout', ...(out.includes('dogs') ? ['dogs'] : [])];
    if (need.every((k) => (seen[k] || 0) >= 1)) out.push('swat');
    return out;
  },

  /** The renegade exit: the one he has seen least, best first on a tie. */
  pickScenario() {
    const seen = (save.hr && save.hr.seen) || {};
    let best = null;
    for (const k of this.eligible()) if (best === null || (seen[k] || 0) < (seen[best] || 0)) best = k;
    return best;
  },

  startScenario() {
    const s = this.scene;
    this.clearQuiz();
    this.reps[0].remember('Dustin shoved you in the middle of a presentation.');
    G.voice.hush(); // she was mid-sentence
    if (s.scenario === 'blackout') return this.blackoutStart();
    if (s.scenario === 'dogs' && this.dogsStart()) return;
    if (s.scenario === 'swat') return this.swatStart();
    s.scenario = 'conga';
    s.phase = 'escape';
    G.ui.toast('HR is down.', 'The door is right there. Go.', 'lead');
    this.drawSlide({ title: 'TECHNICAL', sub: 'difficulties' });
  },

  updateScene(dt) {
    const s = this.scene, p = G.player.pos, r0 = this.reps[0];
    s.spawnCd -= dt;
    const inside = inRect(ROOM, p.x, p.z) && p.y < 4;
    const door = nearDoor(p);

    if (s.phase === 'talk') {
      s.t += dt;
      if (r0.rag) return this.startScenario(); // the renegade exit
      // the boss's attack: a slow burn that keeps building, from the first slide on (not the title).
      // It waits while a quiz is up.
      if (!s.quiz && s.slide >= 0) addRage(this.dripRate() * dt);
      if ((!inside || door) && !s.blockCd) {
        // the door is part of the presentation
        s.blocks++;
        s.blockCd = true;
        G.after(0.8, () => { s.blockCd = false; }); // this presentation's, not whichever is on by then
        const d = door || DOORS[nearestDoor(p)];
        r0.pos.set(d.x, 0.05, d.inZ);
        r0.yaw = d.dir < 0 ? Math.PI : 0;
        push(r0, d, !inside);
        r0.say({ t: HR.block[(s.blocks - 1) % HR.block.length], s: 0 }, { stupid: false });
        return;
      }
      if (s.quiz) return this.updateQuiz(dt);
      if ((s.slideT -= dt) > 0) return;
      const cur = s.deck[s.slide];
      if (cur && cur.quiz && !cur.asked) { cur.asked = true; return this.ask(cur.quiz); }
      this.nextSlide();
      return;
    }

    if (s.phase === 'escape') {
      // every attempt on a door brings somebody else from HR
      if ((door || !inside) && s.spawnCd <= 0) {
        const d = door || DOORS[nearestDoor(p)];
        s.spawnCd = 1.2;
        const k = s.spawned++;
        const rep = this.reps[k];
        show(rep, d.x, 0.05, d.inZ, d.dir < 0 ? Math.PI : 0);
        push(rep, d, !inside);
        rep.say({ t: HR.spawn[k], s: 0 }, { stupid: false });
        if (s.spawned >= this.reps.length) this.formConga(d);
      }
      return;
    }

    if (s.phase === 'conga') {
      const d = s.door;
      s.t += dt;
      // across the door, swaying, facing in: nobody leaves the training
      this.reps.forEach((rep, i) => {
        if (rep.rag) return;
        const off = (i - 2) * 0.62;
        rep.pos.set(d.x + off + Math.sin(s.t * 3 + i * 0.7) * 0.12, 0.05, d.inZ - d.dir * 0.15);
        rep.yaw = d.dir < 0 ? Math.PI : 0;
        poseHumanoid(rep.h, 'walk', s.t * 7 + i, 1);
        rep.sync();
      });
      if ((s.congaT -= dt) <= 0) {
        s.congaT = rand(2.5, 4);
        const rep = pick(this.reps.filter((x) => !x.rag));
        if (rep) rep.say({ t: pick(HR.conga), s: 0 }, { stupid: false });
      }
      const down = this.reps.findIndex((x) => x.rag);
      if (down >= 0) {
        // one goes, they all go
        s.phase = 'free';
        G.ui.toast(HR.congaShove, '', 'ach');
        const f = G.player.forward(_f);
        this.reps.forEach((rep, i) => {
          if (rep.rag) return;
          G.after(0.12 * Math.abs(i - down), () => { if (!rep.rag && !rep.gone) rep.ragdoll(f.x * 7 + rand(-1, 1), 4 + rand(0, 1.5), f.z * 7 + rand(-1, 1)); });
        });
        return;
      }
      if (!inside) {
        // squeezed past somehow: back in the line
        push(this.reps[2], d, true);
      }
      return;
    }

    if (s.phase === 'blackout') return this.blackoutUpdate(dt);
    if (s.phase === 'dogs') return this.dogsUpdate(dt, inside, door);
    if (s.phase === 'swat') return this.swatUpdate(dt);

    if (s.phase === 'free') {
      if (!inside) this.escaped();
      return;
    }

    if (s.phase === 'leaving') {
      s.t += dt;
      if (s.t > 3) this.end();
    }
  },

  /** Rage a second, on this slide of this visit. */
  dripRate() {
    const s = this.scene;
    return (BOSS.drip + BOSS.step * Math.max(0, s.slide)) * BOSS.mult[s.v] * (s.slow ? BOSS.slow : 1);
  },

  nextSlide() {
    const s = this.scene, r0 = this.reps[0];
    if (++s.slide >= s.deck.length) return this.sat();
    s.slow = s.slowNext;
    s.slowNext = false;
    s.slideT = this.per;
    this.mail();
    this.drawSlide(s.deck[s.slide], s.badge);
    if (!r0.rag) r0.say({ t: s.deck[s.slide].say, s: 0 }, { stupid: false });
  },

  /** A slide has changed: more email, unless the sign is on the door. The badge says so; the monitor behind him does too. */
  mail() {
    const s = this.scene, was = save.inbox, add = story.get('ooo') ? 0 : INBOX.slide;
    save.inbox += add;
    s.junk += add;
    s.shown++;
    s.badge = (add ? HR.badge : HR.badgeHeld).replace('{a}', was).replace('{b}', save.inbox);
    if (G.office && G.office.canvas) G.office.draw();
  },

  /** The presentation is over and he sat there for it: what arrived, and a notch on everything he has ignored. */
  learned(s) {
    this.cost = { slides: s.shown, junk: s.junk };
    if (s.junk) G.ui.toast(HR.learned[0].replace('{n}', s.junk), HR.learned[1]);
    if (G.fuses) G.fuses.burn();
    if (G.office && G.office.canvas) G.office.draw();
  },

  // ------------------------------------------------------- the pop quiz ---
  // Three answers in the dialogue box, keys 1 to 3 or a tap. He is not held
  // in place for it: the presenter can still be shoved.

  ask(q) {
    const s = this.scene, r0 = this.reps[0];
    if (G.mode === 'dialogue') closeDialog(); // HR does not wait for the dog to finish either
    const dlg = { who: r0.name, role: '', text: q.q, options: q.a.map((label, i) => ({ label: label + (s.starred && i === q.right ? PREREAD.star : '') })), onPick: (i) => this.answer(i), onType: null };
    // `hold`: 'speech' while she is saying the question, 'read' when she is not heard, false once the clock runs.
    // `age`: seconds the question has been up. The answers can be picked from the start, whatever the hold.
    const z = (s.quiz = { q, t: BOSS.quizT, age: 0, hold: 'speech', allow: G.voice.estimate(q.q), dlg });
    dlg.role = z.shown = this.quizRole(z);
    G.ui.dialog(dlg);
    G.sound.sfx('select');
    // when she has finished saying it, this question's clock starts; an answer or the end of the scene first leaves it nothing to start
    const said = (spoken) => { if (z.hold === 'speech') z.hold = spoken ? false : 'read'; };
    if (this.quizVoice) this.quizVoice({ text: q.q, end: said }); // the smoke run, in the synthesizer's place
    else if (!r0.rag) r0.say({ t: q.q, s: 0 }, { stupid: false, onEnd: said });
    else said(false);
  },

  /** The line beside her name: the seconds left (all of them while she asks), or none with No time limit on HR quizzes. */
  quizRole(z) {
    return settings.hrUntimed ? HR.quizUntimed : HR.quizRole.replace('{n}', z.hold ? BOSS.quizT : Math.ceil(z.t));
  },

  updateQuiz(dt) {
    const z = this.scene.quiz, mine = G.ui._dlg === z.dlg;
    if (mine) for (let i = 0; i < z.q.a.length; i++) if (G.input.pressed('opt' + (i + 1))) return this.answer(i);
    z.age += dt;
    if (settings.hrUntimed) {
      // no time limit: nothing but an answer, or a way out of the presentation, ends it. The box stays up to answer.
      if (!G.ui._dlg && G.mode === 'play') G.ui.dialog(z.dlg);
    } else {
      if (z.hold && z.age >= z.allow + (z.hold === 'speech' ? BOSS.holdMore : 0)) z.hold = false;
      if (!z.hold && (z.t -= dt) <= 0) return this.answer(-1);
    }
    const role = this.quizRole(z);
    if (G.ui._dlg === z.dlg && role !== z.shown) { z.shown = role; G.ui.dialogRole(role); }
  },

  /** His answer, or -1 for none in time. Right slows the drip for a slide; anything else adds one. */
  answer(i) {
    const s = this.scene, z = s && s.quiz, r0 = this.reps[0];
    if (!z) return;
    this.clearQuiz();
    const right = i === z.q.right, R = HR.quizRight, W = i < 0 ? HR.quizSlow : HR.quizWrong;
    if (right) {
      s.right++;
      s.slowNext = true;
      G.sound.sfx('task');
      G.ui.toast(R.toast[0], R.toast[1], 'ach');
    } else {
      s.wrong++;
      s.deck.splice(s.slide + 1, 0, { ...HR.remedial[(s.wrong - 1) % HR.remedial.length] });
      G.sound.sfx('error');
      G.ui.toast(W.toast[0], W.toast[1], 'bad');
    }
    if (!r0.rag) r0.say({ t: pick((right ? R : W).say), s: 0 }, { stupid: false });
    s.slideT = BOSS.gap;
  },

  clearQuiz() {
    const s = this.scene;
    if (!s || !s.quiz) return;
    if (G.ui._dlg === s.quiz.dlg) G.ui.dialog(null);
    s.quiz = null;
  },

  /**
   * A meltdown in front of HR. The file is full and one mark of it stays for
   * the day, a coffee is gone from the production meeting, and it is on the
   * record. The presentation is over: he is about to wake up somewhere else.
   */
  writeUp() {
    const s = this.scene, review = s.review;
    this.clearQuiz();
    save.hr.writeups = (save.hr.writeups || 0) + 1;
    this.end(); // before the meltdown throws everybody across the room: HR is not there to be thrown
    this.learned(s);
    this.level = WANTED.max;
    this.note(TROUBLE.meltdown + RECORD.writeup);
    if (review) this.verdict('writeup');
    const t = review ? HR.review.writeup : HR.writeup;
    G.ui.toast(t[0], t[1], 'bad');
    achieve('writeup');
    saveGame();
  },

  /** How the review came out, and the ending that makes of the record. */
  verdict(how) {
    const band = this.tier(), better = { bad: 'neutral', neutral: 'good', good: 'good' };
    story.set('review', how);
    if (how === 'writeup') story.set('verdict', 'bad');
    else if (how === 'sat') story.set('verdict', better[band]);
    else story.set('verdict', band); // he left: the record stands
  },

  formConga(d) {
    const s = this.scene;
    s.phase = 'conga';
    s.door = d;
    s.t = 0;
    s.congaT = 1.2;
    this.drawSlide({ title: 'SYNERGY', sub: 'synergy synergy synergy' });
    for (const rep of this.reps) {
      if (rep.rag) rep.getUp();
      rep.state = 'scripted';
    }
    G.ui.toast('HR has formed a conga line.', 'Across the door. Of course they have.', 'bad');
    G.sound.sfx('jazz');
  },

  sat() {
    const s = this.scene, r0 = this.reps[0];
    s.phase = 'leaving';
    s.t = 0;
    r0.say({ t: s.review ? HR.review.done : pick(HR.done), s: 0 }, { stupid: false });
    if (s.review) this.verdict('sat'); // nothing comes off for this one: it is the ending that moves
    else {
      if (!s.pair) this.level = this.level - WANTED.sat[s.v]; // a mediation takes nothing off the file
      this.record = this.record - RECORD.sat[s.v];
    }
    save.hr.sat = (save.hr.sat || 0) + 1;
    this.learned(s);
    saveGame();
    const t = s.review ? HR.review.sat : HR.sat;
    G.ui.toast(t[0], t[1], 'ach');
    achieve('hrsat');
    addScore(150);
  },

  escaped() {
    const s = this.scene;
    save.hr.escaped = (save.hr.escaped || 0) + 1;
    save.hr.seen = save.hr.seen || {};
    save.hr.seen[s.scenario] = (save.hr.seen[s.scenario] || 0) + 1;
    this.level = WANTED.escaped;
    if (s.review) this.verdict(s.scenario); // the record stands, and the ending says how he left
    saveGame();
    const t = s.review ? HR.review.free : HR.free;
    G.ui.toast(t[0], t[1], 'bad');
    achieve('hresc');
    addScore(300);
    s.phase = 'leaving';
    s.t = 0;
  },

  end() {
    const s = this.scene;
    this.clearQuiz();
    if (s && s.dogs) for (const [d, st] of s.dogs) { d.state = st.state; d.nextState = st.next; }
    if (s && s.pair) s.pair.back();
    if (s && s.scenario === 'swat') G.player.locked = false;
    if (this.squeak) this.squeak.visible = false;
    if (this.crowdG) this.crowdG.visible = false;
    for (const c of this.crew || []) c.g.visible = false;
    fade(0);
    this.scene = null;
    if (s) story.set('hrPass', s.told ? 2 : 1); // the next walk out of his office is still leaving the training (office.js)
    G.hrBusy = false;
    this.coolT = WANTED.cooldown;
    this.quietT = WANTED.quietAfter;
    this.board.visible = false;
    for (const r of this.reps) hide(r);
  },

  // ------------------------------------------------------- blackout ---
  // The booth takes the shove as a cue. Lights down, and when they come up he
  // is centre stage, mid-presentation, in front of a full house.

  blackoutStart() {
    const s = this.scene;
    s.phase = 'blackout';
    s.t = 0; s.step = 0; s.caught = 0; s.catchCd = 0; s.patT = 0;
    fade(1);
    G.sound.sfx('whiteout');
    G.ui.toast(HR.blackout.cue[0], HR.blackout.cue[1], 'bad');
  },

  blackoutUpdate(dt) {
    const s = this.scene, p = G.player.pos, r0 = this.reps[0];
    s.t += dt;
    if (s.step === 0) {
      if (s.t < 1.2) return;
      s.step = 1; s.t = 0;
      G.player.teleport(STAGE.x, 1.1, STAGE.z, Math.PI);
      show(r0, STAGE.x + 2.2, 1.0, STAGE.z - 0.4, 0);
      this.board.position.set(-6, 3.1, -19.8);
      this.board.rotation.y = 0;
      this.drawSlide({ title: 'PROFESSIONALISM', sub: 'the musical' });
      this.crowd(true);
      fade(0, 1.4);
      G.ui.toast(HR.blackout.up[0], HR.blackout.up[1], 'lead');
      G.sound.sfx('jazz');
      return;
    }
    // the house, cheering
    this.crowdG.children.forEach((h, i) => poseHumanoid(h.userData.h, i % 3 ? 'idle' : 'jazz', G.time * 4 + i, 1));
    s.catchCd -= dt;
    if (s.step === 1 && !r0.rag && (s.patT -= dt) <= 0) {
      s.patT = rand(4, 6);
      r0.say({ t: pick(HR.blackout.pat), s: 0 }, { stupid: false });
    }
    // out through either stage door, into the wings
    if (Math.abs(p.x) > 11.6 && p.z > -12.6 && p.z < -10.2) {
      G.ui.toast(HR.blackout.free[0], HR.blackout.free[1], 'ach');
      return this.escaped();
    }
    // anywhere else off the stage, or caught by the presenter: back to the mark
    const off = !inRect([-12, -20, 12, -6.5], p.x, p.z) || p.y < 0.7;
    if (!r0.rag) {
      const dx = p.x - r0.pos.x, dz = p.z - r0.pos.z, d = Math.hypot(dx, dz) || 1;
      if (d > 1.4) { r0.state = 'goto'; r0.gotoT = 0; r0.target = { x: p.x - (dx / d) * 1.0, z: p.z - (dz / d) * 1.0, y: 1.0 }; }
      if ((off || (d < 1.3 && Math.hypot(p.x - STAGE.x, p.z - STAGE.z) > 1.6)) && s.catchCd <= 0) {
        s.caught++;
        s.catchCd = 2;
        G.player.teleport(STAGE.x, 1.1, STAGE.z, Math.PI);
        r0.pos.set(STAGE.x + 2.2, 1.0, STAGE.z - 0.4);
        r0.state = 'scripted';
        r0.say({ t: pick(HR.blackout.caught), s: 0 }, { stupid: false });
        G.ui.toast(pick(HR.blackout.house), '', 'bad');
      }
    } else if (off && s.catchCd <= 0) {
      s.catchCd = 2;
      G.player.teleport(STAGE.x, 1.1, STAGE.z, Math.PI);
    }
  },

  /**
   * A full house: plain figures in the seats, made the first time they are
   * needed. For the show they sit (`seated`); HR's review has them on their
   * feet, cheering.
   */
  crowd(on, seated = false) {
    if (on && !this.crowdG) {
      const g = (this.crowdG = new THREE.Group()), rnd = mulberry(1998);
      const shirts = ['#8a2b2b', '#2b4a8a', '#3a6a3a', '#c9a040', '#6a3a7a', '#d0d0d0', '#222', '#b06a30'];
      const skins = ['#f0c8a0', '#d9a57e', '#b98060', '#8a5a3a', '#e9b995'];
      const hairs = ['#1a1a1a', '#6b3f1f', '#c9a040', '#8a8a8a', '#3a2a1a', '#b04a1a'];
      const styles = [undefined, 'bald', 'long', 'bob', 'bun', 'pixie'];
      const p = (a) => a[(rnd() * a.length) | 0];
      for (let row = 0; row < 6; row++) {
        for (const x of [-8.2, -6, -3.6, 3.6, 6, 8.2]) {
          const h = makeHumanoid({ shirt: p(shirts), pants: '#2a2a33', skin: p(skins), hair: p(hairs), hairStyle: p(styles), face: 'flat', height: 1.5 + rnd() * 0.35 });
          h.group.position.set(x + (rnd() - 0.5) * 0.6, 0, -2.5 + row * 1.5 + 0.25);
          h.group.rotation.y = Math.PI;
          h.shadow.visible = false;
          h.group.userData.h = h;
          g.add(h.group);
        }
      }
      G.gfx.scene.add(g);
    }
    if (this.crowdG) {
      this.crowdG.visible = on;
      if (on) for (const o of this.crowdG.children) { poseHumanoid(o.userData.h, 'still', 0); seatHumanoid(o.userData.h, seated); }
    }
  },

  /** Pat From HR in row A for the show, with the clipboard, or at [x, y, z, yaw]. Off puts Pat away again. */
  seatPat(on, at = [1.3, 0.05, -2.25, Math.PI]) {
    const r0 = this.reps && this.reps[0];
    if (!r0 || this.scene) return false;
    if (on) show(r0, at[0], at[1], at[2], at[3]);
    else hide(r0);
    return true;
  },

  // ----------------------------------------------------------- dogs ---
  // The pack calls an emergency meeting and votes him into sensitivity
  // training, taught by the dog with the Squeaky. Take the Squeaky and there
  // are no rules, so he can leave.

  dogsStart() {
    const s = this.scene, D = G.dogs;
    const pack = D.list.filter((d) => d.collected);
    if (pack.length < 2) return false;
    const chief = D.byId(save.pack && save.pack.roles && save.pack.roles.chief);
    const teacher = chief && chief.collected ? chief : pack[0];
    const rest = pack.filter((d) => d !== teacher).slice(0, 6);
    s.phase = 'dogs';
    s.t = 0; s.step = 0; s.lessonT = 3.5; s.lesson = 0; s.doorCd = 0;
    s.teacher = teacher;
    s.dogs = new Map([teacher, ...rest].map((d) => [d, { state: d.state, next: d.nextState }]));
    hide(this.reps[0]); // Pat has been asked to wait outside
    const pl = G.player.pos;
    teacher.state = 'scripted';
    teacher.snapTo(STAND.x, STAND.z - 1.2, 0.3);
    rest.forEach((d, i) => {
      d.state = 'scripted';
      const a = -Math.PI * 0.85 + (i / Math.max(1, rest.length - 1)) * Math.PI * 0.7;
      d.snapTo(clamp(pl.x + Math.cos(a) * 1.6, -19.4, -12.6), clamp(pl.z + Math.sin(a) * 1.6, -21.4, -14.6), 0.3);
    });
    if (!this.squeak) {
      this.squeak = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.14), new THREE.MeshLambertMaterial({ color: '#ffd23a' }));
      G.gfx.scene.add(this.squeak);
    }
    this.squeak.visible = true;
    this.drawSlide({ title: 'SENSITIVITY', sub: '(the dogs have the clicker)' });
    G.ui.toast(HR.dogs.call[0], HR.dogs.call[1], 'bad');
    G.sound.sfx('bark', 1.2);
    teacher.say(HR.dogs.vote[0]);
    G.after(1.8, () => { if (this.scene === s && rest[0]) { rest[0].say(HR.dogs.vote[1]); G.sound.sfx('bark', 0.9); } });
    G.after(3.4, () => { if (this.scene === s && !s.stolen) teacher.say(HR.dogs.vote[2]); });
    return true;
  },

  dogsUpdate(dt, inside, door) {
    const s = this.scene, t = s.teacher;
    s.t += dt;
    s.doorCd -= dt;
    if (!s.stolen) {
      // the Squeaky, in the teacher's mouth
      const y = t.yaw || 0;
      this.squeak.position.set(t.pos.x + Math.sin(y) * 0.32, t.pos.y + (t.height || 0.6) * 0.72, t.pos.z + Math.cos(y) * 0.32);
      this.squeak.rotation.y = y;
      if (s.t > 5 && (s.lessonT -= dt) <= 0) {
        s.lessonT = rand(4.5, 6);
        t.say(HR.dogs.lesson[s.lesson++ % HR.dogs.lesson.length]);
        if (s.lesson % 2) G.sound.sfx('squeak');
      }
      if ((door || !inside) && s.doorCd <= 0) {
        s.doorCd = 1;
        push(null, door || DOORS[nearestDoor(G.player.pos)], !inside);
        pick([...s.dogs.keys()]).say(pick(HR.dogs.door));
      }
      return;
    }
    if (!inside) {
      G.ui.toast(HR.dogs.free[0], HR.dogs.free[1], 'ach');
      this.escaped();
    }
  },

  /** E on a dog. True if this was the teacher and he has taken the Squeaky. */
  onDog(dog) {
    const s = this.scene;
    if (!s || s.phase !== 'dogs' || s.stolen || dog !== s.teacher) return false;
    s.stolen = true;
    this.squeak.visible = false;
    G.sound.sfx('squeak');
    G.ui.toast(HR.dogs.stolen[0], HR.dogs.stolen[1], 'lead');
    dog.say(HR.dogs.howl);
    for (const d of s.dogs.keys()) if (d !== dog) G.after(rand(0.3, 1.2), () => d.say('SQUEAK?'));
    return true;
  },

  /** What E says on a dog, if the meeting has something to say about it. */
  dogLabel(dog) {
    const s = this.scene;
    return s && s.phase === 'dogs' && !s.stolen && dog === s.teacher ? HR.dogs.steal : null;
  },

  // ----------------------------------------------------------- swat ---
  // The fly crew rappels through the ceiling, clips him to a line and flies
  // him out of his own office like a piece of scenery, onto his mark on stage.

  swatStart() {
    const s = this.scene, p = G.player.pos;
    s.phase = 'swat';
    s.t = 0; s.step = 0;
    s.from = { x: p.x, y: p.y, z: p.z };
    if (!this.crew) {
      this.crew = [0, 1, 2].map((i) => {
        const h = makeHumanoid({ shirt: '#141418', pants: '#141418', hair: ['#1a1a1a', '#6b3f1f', '#8a8a8a'][i], skin: ['#e0b28e', '#8a5a3a', '#d9a57e'][i], face: 'flat', height: 1.74 + i * 0.05, extra: 'headset', hairStyle: i === 1 ? 'bald' : undefined });
        const rope = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, 0.03), new THREE.MeshBasicMaterial({ color: '#d8d0b8' }));
        const g = new THREE.Group();
        g.add(h.group, rope);
        G.gfx.scene.add(g);
        return { g, h, rope };
      });
      this.line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, 0.03), new THREE.MeshBasicMaterial({ color: '#d8d0b8' }));
      this.line.visible = false;
      G.gfx.scene.add(this.line);
    }
    this.crew.forEach((c, i) => {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      c.x = clamp(p.x + Math.cos(a) * 1.2, -19.5, -12.5);
      c.z = clamp(p.z + Math.sin(a) * 1.2, -21.5, -14.5);
      c.h.group.rotation.y = Math.atan2(p.x - c.x, p.z - c.z);
      c.g.visible = true;
    });
    G.ui.toast(HR.swat.call[0], HR.swat.call[1], 'bad');
    G.sound.sfx('error');
  },

  swatUpdate(dt) {
    const s = this.scene, pl = G.player;
    s.t += dt;
    // down the ropes, from the grid (through the ceiling, which they do not mention)
    const k = clamp(s.t / 1.6, 0, 1), top = 4.5;
    for (const c of this.crew) {
      const y = top - (top - 0.05) * k * (2 - k);
      c.h.group.position.set(c.x, y, c.z);
      poseHumanoid(c.h, k < 1 ? 'tpose' : 'idle', G.time * 3, 1);
      c.rope.position.set(c.x, (y + 1.8 + 14) / 2, c.z);
      c.rope.scale.y = Math.max(0.1, 14 - y - 1.8);
    }
    if (s.step === 0 && s.t > 1.7) {
      s.step = 1;
      G.voice.say({ who: 'Fly Crew', text: HR.swat.crew.join(' '), pitch: 0.6, rate: 1.25, color: '#9ab', seed: 41 });
      pl.locked = true;
    }
    if (s.step === 1 && s.t > 2.6) {
      s.step = 2;
      G.ui.toast(HR.swat.go[0], HR.swat.go[1], 'lead');
      G.sound.sfx('whiteout');
      this.line.visible = true;
    }
    if (s.step === 2) {
      // up, over and in: a cubic from his chair to his mark on stage
      const u = clamp((s.t - 2.6) / 5, 0, 1), e = u * u * (3 - 2 * u), f = s.from;
      const P = [[f.x, f.y, f.z], [f.x, 15, f.z], [STAGE.x, 15, STAGE.z], [STAGE.x, 1.1, STAGE.z]];
      const b = (i) => (1 - e) ** 3 * P[0][i] + 3 * (1 - e) ** 2 * e * P[1][i] + 3 * (1 - e) * e * e * P[2][i] + e ** 3 * P[3][i];
      pl.teleport(b(0), b(1), b(2));
      this.line.position.set(b(0), (b(1) + 2 + 18) / 2, b(2));
      this.line.scale.y = Math.max(0.1, 18 - b(1) - 2);
      if (u >= 1) {
        s.step = 3;
        pl.locked = false;
        this.line.visible = false;
        G.voice.say({ who: 'Fly Crew', text: pick(HR.swat.land), pitch: 0.6, rate: 1.2, color: '#9ab', seed: 41 });
        G.ui.toast(HR.swat.free[0], HR.swat.free[1], 'ach');
        this.escaped();
      }
    }
  },

  drawSlide(sl, badge) {
    const g = this.slideCanvas.getContext('2d');
    g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#1f3f8a'; g.fillRect(0, 0, 256, 22);
    g.fillStyle = '#fff'; g.font = 'bold 11px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('HUMAN RESOURCES', 8, 11);
    if (badge) {
      // a notification, in the corner: the unread count, before this slide and after it
      g.font = 'bold 15px Arial, sans-serif';
      const w = Math.ceil(g.measureText(badge).width) + 14;
      g.fillStyle = '#d01818'; g.fillRect(252 - w, 26, w, 22);
      g.fillStyle = '#fff'; g.textAlign = 'center';
      g.fillText(badge, 252 - w / 2, 37.5);
    }
    g.textAlign = 'center';
    g.fillStyle = '#1a1a1a';
    let size = 34;
    g.font = `bold ${size}px Impact, "Arial Black", sans-serif`;
    while (g.measureText(sl.title).width > 236 && size > 14) { size -= 2; g.font = `bold ${size}px Impact, "Arial Black", sans-serif`; }
    g.fillText(sl.title, 128, 74);
    g.font = 'italic 15px Georgia, serif';
    g.fillStyle = '#444';
    g.fillText(sl.sub || '', 128, 112);
    // clip art: a handshake, more or less
    g.fillStyle = '#c99a6a'; g.fillRect(96, 132, 30, 10); g.fillRect(130, 132, 30, 10);
    g.fillStyle = '#9a6a3a'; g.fillRect(122, 130, 12, 14);
    this.slideTex.needsUpdate = true;
  },
};

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Put the pieces back without anyone saying "ow" from inside a wall. */
function standUp(n) {
  if (!n.rag) return;
  const say = n.say, landed = G.hooks.landed;
  n.say = () => 0; G.hooks.landed = null;
  n.getUp();
  n.say = say; G.hooks.landed = landed;
}

function fade(to, secs = 0.25) {
  const el = document.getElementById('fade');
  if (!el) return;
  el.style.transitionDuration = secs + 's';
  el.style.opacity = String(to);
}

function hide(n) {
  standUp(n);
  n.gone = true;
  n.talkT = 0;
  n.group.visible = false;
  n.capsule.setEnabled(false);
  n.pos.set(0, -50, 0);
  n.sync();
}

function show(n, x, y, z, yaw) {
  standUp(n);
  n.gone = false;
  n.group.visible = true;
  n.capsule.setEnabled(true);
  n.pos.set(x, y, z);
  n.yaw = yaw;
  n.state = n.baseState = 'scripted';
  n.sync();
}

/** The rep in the doorway sends him back into the room. */
function push(rep, d, outside) {
  const pl = G.player;
  if (outside) pl.teleport(d.x, 0.1, d.inZ + d.dir * 1.1);
  pl.ext.set(0, 2.5, d.dir * 7);
  if (rep) rep.pushT = 0.45;
  G.gfx.fx.bonk = 0.7;
  G.sound.sfx('shove');
}

function nearDoor(p) {
  for (const d of DOORS) if (Math.abs(p.x - d.x) < 1.1 && Math.abs(p.z - d.z) < 1.0 && p.y < 3) return d;
  return null;
}

function nearestDoor(p) {
  return Math.abs(p.z - DOORS[0].z) < Math.abs(p.z - DOORS[1].z) ? 0 : 1;
}
