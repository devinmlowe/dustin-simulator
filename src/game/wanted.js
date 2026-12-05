import * as THREE from 'three';
import { G, save, saveGame, pick, clamp, rand, mulberry } from '../state.js';
import { inRect } from '../world/map.js';
import { HR } from '../data/cast.js';
import { NPC } from './npc.js';
import { makeHumanoid, poseHumanoid } from './models.js';
import { achieve, addScore } from './rules.js';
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
// Some marks do not wear off. A mark put on with hold() also raises a floor
// under the file, and nothing takes the file below the floor until the act
// changes: replying all to an email is one ("everyone saw it"). The floor is
// kept in the day's flags (`allFloor`), and by itself never reaches the level
// at which HR comes looking.
//
// The level at the end of the day picks the ending: good, neutral or bad.

export const WANTED = {
  max: 5,
  lookAt: 4, // HR comes looking
  hrAt: 5, // HR has found him
  giveUp: 3.5, // she stops looking if it drops below this before she gets there
  decay: 1 / 75, // marks a second, keeping his head down
  officeDecay: 3, // times faster in his office
  quietAfter: 10, // seconds after trouble before it starts to wear off
  sat: 3, // marks off the file for sitting through it
  escaped: 3, // where the file is after a renegade exit
  cooldown: 120, // seconds before HR comes back after either
  quiet: 3, // from here up, nobody walks over to talk to him
  floorMax: 3, // the most that held marks can keep on the file: one short of HR coming to look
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
  quietT: 0,
  coolT: 0,
  shown: -1,

  get level() { return save.wanted || 0; },
  set level(v) { save.wanted = clamp(v, this.floor, WANTED.max); },
  /** Marks that cannot come off until the act changes. */
  get floor() { return Math.min(WANTED.floorMax, story.get('allFloor') || 0); },
  get marks() { return Math.floor(this.level + 1e-6); },
  get busy() { return !!this.scene; },
  get quietMarks() { return WANTED.quiet; },
  trouble: TROUBLE,

  /** 'good' | 'neutral' | 'bad': which ending the day has earned. */
  tier() {
    const l = this.level;
    return l < 1.5 ? 'good' : l < 3.5 ? 'neutral' : 'bad';
  },

  init(scene) {
    if (typeof save.wanted !== 'number') save.wanted = 0;
    if (!save.hr) save.hr = { visits: 0, sat: 0, escaped: 0, seen: {} };
    // held marks last as long as the act does
    if (!this.hooked) { this.hooked = true; (G.hooks.act || (G.hooks.act = [])).push(() => story.clear('allFloor')); }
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
    for (const r of this.reps || []) hide(r);
    if (this.board) this.board.visible = false;
    this.scene = null;
    this.seek = null;
    this.quietT = this.coolT = 0;
    this.shown = -1;
  },

  /** Something Dustin did. Somebody saw. */
  add(n, why) {
    if (this.scene || !n) return;
    const before = this.marks;
    this.level = this.level + n;
    if (n > 0) this.quietT = WANTED.quietAfter;
    const now = this.marks;
    if (now > before && HR.notice[now]) G.ui.toast(HR.notice[now][0], HR.notice[now][1], 'bad');
    if (why) this.last = why;
    if (now !== before) saveGame();
  },

  /** Trouble that sticks: `n` marks that cannot wear off until the act changes. */
  hold(n, why) {
    story.set('allFloor', (story.get('allFloor') || 0) + n);
    if (!this.scene) return this.add(n, why);
    this.level = this.level + n; // in the middle of a presentation: it goes on the file all the same
    saveGame();
  },

  update(dt) {
    this.coolT = Math.max(0, this.coolT - dt);
    if (this.scene) this.updateScene(dt);
    else {
      const p = G.player.pos, inOffice = inRect(ROOM, p.x, p.z) && p.y < 4;
      this.quietT -= dt;
      if (this.quietT <= 0 && this.level > 0) {
        const before = this.marks;
        this.level = this.level - WANTED.decay * dt * (inOffice ? WANTED.officeDecay : 1);
        if (this.marks !== before) saveGame();
      }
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

  // ------------------------------------------------------- presentation ---

  tryBegin() {
    if (G.mode === 'dialogue') closeDialog();
    if (G.showTasks && G.hooks.foldMap) G.hooks.foldMap(); // HR does not wait for him to finish reading
    if (G.mode !== 'play' || G.meltdown > 0 || G.meeting || G.showTasks) return;
    this.begin();
  },

  begin() {
    const pl = G.player;
    this.seek = null;
    save.hr.visits = (save.hr.visits || 0) + 1;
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
    this.scene = { phase: 'talk', t: 0, slide: -1, blocks: 0, blockCd: false, spawned: 1, spawnCd: 0, scenario: this.pickScenario(), door: null };
    G.hrBusy = true;
    G.ui.toast('Human Resources would like a word.', 'Thirty seconds on professionalism. Sit through it, or do not.', 'bad');
    G.sound.sfx('error');
    this.drawSlide({ title: 'WELCOME', sub: 'please silence your phone' });
    G.after(0.6, () => { if (this.scene && this.scene.phase === 'talk' && !r.rag) r.say({ t: HR.open, s: 0 }, { stupid: false }); });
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
      const per = this.len / HR.slides.length, i = Math.min(HR.slides.length - 1, Math.floor(s.t / per));
      if (i !== s.slide && s.t > 1.2) {
        s.slide = i;
        this.drawSlide(HR.slides[i]);
        if (!r0.rag) r0.say({ t: HR.slides[i].say, s: 0 }, { stupid: false });
      }
      if (r0.rag) return this.startScenario(); // the renegade exit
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
      if (s.t >= this.len) this.sat();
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
    r0.say({ t: pick(HR.done), s: 0 }, { stupid: false });
    this.level = this.level - WANTED.sat;
    save.hr.sat = (save.hr.sat || 0) + 1;
    saveGame();
    G.ui.toast(HR.sat[0], HR.sat[1], 'ach');
    achieve('hrsat');
    addScore(150);
  },

  escaped() {
    const s = this.scene;
    save.hr.escaped = (save.hr.escaped || 0) + 1;
    save.hr.seen = save.hr.seen || {};
    save.hr.seen[s.scenario] = (save.hr.seen[s.scenario] || 0) + 1;
    this.level = WANTED.escaped;
    saveGame();
    G.ui.toast(HR.free[0], HR.free[1], 'bad');
    achieve('hresc');
    addScore(300);
    s.phase = 'leaving';
    s.t = 0;
  },

  end() {
    const s = this.scene;
    if (s && s.dogs) for (const [d, st] of s.dogs) { d.state = st.state; d.nextState = st.next; }
    if (s && s.scenario === 'swat') G.player.locked = false;
    if (this.squeak) this.squeak.visible = false;
    if (this.crowdG) this.crowdG.visible = false;
    for (const c of this.crew || []) c.g.visible = false;
    fade(0);
    this.scene = null;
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

  /** A full house: plain figures in the seats, made the first time they are needed. */
  crowd(on) {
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
    if (this.crowdG) this.crowdG.visible = on;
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

  drawSlide(sl) {
    const g = this.slideCanvas.getContext('2d');
    g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#1f3f8a'; g.fillRect(0, 0, 256, 22);
    g.fillStyle = '#fff'; g.font = 'bold 11px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('HUMAN RESOURCES', 8, 11);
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
