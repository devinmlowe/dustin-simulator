import * as THREE from 'three';
import { G, rand } from '../state.js';
import { PROP_TYPES } from './models.js';

// Loose physics objects: things to trip over, carry, and throw at people.

const _p = new THREE.Vector3();

export class Props {
  constructor(scene, phys) {
    this.scene = scene;
    this.phys = phys;
    this.list = [];
  }

  spawn(type, x, y, z, opts = {}) {
    const def = PROP_TYPES[type];
    const mesh = def.make();
    this.scene.add(mesh);
    const { body, collider } = this.phys.dynamic(def.shape, { x, y, z }, { mass: def.mass, friction: opts.friction ?? 0.8 });
    if (opts.rotY) body.setRotation({ x: 0, y: Math.sin(opts.rotY / 2), z: 0, w: Math.cos(opts.rotY / 2) }, true);
    const p = { type, def, mesh, body, collider, held: false, hot: 0, id: opts.id || null, home: { x, y, z } };
    this.list.push(p);
    return p;
  }

  /** Nearest carryable prop the player is looking at. */
  findCarry(eye, fwd, reach = 2.6) {
    let best = null, bestScore = 0.72;
    for (const p of this.list) {
      if (p.held || !p.def.carry) continue;
      const t = p.body.translation();
      _p.set(t.x - eye.x, t.y - eye.y, t.z - eye.z);
      const d = _p.length();
      if (d > reach) continue;
      const dot = _p.dot(fwd) / (d || 1);
      const score = dot - d * 0.04;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  pickUp(p, hand) {
    p.held = true;
    p.body.setEnabled(false);
    hand.add(p.mesh);
    p.mesh.position.set(0, 0, 0);
    p.mesh.rotation.set(0.3, 0.4, 0);
    const big = p.type === 'ghostlight' || p.type === 'trashcan' || p.type === 'chair';
    p.mesh.scale.setScalar(big ? 0.45 : 1);
    p.mesh.traverse((o) => o.layers.set(2));
  }

  /** Back where it started the day, standing still (out of his hand first, if it is in it). */
  putBack(p) {
    this.release(p, p.home, { x: 0, y: 0, z: 0 }, false);
    p.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    p.mesh.position.set(p.home.x, p.home.y, p.home.z);
    p.mesh.quaternion.set(0, 0, 0, 1);
  }

  /** Gone for good: eaten, handed over, filed. */
  remove(p) {
    const i = this.list.indexOf(p);
    if (i >= 0) this.list.splice(i, 1);
    if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
    this.phys.world.removeRigidBody(p.body);
  }

  /** Let go of a held prop with the given velocity. */
  release(p, pos, vel, spin = true) {
    this.scene.add(p.mesh);
    p.mesh.scale.setScalar(1);
    p.mesh.traverse((o) => o.layers.set(0));
    p.held = false;
    p.body.setEnabled(true);
    p.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    p.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true);
    p.body.setAngvel(spin ? { x: rand(-9, 9), y: rand(-9, 9), z: rand(-9, 9) } : { x: 0, y: 0, z: 0 }, true);
    p.hot = Math.hypot(vel.x, vel.y, vel.z) > 5 ? 2.2 : 0;
  }

  update(dt, npcs, onHit) {
    for (const p of this.list) {
      if (p.held) continue;
      const t = p.body.translation();
      if (t.y < -30) {
        // fell out of the world; put it back where it started
        p.body.setTranslation({ x: p.home.x, y: p.home.y + 1, z: p.home.z }, true);
        p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        continue;
      }
      const q = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(q.x, q.y, q.z, q.w);
      if (p.hot > 0) {
        p.hot -= dt;
        const v = p.body.linvel();
        const sp = Math.hypot(v.x, v.y, v.z);
        if (sp < 3) { p.hot = 0; continue; }
        for (const n of npcs) {
          if (n.rag || n.gone) continue;
          const c = n.center();
          if (Math.abs(c.x - t.x) < 0.55 && Math.abs(c.z - t.z) < 0.55 && Math.abs(c.y - t.y) < 1.0) {
            p.hot = 0;
            onHit(p, n, v);
            p.body.setLinvel({ x: -v.x * 0.3, y: 3, z: -v.z * 0.3 }, true);
            break;
          }
        }
      }
    }
  }

  /** Give everything loose a kick (shoves, meltdowns). */
  blast(center, radius, strength) {
    for (const p of this.list) {
      if (p.held) continue;
      const t = p.body.translation();
      const dx = t.x - center.x, dy = t.y - center.y, dz = t.z - center.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > radius) continue;
      const k = (strength * p.def.mass) / Math.max(d, 0.6);
      p.body.applyImpulse({ x: dx * k, y: Math.abs(dy) * k + strength * p.def.mass * 0.6, z: dz * k }, true);
    }
  }
}

// What an errand takes away for good (handed over, and gone from the world), and where it starts the day.
// A new day starts the errand again, so it puts back whichever of these is gone, and leaves alone one that is still about.
const ERRAND_PROPS = [{ type: 'sandwich', id: 'sandwich', x: 17.95, y: 5.3, z: 3.55 }];

/** The morning again: anything an errand took away is back where it started. */
export function restoreErrandProps(props) {
  for (const e of ERRAND_PROPS) if (!props.list.some((p) => p.id === e.id)) props.spawn(e.type, e.x, e.y, e.z, { id: e.id });
}

export function populateProps(props) {
  const S = (t, x, y, z, o) => props.spawn(t, x, y, z, o);
  // scene shop + dock
  S('roadcase', 0, 0.6, -27); S('roadcase', 9.5, 0.6, -22.5, { rotY: 0.4 }); S('roadcase', -6, 0.6, -26, { rotY: 1.2 });
  S('paint', -7.4, 1.0, -21.7); S('paint', -6.8, 1.0, -21.6); S('paint', -6.2, 1.0, -21.8);
  S('sandbag', 11, 0.3, -27.5); S('sandbag', 11.4, 0.3, -27); S('sandbag', -10, 0.3, -21.5);
  S('applebox', 13, 0.3, -22); S('applebox', 13.1, 0.55, -22);
  S('cone', 1, 0.4, -31.5); S('cone', 9, 0.4, -31.5); S('trashcan', -4.5, 0.5, -31.2);
  // stage
  S('gaff', 10.4, 2.0, -19.1, { id: 'smgaff' }); S('sandbag', -11, 1.2, -15); S('sandbag', 11, 1.2, -13);
  S('chair', -4, 1.4, -11); S('chair', 4.5, 1.4, -15); S('applebox', -1, 1.5, -16.5);
  // house / lobby
  S('cup', -3, 0.7, -2.2); S('trashcan', 12, 0.5, 18); S('trashcan', -18.5, 0.5, 18.5);
  // green room + office
  S('chair', -16.5, 0.4, 0.5); S('chair', -15, 0.4, 0.5); S('chair', -16.5, 0.4, 4.2); S('chair', -15, 0.4, 4.2);
  S('cup', -16, 0.95, 2); S('cup', -15.2, 0.95, 2.8); S('cup', -18.6, 1.1, -1.2);
  S('chair', -18.2, 0.4, -17.2); S('cup', -17.4, 0.95, -18.5);
  // dimmer room: the ghost light lives here until someone puts it where it belongs
  S('ghostlight', 16.5, 0.9, -14, { id: 'ghostlight' });
  // Deb's forty-five cupcakes (budget cuts: fourteen)
  for (let i = 0; i < 14; i++) S('cupcake', -3.5 + (i % 7) * 1.0, 5.7, 10.6 + ((i / 7) | 0) * 0.3);
  // hardware store: the one true tape, and its impostors
  S('gaff', -24.4, 1.0, 44.8, { id: 'gaff' });
  S('duct', -15, 1.2, 42.5); S('duct', -14.2, 1.2, 42.5); S('duct', -13.4, 1.2, 42.5);
  S('paint', -22, 0.3, 36.5); S('cone', -17, 0.4, 36);
  // coffee shop + bar
  S('chair', -5.5, 0.4, 38); S('chair', -2, 0.4, 37.5); S('chair', 3.5, 0.4, 38); S('cup', -5.5, 0.9, 37); S('cup', 3.5, 0.9, 37);
  S('wrench', 18.2, 1.3, 42.5, { id: 'wrench' });
  S('cup', 12, 1.2, 42.4); S('chair', 13.5, 0.4, 39.4); S('chair', 19, 0.4, 37.4);
  // street
  S('trashcan', -9, 0.5, 21.5); S('trashcan', 13, 0.5, 32.5); S('hydrant', 18, 0.5, 21.2); S('cone', 31, 0.4, 14); S('cone', 31, 0.4, 10);
  S('cone', 23, 0.4, -20); S('trashcan', -25.5, 0.5, 0);
  S('car', 47, 0.8, -9); S('car', 37, 0.8, 1, { rotY: 0.1 });
  // the roof: somebody's lunch, and a heap of things that are easier to carry up than down
  restoreErrandProps(props); S('cup', 17.2, 5.0, 2.7);
  S('paint', -8.2, 6.5, -28.2); S('paint', -7.6, 6.5, -28.4); S('sandbag', -6.6, 6.4, -28.3); S('cone', -5.9, 6.6, -27.8);
  S('applebox', -9, 6.4, -27.6); S('duct', -7.1, 6.4, -27.7); S('cup', -8.6, 6.4, -27.2);
}
