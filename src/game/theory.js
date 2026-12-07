// The presentation. Kyle wheels the theory board into The Dead Mic, goes and
// stands in a corner, and Dustin explains the universe to Lou, in two fixed shots modelled on a two-panel
// conspiracy-board picture everybody has seen: over Lou's shoulder, one arm
// flung at the string and a Sharpie in his mouth; then close, both hands on his
// head. Each sentence costs him patience, the way a stupid line he hears does,
// and the bar is pulled, a little more each sentence, toward a point behind
// the jukebox. Then a choice, with no timer: finish the quote, to the camera,
// or stop.
//
// It is a scene, in the manner of the show: the player's controls are held,
// the camera is placed, and the lines play on the scene's own clock, which is
// game time, so pausing pauses it. Every line is written (THEORY in
// src/data/cast.js); nothing here is improvised.
//
// What it leaves behind is save.story.theory: `stage`, how far the theory has
// got (src/game/evidence.js builds it; at 4 Lou can be asked), `end`, 'bit' or
// 'landfill', for the day, and `ended`, every end it has had, which the board
// and the notebook keep. Each end has its ending cards (ENDING in cast.js) and
// a hidden achievement. G.hooks.theory.present() starts it from anywhere.
//
// The other venue: the ghost light, on its mark, on the empty stage
// (presentGhost()). No board, no Lou, no camera tricks: the plain first-person
// view, the lamp, the same quote at the same cost, to "the cosmic landfill",
// and no choice. The light answers, very low and slow, and the meter empties
// over its last line: `end` is 'struck' (Struck at Nine).
//
// The board is this file's too: it stands in Dustin's office from the moment
// the theory is open (home()), with only what he has pinned to it (dress()),
// and this scene borrows it.

import * as THREE from 'three';
import { G, rand, clamp, saveGame } from '../state.js';
import { inRect } from '../world/map.js';
import { THEORY } from '../data/cast.js';
import { BRAND, makeBrand } from '../assets/brand.js';
import { setLayer, poseHumanoid } from './models.js';
import { story } from './story.js';
import { addRage, achieve, dustinSays } from './rules.js';
import { closeDialog } from './dialogue.js';

// The Dead Mic: [x0, z0, x1, z1]. Its door is in the front wall, at z 34, from x 15 to 16.2, and 2.1 high.
const BAR = [8, 34, 24, 46];
const DOOR_Z = 34;
// the board against the west wall, facing the room; Dustin in front of it, facing Lou; Lou with his back to the camera
const BOARD = { x: 9.0, z: 39.2 };
const MARK = { x: 10.25, z: 39.05 };
const LOU = { x: 14.4, z: 39.0 };
const HOME = { x: 15, z: 44.4 }; // behind the bar, where he goes back to
const CORNER = { x: 8.9, z: 35.2 }; // where Kyle stands once the board is in: by the window, under the sign that says NO KYLE
const WALK = 2.6; // seconds of the scene he takes to get there
// where it stands the rest of the time: in his office, against the wall opposite the monitor, facing into the room
const OFFICE = { x: -13.8, z: -14.55 };
// the shots: [where the camera is], [what it looks at]
const SHOT = {
  door: [[18.6, 1.75, 40.4], [15.4, 1.35, 34.6]],
  one: [[16.0, 1.62, 39.95], [9.7, 1.55, 39.35]],
  two: [[11.95, 1.98, 39.2], [10.2, 1.8, 39.04]],
  third: [[11.6, 2.3, 42.0], [10.25, 1.9, 39.05]],
};
// what the room is pulled toward: the corner behind the jukebox
const PULL_AT = new THREE.Vector3(8.15, 1.15, 44.35);
const PULL_MAX = 0.65, PULL_LEFT = 0.12; // at "the cosmic landfill", and what stays on the picture after "That's it."
const RAGE_AT = 95; // where the meter is at "the cosmic landfill", whatever it was when he started
const RAGE_MAX = 97; // and never past this, in the scene: it cannot set off a meltdown
const GHOST_RATE = 0.5; // the ghost light's answer: very low, and slower than it usually is
const W = 3.4, H = 2.4, FOOT = 0.35; // the flat, and how high its casters hold it
const LAMP = { x: 0, z: -12 }; // the ghost light's mark, centre stage
const STAGE = [-12, -20, 12, -6.5]; // what is cleared for it: the stage, wing to wing

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

function fade(to, secs = 0.25) {
  const el = document.getElementById('fade');
  if (!el) return;
  el.style.transitionDuration = secs + 's';
  el.style.opacity = String(to);
}

/** A sheet of paper with marker on it, on a 64-pixel canvas like every other texture. */
function sheet(text, { bg = '#f2ecd8', fg = '#1a1a1a', h = 64, cross = false, font = 'bold {s}px "Arial Narrow", Arial, sans-serif' } = {}) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 64, h);
  // a little grubby, and a fold
  g.fillStyle = 'rgba(0,0,0,0.06)';
  for (let i = 0; i < 18; i++) g.fillRect((Math.random() * 64) | 0, (Math.random() * h) | 0, 2, 1);
  g.fillRect(0, (h / 2) | 0, 64, 1);
  const lines = Array.isArray(text) ? text : wrap(g, text, font);
  let s = lines.length > 3 ? 10 : lines.length > 2 ? 12 : 15;
  const fit = () => { g.font = font.replace('{s}', s); return lines.every((l) => g.measureText(l).width < 58); };
  while (!fit() && s > 7) s--;
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lh = s + 1, y0 = h / 2 - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => {
    g.fillText(l, 32, y0 + i * lh);
    if (cross) {
      // crossed out, hard
      const w = g.measureText(l).width;
      g.strokeStyle = '#c41e1e'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(32 - w / 2 - 2, y0 + i * lh + 1); g.lineTo(32 + w / 2 + 2, y0 + i * lh - 1); g.stroke();
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Break a line of marker into what fits across a sheet. */
function wrap(g, text, font) {
  g.font = font.replace('{s}', 12);
  const out = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? cur + ' ' + w : w;
    if (g.measureText(t).width > 56 && cur) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

export const theory = {
  on: false, pace: 1, t: 0, shot: null, line: -1, choosing: false, ev: [], pull: 0, pullTo: 0, pullUv: new THREE.Vector2(0.5, 0.5),

  /** What the day knows about it: { stage, end }. */
  get state() { return story.theory; },
  /** Lou can be asked: the theory is ready, it has not been presented today, and he is on his feet. */
  ready() {
    const s = this.state, lou = this.lou();
    return (s.stage || 0) >= 4 && !s.end && !s.dropped && !this.on && !!lou && !lou.rag;
  },
  /** The ghost light can be told: the theory is ready, and the light is on its mark, centre stage, and not in his hand. */
  ghostReady() {
    const s = this.state;
    if ((s.stage || 0) < 4 || s.end || s.dropped || this.on || !G.flags || !G.flags.ghostLit) return false;
    const gl = this.light();
    if (!gl || gl.held) return false;
    const t = gl.body.translation();
    return Math.hypot(t.x - LAMP.x, t.z - LAMP.z) < 2.6 && t.y > 0.9 && t.y < 3;
  },
  light() { return G.props && G.props.list.find((x) => x.id === 'ghostlight'); },
  lou() { return G.npcs.find((n) => n.id === 'lou'); },
  kyle() { return G.npcs.find((n) => n.id === 'kyle'); },

  /** The finished board: a flat on casters, pinned sheets and red string. Made the first time it is wanted. */
  rig() {
    if (this.board) return;
    const g = (this.board = new THREE.Group());
    const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
    const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
    // the flat: muslin over a frame, painted a tired cork colour, with the frame showing at the edges
    box(W, H, 0.06, lam(0xa98458), 0, FOOT + H / 2, 0);
    const wood = lam(0x5a4028);
    box(W + 0.08, 0.07, 0.09, wood, 0, FOOT + H, 0);
    box(W + 0.08, 0.07, 0.09, wood, 0, FOOT, 0);
    for (const sx of [-1, 1]) box(0.07, H, 0.09, wood, sx * (W / 2), FOOT + H / 2, 0);
    // braces and feet, on casters
    for (const sx of [-1, 1]) {
      box(0.08, 0.08, 0.9, wood, sx * (W / 2 - 0.3), FOOT - 0.12, 0);
      for (const sz of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 8).rotateZ(Math.PI / 2), lam(0x141414));
        c.position.set(sx * (W / 2 - 0.3), 0.07, sz * 0.38);
        g.add(c);
      }
    }
    // the sheets and the string are the theory's, so far: see dress()
    this.sheets = null;
    this.dress();
    g.visible = false;
    G.gfx.scene.add(g);

    // and the Sharpie, in his mouth: only ever seen from outside his head, like the rest of him
    const pen = (this.pen = new THREE.Group());
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.15, 6), new THREE.MeshLambertMaterial({ color: 0x1a1a1e }));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.05, 6), new THREE.MeshLambertMaterial({ color: 0xe8e8e8 }));
    cap.position.y = 0.09;
    pen.add(barrel, cap);
    pen.rotation.set(Math.PI / 2, 0, -0.55); // out of the corner of his mouth, pointing forward and off to one side
    pen.position.set(0.05, 0.1, 0.24);
    pen.visible = false;
    G.player.model.parts.head.add(pen);
    setLayer(pen, 1);
  },

  /**
   * What is pinned to it: whatever the theory has got to (src/game/evidence.js), or, for a board that never had
   * one (the hook, the film), the finished thing. Built again only when that changes.
   */
  dress() {
    if (!this.board) return;
    const s = this.state, full = !s.open, ev = s.evidence || [], stage = s.stage || 0, ended = s.ended || [];
    const up = THEORY.sheets.filter((x) => (full ? !x.end : x.seed || (x.ev && ev.some((e) => e === x.ev)) || (x.stage && stage >= x.stage) || (x.end && ended.includes(x.end))));
    const mid = up.find((x) => x.middle) || up.find((x) => x.seed);
    const strung = full || stage >= 2;
    const key = up.map((x) => x.id).join() + '|' + (strung ? stage : 0) + '|' + full;
    if (this.dressed === key) return;
    this.dressed = key;
    if (this.sheets) {
      this.board.remove(this.sheets);
      this.sheets.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    }
    const g = (this.sheets = new THREE.Group());
    this.board.add(g);
    const pins = {};
    const pinMat = new THREE.MeshBasicMaterial({ color: 0xd42020 });
    let z = 0;
    for (const x of up) {
      const moved = x.seed && mid !== x; // KYLE??? has the middle: the first sheet moves up out of its way
      const px = moved ? x.x2 : x.x, py = moved ? x.y2 : x.y;
      const text = x.text === '{brand}' ? [BRAND.name, makeBrand().name, makeBrand().name] : x.text;
      const map = sheet(text, { ...x.paint, h: Math.max(16, Math.min(64, Math.round((64 * x.h) / x.w))) });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x.w, x.h), new THREE.MeshBasicMaterial({ map, color: 0xb8b4ac })); // paper: it catches what light there is
      m.position.set(px, FOOT + py, 0.035 + (z++ % 4) * 0.0015);
      m.rotation.z = x.tilt || rand(-0.07, 0.07);
      g.add(m);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), pinMat);
      pin.position.set(px, FOOT + py + x.h / 2 - 0.05, 0.05);
      g.add(pin);
      pins[x.id] = pin.position;
    }
    this.pinned = up.length;
    // red string, pin to pin, from stage 2: everything to the middle, and more of a mess at each stage after
    const pts = [];
    if (strung) {
      const m = pins[mid.id];
      for (const x of up) if (x !== mid) pts.push(m, pins[x.id]);
      for (const [a, b, from] of THEORY.string) if (pins[a] && pins[b] && (full || stage >= from)) pts.push(pins[a], pins[b]);
    }
    this.strings = pts.length / 2;
    if (pts.length) {
      const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p.x, p.y, 0.055)));
      g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xe01818 })));
    }
  },

  /**
   * Where it stands when nobody is presenting it: in his office, opposite the monitor, once there is a theory;
   * nowhere when there is not. Solid either way it stands.
   */
  home() {
    if (this.col) { G.phys.world.removeCollider(this.col, false); this.col = null; }
    if (!this.state.open) {
      this.where = null;
      if (this.board) this.board.visible = false;
      return;
    }
    this.rig();
    this.dress();
    this.place(OFFICE.x, OFFICE.z, Math.PI);
    this.where = 'office';
    this.col = G.phys.staticBox(OFFICE.x, FOOT + H / 2 + 0.08, OFFICE.z, W / 2, H / 2 + FOOT / 2, 0.12);
  },

  /** Put the board somewhere, facing `yaw` (0: its face toward +z). */
  place(x, z, yaw, tilt = 0) {
    const b = this.board;
    b.position.set(x, 0.08, z);
    b.rotation.set(0, yaw, tilt);
    b.visible = true;
  },

  /** The scene. False if it cannot start now (a meltdown, a show, a minigame). */
  present() {
    if (this.on || G.meltdown > 0 || !['play', 'dialogue'].includes(G.mode)) return false;
    const lou = this.lou();
    if (!lou) return false;
    closeDialog(false);
    this.rig();
    this.dress(); // as far as the theory has got: at stage 4, nearly all of it
    this.where = 'bar';
    this.on = true;
    this.t = 0; this.ev = []; this.line = -1; this.choosing = false; this.picked = null; this.shot = null; this.talk = 0;
    this.wasThird = G.player.third;
    G.mode = 'theory';
    document.body.classList.add('scene'); // no crosshair, no errand at the top of the screen: it is a scene
    G.player.locked = true;
    G.voice.hush();
    G.ui.setPrompt(null);
    if (G.showTasks && G.hooks.foldMap) G.hooks.foldMap();
    // whatever he was carrying, he puts down: he needs both hands for this
    const held = G.player.held;
    if (held) { G.player.held = null; const p = G.player.pos; G.props.release(held, { x: p.x, y: p.y + 0.6, z: p.z }, { x: 0, y: 0, z: 0 }, false); }
    if (this.col) { G.phys.world.removeCollider(this.col, false); this.col = null; }
    fade(1, 0.4);

    const at = (t, fn) => this.ev.push({ t, fn });
    const T = THEORY;
    at(0.45, () => this.setup());
    at(0.6, () => fade(0, 0.6));
    // Kyle rolls the board in, and it does not fit
    at(1.0, () => { this.wheel = { t: 0, scraped: false }; });
    at(5.3, () => this.louSays(T.wall));
    let t = 7.2;
    at(t, () => this.cut('one'));
    const rage0 = G.rage, n = T.quote.length, cost = Math.max(0.6, (RAGE_AT - rage0) / n);
    T.quote.forEach((text, i) => {
      at(t, () => {
        this.line = i;
        if (i === T.cut) this.cut('two');
        this.say(text);
        // it costs him, the way a stupid line does
        addRage(Math.min(cost, Math.max(0, RAGE_MAX - G.rage)));
        G.spike = 1;
        // and from the second sentence the room starts to go
        if (i >= 1) this.pullTo = PULL_MAX * (0.15 + 0.85 * (i - 1) / Math.max(1, n - 2));
      });
      t += G.voice.estimate(text, 0.9) + 0.35;
    });
    at(t + 0.5, () => this.choose());
    this.ev.sort((a, b) => a.t - b.t);
    return true;
  },

  /**
   * The ghost light's venue. False if it cannot start now. Dustin stays where he is standing, and turns to the lamp;
   * the camera is his own eyes.
   */
  presentGhost() {
    if (this.on || G.meltdown > 0 || !['play', 'dialogue'].includes(G.mode) || !this.ghostReady()) return false;
    closeDialog(false);
    this.venue = 'ghost';
    this.on = true;
    this.t = 0; this.ev = []; this.line = -1; this.choosing = false; this.picked = null; this.shot = null; this.talk = 0; this.drain = null;
    this.gaze = null;
    this.wasThird = G.player.third;
    G.player.setThird(false);
    G.mode = 'theory';
    document.body.classList.add('scene');
    G.player.locked = true;
    G.voice.hush();
    G.ui.setPrompt(null);
    if (G.showTasks && G.hooks.foldMap) G.hooks.foldMap();
    const held = G.player.held;
    if (held) { G.player.held = null; const p = G.player.pos; G.props.release(held, { x: p.x, y: p.y + 0.6, z: p.z }, { x: 0, y: 0, z: 0 }, false); }
    const at = (t, fn) => this.ev.push({ t, fn });
    const T = THEORY, A = T.ghost.answer;
    let t = 1.2;
    const rage0 = G.rage, n = T.quote.length, cost = Math.max(0.6, (RAGE_AT - rage0) / n);
    T.quote.forEach((text, i) => {
      at(t, () => {
        this.line = i;
        this.say(text);
        addRage(Math.min(cost, Math.max(0, RAGE_MAX - G.rage)));
        G.spike = 1;
      });
      t += G.voice.estimate(text, 0.9) + 0.35;
    });
    // and the light, very low and slow; the meter empties over its last line
    t += 1.6;
    A.forEach((text, i) => {
      const d = G.voice.estimate(text, GHOST_RATE);
      at(t, () => {
        this.line = T.quote.length + i;
        G.voice.say({ who: 'Ghost Light', text, pitch: 0.1, rate: GHOST_RATE, color: '#fff2b0', seed: 11 });
        if (i === A.length - 1) this.drain = { from: G.rage, at: this.t, len: d };
      });
      t += d + 0.9;
    });
    at(t + 0.6, () => this.finish('struck'));
    this.ev.sort((a, b) => a.t - b.t);
    return true;
  },

  /** The ghost light's venue, a frame of it: his own eyes, on the lamp, and the stage kept empty. */
  updateGhost(dt) {
    const P = G.player, cam = G.gfx.camera, gl = this.light();
    for (const n of G.npcs) {
      if (n.gone || n.def.statue) continue;
      const p = n.rag ? n.rag.bodies.torso.translation() : n.pos;
      if (!inRect(STAGE, p.x, p.z) || p.y < 0.5) continue;
      if (n.rag) n.getUp();
      n.pos.set(rand(-4, 4), 0.05, rand(23, 26));
      n.target = { x: n.pos.x, z: n.pos.z };
      n.release(60);
    }
    for (const d of (G.dogs && G.dogs.list) || []) if (inRect(STAGE, d.pos.x, d.pos.z) && d.pos.y > 0.5) d.snapTo(rand(2, 6), rand(23, 26), 0.5);
    // his own eyes, turning to the lamp and staying on it
    P.eye(_v);
    cam.position.copy(_v);
    if (!this.gaze) this.gaze = _v.clone().add(P.forward(_b).multiplyScalar(3));
    if (gl) {
      const l = gl.body.translation();
      this.gaze.lerp(_a.set(l.x, l.y + 0.55, l.z), Math.min(1, dt * 2.5));
      P.yaw = Math.atan2(-(this.gaze.x - _v.x), -(this.gaze.z - _v.z)); // (a player's yaw looks along -z)
    }
    cam.lookAt(this.gaze);
    if (this.drain) {
      const k = clamp((this.t - this.drain.at) / this.drain.len, 0, 1);
      G.rage = this.drain.from * (1 - k);
    }
    G.ui.setMeter(G.rage, false);
  },

  /** Under the fade: everybody to their places. */
  setup() {
    const P = G.player, lou = this.lou();
    this.clear();
    this.loustate = { base: lou.baseState };
    lou.baseState = 'post';
    if (lou.rag) lou.getUp();
    lou.state = 'post';
    lou.pos.set(HOME.x, 0.08, HOME.z);
    lou.yaw = Math.PI;
    P.setThird(true);
    P.crouch = 0;
    this.place(15.6, DOOR_Z - 3.6, Math.PI / 2);
    this.wheel = null;
    // Dustin is on his mark already, watching the door. The board is Kyle's to bring
    this.dustinAt(MARK.x, MARK.z, Math.atan2(MARK.x - 15.6, MARK.z - DOOR_Z), 'idle');
    const kyle = this.kyle();
    this.walk = null;
    if (kyle) {
      if (kyle.rag) kyle.getUp();
      this.kylestate = { base: kyle.baseState };
      kyle.state = kyle.baseState = 'scripted';
      kyle.pos.set(15.6, 0.08, DOOR_Z - 5.7);
      kyle.yaw = 0;
    }
    this.cut('door');
  },

  /** Anybody else in the bar is somewhere else for the length of it: it is a private showing. Run every frame. */
  clear() {
    const lou = this.lou(), kyle = this.kyle(), inBar = (p) => p.x > BAR[0] - 1 && p.x < BAR[2] + 1 && p.z > BAR[1] - 4 && p.z < BAR[3] + 1;
    for (const n of G.npcs) {
      if (n === lou || n === kyle || n.gone || n.def.statue) continue; // (Kyle is in it: he has the board)
      const p = n.rag ? n.rag.bodies.torso.translation() : n.pos;
      if (!inBar(p)) continue;
      if (n.rag) n.getUp();
      n.pos.set(rand(-4, 4), 0.05, rand(23, 26));
      n.target = { x: n.pos.x, z: n.pos.z };
      n.release(60);
    }
    for (const d of (G.dogs && G.dogs.list) || []) if (inBar(d.pos)) d.snapTo(rand(2, 6), rand(23, 26), 0.5);
  },

  /** Dustin, from outside his own head: where he stands, which way he faces (a yaw, as the player has it), and how. */
  dustinAt(x, z, yaw, pose) {
    const P = G.player;
    P.teleport(x, 0.1, z, yaw);
    this.pose = pose;
  },

  cut(name) {
    this.shot = name;
    this.swing = null;
    const [eye, look] = SHOT[name];
    if (name === 'one') {
      // the board in its place, and the people in theirs
      this.place(BOARD.x, BOARD.z, Math.PI / 2);
      this.dustinAt(MARK.x, MARK.z, -Math.PI / 2, 'theory');
      this.pen.visible = true;
      const lou = this.lou();
      if (lou.rag) lou.getUp();
      lou.state = 'post';
      lou.pos.set(LOU.x, 0.08, LOU.z);
      lou.yaw = Math.atan2(MARK.x - LOU.x, MARK.z - LOU.z);
      // and Kyle is in his corner by now, however far he had got
      this.walk = null;
      const kyle = this.kyle();
      if (kyle && !kyle.rag) kyle.pos.set(CORNER.x, 0.08, CORNER.z);
    }
    if (name === 'two') this.pose = 'horizon';
    this.cam = { eye: new THREE.Vector3(...eye), look: new THREE.Vector3(...look) };
  },

  say(text) {
    this.talk = dustinSays(text) * 0.9;
  },
  louSays(text) {
    const lou = this.lou();
    if (lou) lou.say({ t: text, s: 0 }, { stupid: false });
  },

  /** The end of "the cosmic landfill": two replies, and all the time in the world. */
  choose() {
    const C = THEORY.choice;
    this.choosing = true;
    G.input.releaseLock();
    G.ui.dialog({
      who: 'Dustin', role: C.role, text: C.text,
      options: [{ label: C.bit }, { label: C.stop }],
      onPick: (i) => this.pick(i),
      onType: null,
    });
  },

  /** 0: finish the quote, to the camera. 1: stop there. */
  pick(i) {
    if (!this.on || !this.choosing) return;
    this.choosing = false;
    this.picked = i ? 'landfill' : 'bit';
    G.ui.dialog(null);
    G.input.requestLock();
    const T = THEORY, at = (dt, fn) => this.ev.push({ t: this.t + dt, fn });
    if (i === 0) {
      // the camera swings round to where the player's own would be, and he turns to it
      at(0.2, () => { this.swing = { t: 0, from: this.cam, to: SHOT.third }; this.shot = 'third'; });
      at(1.3, () => { this.turn = { t: 0 }; });
      at(2.0, () => {
        this.line = T.quote.length;
        this.say(T.bit);
        this.snap = 0.25; // the room comes back in a quarter of a second
        this.pullTo = 0;
        G.rage = 0;
      });
      const d = G.voice.estimate(T.bit, 0.9);
      at(2.4 + d, () => this.louSays(T.usual));
      at(4.2 + d, () => {
        // and he gets one
        G.louAt = G.time;
        G.sound.sfx('sip');
        G.ui.toast(T.poured[0], T.poured[1]);
        achieve('lou');
      });
      at(6.2 + d, () => this.finish('bit'));
    } else {
      at(0.3, () => this.say(T.choice.stop));
      const d = G.voice.estimate(T.choice.stop, 0.9);
      at(0.9 + d, () => { this.pullTo = PULL_LEFT; this.louSays(T.huh); });
      at(3.4 + d, () => this.finish('landfill'));
    }
    this.ev.sort((a, b) => a.t - b.t);
  },

  update(dt) {
    if (!this.on) return;
    if (this.venue === 'ghost') {
      this.t += dt * this.pace;
      while (this.ev.length && this.ev[0].t <= this.t) this.ev.shift().fn();
      if (this.on) this.updateGhost(dt * this.pace);
      return;
    }
    this.clear();
    this.t += dt * this.pace; // (the smoke run turns it up)
    while (this.ev.length && this.ev[0].t <= this.t) this.ev.shift().fn();
    if (!this.on) return;
    for (let i = 0; i < 4; i++) if (this.choosing && G.input.pressed('opt' + (i + 1))) G.ui.dialogPick(i);
    const P = G.player, model = P.model;

    // the board on its way in, Kyle behind it. Then he goes and stands in the corner
    const wh = this.wheel, kyle = this.kyle(), kyleUp = kyle && !kyle.rag && kyle.state === 'scripted';
    if (wh && this.shot === 'door') {
      wh.t += dt;
      const k = clamp(wh.t / 3.6, 0, 1), z = DOOR_Z - 3.6 + k * 6.6;
      const lead = z + W / 2, scraping = lead > DOOR_Z && z - W / 2 < DOOR_Z + 0.1;
      if (scraping && !wh.scraped) { wh.scraped = true; G.sound.sfx('thud'); G.gfx.fx.bonk = 0.6; }
      this.place(15.6, z, Math.PI / 2, scraping ? Math.sin(wh.t * 40) * 0.012 : 0);
      if (k < 1 && kyleUp) {
        // (an NPC's yaw looks along +z: he is facing into the bar)
        kyle.pos.set(15.6, 0.08, z - 2.1);
        kyle.yaw = 0;
        poseHumanoid(kyle.h, 'push', wh.t * 7, 1);
        kyle.sync();
      } else if (k >= 1 && !this.walk) this.walk = { t: 0, x: 15.6, z: z - 2.1 };
    }
    const wk = this.walk;
    if (wk && kyleUp) {
      wk.t = Math.min(1, wk.t + (dt * this.pace) / WALK);
      kyle.pos.set(wk.x + (CORNER.x - wk.x) * wk.t, 0.08, wk.z + (CORNER.z - wk.z) * wk.t);
      if (wk.t < 1) {
        kyle.yaw = Math.atan2(CORNER.x - wk.x, CORNER.z - wk.z);
        poseHumanoid(kyle.h, 'walk', G.time * 8, 1);
      } else this.walk = null; // there: from here he is his own, and he watches
      kyle.sync();
    }
    P.crouch = 0;

    // the camera: fixed, or on its way round
    const cam = G.gfx.camera;
    if (this.swing) {
      const s = this.swing;
      s.t = Math.min(1, s.t + dt / 1.0);
      const e = s.t * s.t * (3 - 2 * s.t);
      _a.lerpVectors(s.from.eye, _v.set(...s.to[0]), e);
      _b.lerpVectors(s.from.look, _v.set(...s.to[1]), e);
      cam.position.copy(_a);
      cam.lookAt(_b);
      if (s.t >= 1) this.cam = { eye: _a.clone(), look: _b.clone() };
    } else if (this.cam) {
      cam.position.copy(this.cam.eye);
      cam.lookAt(this.cam.look);
    }
    if (this.turn) {
      // round to face the camera, which is to say, you
      this.turn.t = Math.min(1, this.turn.t + dt / 0.6);
      const to = Math.atan2(cam.position.x - P.pos.x, cam.position.z - P.pos.z) + Math.PI; // a player's yaw looks along -z
      let d = to - P.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      P.yaw += d * Math.min(1, dt * 9);
      this.pose = 'still';
    }

    // Dustin himself, posed: the player's own update is not running
    const mg = model.group;
    mg.position.copy(P.pos);
    mg.rotation.y = P.yaw + Math.PI;
    mg.scale.setScalar(model.scale);
    mg.scale.y = model.scale * (1 - P.crouch * 0.36);
    poseHumanoid(model, this.pose, G.time);
    this.talk -= dt;
    if (model.faces) model.faceMat.map = model.faces[this.talk > 0 && ((G.time * 9) | 0) % 2 ? 1 : 0];

    G.ui.setMeter(G.rage, false);
  },

  /**
   * Every frame, in the scene or not: how far the picture is pulled, and toward
   * where on it. Out of the scene, only "That's it." leaves any.
   */
  frame(dt) {
    if (!this.on) this.pullTo = this.state.end === 'landfill' ? PULL_LEFT : 0;
    // slowly in, a little faster out, and all at once when he snaps it back
    const step = (this.snap > 0 ? PULL_MAX / 0.25 : this.pullTo > this.pull ? 0.25 : 0.4) * dt;
    if (this.snap > 0) this.snap -= dt;
    this.pull += clamp(this.pullTo - this.pull, -step, step);
    const fx = G.gfx.fx;
    fx.pull = this.pull;
    if (this.pull <= 0.001) return;
    // where the point is on the picture; when it is behind him, the middle of it
    const cam = G.gfx.camera;
    _v.copy(PULL_AT).project(cam);
    const on = _v.z < 1 && Math.abs(_v.x) < 1.6 && Math.abs(_v.y) < 1.6;
    const tx = on ? (_v.x + 1) / 2 : 0.5, ty = on ? (_v.y + 1) / 2 : 0.5;
    const k = this.on ? 1 : Math.min(1, dt * 2);
    this.pullUv.x += (tx - this.pullUv.x) * k;
    this.pullUv.y += (ty - this.pullUv.y) * k;
    fx.pullX = this.pullUv.x;
    fx.pullY = this.pullUv.y;
  },

  /** Over. The day remembers how it ended, and everybody goes back to what they were doing. */
  finish(end) {
    const s = this.state;
    s.end = end;
    // and the theory keeps it: a last line on the page, and a sheet on the board (src/game/evidence.js)
    s.ended = (s.ended || []).filter((x) => x !== end).concat(end);
    saveGame();
    this.dress();
    achieve(end === 'bit' ? 'bit' : end === 'struck' ? 'struck' : 'horizon');
    if (this.venue === 'ghost') {
      // the board never left his office; he is where he was, and the meter is empty
      this.venue = null;
      this.on = false;
      this.ev = [];
      this.drain = null;
      G.rage = 0;
      const P = G.player;
      P.pitch = 0;
      P.setThird(this.wasThird);
      P.locked = false;
      G.mode = 'play';
      document.body.classList.remove('scene');
      G.input.requestLock();
      return;
    }
    this.on = false;
    this.choosing = false;
    this.swing = null; this.turn = null; this.wheel = null; this.walk = null;
    this.ev = [];
    const kyle = this.kyle();
    if (kyle && this.kylestate) { kyle.baseState = this.kylestate.base; if (kyle.state === 'scripted') kyle.release(); this.kylestate = null; }
    this.pen.visible = false;
    G.ui.dialog(null);
    const P = G.player, lou = this.lou();
    P.crouch = 0;
    P.yaw = -Math.PI / 2; // facing Lou, or where Lou was
    P.pitch = 0;
    P.setThird(this.wasThird);
    P.locked = false;
    // the board stays where he left it, for the rest of the day, and it is solid
    this.col = G.phys.staticBox(BOARD.x, FOOT + H / 2 + 0.08, BOARD.z, 0.12, H / 2 + FOOT / 2, W / 2);
    if (lou) {
      lou.baseState = this.loustate ? this.loustate.base : lou.baseState;
      if (!lou.rag) lou.pos.set(HOME.x, 0.08, HOME.z);
      lou.release(20);
    }
    G.mode = 'play';
    document.body.classList.remove('scene');
    G.input.requestLock();
  },

  /** A new day: the board goes back to his office, if there is a theory, and comes down if there is not. */
  newDay() {
    this.home();
  },
};
