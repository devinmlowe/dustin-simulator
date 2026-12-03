import * as THREE from 'three';
import { M, flat, headTextures } from '../world/tex.js';

// Low-poly people, 1998 style: tapered limbs, a lump for a head with the
// face painted on, smooth shading doing the rest. Each limb's origin sits at
// its joint so the same meshes can be animated, T-posed, or handed to the
// physics engine.

const box = (w, h, d, ox = 0, oy = 0, oz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ox || oy || oz) g.translate(ox, oy, oz);
  return g;
};
/** A low-poly lump (an ellipsoid with very few sides). */
const blob = (rx, ry, rz, ox = 0, oy = 0, oz = 0, ws = 7, hs = 5) => {
  const g = new THREE.SphereGeometry(1, ws, hs);
  g.scale(rx, ry, rz);
  if (ox || oy || oz) g.translate(ox, oy, oz);
  return g;
};
/** A tapered limb hanging down from its joint (origin at the top). */
const limb = (rTop, rBot, len, seg = 6, deep = 1) => {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, seg, 1, false, Math.PI / seg);
  if (deep !== 1) g.scale(1, 1, deep);
  g.translate(0, -len / 2, 0);
  return g;
};
/** A tapered tube lying along z, from z = 0 back to z = -len. r0 is the radius at z = 0. */
const tube = (r0, r1, len, seg = 6) => {
  const g = new THREE.CylinderGeometry(r0, r1, len, seg, 1, false, Math.PI / seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, -len / 2);
  return g;
};

// unscaled collider half-extents and offsets, used by the ragdoll
export const PART_DIMS = {
  torso: { half: [0.22, 0.31, 0.13], off: [0, 0, 0], anchor: null },
  head: { half: [0.16, 0.16, 0.16], off: [0, 0.17, 0], anchor: [0, 0.32, 0] },
  armL: { half: [0.065, 0.3, 0.065], off: [0, -0.3, 0], anchor: [-0.29, 0.28, 0] },
  armR: { half: [0.065, 0.3, 0.065], off: [0, -0.3, 0], anchor: [0.29, 0.28, 0] },
  legL: { half: [0.085, 0.385, 0.095], off: [0, -0.385, 0], anchor: [-0.11, -0.31, 0] },
  legR: { half: [0.085, 0.385, 0.095], off: [0, -0.385, 0], anchor: [0.11, -0.31, 0] },
};

/** The head: a lump that narrows to a chin, face texture wrapped round the front. */
function headGeo() {
  const g = new THREE.SphereGeometry(1, 9, 7);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < 0) { const k = 1 + y * 0.3; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (1 + y * 0.18)); }
  }
  g.scale(0.152, 0.178, 0.162);
  g.translate(0, 0.17, 0);
  return g;
}

/** Hair that sits on the head like a cap, tipped back off the forehead. */
function hairCap(grow = 1) {
  const g = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.44);
  g.scale(0.166 * grow, 0.192 * grow, 0.178 * grow);
  g.rotateX(-0.42);
  g.translate(0, 0.172, -0.004);
  return g;
}

export function makeHumanoid(look, opts = {}) {
  const scale = (look.height || 1.7) / 1.72;
  const group = new THREE.Group();
  const skin = flat(look.skin), shirt = look.extra === 'sequins' ? M.sequinPlain : flat(look.shirt);
  const pants = flat(look.pants), hair = flat(look.hair);
  const P = {};

  // shoulders wider than the waist, a little deeper than a plank
  P.torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.185, 0.62, 8, 1, false, Math.PI / 8).scale(1, 1, 0.62), shirt);
  P.torso.position.set(0, 1.08, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.1, 6), skin);
  neck.position.set(0, 0.33, 0);
  P.torso.add(neck);
  const hips = new THREE.Mesh(blob(0.19, 0.09, 0.125), pants);
  hips.position.set(0, -0.31, 0);
  P.torso.add(hips);

  const faces = headTextures(look.skin, opts.dustin ? 'dustin' : look.face || 'flat', { shades: look.extra === 'shades', hair: look.hair });
  const faceMat = new THREE.MeshLambertMaterial({ map: faces[0] });
  P.head = new THREE.Mesh(headGeo(), faceMat);
  P.head.position.set(0, 1.4, 0);

  const onHead = (geo, mat = hair, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    P.head.add(m);
    return m;
  };
  switch (look.hairStyle) {
    case 'bald':
      onHead(blob(0.15, 0.07, 0.07, 0, 0.13, -0.125)); // what is left, round the back
      break;
    case 'long':
      onHead(hairCap(1.04));
      onHead(blob(0.165, 0.27, 0.085, 0, 0.03, -0.125));
      onHead(blob(0.05, 0.2, 0.09, -0.155, 0.08, -0.03));
      onHead(blob(0.05, 0.2, 0.09, 0.155, 0.08, -0.03));
      break;
    case 'bob':
      onHead(hairCap(1.07));
      onHead(blob(0.055, 0.15, 0.13, -0.15, 0.15, -0.015));
      onHead(blob(0.055, 0.15, 0.13, 0.15, 0.15, -0.015));
      onHead(blob(0.16, 0.16, 0.08, 0, 0.14, -0.125));
      break;
    case 'bun':
      onHead(hairCap());
      onHead(blob(0.075, 0.075, 0.075, 0, 0.385, -0.08));
      break;
    case 'pixie':
      onHead(hairCap(1.03));
      for (const [x, z] of [[-0.1, 0.06], [0.08, 0.08], [0, -0.05], [-0.08, -0.11], [0.11, -0.08]]) {
        onHead(new THREE.ConeGeometry(0.045, 0.12, 4).translate(x, 0.385, z));
      }
      break;
    default:
      onHead(hairCap());
  }

  const mkArm = (side) => {
    const m = new THREE.Mesh(limb(0.072, 0.05, 0.6), shirt);
    m.position.set(side * 0.29, 1.36, 0);
    m.add(new THREE.Mesh(blob(0.085, 0.075, 0.085), shirt)); // shoulder
    const hand = new THREE.Mesh(blob(0.05, 0.065, 0.055), skin);
    hand.position.set(0, -0.63, 0);
    m.add(hand);
    return m;
  };
  P.armL = mkArm(-1);
  P.armR = mkArm(1);
  const mkLeg = (side) => {
    const m = new THREE.Mesh(limb(0.098, 0.068, 0.75), pants);
    m.position.set(side * 0.11, 0.77, 0);
    const shoe = new THREE.Mesh(blob(0.078, 0.05, 0.14), flat('#1a1a1a'));
    shoe.position.set(0, -0.735, 0.045);
    m.add(shoe);
    return m;
  };
  P.legL = mkLeg(-1);
  P.legR = mkLeg(1);

  const onTorso = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    P.torso.add(m);
    return m;
  };
  switch (look.extra) {
    case 'scarf':
      onTorso(blob(0.17, 0.07, 0.14), flat('#c0392b'), 0, 0.31, 0);
      onTorso(box(0.1, 0.36, 0.04), flat('#c0392b'), 0.1, 0.1, 0.155);
      break;
    case 'lanyard':
      onTorso(box(0.035, 0.3, 0.02), flat('#e84a8a'), 0, 0.12, 0.155);
      onTorso(box(0.11, 0.13, 0.02), flat('#ffffff'), 0, -0.08, 0.135);
      break;
    case 'apron':
      onTorso(box(0.3, 0.66, 0.03), flat('#e8e2d2'), 0, -0.1, 0.14);
      break;
    case 'beret':
      onHead(blob(0.2, 0.05, 0.2, 0.03, 0.365, 0), flat('#1a1a1a'));
      break;
    case 'cap':
      onHead(hairCap(1.09), flat(look.shirt));
      onHead(box(0.26, 0.025, 0.15), flat(look.shirt), 0, 0.27, 0.21);
      break;
    case 'headset':
      onHead(new THREE.TorusGeometry(0.17, 0.016, 4, 8, Math.PI), flat('#111'), 0, 0.2, 0);
      onHead(blob(0.03, 0.06, 0.05, 0.165, 0.19, 0), flat('#111'));
      onHead(box(0.02, 0.02, 0.17), flat('#111'), 0.15, 0.08, 0.09);
      break;
    case 'clipboard': {
      const cb = new THREE.Mesh(box(0.2, 0.28, 0.03), flat('#c9a56a'));
      cb.position.set(0, -0.55, 0.1);
      P.armL.add(cb);
      break;
    }
    default:
      break; // 'shades' and 'sequins' are painted on, not built
  }

  if (opts.dustin) {
    // the beard, the belt, and the wrench he can never find
    onHead(blob(0.1, 0.11, 0.07, 0, 0.035, 0.105));
    onTorso(new THREE.CylinderGeometry(0.2, 0.2, 0.085, 8, 1, false, Math.PI / 8).scale(1, 1, 0.64), flat('#5a3a1e'), 0, -0.29, 0);
    onTorso(box(0.05, 0.22, 0.04), flat('#b8bcc4'), 0.19, -0.36, 0.11);
  }

  for (const k in P) group.add(P[k]);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 10), M.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);
  group.scale.setScalar(scale);

  // remember rest pose for coming back from a ragdoll
  const rest = {};
  for (const k in P) rest[k] = { p: P[k].position.clone(), q: P[k].quaternion.clone() };

  return { group, parts: P, faces, faceMat, scale, rest, shadow };
}

export function setLayer(obj, layer) {
  obj.traverse((o) => o.layers.set(layer));
}

/** Pose the limbs. mode: 'idle' | 'walk' | 'talk' | 'tpose' | 'sad' | 'jazz' */
export function poseHumanoid(h, mode, t, amt = 1) {
  const P = h.parts;
  const s = Math.sin(t), c = Math.cos(t);
  P.torso.rotation.set(0, 0, 0);
  P.head.rotation.set(0, 0, 0);
  if (mode === 'walk') {
    P.legL.rotation.set(s * 0.8 * amt, 0, 0);
    P.legR.rotation.set(-s * 0.8 * amt, 0, 0);
    P.armL.rotation.set(-s * 0.7 * amt, 0, 0);
    P.armR.rotation.set(s * 0.7 * amt, 0, 0);
    P.head.rotation.y = s * 0.05;
  } else if (mode === 'talk') {
    P.legL.rotation.set(0, 0, 0);
    P.legR.rotation.set(0, 0, 0);
    P.armL.rotation.set(-0.5 + Math.sin(t * 0.9) * 0.5, 0, -0.2);
    P.armR.rotation.set(-0.9 + Math.sin(t * 1.3 + 1) * 0.6, 0, 0.3);
    P.head.rotation.set(Math.sin(t * 1.7) * 0.08, Math.sin(t * 0.6) * 0.1, Math.sin(t * 1.1) * 0.06);
  } else if (mode === 'tpose') {
    P.legL.rotation.set(0, 0, 0);
    P.legR.rotation.set(0, 0, 0);
    P.armL.rotation.set(0, 0, -Math.PI / 2);
    P.armR.rotation.set(0, 0, Math.PI / 2);
  } else if (mode === 'sad') {
    P.legL.rotation.set(s * 0.35, 0, 0);
    P.legR.rotation.set(-s * 0.35, 0, 0);
    P.armL.rotation.set(0.1, 0, 0);
    P.armR.rotation.set(0.1, 0, 0);
    P.head.rotation.x = 0.5;
    P.torso.rotation.x = 0.15;
  } else if (mode === 'jazz') {
    P.legL.rotation.set(0, 0, -0.15 + s * 0.1);
    P.legR.rotation.set(0, 0, 0.15 + s * 0.1);
    P.armL.rotation.set(0, 0, -2.3 + Math.sin(t * 3) * 0.3);
    P.armR.rotation.set(0, 0, 2.3 + Math.cos(t * 3) * 0.3);
    P.head.rotation.set(-0.25, s * 0.2, 0);
  } else {
    P.legL.rotation.set(0, 0, 0);
    P.legR.rotation.set(0, 0, 0);
    P.armL.rotation.set(Math.sin(t * 0.5) * 0.04, 0, -0.04);
    P.armR.rotation.set(-Math.sin(t * 0.5) * 0.04, 0, 0.04);
    P.head.rotation.y = Math.sin(t * 0.23) * 0.5 * amt + c * 0.02;
  }
}

// ----------------------------------------------------------------- props ---

const cyl = (r, h, seg = 8) => new THREE.CylinderGeometry(r, r, h, seg);

/**
 * type -> { make(): Object3D, shape, mass, carry: can be picked up, name }
 */
export const PROP_TYPES = {
  gaff: { name: 'gaff tape', mass: 0.5, carry: true, shape: { cyl: [0.035, 0.1] }, make: () => new THREE.Mesh(cyl(0.1, 0.07, 10), flat('#141416')) },
  duct: { name: 'duct tape', mass: 0.5, carry: true, shape: { cyl: [0.035, 0.1] }, make: () => new THREE.Mesh(cyl(0.1, 0.07, 10), flat('#a8acb4')) },
  wrench: {
    name: 'your C-wrench', mass: 0.6, carry: true, shape: { box: [0.05, 0.16, 0.025] },
    make: () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(box(0.05, 0.26, 0.03), M.goldPlain));
      const head = new THREE.Mesh(box(0.11, 0.09, 0.035), M.goldPlain);
      head.position.y = 0.15;
      g.add(head);
      return g;
    },
  },
  sandbag: { name: 'sandbag', mass: 7, carry: true, shape: { box: [0.17, 0.1, 0.11] }, make: () => new THREE.Mesh(box(0.34, 0.2, 0.22), flat('#b89a6a')) },
  cone: {
    name: 'traffic cone', mass: 1.2, carry: true, shape: { cyl: [0.25, 0.16] },
    make: () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 8), flat('#f06a10')));
      const base = new THREE.Mesh(box(0.34, 0.04, 0.34), flat('#f06a10'));
      base.position.y = -0.24;
      g.add(base);
      return g;
    },
  },
  cup: { name: 'coffee cup', mass: 0.25, carry: true, shape: { cyl: [0.07, 0.045] }, make: () => new THREE.Mesh(cyl(0.045, 0.14, 8), flat('#f2f2f2')) },
  cupcake: {
    name: 'cupcake', mass: 0.15, carry: true, shape: { cyl: [0.04, 0.05] },
    make: () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(cyl(0.05, 0.05, 8), flat('#c9a56a')));
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.07, 8), flat('#f08fc0'));
      top.position.y = 0.055;
      g.add(top);
      return g;
    },
  },
  applebox: { name: 'apple box', mass: 3, carry: true, shape: { box: [0.25, 0.1, 0.15] }, make: () => new THREE.Mesh(box(0.5, 0.2, 0.3), flat('#b28149')) },
  paint: { name: 'paint can', mass: 1.6, carry: true, shape: { cyl: [0.1, 0.09] }, make: () => new THREE.Mesh(cyl(0.09, 0.2, 8), flat('#d8d8d8')) },
  chair: {
    name: 'chair', mass: 3, carry: true, shape: { box: [0.22, 0.25, 0.22] },
    make: () => {
      const g = new THREE.Group();
      const seat = new THREE.Mesh(box(0.44, 0.06, 0.44), flat('#3a3a40'));
      const back = new THREE.Mesh(box(0.44, 0.45, 0.05), flat('#3a3a40'));
      back.position.set(0, 0.25, -0.2);
      const legs = new THREE.Mesh(box(0.4, 0.24, 0.4), flat('#8a8f96'));
      legs.position.y = -0.14;
      g.add(seat, back, legs);
      return g;
    },
  },
  trashcan: { name: 'trash can', mass: 4, carry: true, shape: { cyl: [0.4, 0.28] }, make: () => new THREE.Mesh(cyl(0.28, 0.8, 8), flat('#5a6068')) },
  roadcase: { name: 'road case', mass: 30, carry: false, shape: { box: [0.55, 0.42, 0.35] }, make: () => new THREE.Mesh(box(1.1, 0.84, 0.7), M.casePlain) },
  hydrant: { name: 'fire hydrant', mass: 18, carry: false, shape: { cyl: [0.35, 0.16] }, make: () => new THREE.Mesh(cyl(0.16, 0.7, 8), flat('#d02a1a')) },
  car: {
    name: 'car', mass: 350, carry: false, shape: { box: [0.95, 0.5, 2.1] },
    make: () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(box(1.9, 0.6, 4.2), flat('#3a9a5a'));
      body.position.y = -0.1;
      const cab = new THREE.Mesh(box(1.7, 0.5, 2.2), M.glassPlain);
      cab.position.set(0, 0.42, -0.2);
      g.add(body, cab);
      return g;
    },
  },
  ghostlight: {
    name: 'the ghost light', mass: 5, carry: true, shape: { cyl: [0.8, 0.14] },
    make: () => {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(cyl(0.025, 1.5, 6), flat('#8a8f96'));
      const base = new THREE.Mesh(cyl(0.2, 0.06, 8), flat('#4a4a50'));
      base.position.y = -0.77;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), M.glow);
      bulb.position.y = 0.82;
      const cage = new THREE.Mesh(cyl(0.11, 0.2, 6), new THREE.MeshBasicMaterial({ color: 0x444444, wireframe: true }));
      cage.position.y = 0.82;
      g.add(pole, base, bulb, cage);
      g.userData.bulb = bulb;
      return g;
    },
  },
};

export function makePlainMaterials() {
  // un-tinted variants for meshes that are not part of the merged world
  M.casePlain = new THREE.MeshLambertMaterial({ map: M.case.map });
  M.goldPlain = new THREE.MeshLambertMaterial({ map: M.gold.map });
  M.glassPlain = new THREE.MeshLambertMaterial({ map: M.glass.map });
  M.sequinPlain = new THREE.MeshLambertMaterial({ map: M.sequin.map });
}

// --------------------------------------------------------------- critters ---

export function makeCat() {
  const g = new THREE.Group();
  const fur = flat('#d98a3e'), dark = flat('#a8642a');
  const body = new THREE.Mesh(tube(0.105, 0.095, 0.46, 7).translate(0, 0, 0.23), fur);
  body.position.y = 0.22;
  const head = new THREE.Mesh(blob(0.1, 0.09, 0.095), fur);
  head.position.set(0, 0.33, 0.29);
  for (const x of [-0.06, 0.06]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 4), dark);
    ear.position.set(x, 0.1, -0.01);
    head.add(ear);
    const eye = new THREE.Mesh(blob(0.018, 0.02, 0.01), flat('#1a3a1a'));
    eye.position.set(x * 0.7, 0.02, 0.085);
    head.add(eye);
  }
  const tail = new THREE.Mesh(limb(0.014, 0.024, 0.34, 5).translate(0, 0.34, 0), dark);
  tail.position.set(0, 0.26, -0.22);
  tail.rotation.x = -0.5;
  for (const [x, z] of [[-0.06, 0.17], [0.06, 0.17], [-0.06, -0.17], [0.06, -0.17]]) {
    const leg = new THREE.Mesh(limb(0.028, 0.02, 0.15, 5), dark);
    leg.position.set(x, 0.15, z);
    g.add(leg);
  }
  g.add(body, head, tail);
  g.userData.tail = tail;
  g.userData.head = head;
  return g;
}

/**
 * A dog. look: { fur, alt, size, long (body length), leg (leg height),
 * ears: 'flop' | 'up', extra: 'sweater' | 'bow' | 'vest' | 'bandana', extraColor }
 */
export function makeDog(look = {}) {
  const g = new THREE.Group();
  const fur = flat(look.fur || '#c9a26a'), alt = flat(look.alt || '#8a6a3a'), dark = flat('#17120e');
  const legH = look.leg ?? 0.22, L = look.long ?? 1;
  const bw = 0.26, bh = 0.24, bl = 0.6 * L;
  // barrel chest tapering to the hips
  const barrel = (grow, len, z) => tube(0.138 * grow, 0.112 * grow, len, 7).scale(1, 0.92, 1).translate(0, 0, z);
  const body = new THREE.Mesh(barrel(1, bl, bl / 2), fur);
  body.position.y = legH + bh / 2;

  const head = new THREE.Group();
  head.position.set(0, legH + bh + 0.03, bl / 2 + 0.03);
  head.add(new THREE.Mesh(blob(0.122, 0.108, 0.118), fur));
  const snout = new THREE.Mesh(tube(0.045, 0.066, 0.15, 6).translate(0, 0, 0.15), alt);
  snout.position.set(0, -0.04, 0.085);
  const nose = new THREE.Mesh(blob(0.03, 0.024, 0.022), dark);
  nose.position.set(0, -0.015, 0.238);
  head.add(snout, nose);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(blob(0.021, 0.024, 0.012), dark);
    eye.position.set(sx * 0.058, 0.035, 0.099);
    const ear = look.ears === 'up' ? new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 4), alt) : new THREE.Mesh(blob(0.028, 0.085, 0.055), alt);
    if (look.ears === 'up') ear.position.set(sx * 0.075, 0.135, -0.03);
    else ear.position.set(sx * 0.125, -0.01, -0.02);
    head.add(eye, ear);
  }
  // war paint, for later. Dogs call it "the mud".
  const mud = new THREE.Group();
  const mudMat = flat('#4a3220');
  for (const [r, y] of [[0.078, 0.082], [0.125, -0.004]]) {
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, 0.03, 8), mudMat);
    stripe.position.set(0, y, 0);
    mud.add(stripe);
  }
  mud.visible = false;
  head.add(mud);

  const tail = new THREE.Mesh(tube(0.03, 0.012, 0.26, 5), alt);
  tail.position.set(0, legH + bh - 0.04, -bl / 2);
  tail.rotation.x = 0.8;

  const legs = [];
  for (const [x, z] of [[-0.085, bl / 2 - 0.07], [0.085, bl / 2 - 0.07], [-0.085, -bl / 2 + 0.07], [0.085, -bl / 2 + 0.07]]) {
    const leg = new THREE.Mesh(limb(0.042, 0.028, legH, 5), alt);
    leg.position.set(x, legH, z);
    legs.push(leg);
    g.add(leg);
  }
  g.add(body, head, tail);

  let extra = null;
  const ec = flat(look.extraColor || '#b03050');
  if (look.extra === 'sweater') {
    extra = new THREE.Mesh(barrel(1.13, bl * 0.62, bl * 0.31), ec);
    extra.position.set(0, legH + bh / 2, 0.04);
  } else if (look.extra === 'vest') {
    extra = new THREE.Mesh(barrel(1.12, bl * 0.5, bl * 0.25).scale(1, 0.7, 1), ec);
    extra.position.set(0, legH + bh * 0.62, 0);
  } else if (look.extra === 'bandana') {
    extra = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.08, 7).rotateX(Math.PI / 2), ec);
    extra.position.set(0, legH + bh * 0.62, bl / 2 - 0.04);
  } else if (look.extra === 'bow') {
    extra = new THREE.Mesh(box(0.16, 0.07, 0.04), ec);
    extra.position.set(0, legH + bh + 0.17, bl / 2 + 0.02);
  }
  if (extra) g.add(extra);

  // blob shadow
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 8), M.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  g.add(shadow);

  const size = look.size ?? 1;
  g.scale.setScalar(size);
  g.userData = { head, tail, legs, body, mud, extra, height: (legH + bh + 0.14) * size };
  return g;
}

export function makePigeon() {
  const g = new THREE.Group();
  const grey = flat('#8a8f9a');
  const body = new THREE.Mesh(box(0.14, 0.14, 0.24), grey);
  body.position.y = 0.12;
  const head = new THREE.Mesh(box(0.09, 0.1, 0.09), flat('#5a6a7a'));
  head.position.set(0, 0.24, 0.1);
  const beak = new THREE.Mesh(box(0.03, 0.03, 0.06), flat('#e0a030'));
  beak.position.set(0, 0.23, 0.17);
  const wingL = new THREE.Mesh(box(0.2, 0.02, 0.16, -0.1, 0, 0), flat('#6a707a'));
  wingL.position.set(-0.07, 0.17, 0);
  const wingR = new THREE.Mesh(box(0.2, 0.02, 0.16, 0.1, 0, 0), flat('#6a707a'));
  wingR.position.set(0.07, 0.17, 0);
  wingL.rotation.z = -1.4;
  wingR.rotation.z = 1.4;
  g.add(body, head, beak, wingL, wingR);
  g.userData = { wingL, wingR, head };
  return g;
}

/** First-person arms + a hint of beard at the bottom of the view. Lives on layer 2. */
export function makeFirstPersonRig() {
  const rig = new THREE.Group();
  const skin = flat('#f0c8a8'), sleeve = flat('#1f1f26'), red = flat('#c4501e');
  const arm = (side) => {
    const a = new THREE.Group();
    // black sleeves to the wrist: he is crew
    const fore = new THREE.Mesh(tube(0.052, 0.04, 0.4).translate(0, 0, 0.1), sleeve);
    const cuff = new THREE.Mesh(tube(0.043, 0.043, 0.035).translate(0, 0, -0.3), flat('#2c2c34'));
    const fist = new THREE.Mesh(blob(0.046, 0.043, 0.062, 0, 0, -0.385), skin);
    a.add(fore, cuff, fist);
    a.position.set(side * 0.3, -0.38, -0.18);
    a.rotation.set(0.3, side * -0.12, 0);
    rig.add(a);
    return a;
  };
  const armL = arm(-1), armR = arm(1);
  const beard = new THREE.Mesh(blob(0.085, 0.034, 0.04), red);
  beard.position.set(0, -0.228, -0.3); // just the tip of it, at the bottom of the screen
  rig.add(beard);
  const hand = new THREE.Group(); // held item mount
  hand.position.set(0, 0.06, -0.44);
  armR.add(hand);
  rig.traverse((o) => o.layers.set(2));
  return { rig, armL, armR, hand, beard };
}
