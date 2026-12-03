import * as THREE from 'three';
import { G, save, saveGame, pick, clamp, rand } from '../state.js';
import { inRect } from '../world/map.js';
import { HR } from '../data/cast.js';
import { NPC } from './npc.js';
import { poseHumanoid } from './models.js';
import { achieve, addScore } from './rules.js';
import { closeDialog } from './dialogue.js';

// The wanted level: what everybody else thinks of Dustin. Rage is what he
// feels; this is the file Human Resources keeps on him. Trouble fills a row of
// marks under the patience meter, and it wears off if he keeps his head down
// (faster in his office). At four marks HR comes looking. At five, or when she
// finds him, he is in his office for a presentation on professionalism.
//
// He can sit through it (the file gets lighter), or shove the presenter and
// make for the door before she is back up. That is the renegade exit, and what
// happens next is a scenario: the default is the conga line (every attempt on
// a door brings another rep from another decade of workplace training; at five
// they form a conga line across the door, and go down like dominoes).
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

export const wanted = {
  len: 30, // seconds of presentation (the smoke run shortens it)
  scene: null,
  seek: null, // the rep who is looking for him
  quietT: 0,
  coolT: 0,
  shown: -1,

  get level() { return save.wanted || 0; },
  set level(v) { save.wanted = clamp(v, 0, WANTED.max); },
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
    this.board.visible = true;
    this.scene = { phase: 'talk', t: 0, slide: -1, blocks: 0, spawned: 1, spawnCd: 0, scenario: this.pickScenario(), door: null };
    G.hrBusy = true;
    G.ui.toast('Human Resources would like a word.', 'Thirty seconds on professionalism. Sit through it, or do not.', 'bad');
    G.sound.sfx('error');
    this.drawSlide({ title: 'WELCOME', sub: 'please silence your phone' });
    G.after(0.6, () => { if (this.scene && this.scene.phase === 'talk' && !r.rag) r.say({ t: HR.open, s: 0 }, { stupid: false }); });
  },

  /** The renegade exit: which way out this one goes. Only the conga line so far. */
  pickScenario() {
    return 'conga';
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
      if (r0.rag) {
        // the renegade exit
        s.phase = 'escape';
        r0.remember('Dustin shoved you in the middle of a presentation.');
        G.ui.toast('HR is down.', 'The door is right there. Go.', 'lead');
        this.drawSlide({ title: 'TECHNICAL', sub: 'difficulties' });
        return;
      }
      if ((!inside || door) && !s.blockCd) {
        // the door is part of the presentation
        s.blocks++;
        s.blockCd = true;
        G.after(0.8, () => { if (this.scene) this.scene.blockCd = false; });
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
    this.scene = null;
    G.hrBusy = false;
    this.coolT = WANTED.cooldown;
    this.quietT = WANTED.quietAfter;
    this.board.visible = false;
    for (const r of this.reps) hide(r);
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

function hide(n) {
  if (n.rag) {
    // put the pieces back without anyone saying "ow" from inside a wall
    const say = n.say, landed = G.hooks.landed;
    n.say = () => 0; G.hooks.landed = null;
    n.getUp();
    n.say = say; G.hooks.landed = landed;
  }
  n.gone = true;
  n.talkT = 0;
  n.group.visible = false;
  n.capsule.setEnabled(false);
  n.pos.set(0, -50, 0);
  n.sync();
}

function show(n, x, y, z, yaw) {
  if (n.rag) n.getUp();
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
  rep.pushT = 0.45;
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
