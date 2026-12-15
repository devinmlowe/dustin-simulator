import * as THREE from 'three';
import { G, rand, pick, save, saveGame } from '../state.js';
import { makeCat, makePigeon, makeCar } from './models.js';
import { RAT_SPOTS, POINTS } from '../world/map.js';
import { flat } from '../world/tex.js';

// The only residents who have never asked Dustin a question.

export class Cat {
  constructor(scene) {
    this.mesh = makeCat();
    scene.add(this.mesh);
    this.spots = [
      { ...POINTS.catBed, y: 0.22 }, { x: 0, y: 1.0, z: -12.5 }, { x: -19, y: 0.5, z: 6.5 },
      { x: 11, y: 0.5, z: 19 }, { x: 0, y: 5.55, z: 10.8 }, { x: -14.6, y: 0.45, z: -34.6 },
    ];
    this.i = 0;
    this.t = rand(30, 60);
    this.meowT = rand(4, 10);
    this.place();
  }
  place() {
    const s = this.spots[this.i];
    this.mesh.position.set(s.x, s.y, s.z);
    this.mesh.rotation.y = rand(0, 6.28);
  }
  get pos() {
    return this.mesh.position;
  }
  update(dt, player, sound) {
    const d = this.pos.distanceTo(player.pos);
    this.mesh.userData.tail.rotation.z = Math.sin(G.time * 2) * 0.4;
    this.t -= dt;
    if (this.t <= 0 && d > 14) {
      // cats do not walk between rooms. They are simply elsewhere.
      this.i = (this.i + 1 + ((Math.random() * (this.spots.length - 1)) | 0)) % this.spots.length;
      this.place();
      this.t = rand(40, 80);
    }
    this.meowT -= dt;
    if (d < 6 && this.meowT <= 0) {
      this.meowT = rand(7, 16);
      sound.sfx('meow');
    }
    if (d < 4) {
      const a = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      this.mesh.userData.head.rotation.y = Math.max(-1, Math.min(1, a - this.mesh.rotation.y));
    }
  }
}

export class Pigeon {
  constructor(scene, x, y, z, task = false) {
    this.mesh = makePigeon();
    scene.add(this.mesh);
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.y = rand(0, 6.28);
    this.home = new THREE.Vector3(x, y, z);
    this.task = task;
    this.fly = 0;
    this.vel = new THREE.Vector3();
    this.gone = false;
    this.cooT = rand(3, 12);
  }
  get pos() {
    return this.mesh.position;
  }
  scare(from, sound) {
    if (this.fly > 0 || this.gone) return false;
    this.fly = this.task ? 4 : 2.5;
    const dx = this.pos.x - from.x, dz = this.pos.z - from.z;
    const d = Math.hypot(dx, dz) || 1;
    this.vel.set((dx / d) * 5 + rand(-2, 2), 4, (dz / d) * 5 + rand(-2, 2));
    sound.sfx('flap');
    return true;
  }
  update(dt, player, sound) {
    if (this.gone) return;
    const u = this.mesh.userData;
    if (this.fly > 0) {
      this.fly -= dt;
      this.pos.addScaledVector(this.vel, dt);
      this.mesh.rotation.y = Math.atan2(this.vel.x, this.vel.z);
      const f = Math.sin(G.time * 30) * 1.0;
      u.wingL.rotation.z = f;
      u.wingR.rotation.z = -f;
      if (this.fly <= 0) {
        if (this.task) {
          this.gone = true;
          this.mesh.visible = false;
        } else {
          // land somewhere nearby and pretend nothing happened
          this.pos.set(this.home.x + rand(-6, 6), this.home.y, this.home.z + rand(-6, 6));
          u.wingL.rotation.z = -1.4;
          u.wingR.rotation.z = 1.4;
        }
      }
      return;
    }
    u.head.position.z = 0.1 + Math.max(0, Math.sin(G.time * 6 + this.home.x)) * 0.03;
    this.cooT -= dt;
    const d = this.pos.distanceTo(player.pos);
    if (d < 9 && this.cooT <= 0) {
      this.cooT = rand(6, 15);
      sound.sfx('coo');
    }
    if (!this.task && d < 2.2) this.scare(player.pos, sound);
  }
}

/** The publisher's rat (see assets/brand.js for what the publisher is called today), hidden around town. Walk into one to collect it. */
export class Rats {
  constructor(scene, markTexture) {
    this.items = [];
    const mat = new THREE.MeshBasicMaterial({ map: markTexture, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
    RAT_SPOTS.forEach(([x, y, z], i) => {
      if (save.rats[i]) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.68), mat);
      m.position.set(x, y, z);
      scene.add(m);
      this.items.push({ i, m, y });
    });
  }
  get found() {
    return Object.keys(save.rats).length;
  }
  update(dt, player, onCollect) {
    for (let k = this.items.length - 1; k >= 0; k--) {
      const it = this.items[k];
      it.m.rotation.y += dt * 2.2;
      it.m.position.y = it.y + Math.sin(G.time * 3 + it.i) * 0.1;
      const dx = player.pos.x - it.m.position.x, dz = player.pos.z - it.m.position.z, dy = player.pos.y + 1 - it.m.position.y;
      if (dx * dx + dz * dz < 1.6 && Math.abs(dy) < 1.8) {
        save.rats[it.i] = 1;
        saveGame();
        it.m.visible = false;
        this.items.splice(k, 1);
        onCollect(this.found);
      }
    }
  }
}

/** One car, forever driving up and down Main Street, yielding to no one. */
export class Traffic {
  constructor(scene) {
    const g = makeCar('#d8b020', { taxi: true });
    scene.add(g);
    this.mesh = g;
    this.dir = 1;
    this.x = -66;
    this.honkT = 0;
    this.hitT = 0;
  }
  // Where the taxi is, as seen from where the player is looking: 'ahead', 'behind', 'left' or 'right'.
  from(player) {
    const z = this.dir > 0 ? 29 : 25;
    const dx = this.x - player.pos.x, dz = z - player.pos.z;
    const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    const fwd = -dx * sy - dz * cy, side = dx * cy - dz * sy;
    const a = Math.abs(Math.atan2(side, fwd));
    return a < Math.PI / 4 ? 'ahead' : a > (3 * Math.PI) / 4 ? 'behind' : side > 0 ? 'right' : 'left';
  }
  // `onHonk(from)` is called once per honk, so the horn can be read as well as heard.
  update(dt, player, npcs, sound, onHitPlayer, onHonk) {
    const speed = 11;
    this.x += this.dir * speed * dt;
    if (this.x > 68) { this.dir = -1; }
    if (this.x < -68) { this.dir = 1; }
    const z = this.dir > 0 ? 29 : 25;
    this.mesh.position.set(this.x, 0.02, z);
    this.mesh.rotation.y = this.dir > 0 ? 0 : Math.PI;
    this.honkT -= dt;
    this.hitT -= dt;
    const near = (p, r = 2.4) => Math.abs(p.x - this.x) < r && Math.abs(p.z - z) < 1.5 && p.y < 2;
    const ahead = Math.abs(player.pos.x - (this.x + this.dir * 7)) < 6 && Math.abs(player.pos.z - z) < 2.5;
    if (ahead && this.honkT <= 0) {
      this.honkT = 1.5;
      sound.sfx('honk');
      if (onHonk) onHonk(this.from(player));
    }
    if (this.hitT <= 0 && near(player.pos)) {
      this.hitT = 1.5;
      player.ext.set(this.dir * 16, 9, (player.pos.z - z) * 4);
      player.vel.y = 6;
      sound.sfx('thud', 1.5);
      onHitPlayer();
    }
    for (const n of npcs) {
      if (!n.rag && !n.gone && near(n.pos, 2.2)) n.ragdoll(this.dir * 14, 8, rand(-3, 3));
    }
  }
}

export function spawnPigeons(scene) {
  const list = [];
  // three on the catwalk rail (the task), a few loafing around the park
  for (const x of [-6.5, 3.2, 8.4]) list.push(new Pigeon(scene, x, 6.96, -0.03, true));
  for (const [x, z] of [[-36, 3], [-42, -4], [-33, -8], [-45, 8], [14, 21.4]]) list.push(new Pigeon(scene, x, 0.05, z));
  return list;
}

