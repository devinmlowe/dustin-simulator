import * as THREE from 'three';
import { Builder } from './builder.js';
import { M, flat, signMaterial, windowMaterial, imageTexture } from './tex.js';
import { ZONES as LIT, STREET } from './light.js';
import { carParts } from '../game/models.js';
import { G_WORLD } from '../engine/phys.js';
import { BILL } from '../data/marquee.js';
import { mulberry } from '../state.js';

// Coordinates: x = east, z = south, y = up, metres.
// The theatre fills x[-20,20] z[-30,20]; its front door faces Main Street (south).

export const SPAWN = { x: 1.4, y: 0.2, z: -28.6, yaw: Math.PI }; // in the shop, facing the stage

// Named rectangles [x0, z0, x1, z1] (+ optional floor height) used as NPC homes.
export const ZONES = {
  stage: { r: [-7, -18, 7, -9.5], y: 1 },
  house: { r: [-10.5, -5.6, 10.5, -3.9], y: 0 },
  wingR: { r: [8.6, -18.5, 11, -9.6], y: 1 },
  admin: { r: [13, 3.2, 19, 9], y: 0 },
  lobby: { r: [-9, 13, 12, 19], y: 0 },
  costume: { r: [13, -7, 19, 1], y: 0 },
  coffee: { r: [-5.5, 43.6, 1.5, 45.2], y: 0 },
  hardware: { r: [-15.6, 43.8, -12.4, 45.2], y: 0 },
  bar: { r: [10.5, 43.8, 19.5, 45.2], y: 0 },
  street: { r: [-24, 20.8, 30, 22.6], y: 0 },
  park: { r: [-50, -18, -27, 15], y: 0 },
  barFloor: { r: [9.5, 35.6, 20.5, 40.5], y: 0 },
  dock: { r: [-3, -36, 10, -31.6], y: 0 },
  coffeeFloor: { r: [-7, 35.6, 5, 40.5], y: 0 },
  greenroom: { r: [-19, 0, -13, 9], y: 0 },
};

// Places where nobody is allowed to be stupid at Dustin (rage drains faster).
export const QUIET = [
  { name: 'the booth', r: [-5.8, 10.2, 5.8, 13.8], yMin: 4 },
  { name: 'the bar', r: [8.2, 34.2, 23.8, 45.8], yMin: -1 },
  { name: 'the break spot', r: [-17, -37.5, -11, -31], yMin: -1 },
];

export const AREAS = [
  // first match wins; used for the location label and for music
  { name: 'Lighting Booth', r: [-6, 10, 6, 14], yMin: 4, song: 'theatre' },
  { name: 'Catwalk', r: [-12, -0.2, 12, 1.8], yMin: 5, song: 'theatre' },
  { name: 'Stage', r: [-12, -20, 12, -6.5], song: 'theatre' },
  { name: 'The House', r: [-12, -6.5, 12, 10], song: 'theatre' },
  { name: 'Lobby', r: [-20, 10, 20, 20], song: 'theatre' },
  { name: 'Green Room', r: [-20, -2, -12, 10], song: 'theatre' },
  { name: 'Dressing Room', r: [-20, -14, -12, -2], song: 'theatre' },
  { name: "Dustin's Office", r: [-20, -22, -12, -14], song: 'theatre' },
  { name: 'Prop Storage', r: [-20, -30, -12, -22], song: 'theatre' },
  { name: 'Box Office', r: [12, 2, 20, 10], song: 'theatre' },
  { name: 'Costume Shop', r: [12, -8, 20, 2], song: 'theatre' },
  { name: 'Dimmer Room', r: [12, -20, 20, -8], song: 'theatre' },
  { name: 'Scene Shop', r: [-12, -30, 20, -20], song: 'theatre' },
  { name: 'Nuts & Bolts Hardware', r: [-26, 34, -10, 46], song: 'town' },
  { name: 'Grounds For Dismissal', r: [-8, 34, 6, 46], song: 'town' },
  { name: 'The Dead Mic', r: [8, 34, 24, 46], song: 'bar' },
  { name: 'Loading Dock', r: [-22, -42, 22, -30], song: 'town' },
  { name: 'Parking Lot', r: [30, -28, 54, 16], song: 'town' },
  { name: 'Founders Park', r: [-54, -22, -24, 18], song: 'town' },
  { name: 'Main Street', r: [-70, 20, 70, 34], song: 'town' },
];

// r: where Dustin has to stand to be on it. out: how far the arrows hang off the middle of that, away from the wall.
// top / foot: where the ladder puts him down when he gets to that end, a step clear of it, so that
// he can look around before the ladder takes hold of him again.
export const LADDERS = [
  { r: [-12, 0.1, -10.9, 1.5], y0: 0, y1: 6.4, out: 0.2, top: [-9.7, 6.02, 0.8], foot: [-10.2, 0.06, 0.8] }, // house -> catwalk
  { r: [20.15, 0, 21, 1.2], y0: 0, y1: 5.1, out: 0.1, top: [18.9, 4.72, 0.6], foot: [21.6, 0.1, 0.6] }, // outside east wall -> roof
  { r: [-11.85, -15.45, -11.3, -14.55], y0: -2, y1: 1, out: 0.1, top: [-10.2, 1.05, -15], foot: [-10.6, -1.95, -15], quiet: true }, // under the stage -> the trap in the wing (no arrows)
];

export const WAKE = [
  { x: -7.5, y: 1.2, z: -35 }, // dumpster
  { x: 0, y: 9.6, z: 0 }, // roof
  { x: -38, y: 1.4, z: -2 }, // fountain
  { x: 5, y: 3.9, z: -35 }, // truck
  { x: 0, y: 1.3, z: -13 }, // centre stage
  { x: 2, y: 6.3, z: 0.8 }, // catwalk
  { x: 16, y: 0.3, z: 39, id: 'bar' }, // bar
];
// and one more, from THE THEORY's stage 3 (src/game/meltdown.js): under the stage, beside a monitor with nothing on it
export const WAKE_UNDER = { x: -9.9, y: -1.75, z: -14.4 };
// the room under the stage-right wing, and the trap in the deck over its ladder: [x0, z0, x1, z1]
export const UNDER = { r: [-11.85, -16.6, -8.75, -13.4], floor: -2, trap: [-11.85, -15.6, -10.65, -14.4] };

export const RAT_SPOTS = [
  [-19, 0.6, -29], [0, 5.0, 21.2], [-9.7, 0.6, -36.8], [22.6, 0.6, 45],
  [11, 6.6, 0.8], [-38, 1.5, -2], [-25, 0.6, 45.2],
];

export const POINTS = {
  stageCenter: { x: 0, y: 1, z: -12 },
  meeting: { x: -15.7, y: 0, z: 2.3 },
  breakSpot: { x: -14, y: 0, z: -34 },
  divaStart: { x: 0, y: 0, z: 15.5 },
  catBed: { x: -18.6, y: 0, z: -15.2 },
};

export function inRect(r, x, z) {
  return x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
}

export function buildWorld(scene, phys, assets) {
  const B = new Builder(scene, phys);
  B.plain = M.white;
  B.trim = M.trim;
  const fixtures = []; // { id, x, y, z, label, r }
  const lights = []; // glow meshes that flicker in a meltdown
  const F = 0.05; // interior floor height

  // ---------------------------------------------------------------- ground
  // (with a hole in it under the stage-right wing, where the room under the stage is: UNDER)
  const [ux0, uz0, ux1, uz1] = UNDER.r;
  B.box(M.grass, -70, -1, -60, ux0, 0, 70);
  B.box(M.grass, ux1, -1, -60, 70, 0, 70);
  B.box(M.grass, ux0, -1, -60, ux1, 0, uz0);
  B.box(M.grass, ux0, -1, uz1, ux1, 0, 70);
  B.box(M.asphalt, -70, -0.5, 23, 70, 0.02, 31); // Main Street
  B.box(M.asphalt, 22, -0.5, -46, 30, 0.02, 23); // side street
  B.box(M.asphalt, -22, -0.5, -42, 22, 0.02, -30.15); // alley / dock
  B.box(M.asphalt, 30, -0.5, -28, 54, 0.02, 16); // parking lot
  B.box(M.sidewalk, -30, -0.5, 20.15, 22, 0.08, 23);
  B.box(M.sidewalk, -30, -0.5, 31, 30, 0.08, 34);
  B.box(M.sidewalk, -24, -0.5, -30, -20.15, 0.08, 20.15);
  B.box(M.sidewalk, 20.15, -0.5, -30, 22, 0.08, 20.15);
  for (let x = -66; x < 68; x += 8) B.box(M.gold, x, 0.02, 26.9, x + 3, 0.035, 27.1, { ghost: true }); // lane dashes
  for (let z = -26; z < 16; z += 5) {
    B.box(M.white, 34, 0.02, z, 40, 0.035, z + 0.15, { ghost: true });
    B.box(M.white, 44, 0.02, z, 50, 0.035, z + 0.15, { ghost: true });
  }

  // world bounds (invisible)
  B.box(M.white, -60, -1, -47, 60, 30, -46, { invisible: true });
  B.box(M.white, -60, -1, 56, 60, 30, 57, { invisible: true });
  B.box(M.white, -59, -1, -47, -58, 30, 57, { invisible: true });
  B.box(M.white, 58, -1, -47, 59, 30, 57, { invisible: true });

  // the land beyond the edge of town: grass out to the haze, a hedge where the
  // world stops, and a ragged line of trees behind it
  for (const [x0, z0, x1, z1] of [[-230, -230, 230, -60], [-230, 70, 230, 230], [-230, -60, -70, 70], [70, -60, 230, 70]]) {
    B.box(M.grass, x0, -1, z0, x1, 0, z1, { ghost: true, tint: 0.94 });
  }
  const hedge = (x0, z0, x1, z1) => {
    B.box(M.hedge, x0, 0, z0, x1, 2.5, z1, { ghost: true });
    B.box(M.hedge, x0 - 0.12, 2.5, z0 - 0.12, x1 + 0.12, 2.75, z1 + 0.12, { ghost: true, tint: 1.25, fade: false });
  };
  hedge(-59.2, -47, 21.4, -46); hedge(30.6, -47, 59.2, -46); // north, with a gap where the side street leaves
  hedge(-59.2, 56, 59.2, 57);
  hedge(-59.2, -46, -58, 22.4); hedge(-59.2, 31.6, -58, 56);
  hedge(58, -46, 59.2, 22.4); hedge(58, 31.6, 59.2, 56);
  // where a road meets the edge of the world there is a barrier, and a sign with an excuse
  const barrier = (x, z, alongX, rot) => {
    for (let i = 0; i < 8; i++) {
      const a = -4 + i, tint = i % 2 ? [0.95, 0.95, 0.92] : [0.85, 0.2, 0.14];
      if (alongX) B.box(M.white, x + a, 0.7, z - 0.08, x + a + 1, 1.05, z + 0.08, { ghost: true, tint });
      else B.box(M.white, x - 0.08, 0.7, z + a, x + 0.08, 1.05, z + a + 1, { ghost: true, tint });
    }
    for (const a of [-3.6, 3.6]) {
      if (alongX) B.box(M.wood, x + a - 0.08, 0, z - 0.3, x + a + 0.08, 1.05, z + 0.3, { ghost: true, tint: 0.6 });
      else B.box(M.wood, x - 0.3, 0, z + a - 0.08, x + 0.3, 1.05, z + a + 0.08, { ghost: true, tint: 0.6 });
    }
    B.sign(signMaterial(['ROAD CLOSED', '(we ran out of town)'], { w: 256, h: 64, bg: '#e87a1a', fg: '#111', border: '#111', font: 'bold 26px Impact, "Arial Black", sans-serif' }), x + (alongX ? 0 : rot > 0 ? 0.12 : -0.12), 1.6, z + (alongX ? 0.12 : 0), 2.6, 0.65, rot);
  };
  barrier(-57.6, 27, false, Math.PI / 2);
  barrier(57.6, 27, false, -Math.PI / 2);
  barrier(26, -45.6, true, 0);
  const rb = mulberry(4242);
  for (let i = 0; i < 46; i++) {
    const side = i % 4, t = -72 + rb() * 144, off = 61 + rb() * 12;
    const [x, z] = side === 0 ? [t, off + 1] : side === 1 ? [t, -off + 9] : side === 2 ? [off, t] : [-off, t];
    if (Math.abs(z - 27) < 7 && Math.abs(x) > 50) continue; // not in the road
    tree(B, x, z, rb, rb() > 0.45 ? 'pine' : 'round', 1.15 + rb() * 0.6, false);
  }

  // =============================================================== THEATRE
  // floors
  B.box(M.carpet, -20, -0.5, 10, 20, F, 20); // lobby
  B.box(M.carpet, -12, -0.5, -8, 12, F, 10); // house
  B.box(M.concrete, -12, -0.5, -30, 20, F, -20); // scene shop
  B.box(M.wood, -20, -0.5, -30, -12, F, 10); // west rooms
  B.box(M.wood, 12, -0.5, -20, 20, F, 10); // east rooms
  // the stage, around the room under its stage-right wing, and the deck over that room, with the trap in it
  B.box(M.stage, ux1, 0, -20, 11.85, 1, -8);
  B.box(M.stage, -11.85, 0, -20, ux1, 1, uz0);
  B.box(M.stage, -11.85, 0, uz1, ux1, 1, -8);
  const [tx0, tz0, tx1, tz1] = UNDER.trap;
  B.box(M.stage, tx1, 0.9, uz0, ux1, 1, uz1, { flat: true });
  B.box(M.stage, ux0, 0.9, uz0, tx1, 1, tz0, { flat: true });
  B.box(M.stage, ux0, 0.9, tz1, tx1, 1, uz1, { flat: true });
  // under the stage: a floor, walls where the ground stops, a ladder up to the trap, a knee rail either side of it
  // on the deck, and a monitor that nobody has plugged in. It is dark down here (src/game/meltdown.js wakes him here)
  const uy = UNDER.floor;
  B.box(M.concrete, ux0, uy - 0.2, uz0, ux1, uy, uz1);
  B.box(M.black, ux0 - 0.2, uy - 0.2, uz0 - 0.2, ux0, 0, uz1 + 0.2);
  B.box(M.black, ux1, uy - 0.2, uz0 - 0.2, ux1 + 0.2, 0, uz1 + 0.2);
  B.box(M.black, ux0, uy - 0.2, uz0 - 0.2, ux1, 0, uz0);
  B.box(M.black, ux0, uy - 0.2, uz1, ux1, 0, uz1 + 0.2);
  ladder(B, -11.84, -15.4, -14.6, 1.7, uy);
  for (const z of [tz0, tz1]) B.box(M.metal, tx0, 1, z - 0.04, tx1, 1.45, z + 0.04, { tint: [1.7, 1.3, 0.22] });
  B.box(M.black, -9.25, uy, -14.9, -8.85, uy + 0.75, -14.1, { tint: 0.6 }); // a road case, and the monitor on it
  B.box(M.black, -9.15, uy + 0.75, -14.85, -8.95, uy + 1.3, -14.15, { tint: 0.5 });
  B.sign(signMaterial(['NO SIGNAL'], { w: 128, h: 96, bg: '#05070a', fg: '#7a8794', border: null, font: 'bold 22px "Courier New", monospace' }), -9.16, uy + 1.03, -14.5, 0.64, 0.48, -Math.PI / 2, 0.6);
  B.box(M.stage, -8, 0, -8, 8, 1, -6.5); // apron
  for (const s of [-1, 1]) {
    // steps house -> apron
    for (let i = 0; i < 3; i++) {
      const xa = s < 0 ? -8 : 6.6;
      B.box(M.wood, xa, 0, -6.5 + i * 0.4, xa + 1.4, 0.75 - i * 0.25, -6.1 + i * 0.4, { tint: 0.8 });
    }
  }

  // exterior shell
  B.wall(M.brick, 'x', 20, -20, 20, 0, 4.5, [{ a: -2, b: 2, h: 2.75, door: false }]);
  B.wall(M.brick, 'z', -20, -30, 20, 0, 4.5);
  B.wall(M.brick, 'z', 20, -20, 20, 0, 4.5);
  B.wall(M.brick, 'z', 20, -30, -20, 0, 6);
  B.wall(M.brick, 'x', -30, -20, -12, 0, 4.5);
  B.wall(M.brick, 'x', -30, -12, 20, 0, 6, [{ a: 2, b: 8, h: 4.5, door: false }]);

  // stone footing, pilasters, a cornice and a parapet: the difference between a building and a box
  const foot = { ghost: true, fade: false, tint: 0.92 };
  B.box(M.stone, -20.24, 0, 20.15, -2.1, 0.62, 20.24, foot); B.box(M.stone, 2.1, 0, 20.15, 20.24, 0.62, 20.24, foot);
  B.box(M.stone, -20.24, 0, -30.24, -20.15, 0.62, 20.24, foot); B.box(M.stone, 20.15, 0, -30.24, 20.24, 0.62, 20.24, foot);
  B.box(M.stone, -20.24, 0, -30.24, 1.9, 0.62, -30.15, foot); B.box(M.stone, 8.1, 0, -30.24, 20.24, 0.62, -30.15, foot);
  for (const x of [-19.7, -10.6, -2.7, 2.2, 10.1, 19.2]) B.box(M.stone, x, 0, 20.15, x + 0.5, 4.5, 20.3, { ghost: true, tint: 1.05 });
  const cap = { ghost: true, fade: false };
  B.box(M.trim, -20.3, 4.25, 20.15, 20.3, 4.5, 20.34, cap);
  B.box(M.trim, -20.34, 4.25, -30.3, -20.15, 4.5, 20.34, cap); B.box(M.trim, 20.15, 4.25, -20, 20.34, 4.5, 20.34, cap);
  B.box(M.brick, -20.15, 4.5, 19.85, 20.15, 5.0, 20.15, { ghost: true, fade: false }); // parapet over the entrance
  B.box(M.trim, -20.25, 5.0, 19.78, 20.25, 5.12, 20.25, cap);
  B.box(M.trim, -12.2, 8.75, 10.15, 12.2, 9.0, 10.3, cap); // the top of the auditorium wall
  B.box(M.trim, -12.2, 10.75, -8.3, 12.2, 11.0, -7.85, cap); // and of the fly tower
  // windows the rooms behind them do not actually have
  const sashLit = windowMaterial('sash', { lit: true, frame: '#e2d8c0' }), sash = windowMaterial('sash', { frame: '#d0c6ae', seed: 5 });
  for (const x of [-15.2, -6.6, 6.2, 14.8]) B.sign(sashLit, x, 2.35, 20.17, 1.7, 2.3, 0, 0.3);
  for (const z of [-26, -18, -10, -4, 4, 14]) B.sign(sash, -20.17, 2.5, z, 1.5, 2.0, -Math.PI / 2);
  for (const z of [-14.5, -5, 6, 15]) B.sign(sash, 20.17, 2.5, z, 1.5, 2.0, Math.PI / 2);
  for (const x of [-9, 9]) B.sign(sash, x, 6.7, 10.17, 1.4, 1.8, 0);

  // tall partitions between house/stage and the side rooms
  B.wall(M.black, 'z', -12, -20, -8, 0, 11, [{ a: -12, b: -10.8, y0: 1, h: 3.0 }]);
  B.wall(M.plaster, 'z', -12, -8, 10, 0, 9, [{ a: 3, b: 4.2, h: 2.05 }], { tint: [0.85, 0.7, 0.62] });
  B.wall(M.black, 'z', 12, -20, -8, 0, 11, [{ a: -12, b: -10.8, y0: 1, h: 3.0 }]);
  B.wall(M.plaster, 'z', 12, -8, 10, 0, 9, [{ a: -3, b: -1.8, h: 2.05 }], { tint: [0.85, 0.7, 0.62] });
  B.wall(M.plaster, 'z', -12, -30, -20, 0, 6, [{ a: -27, b: -25.8, h: 2.05 }]);

  // lobby / house wall, with the booth window above
  B.wall(M.plaster, 'x', 10, -12, 12, 0, 9, [
    { a: -7, b: -5, h: 2.6, door: false },
    { a: 5, b: 7, h: 2.6, door: false },
    { a: -5, b: 5, y0: 5.7, h: 7.2, door: false },
  ], { tint: [0.85, 0.7, 0.62] });
  B.wall(M.plaster, 'x', 10, -20, -12, 0, 4.5, [{ a: -17, b: -15.8, h: 2.05 }]);
  B.wall(M.plaster, 'x', 10, 12, 20, 0, 4.5, [{ a: 15.8, b: 17, h: 2.05 }]);

  // proscenium and upstage wall
  B.wall(M.plaster, 'x', -8, -12, 12, 0, 11, [{ a: -8, b: 8, y0: 1, h: 7, door: false }], { tint: [1, 0.86, 0.5] });
  B.wall(M.black, 'x', -20, -12, 12, 0, 11, [{ a: -3, b: 3, y0: 1, h: 5, door: false }]);
  B.ramp(M.wood, -3, -24, 3, -20.1, 0, 1, '+z', { tint: 0.75 });

  // west rooms: green room / dressing / office / storage
  for (const z of [-2, -14, -22]) B.wall(M.plaster, 'x', z, -20, -12, 0, 4.5, [{ a: -17, b: -15.8, h: 2.05 }]);
  // east rooms: box office / costume / dimmers
  for (const z of [2, -8]) B.wall(M.plaster, 'x', z, 12, 20, 0, 4.5, [{ a: 15.8, b: 17, h: 2.05 }]);
  B.wall(M.plaster, 'x', -20, 12, 20, 0, 6, [{ a: 15.8, b: 17, h: 2.05 }]);

  // steps up to the wings from the side rooms
  for (let i = 0; i < 4; i++) {
    const top = 1 - i * 0.25;
    const xa = -12.4 - i * 0.4;
    B.box(M.wood, xa, 0, -12.3, xa + (i === 0 ? 0.25 : 0.4), top, -10.5, { tint: 0.8 });
    const xb = 12.15 + (i === 0 ? 0 : 0.25 + (i - 1) * 0.4);
    B.box(M.wood, xb, 0, -12.3, xb + (i === 0 ? 0.25 : 0.4), top, -10.5, { tint: 0.8 });
  }

  // roofs and ceilings
  B.box(M.roof, -20, 4.5, -30, -12, 4.7, 10);
  B.box(M.roof, 12, 4.5, -20, 20, 4.7, 10);
  B.box(M.ceiling, -20, 4.5, 10, 7, 4.7, 20);
  B.box(M.ceiling, 14.5, 4.5, 10, 20, 4.7, 20);
  B.box(M.ceiling, 7, 4.5, 12, 14.5, 4.7, 20);
  B.box(M.roof, -12, 9, -8, 12, 9.2, 10);
  B.box(M.roof, -12, 11, -20, 12, 11.2, -8);
  B.box(M.roof, -12, 6, -30, 20, 6.2, -20);

  // booth + stairwell (upstairs, behind the house)
  B.ramp(M.wood, 7, 10.2, 14.5, 11.8, 0, 4.7, '-x', { tint: 0.85 });
  B.wall(M.plaster, 'x', 14, -6, 6, 4.7, 7.7);
  B.wall(M.plaster, 'z', -6, 10, 14, 4.7, 7.7);
  B.wall(M.plaster, 'z', 6, 10, 14, 4.7, 7.7, [{ a: 10.5, b: 11.7, y0: 4.7, h: 6.7 }]);
  B.wall(M.plaster, 'x', 12, 6, 15, 4.7, 7.7);
  B.wall(M.plaster, 'z', 15, 10, 12, 4.7, 7.7);
  B.wall(M.plaster, 'x', 10, 12, 15, 4.7, 7.7);
  B.box(M.roof, -6, 7.7, 10, 6, 7.9, 14);
  B.box(M.roof, 6, 7.7, 10, 15.15, 7.9, 12.15);
  // booth furniture: the light board
  B.box(M.wood, -4, 4.7, 10.3, 4, 5.55, 11.2, { tint: 0.6 });
  B.box(M.metal, -1.2, 5.55, 10.4, 1.2, 5.7, 11.1, { ghost: true, tint: 0.5 });
  B.box(M.case, 3, 4.7, 12.6, 4.2, 5.5, 13.6);

  // seats
  for (let row = 0; row < 8; row++) {
    const z = -2.5 + row * 1.5;
    for (const [xa, xb] of [[-9.6, -1.2], [1.2, 9.6]]) {
      B.box(M.seat, xa, 0, z, xb, 0.5, z + 0.55);
      B.box(M.seat, xa, 0, z + 0.55, xb, 1.05, z + 0.72, { tint: 0.85 });
    }
  }

  // catwalk over the house, with a ladder on the west wall
  B.box(M.metal, -10.9, 5.85, 0, 11.85, 6, 1.6, { tint: 0.7 });
  B.box(M.metal, -10.9, 6, -0.06, 11.85, 6.95, 0, { tint: 0.55 });
  B.box(M.metal, -10.9, 6, 1.6, 11.85, 6.95, 1.66, { tint: 0.55 });
  ladder(B, -11.8, 0.35, 1.25, 6.6);
  ladder(B, 20.37, 0.18, 1.02, 5.45); // and the one up the outside of the east wall, to the roof
  // a duct at exactly forehead height, because of course
  B.box(M.metal, -0.4, 7.72, -0.3, 0.4, 8.3, 1.9, { ghost: true, tint: 0.8 });
  B.doors.push({ x0: -0.7, x1: 0.7, z0: 0, z1: 1.6, y: 6 });
  // front-of-house lights hanging off the catwalk rail
  for (const x of [-8, -5, -2, 2, 5, 8]) {
    B.box(M.black, x - 0.2, 5.25, -0.55, x + 0.2, 5.75, -0.05, { ghost: true });
    B.box(M.black, x - 0.03, 5.75, -0.3, x + 0.03, 6.0, -0.24, { ghost: true });
  }
  fixtures.push({ id: 'focus', x: 5, y: 6.6, z: 0.1, label: 'Focus the light', r: 1.8 });

  // the roof. Nobody is allowed up here, so somebody has made it comfortable.
  // East roof (off the outside ladder): the air handler, and where somebody eats lunch.
  B.box(M.metal, 14.8, 4.7, -6.2, 17.2, 5.75, -4.2, { tint: [0.62, 0.66, 0.7] });
  B.box(M.metal, 14.7, 5.75, -6.3, 17.3, 5.83, -4.1, { ghost: true, tint: 0.45 });
  B.geo(M.metal, new THREE.CylinderGeometry(0.62, 0.62, 0.16, 10).translate(16, 5.9, -5.2), 0.3);
  for (let i = 0; i < 5; i++) B.box(M.black, 14.95 + i * 0.44, 4.95, -4.2, 15.2 + i * 0.44, 5.5, -4.16, { ghost: true }); // louvres
  B.box(M.metal, 17.2, 4.7, -5.5, 19.95, 4.86, -5.3, { ghost: true, tint: 0.5 }); // the duct it feeds, heading for the edge
  fixtures.push({ id: 'hvac', x: 16, y: 5.3, z: -4.0, label: 'Kick the air handler', r: 1.9, quiet: true });
  B.box(M.white, 17.6, 4.7, 3.2, 18.3, 5.02, 3.9, { tint: [0.85, 0.2, 0.16] }); // a cooler
  B.box(M.white, 17.56, 5.02, 3.16, 18.34, 5.1, 3.94, { ghost: true, tint: 0.95 });
  for (let i = 0; i < 4; i++) B.box(M.white, 16.2 + i * 0.16, 4.98, 3.1, 16.34 + i * 0.16, 5.02, 3.9, { ghost: true, tint: i % 2 ? [0.95, 0.95, 0.9] : [0.2, 0.55, 0.75] }); // lawn chair
  for (let i = 0; i < 4; i++) B.box(M.white, 16.06, 5.02 + i * 0.16, 3.1, 16.12, 5.16 + i * 0.16, 3.9, { ghost: true, tint: i % 2 ? [0.95, 0.95, 0.9] : [0.2, 0.55, 0.75] });
  for (const z of [3.12, 3.84]) { B.box(M.metal, 16.1, 4.7, z, 16.14, 5.66, z + 0.04, { ghost: true, tint: 0.8 }); B.box(M.metal, 16.8, 4.7, z, 16.84, 5.0, z + 0.04, { ghost: true, tint: 0.8 }); }
  B.box(M.wood, 16.1, 4.7, 3.1, 16.84, 4.98, 3.9, { invisible: true });
  // a ramp of scrap ply up to the shop roof, which looks down on the loading dock
  B.ramp(M.wood, 15, -20, 16.6, -17, 4.7, 6.2, '-z', { tint: 0.7 });
  for (const x of [-9.3, -5.7]) B.box(M.wood, x, 6.2, -29.72, x + 0.1, 7.3, -29.62, { ghost: true, tint: 0.5 });
  B.box(M.wood, -9.4, 6.62, -29.74, -5.5, 7.34, -29.66, { ghost: true, tint: 0.5 });
  B.sign(signMaterial(['DO NOT THROW THINGS', 'OFF THE ROOF. (KYLE.)'], { w: 256, h: 64, bg: '#f4f0e0', fg: '#b01020', border: '#333', font: 'bold 24px Impact, "Arial Black", sans-serif' }), -7.45, 6.98, -29.64, 3.7, 0.66, 0, 0.25);

  // electrics over the stage
  for (const z of [-10, -13.5, -17]) {
    B.box(M.metal, -9.5, 7.6, z - 0.04, 9.5, 7.68, z + 0.04, { ghost: true, tint: 0.5 });
    for (let x = -8; x <= 8; x += 2.3) B.box(M.black, x - 0.2, 7.05, z - 0.2, x + 0.2, 7.6, z + 0.2, { ghost: true });
  }
  // main curtain, bunched open; scenery upstage
  B.box(M.curtain, -8, 1, -8.75, -6.3, 7, -8.3);
  B.box(M.curtain, 6.3, 1, -8.75, 8, 7, -8.3);
  B.box(M.curtain, -8, 6.2, -8.8, 8, 7.4, -8.25, { ghost: true, tint: 0.8 });
  B.box(M.brick2, -6.5, 1, -18.3, -2.5, 4.6, -18.15, { tint: 0.9 });
  B.box(M.plaster, 2.5, 1, -18.3, 6.5, 4.2, -18.15, { tint: [0.7, 0.85, 1] });
  B.box(M.wood, -2, 1, -17.6, 2, 1.32, -15.6, { tint: 0.7 });
  B.box(M.black, -11.6, 1, -9.5, -10.6, 3, -9.3); // wing masking
  B.box(M.black, 10.6, 1, -9.5, 11.6, 3, -9.3);
  // stage manager's desk (stage left: the east side, an actor's left) and the cable pile (stage right)
  B.box(M.wood, 9.8, 1, -19.4, 11.4, 1.9, -18.8, { tint: 0.5 });
  B.box(M.glow, 10.2, 1.9, -19.3, 10.5, 2.0, -19.1, { ghost: true });
  B.sign(signMaterial(['STAGE MANAGER', 'places are called here'], { w: 256, h: 64, bg: '#111', fg: '#ffd84a', border: '#ffd84a', font: 'bold 24px Arial, sans-serif' }), 10.6, 2.75, -19.83, 1.9, 0.5, 0, 0.3);
  // a lectern beside it, with the report on it. Nobody has ever turned past page one.
  B.box(M.black, 8.45, 1, -19.35, 8.75, 1.78, -19.05);
  B.box(M.black, 8.25, 1.78, -19.45, 8.95, 1.84, -18.95, { ghost: true });
  B.box(M.white, 8.35, 1.84, -19.4, 8.85, 1.93, -19.0, { ghost: true, tint: [0.9, 0.88, 0.8] });
  fixtures.push({ id: 'report', x: 8.6, y: 1.9, z: -18.95, label: "Marge's report", r: 1.5, quiet: true });
  fixtures.push({ id: 'smdesk', x: 10.6, y: 1.9, z: -18.6, label: 'Call places (finish the day)', tag: 'CALL PLACES', r: 1.9 });
  // somebody (Kyle) left every cable in the building in one heap
  const coil = (x, z, r, tilt, turn, tint, y = 1.07) => B.geo(M.black, new THREE.TorusGeometry(r, 0.045, 5, 11).rotateX(Math.PI / 2 + tilt).rotateY(turn).translate(x, y, z), tint);
  coil(-9.9, -17.5, 0.42, 0.1, 0, 0.5); coil(-9.5, -17.2, 0.34, -0.22, 1, 0.42); coil(-9.2, -17.8, 0.38, 0.3, 2, 0.55);
  coil(-9.7, -17.9, 0.3, 0.5, 3, [1.5, 0.55, 0.12], 1.16); coil(-9.45, -17.5, 0.36, -0.4, 4, 0.48, 1.2); coil(-10.1, -17.1, 0.26, 0.2, 5, [1.4, 1.2, 0.2], 1.1);
  coil(-9.75, -17.4, 0.3, 0.9, 1.4, 0.5, 1.32); coil(-9.1, -17.3, 0.22, 1.2, 0.3, [1.5, 0.55, 0.12], 1.26);
  B.box(M.case, -11.3, 1, -18.3, -10.5, 1.6, -17.2, { tint: 0.9 });
  B.sign(signMaterial(['CABLE: OVER, UNDER.', 'NOT ROUND YOUR ELBOW, KYLE.'], { w: 256, h: 64, bg: '#e8d020', fg: '#111', border: '#111', font: 'bold 22px Impact, "Arial Black", sans-serif' }), -11.83, 2.7, -17.5, 2.4, 0.6, Math.PI / 2, 0.3);
  fixtures.push({ id: 'cable', x: -9.6, y: 1.2, z: -17.5, label: 'Coil the cable', r: 1.9 });

  // lobby
  B.box(M.wood, -14, F, 11.2, -9, 1.1, 12.2, { tint: 0.7 }); // concessions
  B.box(M.glass, -13.5, 1.1, 11.4, -12.3, 1.9, 12.0); // the popcorn machine ("slot machine")
  B.box(M.gold, -13.4, 1.25, 11.45, -12.4, 1.6, 11.95, { ghost: true });
  B.box(M.seat, 9, F, 18.6, 13, 0.5, 19.5); // bench
  B.box(M.wood, 17.5, F, 11, 19.6, 1.1, 14, { tint: 0.6 }); // box office counter
  B.box(M.metal, 17.6, 1.1, 12.2, 18.1, 1.22, 12.8, { ghost: true, tint: 0.8 }); // the drawer of comps, on the counter because nobody uses it
  fixtures.push({ id: 'comps', x: 17.7, y: 1.2, z: 12.5, label: 'Box office', r: 1.7, quiet: true });

  // green room
  B.box(M.seat, -19.6, F, 4.8, -18.4, 0.5, 8.2, { tint: [0.5, 0.7, 0.5] });
  B.box(M.seat, -19.8, F, 4.8, -19.5, 1.0, 8.2, { tint: [0.4, 0.6, 0.4] });
  B.box(M.wood, -17.2, 0.72, 1.0, -14.2, 0.82, 3.6, { tint: 0.75 }); // meeting table
  for (const [x, z] of [[-17.1, 1.1], [-14.4, 1.1], [-17.1, 3.4], [-14.4, 3.4]]) B.box(M.wood, x, F, z, x + 0.1, 0.72, z + 0.1, { ghost: true, tint: 0.5 });
  fixtures.push({ id: 'meeting', x: -15.7, y: 0.9, z: 2.3, label: 'Attend production meeting', tag: 'PRODUCTION MEETING', r: 2.1 });
  B.box(M.wood, -19.7, F, -1.6, -16.8, 0.95, -0.9, { tint: 0.65 });
  B.box(M.black, -19.4, 0.95, -1.5, -19.0, 1.35, -1.1); // coffee maker (empty)
  arcade(B, fixtures, 'arcade1', -12.7, F, 8, -1);

  // dressing room: counter, bulbs; the mirror itself is added by the game
  B.box(M.wood, -19.85, F, -11, -19.2, 0.85, -5, { tint: 0.7 });
  for (let z = -10.6; z <= -5.3; z += 0.75) B.box(M.glow, -19.82, 2.78, z, -19.72, 2.9, z + 0.12, { ghost: true });
  B.box(M.metal, -13.2, 1.7, -8.5, -13.1, 1.76, -3.5, { ghost: true }); // costume rail
  for (let i = 0; i < 9; i++) {
    const z = -8.3 + i * 0.52;
    B.box(M.white, -13.5, 0.5, z, -12.9, 1.7, z + 0.36, { ghost: true, tint: [[0.9, 0.2, 0.3], [0.2, 0.5, 0.9], [0.9, 0.8, 0.2], [0.3, 0.8, 0.4], [0.7, 0.3, 0.8]][i % 5] });
  }

  // Dustin's office
  B.box(M.wood, -19.3, F, -19.2, -17, 0.8, -18, { tint: 0.6 });
  B.box(M.black, -18.5, 0.8, -18.9, -17.8, 1.35, -18.75);
  B.box(M.metal, -13.3, F, -21.7, -12.3, 1.5, -20.9, { tint: [0.5, 0.56, 0.5] }); // filing cabinet
  for (const y of [0.2, 0.65, 1.1]) {
    B.box(M.metal, -13.2, y, -20.9, -12.4, y + 0.36, -20.87, { ghost: true, tint: [0.62, 0.68, 0.6] });
    B.box(M.metal, -12.95, y + 0.2, -20.87, -12.65, y + 0.25, -20.84, { ghost: true, tint: 1.3 });
  }
  B.box(M.seat, -19.4, F, -15.8, -17.9, 0.22, -14.6, { ghost: true, tint: [0.5, 0.5, 0.9] }); // cat bed
  fixtures.push({ id: 'email', x: -18.1, y: 1.1, z: -18.4, label: 'Check email', tag: 'EMAIL', r: 1.9 });
  fixtures.push({ id: 'files', x: -12.8, y: 1.0, z: -20.7, label: 'Filing cabinet', r: 1.6, quiet: true });
  // his keyboard, and the big red key on it; and the sign on the outside of his door (src/game/office.js)
  B.box(M.black, -17.7, 0.8, -18.55, -17.15, 0.83, -18.3, { ghost: true, tint: 1.6 });
  B.box(M.white, -17.36, 0.83, -18.5, -17.2, 0.88, -18.35, { ghost: true, tint: [1, 0.12, 0.1] });
  fixtures.push({ id: 'archive', x: -17.28, y: 0.9, z: -18.42, label: 'Archive everything', r: 1.3, quiet: true });
  fixtures.push({ id: 'ooo', x: -15.35, y: 1.55, z: -13.8, label: 'Hang the sign: OUT', r: 1.4, quiet: true });

  // prop storage
  B.box(M.shelf, -19.85, F, -29.7, -19.2, 2.6, -22.4);
  B.box(M.shelf, -14.5, F, -29.85, -12.4, 2.6, -29.3);
  B.box(M.case, -18.4, F, -24, -17.2, 0.9, -22.8);
  B.box(M.wood, -16.2, F, -29, -15.2, 0.7, -28, { tint: 0.5 });
  // the fog machine, on the crate. Somebody has given it something to drink.
  B.box(M.black, -16.05, 0.7, -28.8, -15.35, 1.02, -28.25, { ghost: true });
  B.box(M.metal, -15.35, 0.8, -28.6, -15.18, 0.92, -28.45, { ghost: true, tint: 0.7 }); // the nozzle
  B.box(M.metal, -15.95, 1.02, -28.7, -15.75, 1.1, -28.5, { ghost: true, tint: 1.2 }); // the filler cap, off
  B.box(M.white, -15.6, 1.02, -28.72, -15.47, 1.24, -28.6, { ghost: true, tint: [0.75, 0.85, 0.3] }); // a juice box
  fixtures.push({ id: 'fog', x: -15.7, y: 1.05, z: -28.2, label: 'Look at the fog machine', r: 1.8, quiet: true });

  // box office / admin
  B.box(M.wood, 13.2, F, 5, 15.4, 0.8, 6.2, { tint: 0.6 });
  B.box(M.metal, 19, F, 3, 19.8, 1.6, 4.4, { tint: 0.7 });
  B.box(M.metal, 19, F, 4.6, 19.8, 1.6, 6);

  // costume shop
  B.box(M.wood, 12.4, F, -6.5, 13.4, 0.85, -3.5, { tint: 0.7 });
  B.box(M.metal, 19.3, 1.7, -7.4, 19.4, 1.76, 1.4, { ghost: true });
  for (let i = 0; i < 14; i++) {
    const z = -7.2 + i * 0.6;
    B.box(M.white, 19.0, 0.4, z, 19.7, 1.7, z + 0.42, { ghost: true, tint: [[0.8, 0.3, 0.6], [0.9, 0.6, 0.1], [0.2, 0.7, 0.7], [0.9, 0.9, 0.9], [0.5, 0.2, 0.2], [0.3, 0.3, 0.8]][i % 6] });
  }

  // dimmer room
  for (let z = -19; z < -9; z += 2.2) {
    B.box(M.metal, 18.6, F, z, 19.8, 2.1, z + 1.8, { tint: 0.45 });
    for (let y = 0.4; y < 2; y += 0.4) B.box(M.glowRed, 18.56, y, z + 0.3, 18.6, y + 0.06, z + 0.4, { ghost: true });
  }
  B.box(M.case, 12.6, F, -19.6, 14.2, 0.9, -18.4);
  B.box(M.white, 18.5, 1.25, -14.95, 18.6, 1.55, -14.75, { ghost: true }); // the work-light switch, on the end of a rack
  fixtures.push({ id: 'worklights', x: 18.5, y: 1.4, z: -14.8, label: 'Work lights', r: 1.5, quiet: true });

  // scene shop
  B.box(M.metal, 15, F, -26, 17, 0.9, -24.6, { tint: 0.8 }); // table saw
  B.box(M.wood, 15.9, 0.9, -25.5, 16.1, 1.25, -25.1, { ghost: true, tint: 0.4 });
  B.box(M.wood, 10, F, -29.7, 19.5, 0.5, -28.9); // lumber
  B.box(M.wood, 10, 0.9, -29.7, 19.5, 1.3, -28.9, { tint: 0.9 });
  B.box(M.wood, 10, 1.7, -29.7, 19.5, 2.0, -28.9, { tint: 0.8 });
  B.box(M.brick2, -11.6, F, -29.6, -11.4, 3.6, -26.4, { tint: 0.9 }); // flats, leaning
  B.box(M.plaster, -11.2, F, -29.6, -11.0, 3.2, -27, { tint: [0.6, 0.8, 0.6] });
  B.box(M.wood, -8, F, -22.2, -5, 0.85, -21.2, { tint: 0.7 }); // workbench
  B.box(M.shelf, 19.2, F, -23.8, 19.85, 2.4, -20.4);

  // every lamp that lights a room hangs somewhere you can see it
  for (const zn of LIT) for (const L of zn.lamps) {
    if (L[6] === false) continue;
    const [x, y, z, col] = L, c = col.map((v) => Math.min(1.5, v * 1.35));
    if (y > 3.3) {
      B.box(M.metal, x - 0.02, y + 0.1, z - 0.02, x + 0.02, zn.y[1] - 0.2, z + 0.02, { ghost: true, tint: 0.3, fade: false });
      B.geo(M.metal, new THREE.ConeGeometry(0.34, 0.24, 8, 1, true).translate(x, y + 0.14, z), 0.35);
      B.glow(new THREE.SphereGeometry(0.15, 6, 4).translate(x, y, z), c);
    } else {
      B.glow(new THREE.OctahedronGeometry(0.17).scale(0.8, 1.25, 0.8).translate(x, y, z), c);
      B.box(M.metal, x - 0.06, y - 0.3, z - 0.06, x + 0.06, y - 0.2, z + 0.06, { ghost: true, tint: 0.3, fade: false });
    }
  }

  // theatre signage
  B.box(M.black, -5, 3.0, 20.15, 5, 4.4, 22.3); // marquee
  for (let x = -4.8; x <= 4.81; x += 0.6) {
    B.glow(new THREE.SphereGeometry(0.07, 5, 3).translate(x, 2.97, 22.2), [1.3, 1.1, 0.6]);
    B.glow(new THREE.SphereGeometry(0.07, 5, 3).translate(x, 4.43, 22.2), [1.3, 1.1, 0.6]);
  }
  for (let z = 20.5; z < 22.2; z += 0.6) for (const x of [-4.92, 4.92]) B.glow(new THREE.SphereGeometry(0.07, 5, 3).translate(x, 2.97, z), [1.3, 1.1, 0.6]);
  B.box(M.trim, -5.06, 2.94, 20.15, 5.06, 3.02, 22.36, { ghost: true, fade: false, tint: [0.75, 0.2, 0.2] });
  B.box(M.trim, -5.06, 4.38, 20.15, 5.06, 4.46, 22.36, { ghost: true, fade: false, tint: [0.75, 0.2, 0.2] });
  // what it says can change in the course of a day (src/game/casino.js)
  const billOpts = { w: 512, h: 96, bg: '#f4f0e0', fg: '#b01020', border: '#e8b020', font: 'bold 30px Impact, "Arial Black", sans-serif' };
  const marquee = B.sign(signMaterial(BILL.lines, billOpts), 0, 3.7, 22.32, 9.6, 1.2);
  marquee.userData.opts = billOpts;
  B.signs[B.signs.length - 1].night = 1; // lit, after dark
  B.sign(signMaterial('PLIMPTON CIVIC PLAYHOUSE', { w: 512, h: 64, bg: '#2a1018', fg: '#ffd84a', font: 'bold 40px Georgia, serif' }), 0, 6.35, 14.2, 11.4, 1.5, 0, 0.25);
  B.sign(signMaterial(['LOADING DOCK', 'NO PARKING. KYLE.'], { w: 256, h: 64, bg: '#e8d020', fg: '#111', border: '#111', font: 'bold 24px Impact, "Arial Black", sans-serif' }), -3, 3.4, -30.17, 4, 1, Math.PI);
  B.sign(signMaterial(['TECHNICAL DIRECTOR', 'please knock (do not knock)'], { w: 256, h: 64, bg: '#33302a', fg: '#eee', border: '#888', font: 'bold 22px Arial, sans-serif' }), -14.6, 2.6, -13.83, 1.8, 0.45);
  B.sign(signMaterial(['DAYS SINCE LAST', 'STUPID QUESTION:  0'], { w: 256, h: 96, bg: '#f4f0e0', fg: '#b01020', border: '#333', font: 'bold 26px Impact, "Arial Black", sans-serif' }), -19.83, 2.4, -16.5, 2.2, 0.9, Math.PI / 2);
  B.sign(signMaterial('CONCESSIONS: 1 (ONE) KIND OF COOKIE', { w: 256, h: 48, bg: '#2a1018', fg: '#ffd84a', font: 'bold 20px Arial, sans-serif' }), -11.5, 2.6, 10.17, 4.4, 0.8);
  B.sign(signMaterial('QUIET PLEASE (THIS MEANS YOU, KYLE)', { w: 256, h: 48, bg: '#111', fg: '#f33', border: '#f33', font: 'bold 18px Arial, sans-serif' }), 6.17, 7.1, 11.1, 1.3, 0.3, Math.PI / 2);
  if (assets.markImg) {
    const poster = new THREE.MeshBasicMaterial({ map: imageTexture(assets.markImg, 128, 128, '#f4efe6') });
    B.sign(poster, 15, 2.4, 19.83, 1.6, 1.6, Math.PI);
    B.sign(poster, -6, 2.6, -29.83, 1.4, 1.4, 0);
    B.sign(poster, -11.2, 2.3, 33.83, 1.2, 1.2, Math.PI);
    B.sign(signMaterial(['a ' + assets.brand, 'production'], { w: 256, h: 64, bg: '#f4efe6', fg: '#1d1d26', border: '#1d1d26', font: 'bold 26px "Trebuchet MS", Verdana, sans-serif' }), 15, 1.3, 19.83, 1.6, 0.4, Math.PI);
  }

  // ================================================================== TOWN
  shop(B, { x0: -26, x1: -10, door: [-19, -17.8], floor: M.wood, wall: M.brick2, tint: [0.9, 1, 0.9], sign: 'NUTS & BOLTS HARDWARE', signBg: '#1a5a2a', awning: [0.25, 0.6, 0.32], roof: [0.75, 0.8, 0.85], seed: 11 });
  shop(B, { x0: -8, x1: 6, door: [-2, -0.8], floor: M.tile, wall: M.brick, tint: [1, 0.95, 0.85], sign: 'GROUNDS FOR DISMISSAL', signBg: '#5a3a1a', sub: 'coffee, technically', awning: [0.85, 0.5, 0.2], roof: [1.1, 0.72, 0.6], seed: 12, lit: true });
  shop(B, { x0: 8, x1: 24, door: [15, 16.2], floor: M.wood, wall: M.brick, tint: [0.7, 0.6, 0.6], sign: 'THE DEAD MIC', signBg: '#101018', sub: 'bar  ·  quiet  ·  no notes', awning: [0.42, 0.2, 0.5], roof: [0.7, 0.68, 0.74], wallTint: [0.72, 0.68, 0.74], seed: 13, lit: true });
  const S = 0.08;
  // hardware store
  B.box(M.wood, -16, S, 42, -12, 1.05, 43, { tint: 0.7 });
  B.box(M.shelf, -25.85, S, 36, -25.2, 2.4, 45.6);
  B.box(M.shelf, -23, S, 37.5, -22.4, 2.0, 43.5);
  B.box(M.shelf, -21, S, 37.5, -20.4, 2.0, 43.5);
  B.box(M.shelf, -11.0, S, 36, -10.3, 2.4, 41);
  B.sign(signMaterial(['GAFF TAPE', '(it is duct tape) (it is not)'], { w: 256, h: 64, bg: '#e8d020', fg: '#111', border: '#111', font: 'bold 24px Impact, "Arial Black", sans-serif' }), -24.4, 2.9, 45.83, 2.2, 0.55, Math.PI);
  B.box(M.wood, -25, S, 44.2, -23.8, 0.8, 45.4, { tint: 0.55 });
  // coffee shop
  B.box(M.wood, -6, S, 41.6, 2, 1.05, 42.6, { tint: 0.6 });
  B.box(M.metal, -5.4, 1.05, 41.8, -4.6, 1.6, 42.4, { tint: 0.5 });
  B.box(M.glass, -1, 1.05, 41.7, 1.4, 1.5, 42.5);
  for (const [x, z] of [[-5.5, 37], [-2, 38.5], [3.5, 37]]) B.box(M.wood, x - 0.45, S, z - 0.45, x + 0.45, 0.78, z + 0.45, { tint: 0.8 });
  B.sign(signMaterial(['TODAY: OAT MIST', 'ALSO: COFFEE (OUT)'], { w: 256, h: 96, bg: '#1c1c20', fg: '#f4f0e0', border: '#8a6a3a', font: 'bold 24px "Trebuchet MS", sans-serif' }), -2, 2.9, 45.83, 2.6, 1, Math.PI);
  // bar
  B.box(M.wood, 10, S, 42, 20, 1.1, 43, { tint: 0.45 });
  B.box(M.shelf, 10, S, 45.4, 20, 2.6, 45.85, { tint: 0.8 });
  for (let x = 11; x <= 19; x += 2) B.box(M.metal, x - 0.2, S, 41.2, x + 0.2, 0.75, 41.6, { tint: 0.5 });
  for (const [x, z] of [[10.5, 37], [13.5, 38.5], [19, 36.5]]) B.box(M.wood, x - 0.5, S, z - 0.5, x + 0.5, 0.78, z + 0.5, { tint: 0.5 });
  arcade(B, fixtures, 'arcade2', 23.2, S, 38, -1);
  // the jukebox, in the corner by the end of the bar. Nobody has put a coin in it since the bar opened. It is still lit.
  B.box(M.wood, 8.1, S, 43.7, 8.8, 1.45, 44.75, { tint: [0.55, 0.3, 0.3] });
  B.geo(M.wood, new THREE.CylinderGeometry(0.525, 0.525, 0.7, 10).rotateZ(Math.PI / 2).scale(1, 0.45, 1).translate(8.45, 1.45, 44.225), [0.55, 0.3, 0.3]);
  B.glow(new THREE.PlaneGeometry(0.75, 0.5).rotateY(Math.PI / 2).translate(8.81, 1.05, 44.225), [1.4, 1.0, 0.5]);
  B.glow(new THREE.PlaneGeometry(0.85, 0.12).rotateY(Math.PI / 2).translate(8.81, 0.55, 44.225), [1.4, 0.45, 0.9]);
  raulkBoard(B, fixtures, 'raulk1', 13.5, 0.78, 38.5, 'Lou');
  B.sign(signMaterial(['NO DIRECTORS', 'NO NOTES', 'NO KYLE'], { w: 128, h: 128, bg: '#101018', fg: '#f33', border: '#f33', font: 'bold 22px Impact, "Arial Black", sans-serif' }), 8.17, 2.6, 40, 1.4, 1.4, Math.PI / 2);

  // park
  B.box(M.sidewalk, -52, -0.5, -3, -24, 0.04, -1);
  B.box(M.sidewalk, -39, -0.5, -20, -37, 0.04, 16);
  const fg = new THREE.CylinderGeometry(3.2, 3.4, 0.7, 10);
  fg.translate(-38, 0.35, -2);
  B.geo(M.stone, fg, 1);
  const wg = new THREE.CylinderGeometry(2.8, 2.8, 0.1, 10);
  wg.translate(-38, 0.68, -2);
  B.geo(M.water, wg);
  phys.world.createCollider(phys.R.ColliderDesc.cylinder(0.35, 3.3).setTranslation(-38, 0.35, -2).setCollisionGroups(G_WORLD));
  B.geo(M.stone, new THREE.CylinderGeometry(0.34, 0.5, 1.0, 8).translate(-38, 1.2, -2), 1);
  B.geo(M.stone, new THREE.CylinderGeometry(0.95, 0.3, 0.28, 8).translate(-38, 1.82, -2), 1.05);
  B.geo(M.water, new THREE.CylinderGeometry(0.82, 0.82, 0.04, 8).translate(-38, 1.95, -2), 1.1);
  B.box(M.stone, -38.8, 0, 9.2, -37.2, 1.0, 10.8, { fade: false }); // statue pedestal
  B.box(M.stone, -39, 0, 9, -37, 0.22, 11, { ghost: true, fade: false, tint: 0.9 });
  B.box(M.concrete, -36.3, 0, 11.4, -35.3, 0.74, 12.4, { tint: 0.9 }); // stone games table
  raulkBoard(B, fixtures, 'raulk2', -35.8, 0.74, 11.9, 'the Founder');
  B.sign(signMaterial(['OUR FOUNDER', 'he also had questions'], { w: 256, h: 64, bg: '#6a6a6a', fg: '#eee', border: null, font: 'bold 22px Georgia, serif' }), -38, 0.55, 10.82, 1.4, 0.4);
  const rt = mulberry(99);
  const trees = [[-48, -14, 'round'], [-44, 6, 'round'], [-30, -12, 'pine'], [-28, 8, 'round'], [-50, 12, 'pine'], [-33, 14, 'round'], [-46, -6, 'pine'], [-27, -19, 'round'], [36, 20, 'round'], [-28, 30, 'pine'], [28, 32.5, 'round'], [-34, -24, 'pine'], [-52, -1.5, 'round'], [-42, 16, 'pine']];
  for (const [x, z, kind] of trees) tree(B, x, z, rt, kind, 1, true);
  for (const [x, z, alongX] of [[-41, 0.2, true], [-35, -4.6, true], [-40.6, 8, false], [10, 21.2, true]]) {
    if (alongX) { B.box(M.wood, x - 1, 0, z - 0.25, x + 1, 0.45, z + 0.25); B.box(M.wood, x - 1, 0.45, z + 0.17, x + 1, 0.9, z + 0.25, { ghost: true }); }
    else { B.box(M.wood, x - 0.25, 0, z - 1, x + 0.25, 0.45, z + 1); B.box(M.wood, x - 0.25, 0.45, z - 1, x - 0.17, 0.9, z + 1, { ghost: true }); }
  }
  // lampposts: iron, fluted if you squint, still on from the night before
  for (const [x, z] of [[-20, 22.4], [-6, 22.4], [8, 22.4], [20, 22.4], [-14, 31.6], [6, 31.6], [26, 31.6], [-26, -2], [-39.5, 6], [21.4, -16], [32, -6], [32, 12]]) {
    B.box(M.metal, x - 0.08, 0, z - 0.08, x + 0.08, 4, z + 0.08, { invisible: true });
    const iron = [0.2, 0.24, 0.22];
    B.geo(M.metal, new THREE.CylinderGeometry(0.2, 0.26, 0.5, 6).translate(x, 0.25, z), iron);
    B.geo(M.metal, new THREE.CylinderGeometry(0.06, 0.11, 3.4, 6).translate(x, 2.2, z), iron);
    B.geo(M.metal, new THREE.CylinderGeometry(0.16, 0.06, 0.14, 6).translate(x, 3.95, z), iron);
    B.glow(new THREE.CylinderGeometry(0.24, 0.15, 0.46, 4).rotateY(Math.PI / 4).translate(x, 4.25, z), [1.25, 1.12, 0.74]);
    B.geo(M.metal, new THREE.ConeGeometry(0.32, 0.22, 4).rotateY(Math.PI / 4).translate(x, 4.59, z), iron);
    blob(B, x, z, 0.5, 0.5);
    STREET.push([x, 4.25, z, [1, 0.82, 0.5], 11, 1.0]); // once it is dark
  }

  // alley: dumpster, break spot, the truck
  B.box(M.metal, -9, 0, -36.2, -6, 0.25, -34, { tint: [0.3, 0.55, 0.35] });
  B.box(M.metal, -9, 0, -36.2, -8.85, 1.4, -34, { tint: [0.3, 0.55, 0.35] });
  B.box(M.metal, -6.15, 0, -36.2, -6, 1.4, -34, { tint: [0.3, 0.55, 0.35] });
  B.box(M.metal, -9, 0, -36.2, -6, 1.4, -36.05, { tint: [0.3, 0.55, 0.35] });
  B.box(M.metal, -9, 0, -34.15, -6, 1.1, -34, { tint: [0.3, 0.55, 0.35] });
  B.box(M.wood, -15, 0, -35, -14.2, 0.45, -34.2, { tint: 0.6 }); // milk crate throne
  B.box(M.metal, -13.4, 0, -35.2, -13.0, 0.4, -34.8, { tint: 0.4 }); // butt can
  B.sign(signMaterial(['BREAK AREA', '(do not perceive Dustin)'], { w: 256, h: 64, bg: '#f4f0e0', fg: '#111', border: '#111', font: 'bold 22px Arial, sans-serif' }), -14, 2.2, -30.17, 2.4, 0.6, Math.PI);
  B.box(M.white, 3.6, 1.0, -37.5, 6.4, 3.6, -31.6, { tint: 0.92 }); // truck box
  B.box(M.black, 3.8, 0.45, -37.5, 6.2, 1.0, -31.8);
  B.box(M.white, 3.8, 0.45, -39.4, 6.2, 2.4, -37.5, { tint: [0.9, 0.5, 0.2] }); // cab
  B.box(M.white, 3.8, 0.45, -40.4, 6.2, 1.15, -39.4, { tint: [0.9, 0.5, 0.2] }); // hood
  B.box(M.glass, 3.9, 1.5, -39.46, 6.1, 2.25, -39.4, { ghost: true });
  for (const z of [-39.6, -33]) for (const x of [3.7, 6.0]) B.box(M.black, x, 0, z - 0.45, x + 0.3, 0.9, z + 0.45, { ghost: true });
  B.sign(signMaterial(["STEVE'S RENTALS", 'it was like that when you got it'], { w: 256, h: 96, bg: '#f2f2f2', fg: '#d04a10', border: null, font: 'bold 28px Impact, "Arial Black", sans-serif' }), 6.42, 2.4, -34.5, 4.6, 1.6, Math.PI / 2);

  // parked cars
  const carTints = [[0.72, 0.16, 0.14], [0.2, 0.36, 0.7], [0.8, 0.8, 0.78], [0.22, 0.22, 0.25], [0.86, 0.72, 0.2]];
  [[37, -24], [37, -14], [47, -19], [47, 1], [37, 11]].forEach(([x, z], i) => {
    B.box(M.white, x - 2.1, 0.3, z + 0.4, x + 2.1, 1.0, z + 2.3, { invisible: true });
    B.box(M.white, x - 1.1, 1.0, z + 0.5, x + 1.2, 1.55, z + 2.2, { invisible: true });
    const p = carParts(), at = (g) => g.rotateY(i % 2 ? Math.PI : 0).translate(x, 0, z + 1.35);
    B.geo(M.white, at(p.body), carTints[i]);
    B.geo(M.white, at(p.cabin), carTints[i].map((c) => c * 0.92));
    for (const g of p.glass) B.geo(M.white, at(g), [0.2, 0.28, 0.36]);
    for (const g of p.wheels) B.geo(M.white, at(g), 0.1);
    for (const g of p.bumpers) B.geo(M.metal, at(g), 0.9);
    for (const g of p.lamps) B.geo(M.white, at(g), [1, 0.95, 0.8]);
    blob(B, x, z + 1.35, 2.6, 1.3);
  });
  // odds and ends
  B.box(M.metal, 24, 0, 21, 24.5, 1.1, 21.5, { tint: [0.2, 0.3, 0.8] }); // mailbox
  B.box(M.glass, -27.5, 0, 20.6, -24.6, 2.3, 20.7); // bus shelter
  B.box(M.metal, -27.6, 2.3, 20.5, -24.5, 2.4, 22.2, { tint: 0.5 });

  B.finish();
  return { doors: B.doors, fixtures, lights, builder: B, marquee };
}

/** A ladder up a wall: two rails and rungs, painted the yellow of things you are meant to notice. x is the wall side of the rails. */
function ladder(B, x, z0, z1, top, bottom = 0) {
  const paint = { ghost: true, fade: false, tint: [1.7, 1.3, 0.22] };
  B.box(M.metal, x, bottom, z0, x + 0.08, top, z0 + 0.08, paint);
  B.box(M.metal, x, bottom, z1 - 0.08, x + 0.08, top, z1, paint);
  for (let y = bottom + 0.4; y < top - 0.1; y += 0.4) B.box(M.metal, x, y, z0 + 0.08, x + 0.06, y + 0.05, z1 - 0.08, paint);
}

function arcade(B, fixtures, id, x, y, z, face) {
  // cabinet whose screen faces -x (face = -1) or +x
  B.box(M.black, x - 0.4, y, z - 0.42, x + 0.4, y + 1.85, z + 0.42, { tint: [0.6, 0.3, 0.9] });
  B.box(M.black, x + face * 0.4 - 0.25, y + 0.85, z - 0.42, x + face * 0.4 + 0.25, y + 1.0, z + 0.42, { ghost: true, tint: 1.6 });
  // the marquee over the screen, a joystick and two buttons; the screen itself is alive (src/game/attract.js)
  const rot = face < 0 ? -Math.PI / 2 : Math.PI / 2;
  B.box(M.black, x - 0.44, y + 1.85, z - 0.46, x + 0.44, y + 2.2, z + 0.46, { ghost: true, tint: [0.6, 0.3, 0.9] });
  B.sign(signMaterial('LOAD-IN!', { w: 128, h: 48, bg: '#f04090', fg: '#fff8c0', border: '#fff8c0', font: 'bold 30px Impact, "Arial Black", sans-serif' }), x + face * 0.45, y + 2.02, z, 0.8, 0.3, rot, 0.9);
  B.box(M.white, x + face * 0.52 - 0.03, y + 1.0, z - 0.2, x + face * 0.52 + 0.03, y + 1.16, z - 0.14, { ghost: true, tint: [0.9, 0.15, 0.15] });
  for (const dz of [0.08, 0.22]) B.box(M.white, x + face * 0.52 - 0.04, y + 1.0, z + dz, x + face * 0.52 + 0.04, y + 1.04, z + dz + 0.08, { ghost: true, tint: [1.4, 1.2, 0.2] });
  fixtures.push({ id, kind: 'arcade', x: x + face * 0.9, y: y + 1.1, z, label: 'Play LOAD-IN!', tag: 'PLAY LOAD-IN!', r: 1.9, screen: { x: x + face * 0.41, y: y + 1.4, z, rot } });
}

function raulkBoard(B, fixtures, id, x, y, z, foe) {
  // a Raulk board, mid-game, with nobody sitting at it: big enough to see from the door
  const q = 0.14, n = 5, half = (q * n) / 2;
  B.box(M.wood, x - half - 0.05, y, z - half - 0.05, x + half + 0.05, y + 0.04, z + half + 0.05, { ghost: true, tint: 0.4 });
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    B.box(M.white, x - half + i * q, y + 0.04, z - half + j * q, x - half + (i + 1) * q, y + 0.05, z - half + (j + 1) * q, { ghost: true, tint: (i + j) % 2 ? [0.3, 0.2, 0.14] : [1.05, 0.95, 0.72] });
  }
  for (const [i, j, light] of [[0, 0, 1], [2, 0, 1], [4, 0, 1], [1, 1, 1], [3, 2, 1], [0, 4, 0], [2, 4, 0], [4, 4, 0], [3, 3, 0], [1, 2, 0]]) {
    const cx = x - half + (i + 0.5) * q, cz = z - half + (j + 0.5) * q, tint = light ? [1.3, 1.2, 0.95] : [0.75, 0.16, 0.14];
    B.geo(M.white, new THREE.CylinderGeometry(0.03, 0.05, 0.1, 5).translate(cx, y + 0.1, cz), tint);
  }
  // and a card on the table that says so
  const card = signMaterial(['RAULK', 'play ' + foe], { w: 128, h: 64, bg: '#f4f0e0', fg: '#1f8a4c', border: '#1f8a4c', font: 'bold 26px Impact, "Arial Black", sans-serif' });
  B.box(M.white, x - 0.3, y, z + half + 0.09, x + 0.3, y + 0.34, z + half + 0.11, { ghost: true, tint: 0.9 });
  B.sign(card, x, y + 0.17, z + half + 0.115, 0.6, 0.32, 0, 0.3);
  B.sign(card, x, y + 0.17, z + half + 0.085, 0.6, 0.32, Math.PI, 0.3);
  fixtures.push({ id, kind: 'raulk', foe, x, y: y + 0.15, z, label: 'Play Raulk against ' + foe, tag: 'PLAY RAULK', r: 1.9 });
}

/** A soft dark patch on the ground under something: the shadow, nudged away from the sun. */
function blob(B, x, z, rx, rz) {
  B.blob(M.shadow, x, z, rx, rz);
}

/** kind: 'pine' (stacked cones) | 'round' (a lumpy ball on a trunk). solid: gets a collider. */
function tree(B, x, z, rnd, kind, size = 1, solid = true) {
  const h = (kind === 'pine' ? 1.6 + rnd() * 0.8 : 2.2 + rnd() * 0.9) * size, turn = rnd() * 3;
  if (solid) B.box(M.bark, x - 0.25, 0, z - 0.25, x + 0.25, h + 1, z + 0.25, { invisible: true });
  B.geo(M.bark, new THREE.CylinderGeometry(0.15 * size, 0.32 * size, h + 0.8, 6).translate(x, (h + 0.8) / 2, z), 1, 0);
  if (kind === 'pine') {
    const rad = (1.9 + rnd() * 0.6) * size, tall = (4.4 + rnd() * 1.4) * size, green = [0.62 + rnd() * 0.16, 0.82 + rnd() * 0.16, 0.8];
    for (let i = 0; i < 3; i++) {
      const k = 1 - i * 0.27;
      B.geo(M.leaves, new THREE.ConeGeometry(rad * k, tall * 0.5, 8).rotateY(turn + i * 0.5).translate(x, h + tall * (0.2 + i * 0.27), z), green);
    }
    blob(B, x, z, rad * 1.05, rad * 1.05);
  } else {
    const rad = (2.1 + rnd() * 0.8) * size, green = [0.95 + rnd() * 0.2, 1.05 + rnd() * 0.15, 0.7];
    const lump = (r, ox, oy, oz) => B.geo(M.leaves, new THREE.IcosahedronGeometry(r, 1).scale(1, 0.82, 1).rotateY(turn).translate(x + ox, h + oy, z + oz), green);
    lump(rad, 0, rad * 0.62, 0);
    lump(rad * 0.62, rad * 0.62, rad * 0.3, rad * 0.25);
    lump(rad * 0.58, -rad * 0.55, rad * 0.42, -rad * 0.35);
    blob(B, x, z, rad * 1.25, rad * 1.25);
  }
}

function shop(B, { x0, x1, door, floor, wall, tint, sign, signBg, sub, awning = [0.7, 0.2, 0.2], roof = 1, wallTint = 1, seed = 1, lit = false }) {
  const z0 = 34, z1 = 46, h = 4.5;
  B.box(floor, x0, -0.5, z0, x1, 0.08, z1);
  B.wall(wall, 'x', z0, x0, x1, 0, h, [{ a: door[0], b: door[1], h: 2.1 }], { tint: wallTint });
  B.wall(wall, 'x', z1, x0, x1, 0, h, [], { tint: wallTint });
  B.wall(wall, 'z', x0, z0, z1, 0, h, [], { tint: wallTint });
  B.wall(wall, 'z', x1, z0, z1, 0, h, [], { tint: wallTint });
  B.box(M.ceiling, x0, h, z0, x1, h + 0.2, z1, { tint });
  // a proper roof, a chimney, and a cornice where the wall meets it
  B.gable(M.roof, wall, x0, z0, x1, z1, h + 0.2, 2.1, { tint: roof, wallTint });
  const cx0 = x0 + 2.2 + (seed % 3) * 2.4;
  B.box(M.brick, cx0, h + 0.2, z1 - 4.2, cx0 + 0.9, h + 2.6, z1 - 3.3, { ghost: true, fade: false, tint: 0.85 });
  B.box(M.trim, cx0 - 0.08, h + 2.6, z1 - 4.28, cx0 + 0.98, h + 2.75, z1 - 3.22, { ghost: true, fade: false, tint: 0.6 });
  B.box(M.trim, x0 - 0.1, h - 0.28, z0 - 0.3, x1 + 0.1, h, z0 - 0.15, { ghost: true, fade: false });
  // stone footing either side of the door
  B.box(M.stone, x0 - 0.06, 0, z0 - 0.23, door[0] - 0.12, 0.6, z0 - 0.15, { ghost: true, fade: false, tint: 0.9 });
  B.box(M.stone, door[1] + 0.12, 0, z0 - 0.23, x1 + 0.06, 0.6, z0 - 0.15, { ghost: true, fade: false, tint: 0.9 });
  // shop windows either side of the door (painted on), each under a striped awning
  const mid = (door[0] + door[1]) / 2;
  const glass = windowMaterial('shop', { lit, seed, frame: '#cfc4a8' });
  const shade = (cx, w) => {
    const ya = 3.02, yb = 2.46, za = z0 - 0.16, zb = z0 - 1.5;
    B.quad(M.awning, [cx + w / 2, ya, za], [cx - w / 2, ya, za], [cx - w / 2, yb, zb], [cx + w / 2, yb, zb], { tint: awning, both: true });
    B.quad(M.awning, [cx + w / 2, yb, zb], [cx - w / 2, yb, zb], [cx - w / 2, yb - 0.22, zb], [cx + w / 2, yb - 0.22, zb], { tint: awning.map((c) => c * 0.85), both: true });
  };
  for (const cx of [(x0 + door[0]) / 2, (x1 + door[1]) / 2]) {
    if (Math.abs(cx - mid) < 2.4) continue;
    B.sign(glass, cx, 1.72, z0 - 0.18, 3.6, 2.2, Math.PI, lit ? 0.35 : 0.1);
    shade(cx, 4.2);
  }
  shade(mid, 1.9);
  const lines = sub ? [sign, sub] : sign;
  B.sign(signMaterial(lines, { w: 512, h: sub ? 96 : 64, bg: signBg, fg: '#f4f0e0', border: '#c9a23a', font: 'bold 38px Impact, "Arial Black", sans-serif' }), (x0 + x1) / 2, 3.72, z0 - 0.32, Math.min(x1 - x0 - 2, 11), sub ? 1.3 : 1.0, Math.PI);
}
