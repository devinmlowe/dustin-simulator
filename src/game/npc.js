import * as THREE from 'three';
import { G, rand, pick, clamp, lerp } from '../state.js';
import { G_NPC, G_RAG } from '../engine/phys.js';
import { ZONES, QUIET, inRect } from '../world/map.js';
import { makeHumanoid, poseHumanoid, seatHumanoid, headset, PART_DIMS } from './models.js';
import { POOLS } from '../data/cast.js';

// NPC brain: wander around a home zone, notice Dustin, walk over, say
// something stupid, wait to be answered, repeat forever. They steer by walking
// in a straight line and being surprised by walls.

const _a = new THREE.Vector3();
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
const norm = (l) => (typeof l === 'string' ? { t: l, s: 8 } : l);

export class NPC {
  constructor(def, ctx) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.ctx = ctx; // { scene, phys, voice, player }
    this.seed = Math.abs(hash(def.id));
    this.color = `hsl(${this.seed % 360} 80% 70%)`;
    this.h = makeHumanoid(def.look);
    this.group = this.h.group;
    ctx.scene.add(this.group);

    this.home = ZONES[def.zone] || ZONES.lobby;
    const r = this.home.r;
    this.pos = new THREE.Vector3(rand(r[0], r[2]), this.home.y || 0, rand(r[1], r[3]));
    if (def.at) this.pos.set(def.at[0], def.at[1], def.at[2]);
    this.yaw = rand(0, 6.28);
    this.state = 'idle';
    this.stateT = rand(0.5, 4);
    this.cool = rand(4, 16) / (def.chatty || 1);
    this.target = { x: this.pos.x, z: this.pos.z };
    this.speed = def.speed || rand(1.5, 2.1);
    this.blockedT = 0;
    this.stuckT = 0;
    this.talkT = 0;
    this.glitchT = 0;
    this.anim = rand(0, 10);
    this.memory = [];
    this.fresh = null; // a line pre-written by the LLM, if that is switched on
    this.deck = [];
    this.lastLine = null;
    this.rag = null;
    this.shoved = 0;
    this.gone = false;

    const R = ctx.phys.R;
    this.body = ctx.phys.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(this.pos.x, this.pos.y + 0.85, this.pos.z),
    );
    this.capsule = ctx.phys.world.createCollider(R.ColliderDesc.capsule(0.5, 0.3).setCollisionGroups(G_NPC), this.body);
    this.sync();
  }

  get talking() {
    return this.talkT > 0;
  }
  get busy() {
    return this.state === 'talk' || this.state === 'wait' || this.state === 'accost';
  }
  distTo(p) {
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
  }
  center(out = _a) {
    if (this.rag) {
      const t = this.rag.bodies.torso.translation();
      return out.set(t.x, t.y, t.z);
    }
    return out.set(this.pos.x, this.pos.y + 1.0, this.pos.z);
  }

  remember(text) {
    this.memory.push(text);
    if (this.memory.length > 8) this.memory.shift();
  }

  nextLine() {
    // the story has a line for them that will not wait
    const sl = G.hooks.storyLine && G.hooks.storyLine(this);
    if (sl) return norm(sl);
    if (this.fresh) {
      const t = this.fresh;
      this.fresh = null;
      return { t, s: 10, fresh: true };
    }
    const d = this.def;
    if (!d.calming && !d.statue && !d.noTall && Math.random() < 0.16) {
      return norm(pick(Math.random() < 0.65 ? POOLS.height : POOLS.ginger));
    }
    if (!this.deck.length) {
      const src = d.lines && d.lines.length ? d.lines : POOLS[d.pool] || POOLS.towns;
      this.deck = [...src].sort(() => Math.random() - 0.5);
    }
    return norm(this.deck.pop());
  }

  /** Speak. Returns the duration in seconds. `onEnd(spoken)`: see Voice.say. */
  say(line, { quiet = false, stupid = true, onEnd = null } = {}) {
    // the presentation is a private showing: nobody but Lou is heard, or subtitled, over it
    if (G.mode === 'theory' && this.id !== 'lou') { if (onEnd) onEnd(false); return 0; }
    // and nobody is heard over the Narrator either (src/game/narrator.js)
    if (G.mode === 'narrator') { if (onEnd) onEnd(false); return 0; }
    const l = norm(line);
    const v = this.def.voice || {};
    const dur = this.ctx.voice.say({ who: this.name, text: l.t, pitch: v.pitch, rate: v.rate, seed: this.seed, color: this.color, quiet, onEnd });
    this.talkT = dur;
    this.lastLine = l;
    this.lineAt = G.time + dur; // when they finished saying it
    this.remember(`You said: "${l.t}"`);
    if (stupid && G.hooks.heard) G.hooks.heard(this, l);
    return dur;
  }

  startTalk(line) {
    this.state = 'talk';
    this.say(line || this.nextLine());
    G.lastTalker = this;
  }

  deflate() {
    this.say(pick(POOLS.deflate), { stupid: false });
    this.state = 'deflated';
    this.stateT = 7;
    this.cool = 80;
  }

  release(cool = rand(20, 42)) {
    this.state = this.baseState || 'idle';
    this.stateT = rand(0.5, 2);
    this.cool = cool / (this.def.chatty || 1);
  }

  pickTarget() {
    const r = this.home.r;
    this.target = { x: rand(r[0], r[2]), z: rand(r[1], r[3]) };
  }

  /** Walk in a straight line toward a point. Returns 'there' | 'blocked' | 'moving'. */
  moveToward(tx, tz, speed, dt, stopAt = 0.35) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < stopAt) return 'there';
    const nx = dx / dist, nz = dz / dist;
    this.yaw = turnToward(this.yaw, Math.atan2(nx, nz), dt * 7);
    const phys = this.ctx.phys;
    const hit = phys.ray(this.pos.x, this.pos.y + 0.55, this.pos.z, nx, 0, nz, 0.7);
    this.walking = true;
    if (hit >= 0 && hit < 0.55) {
      // walking into a wall, with great confidence
      this.blockedT += dt;
      if (this.blockedT > 1.3) {
        this.blockedT = 0;
        return 'blocked';
      }
      return 'moving';
    }
    this.blockedT = Math.max(0, this.blockedT - dt);
    this.pos.x += nx * speed * dt;
    this.pos.z += nz * speed * dt;
    return 'moving';
  }

  settleOnGround(dt) {
    const gy = this.ctx.phys.groundY(this.pos.x, this.pos.y, this.pos.z, 0.9, 6);
    if (gy !== null) this.pos.y = gy > this.pos.y ? gy : lerp(this.pos.y, gy, clamp(dt * 10, 0, 1));
  }

  canNotice(pp, dist) {
    const d = this.def;
    if (G.mode !== 'play' || G.meltdown > 0 || d.entourage || d.silent || G.hrBusy) return false;
    // with enough on his HR file, or once everybody knows he complained about somebody, people find somewhere else to be (Kyle does not)
    if (!d.follow && G.wanted && (G.wanted.marks >= G.wanted.quietMarks || G.wanted.shunned)) return false;
    if (Math.abs(pp.y - this.pos.y) > 1.6) return false;
    if (G.talkers >= 2) return false;
    if (!d.follow) {
      for (const q of QUIET) if (inRect(q.r, pp.x, pp.z) && pp.y >= q.yMin && !inRect(q.r, this.pos.x, this.pos.z)) return false;
    }
    const range = d.stay || d.statue ? 4.6 : d.follow ? 30 : 8.5;
    if (dist > range) return false;
    if (d.follow) return true;
    // line of sight
    const e = this.ctx.player.eye(_a);
    const ox = this.pos.x, oy = this.pos.y + 1.5, oz = this.pos.z;
    const dx = e.x - ox, dy = e.y - oy, dz = e.z - oz;
    const len = Math.hypot(dx, dy, dz) || 1;
    const hit = this.ctx.phys.ray(ox, oy, oz, dx / len, dy / len, dz / len, len);
    return hit < 0 || hit > len - 0.4;
  }

  update(dt) {
    this.anim += dt;
    if (this.talkT > 0) this.talkT -= dt;
    if (this.gone) return;
    if (this.rag) return this.updateRagdoll(dt);

    const player = this.ctx.player;
    const pp = player.pos;
    const dist = this.distTo(pp);
    const d = this.def;
    this.walking = false;
    this.cool -= dt;
    let pose = 'idle';

    switch (this.state) {
      case 'idle':
      case 'wander': {
        if (this.cool <= 0 && this.canNotice(pp, dist)) {
          if (d.statue) {
            // only speaks when you are not looking at it
            const f = player.forward(_a);
            const dot = (f.x * (this.pos.x - pp.x) + f.z * (this.pos.z - pp.z)) / (dist || 1);
            if (dot < 0.2) { this.startTalk(); this.state = 'wait'; this.stateT = 6; }
            break;
          }
          if (d.stay && dist < 4.6) { this.startTalk(); break; }
          this.state = 'accost';
          this.stuckT = 0;
          break;
        }
        if (d.statue) break;
        if (this.state === 'idle') {
          this.stateT -= dt;
          if (this.stateT <= 0) { this.pickTarget(); this.state = 'wander'; }
        } else {
          const r = this.moveToward(this.target.x, this.target.z, this.speed, dt);
          if (r !== 'moving') { this.state = 'idle'; this.stateT = rand(1, 6); }
          if (Math.random() < dt * 0.01) this.glitchT = 3; // the occasional T-pose glide
        }
        break;
      }
      case 'accost': {
        const r = this.moveToward(pp.x, pp.z, this.speed * 1.5, dt, 2.0);
        if (r === 'there') { this.startTalk(); break; }
        this.stuckT += r === 'blocked' ? 1.5 : dt * (dist > 14 ? 1 : 0.15);
        if (d.follow && (this.stuckT > 3 || dist > 26)) {
          // Kyle does not respect level geometry
          const f = player.forward(_a);
          const bx = pp.x - f.x * 2.6, bz = pp.z - f.z * 2.6;
          const gy = this.ctx.phys.groundY(bx, pp.y, bz, 1, 3);
          if (gy !== null && Math.abs(gy - pp.y) < 0.6) {
            this.pos.set(bx, gy, bz);
            this.stuckT = 0;
            G.hooks.kylePop && G.hooks.kylePop();
          } else this.stuckT = 1.5;
        } else if (!d.follow && (this.stuckT > 4 || dist > 16 || Math.abs(pp.y - this.pos.y) > 2.5)) {
          this.release(rand(8, 16));
        }
        break;
      }
      case 'talk': {
        pose = 'talk';
        this.yaw = turnToward(this.yaw, Math.atan2(pp.x - this.pos.x, pp.z - this.pos.z), dt * 6);
        if (this.talkT <= 0) { this.state = 'wait'; this.stateT = rand(3.5, 5.5); }
        if (dist > 7 && !d.stay && !d.statue) {
          // you walked off mid-sentence. They noticed.
          if (d.follow || Math.random() < 0.4) { this.state = 'accost'; this.stuckT = 0; }
          else this.release();
        }
        break;
      }
      case 'wait': {
        if (!d.statue) this.yaw = turnToward(this.yaw, Math.atan2(pp.x - this.pos.x, pp.z - this.pos.z), dt * 6);
        this.stateT -= dt;
        if (dist > 6.5 && !d.stay && !d.statue) {
          if (d.follow) { this.state = 'accost'; this.stuckT = 0; this.cool = 0; }
          else this.release();
        } else if (this.stateT <= 0) {
          if (Math.random() < 0.25 && !d.statue && G.mode === 'play' && G.meltdown <= 0) this.startTalk();
          else this.release();
        }
        break;
      }
      case 'deflated': {
        pose = 'sad';
        const ax = this.pos.x + (this.pos.x - pp.x), az = this.pos.z + (this.pos.z - pp.z);
        this.moveToward(ax, az, 0.9, dt);
        this.stateT -= dt;
        if (this.stateT <= 0) this.release(70);
        break;
      }
      case 'getup': {
        pose = 'tpose';
        this.stateT -= dt;
        if (this.stateT <= 0) this.release(rand(10, 25));
        break;
      }
      case 'perform': {
        pose = 'jazz';
        this.stateT -= dt;
        this.yaw = turnToward(this.yaw, 0, dt * 3);
        if (this.stateT <= 0 && dist < 22 && G.mode === 'play') {
          this.stateT = rand(14, 24);
          if (d.onStage) this.say(pick(d.onStage));
          this.ctx.sound && this.ctx.sound.sfx('jazz');
        }
        break;
      }
      case 'goto': {
        const r = this.moveToward(this.target.x, this.target.z, this.speed * 1.3, dt, 0.5);
        this.gotoT = (this.gotoT || 0) + dt;
        if (r === 'there' || this.gotoT > 14) {
          // close enough for show business
          this.pos.x = this.target.x; this.pos.z = this.target.z; this.pos.y = this.target.y ?? this.pos.y;
          this.state = this.afterGoto || 'idle';
          this.stateT = 2;
          this.gotoT = 0;
        }
        break;
      }
      case 'escort': {
        // bodyguards orbit their principal
        const b = this.boss;
        if (b && !b.rag) {
          const ang = this.slot + G.time * 0.15;
          const tx = b.pos.x + Math.cos(ang) * 1.3, tz = b.pos.z + Math.sin(ang) * 1.3;
          const r = this.moveToward(tx, tz, 3.4, dt, 0.25);
          if (r === 'blocked' || this.distTo(b.pos) > 6) { this.pos.x = tx; this.pos.z = tz; this.pos.y = b.pos.y; }
        }
        break;
      }
      case 'post': // put somewhere and told which way to face (the show does this to the guards)
        break;
      case 'mark': {
        // blocking (the show does this to its cast): walk to the mark, then face the house in the pose
        const m = this.mark, dx = m.x - this.pos.x, dz = m.z - this.pos.z, far = Math.hypot(dx, dz);
        this.glitchT = 0;
        if (far > 0.02) {
          const step = Math.min(far, m.speed * dt);
          this.pos.x += (dx / far) * step;
          this.pos.z += (dz / far) * step;
          this.yaw = turnToward(this.yaw, Math.atan2(dx, dz), dt * 10);
          this.walking = true;
        } else {
          this.yaw = turnToward(this.yaw, 0, dt * 8);
          pose = m.pose;
        }
        break;
      }
      default: // 'scripted': someone else is driving
        pose = this.talkT > 0 ? 'talk' : 'idle';
        this.yaw = turnToward(this.yaw, Math.atan2(pp.x - this.pos.x, pp.z - this.pos.z), dt * 6);
        break;
    }

    // Dustin is large. Anyone standing in his way gets shouldered aside.
    if (!d.statue) {
      const ox = this.pos.x - pp.x, oz = this.pos.z - pp.z;
      const od = Math.hypot(ox, oz);
      if (od < 0.85 && od > 0.01 && Math.abs(this.pos.y - pp.y) < 1.6) {
        const push = Math.min(0.85 - od, 4 * dt);
        this.pos.x += (ox / od) * push;
        this.pos.z += (oz / od) * push;
      }
    }
    if (!d.statue) this.settleOnGround(dt);
    if (this.walking && pose === 'idle') pose = 'walk';
    if (this.talkT > 0 && pose === 'walk') {
      // walk AND gesture. Multitasking.
    }
    this.glitchT -= dt;
    if (this.glitchT > 0 || d.statue) pose = d.statue ? 'idle' : 'tpose';
    this.pose = pose;
    poseHumanoid(this.h, pose, pose === 'walk' || pose === 'sad' ? this.anim * 8 : this.anim * 3, d.statue ? 0 : 1);
    if (d.id === 'jogger' && pose === 'idle') poseHumanoid(this.h, 'walk', this.anim * 12, 1);
    if (this.pushT > 0) {
      // both hands, straight out: the shove comes back
      this.pushT -= dt;
      const P = this.h.parts, k = Math.min(1, this.pushT / 0.18);
      P.armL.rotation.set(-1.55 * k, 0, 0.12);
      P.armR.rotation.set(-1.55 * k, 0, -0.12);
      P.torso.rotation.x = 0.22 * k;
    }
    if (this.h.faces) this.h.faceMat.map = this.h.faces[this.talkT > 0 && ((this.anim * 9) | 0) % 2 ? 1 : 0];
    this.sync();
    if (this.seated && this.state !== 'getup') {
      // in a seat in the house, for the show (src/game/show.js), facing the stage
      this.yaw = Math.PI;
      this.group.rotation.y = Math.PI;
      seatHumanoid(this.h, true);
    }
  }

  sync() {
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + 0.85, z: this.pos.z });
  }

  // ------------------------------------------------------------- ragdoll ---

  ragdoll(vx, vy, vz, time = rand(3.2, 5)) {
    if (this.rag) {
      // already airborne: add to the problem
      const b = this.rag.bodies.torso;
      b.applyImpulse({ x: vx * 30, y: vy * 30, z: vz * 30 }, true);
      this.rag.t = Math.max(this.rag.t, 2);
      return;
    }
    const { phys, scene } = this.ctx;
    const R = phys.R, w = phys.world, s = this.h.scale;
    this.capsule.setEnabled(false);
    this.group.updateMatrixWorld(true);
    const rag = { bodies: {}, t: time, maxY: this.pos.y, startY: this.pos.y };
    for (const k of Object.keys(PART_DIMS)) {
      const mesh = this.h.parts[k];
      scene.attach(mesh);
      const dm = PART_DIMS[k];
      const body = w.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(mesh.position.x, mesh.position.y, mesh.position.z)
          .setRotation({ x: mesh.quaternion.x, y: mesh.quaternion.y, z: mesh.quaternion.z, w: mesh.quaternion.w })
          .setAngularDamping(0.7)
          .setLinearDamping(0.08)
          .setCcdEnabled(k === 'torso'),
      );
      w.createCollider(
        R.ColliderDesc.cuboid(dm.half[0] * s, dm.half[1] * s, dm.half[2] * s)
          .setTranslation(dm.off[0] * s, dm.off[1] * s, dm.off[2] * s)
          .setMass(k === 'torso' ? 30 : 4)
          .setFriction(0.9)
          .setRestitution(0.25)
          .setCollisionGroups(G_RAG),
        body,
      );
      rag.bodies[k] = body;
    }
    for (const k of Object.keys(PART_DIMS)) {
      const an = PART_DIMS[k].anchor;
      if (!an) continue;
      const jd = R.JointData.spherical({ x: an[0] * s, y: an[1] * s, z: an[2] * s }, { x: 0, y: 0, z: 0 });
      w.createImpulseJoint(jd, rag.bodies.torso, rag.bodies[k], true);
    }
    for (const k in rag.bodies) rag.bodies[k].setLinvel({ x: vx, y: vy, z: vz }, true);
    rag.bodies.torso.setAngvel({ x: rand(-6, 6), y: rand(-6, 6), z: rand(-6, 6) }, true);
    this.h.shadow.visible = false;
    this.rag = rag;
    this.state = 'ragdoll';
    this.shoved++;
    this.talkT = 0;
  }

  updateRagdoll(dt) {
    const rag = this.rag;
    for (const k in rag.bodies) {
      const b = rag.bodies[k], m = this.h.parts[k];
      const t = b.translation(), q = b.rotation();
      m.position.set(t.x, t.y, t.z);
      m.quaternion.set(q.x, q.y, q.z, q.w);
    }
    const tb = rag.bodies.torso;
    const tp = tb.translation();
    rag.maxY = Math.max(rag.maxY, tp.y);
    rag.t -= dt;
    const v = tb.linvel();
    const still = Math.hypot(v.x, v.y, v.z) < 1.2;
    if (G.meltdown > 0) return;
    if ((rag.t <= 0 && still) || rag.t < -5 || tp.y < -20) this.getUp();
  }

  /** Where somebody is and what they have on can change with the time of day: def.byAct, one entry an act. */
  applyAct(n) {
    const by = this.def.byAct;
    if (!by) return;
    let zone = this.def.zone, extra = null;
    for (let i = 0; i <= n; i++) if (by[i]) { zone = by[i].zone || zone; extra = by[i].extra || extra; }
    if (extra === 'headset' && !this.headset) this.headset = headset(this.h.parts.head);
    if (this.headset) this.headset.visible = extra === 'headset';
    const home = ZONES[zone] || this.home;
    if (home === this.home) return;
    this.home = home;
    this.zone = zone;
    if (this.rag || this.state === 'talk') return; // they will walk home from wherever they are
    const r = home.r;
    this.pos.set(rand(r[0], r[2]), home.y || 0, rand(r[1], r[3]));
    this.target = { x: this.pos.x, z: this.pos.z };
    this.state = 'idle';
  }

  getUp() {
    const { phys } = this.ctx;
    const rag = this.rag;
    const tp = rag.bodies.torso.translation();
    let x = tp.x, y = tp.y, z = tp.z;
    if (y < -5 || Math.abs(x) > 57 || z < -45 || z > 55) {
      const r = this.home.r;
      x = (r[0] + r[2]) / 2; z = (r[1] + r[3]) / 2; y = (this.home.y || 0) + 0.5;
    }
    const air = rag.maxY - rag.startY;
    for (const k in rag.bodies) {
      phys.world.removeRigidBody(rag.bodies[k]);
      const m = this.h.parts[k];
      this.group.add(m);
      m.position.copy(this.h.rest[k].p);
      m.quaternion.copy(this.h.rest[k].q);
      m.scale.set(1, 1, 1);
    }
    this.rag = null;
    const gy = phys.groundY(x, y, z, 0.6, 12);
    this.pos.set(x, gy ?? this.home.y ?? 0, z);
    this.capsule.setEnabled(true);
    this.h.shadow.visible = true;
    this.state = 'getup';
    this.stateT = 1.1;
    this.say(pick(Math.random() < 0.6 ? POOLS.ow : POOLS.getup), { stupid: false });
    G.hooks.landed && G.hooks.landed(this, air);
    this.sync();
  }
}

function turnToward(cur, target, maxStep) {
  let d = target - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return cur + clamp(d, -maxStep, maxStep);
}
