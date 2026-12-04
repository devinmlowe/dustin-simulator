// Lighting the way a 1998 cartridge did it: nothing is lit while the game
// runs. Every vertex of the town is coloured once, at load, from the sun, the
// sky, the lamps in its room and whatever building stands between it and the
// sun. Rooms get their own colour of gloom. The few things that move (people,
// props) are lit by two real lights that take on the mood of the room the
// camera is standing in.

const v = (x, y, z) => [x, y, z];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// The day comes in three acts (src/game/story.js), and the light says which.
// dir: where the sun is (x east, y up, z south); sun and amb: its colour and the
// sky's; haze, mid, top: the horizon (and the outdoor fog), and the sky above
// it; clouds: how much they show; mood: the two real lights, outdoors; near and
// far: the fog; street: how bright the street lamps and lit windows are;
// shadow: whether things on the ground cast a patch.
export const TIMES = [
  // morning of load-in: a low warm sun from the south-east, cool sky filling the shade
  { dir: norm([0.42, 0.56, 0.72]), sun: v(0.86, 0.66, 0.42), amb: v(0.5, 0.55, 0.72), haze: 0xd6c6ae, mid: 0x8fb0d6, top: 0x3c66a6, clouds: 1,
    mood: { sky: [0.6, 0.64, 0.8], ground: [0.5, 0.42, 0.32], key: [0.92, 0.72, 0.48] }, near: 16, far: 120, street: 0, shadow: 1 },
  // tech: high and whiter, from the south-west; short shadows, less haze
  { dir: norm([-0.3, 0.9, 0.32]), sun: v(0.92, 0.88, 0.78), amb: v(0.56, 0.6, 0.7), haze: 0xdcdacf, mid: 0x9cc2e6, top: 0x4a80c4, clouds: 1,
    mood: { sky: [0.68, 0.72, 0.82], ground: [0.52, 0.48, 0.4], key: [0.96, 0.92, 0.82] }, near: 18, far: 140, street: 0, shadow: 1 },
  // half hour: the sun has gone; a band of orange low in the west, then blue; the lamps are on
  { dir: norm([-0.94, 0.16, 0.3]), sun: v(0.44, 0.2, 0.1), amb: v(0.21, 0.24, 0.4), haze: 0x6a5468, mid: 0x2f3c6c, top: 0x101a3e, clouds: 0.3,
    mood: { sky: [0.3, 0.34, 0.56], ground: [0.22, 0.2, 0.24], key: [0.5, 0.32, 0.26] }, near: 12, far: 88, street: 1, shadow: 0 },
];

// These are read by everything that is lit; setTimeOfDay() writes them in place.
export const SUN_DIR = [...TIMES[0].dir];
export const SUN = [...TIMES[0].sun];
export const SKY_AMB = [...TIMES[0].amb];
/** What time it is now, for whoever paints the sky: { act, haze, mid, top, clouds, street, shadow }. */
export const NOW = { act: 0 };

// lamp: [x, y, z, [r, g, b], reach, strength, false if nothing hangs there (light from a screen, a doorway, the rig)]
const warm = [1, 0.74, 0.42], amber = [1, 0.58, 0.26], tube = [0.82, 0.94, 1], bulb = [1, 0.84, 0.56];

/**
 * Indoor volumes. r: [x0, z0, x1, z1], y: [bottom, top], amb: the room's own
 * gloom, fog: what distance fades to in there, lamps: see above.
 */
export const ZONES = [
  { name: 'booth', r: [-6, 10, 15.2, 14.2], y: [4.7, 7.9], amb: [0.2, 0.2, 0.27], fog: [0.07, 0.07, 0.1],
    lamps: [[0, 5.9, 10.9, [0.4, 0.62, 1], 4.5, 1.1, false], [10.5, 7.2, 11, bulb, 5, 0.6], [3.6, 6.2, 13, [1, 0.3, 0.2], 3, 0.5, false]] },
  { name: 'lobby', r: [-20, 10, 20, 20], y: [-1, 4.7], amb: [0.4, 0.3, 0.25], fog: [0.2, 0.12, 0.09],
    lamps: [[-11, 3.6, 15, warm, 9.5, 0.95], [0, 3.6, 15.5, warm, 9.5, 1.05], [11, 3.6, 15, warm, 9.5, 0.95], [-12.9, 1.6, 11.7, [1, 0.5, 0.6], 4, 0.7, false], [0, 2.4, 19.4, [0.75, 0.82, 1], 6, 0.75, false]] },
  { name: 'house', r: [-12, -8, 12, 10], y: [-1, 9.2], amb: [0.22, 0.17, 0.21], fog: [0.07, 0.05, 0.07],
    lamps: [
      [-11.4, 2.6, -4.5, amber, 6.5, 0.95], [-11.4, 2.6, 1.5, amber, 6.5, 0.95], [-11.4, 2.6, 7.5, amber, 6.5, 0.95],
      [11.4, 2.6, -4.5, amber, 6.5, 0.95], [11.4, 2.6, 1.5, amber, 6.5, 0.95], [11.4, 2.6, 7.5, amber, 6.5, 0.95],
      [0, 5, -7.6, [1, 0.88, 0.66], 12, 0.55, false], [0, 6.4, 0.8, [0.5, 0.56, 0.8], 7, 0.45, false],
    ] },
  { name: 'stage', r: [-12, -20, 12, -8], y: [-1, 11.2], amb: [0.25, 0.23, 0.3], fog: [0.06, 0.05, 0.08],
    lamps: [
      [0, 6.6, -9.5, [1, 0.86, 0.6], 13, 1.0, false], [-6.5, 6.8, -16.5, [0.36, 0.52, 1], 10, 0.9, false], [6.5, 6.8, -16.5, [1, 0.34, 0.66], 10, 0.8, false],
      [0, 3, -18, [1, 0.8, 0.5], 6, 0.45, false], [10.3, 2.4, -19.1, [0.5, 0.7, 1], 3.5, 0.9, false],
    ] },
  { name: 'shop', r: [-12, -30, 20, -20], y: [-1, 6.2], amb: [0.5, 0.54, 0.58], fog: [0.24, 0.26, 0.29],
    lamps: [[-5, 5.4, -25, tube, 10, 0.95], [5, 5.4, -25, tube, 10, 0.95], [15, 5.4, -25, tube, 10, 0.95], [5, 3, -29.6, [1, 0.86, 0.6], 8, 0.7, false]] },
  { name: 'green room', r: [-20, -2, -12, 10], y: [-1, 4.7], amb: [0.3, 0.4, 0.29], fog: [0.12, 0.17, 0.12],
    lamps: [[-16, 3.8, 4, [0.8, 1, 0.68], 8, 0.8], [-12.8, 1.5, 8, [0.5, 0.9, 0.7], 3.5, 0.9, false]] },
  { name: 'dressing room', r: [-20, -14, -12, -2], y: [-1, 4.7], amb: [0.4, 0.29, 0.33], fog: [0.18, 0.12, 0.14],
    lamps: [[-19.3, 2.8, -8, bulb, 7.5, 1.15, false], [-14, 3.8, -8, [1, 0.72, 0.8], 6, 0.45]] },
  { name: 'office', r: [-20, -22, -12, -14], y: [-1, 4.7], amb: [0.29, 0.28, 0.24], fog: [0.12, 0.11, 0.09],
    lamps: [[-18.4, 1.7, -18.3, [1, 0.78, 0.38], 5.5, 1.2], [-18.1, 1.2, -18.6, [0.3, 0.5, 1], 2.6, 0.9, false], [-14, 3.8, -18, bulb, 5, 0.4]] },
  { name: 'props', r: [-20, -30, -12, -22], y: [-1, 4.7], amb: [0.22, 0.2, 0.19], fog: [0.07, 0.06, 0.06],
    lamps: [[-16, 3.6, -26, bulb, 7, 0.95]] },
  { name: 'box office', r: [12, 2, 20, 10], y: [-1, 4.7], amb: [0.38, 0.34, 0.29], fog: [0.17, 0.15, 0.12],
    lamps: [[16, 3.8, 6, warm, 7.5, 0.85]] },
  { name: 'costume shop', r: [12, -8, 20, 2], y: [-1, 4.7], amb: [0.4, 0.33, 0.41], fog: [0.17, 0.13, 0.17],
    lamps: [[16, 3.8, -3, [1, 0.78, 0.92], 7.5, 0.9]] },
  { name: 'dimmers', r: [12, -20, 20, -8], y: [-1, 4.7], amb: [0.2, 0.13, 0.14], fog: [0.08, 0.03, 0.03],
    lamps: [[18.3, 1.2, -16.5, [1, 0.14, 0.08], 5.5, 1.2, false], [18.3, 1.2, -11.5, [1, 0.14, 0.08], 5.5, 1.2, false], [14, 3.6, -14, [0.7, 0.7, 0.8], 5, 0.4]] },
  { name: 'hardware', r: [-26, 34, -10, 46], y: [-1, 4.7], amb: [0.47, 0.5, 0.46], fog: [0.24, 0.26, 0.24],
    lamps: [[-22, 3.9, 40, tube, 8, 0.7], [-14, 3.9, 40, tube, 8, 0.7]] },
  { name: 'coffee', r: [-8, 34, 6, 46], y: [-1, 4.7], amb: [0.46, 0.35, 0.25], fog: [0.22, 0.15, 0.1],
    lamps: [[-4, 3.4, 38, warm, 6.5, 0.9], [2, 3.4, 38, warm, 6.5, 0.9], [-2, 2.6, 43, [1, 0.86, 0.6], 6, 0.8, false]] },
  { name: 'bar', r: [8, 34, 24, 46], y: [-1, 4.7], amb: [0.2, 0.14, 0.2], fog: [0.07, 0.04, 0.07],
    lamps: [[15, 2.6, 42.6, amber, 7.5, 1.1], [22.6, 2, 38, [1, 0.3, 0.72], 5.5, 1.0, false], [13.5, 2.5, 38.5, [0.4, 1, 0.55], 4.5, 0.8], [10.5, 2.4, 36.8, amber, 4, 0.7], [19, 2.4, 36.5, amber, 4, 0.7]] },
];

// Outdoor lamps: the lampposts register themselves. They only count once it is dark (NOW.street).
export const STREET = [];
/** Things that block the sun: [x0, y0, z0, x1, y1, z1]. Buildings register themselves. */
export const OCCLUDERS = [
  [-20, 0, 10, 20, 4.7, 20], [-12, 0, -8, 12, 9.2, 10], [-12, 0, -20, 12, 11.2, -8], [-12, 0, -30, 20, 6.2, -20],
  [-20, 0, -30, -12, 4.7, 10], [12, 0, -20, 20, 4.7, 10], [-6, 4.7, 10, 15, 7.9, 14],
  [-26, 0, 34, -10, 6.4, 46], [-8, 0, 34, 6, 6.4, 46], [8, 0, 34, 24, 6.4, 46],
];

const E = 0.05; // a floor's edge vertices sit exactly on the wall line and still belong to the room
export function zoneAt(x, y, z) {
  for (const zn of ZONES) {
    if (x >= zn.r[0] - E && x <= zn.r[2] + E && z >= zn.r[1] - E && z <= zn.r[3] + E && y > zn.y[0] && y < zn.y[1]) return zn;
  }
  return null;
}

function sunBlocked(x, y, z) {
  const [dx, dy, dz] = SUN_DIR;
  for (const b of OCCLUDERS) {
    // slab test, ray from (x, y, z) toward the sun
    let t0 = 0.05, t1 = 80;
    const lo = [b[0], b[1], b[2]], hi = [b[3], b[4], b[5]], o = [x, y, z], d = [dx, dy, dz];
    let hit = true;
    for (let i = 0; i < 3; i++) {
      const a = (lo[i] - o[i]) / d[i], c = (hi[i] - o[i]) / d[i];
      t0 = Math.max(t0, Math.min(a, c));
      t1 = Math.min(t1, Math.max(a, c));
      if (t0 > t1) { hit = false; break; }
    }
    if (hit) return true;
  }
  return false;
}

const out = [0, 0, 0], NONE = [];
/** Light arriving at a surface point with the given normal. Returns a shared [r, g, b]. */
export function lightAt(px, py, pz, nx, ny, nz) {
  const x = px + nx * 0.3, y = py + ny * 0.3, z = pz + nz * 0.3;
  const zn = zoneAt(x, y, z);
  let r, g, b, lamps;
  if (zn) {
    const k = 0.84 + 0.16 * ny;
    r = zn.amb[0] * k; g = zn.amb[1] * k; b = zn.amb[2] * k;
    lamps = zn.lamps;
  } else {
    const k = 0.74 + 0.26 * ny;
    r = SKY_AMB[0] * k; g = SKY_AMB[1] * k; b = SKY_AMB[2] * k;
    const d = nx * SUN_DIR[0] + ny * SUN_DIR[1] + nz * SUN_DIR[2];
    if (d > 0 && !sunBlocked(x, y, z)) { r += SUN[0] * d; g += SUN[1] * d; b += SUN[2] * d; }
    lamps = NOW.street ? STREET : NONE;
  }
  for (const L of lamps) {
    const lx = L[0] - x, ly = L[1] - y, lz = L[2] - z;
    const dist = Math.hypot(lx, ly, lz);
    if (dist >= L[4]) continue;
    const f = 1 - dist / L[4];
    const nd = dist > 0.01 ? (nx * lx + ny * ly + nz * lz) / dist : 1;
    const s = L[5] * f * f * Math.max(0.28, nd * 0.75 + 0.25);
    r += L[3][0] * s; g += L[3][1] * s; b += L[3][2] * s;
  }
  out[0] = r; out[1] = g; out[2] = b;
  return out;
}

/**
 * The mood for things that move, at the camera: { sky, ground, key, keyDir, fog, near, far }.
 * Colours are [r, g, b]; the caller eases its two real lights and the fog toward these.
 */
const OUTDOOR = { sky: [0, 0, 0], ground: [0, 0, 0], key: [0, 0, 0], keyDir: SUN_DIR, fog: [0, 0, 0], near: 16, far: 120, indoor: false };

/** Set the clock: 0 morning, 1 afternoon, 2 evening. Whatever was baked has to be baked again (Builder.rebake). */
export function setTimeOfDay(act) {
  const n = Math.max(0, Math.min(TIMES.length - 1, act | 0)), t = TIMES[n];
  for (let i = 0; i < 3; i++) {
    SUN_DIR[i] = t.dir[i]; SUN[i] = t.sun[i]; SKY_AMB[i] = t.amb[i];
    OUTDOOR.sky[i] = t.mood.sky[i]; OUTDOOR.ground[i] = t.mood.ground[i]; OUTDOOR.key[i] = t.mood.key[i];
  }
  OUTDOOR.fog[0] = ((t.haze >> 16) & 255) / 255; OUTDOOR.fog[1] = ((t.haze >> 8) & 255) / 255; OUTDOOR.fog[2] = (t.haze & 255) / 255;
  OUTDOOR.near = t.near; OUTDOOR.far = t.far;
  Object.assign(NOW, { act: n, haze: t.haze, mid: t.mid, top: t.top, clouds: t.clouds, street: t.street, shadow: t.shadow });
  return NOW;
}
setTimeOfDay(0);
const moods = new Map();
export function moodAt(x, y, z) {
  const zn = zoneAt(x, y, z);
  if (!zn) return OUTDOOR;
  if (!moods.has(zn)) {
    // the room's lamps, averaged, become the key light for anyone standing in it
    let kr = 0, kg = 0, kb = 0, w = 0;
    for (const L of zn.lamps) { const s = L[5] * L[4]; kr += L[3][0] * s; kg += L[3][1] * s; kb += L[3][2] * s; w += s; }
    const k = w ? 0.4 / w : 0;
    moods.set(zn, {
      sky: zn.amb.map((c) => c * 1.45 + 0.06), ground: zn.amb.map((c) => c * 0.8),
      key: [kr * k, kg * k, kb * k], keyDir: norm([0.25, 1, 0.35]),
      fog: zn.fog, near: 7, far: 62, indoor: true,
    });
  }
  return moods.get(zn);
}
