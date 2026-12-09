// After the show, on the night the theory reached one of its endings: once for
// each ending, in place of Marge's show report. The bows run as usual and the
// blackout does not come. Instead the colour drains out of the picture, the
// picture becomes an old television's, the camera leaves Dustin's eyes and
// finds him at the desk, and a host from an older kind of television walks on,
// turns to camera and closes the episode. The show's red drop flies out and
// his flies in where it hung, and it shows what a studio camera at the front
// of the house is seeing: the drop, which shows what the camera is seeing. The
// house stays in its seats throughout. From the fourth line the camera pushes
// in on Dustin and the Narrator strolls over to him as he talks, until the
// camera passes him; on the last line Dustin looks into the lens. Then black,
// as a cut, and the ending cards.
//
// Nothing simply appears: the red drop flies, the studio camera is pushed in
// from behind the viewer by its operator, and the Narrator walks on.
//
// The feedback is real. Each frame the scene is drawn once more, from the
// studio camera, into a small picture, with the drop showing the picture made
// the frame before; that picture is then put through a tube (grey, a little
// fainter each time round, jittered, scanlined, with bright things trailing)
// and becomes what the drop shows next. So each copy of the Narrator in the
// tunnel is a frame later than the one in front of it, and when he glances
// back at it, they glance back one after another.
//
// On a night with cue 17 (src/game/show.js) it opens differently: the bows come
// back out of the wireframe second already lit, a little grey, with mannequins
// on the actors' marks and the Narrator standing upstage among them, his back to
// the house (stand()). The red drop hides him from the desk. The colour goes the
// rest of the way over the same eight seconds, the frame closes in from nothing,
// and instead of walking on from the wing he turns and walks down. The
// mannequins stay mannequins to the end of the scene.
//
// After Struck at Nine (the ghost light's ending, src/game/theory.js) one line,
// NARRATOR.struck, stands in place of the glance's line and the one after it.
//
// The scene runs on its own clock (game time, `pace` for the smoke run), like
// the presentation; G.hooks.theory.narrator(end) starts it from anywhere.
// What it leaves behind is in save.story.theory: `narrated`, the endings it
// has followed, and `stranger`, for Marge, the next day.

import * as THREE from 'three';
import { G, save, saveGame, clamp, rand } from '../state.js';
import { NARRATOR, SHOW } from '../data/cast.js';
import { ZONES } from '../world/map.js';
import { makeHumanoid, poseHumanoid, setLayer, headset } from './models.js';
import { show } from './show.js';
import { story } from './story.js';
import { wanted } from './wanted.js';

// From Dustin's eyes at the desk (as the show has them) to a fixed place in the house, looking back at the stage.
const DESK = { eye: [9.4, 2.75, -17.9], look: [-1.5, 1.9, -12.6] };
const SHOT = { eye: [-1.4, 2.3, -2.2], look: [3.2, 2.0, -12.5] };
const STAGE_Y = 1.0;
const DUSTIN = { x: 9.55, z: -17.95 }; // at the desk, on headset, facing the stage
const WALK = { from: [-8.7, -9.3], to: [0.7, -9.0], speed: 1.7 }; // on from stage right, behind the curtain, downstage of the actors
// and from there, as he talks, over to Dustin: downstage of Chadwick's bow, and up to just downstage of the desk
const STROLL = [WALK.to, [5.6, -10.6], [8.2, -15.2]];
// on cue 17's night: where he stands among the mannequins, upstage, his back to the house (the red drop is between
// him and the desk), and the way he walks down from there, between them, to the same place
const UP = [-1.7, -13.7];
const DOWN = [UP, [-1.8, -10.5], WALK.to];
// how far the push in on Dustin has got by the end of each line from NARRATOR.push on (the last ends it); the camera
// passes the Narrator's shoulder at about 0.88, so it has lost him before the last line
const PUSH = [0.3, 0.58, 0.86, 1];
// where it ends: in front of Dustin's face, toward the stage and a little to the house side of it, close
const CLOSE = { fwd: 0.95, side: 0.5 };
// the drop: out of sight, and in behind the actors (where the show's own hangs)
const DROP = { out: 11.5, in: 3.6, z: -14.4, w: 8, h: 5 };
// the studio camera, on the house floor at the front, its lens at an operator's eye, pointed at the drop and rolled;
// it is pushed there down the centre aisle from behind the shot (`from`), in `secs`
const CAM = { x: 0.25, z: -4.1, lens: 1.72, look: [0.15, 3.3, -14.4], roll: (9 * Math.PI) / 180, fov: 36, from: [0, 1.8], secs: 2.6 };
// the show's red drop flies out from where it hangs
const RED = { out: 11.6 };
const FEED = { w: 384, h: 240 }; // the game's 240 lines, at the drop's own shape
const WARM = [0xc8781e, 0xe08a26, 0xc8781e]; // the bows' light: amber, in all three pools
const AMBER = new THREE.Color(1.0, 0.66, 0.3);
// where whoever is not in the picture waits: behind the proscenium, stage right, out of the shot
const OFF = [-10.9, -9.2];

const TUBE_FRAG = /* glsl */ `
precision mediump float;
uniform sampler2D tNow;   // the studio camera's picture, just drawn
uniform sampler2D tLast;  // what the tube showed last frame
uniform float uTime;
uniform float uCalm;      // 1: no jitter, no noise
uniform vec2 uRes;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = vUv;
  float line = floor(uv.y * uRes.y);
  // each scanline a little to one side or the other
  uv.x += (hash(vec2(line, floor(uTime * 30.0))) - 0.5) * 0.006 * (1.0 - uCalm);
  float l = dot(texture2D(tNow, uv).rgb, vec3(0.299, 0.587, 0.114));
  // a little lost each time round: the tunnel greys out as it goes
  l = l * 0.9 + 0.025;
  // bright things trail: the brighter of this frame and the last, mixed in
  float last = dot(texture2D(tLast, vUv).rgb, vec3(0.333));
  l = mix(l, max(l, last * 0.92), 0.45);
  l *= mod(line, 2.0) < 1.0 ? 1.0 : 0.82;
  l += (hash(vUv * uRes + uTime) - 0.5) * 0.06 * (1.0 - uCalm);
  gl_FragColor = vec4(vec3(clamp(l, 0.0, 1.0)), 1.0);
}
`;
const TUBE_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion();
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

/** The point `f` of the way along a path of [x, z] points, by length, and the way it is heading there. */
function along(path, f) {
  const seg = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); seg.push(l); total += l; }
  let d = clamp(f, 0, 1) * total;
  for (let i = 0; i < seg.length; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], dir = Math.atan2(bx - ax, bz - az);
    if (d <= seg[i] || i === seg.length - 1) { const u = Math.min(1, d / seg[i]); return [ax + (bx - ax) * u, az + (bz - az) * u, dir]; }
    d -= seg[i];
  }
  return [path[0][0], path[0][1], 0];
}

function fade(to, secs = 0.25) {
  const el = document.getElementById('fade');
  if (!el) return;
  el.style.transitionDuration = secs + 's';
  el.style.opacity = String(to);
}

/** A cylinder from a to b. */
function rod(a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 5), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

export const narrator = {
  on: false, pace: 1, t: 0, step: '', line: -1, tonight: false,

  /** Tonight's: the theory reached an ending today, and that ending has not had its Narrator. */
  due() {
    const s = story.theory;
    return !!s.end && !(s.narrated || []).includes(s.end);
  },

  /**
   * Cue 17 has brought the bows back for him (src/game/show.js): he is standing upstage among the mannequins, his
   * back to the house, and start() carries on from there.
   */
  stand() {
    this.rig();
    const hg = this.host.group;
    hg.position.set(UP[0], STAGE_Y + 0.02, UP[1]);
    hg.rotation.y = Math.PI; // facing upstage
    hg.scale.setScalar(this.host.scale);
    poseHumanoid(this.host, 'still', 0, 0);
    hg.visible = true;
    this.waiting = true;
  },

  /** He was not wanted after all: off again. */
  unstand() {
    if (!this.waiting) return;
    this.waiting = false;
    if (this.host && !this.on) this.host.group.visible = false;
  },

  /** The Narrator, the studio camera and its operator, the drop, and the tube. Made the first time. */
  rig() {
    if (this.host) return;
    const scene = G.gfx.scene, lam = (c) => new THREE.MeshLambertMaterial({ color: c });

    // the Narrator: a dark narrow suit, a thin tie, a cigarette between two fingers
    const h = (this.host = makeHumanoid({ shirt: '#1d1d24', pants: '#1a1a20', hair: '#1c1814', skin: '#e2bd9c', face: 'smug', height: 1.82, extra: 'suit' }));
    const hand = h.parts.armR.children[0];
    const cig = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.085, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2efe6 }));
    cig.position.set(-0.03, -0.1, 0.075);
    const ember = (this.ember = new THREE.Mesh(new THREE.SphereGeometry(0.011, 5, 4), new THREE.MeshBasicMaterial({ color: 0xff6a20, fog: false })));
    ember.position.set(0, 0, 0.045);
    cig.add(ember);
    hand.add(cig);
    scene.add(h.group);
    // and its smoke, a wisp of it, rising and turning to whoever is looking
    const puff = new THREE.MeshBasicMaterial({ color: 0xcfcfd4, transparent: true, opacity: 0.35, depthWrite: false });
    this.smoke = [];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), puff.clone());
      m.userData.age = i / 7;
      scene.add(m);
      this.smoke.push(m);
    }

    // the studio camera: a tripod, a big grey body, a turret of lenses, a hood over the viewfinder, a red tally light
    const sc = (this.cam = new THREE.Group());
    const body = lam(0x55575e), dark = lam(0x1e1f24), metal = lam(0x8a8c92);
    const head = new THREE.Vector3(0, 1.32, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      sc.add(rod(head, new THREE.Vector3(Math.cos(a) * 0.5, 0.02, Math.sin(a) * 0.5), 0.022, metal));
    }
    sc.add(rod(new THREE.Vector3(0, 1.3, 0), new THREE.Vector3(0, 1.5, 0), 0.05, dark));
    const box = (w, hh, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); sc.add(m); return m; };
    box(0.44, 0.42, 0.66, body, 0, 1.72, 0.04);
    box(0.46, 0.06, 0.68, dark, 0, 1.96, 0.04);
    box(0.3, 0.24, 0.22, dark, 0, 2.06, 0.3); // the viewfinder's hood, at the back
    box(0.34, 0.34, 0.04, dark, 0, 1.72, -0.31); // the turret plate
    const turret = [[0, 0.09, 0.26, 0.055], [-0.09, -0.07, 0.17, 0.045], [0.09, -0.07, 0.12, 0.05]];
    for (const [x, y, len, r] of turret) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, len, 8).rotateX(Math.PI / 2), dark);
      m.position.set(x, 1.72 + y, -0.33 - len / 2);
      sc.add(m);
    }
    for (const sx of [-1, 1]) sc.add(rod(new THREE.Vector3(sx * 0.16, 1.62, 0.3), new THREE.Vector3(sx * 0.3, 1.5, 0.85), 0.016, metal)); // the pan handles
    const tally = (this.tally = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2418, fog: false })));
    tally.position.set(0, 2.21, 0.3); // on top, where the floor and the house can both see it
    sc.add(tally);
    sc.position.set(CAM.x, 0, CAM.z);
    sc.lookAt(CAM.look[0], 0, CAM.look[2]); // its front (-z) toward the drop
    sc.rotateY(Math.PI);
    scene.add(sc);
    // and the operator behind it, on headset, hands on the handles
    const op = (this.op = makeHumanoid({ shirt: '#4a4c54', pants: '#2a2a30', hair: '#3a2a1a', skin: '#d9a57e', face: 'flat', height: 1.74, extra: 'headset' }));
    sc.updateMatrixWorld(true);
    op.group.position.copy(sc.localToWorld(_a.set(0, 0.02, 0.95)));
    op.group.quaternion.copy(sc.quaternion);
    op.group.rotateY(Math.PI); // facing where the camera faces
    poseHumanoid(op, 'push', 0, 0);
    scene.add(op.group);

    // the drop, and what it shows: the tube's last picture
    const rt = (depth) => new THREE.WebGLRenderTarget(FEED.w, FEED.h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: depth });
    this.raw = rt(true);
    this.feed = [rt(false), rt(false)];
    this.drop = new THREE.Mesh(new THREE.PlaneGeometry(DROP.w, DROP.h), new THREE.MeshBasicMaterial({ map: this.feed[0].texture, fog: false }));
    const batten = new THREE.Mesh(new THREE.BoxGeometry(DROP.w + 0.3, 0.1, 0.1), dark);
    batten.position.y = DROP.h / 2 + 0.05;
    this.drop.add(batten);
    scene.add(this.drop);
    this.studio = new THREE.PerspectiveCamera(CAM.fov, DROP.w / DROP.h, 0.1, 90);
    this.studio.layers.enable(1); // Dustin, from outside his head
    this.tube = new THREE.ShaderMaterial({
      vertexShader: TUBE_VERT, fragmentShader: TUBE_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tNow: { value: this.raw.texture }, tLast: { value: this.feed[0].texture }, uTime: { value: 0 }, uCalm: { value: 0 }, uRes: { value: new THREE.Vector2(FEED.w, FEED.h) } },
    });
    this.tubeScene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.tube);
    quad.frustumCulled = false;
    this.tubeScene.add(quad);

    // a light on Dustin's face for the close-up (the desk is in the wing, in the dark), coming up with the push
    this.key = new THREE.PointLight(0xffffff, 0, 7, 0);
    scene.add(this.key);

    // Dustin's headset, for the shot of him at the desk
    this.phones = headset(G.player.model.parts.head);
    setLayer(this.phones, 1);
    this.hide();
  },

  hide() {
    this.host.group.visible = false;
    for (const m of this.smoke) m.visible = false;
    this.cam.visible = false;
    this.op.group.visible = false;
    this.drop.visible = false;
    this.phones.visible = false;
    this.key.visible = false;
    this.key.intensity = 0;
  },

  /**
   * The scene. `end` is the theory's ending it follows ('bit' | 'landfill');
   * done() is what comes after the black (the ending cards). False if it
   * cannot start now.
   */
  start(end = story.theory.end, done = null) {
    if (this.on || !end || G.meltdown > 0) return false;
    this.rig();
    // cue 17's opening: he is on already, among the mannequins, and the colour has started to go
    this.up = !!this.waiting;
    this.waiting = false;
    this.hint = this.up ? G.gfx.fx.grey : 0;
    this.on = true; this.end = end; this.done = done;
    this.t = 0; this.ev = []; this.line = -1; this.step = 'bows'; this.lookAt = 0; this.glance = 0; this.glanceAmt = 0; this.feedOn = false;
    this.walk = null; this.dropY = DROP.out; this.talk = 0; this.headYaw = 0; this.black = 0;
    this.redOut = false; this.dolly = null; this.push = { a: 0, b: 0, from: 0, len: 1 }; this.stroll = { a: 0, b: 0, from: 0, len: 1 }; this.strollHead = 0;
    const P = G.player;
    this.wasThird = P.third;
    G.mode = 'narrator';
    document.body.classList.add('scene', 'tv');
    G.voice.hush();
    G.ui.setPrompt(null);
    if (G.showTasks && G.hooks.foldMap) G.hooks.foldMap();
    P.locked = true;
    fade(0, 0.3);

    // the bows, as the last cue left them, and they stay lit, with the red drop in and the house in its seats
    show.rig();
    show.g.visible = true;
    show.fly('in', true);
    show.drop.visible = true;
    wanted.crowd(true, true);
    show.pools.forEach((p, i) => p.material.color.setHex(WARM[i]));
    show.exit.material.color.setHex(0x000000);
    show.lamp.material.color.setHex(0x1a1a1a);
    this.clear();
    show.block(SHOW.cues.length);
    show.direct();
    // Dustin at the desk, where the show had him, on headset
    P.teleport(DUSTIN.x, STAGE_Y + 0.05, DUSTIN.z, Math.atan2(DESK.look[0] - DUSTIN.x, DESK.look[2] - DUSTIN.z) + Math.PI);
    P.crouch = 0;
    this.phones.visible = true;
    this.key.visible = true;
    G.gfx.camera.position.set(...DESK.eye);
    G.gfx.camera.lookAt(...DESK.look);

    let lines = NARRATOR.lines.map((l, i) => (i === 1 && !save.endings ? NARRATOR.first : l));
    // after the ghost light's ending, one line in place of the glance's and the one after it
    if (end === 'struck') lines = [...lines.slice(0, NARRATOR.glance), NARRATOR.struck, ...lines.slice(NARRATOR.glance + 2)];
    lines.push(NARRATOR.last[end] || NARRATOR.last.bit);
    this.lines = lines;
    const at = (t, fn) => this.ev.push({ t, fn });
    // the colour goes from 1 s over eight; the rest happens while it goes, so the first line comes once it has gone
    at(1.0, () => { this.step = 'grey'; });
    at(2.0, () => { this.step = 'camera'; });
    at(2.5, () => { this.redOut = true; });
    at(3.4, () => { this.dolly = 0; this.cam.visible = true; this.op.group.visible = true; });
    // he walks on from the wing; or, on cue 17's night, turns round where he stands and walks down
    at(3.6, () => { this.step = 'enter'; this.walk = this.up ? { x: UP[0], z: UP[1], down: 0 } : { x: WALK.from[0], z: WALK.from[1] }; this.host.group.visible = true; });
    at(6.0, () => { this.step = 'drop'; this.feedOn = true; G.gfx.before = (r) => this.feedPass(r); G.sound.sfx('thud', 0.3); });
    at(10.0, () => { this.step = 'talk'; this.say(0); });
    this.ev.sort((a, b) => a.t - b.t);
    return true;
  },

  /** Line i of the monologue, and whatever follows it. */
  say(i) {
    if (!this.on) return;
    this.line = i;
    const d = G.voice.say({ who: NARRATOR.who, text: this.lines[i], pitch: 0.62, rate: 0.86, color: '#d6d6d6', seed: 12 });
    this.talk = d * 0.9;
    const at = (dt, fn) => { this.ev.push({ t: this.t + dt, fn }); this.ev.sort((a, b) => a.t - b.t); };
    const last = i === this.lines.length - 1, glance = i === NARRATOR.glance;
    const next = glance ? d + 3.1 : last ? d + 1.0 : d + 0.55; // when the next line, or the black, comes
    if (i >= NARRATOR.push) {
      // the camera pushes in on Dustin over the rest of it, and the Narrator strolls over to him, until the last line
      const k = i - NARRATOR.push, n = this.lines.length - 1 - NARRATOR.push;
      // counted from the last line, which ends it (with fewer lines, after the ghost light's ending, it starts further in)
      this.ease(this.push, PUSH[Math.max(0, PUSH.length - 1 - (n - k))], next);
      if (!last) this.ease(this.stroll, Math.min(1, (k + 1) / n), d); // he stops at the end of the line, and for the glance
    }
    // Dustin does not move until the last line, and on it he turns his head and looks into the lens
    if (last) at(d * 0.55, () => { this.lookAt = 99; });
    if (glance) {
      // he stops and looks back at the drop, and then walks on
      at(d + 0.5, () => { this.step = 'glance'; this.glance = 1; });
      at(d + 2.4, () => { this.glance = 0; });
      at(next, () => { this.step = 'talk'; this.say(i + 1); });
    } else if (!last) at(next, () => this.say(i + 1));
    else {
      // black, as a cut
      at(next, () => { this.step = 'black'; this.black = 1; });
      at(next + 1.0, () => this.finish());
    }
  },

  /** Move `e` (the push, or the stroll) from where it is now to `to`, over the next `secs` of the scene. */
  ease(e, to, secs) {
    e.a = this.eased(e); e.b = to; e.from = this.t; e.len = Math.max(0.01, secs);
  },

  /** Where `e` is now: 0 to 1. */
  eased(e) {
    return e.a + (e.b - e.a) * clamp((this.t - e.from) / e.len, 0, 1);
  },

  /**
   * The stage is for the bows and the Narrator, and the front of the house is
   * for the studio camera: whoever else is there waits out of the shot, except
   * whoever is in a seat. The show's own clearing seats the house and does the
   * bookkeeping (and puts it all back after).
   */
  clear() {
    show.clear();
    const out = (n, i) => { n.pos.set(OFF[0] - (i % 3) * 0.45, STAGE_Y + 0.05, OFF[1] - ((i / 3) | 0) * 0.5); };
    (G.guards || []).forEach((g, i) => { if (!g.rag) out(g, i); });
    let i = 2;
    for (const n of G.npcs) {
      if (n.gone || n.def.statue || n.def.entourage || n === G.diva || show.cast().includes(n)) continue;
      const p = n.rag ? n.rag.bodies.torso.translation() : n.pos;
      if (n.home === ZONES.stage) { if (!n.rag) out(n, i++); continue; }
      // in the house, in front of the seats, or anywhere the shot can see
      // (the house is in its seats, and stays there)
      if (!n.seated && p.x > -12 && p.x < 12 && p.z > -20 && p.z < 4) {
        if (n.rag) n.getUp();
        n.pos.set(rand(-4, 4), 0.05, rand(23, 26));
        n.target = { x: n.pos.x, z: n.pos.z };
        n.release(60);
      }
    }
    for (const d of (G.dogs && G.dogs.list) || []) if (d.pos.x > -12 && d.pos.x < 12 && d.pos.z > -20 && d.pos.z < 4) d.snapTo(OFF[0] + rand(-0.5, 0.5), OFF[1] - 1.5 + rand(-0.4, 0.4), STAGE_Y);
  },

  update(dt) {
    if (!this.on) return;
    this.clear();
    show.direct();
    const k = dt * this.pace;
    this.t += k;
    while (this.ev.length && this.ev[0].t <= this.t) this.ev.shift().fn();
    if (!this.on) return;
    // a press skips it, after its first two seconds, as it does the report
    if (this.t > 2 && G.input.pressed('interact')) return this.finish(true);
    const fx = G.gfx.fx, cam = G.gfx.camera, P = G.player;

    // the colour, over eight seconds, and the television with it
    const g = clamp((this.t - 1.0) / 8, 0, 1);
    fx.grey = this.hint + (1 - this.hint) * g; // (on cue 17's night, from the hint it already has, the rest of the way)
    fx.tv = smooth(g * 1.15);
    G.warmKey = 1;
    document.body.style.setProperty('--tvw', Math.round(innerWidth * G.gfx.boxW() * 0.9) + 'px');

    // the camera: out of his eyes, back, and round, to the house
    const e = smooth((this.t - 2.0) / 4);
    _a.set(...DESK.eye).lerp(_c.set(...SHOT.eye), e);
    _a.y += Math.sin(e * Math.PI) * 1.1; // it lifts as it goes
    _b.set(...DESK.look).lerp(_c.set(...SHOT.look), e);
    // and from the fourth line, slowly in on him, ending close on his face from the house side of it
    const push = this.eased(this.push);
    if (push > 0) {
      const m = smooth(push) * 0.6 + push * 0.4;
      const fx0 = DUSTIN.x, fy = DESK.eye[1] - 0.04, fz = DUSTIN.z, dl = Math.hypot(DESK.look[0] - fx0, DESK.look[2] - fz);
      const ux = (DESK.look[0] - fx0) / dl, uz = (DESK.look[2] - fz) / dl; // the way he faces
      _a.lerp(_c.set(fx0 + ux * CLOSE.fwd + uz * CLOSE.side, fy + 0.03, fz + uz * CLOSE.fwd - ux * CLOSE.side), m);
      _b.lerp(_c.set(fx0, fy, fz), Math.min(1, m * 1.6));
      this.key.position.set(fx0 + ux * 1.6 + uz * 0.8, fy + 0.7, fz + uz * 1.6 - ux * 0.8);
      this.key.intensity = 0.9 * m;
    }
    cam.position.copy(_a);
    cam.lookAt(_b);
    if (e > 0.1 && !P.third) P.setThird(true); // once it is out of his head
    cam.layers.disable(2);

    // Dustin, at the desk: still, facing the stage, and on the last line, at the camera
    const mg = P.model.group;
    mg.position.copy(P.pos);
    mg.rotation.y = P.yaw + Math.PI;
    mg.scale.setScalar(P.model.scale);
    poseHumanoid(P.model, 'still', G.time);
    if (this.lookAt > 0) this.lookAt -= k;
    const want = this.lookAt > 0 ? Math.atan2(cam.position.x - P.pos.x, cam.position.z - P.pos.z) - mg.rotation.y : 0;
    const head = P.model.parts.head;
    this.headYaw = (this.headYaw || 0) + (Math.atan2(Math.sin(want), Math.cos(want)) - (this.headYaw || 0)) * Math.min(1, k * 5);
    head.rotation.y = clamp(this.headYaw, -1.3, 1.3);
    if (P.model.faces) P.model.faceMat.map = P.model.faces[0];

    // the Narrator: on, across, into the light, and round to camera
    const hm = this.host, hg = hm.group;
    show.pose(); // the mannequins, if cue 17 put them there
    if (this.up && !this.walk) {
      // among them, his back to the house, until he turns
      hg.position.set(UP[0], STAGE_Y + 0.02, UP[1]);
      hg.rotation.y = Math.PI;
      poseHumanoid(hm, 'still', 0, 0);
      this.puff(k);
    }
    if (this.walk && this.walk.down != null && this.walk.down < 1) {
      // he turns round, and walks down between them to where he would have walked on to
      const w = this.walk, len = DOWN.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - DOWN[i - 1][0], p[1] - DOWN[i - 1][1]) : 0), 0);
      const [, , dir0] = along(DOWN, w.down);
      let r = dir0 - hg.rotation.y;
      r = Math.atan2(Math.sin(r), Math.cos(r));
      hg.rotation.y += r * Math.min(1, k * 4);
      if (Math.abs(r) < 0.35) {
        w.down = Math.min(1, w.down + (WALK.speed * k) / len);
        poseHumanoid(hm, 'walk', this.t * 7.5);
      } else poseHumanoid(hm, 'still', 0, 0);
      const [x, z] = along(DOWN, w.down);
      w.x = x; w.z = z;
      if (w.down >= 1) { w.x = WALK.to[0]; w.z = WALK.to[1]; }
      hg.position.set(w.x, STAGE_Y + 0.02, w.z);
      hg.scale.setScalar(hm.scale);
      this.puff(k);
    } else if (this.walk) {
      const w = this.walk, dx = WALK.to[0] - w.x, dz = WALK.to[1] - w.z, d = Math.hypot(dx, dz);
      const sv = this.eased(this.stroll);
      if (d > 0.02 && !w.there) {
        const s = Math.min(d, WALK.speed * k);
        w.x += (dx / d) * s; w.z += (dz / d) * s;
        hg.rotation.y = Math.atan2(dx, dz);
        poseHumanoid(hm, 'walk', this.t * 7.5);
      } else if (sv > 0 && !w.done) {
        // over to Dustin, as he talks, his head to the camera; he stops to look back at the drop
        w.there = true;
        const [x, z, dir] = along(STROLL, sv), moving = Math.hypot(x - w.x, z - w.z) > 1e-4;
        w.x = x; w.z = z;
        if (sv >= 1) w.done = true;
        let r = dir - hg.rotation.y;
        hg.rotation.y += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, k * 3);
        poseHumanoid(hm, moving ? 'walk' : 'still', this.t * 3.2, 0.4);
        const to = this.glance ? Math.atan2(0 - w.x, DROP.z - w.z) : Math.atan2(cam.position.x - w.x, cam.position.z - w.z);
        r = to - hg.rotation.y;
        this.strollHead = (this.strollHead || 0) + (clamp(Math.atan2(Math.sin(r), Math.cos(r)), -1.4, 1.4) - (this.strollHead || 0)) * Math.min(1, k * 6);
        hm.parts.head.rotation.y = this.strollHead;
        hm.parts.armR.rotation.set(-1.1, 0, 0.25); // the cigarette, held up
      } else {
        w.there = true;
        const to = Math.atan2(cam.position.x - w.x, cam.position.z - w.z);
        let r = to - hg.rotation.y;
        r = Math.atan2(Math.sin(r), Math.cos(r));
        hg.rotation.y += r * Math.min(1, k * 4);
        this.glanceAmt = (this.glanceAmt || 0) + ((this.glance ? 1 : 0) - (this.glanceAmt || 0)) * Math.min(1, k * 5);
        poseHumanoid(hm, this.glanceAmt > 0.02 ? 'glance' : 'host', this.t, this.glanceAmt);
      }
      hg.position.set(w.x, STAGE_Y + 0.02, w.z);
      hg.scale.setScalar(hm.scale);
      this.talk -= k;
      if (hm.faces) hm.faceMat.map = hm.faces[this.talk > 0 && ((this.t * 8) | 0) % 2 ? 1 : 0];
      this.puff(k);
    }

    // the show's red drop flies out, and then his flies in where it hung
    const rd = show.drop.position;
    if (this.redOut) rd.y += (RED.out - rd.y) * Math.min(1, k * 1.5);
    show.drop.visible = rd.y < 10.5;
    if (this.feedOn) this.dropY += (DROP.in - this.dropY) * Math.min(1, k * 1.6);
    this.drop.position.set(0, this.dropY, DROP.z);
    this.drop.visible = this.dropY < 10.5;

    // the studio camera, pushed down the aisle from behind us to its place at the front of the house
    if (this.dolly != null) {
      this.dolly = Math.min(1, this.dolly + k / CAM.secs);
      const m = smooth(this.dolly), sc = this.cam, og = this.op.group;
      sc.position.set(CAM.from[0] + (CAM.x - CAM.from[0]) * m, 0, CAM.from[1] + (CAM.z - CAM.from[1]) * m);
      sc.updateMatrixWorld(true);
      og.position.copy(sc.localToWorld(_a.set(0, 0.02, 0.95)));
      if (this.dolly < 1) poseHumanoid(this.op, 'push', this.t * 7.5, 0.6);
      else poseHumanoid(this.op, 'push', 0, 0);
    }

    // a cut to black
    if (this.step === 'black') fx.dark = this.black;
  },

  /** The smoke from his cigarette: a few wisps that rise, drift and go. */
  puff(k) {
    const cam = G.gfx.camera;
    this.ember.getWorldPosition(_a);
    for (const m of this.smoke) {
      m.userData.age += k / 2.4;
      if (m.userData.age >= 1) { m.userData.age -= 1; m.userData.at = _a.clone(); m.userData.drift = rand(-0.06, 0.06); }
      const a = m.userData.age, from = m.userData.at || _a;
      m.position.set(from.x + Math.sin(a * 5 + from.x) * 0.04 + m.userData.drift * a, from.y + a * 0.55, from.z + Math.cos(a * 4) * 0.03);
      m.quaternion.copy(cam.getWorldQuaternion(_q));
      m.scale.setScalar(0.6 + a * 2.4);
      m.material.opacity = 0.32 * (1 - a) * Math.min(1, a * 6);
      m.visible = this.host.group.visible;
    }
  },

  /**
   * Before each frame is drawn: the scene from the studio camera, with the drop
   * showing the tube's last picture, then through the tube into the other one,
   * which the drop then shows. Only while the scene has its drop.
   */
  feedPass(renderer) {
    if (!this.on || !this.feedOn) return;
    const [last, next] = this.feed, s = this.studio;
    s.position.set(CAM.x, CAM.lens, CAM.z - 0.6);
    s.lookAt(CAM.look[0], CAM.look[1], CAM.look[2]);
    s.rotateZ(CAM.roll);
    this.drop.material.map = last.texture;
    renderer.setRenderTarget(this.raw);
    renderer.render(G.gfx.scene, s);
    this.tube.uniforms.tLast.value = last.texture;
    this.tube.uniforms.uTime.value = G.time % 1000;
    renderer.setRenderTarget(next);
    renderer.render(this.tubeScene, G.gfx.postCam);
    this.drop.material.map = next.texture;
    this.feed = [next, last];
  },

  /** Black (or skipped). The day remembers it, everything goes back, and the ending cards come up. */
  finish(skipped = false) {
    if (!this.on) return;
    this.on = false;
    this.ev = [];
    const s = story.theory;
    s.narrated = [...new Set([...(s.narrated || []), this.end])];
    s.stranger = save.endings || 0; // Marge has something to say about it, tomorrow
    saveGame();
    this.tonight = true; // in place of the show report
    G.voice.hush();
    G.gfx.before = null;
    this.feedOn = false;
    this.dolly = null; this.redOut = false;
    this.hide();
    const fx = G.gfx.fx;
    fx.grey = 0; fx.tv = 0; fx.dark = 0;
    G.warmKey = 0;
    const P = G.player;
    P.setThird(this.wasThird);
    P.model.parts.head.rotation.y = 0;
    this.headYaw = 0;
    this.up = false; this.hint = 0;
    show.unhint(); // the mannequins are the actors again
    show.tidy();
    document.body.classList.remove('scene', 'tv');
    G.mode = 'play';
    this.step = skipped ? 'skipped' : 'done';
    const done = this.done;
    this.done = null;
    if (done) done();
  },

  /** Marge's line, the next day, once: ahead of anything else she says. */
  margeLine(npc) {
    const s = story.theory;
    if (npc.id !== 'marge' || s.stranger == null || (save.endings || 0) <= s.stranger) return null;
    delete s.stranger;
    saveGame();
    return NARRATOR.marge;
  },
};
