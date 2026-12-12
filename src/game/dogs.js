import * as THREE from 'three';
import { G, save, saveGame, rand, pick, stat } from '../state.js';
import { makeDog } from './models.js';
import { flat } from '../world/tex.js';
import { DOGS, DOG_POOLS, PACK } from '../data/cast.js';
import { inRect } from '../world/map.js';
import { begin, show, dustinThen, npcThen, closeDialog, dialogOpen, still } from './dialogue.js';
import { addScore, addRage, achieve } from './rules.js';
import { llm } from './llm.js';
import { errands } from './errands.js';
import { story } from './story.js';

// Dogs. They wander the town, they talk, and if Dustin asks they follow him
// back to his office and stay. Enough dogs in the office and they hold a
// meeting. Then they find the toner. See PACK in src/data/cast.js for the script.

const OFFICE = [-20, -22, -12, -14]; // Dustin's office: where the pack lives
const DEN = { x: -15.3, z: -17.4, r: 2.3 };
const CAMPS = { squeak: { x: -18.2, z: -20.6, r: 1.1 }, hunt: { x: -14, z: -15.5, r: 1.2 } };
const TOTEM = { x: -15.2, z: -17.2, ring: 1.75 };
const ROLES = ['chief', 'hunter', 'thinker', 'pup'];
const TAU = Math.PI * 2;

function turnToward(a, b, max) {
  let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  if (d > max) d = max;
  if (d < -max) d = -max;
  return a + d;
}

class Dog {
  constructor(def, i, scene) {
    const self = this, base = def.role;
    this.def = {
      ...def, dog: true, calming: true,
      // what it says under the name changes once the office has a government
      get role() {
        const p = save.pack, T = PACK.titles;
        if (!self.inPack || !p.roles || p.beat < 1) return base;
        if (p.done) return T.after;
        return T[dogs.roleOf(self) || 'other'] || base;
      },
    };
    this.id = def.id;
    this.name = def.name;
    this.i = i;
    this.mesh = makeDog(def.look);
    this.mesh.rotation.order = 'YXZ';
    scene.add(this.mesh);
    this.pos = this.mesh.position;
    this.height = this.mesh.userData.height;
    this.yaw = rand(0, TAU);
    this.state = 'stray';
    this.home = { x: 0, z: 0 };
    this.memory = [];
    this.lastLine = null;
    this.talkT = 0;
    this.sayCd = rand(2, 9);
    this.anim = rand(0, 10);
    this.lineI = (Math.random() * def.lines.length) | 0;
    this.blocked = 0;
    this.wt = 0;
    this.target = null;
    this.collected = false;
    this.inPack = false;
    this.followT = 0;
    this.slot = 0;
    this.color = '#a8e06a';
    this.owner = null;
  }

  // --- enough of the NPC interface for the reply box and the AI ---
  distTo(p) {
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
  }
  remember(s) {
    this.memory.push(s);
    if (this.memory.length > 8) this.memory.shift();
  }
  context() {
    return dogs.context(this);
  }
  nextLine() {
    this.lineI = (this.lineI + 1) % this.def.lines.length;
    return this.def.lines[this.lineI];
  }
  say(line, { quiet = false } = {}) {
    if (G.mode === 'narrator') return 0; // nobody is heard over the Narrator (src/game/narrator.js)
    const text = typeof line === 'string' ? line : line.t;
    const v = this.def.voice || {};
    const dur = G.voice.say({ who: this.name, text, pitch: v.pitch ?? 1.5, rate: v.rate ?? 1.2, seed: 20 + this.i, color: this.color, quiet });
    this.talkT = dur;
    this.lastLine = { t: text, s: 0 };
    this.remember(`You said: "${text}"`);
    if (Math.random() < 0.5) G.sound.sfx('bark', 0.6 + (v.pitch ?? 1.5) * 0.45);
    return dur;
  }
  release() {
    this.state = this.nextState || this.prevState || 'stray';
    this.nextState = null;
    this.blocked = 0;
  }

  // --- getting about ---
  snapTo(x, z, yHint = 0.5) {
    const gy = G.phys.groundY(x, yHint, z, 1.2, 5);
    this.pos.set(x, gy === null ? yHint : gy, z);
    this.blocked = 0;
  }

  /** Dogs do not respect level geometry either. */
  popBehind() {
    const pl = G.player, pp = pl.pos, f = pl.forward();
    const fl = Math.hypot(f.x, f.z) || 1, fx = f.x / fl, fz = f.z / fl;
    this.blocked = 0;
    for (const [back, side] of [[2.4, 0.5], [1.7, -0.6], [-2.2, 0.4], [0.2, 1.6]]) {
      const bx = pp.x - fx * back - fz * side, bz = pp.z - fz * back + fx * side;
      const gy = G.phys.groundY(bx, pp.y, bz, 1, 3);
      if (gy !== null && Math.abs(gy - pp.y) < 0.8) {
        this.pos.set(bx, gy, bz);
        return true;
      }
    }
    return false;
  }

  /** Straight-line walk. Returns true on arrival; counts up `blocked` at walls and ledges. */
  moveTo(tx, tz, speed, stop, dt) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d <= stop + 0.02) return true;
    const nx = dx / d, nz = dz / d;
    const step = Math.min(speed * dt, d - stop);
    const ph = G.phys;
    if (ph.ray(this.pos.x, this.pos.y + 0.3, this.pos.z, nx, 0, nz, step + 0.35) >= 0) { this.blocked += dt; return false; }
    const gx = this.pos.x + nx * step, gz = this.pos.z + nz * step;
    const gy = ph.groundY(gx, this.pos.y, gz, 0.7, 3);
    if (gy === null || gy - this.pos.y > 0.62) { this.blocked += dt; return false; }
    this.pos.set(gx, gy, gz);
    this.yaw = turnToward(this.yaw, Math.atan2(nx, nz), dt * 14);
    this.walking = true;
    this.blocked = 0;
    return false;
  }

  wander(region, dt, speed = 1.5) {
    this.wt -= dt;
    if (this.wt <= 0 || !this.target) {
      this.wt = rand(3, 9);
      const a = rand(0, TAU), r = Math.sqrt(Math.random()) * region.r;
      this.target = { x: region.x + Math.cos(a) * r, z: region.z + Math.sin(a) * r };
    }
    const far = Math.hypot(this.pos.x - region.x, this.pos.z - region.z) > region.r + 2.5;
    if (this.moveTo(this.target.x, this.target.z, far ? 5 : speed, 0.2, dt) || this.blocked > 0.6) {
      if (this.blocked > 0.6 && far) this.snapTo(this.target.x, this.target.z, this.pos.y);
      this.blocked = 0;
      if (this.wt > 4) this.wt = rand(1.5, 4);
      this.target = { x: this.pos.x, z: this.pos.z };
    }
  }

  fetch(prop) {
    this.fetching = prop;
    this.fetchT = 5;
    this.backTo = this.state;
    this.state = 'fetch';
  }

  update(dt) {
    this.anim += dt;
    if (this.talkT > 0) this.talkT -= dt;
    this.sayCd -= dt;
    const pl = G.player, pp = pl.pos;
    const dist = this.distTo(pp);
    const sameFloor = Math.abs(pp.y - this.pos.y) < 2.6;
    this.walking = false;
    let face = null;

    switch (this.state) {
      case 'stray':
        if (dist < 6 && sameFloor) face = pp;
        else this.wander({ x: this.home.x, z: this.home.z, r: 3.2 }, dt);
        break;
      case 'owned': {
        const o = this.owner;
        if (!o || o.gone) { this.state = 'stray'; this.home = { x: this.pos.x, z: this.pos.z }; break; }
        if (o.rag) { face = pp; break; }
        const od = this.distTo(o.pos);
        if (od > 12 || this.blocked > 1) this.snapTo(o.pos.x + 0.8, o.pos.z + 0.5, o.pos.y);
        else if (od > 1.3) this.moveTo(o.pos.x, o.pos.z, od > 4 ? 6.5 : 3.4, 1.1, dt);
        if (!this.walking && dist < 5) face = pp;
        break;
      }
      case 'follow': {
        this.followT += dt;
        if (dist > 16 || this.blocked > 1 || (!sameFloor && dist < 3)) this.popBehind();
        else this.moveTo(pp.x, pp.z, dist > 5 ? 7.6 : 4.6, 1.6 + this.slot * 0.45, dt);
        if (!this.walking) face = pp;
        // home is the office: once Dustin is in it, so is the dog (it may not have used the door)
        if ((inRect(OFFICE, pp.x, pp.z) && pp.y < 2 && dist < 7) || this.followT > 120) dogs.sendHome(this);
        break;
      }
      case 'fetch': {
        this.fetchT -= dt;
        const pr = this.fetching;
        const t = pr && !pr.held ? pr.body.translation() : null;
        const got = t ? this.moveTo(t.x, t.z, 8.5, 0.7, dt) : true;
        if (got || this.fetchT <= 0 || this.blocked > 0.5) {
          if (got && t && dist < 14) {
            // "brings it back": boots it roughly at Dustin
            const k = Math.min(pr.def.mass || 1, 8), dx = pp.x - t.x, dz = pp.z - t.z, d = Math.hypot(dx, dz) || 1;
            pr.body.applyImpulse({ x: (dx / d) * k * 3.5, y: k * 2.6, z: (dz / d) * k * 3.5 }, true);
            if (G.mode === 'play' && this.sayCd < 8) { this.say(pick(DOG_POOLS.fetch)); this.sayCd = 12; dogs.speakT = 6; }
          }
          this.state = this.backTo || 'stray';
          this.fetching = null;
          this.blocked = 0;
        }
        break;
      }
      case 'toDock': {
        this.runT -= dt;
        const there = this.moveTo(DEN.x, DEN.z, 8, DEN.r * 0.6, dt);
        if (there || this.runT <= 0 || this.blocked > 0.4) dogs.arrive(this);
        break;
      }
      case 'pack':
        dogs.packMove(this, dt);
        if (!this.walking && dist < 5 && sameFloor && dogs.mood() !== 'circle') face = pp;
        break;
      case 'hunt':
        if (dist > 18 || this.blocked > 0.8 || (!sameFloor && dist < 3)) this.popBehind();
        else this.moveTo(pp.x, pp.z, 7.4, 1.2 + (this.i % 5) * 0.3, dt);
        if (!this.walking) face = pp;
        break;
      case 'sit':
        face = pp;
        this.sitT -= dt;
        if (this.sitT <= 0) this.state = 'pack';
        break;
      default: // 'scripted': in conversation
        face = pp;
    }

    if (face) this.yaw = turnToward(this.yaw, Math.atan2(face.x - this.pos.x, face.z - this.pos.z), dt * 7);

    // pose
    const u = this.mesh.userData, m = this.mesh;
    const sitting = this.state === 'sit' || (this.state === 'scripted' && this.nextState === 'sit');
    m.rotation.y = this.yaw;
    m.rotation.x += ((sitting ? -0.5 : 0) - m.rotation.x) * Math.min(1, dt * 10);
    const sw = this.walking ? Math.sin(this.anim * 17) * 0.75 : 0;
    u.legs[0].rotation.x = sw; u.legs[3].rotation.x = sw;
    u.legs[1].rotation.x = -sw; u.legs[2].rotation.x = -sw;
    const keen = (dist < 6 && sameFloor) || this.state === 'follow' || this.state === 'hunt';
    u.tail.rotation.y = Math.sin(this.anim * (keen ? 19 : 5)) * (keen ? 0.75 : 0.3);
    const listening = !this.walking && dist < 3.5 && this.talkT <= 0;
    const tilt = this.talkT > 0 ? Math.sin(this.anim * 15) * 0.14 : listening ? 0.32 * (this.i % 2 ? 1 : -1) : 0;
    u.head.rotation.z += (tilt - u.head.rotation.z) * Math.min(1, dt * 9);
    u.head.rotation.x = this.walking ? Math.sin(this.anim * 17) * 0.06 : 0;
  }
}

export const dogs = {
  list: [],
  hunting: false,
  speakT: 6,
  lastBeatAt: -999,
  nudgeT: 1,

  init(scene) {
    this.scene = scene;
    const box = (w, h, d, color) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(color));
    // things the pack makes
    this.squeaky = box(0.22, 0.14, 0.14, '#ffd23a');
    this.squeaky.position.set(CAMPS.squeak.x + 0.6, 0.14, CAMPS.squeak.z + 0.5);
    this.totem = new THREE.Group();
    const pole = box(0.06, 1.5, 0.06, '#6a4a2a');
    pole.position.y = 0.75;
    const ball = box(0.24, 0.24, 0.24, '#c8e03a');
    ball.position.y = 1.6;
    this.totem.add(pole, ball);
    this.totem.position.set(TOTEM.x, 0.05, TOTEM.z);
    this.flag = new THREE.Group();
    const staff = box(0.05, 1.9, 0.05, '#6a4a2a');
    staff.position.y = 0.95;
    this.cloth = box(0.5, 0.34, 0.04, '#3f6fb5');
    this.cloth.position.set(0.27, 1.7, 0);
    this.flag.add(staff, this.cloth);
    this.flag.position.set(CAMPS.hunt.x + 1.5, 0.05, CAMPS.hunt.z + 1.1);
    scene.add(this.squeaky, this.totem, this.flag);
    this.spawn();
  },

  spawn() {
    for (const d of this.list) this.scene.remove(d.mesh);
    this.list = DOGS.map((def, i) => new Dog(def, i, this.scene));
    this.hunting = false;
    this.lastBeatAt = -999;
    if (!save.dogs) save.dogs = {};
    if (!save.pack) save.pack = { beat: 0, done: false };
    for (const d of this.list) {
      if (save.dogs[d.id]) {
        d.collected = true;
        d.inPack = true;
        d.state = 'pack';
        d.snapTo(DEN.x + rand(-DEN.r, DEN.r), DEN.z + rand(-DEN.r, DEN.r) * 0.6);
        continue;
      }
      const o = d.def.owner && G.npcs.find((n) => n.id === d.def.owner);
      if (o) {
        d.owner = o;
        d.state = 'owned';
        d.snapTo(o.pos.x + 0.8, o.pos.z + 0.5, o.pos.y);
      } else {
        const at = d.def.at || [rand(-40, -28), rand(-10, 10)];
        d.home = { x: at[0], z: at[1] };
        d.snapTo(at[0], at[1]);
      }
    }
    const p = save.pack;
    if (!p.done && p.beat >= PACK.beats.length) this.startHunt();
    this.applyBeat();
  },

  get total() { return this.list.length; },
  byId(id) { return this.list.find((d) => d.id === id); },
  count() { return this.list.filter((d) => d.collected).length; },
  pack() { return this.list.filter((d) => d.inPack); },
  packCount() { return this.pack().length; },

  // ------------------------------------------------------------ the pack ---

  mood() {
    const p = save.pack;
    if (p.done) return 'calm';
    if (this.hunting) return 'hunt';
    if (p.beat >= 5) return 'circle';
    if (p.beat >= 4) return 'camps';
    return 'calm';
  },

  lockRoles() {
    const p = save.pack;
    if (p.roles) return;
    const pack = this.pack(), used = new Set();
    p.roles = {};
    for (const r of ROLES) {
      const want = (PACK.roles[r] || []).map((id) => pack.find((d) => d.id === id)).find((d) => d && !used.has(d.id));
      const d = want || pack.find((x) => !used.has(x.id)) || pack[0];
      if (d) { p.roles[r] = d.id; used.add(d.id); }
    }
    saveGame();
  },

  role(name) {
    const p = save.pack;
    return (p.roles && this.byId(p.roles[name])) || this.pack()[0] || this.list[0];
  },

  roleOf(dog) {
    const r = save.pack.roles;
    return r ? ROLES.find((k) => r[k] === dog.id) || null : null;
  },

  /** Squeaky-keepers or mud-faced hunters. */
  tribe(dog) {
    const r = this.roleOf(dog);
    return r === 'chief' || r === 'thinker' || r === 'pup' || !save.pack.roles ? 'squeak' : 'hunt';
  },

  circles(dog) {
    const r = this.roleOf(dog);
    return r !== 'chief' && r !== 'thinker';
  },

  fill(text) {
    return String(text).replace(/\{(chief|hunter|thinker|pup)\}/g, (_, r) => this.role(r).name);
  },

  beatReady() {
    const p = save.pack;
    if (p.done || this.hunting || p.beat >= PACK.beats.length) return false;
    if (p.beat === 0 && this.packCount() < PACK.critical) return false;
    return G.time - this.lastBeatAt > 20;
  },

  /** After all of it, in the evening: they have heard there is a show (PACK.show). */
  showReady() {
    return !!save.pack.done && !this.hunting && story.act >= 2 && !story.thanked('dogs');
  },

  /** Make the office look like wherever the story has got to. */
  applyBeat() {
    const p = save.pack, live = !p.done;
    this.squeaky.visible = p.beat >= 1;
    const broken = p.beat >= 5;
    this.squeaky.scale.y = broken ? 0.25 : 1;
    this.squeaky.rotation.z = broken ? 0.5 : 0;
    this.squeaky.position.y = broken ? 0.09 : 0.14;
    this.totem.visible = live && p.beat >= 3;
    this.flag.visible = live && p.beat >= 4;
    const thinker = p.roles ? this.byId(p.roles.thinker) : null;
    if (thinker && thinker.def.look.extraColor) this.cloth.material = flat(thinker.def.look.extraColor);
    for (const d of this.list) {
      const u = d.mesh.userData;
      u.mud.visible = live && d.inPack && p.beat >= 2 && this.tribe(d) === 'hunt';
      if (u.extra) u.extra.visible = !(d === thinker && live && p.beat >= 4);
    }
    G.packLoud = live && p.beat >= 5; // the office is no longer a place to think
  },

  packMove(dog, dt) {
    const mood = this.mood();
    if (mood === 'circle' && this.circles(dog)) {
      const ring = this.pack().filter((d) => this.circles(d));
      const k = ring.indexOf(dog), a = G.time * 0.75 + (k / Math.max(1, ring.length)) * TAU;
      const tx = TOTEM.x + Math.cos(a) * TOTEM.ring, tz = TOTEM.z + Math.sin(a) * TOTEM.ring;
      dog.moveTo(tx, tz, 5.5, 0.1, dt);
      if (dog.blocked > 0.8) dog.snapTo(tx, tz, dog.pos.y);
      return;
    }
    dog.wander(mood === 'camps' || mood === 'circle' ? CAMPS[this.tribe(dog)] : DEN, dt);
  },

  collect(dog) {
    if (dog.collected) return;
    dog.collected = true;
    save.dogs[dog.id] = 1;
    saveGame();
    const n = this.count();
    G.sound.sfx('bark', 1.2);
    addScore(100);
    G.ui.toast(`${dog.name} is with you now. (${n}/${this.total} dogs)`, n === 1 ? 'Walk it back to your office. It will know what to do.' : '', 'ach');
    if (dog.owner) {
      const o = dog.owner, line = dog.def.stolenLine;
      stat('stolen');
      achieve('steal');
      if (G.wanted) G.wanted.add(G.wanted.trouble.stealDog, 'stole a dog');
      o.remember(`Dustin took your dog, ${dog.name}.`);
      if (line && !o.rag && o.distTo(G.player.pos) < 16) G.after(1.6, () => { if (!o.rag) o.say({ t: line, s: 6 }); });
    }
    else if (G.wanted) G.wanted.add(G.wanted.trouble.rescueDog, 'rescued a dog', true); // a stray, off the street: that one counts for him, on the record too
    dog.owner = null;
    dog.slot = this.list.filter((d) => d.state === 'follow' || d.nextState === 'follow').length;
    dog.followT = 0;
    if (n >= PACK.achieve) achieve('dogs');
    if (n >= this.total) achieve('alldogs');
  },

  sendHome(dog) {
    dog.state = 'toDock';
    dog.runT = 2.2;
    dog.blocked = 0;
  },

  /** Dogs do not walk between places. They are simply in the office. */
  arrive(dog) {
    if (!inRect(OFFICE, dog.pos.x, dog.pos.z)) dog.snapTo(DEN.x + rand(-DEN.r, DEN.r) * 0.8, DEN.z + rand(-1.5, 1.5), 0.3);
    dog.state = 'pack';
    dog.inPack = true;
    dog.target = null;
    const n = this.packCount();
    if (dog.distTo(G.player.pos) < 12 && G.mode === 'play') { dog.say(pick(DOG_POOLS.home)); dog.sayCd = 14; this.speakT = 7; }
    if (n === 2 && PACK.critical > 2) G.ui.toast('Two dogs in your office.', 'They have started holding meetings.');
    if (n === PACK.critical && save.pack.beat === 0) G.ui.toast(`${n} dogs in your office.`, 'They look organised. That cannot be good. Go and talk to them.', 'bad');
    errands.refresh();
    this.applyBeat();
  },

  startHunt() {
    this.hunting = true;
    for (const d of this.pack()) {
      if (d.state === 'scripted') d.nextState = 'hunt';
      else d.state = 'hunt';
    }
  },

  /** Somebody finally said sit. */
  finish() {
    const p = save.pack;
    if (p.done) return;
    p.done = true;
    this.hunting = false;
    saveGame();
    for (const d of this.pack()) {
      d.sitT = rand(8, 11);
      if (d.state === 'scripted') d.nextState = 'sit';
      else d.state = 'sit';
    }
    this.applyBeat();
    achieve('fleas');
    addRage(-40);
    addScore(500, 'Order restored.');
  },

  onSigh() {
    if (!this.hunting || G.mode !== 'play') return false;
    const pp = G.player.pos;
    const near = this.pack().filter((d) => d.distTo(pp) < 7).sort((a, b) => a.distTo(pp) - b.distTo(pp));
    if (near.length < Math.min(3, this.packCount())) return false;
    G.after(0.9, () => { if (this.hunting && G.mode === 'play') openFinale(near[0]); });
    return true;
  },

  /** Something for this dog to say, given what it is up to. */
  ambient(dog, state = dog.state) {
    const p = save.pack;
    if (state === 'follow') return pick(DOG_POOLS.follow);
    if (state === 'hunt') return pick(DOG_POOLS.beast);
    if (state !== 'pack' && state !== 'sit') return dog.nextLine();
    if (p.done) return pick(DOG_POOLS.after);
    const mood = this.mood();
    if (mood === 'circle') return pick(this.circles(dog) ? DOG_POOLS.chant : DOG_POOLS.squeak);
    if (p.beat >= 2) return pick(DOG_POOLS[this.tribe(dog)]);
    if (p.beat >= 1 || this.packCount() >= 3) return pick(DOG_POOLS.packOrganised);
    return pick(DOG_POOLS.packHappy);
  },

  /** A sentence of circumstances for the AI. */
  context(dog) {
    const p = save.pack, n = this.packCount();
    if (dog.state === 'follow' || dog.prevState === 'follow') return 'You are following Dustin right now, which is the best job you have ever had.';
    if (!dog.inPack) return dog.def.owner && !dog.collected ? 'You have an owner nearby, but you would leave with Dustin in a heartbeat.' : 'You are a stray. You only just met Dustin and already adore him.';
    if (p.done) return `You live in a pack of ${n} dogs in Dustin's office at the theatre. The pack briefly became a toner-faced tribe that gave up sitting; Dustin said "sit" and it ended. Nobody talks about the toner time.`;
    if (this.hunting) return 'Your pack has decided Dustin is the Beast from the big chair and is chasing him. You feel bad about it but everybody else is doing it.';
    if (p.beat >= 5) return 'Your pack\'s sacred squeaky toy is broken, so there are no rules. The pack chants in a circle around a ball on a stick and has sworn off sitting.';
    if (p.beat >= 2) return `Your pack has split: the Squeaky dogs, who love meetings and rules, and the hunters, who wear printer toner on their faces and want to catch the cat. You are with the ${this.tribe(dog) === 'hunt' ? 'hunters' : 'Squeaky dogs'}. Everybody fears a tall, sighing Beast that sits in the big chair.`;
    return `You live in a pack of ${n} dogs in Dustin's office at the theatre. It has a chair that spins. It is paradise. The pack has started holding meetings.`;
  },

  update(dt, playing) {
    for (const d of this.list) d.update(dt);
    if (!playing || G.mode !== 'play' || G.meltdown > 0) return;
    const pp = G.player.pos;

    // the occasional doglike thought, out loud
    this.speakT -= dt;
    if (this.speakT <= 0) {
      this.speakT = 1.2;
      if (G.talkers === 0) {
        let best = null, bd = 7.5;
        for (const d of this.list) {
          if (d.sayCd > 0 || d.talkT > 0 || d.state === 'scripted' || d.state === 'fetch') continue;
          const dist = d.distTo(pp);
          if (dist < bd && Math.abs(pp.y - d.pos.y) < 3) { bd = dist; best = d; }
        }
        if (best) {
          const loud = this.hunting || (best.state === 'pack' && this.mood() === 'circle');
          best.say(this.ambient(best));
          best.sayCd = rand(14, 26);
          this.speakT = loud ? rand(3.5, 6) : rand(8, 14);
          addRage(loud ? 2.5 : -1.5); // dogs are good for him. Tribes are not.
          if (loud) story.set('hrLast', best.id); // and one he can name to HR (OUTBOX `hr`)
        }
      }
    }

    // anything thrown is a ball
    for (const pr of G.props.list) {
      if (pr.hot <= 0 || pr.held || (pr.fetchAt || 0) > G.time) continue;
      const t = pr.body.translation();
      let best = null, bd = 13;
      for (const d of this.list) {
        if (!['stray', 'follow', 'pack'].includes(d.state) || (d.state === 'pack' && this.mood() !== 'calm')) continue;
        const dist = Math.hypot(d.pos.x - t.x, d.pos.z - t.z);
        if (dist < bd) { bd = dist; best = d; }
      }
      pr.fetchAt = G.time + 6;
      if (best) best.fetch(pr);
    }

    // being hunted is tiring
    if (this.hunting) {
      let near = 0;
      for (const d of this.list) if (d.state === 'hunt' && d.distTo(pp) < 3.6 && Math.abs(pp.y - d.pos.y) < 2) near++;
      if (near >= Math.min(3, this.packCount())) {
        addRage(1.3 * dt);
        this.nudgeT -= dt;
        if (this.nudgeT <= 0) {
          this.nudgeT = rand(0.9, 1.7);
          G.sound.sfx('bark', rand(0.8, 1.7));
          const a = rand(0, TAU);
          G.player.ext.x += Math.cos(a) * 2.4;
          G.player.ext.z += Math.sin(a) * 2.4;
        }
      }
    }
  },
};

// ------------------------------------------------------------ talking ---

/** E on a dog. */
export function openDog(dog) {
  if (dogs.hunting) return openFinale(dog);
  if (dog.inPack && dogs.beatReady()) return openBeat();
  if (dog.inPack && dogs.showReady()) return openShow();
  begin(dog);
  dog.rounds = 0;
  errands.dogsMet();
  const opener = errands.opener(dog.id), told = !opener && G.outbox && G.outbox.lineFor(dog); // the email he has sent about it (HR's complaint)
  dog.say(opener || (told && told.t) || dogs.ambient(dog, dog.prevState));
  dog.sayCd = 12;
  addRage(-3);
  renderDog(dog);
}

function renderDog(dog) {
  const opts = [];
  // something this dog wants, or something he has brought it
  for (const o of errands.optionsFor(dog.id)) opts.push({ label: o.label, fn: () => exchange(dog, o.say, o.answer, -4, () => { o.then(); if (dialogOpen()) renderDog(dog); }) });
  opts.push({ label: "Who's a good dog.", fn: () => exchange(dog, "Who's a good dog.", pick(DOG_POOLS.good), -8) });
  // THE THEORY, while it is open: they have their own (src/game/evidence.js)
  const real = G.evidence && G.evidence.dogReply();
  if (real) opts.push({ label: real.say, fn: () => exchange(dog, real.say, real.answer, -2, () => { real.then(); dog.rounds++; if (dog.rounds >= 4) closeDialog(); else renderDog(dog); }) });
  opts.push({
    label: 'Who do you belong to?',
    fn: () => exchange(dog, 'Who do you belong to?', dog.def.owner && !dog.collected && dog.def.ownedLine ? dog.def.ownedLine : dog.inPack ? 'The pack! And the office! And a little bit you.' : pick(DOG_POOLS.stray), -2),
  });
  if (!dog.collected) opts.push({ label: dog.owner ? 'Steal this dog.' : 'Come on. With me.', fn: () => recruit(dog) });
  else if (dog.prevState === 'follow') opts.push({ label: 'Go to my office. Wait there.', fn: () => exchange(dog, 'Go to my office. Wait there.', 'The office! I know the office! I am already there! Watch!', 0, () => { dog.nextState = 'toDock'; dog.runT = 2.2; closeDialog(); }) });
  else opts.push({ label: 'How is the pack.', fn: () => exchange(dog, 'How is the pack.', dogs.ambient(dog, 'pack'), 0) });
  opts.push({ label: 'Walk away.', leave: true, fn: () => closeDialog() });
  show(dog.lastLine ? dog.lastLine.t : '...', opts.map((o) => ({ label: o.label, leave: o.leave })), (i) => opts[i].fn(), (text) => typed(dog, text));
}

function exchange(dog, dustinLine, answer, rage, then) {
  dog.remember(`Dustin said: "${dustinLine}"`);
  dustinThen(dustinLine, () => {
    npcThen(dog, answer, () => {
      addRage(rage);
      if (then) return then();
      dog.rounds++;
      if (dog.rounds >= 4) closeDialog();
      else renderDog(dog);
    });
  });
}

function typed(dog, text) {
  // ponytail: bound once, while it is the open one; a dog's conversation has no busy flag to carry
  const on = still();
  dog.remember(`Dustin said: "${text.slice(0, 120)}"`);
  dustinThen(text, () => {
    show('…', [], () => {}, null);
    llm.reply(dog, text).then((t) => {
      if (!on()) return;
      npcThen(dog, t || pick(DOG_POOLS.good), () => renderDog(dog));
    });
  });
}

function recruit(dog) {
  const say = dog.owner ? 'You are coming with me.' : 'Come on. With me.';
  // a dog that wants something has to be given it first (that is an errand: see missions.js)
  if (dog.def.wants && !errands.fed(dog.id)) return exchange(dog, say, dog.def.wantLine || 'I would. But you are not holding the thing I want.', 0);
  dog.remember('Dustin asked you to come with him. You said yes immediately.');
  dustinThen(say, () => {
    npcThen(dog, pick(DOG_POOLS.come), () => {
      dogs.collect(dog);
      dog.nextState = 'follow';
      closeDialog();
    });
  });
}

/** The box with nobody's turn in it: someone is still talking. */
function listen(dog, text) {
  G.ui.dialog({ who: dog.name, role: dog.def.role, text, options: [], onPick: () => {}, onType: null });
}

function openBeat() {
  const p = save.pack, D = dogs;
  D.lockRoles();
  const beat = PACK.beats[p.beat];
  const speaker = D.role(beat.who);
  begin(speaker);
  G.ui.toast(beat.title, '', 'bad');
  const say = D.fill(beat.say);
  npcThen(speaker, say, () => {
    addRage(4);
    show(say, beat.opts.map((o) => ({ label: D.fill(o[0]) })).concat([{ label: 'Walk away. (This is not over.)', leave: true }]), (i) => {
      if (i >= beat.opts.length) return closeDialog();
      const [line, who, answer] = beat.opts[i];
      listen(speaker, say);
      dustinThen(D.fill(line), () => {
        listen(D.role(who), D.fill(answer));
        npcThen(D.role(who), D.fill(answer), () => {
          p.beat++;
          saveGame();
          D.lastBeatAt = G.time;
          addScore(50);
          addRage(3);
          if (p.beat >= PACK.beats.length) {
            D.startHunt();
            G.ui.toast('The pack is hunting you.', 'Run. Or turn around and be the adult.', 'bad');
          }
          errands.refresh();
          D.applyBeat();
          closeDialog();
        });
      });
    }, null);
  });
}

/** The evening after: is tonight the show? Only the first answer settles it, and only when no complaint stands in the way. */
function openShow() {
  const S = PACK.show, D = dogs;
  D.lockRoles();
  const speaker = D.role(S.who);
  begin(speaker);
  G.ui.toast(S.title, '', 'lead');
  npcThen(speaker, S.say, () => {
    show(S.say, S.opts.map((o) => ({ label: o[0] })).concat([{ label: 'Walk away.', leave: true }]), (i) => {
      if (i >= S.opts.length) return closeDialog();
      const [line, who, answer] = S.opts[i];
      listen(speaker, S.say);
      dustinThen(line, () => {
        listen(D.role(who), answer);
        npcThen(D.role(who), answer, () => {
          if (i > 0) return closeDialog(); // they will ask again
          // he named them to HR and has not owned up: they will not come, and nothing is settled
          if (story.complained('dogs')) {
            const c = D.role(S.refuse[0]) || speaker;
            listen(c, S.refuse[1]);
            return npcThen(c, S.refuse[1], () => closeDialog());
          }
          dustinThen(S.dustin, () => {
            const h = D.role('hunter') || speaker;
            listen(h, S.hunter);
            npcThen(h, S.hunter, () => {
              if (!story.thank('dogs')) return closeDialog(); // settled some other way meanwhile: nothing to pay out
              saveGame();
              addScore(300);
              addRage(-10);
              G.ui.toast(S.toast[0], S.toast[1], 'lead');
              errands.refresh();
              closeDialog();
            });
          });
        });
      });
    }, null);
  });
}

/** Dustin turns around. */
function openFinale(dog) {
  const F = PACK.finale, D = dogs;
  D.lockRoles();
  const speaker = D.role('hunter') || dog;
  begin(speaker);
  speaker.say(F.say);
  show(F.say, F.opts.map((label) => ({ label })), (i) => {
    listen(speaker, F.say);
    dustinThen(F.opts[i], () => {
      D.finish();
      G.sound.sfx('task');
      const lines = F.after.slice();
      const next = () => {
        const l = lines.shift();
        if (!l) return dustinThen(F.close, () => closeDialog());
        listen(D.role(l[0]), D.fill(l[1]));
        npcThen(D.role(l[0]), D.fill(l[1]), next);
      };
      next();
    });
  }, null);
}
