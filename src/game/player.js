import * as THREE from 'three';
import { G, settings, clamp, lerp, pick, stat } from '../state.js';
import { G_PLAYER, GRAVITY } from '../engine/phys.js';
import { LADDERS, inRect, SPAWN } from '../world/map.js';
import { makeHumanoid, makeFirstPersonRig, poseHumanoid, setLayer } from './models.js';
import { DUSTIN } from '../data/cast.js';

const R = 0.35;
const STAND_H = 1.9; // collision height. His eyes are at 1.93 and doors are 2.05: he fits, his forehead does not.
const CROUCH_H = 1.25;
const EYE = 1.93;
const KEY_TURN = 2.4; // radians a second while J or L is held: half a turn in about 1.3 s at the default look speed
const KEY_TILT = 1.4; // and while I or K is held
const _v = new THREE.Vector3();

export class Player {
  constructor(gfx, phys, input, sound) {
    this.gfx = gfx;
    this.phys = phys;
    this.input = input;
    this.sound = sound;
    this.pos = new THREE.Vector3(SPAWN.x, SPAWN.y, SPAWN.z); // feet
    this.vel = new THREE.Vector3();
    this.ext = new THREE.Vector3(); // shoves from cars, meltdowns, etc.
    this.yaw = SPAWN.yaw;
    this.pitch = 0;
    this.crouch = 0;
    this.grounded = false;
    this.third = false;
    this.bob = 0;
    this.stepAcc = 0;
    this.bonkCd = 0;
    this.doorBonks = 0;
    this.ladder = null; // the one he is on
    this.ladderDir = 1; // which way forward takes him on it
    this.ladderCd = 0; // just stepped off one: it leaves him alone for a moment
    this.hop = null; // being put down at the end of a ladder
    this.ladderHold = false; // just put down: the ladder waits until he lets go of forward, or walks clear
    this.ladderStuck = 0; // somebody is standing at the bottom of it (Kyle)
    this.inDoor = null;
    this.shoveT = 0;
    this.held = null;
    this.locked = false; // dialogue etc.
    this.gravScale = 1;
    this.airTime = 0;
    this.doors = [];

    const RA = phys.R;
    this.halfH = (STAND_H - 2 * R) / 2;
    this.body = phys.world.createRigidBody(
      RA.RigidBodyDesc.kinematicPositionBased().setTranslation(this.pos.x, this.pos.y + this.halfH + R, this.pos.z),
    );
    this.col = phys.world.createCollider(RA.ColliderDesc.capsule(this.halfH, R).setCollisionGroups(G_PLAYER), this.body);
    this.kcc = phys.world.createCharacterController(0.02);
    this.kcc.enableAutostep(0.42, 0.15, true);
    this.kcc.enableSnapToGround(0.3);
    this.kcc.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    this.kcc.setMinSlopeSlideAngle((62 * Math.PI) / 180);
    this.kcc.setApplyImpulsesToDynamicBodies(true);
    this.kcc.setCharacterMass(95);

    // Dustin himself: only visible in mirrors and in third person (layer 1)
    this.model = makeHumanoid(
      { skin: '#f0c8a8', shirt: '#18181c', pants: '#23232a', hair: '#c4501e', height: 2.02 },
      { dustin: true },
    );
    setLayer(this.model.group, 1);
    gfx.scene.add(this.model.group);

    this.fp = makeFirstPersonRig();
    gfx.camera.add(this.fp.rig);
    gfx.camera.rotation.order = 'YXZ';
  }

  forward(out = _v) {
    const cp = Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }

  eye(out) {
    return out.set(this.pos.x, this.pos.y + EYE - this.crouch * 0.78, this.pos.z);
  }

  teleport(x, y, z, yaw) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.ext.set(0, 0, 0);
    if (yaw !== undefined) this.yaw = yaw;
    const cy = y + this.halfH + R;
    this.body.setTranslation({ x, y: cy, z }, true);
    this.body.setNextKinematicTranslation({ x, y: cy, z });
    this.phys.world.propagateModifiedBodyPositionsToColliders();
  }

  syncBody() {
    const t = { x: this.pos.x, y: this.pos.y + this.halfH + R, z: this.pos.z };
    this.body.setTranslation(t, true);
    this.body.setNextKinematicTranslation(t);
    this.phys.world.propagateModifiedBodyPositionsToColliders();
  }

  setThird(on) {
    this.third = on;
    const cam = this.gfx.camera;
    if (on) { cam.layers.enable(1); cam.layers.disable(2); }
    else { cam.layers.disable(1); cam.layers.enable(2); }
  }

  /** door: it was a doorframe (or the duct), the kind of thing ducking would have avoided. */
  bonk(hard = false, door = false) {
    this.bonkCd = 1.2;
    this.gfx.fx.bonk = 1;
    this.sound.sfx('bonk');
    G.hooks.onBonk && G.hooks.onBonk(hard, door);
    if (!G.hooks.dustinSays) return;
    // the first doorframe of the day always gets the line that says what to do about it; after that, now and then
    const first = door && !this.doorBonks++;
    if (first || (door && Math.random() < 0.35)) G.hooks.dustinSays(pick(DUSTIN.duck));
    else if (Math.random() < 0.5) G.hooks.dustinSays(pick(DUSTIN.bonks));
  }

  /**
   * Turn the view: by however far the mouse or look pad moved this frame, and, while a look key is held, at a
   * steady rate per second of game time, so a held key turns as far at 30 frames a second as at 60. Look speed
   * scales both. Invert flips the mouse only: I always looks up.
   */
  look(dt) {
    const inp = this.input, d = inp.down, k = 0.0023 * settings.sens;
    const turn = (d.turnL ? 1 : 0) - (d.turnR ? 1 : 0), tilt = (d.lookU ? 1 : 0) - (d.lookD ? 1 : 0);
    this.yaw += -inp.lookX * k + turn * KEY_TURN * settings.sens * dt;
    this.pitch = clamp(this.pitch - inp.lookY * k * (settings.invertY ? -1 : 1) + tilt * KEY_TILT * settings.sens * dt, -1.45, 1.45);
  }

  update(dt) {
    const inp = this.input;
    const can = !this.locked;
    this.ladderCd -= dt;
    if (this.hop) return this.updateHop(dt);

    // look
    if (can) this.look(dt);

    // crouch (hold)
    const wantCrouch = can && inp.down.crouch;
    this.crouch = clamp(this.crouch + (wantCrouch ? 1 : -1) * dt * 8, 0, 1);
    const targetHalf = ((wantCrouch ? CROUCH_H : STAND_H) - 2 * R) / 2;
    if (Math.abs(targetHalf - this.halfH) > 0.001) {
      this.halfH = targetHalf;
      try { this.col.setHalfHeight(this.halfH); } catch { /* older rapier: stay tall */ }
      this.syncBody(); // keep his feet where they were instead of floating / sinking for a frame
    }

    // desired horizontal velocity
    const mv = can ? inp.moveVec() : { x: 0, y: 0 };
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let speed = wantCrouch ? 2.2 : inp.down.sprint ? 6.8 : 4.3;
    if (G.coffee > 0) speed *= 1.35;

    if (this.ladderHold && this.ladderCd <= 0 && (mv.y <= 0.1 || !this.nearLadder(1.5))) this.ladderHold = false;
    const ladder = this.ladderHold ? null : this.onLadder();
    if (ladder !== this.ladder) {
      // whichever end he gets on at, pushing forward takes him to the other one
      this.ladder = ladder;
      this.ladderDir = ladder && this.pos.y > (ladder.y0 + ladder.y1) / 2 ? -1 : 1;
    }
    let fwd = mv.y, climb = 0;
    if (ladder) {
      speed = 1.6;
      const push = mv.y > 0.1 ? 1 : mv.y < -0.1 ? -1 : 0;
      // looking hard up or down the ladder and pushing forward always goes that way
      climb = push > 0 && this.pitch < -0.6 ? -1 : push > 0 && this.pitch > 0.6 ? 1 : push * this.ladderDir;
      const atFoot = this.grounded && this.pos.y < ladder.y0 + 0.4;
      if (atFoot && this.ladderDir < 0 && push === 0) this.ladderDir = 1; // down, and let go: next time forward is up again
      // at the foot and still heading down: that is just walking. Otherwise he is climbing, not walking
      if (!(atFoot && climb < 0) && this.pos.y < ladder.y1 - 0.35) fwd = 0;
      // the end of the ladder: step off it, a pace clear, rather than hang there and start back the other way
      if (climb > 0 && this.pos.y >= ladder.y1 - 0.2) return this.stepOff(ladder, ladder.top);
      if (climb < 0 && atFoot) return this.stepOff(ladder, ladder.foot);
    }
    const tx = (-sy * fwd + cy * mv.x) * speed;
    const tz = (-cy * fwd - sy * mv.x) * speed;
    const a = this.grounded || ladder ? 14 : 3;
    this.vel.x = lerp(this.vel.x, tx, clamp(a * dt, 0, 1));
    this.vel.z = lerp(this.vel.z, tz, clamp(a * dt, 0, 1));

    if (ladder) {
      this.vel.y = climb * 3.4;
      if (can && inp.pressed('jump')) this.vel.y = 5;
    } else {
      this.vel.y += GRAVITY * this.gravScale * dt;
      if (this.grounded && this.vel.y < 0) this.vel.y = -1.5;
      if (can && inp.pressed('jump') && (this.grounded || this.airTime < 0.12)) {
        this.vel.y = 7.3;
        this.airTime = 1;
        this.sound.sfx('jump');
      }
    }
    this.vel.y = Math.max(this.vel.y, -40);

    // move through the character controller
    const d = { x: (this.vel.x + this.ext.x) * dt, y: (this.vel.y + this.ext.y) * dt, z: (this.vel.z + this.ext.z) * dt };
    this.kcc.computeColliderMovement(this.col, d, undefined, G_PLAYER);
    const m = this.kcc.computedMovement();
    const wasGrounded = this.grounded;
    const fallV = this.vel.y;
    this.grounded = this.kcc.computedGrounded();
    // climbing down onto somebody's head: get off the ladder anyway
    this.ladderStuck = ladder && climb < 0 && m.y > d.y * 0.3 ? this.ladderStuck + dt : 0;
    if (this.ladderStuck > 0.35) { this.ladderStuck = 0; return this.stepOff(ladder, ladder.foot); }
    if (d.y > 0 && m.y < d.y * 0.5 && !ladder) {
      // hit his head on a ceiling
      if (this.vel.y > 3 && this.bonkCd <= 0) this.bonk();
      this.vel.y = 0;
    }
    this.pos.x += m.x;
    this.pos.y += m.y;
    this.pos.z += m.z;
    this.airTime = this.grounded ? 0 : this.airTime + dt;
    if (this.grounded && !wasGrounded && fallV < -15) this.bonk(true);
    this.ext.multiplyScalar(Math.max(0, 1 - dt * (this.grounded ? 5 : 0.6)));
    if (this.grounded && this.ext.y < 0) this.ext.y = 0;

    if (this.pos.y < -25) this.teleport(SPAWN.x, 2, SPAWN.z); // fell out of the world. it happens.

    const cyy = this.pos.y + this.halfH + R;
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: cyy, z: this.pos.z });

    // doors: Dustin does not fit through them
    this.bonkCd -= dt;
    let now = null;
    for (const dr of this.doors) {
      if (this.pos.x > dr.x0 && this.pos.x < dr.x1 && this.pos.z > dr.z0 && this.pos.z < dr.z1 && Math.abs(this.pos.y - dr.y) < 0.9) {
        now = dr;
        break;
      }
    }
    if (now && now !== this.inDoor && this.crouch < 0.5 && this.bonkCd <= 0) this.bonk(false, true);
    else if (now && now !== this.inDoor && this.crouch >= 0.5) stat('ducks');
    this.inDoor = now;

    // footsteps + view bob
    const hs = Math.hypot(m.x, m.z) / Math.max(dt, 1e-4);
    if (this.grounded && hs > 0.5) {
      this.bob += dt * hs * 1.9;
      this.stepAcc += hs * dt;
      if (this.stepAcc > 1.9) {
        this.stepAcc = 0;
        this.sound.sfx('step', 0.8 + Math.random() * 0.5);
      }
    }
    this.hspeed = hs;
    this.updateCamera(dt, hs);
  }

  /** What to tell the player about the ladder he is on or beside: { up, text, sub } or null. */
  ladderHint() {
    const l = this.ladder;
    if (l) {
      if (this.pos.y < l.y0 + 0.5) return { up: true, text: 'Climb up', sub: 'hold forward' };
      if (this.pos.y > l.y1 - 0.6) return { up: false, text: 'Climb down', sub: 'hold back, or look down and hold forward' };
      return { up: this.ladderDir > 0, text: this.ladderDir > 0 ? 'Climbing' : 'Climbing down', sub: 'forward keeps going, back turns round' };
    }
    for (const k of LADDERS) {
      const dx = Math.max(k.r[0] - this.pos.x, 0, this.pos.x - k.r[2]), dz = Math.max(k.r[1] - this.pos.z, 0, this.pos.z - k.r[3]);
      if (Math.hypot(dx, dz) > 2.2) continue;
      if (Math.abs(this.pos.y - k.y0) < 0.8) return { up: true, text: 'Ladder up', sub: 'walk into it and hold forward' };
      if (this.pos.y > k.y1 - 1.2 && this.pos.y < k.y1 + 1) return { up: false, text: 'Ladder down', sub: 'walk onto it and hold forward' };
    }
    return null;
  }

  /** Put down at the end of a ladder: a short hop to a spot clear of it. */
  stepOff(ladder, to) {
    this.hop = { t: 0, x: this.pos.x, y: this.pos.y, z: this.pos.z, to };
    this.ladder = null;
    this.ladderDir = 1;
    this.vel.set(0, 0, 0);
    this.sound.sfx('step', 0.7);
  }

  updateHop(dt) {
    const h = this.hop, inp = this.input;
    h.t = Math.min(1, h.t + dt / 0.28);
    const k = h.t * h.t * (3 - 2 * h.t);
    // he can still look about while it happens
    if (!this.locked) this.look(dt);
    this.pos.set(lerp(h.x, h.to[0], k), lerp(h.y, h.to[1], k) + Math.sin(k * Math.PI) * 0.25, lerp(h.z, h.to[2], k));
    if (h.t >= 1) {
      this.hop = null;
      this.ladderCd = 0.5;
      this.ladderHold = true;
      this.grounded = true;
      this.teleport(h.to[0], h.to[1], h.to[2]);
    } else this.syncBody();
    this.hspeed = 0;
    this.updateCamera(dt, 0);
  }

  nearLadder(m) {
    return LADDERS.some((l) => this.pos.x > l.r[0] - m && this.pos.x < l.r[2] + m && this.pos.z > l.r[1] - m && this.pos.z < l.r[3] + m);
  }

  onLadder() {
    if (this.ladderCd > 0) return null;
    for (const l of LADDERS) {
      if (inRect(l.r, this.pos.x, this.pos.z) && this.pos.y >= l.y0 - 0.3 && this.pos.y <= l.y1) return l;
    }
    return null;
  }

  updateCamera(dt, hs) {
    const cam = this.gfx.camera;
    // Reduce motion takes the walking bob and the rage tremble out of the first-person view (only the view:
    // the arms, the look and third person are left alone). shake is what was added this frame.
    const still = G.reduce.motion && !this.third;
    const bob = this.grounded && !still ? Math.sin(this.bob * 2) * 0.035 * Math.min(hs / 4, 1) : 0;
    const eyeY = this.pos.y + EYE - this.crouch * 0.78 + bob;
    cam.rotation.set(this.pitch, this.yaw, 0);
    const shake = this.shake || (this.shake = {});
    Object.assign(shake, { bob, roll: 0, lift: 0, hs, third: this.third });

    if (!this.third) {
      cam.position.set(this.pos.x, eyeY, this.pos.z);
    } else {
      const f = this.forward();
      const tx = this.pos.x, ty = this.pos.y + 1.9, tz = this.pos.z;
      let dist = 3.8;
      const hit = this.phys.ray(tx, ty, tz, -f.x, -f.y, -f.z, dist + 0.3);
      if (hit > 0) dist = Math.max(0.6, hit - 0.3);
      cam.position.set(tx - f.x * dist, ty - f.y * dist + 0.3, tz - f.z * dist);
    }
    // rage tremble
    const r = G.rage / 100;
    if (r > 0.55 && !still) {
      cam.rotation.z = shake.roll = (Math.random() - 0.5) * (r - 0.55) * 0.03;
      cam.position.y += shake.lift = (Math.random() - 0.5) * (r - 0.55) * 0.02;
    }

    // body model (mirror / third person)
    const mg = this.model.group;
    mg.position.copy(this.pos);
    mg.rotation.y = this.yaw + Math.PI;
    mg.scale.setScalar(this.model.scale);
    mg.scale.y = this.model.scale * (1 - this.crouch * 0.36);
    poseHumanoid(this.model, hs > 0.5 ? 'walk' : 'idle', hs > 0.5 ? this.bob : G.time, 1);
    this.model.parts.head.rotation.x = -this.pitch * 0.6;
    if (this.shoveT > 0) {
      this.model.parts.armL.rotation.x = -1.5;
      this.model.parts.armR.rotation.x = -1.5;
    }

    // first-person arms
    this.shoveT = Math.max(0, this.shoveT - dt);
    const push = Math.sin(clamp(this.shoveT / 0.25, 0, 1) * Math.PI) * 0.32;
    const sway = Math.sin(this.bob) * 0.012 * Math.min(hs / 4, 1);
    const lift = push * 0.5;
    this.fp.armL.position.set(-0.3 + sway, -0.38 + Math.abs(sway) * 0.6 + lift, -0.18 - push);
    this.fp.armR.position.set(0.3 + sway, -0.38 + Math.abs(sway) * 0.6 + lift + (this.held ? 0.07 : 0), -0.18 - push);
    this.fp.armL.rotation.x = 0.3 + push * 0.3;
    this.fp.armR.rotation.x = 0.3 + push * 0.3 + (this.held ? 0.12 : 0);
  }
}
