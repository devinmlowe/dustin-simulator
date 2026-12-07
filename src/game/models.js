import * as THREE from 'three';
import { M, flat, headTextures, bodyTexture } from '../world/tex.js';

// Low-poly people, 1998 style: every part is a handful of flat planes. Heads
// are chamfered blocks with a wedge of a nose and a chin that comes to a
// point; limbs are four-sided prisms that taper to the elbow and knee and
// flare at the cuff; hands are mitts. Nothing is smoothed: each face catches
// the light on its own, which is what makes them read as carved rather than
// inflated. The detail (face, hair, collar, belt) is painted on. Each limb's
// origin sits at its joint so the same meshes can be animated, T-posed, or
// handed to the physics engine.

const box = (w, h, d, ox = 0, oy = 0, oz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ox || oy || oz) g.translate(ox, oy, oz);
  return g;
};
/** A low-poly lump (an ellipsoid with very few sides). */
const blob = (rx, ry, rz, ox = 0, oy = 0, oz = 0, ws = 6, hs = 4) => {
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

/**
 * Rings of vertices skinned into a closed shape. rings: [y, rx, rz, ox, oz, bulge]
 * from the bottom up; bulge is an optional list of per-corner multipliers, for
 * squaring a ring off. u runs once round with 0.25 facing +z, v from bottom to
 * top, so a texture wraps it like a label on a tin. phase turns the corners:
 * four sides with a phase of 45 degrees is a box, without it a diamond.
 */
function loft(rings, seg = 6, phase = 0) {
  const pos = [], uv = [], idx = [], n = rings.length, w = seg + 1;
  const y0 = rings[0][0], y1 = rings[n - 1][0];
  for (const [y, rx, rz, ox = 0, oz = 0, bulge = null] of rings) {
    for (let j = 0; j <= seg; j++) {
      const u = j / seg, a = u * Math.PI * 2 + phase, k = bulge ? bulge[j % seg] : 1;
      pos.push(ox - Math.cos(a) * rx * k, y, oz + Math.sin(a) * rz * k);
      uv.push(u + phase / (Math.PI * 2), (y - y0) / (y1 - y0));
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  // closed top and bottom
  const top = pos.length / 3, t = rings[n - 1], bt = rings[0];
  pos.push(t[3] || 0, t[0] + Math.min(t[1], t[2]) * 0.35, t[4] || 0); uv.push(0.5, 1);
  pos.push(bt[3] || 0, bt[0] - Math.min(bt[1], bt[2]) * 0.35, bt[4] || 0); uv.push(0.5, 0);
  for (let j = 0; j < seg; j++) {
    idx.push(top, (n - 1) * w + j, (n - 1) * w + j + 1);
    idx.push(top + 1, j + 1, j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const BOX = Math.PI / 4; // loft phase for a four-sided prism with a face, not a corner, to the front

// corners of the head's eight-sided rings pushed out, so the face is nearly a flat plane with a ridge down the middle
const SQ = [1, 1.2, 0.98, 1.2, 1, 1.1, 1, 1.1];
/**
 * The head, cut from a block: a chin that comes to a point, a wide jaw,
 * cheekbones, a flat brow and a narrow crown. Origin at the top of the neck.
 * The face texture wraps round it with the face on the two front planes.
 */
function headGeo(long = 1) {
  return loft([
    [0.0, 0.05, 0.042, 0, 0.088],
    [0.065 * long, 0.128, 0.118, 0, 0.032, SQ],
    [0.165 * long, 0.19, 0.172, 0, 0.012, SQ],
    [0.268 * long, 0.196, 0.184, 0, 0.004, SQ],
    [0.352 * long, 0.15, 0.152, 0, -0.014, SQ],
  ], 8);
}

/** Hair as a faceted shell over the crown, tipped back off the forehead and down over the back of the skull. */
function hairCap(grow = 1) {
  const g = loft([
    [0.25, 0.212, 0.205, 0, -0.03, SQ],
    [0.345, 0.178, 0.178, 0, -0.03, SQ],
    [0.4, 0.085, 0.095, 0, -0.035],
  ], 8);
  g.translate(0, -0.3, 0).rotateX(-0.3).scale(grow, grow, grow).translate(0, 0.3, 0);
  return g;
}

/** A three-sided spike pointing down and forward: a lock of fringe. */
const lock = (x, y, z, len = 0.11, wide = 0.05, tilt = 0.5) => new THREE.ConeGeometry(wide, len, 3).rotateX(Math.PI - tilt).translate(x, y, z);

/** A headset, on a head that may not have had one this morning. Returns it, so it can come off again. */
export function headset(head) {
  const g = new THREE.Group(), black = flat('#111');
  const on = (geo, x, y, z) => { const m = new THREE.Mesh(geo, black); m.position.set(x, y, z); g.add(m); };
  on(new THREE.TorusGeometry(0.212, 0.018, 4, 6, Math.PI), 0, 0.22, 0);
  on(box(0.04, 0.11, 0.09), 0.215, 0.2, 0);
  on(box(0.022, 0.022, 0.19), 0.2, 0.1, 0.1);
  head.add(g);
  return g;
}

export function makeHumanoid(look, opts = {}) {
  const scale = (look.height || 1.7) / 1.72;
  const group = new THREE.Group();
  const skin = flat(look.skin), shirt = flat(look.shirt);
  const pants = flat(look.pants), hair = flat(look.hair);
  const P = {};

  // torso: six-sided, flat across the chest, narrow at the waist, square at the shoulders; the clothes are painted on
  const bodyMat = new THREE.MeshLambertMaterial({ map: bodyTexture(look, opts), flatShading: true });
  P.torso = new THREE.Mesh(loft([
    [-0.345, 0.168, 0.112], [-0.2, 0.192, 0.126], [-0.06, 0.158, 0.104], [0.14, 0.236, 0.142, 0, 0.01], [0.262, 0.262, 0.118], [0.315, 0.11, 0.085],
  ], 6), bodyMat);
  P.torso.position.set(0, 1.08, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.078, 0.12, 5), skin);
  neck.position.set(0, 0.35, 0);
  P.torso.add(neck);

  const faces = headTextures(look, opts);
  const faceMat = new THREE.MeshLambertMaterial({ map: faces[0], flatShading: true });
  P.head = new THREE.Mesh(headGeo(), faceMat);
  P.head.position.set(0, 1.4, 0);

  const onHead = (geo, mat = hair, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    P.head.add(m);
    return m;
  };
  const fringe = () => { for (const [x, l] of [[-0.1, 0.1], [-0.005, 0.13], [0.095, 0.105]]) onHead(lock(x, 0.325, 0.168, l, 0.062)); };
  switch (look.hairStyle) {
    case 'bald':
      break; // what is left is painted on
    case 'long':
      onHead(hairCap(1.04));
      fringe();
      // a slab down the back to the shoulders, and a lock in front of each ear
      onHead(loft([[-0.2, 0.15, 0.04, 0, -0.02], [-0.02, 0.215, 0.075], [0.2, 0.2, 0.09]], 4, BOX), hair, 0, 0.1, -0.13);
      for (const sx of [-1, 1]) onHead(lock(sx * 0.205, 0.17, 0.05, 0.3, 0.05, 0.05));
      break;
    case 'bob':
      onHead(hairCap(1.08));
      fringe();
      // cut square at the jaw
      onHead(loft([[-0.06, 0.25, 0.14], [0.02, 0.245, 0.17], [0.2, 0.2, 0.13]], 4, BOX), hair, 0, 0.1, -0.085);
      break;
    case 'bun':
      onHead(hairCap());
      onHead(new THREE.OctahedronGeometry(0.095).translate(0, 0.43, -0.1));
      break;
    case 'pixie':
      onHead(hairCap(1.03));
      for (const [x, z] of [[-0.1, 0.06], [0.08, 0.08], [0, -0.05], [-0.08, -0.11], [0.11, -0.08]]) {
        onHead(new THREE.ConeGeometry(0.055, 0.15, 3).translate(x, 0.44, z));
      }
      break;
    default:
      onHead(hairCap());
      if (!opts.dustin && look.extra !== 'cap') fringe();
  }
  if (look.face !== 'blank') {
    // a wedge of a nose with a ridge along the top, and ears that stick out
    const big = opts.dustin ? 1.25 : look.face === 'mustache' || look.face === 'smug' ? 1.15 : 1;
    onHead(new THREE.ConeGeometry(0.044 * big, 0.125 * big, 3, 1, false, Math.PI).scale(0.78, 1, 1).rotateX(Math.PI / 2 + 0.32), flat('#' + new THREE.Color(look.skin).multiplyScalar(0.9).getHexString()), 0, 0.183, 0.2);
    for (const sx of [-1, 1]) onHead(box(0.034, 0.08, 0.052).rotateY(sx * 0.45).rotateZ(-sx * 0.12), skin, sx * 0.2, 0.19, -0.012);
  }

  const mkArm = (side) => {
    // upper arm tapering to the elbow, a forearm that swings a little forward and flares at the cuff
    const m = new THREE.Mesh(loft([
      [-0.6, 0.08, 0.084, 0, 0.034], [-0.535, 0.086, 0.09, 0, 0.028], [-0.32, 0.06, 0.066, 0, -0.014], [-0.07, 0.098, 0.102], [0.02, 0.072, 0.076],
    ], 4, BOX), shirt);
    m.position.set(side * 0.29, 1.36, 0);
    // a mitt of a hand, thumb forward
    const hand = new THREE.Mesh(loft([[-0.125, 0.04, 0.062], [-0.06, 0.07, 0.09], [0.0, 0.05, 0.066]], 4, BOX), skin);
    hand.position.set(0, -0.615, 0.034);
    const thumb = new THREE.Mesh(box(0.032, 0.062, 0.036), skin);
    thumb.position.set(-side * 0.014, -0.05, 0.062);
    hand.add(thumb);
    m.add(hand);
    return m;
  };
  P.armL = mkArm(-1);
  P.armR = mkArm(1);
  const mkLeg = (side) => {
    // a crease down the front, a knee, and a hem that flares over the shoe
    const m = new THREE.Mesh(loft([
      [-0.75, 0.09, 0.1], [-0.655, 0.094, 0.104], [-0.4, 0.072, 0.086, 0, 0.014], [-0.08, 0.116, 0.122], [0.02, 0.1, 0.106],
    ], 4), pants);
    m.position.set(side * 0.11, 0.77, 0);
    // a shoe: a wedge, higher at the heel, and bigger than it has any right to be
    const sg = box(0.15, 0.11, 0.35, 0, 0, 0.075);
    const sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) if (sp.getZ(i) > 0.1 && sp.getY(i) > 0) sp.setY(i, -0.012);
    sg.computeVertexNormals();
    const shoe = new THREE.Mesh(sg, flat(opts.dustin ? '#2a2018' : '#1a1a1a'));
    shoe.position.set(0, -0.735, 0);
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
      onTorso(loft([[-0.04, 0.135, 0.105], [0.035, 0.145, 0.11]], 6), flat('#c0392b'), 0, 0.31, 0);
      break;
    case 'beret':
      onHead(new THREE.CylinderGeometry(0.19, 0.25, 0.07, 6).rotateZ(-0.12), flat('#1a1a1a'), 0.03, 0.41, -0.01);
      break;
    case 'cap':
      onHead(hairCap(1.07), flat(look.shirt));
      onHead(box(0.3, 0.028, 0.17), flat(look.shirt), 0, 0.305, 0.25).rotation.x = 0.12;
      break;
    case 'headset':
      headset(P.head);
      break;
    case 'clipboard': {
      const cb = new THREE.Mesh(box(0.2, 0.28, 0.03), flat('#c9a56a'));
      cb.position.set(0, -0.55, 0.12);
      P.armL.add(cb);
      break;
    }
    default:
      break; // lanyards, aprons, shades and sequins are painted on, not built
  }

  if (opts.dustin) {
    // the beard comes to a point, and the wrench he can never find hangs off the belt
    onHead(loft([[-0.085, 0.03, 0.03, 0, 0.095], [0.0, 0.105, 0.078, 0, 0.078], [0.092, 0.172, 0.122, 0, 0.056]], 6), flat('#c4501e'));
    for (const sx of [-1, 0, 1]) onHead(lock(sx * 0.1, 0.33, 0.165, 0.09, 0.06, 0.7), flat('#c4501e'));
    onTorso(box(0.05, 0.22, 0.04), flat('#b8bcc4'), 0.2, -0.36, 0.1);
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

/** The poses a stage picture can ask for (SHOW.cues in src/data/cast.js), and the two a wrong cue gets (SHOW.react). */
export const POSES = ['still', 'talk', 'sad', 'jazz', 'reach', 'present', 'bow', 'look', 'duck'];

/** Pose the limbs. mode: 'idle' | 'walk' | 'talk' | 'tpose' | 'sad' | 'jazz' | 'still' | 'reach' | 'present' | 'bow' | 'look' | 'duck', Dustin's own: 'push' | 'theory' | 'horizon' (src/game/theory.js), and the Narrator's: 'host' | 'glance' (src/game/narrator.js) */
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
  } else if (mode === 'still') {
    // on a mark, and not looking round
    P.legL.rotation.set(0, 0, 0);
    P.legR.rotation.set(0, 0, 0);
    P.armL.rotation.set(0, 0, -0.04);
    P.armR.rotation.set(0, 0, 0.04);
  } else if (mode === 'reach') {
    // one arm up to the light, and the eyes after it
    P.legL.rotation.set(0, 0, -0.08);
    P.legR.rotation.set(0.25, 0, 0.08);
    P.armL.rotation.set(0.2, 0, -0.25);
    P.armR.rotation.set(0, 0, 2.75 + Math.sin(t * 0.7) * 0.06);
    P.head.rotation.set(-0.4, 0, 0);
  } else if (mode === 'present') {
    // both arms out low, palms to whoever the number is about
    P.legL.rotation.set(0, 0, -0.1);
    P.legR.rotation.set(0, 0, 0.1);
    P.armL.rotation.set(-0.25, 0, -1.05 + Math.sin(t * 0.8) * 0.05);
    P.armR.rotation.set(-0.25, 0, 1.05 - Math.sin(t * 0.8) * 0.05);
  } else if (mode === 'look') {
    // a hand up to shade the eyes, and a long slow look from one side of the house to the other
    P.legL.rotation.set(0, 0, -0.1);
    P.legR.rotation.set(0, 0, 0.1);
    P.armL.rotation.set(0, 0, -0.06);
    P.armR.rotation.set(-2.5, 0, -0.45);
    P.torso.rotation.set(0.18, Math.sin(t * 0.35) * 0.5, 0);
    P.head.rotation.set(-0.1, Math.sin(t * 0.35) * 0.45, 0);
  } else if (mode === 'duck') {
    // under something that has just come in: folded over, with both arms up over the head
    P.legL.rotation.set(-0.3, 0, -0.12);
    P.legR.rotation.set(-0.3, 0, 0.12);
    P.armL.rotation.set(-2.6, 0, 0.35);
    P.armR.rotation.set(-2.6, 0, -0.35);
    P.torso.rotation.x = 0.75;
    P.head.rotation.x = 0.45;
  } else if (mode === 'push') {
    // walking behind something on casters, both hands on it
    P.legL.rotation.set(s * 0.6 * amt, 0, 0);
    P.legR.rotation.set(-s * 0.6 * amt, 0, 0);
    P.armL.rotation.set(-1.3, 0, 0.12);
    P.armR.rotation.set(-1.3, 0, -0.12);
    P.torso.rotation.x = 0.12;
  } else if (mode === 'theory') {
    // the theory, panel one: one arm flung wide at the string behind him, the other pointing low, at the evidence
    P.legL.rotation.set(0.12, 0, -0.16);
    P.legR.rotation.set(-0.08, 0, 0.12);
    P.armR.rotation.set(0.45, 0, 2.15 + Math.sin(t * 0.9) * 0.05);
    P.armL.rotation.set(-0.85, 0.2, -0.32);
    P.torso.rotation.set(0.04, 0.3, -0.05);
    P.head.rotation.set(0.05, -0.2, 0.06);
  } else if (mode === 'horizon') {
    // the event horizon, panel two: both hands on his head
    P.legL.rotation.set(0, 0, -0.08);
    P.legR.rotation.set(0, 0, 0.08);
    P.armL.rotation.set(-0.6, 0, -3.6);
    P.armR.rotation.set(-0.6, 0, 3.6);
    P.torso.rotation.x = -0.04;
    P.head.rotation.set(0.12 + Math.sin(t * 0.6) * 0.03, 0, 0);
  } else if (mode === 'host') {
    // to camera: weight on one leg, a slight lean, the cigarette hand up by the chest, the other hand in a pocket
    P.legL.rotation.set(0, 0, -0.05);
    P.legR.rotation.set(0.06, 0, 0.1);
    P.armR.rotation.set(-0.95 + Math.sin(t * 0.4) * 0.04, 0, -0.42);
    P.armL.rotation.set(0.16, 0, 0.1);
    P.torso.rotation.set(0.02, 0, -0.045);
    P.head.rotation.set(0.04, 0, 0.05 + Math.sin(t * 0.3) * 0.015);
  } else if (mode === 'glance') {
    // a look back over his shoulder, at the drop, and nothing else moves
    P.legL.rotation.set(0, 0, -0.05);
    P.legR.rotation.set(0.06, 0, 0.1);
    P.armR.rotation.set(-0.95, 0, -0.42);
    P.armL.rotation.set(0.16, 0, 0.1);
    P.torso.rotation.set(0.02, 0.38 * amt, -0.045);
    P.head.rotation.set(0.04, 1.55 * amt, 0.05);
  } else if (mode === 'bow') {
    P.legL.rotation.set(0, 0, 0);
    P.legR.rotation.set(0, 0, 0);
    P.armL.rotation.set(-0.35, 0, -0.1);
    P.armR.rotation.set(-0.35, 0, 0.1);
    P.torso.rotation.x = 0.3;
    P.head.rotation.x = 0.75;
  } else {
    P.legL.rotation.set(0, 0, 0);
    P.legR.rotation.set(0, 0, 0);
    P.armL.rotation.set(Math.sin(t * 0.5) * 0.04, 0, -0.04);
    P.armR.rotation.set(-Math.sin(t * 0.5) * 0.04, 0, 0.04);
    P.head.rotation.y = Math.sin(t * 0.23) * 0.5 * amt + c * 0.02;
  }
}

/**
 * In a seat in the house (the seats are half a metre high), facing where the
 * group faces, or back on its feet. Put the group's x, z and facing first:
 * this sets its height and the limbs. The figures in the seats sit for the
 * show (src/game/wanted.js), and so does anyone in the house at places
 * (src/game/show.js).
 */
export function seatHumanoid(h, seated) {
  h.group.position.y = seated ? SEAT_HIP - 0.77 * h.scale : 0;
  if (!seated) return;
  const P = h.parts;
  P.torso.rotation.set(0, 0, 0);
  P.legL.rotation.set(-Math.PI / 2, 0, 0);
  P.legR.rotation.set(-Math.PI / 2, 0, 0);
  P.armL.rotation.set(-0.5, 0, 0);
  P.armR.rotation.set(-0.5, 0, 0);
}
const SEAT_HIP = 0.6; // the hips, just above the cushion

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
  sandwich: {
    name: 'prop sandwich (1998)', mass: 0.4, carry: true, shape: { box: [0.1, 0.045, 0.08] },
    make: () => {
      const g = new THREE.Group();
      for (const [y, c, w] of [[-0.03, '#b9853e', 0.2], [0, '#6fa84a', 0.21], [0.012, '#e9c94a', 0.19], [0.036, '#c8964a', 0.2]]) {
        const m = new THREE.Mesh(box(w, y === 0 || y === 0.012 ? 0.012 : 0.03, 0.16), flat(c));
        m.position.y = y;
        g.add(m);
      }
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
      // props run nose-forward along z, and their origin is the middle of the body
      const g = new THREE.Group();
      const car = makeCar('#3a9a5a');
      car.rotation.y = -Math.PI / 2;
      car.position.y = -0.5;
      g.add(car);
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

/**
 * A car, 1998 issue: a side profile pushed sideways into a body, a narrower
 * cabin, four eight-sided wheels. Length runs along x, nose at +x. Returns
 * loose geometries so the town can bake them in and the taxi can drive one.
 */
export function carParts() {
  const prof = (pts, width) => {
    const sh = new THREE.Shape();
    pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    return new THREE.ExtrudeGeometry(sh, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2);
  };
  const body = prof([[-2.1, 0.28], [-2.1, 0.72], [-1.98, 0.88], [-0.95, 0.93], [0.9, 0.93], [1.9, 0.82], [2.1, 0.66], [2.1, 0.28]], 1.8);
  const cabin = prof([[-1.25, 0.92], [-0.85, 1.4], [0.45, 1.4], [0.98, 0.92]], 1.56);
  const glass = [];
  // side windows, then windscreen and rear window (each a thin slab just proud of the cabin)
  for (const s of [-1, 1]) glass.push(prof([[-1.02, 0.98], [-0.76, 1.32], [0.4, 1.32], [0.78, 0.98]], 0.02).translate(0, 0, s * 0.785));
  const pane = (x0, y0, x1, y1) => {
    const g = new THREE.BoxGeometry(0.02, Math.hypot(x1 - x0, y1 - y0) - 0.1, 1.36);
    g.rotateZ(Math.atan2(x0 - x1, y1 - y0));
    return g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  };
  glass.push(pane(1.0, 0.92, 0.47, 1.4), pane(-1.27, 0.92, -0.87, 1.4));
  const wheels = [];
  for (const x of [-1.32, 1.3]) for (const z of [-0.82, 0.82]) wheels.push(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 8).rotateX(Math.PI / 2).translate(x, 0.34, z));
  const bumpers = [new THREE.BoxGeometry(0.12, 0.16, 1.84).translate(2.1, 0.42, 0), new THREE.BoxGeometry(0.12, 0.16, 1.84).translate(-2.1, 0.42, 0)];
  const lamps = [new THREE.BoxGeometry(0.04, 0.12, 0.3).translate(2.11, 0.66, 0.62), new THREE.BoxGeometry(0.04, 0.12, 0.3).translate(2.11, 0.66, -0.62)];
  return { body, cabin, glass, wheels, bumpers, lamps };
}

/** A car that moves (or gets shoved): the same parts, lit in real time. Origin on the road under its middle. */
export function makeCar(color, { taxi = false } = {}) {
  const g = new THREE.Group();
  const p = carParts();
  const add = (geo, mat) => g.add(new THREE.Mesh(geo, mat));
  add(p.body, flat(color));
  add(p.cabin, flat(color));
  for (const w of p.glass) add(w, flat('#2c3c4c'));
  for (const w of p.wheels) add(w, flat('#17171a'));
  for (const w of p.bumpers) add(w, flat('#9aa0a8'));
  for (const w of p.lamps) add(w, M.glow);
  if (taxi) {
    const sign = new THREE.Mesh(box(0.5, 0.2, 0.26), flat('#f4f0e0'));
    sign.position.set(-0.2, 1.5, 0);
    g.add(sign);
    // the chequer stripe
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const sq = new THREE.Mesh(box(0.2, 0.09, 0.02), flat(i % 2 ? '#17171a' : '#f4f0e0'));
      sq.position.set(-0.8 + i * 0.2, 0.8, s * 0.905);
      g.add(sq);
    }
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 10).scale(2.5, 1.25, 1), M.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  g.add(shadow);
  return g;
}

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
    // black sleeves to the wrist (he is crew), a turned-back cuff, and a fist cut from a block
    const fore = new THREE.Mesh(loft([[-0.3, 0.07, 0.06], [-0.1, 0.056, 0.05], [0.1, 0.046, 0.04]], 4, BOX).rotateX(-Math.PI / 2), sleeve);
    const cuff = new THREE.Mesh(loft([[0.085, 0.053, 0.046], [0.12, 0.053, 0.046]], 4, BOX).rotateX(-Math.PI / 2), flat('#3a3a46'));
    const fist = new THREE.Mesh(loft([[0.112, 0.038, 0.034], [0.146, 0.054, 0.047], [0.2, 0.056, 0.048], [0.232, 0.04, 0.03]], 4, BOX).rotateX(-Math.PI / 2), skin);
    const thumb = new THREE.Mesh(loft([[0.146, 0.018, 0.018], [0.194, 0.022, 0.02], [0.22, 0.014, 0.014]], 4, BOX).rotateX(-Math.PI / 2).translate(-side * 0.045, 0.011, 0), skin);
    for (const m of [fore, cuff, fist, thumb]) { m.position.z -= 0.185; a.add(m); }
    a.position.set(side * 0.3, -0.38, -0.18);
    a.rotation.set(0.3, side * -0.12, 0);
    rig.add(a);
    return a;
  };
  const armL = arm(-1), armR = arm(1);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.05, 4).rotateX(Math.PI).scale(1, 1, 0.5), red);
  beard.position.set(0, -0.238, -0.3); // just the tip of it, at the bottom of the screen
  rig.add(beard);
  const hand = new THREE.Group(); // held item mount
  hand.position.set(0, 0.06, -0.44);
  armR.add(hand);
  rig.traverse((o) => o.layers.set(2));
  return { rig, armL, armR, hand, beard };
}
