// The presentation. The climax of The Cosmic Landfill
// (docs/wiki/Story/Storylines/The-Cosmic-Landfill.md): Kyle wheels the theory
// board into The Dead Mic for him, and Dustin presents the theory to Lou, in the words of the
// quote (THEORY in src/data/cast.js), one sentence to a subtitle. Then a
// choice, with no timer: finish the quote, to the camera, or stop.
//
// It is a scripted scene, in the manner of the HR presentation: the game stays
// in play (so it can be paused, and the scene's clock is the game's), his
// controls are held, nobody walks over, and the camera is the scene's. Shots:
//
//   door      a wide shot from the bar: Kyle rolls the board in through the
//             door, edge first. It scrapes the frame and sticks. He parks it
//             behind Dustin and goes and stands in a corner until it is over.
//   shoulder  panel one, over Lou's shoulder: Dustin in front of the board,
//             one arm flung wide at the string, the other pointing low, a
//             Sharpie in his mouth. Held for the first half of the quote.
//   close     panel two, on "It is beyond our programming.": both hands on his
//             head, the Sharpie still in his mouth.
//   bit       the third-person camera, swung round to the front of him. He
//             turns to face it for the last line.
//
// From the second sentence the room is pulled toward a point behind the
// jukebox (the post-process shader's uPull, src/engine/gfx.js): a swirl and a
// pinch that grows with every sentence. Each sentence costs him patience like
// a stupid line he hears, tuned so that the meter is nearly full at "the
// cosmic landfill." whatever it was when he started, and it cannot melt him
// down while the scene runs (G.cutscene holds the meltdown, the meter's own
// rise and fall, and anybody who would walk over).
//
// It ends the day's theory one of two ways (save.story.theory.end): 'bit',
// the last line, and the pull snaps back and the meter empties; or
// 'landfill', he stops, and a little of the pull stays on the picture for the
// rest of the day. Either way the board stays in the bar until the morning.
//
// It is reached from a reply to Lou once the theory has reached its last stage
// (THEORY.ready), or from anywhere through G.hooks.theory.present().

import * as THREE from 'three';
import { G, clamp, lerp, saveGame } from '../state.js';
import { THEORY } from '../data/cast.js';
import { story } from './story.js';
import { achieve, dustinSays } from './rules.js';
import { closeDialog } from './dialogue.js';
import { makeBrand, hashRnd } from '../assets/brand.js';
import { setLayer, poseHumanoid } from './models.js';

const BOARD = { w: 3.4, h: 2.25, lift: 0.17 }; // the flat, and how high its casters hold it: 2.4 m and more, in a 2.1 m door
const FLOOR = 0.08; // the bar's floor
const DOOR = { x: 15.6, z: 34 }; // the middle of the bar's door, in its front wall
const PARK = { x: 21.0, z: 39.0 }; // where the board stands, its face to the room
const FACE = -Math.PI / 2; // the board's turn: face to the west, its width along the street-to-bar line (edge first through the door)
const MARK = { x: 19.6, z: 39.0 }; // Dustin, in front of it
const LOU = { x: 16.4, z: 39.45 }; // Lou, out from behind the bar, for the shot over his shoulder
const CORNER = { x: 23.1, z: 44.6 }; // where Kyle goes when the board is parked
const HOLE = [23.95, 1.1, 34.7]; // behind the jukebox: where the room is going
const REST = 0.12; // what is left of the pull for the rest of the day, after he stops
const SHOTS = {
  door: { eye: [10.6, 2.3, 38.6], at: [16.2, 1.25, 34.6] },
  shoulder: { eye: [15.25, 1.9, 38.95], at: [19.6, 1.45, 39.05] },
  close: { eye: [18.2, 1.92, 39.14], at: [19.6, 1.86, 39.0] },
  bit: { eye: [17.3, 2.15, 36.8], at: [19.6, 1.8, 39.0] },
};
// the entrance, in seconds of the scene: the front edge reaches the lintel, sticks, comes through; the board
// is in; it is parked; Kyle walks to his corner (still on his way at the cut to panel one); the first sentence
const IN = { from: 30.4, to: 36.6, scrape: 32.3, stuck: 0.6, leg1: 3.6, park: 2.4, walk: 2.4, cut: 7.4, first: 8.0 };

const _v = new THREE.Vector3(), _a = new THREE.Vector3();
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz)); // the player's yaw that faces from one point to another

/** A sheet of paper for the board: words in marker on a 64-pixel canvas, wrapped and shrunk to fit. */
function sheetTexture({ t, brand, paper = '#f2eedf', ink = '#1a1a22' }, i) {
  const W = 64, H = 48, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = paper; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, H - 2, W, 2); // a little shadow under the fold
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  const fit = (lines) => {
    for (let px = 15; px >= 6; px--) {
      g.font = `bold ${px}px "Arial Narrow", Arial, sans-serif`;
      if (lines.every((l) => g.measureText(l).width <= W - 6) && lines.length * px * 1.05 <= H - 4) return px;
    }
    return 6;
  };
  if (brand) {
    // three spellings of the publisher, each crossed out
    const rnd = hashRnd('theory' + i), names = Array.from({ length: brand }, () => makeBrand(rnd).name);
    fit(names);
    names.forEach((n, k) => {
      const y = (H * (k + 1)) / (names.length + 1);
      g.fillText(n, W / 2, y);
      const w = g.measureText(n).width;
      g.strokeStyle = '#c01818'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(W / 2 - w / 2 - 1, y + 1); g.lineTo(W / 2 + w / 2 + 1, y - 1); g.stroke();
    });
  } else {
    // wrap at words, as few lines as will fit
    const words = t.split(' ');
    let best = [t];
    for (let n = 1; n <= Math.min(4, words.length); n++) {
      const per = Math.ceil(words.length / n), lines = [];
      for (let k = 0; k < words.length; k += per) lines.push(words.slice(k, k + per).join(' '));
      if (fit(lines) > fit(best)) best = lines;
    }
    const px = fit(best);
    best.forEach((l, k) => g.fillText(l, W / 2, H / 2 + (k - (best.length - 1) / 2) * px * 1.05));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/** The flat itself: cork-coloured, painted on a 64-pixel canvas like everything else. */
function corkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#a7804f'; g.fillRect(0, 0, 64, 64);
  const rnd = hashRnd('cork');
  for (let i = 0; i < 260; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(80,52,24,0.35)' : 'rgba(214,176,120,0.35)';
    g.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 1 + ((rnd() * 2) | 0), 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export const theory = {
  on: false,
  pace: 1, // the scene's clock against the game's: the smoke run hurries it
  s: null, // the scene while it runs
  shot: null, // which camera: 'door' | 'shoulder' | 'close' | 'bit' (for the smoke run)

  /** Lou's reply is offered: the theory is ready, and it has not been presented today. */
  ready() {
    const t = story.theory;
    return (t.stage || 0) >= THEORY.ready && !t.end;
  },

  /** The board, its sheets and its string, and the Sharpie. Made the first time they are needed. */
  rig() {
    if (this.board) return;
    const g = (this.board = new THREE.Group());
    const wood = new THREE.MeshLambertMaterial({ color: 0x8a6a44, flatShading: true });
    const black = new THREE.MeshLambertMaterial({ color: 0x18181c, flatShading: true });
    const { w, h, lift } = BOARD;
    const flat = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), [wood, wood, wood, wood, new THREE.MeshLambertMaterial({ map: corkTexture() }), wood]);
    flat.position.y = lift + h / 2;
    g.add(flat);
    // the 1x3 frame round its face, a rail along the bottom, two jacks behind, and four casters
    const rail = (x0, y0, x1, y1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.07, x1 - x0), Math.max(0.07, y1 - y0), 0.08), wood); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.02); g.add(m); };
    rail(-w / 2, lift, w / 2, lift + 0.07); rail(-w / 2, lift + h - 0.07, w / 2, lift + h);
    rail(-w / 2, lift, -w / 2 + 0.07, lift + h); rail(w / 2 - 0.07, lift, w / 2, lift + h);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.6), wood);
    base.position.set(0, 0.12, -0.25);
    g.add(base);
    for (const x of [-1.2, 1.2]) {
      const jack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.5, 0.06), wood);
      jack.position.set(x, 0.85, -0.3);
      jack.rotation.x = -0.32;
      g.add(jack);
    }
    for (const x of [-1.55, 1.55]) for (const z of [0, -0.5]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8).rotateZ(Math.PI / 2), black);
      c.position.set(x, 0.05, z - 0.02);
      g.add(c);
    }
    // the sheets, pinned
    const pins = [], red = new THREE.MeshBasicMaterial({ color: 0xd01818 });
    THEORY.board.forEach((sh, i) => {
      const sw = sh.w || 0.5, shh = sw * 0.75, [x, y] = sh.at;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, shh), new THREE.MeshLambertMaterial({ map: sheetTexture(sh, i) }));
      m.position.set(x, lift + h / 2 + y, 0.035 + i * 0.0015);
      m.rotation.z = Math.sin(i * 2.3) * 0.07;
      g.add(m);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), red);
      pin.position.set(x, lift + h / 2 + y + shh / 2 - 0.05, 0.055);
      g.add(pin);
      pins.push(pin.position);
    });
    // and red string between them
    const pts = [];
    for (const [a, b] of THEORY.string) pts.push(pins[a].x, pins[a].y, 0.06, pins[b].x, pins[b].y, 0.06);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0xe01010 })));
    g.visible = false;
    G.gfx.scene.add(g);

    // a Sharpie, at the corner of his mouth, where somebody else would have a cigarette
    const sp = (this.sharpie = new THREE.Group());
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 6).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe4e4e0 }));
    barrel.position.z = 0.03;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.05, 6).rotateX(Math.PI / 2), black);
    cap.position.z = 0.1;
    sp.add(barrel, cap);
    sp.position.set(0.045, 0.075, 0.12);
    sp.rotation.set(0.28, 0.42, 0);
    sp.visible = false;
    G.player.model.parts.head.add(sp);
    setLayer(sp, 1);
  },

  /** Park the board in the bar: there, and solid. */
  park() {
    const b = this.board;
    b.position.set(PARK.x, FLOOR, PARK.z);
    b.rotation.set(0, FACE, 0);
    b.visible = true;
    if (!this.col) {
      const R = G.phys.R;
      // its width runs along z once it is turned to face the room
      this.col = G.phys.world.createCollider(R.ColliderDesc.cuboid(0.35, (BOARD.h + BOARD.lift) / 2, BOARD.w / 2).setTranslation(PARK.x + 0.15, FLOOR + (BOARD.h + BOARD.lift) / 2, PARK.z));
    }
  },

  /** Take it away again (a new day). */
  strike() {
    if (this.board) this.board.visible = false;
    if (this.col) { G.phys.world.removeCollider(this.col, false); this.col = null; }
  },

  /** Is the board in the bar? (for the smoke run) */
  inBar() {
    if (!this.board || !this.board.visible) return false;
    const p = this.board.position;
    return p.x > 8 && p.x < 24 && p.z > 34 && p.z < 46;
  },

  /** Start it, from wherever he is. False if something else has him (a meltdown, HR, the show). */
  start() {
    if (this.on || G.meltdown > 0 || (G.wanted && G.wanted.scene) || (G.show && G.show.on) || G.meeting) return false;
    if (G.mode !== 'play' && G.mode !== 'dialogue') return false;
    if (G.mode === 'dialogue') closeDialog();
    if (G.showTasks && G.hooks.foldMap) G.hooks.foldMap();
    const pl = G.player, lou = G.npcs.find((n) => n.id === 'lou');
    this.rig();
    this.strike(); // it comes in again
    G.voice.hush();
    if (pl.held) { const held = pl.held; pl.held = null; G.props.release(held, { x: pl.pos.x, y: pl.pos.y + 1, z: pl.pos.z }, { x: 0, y: 0, z: 0 }, false); }
    pl.hop = null;
    pl.teleport(MARK.x, FLOOR + 0.02, MARK.z, Math.PI / 2);
    pl.pitch = 0;
    this.third = pl.third;
    pl.setThird(true); // he is in the picture: his body is on, his first-person arms are off
    pl.locked = true;
    if (lou) {
      if (lou.rag) lou.getUp();
      this.louWas = { x: lou.pos.x, y: lou.pos.y, z: lou.pos.z };
      lou.pos.set(LOU.x, FLOOR, LOU.z);
      lou.state = 'scripted';
    }
    // whoever else is in the bar goes and stands somewhere out of shot
    // Kyle has the board, outside
    const kyle = G.npcs.find((n) => n.id === 'kyle');
    if (kyle) {
      if (kyle.rag) kyle.getUp();
      kyle.state = 'scripted';
      kyle.pos.set(DOOR.x, FLOOR, IN.from - BOARD.w / 2 - 0.55);
    }
    for (const n of G.npcs) {
      if (n === lou || n === kyle || n.gone || n.def.statue) continue;
      if (n.pos.x > 8 && n.pos.x < 24 && n.pos.z > 34 && n.pos.z < 46) { if (n.rag) n.getUp(); n.pos.set(11 + Math.random() * 2, FLOOR, 44.6); n.release(60); }
    }
    G.cutscene = true;
    G.gfx.fx.flash = 0.8;
    G.flashOut = 0.6;
    G.ui.setPrompt(null);
    this.on = true;
    this.shot = 'door';
    this.s = { t: 0, ev: [], pull: 0, pullTo: 0, rate: 0.7, said: 0, scraped: false, pose: 'idle', yaw: yawTo(MARK.x, MARK.z, DOOR.x, DOOR.z), cam: null, lou, kyle, choice: null, rage0: G.rage };
    // the meter can still go up from wherever it is, and never quite to the top
    G.rage = Math.min(G.rage, 97);
    const at = (t, fn) => this.at(t, fn);
    at(IN.leg1 + IN.stuck + 0.6, () => this.louSays(THEORY.wall));
    at(IN.cut, () => { this.shot = 'shoulder'; this.s.pose = 'theory'; this.sharpie.visible = true; this.s.yaw = Math.PI / 2; });
    at(IN.first, () => this.sentence(0));
    return true;
  },

  /** Something to happen at `t` seconds of the scene. */
  at(t, fn) {
    const ev = this.s.ev;
    ev.push({ t, fn });
    ev.sort((a, b) => a.t - b.t);
  },

  louSays(text) {
    const lou = this.s.lou, v = (lou && lou.def.voice) || {};
    const d = G.voice.say({ who: lou ? lou.name : 'Lou', text, pitch: v.pitch || 0.6, rate: v.rate || 0.85, color: lou ? lou.color : '#ccc', seed: lou ? lou.seed : 7 });
    if (lou) lou.talkT = d;
    return d;
  },

  /** One sentence of the theory, part by part; then the next, or the choice. */
  sentence(i) {
    const s = this.s, Q = THEORY.quote, n = Q.length;
    if (i >= n) return this.ask();
    if (i === THEORY.close) { this.shot = 'close'; s.pose = 'horizon'; }
    // it costs him: an even share of what is left between here and nearly full
    if (G.rage < THEORY.full) G.rage = Math.min(97, G.rage + (THEORY.full - G.rage) / (n - i));
    G.spike = 1;
    // and from the second, the room goes with it
    if (i >= THEORY.pull) s.pullTo = 0.62 * (i - THEORY.pull + 1) / (n - THEORY.pull);
    s.said = i + 1;
    const parts = Q[i];
    let k = 0;
    const part = () => {
      const d = dustinSays(parts[k]);
      k++;
      if (k < parts.length) this.at(s.t + d * 0.92 + 0.1, part);
      else this.at(s.t + d * 0.9 + 0.45, () => this.sentence(i + 1));
    };
    part();
  },

  /** The choice: two replies, and no timer. */
  ask() {
    const s = this.s;
    s.choice = 'open';
    G.mode = 'dialogue';
    G.input.releaseLock();
    G.ui.dialog({
      who: 'Dustin', role: 'The theory', text: THEORY.wait,
      options: [{ label: THEORY.bit.label }, { label: THEORY.stop.label }],
      onPick: (i) => this.pick(i),
    });
  },

  pick(i) {
    const s = this.s;
    if (!this.on || s.choice !== 'open') return;
    s.choice = i ? 'stop' : 'bit';
    G.ui.dialog(null);
    G.mode = 'play';
    G.input.requestLock();
    const t = s.t;
    if (!i) {
      // to the camera. It swings round to the front of him, and he turns to face it
      story.theory.end = 'bit';
      s.swing = { t0: t, secs: 0.9, from: this.camNow(), yaw0: s.yaw };
      this.shot = 'bit';
      s.pose = 'still';
      this.sharpie.visible = false;
      this.at(t + 1.1, () => {
        const d = dustinSays(THEORY.bit.say);
        this.at(s.t + d * 0.9 + 0.2, () => {
          // the room snaps back, in a quarter of a second, and the meter empties
          s.snap = { from: s.pull, t0: s.t };
          s.pullTo = 0;
          G.rage = 0;
          G.sound.sfx('select');
          this.at(s.t + 0.7, () => {
            const dl = this.louSays(THEORY.bit.lou);
            // and he gets one
            this.at(s.t + dl * 0.8 + 0.3, () => {
              G.sound.sfx('sip');
              G.louAt = G.time;
              achieve('lou');
              this.at(s.t + 1.2, () => this.finish('bit'));
            });
          });
        });
      });
    } else {
      // he stops there. The room does not quite come back
      story.theory.end = 'landfill';
      this.at(t + 0.2, () => {
        const d = dustinSays(THEORY.stop.say);
        this.at(s.t + d * 0.9 + 0.5, () => {
          this.shot = 'shoulder';
          s.pullTo = REST;
          s.rate = 0.9;
          const dl = this.louSays(THEORY.stop.lou);
          this.at(s.t + dl + 1.2, () => this.finish('landfill'));
        });
      });
    }
  },

  /** Where the camera is now, for a move that starts from it. */
  camNow() {
    const c = G.gfx.camera;
    return { eye: [c.position.x, c.position.y, c.position.z], at: (this.s.cam || SHOTS.close).at.slice() };
  },

  /** It is over: the board stays, Lou goes back, and the day is his again. */
  finish(end) {
    const s = this.s, pl = G.player, lou = s.lou;
    if (s.kyle && s.kyle.state === 'scripted') s.kyle.release();
    story.theory.end = end;
    saveGame();
    achieve(end === 'bit' ? 'bit' : 'horizon');
    this.on = false;
    this.shot = null;
    this.s = null;
    this.sharpie.visible = false;
    this.park();
    if (lou && this.louWas) { if (!lou.rag) lou.pos.set(this.louWas.x, this.louWas.y, this.louWas.z); lou.release(); }
    pl.teleport(MARK.x, FLOOR + 0.02, MARK.z, Math.PI / 2);
    pl.pitch = 0;
    pl.setThird(!!this.third);
    pl.locked = false;
    G.cutscene = false;
    G.gfx.fx.pull = end === 'landfill' ? REST : 0;
  },

  /** On every frame of play while it runs: the clock, the board, Dustin, the camera. After the player's own update. */
  update(dt) {
    if (!this.on) return;
    const s = this.s, pl = G.player;
    const step = dt * this.pace;
    s.t += step;
    while (this.on && s.ev.length && s.ev[0].t <= s.t) s.ev.shift().fn();
    if (!this.on) return;
    G.ui.setPrompt(null);
    if (!pl.third) pl.setThird(true); // (the pause screen's camera button)

    // the board on its way in, and Kyle behind it. Dustin is on his mark, watching the door
    const t = s.t, b = this.board, mg = pl.model.group, ky = s.kyle;
    let bx = PARK.x, bz = PARK.z;
    const leg1 = IN.leg1 + IN.stuck, tScrape = ((IN.scrape - IN.from) / (IN.to - IN.from)) * IN.leg1, parked = leg1 + IN.park;
    const behind = { x: DOOR.x, z: IN.to - BOARD.w / 2 - 0.55 }; // where Kyle is when the board is through the door
    const side = (x, z) => ({ x: x - 0.6, z: z + 1.1 }); // and where he pushes it from across the room: its face, clear of Dustin
    let kx = CORNER.x, kz = CORNER.z, kyaw = null, kpose = null, kt = t * 7;
    if (t < leg1) {
      // through the door, edge first, with a moment stuck on the lintel
      const stuck = t >= tScrape && t < tScrape + IN.stuck;
      const u = t < tScrape ? t : stuck ? tScrape : t - IN.stuck;
      bx = DOOR.x; bz = lerp(IN.from, IN.to, u / IN.leg1);
      kx = DOOR.x; kz = bz - BOARD.w / 2 - 0.55; kyaw = 0; kpose = 'push';
      if (stuck) kt = tScrape * 7 + Math.sin(t * 40) * 0.3; // he keeps pushing. It does not help
      if (t >= tScrape && !s.scraped) {
        s.scraped = true;
        G.sound.sfx('thud');
        G.sound.sfx('bonk', 0.6);
        G.gfx.fx.bonk = 0.6;
      }
    } else if (t < parked) {
      // across the room, to behind Dustin
      const u = ease((t - leg1) / IN.park), k = clamp((t - leg1) / 0.7, 0, 1);
      bx = lerp(DOOR.x, PARK.x, u); bz = lerp(IN.to, PARK.z, u);
      const to = side(bx, bz);
      kx = lerp(behind.x, to.x, k); kz = lerp(behind.z, to.z, k); kyaw = Math.PI / 2; kpose = 'push';
    } else if (t < parked + IN.walk) {
      // and Kyle goes and stands in the corner
      const from = side(PARK.x, PARK.z), k = (t - parked) / IN.walk;
      kx = lerp(from.x, CORNER.x, k); kz = lerp(from.z, CORNER.z, k);
      kyaw = Math.atan2(CORNER.x - from.x, CORNER.z - from.z); kpose = 'walk';
    }
    if (t >= IN.cut - 0.8 && this.shot === 'door') s.yaw = Math.PI / 2; // Dustin turns to Lou
    if (ky && ky.state === 'scripted' && !ky.rag) {
      ky.pos.set(kx, FLOOR, kz);
      if (kpose) { ky.yaw = kyaw; poseHumanoid(ky.h, kpose, kt, 1); } // in the corner he is his own: he watches
      ky.sync();
    }
    const dx = MARK.x, dz = MARK.z, crouch = 0, walking = false;
    const jolt = s.scraped ? Math.exp(-(t - tScrape) * 4) : 0;
    b.position.set(bx, FLOOR, bz);
    b.rotation.set(0, FACE, Math.sin((t - tScrape) * 28) * 0.06 * jolt);
    b.visible = true;

    // the camera, and Dustin turning to it at the end
    let cam = SHOTS[this.shot] || SHOTS.shoulder;
    if (s.swing) {
      const k = ease((t - s.swing.t0) / s.swing.secs), f = s.swing.from, to = SHOTS.bit;
      // round, not straight: a little out to the side on the way
      const arc = Math.sin(k * Math.PI) * 0.8;
      cam = {
        eye: [lerp(f.eye[0], to.eye[0], k) - arc * 0.5, lerp(f.eye[1], to.eye[1], k) + arc * 0.2, lerp(f.eye[2], to.eye[2], k) - arc],
        at: [lerp(f.at[0], to.at[0], k), lerp(f.at[1], to.at[1], k), lerp(f.at[2], to.at[2], k)],
      };
      const face = yawTo(MARK.x, MARK.z, to.eye[0], to.eye[2]), kk = ease((t - s.swing.t0 - 0.2) / 0.7);
      s.yaw = lerp(s.swing.yaw0, face, kk);
    }
    s.cam = cam;
    const c = G.gfx.camera;
    c.position.set(cam.eye[0], cam.eye[1], cam.eye[2]);
    c.lookAt(cam.at[0], cam.at[1], cam.at[2]);

    // Dustin himself (the player's body, posed by the scene)
    mg.position.set(dx, FLOOR, dz);
    mg.rotation.set(0, s.yaw + Math.PI, 0);
    mg.scale.setScalar(pl.model.scale);
    mg.scale.y = pl.model.scale * (1 - crouch * 0.3);
    poseHumanoid(pl.model, s.pose, walking ? t * 7 : G.time);

    // the room: eased toward where the theory has got it, or snapped back
    if (s.snap) s.pull = Math.max(0, s.snap.from * (1 - (s.t - s.snap.t0) / 0.25));
    else s.pull += (s.pullTo - s.pull) * Math.min(1, step * s.rate);
    G.rage = Math.min(G.rage, 97);
  },

  /** Before every frame is drawn: how hard the room is pulled, and toward which point on the screen. */
  fx() {
    const fx = G.gfx.fx;
    const k = this.on ? this.s.pull : (G.mode !== 'title' && G.mode !== 'boot' && story.theory.end === 'landfill' ? REST : 0);
    fx.pull = k;
    if (k <= 0) return;
    const cam = G.gfx.camera;
    cam.updateMatrixWorld();
    _v.set(HOLE[0], HOLE[1], HOLE[2]);
    // behind him: the pull comes from off the edge of the picture, on the side the bar is
    const behind = _a.copy(_v).applyMatrix4(cam.matrixWorldInverse).z > 0;
    _v.project(cam);
    let x = _v.x, y = _v.y;
    if (behind) { x = -x; y = -y; }
    const m = Math.hypot(x, y);
    if (behind && m < 1.6) { x = (x / (m || 1)) * 1.6; y = (y / (m || 1)) * 1.6; }
    if (m > 3) { x = (x / m) * 3; y = (y / m) * 3; }
    fx.pullAt = [(x + 1) / 2, (y + 1) / 2];
  },

  /** A new day: the board goes back to wherever it lives. */
  newDay() {
    if (this.on) return;
    this.strike();
  },
};
