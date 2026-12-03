import * as THREE from 'three';
import { M, flat, faceTextures, dustinFace } from '../world/tex.js';

// Low-poly people made of boxes. Each limb's origin sits at its joint so the
// same meshes can be animated, T-posed, or handed to the physics engine.

const box = (w, h, d, ox = 0, oy = 0, oz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ox || oy || oz) g.translate(ox, oy, oz);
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

export function makeHumanoid(look, opts = {}) {
  const scale = (look.height || 1.7) / 1.72;
  const group = new THREE.Group();
  const skin = flat(look.skin), shirt = look.extra === 'sequins' ? M.sequinPlain : flat(look.shirt);
  const pants = flat(look.pants), hair = flat(look.hair);
  const P = {};

  P.torso = new THREE.Mesh(box(0.44, 0.62, 0.26), shirt);
  P.torso.position.set(0, 1.08, 0);

  let faces = null;
  let faceMat;
  if (opts.dustin) {
    faceMat = new THREE.MeshLambertMaterial({ map: dustinFace() });
  } else {
    faces = faceTextures(look.skin, look.face || 'flat');
    faceMat = new THREE.MeshLambertMaterial({ map: faces[0] });
  }
  const bald = look.hairStyle === 'bald';
  P.head = new THREE.Mesh(box(0.32, 0.32, 0.32, 0, 0.17, 0), [skin, skin, bald ? skin : hair, skin, faceMat, bald ? skin : hair]);
  P.head.position.set(0, 1.4, 0);

  const addHair = (w, h, d, x, y, z, mat = hair) => {
    const m = new THREE.Mesh(box(w, h, d), mat);
    m.position.set(x, y, z);
    P.head.add(m);
    return m;
  };
  switch (look.hairStyle) {
    case 'bald':
      addHair(0.34, 0.1, 0.1, 0, 0.14, -0.14);
      break;
    case 'long':
      addHair(0.36, 0.08, 0.36, 0, 0.35, 0);
      addHair(0.36, 0.5, 0.08, 0, 0.1, -0.18);
      addHair(0.06, 0.4, 0.2, -0.18, 0.14, -0.06);
      addHair(0.06, 0.4, 0.2, 0.18, 0.14, -0.06);
      break;
    case 'bob':
      addHair(0.38, 0.1, 0.38, 0, 0.34, 0);
      addHair(0.06, 0.28, 0.34, -0.19, 0.2, 0);
      addHair(0.06, 0.28, 0.34, 0.19, 0.2, 0);
      break;
    case 'bun':
      addHair(0.34, 0.07, 0.34, 0, 0.35, 0);
      addHair(0.14, 0.14, 0.14, 0, 0.44, -0.08);
      break;
    case 'pixie':
      addHair(0.36, 0.1, 0.36, 0, 0.36, 0);
      for (const [x, z] of [[-0.12, 0.1], [0.1, 0.12], [0, -0.05], [-0.1, -0.12], [0.13, -0.1]]) addHair(0.07, 0.12, 0.07, x, 0.44, z);
      addHair(0.06, 0.2, 0.12, -0.18, 0.24, 0.1);
      addHair(0.06, 0.2, 0.12, 0.18, 0.24, 0.1);
      break;
    default:
      addHair(0.35, 0.09, 0.35, 0, 0.35, 0);
  }

  const mkArm = (side) => {
    const m = new THREE.Mesh(box(0.13, 0.6, 0.13, 0, -0.3, 0), shirt);
    m.position.set(side * 0.29, 1.36, 0);
    const hand = new THREE.Mesh(box(0.12, 0.12, 0.12), skin);
    hand.position.set(0, -0.62, 0);
    m.add(hand);
    return m;
  };
  P.armL = mkArm(-1);
  P.armR = mkArm(1);
  const mkLeg = (side) => {
    const m = new THREE.Mesh(box(0.17, 0.77, 0.19, 0, -0.385, 0), pants);
    m.position.set(side * 0.11, 0.77, 0);
    const shoe = new THREE.Mesh(box(0.18, 0.08, 0.26), flat('#1a1a1a'));
    shoe.position.set(0, -0.74, 0.04);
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
      onTorso(box(0.36, 0.1, 0.32), flat('#c0392b'), 0, 0.31, 0);
      onTorso(box(0.1, 0.36, 0.05), flat('#c0392b'), 0.1, 0.1, 0.15);
      break;
    case 'lanyard':
      onTorso(box(0.04, 0.3, 0.02), flat('#e84a8a'), 0, 0.12, 0.14);
      onTorso(box(0.12, 0.14, 0.02), flat('#ffffff'), 0, -0.08, 0.14);
      break;
    case 'apron':
      onTorso(box(0.36, 0.7, 0.03), flat('#e8e2d2'), 0, -0.12, 0.14);
      break;
    case 'beret':
      addHair(0.4, 0.07, 0.4, 0.03, 0.42, 0, flat('#1a1a1a'));
      break;
    case 'cap':
      addHair(0.35, 0.1, 0.35, 0, 0.4, 0, flat(look.shirt));
      addHair(0.3, 0.03, 0.16, 0, 0.36, 0.24, flat(look.shirt));
      break;
    case 'headset':
      addHair(0.38, 0.04, 0.05, 0, 0.42, 0, flat('#111'));
      addHair(0.06, 0.12, 0.1, 0.19, 0.2, 0, flat('#111'));
      addHair(0.03, 0.03, 0.18, 0.17, 0.08, 0.1, flat('#111'));
      break;
    case 'clipboard': {
      const cb = new THREE.Mesh(box(0.2, 0.28, 0.03), flat('#c9a56a'));
      cb.position.set(0, -0.55, 0.1);
      P.armL.add(cb);
      break;
    }
    case 'shades':
      addHair(0.3, 0.08, 0.03, 0, 0.21, 0.165, flat('#050505'));
      break;
    default:
      break;
  }

  if (opts.dustin) {
    // the beard, the belt, and the wrench he can never find
    addHair(0.3, 0.16, 0.08, 0, 0.04, 0.15, hair);
    onTorso(box(0.47, 0.09, 0.29), flat('#5a3a1e'), 0, -0.3, 0);
    onTorso(box(0.05, 0.22, 0.04), flat('#b8bcc4'), 0.2, -0.36, 0.14);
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
  const fur = flat('#e08a3a'), dark = flat('#b86a24');
  const body = new THREE.Mesh(box(0.2, 0.2, 0.48), fur);
  body.position.y = 0.22;
  const head = new THREE.Mesh(box(0.2, 0.18, 0.18), fur);
  head.position.set(0, 0.34, 0.3);
  for (const x of [-0.07, 0.07]) {
    const ear = new THREE.Mesh(box(0.06, 0.08, 0.04), dark);
    ear.position.set(x, 0.12, 0);
    head.add(ear);
    const eye = new THREE.Mesh(box(0.035, 0.035, 0.01), flat('#1a3a1a'));
    eye.position.set(x * 0.8, 0.02, 0.095);
    head.add(eye);
  }
  const tail = new THREE.Mesh(box(0.05, 0.34, 0.05, 0, 0.17, 0), dark);
  tail.position.set(0, 0.28, -0.24);
  tail.rotation.x = -0.5;
  for (const [x, z] of [[-0.07, 0.17], [0.07, 0.17], [-0.07, -0.17], [0.07, -0.17]]) {
    const leg = new THREE.Mesh(box(0.05, 0.14, 0.05), dark);
    leg.position.set(x, 0.07, z);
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
  const body = new THREE.Mesh(box(bw, bh, bl), fur);
  body.position.y = legH + bh / 2;

  const head = new THREE.Group();
  head.position.set(0, legH + bh + 0.03, bl / 2 + 0.03);
  head.add(new THREE.Mesh(box(0.24, 0.21, 0.22), fur));
  const snout = new THREE.Mesh(box(0.13, 0.1, 0.13), alt);
  snout.position.set(0, -0.045, 0.16);
  const nose = new THREE.Mesh(box(0.055, 0.04, 0.03), dark);
  nose.position.set(0, -0.01, 0.235);
  head.add(snout, nose);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(box(0.04, 0.045, 0.01), dark);
    eye.position.set(sx * 0.065, 0.035, 0.115);
    const ear = look.ears === 'up' ? new THREE.Mesh(box(0.07, 0.13, 0.04), alt) : new THREE.Mesh(box(0.05, 0.15, 0.1), alt);
    if (look.ears === 'up') ear.position.set(sx * 0.08, 0.16, -0.05);
    else ear.position.set(sx * 0.145, 0.0, -0.02);
    head.add(eye, ear);
  }
  // war paint, for later. Dogs call it "the mud".
  const mud = new THREE.Group();
  const mudMat = flat('#4a3220');
  for (const [w, y] of [[0.25, 0.085], [0.25, -0.005]]) {
    const stripe = new THREE.Mesh(box(w, 0.03, 0.23), mudMat);
    stripe.position.set(0, y, 0.002);
    mud.add(stripe);
  }
  mud.visible = false;
  head.add(mud);

  const tail = new THREE.Mesh(box(0.05, 0.05, 0.26, 0, 0, -0.13), alt);
  tail.position.set(0, legH + bh - 0.04, -bl / 2);
  tail.rotation.x = 0.8;

  const legs = [];
  for (const [x, z] of [[-0.09, bl / 2 - 0.07], [0.09, bl / 2 - 0.07], [-0.09, -bl / 2 + 0.07], [0.09, -bl / 2 + 0.07]]) {
    const leg = new THREE.Mesh(box(0.07, legH, 0.07, 0, -legH / 2, 0), alt);
    leg.position.set(x, legH, z);
    legs.push(leg);
    g.add(leg);
  }
  g.add(body, head, tail);

  let extra = null;
  const ec = flat(look.extraColor || '#b03050');
  if (look.extra === 'sweater') {
    extra = new THREE.Mesh(box(bw + 0.04, bh + 0.04, bl * 0.62), ec);
    extra.position.set(0, legH + bh / 2, 0.04);
  } else if (look.extra === 'vest') {
    extra = new THREE.Mesh(box(bw + 0.04, bh * 0.6, bl * 0.5), ec);
    extra.position.set(0, legH + bh * 0.72, 0);
  } else if (look.extra === 'bandana') {
    extra = new THREE.Mesh(box(bw + 0.03, 0.09, 0.1), ec);
    extra.position.set(0, legH + bh * 0.8, bl / 2 - 0.05);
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
  const skin = flat('#f0c8a8'), sleeve = flat('#18181c'), red = flat('#c4501e');
  const arm = (side) => {
    const a = new THREE.Group();
    const fore = new THREE.Mesh(box(0.085, 0.085, 0.42, 0, 0, -0.21), skin);
    const cuff = new THREE.Mesh(box(0.1, 0.1, 0.16, 0, 0, 0.02), sleeve);
    const fist = new THREE.Mesh(box(0.1, 0.1, 0.1, 0, 0, -0.45), skin);
    a.add(fore, cuff, fist);
    a.position.set(side * 0.3, -0.38, -0.18);
    a.rotation.set(0.3, side * -0.12, 0);
    rig.add(a);
    return a;
  };
  const armL = arm(-1), armR = arm(1);
  const beard = new THREE.Mesh(box(0.13, 0.05, 0.05), red);
  beard.position.set(0, -0.214, -0.3); // just the tip of it, at the bottom of the screen
  rig.add(beard);
  const hand = new THREE.Group(); // held item mount
  hand.position.set(0, 0.06, -0.5);
  armR.add(hand);
  rig.traverse((o) => o.layers.set(2));
  return { rig, armL, armR, hand, beard };
}
