import { ArcadeGame } from './arcade.js';
import { RaulkGame } from './raulk.js';
import { save, saveGame, pick } from '../state.js';
import { THREADS } from '../data/cast.js';

// Hosts the 2D overlay games: the LOAD-IN! arcade cabinet, plus two bits of
// actual work (focusing a light, coiling a cable, fixing the fog machine)
// rendered as tiny 2D games.

const W = 256, H = 224;

export class MiniHost {
  constructor(ui, sound) {
    this.ui = ui;
    this.sound = sound;
    this.canvas = ui.el['mini-canvas'];
    this.game = null;
    this.input = { left: false, right: false, action: false, exit: false };
    this._seen = {}; // touch presses the running game has had a frame to read
    this._late = {}; // releases that arrived before that frame
    this.onClose = null;
    this._keys = (e) => this.key(e);
    document.querySelectorAll('#mini-touch [data-m]').forEach((b) => {
      const k = b.dataset.m;
      // A quick tap can start and end between two frames. The press is held
      // until the game has had one update to notice it.
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.input[k] = true; this._seen[k] = false; });
      const up = () => {
        if (this._seen[k] === false) this._late[k] = true;
        else this.input[k] = false;
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
    });
    window.addEventListener('resize', () => this.fit());
    // board games are played with a finger or the mouse
    this.canvas.addEventListener('pointerdown', (e) => {
      const g = this.game;
      if (!g || !g.tap) return;
      e.preventDefault();
      const r = this.canvas.getBoundingClientRect();
      g.tap(((e.clientX - r.left) / r.width) * this.canvas.width, ((e.clientY - r.top) / r.height) * this.canvas.height);
    });
    this.w = W;
    this.h = H;
  }

  /** Games that are not 256 x 224 say so. */
  setSize(w, h) {
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.fit();
  }

  get active() {
    return !!this.game;
  }

  fit() {
    const s = Math.max(1, Math.min((window.innerWidth * 0.96) / this.w, (window.innerHeight * 0.68) / this.h));
    const k = s >= 2 ? Math.floor(s) : s;
    this.canvas.style.width = Math.round(this.w * k) + 'px';
    this.canvas.style.height = Math.round(this.h * k) + 'px';
  }

  key(e) {
    if (!this.game || this.game.ownKeys) return;
    const down = e.type === 'keydown';
    if (this.game.onKey) {
      if (down && this.game.onKey(e)) e.preventDefault();
      return;
    }
    const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'action', Enter: 'action', KeyE: 'action', KeyZ: 'action', Escape: 'exit', KeyQ: 'exit' };
    const k = map[e.code];
    if (!k) return;
    e.preventDefault();
    this.input[k] = down;
  }

  open(kind, onClose, opts = {}) {
    this.onClose = onClose;
    for (const k in this.input) this.input[k] = false;
    this._seen = {};
    this._late = {};
    this.ui.el.mini.hidden = false;
    this.ui.el.mini.dataset.kind = kind;
    this.setSize(W, H);
    window.addEventListener('keydown', this._keys);
    window.addEventListener('keyup', this._keys);
    if (kind === 'arcade') {
      const g = new ArcadeGame(this.canvas, {
        audioCtx: this.sound.ctx || undefined,
        audioDest: this.sound.ctx ? this.sound.master : undefined,
        storageKey: 'dustinsim.arcade.hi',
        onExit: (score, hi) => this.close({ score, hi }),
        onScore: (score) => {
          if (score > (save.arcadeHi || 0)) { save.arcadeHi = score; saveGame(); }
          this.best = Math.max(this.best || 0, score);
        },
      });
      g.ownKeys = true;
      this.best = 0;
      this.game = g;
      this.ui.el['mini-hint'].textContent = 'Move: A / D or arrows   ·   Shove: Space   ·   Leave: Esc';
      g.start();
    } else if (kind === 'raulk') {
      this.game = new RaulkGame(this.canvas, this.sound, (res) => this.close(res), this, opts.foe);
      this.ui.el['mini-hint'].innerHTML =
        'Tap a piece, then where it goes. You move left to right.<br>' +
        '<b>Block</b> 1 forward, captures diagonally · <b>Cross</b> up to 2, straight · <b>Sweep</b> up to 3, diagonal<br>' +
        '<span class="dim">Win by taking everything or holding all four corners. Leave: ' +
        (document.body.classList.contains('touch') ? 'QUIT' : 'Esc') + '</span>';
    } else if (kind === 'focus') {
      this.game = new FocusGame(this.canvas, this.sound, (ok) => this.close({ ok }));
      this.ui.el['mini-hint'].textContent = 'Aim: A / D or arrows   ·   Hold the light on the actor   ·   Give up: Esc';
    } else if (kind === 'fog') {
      this.game = new FogGame(this.canvas, this.sound, (ok) => this.close({ ok }));
      this.ui.el['mini-hint'].textContent = 'Move: A / D or arrows   ·   Pour, press, tape: Space   ·   Give up: Esc';
    } else {
      this.game = new CableGame(this.canvas, this.sound, (ok) => this.close({ ok }));
      this.ui.el['mini-hint'].textContent = 'OVER: A or ←   ·   UNDER: D or →   ·   Give up: Esc';
    }
  }

  close(result) {
    if (!this.game) return;
    const g = this.game;
    this.game = null;
    if (g.stop) g.stop();
    window.removeEventListener('keydown', this._keys);
    window.removeEventListener('keyup', this._keys);
    this.ui.el.mini.hidden = true;
    if (g.ownKeys) result.score = Math.max(result.score || 0, this.best || 0);
    const cb = this.onClose;
    this.onClose = null;
    if (cb) cb(result || {});
  }

  update(dt) {
    const g = this.game;
    if (!g) return;
    if (g.ownKeys) Object.assign(g.input, this.input);
    else g.input = this.input;
    g.update(dt);
    if (this.game === g) g.render();
    for (const k in this._seen) this._seen[k] = true;
    for (const k in this._late) { this.input[k] = false; delete this._late[k]; }
  }
}

// shared drawing helpers ------------------------------------------------------

function text(c, s, x, y, color = '#fff', size = 8, align = 'center') {
  c.font = `bold ${size}px monospace`;
  c.textAlign = align;
  c.textBaseline = 'top';
  c.fillStyle = '#000';
  c.fillText(s, x + 1, y + 1);
  c.fillStyle = color;
  c.fillText(s, x, y);
}

// ------------------------------------------------------------ focus a light ---

const NOTES = [
  ['A LITTLE LEFT.', 60], ['NO. MY LEFT.', 196], ['STAGE LEFT. YOUR OTHER LEFT.', 100, true],
  ['PERFECT. NOW WHERE IT WAS BEFORE.', 60], ['CAN IT BE ON HIM BEFORE HE MOVES?', 170, true],
];

class FocusGame {
  constructor(canvas, sound, done) {
    this.c = canvas.getContext('2d');
    this.c.imageSmoothingEnabled = false;
    this.sound = sound;
    this.done = done;
    this.x = 128;
    this.round = 0;
    this.hold = 0;
    this.t = 0;
    this.endT = 0;
    this.prevExit = true;
  }
  update(dt) {
    this.t += dt;
    const inp = this.input;
    if (inp.exit && !this.prevExit) return this.done(false);
    this.prevExit = inp.exit;
    if (this.endT > 0) {
      this.endT -= dt;
      if (this.endT <= 0) this.done(true);
      return;
    }
    const note = NOTES[this.round];
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    this.x = Math.max(24, Math.min(232, this.x + dir * (note[2] ? -1 : 1) * 70 * dt)); // some notes flip stage left/right
    this.x += Math.sin(this.t * 2.3) * 6 * dt; // the yoke is loose
    const target = note[1] + (this.round === 4 ? Math.sin(this.t * 1.2) * 26 : 0);
    this.target = target;
    if (Math.abs(this.x - target) < 12) {
      this.hold += dt;
      if (this.hold > 1.3) {
        this.hold = 0;
        this.round++;
        this.sound.sfx('select');
        if (this.round >= NOTES.length) {
          this.round = NOTES.length - 1;
          this.endT = 2.2;
          this.sound.sfx('task');
        }
      }
    } else this.hold = Math.max(0, this.hold - dt * 2);
  }
  render() {
    const c = this.c;
    c.fillStyle = '#0a0a12'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#3a0c14'; c.fillRect(0, 40, 22, 130); c.fillRect(234, 40, 22, 130); // curtains
    c.fillStyle = '#2a2018'; c.fillRect(0, 170, W, 54);
    c.fillStyle = '#4a3a2a'; for (let x = 0; x < W; x += 16) c.fillRect(x, 170, 1, 54);
    // beam
    const bx = this.x;
    c.fillStyle = 'rgba(255,240,170,0.16)';
    c.beginPath(); c.moveTo(128, 0); c.lineTo(bx - 22, 176); c.lineTo(bx + 22, 176); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,240,170,0.5)';
    c.beginPath(); c.ellipse(bx, 178, 24, 8, 0, 0, 7); c.fill();
    // actor
    const ax = this.target ?? 128;
    c.fillStyle = '#e8e2cf'; c.fillRect(ax - 4, 146, 8, 16);
    c.fillStyle = '#e9b995'; c.fillRect(ax - 3, 138, 6, 7);
    c.fillStyle = '#5a4632'; c.fillRect(ax - 4, 162, 3, 12); c.fillRect(ax + 1, 162, 3, 12);
    c.fillStyle = '#3a2a1a'; c.fillRect(ax - 3, 136, 6, 3);
    // director's head, in the way, as always
    c.fillStyle = '#111'; c.fillRect(196, 196, 26, 28); c.fillStyle = '#d8d8d8'; c.fillRect(198, 192, 22, 8);
    text(c, 'DIRECTOR:', 128, 8, '#ffd84a');
    text(c, this.endT > 0 ? 'I LIKED IT BETTER BEFORE.' : NOTES[this.round][0], 128, 20, '#fff');
    c.fillStyle = '#333'; c.fillRect(88, 204, 80, 6);
    c.fillStyle = '#40f0a0'; c.fillRect(88, 204, Math.min(80, (this.hold / 1.3) * 80), 6);
    text(c, `NOTE ${this.round + 1}/${NOTES.length}`, 128, 212, '#aab');
  }
}

// -------------------------------------------------------------- coil a cable ---

const KYLE = ['I JUST WRAP IT ROUND MY ELBOW', 'WHY NOT JUST BALL IT UP?', 'IS OVER THE SAME AS UNDER?', 'MY DAD DOES IT DIFFERENT'];

class CableGame {
  constructor(canvas, sound, done) {
    this.c = canvas.getContext('2d');
    this.c.imageSmoothingEnabled = false;
    this.sound = sound;
    this.done = done;
    this.loops = 0;
    this.need = 12;
    this.next = 'left'; // over
    this.prev = { left: true, right: true, exit: true };
    this.msg = 'OVER, UNDER. OVER, UNDER.';
    this.shake = 0;
    this.endT = 0;
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt);
    const inp = this.input;
    const hit = (k) => inp[k] && !this.prev[k];
    if (hit('exit')) return this.done(false);
    if (this.endT > 0) {
      this.endT -= dt;
      if (this.endT <= 0) this.done(true);
    } else {
      for (const k of ['left', 'right']) {
        if (!hit(k)) continue;
        if (k === this.next) {
          this.loops++;
          this.next = this.next === 'left' ? 'right' : 'left';
          this.sound.sfx('blip');
          if (this.loops % 4 === 0) this.msg = pick(['NICE.', 'IT LIES FLAT. AS INTENDED.', 'TEXTBOOK.']);
          if (this.loops >= this.need) { this.endT = 2; this.msg = 'A PERFECT COIL. NOBODY SAW.'; this.sound.sfx('task'); }
        } else {
          this.loops = Math.max(0, this.loops - 2);
          this.shake = 0.4;
          this.msg = 'KYLE: ' + pick(KYLE);
          this.sound.sfx('error');
        }
      }
    }
    this.prev.left = inp.left; this.prev.right = inp.right; this.prev.exit = inp.exit;
  }
  render() {
    const c = this.c;
    const sx = this.shake > 0 ? Math.round(Math.sin(this.t * 80) * 3) : 0;
    c.fillStyle = '#16161c'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#2a2a2e'; c.fillRect(0, 150, W, 74);
    c.save(); c.translate(sx, 0);
    // the coil
    c.lineWidth = 3;
    for (let i = 0; i < this.loops; i++) {
      c.strokeStyle = i % 2 ? '#1c1c20' : '#34343c';
      c.beginPath(); c.ellipse(128, 118 - i * 1.5, 34 + (i % 3), 26 + (i % 2), 0, 0, 7); c.stroke();
    }
    // loose end, kinked if you just blew it
    c.strokeStyle = '#34343c'; c.beginPath(); c.moveTo(160, 120);
    for (let x = 160; x < 250; x += 10) c.lineTo(x, 150 + Math.sin(x * 0.2 + (this.shake > 0 ? this.t * 40 : 0)) * (this.shake > 0 ? 14 : 4));
    c.stroke();
    c.restore();
    text(c, 'COIL THE CABLE', 128, 8, '#ffd84a');
    text(c, this.msg, 128, 22, '#fff');
    const over = this.next === 'left';
    c.fillStyle = over ? '#40f0a0' : '#333'; c.fillRect(30, 176, 80, 26);
    c.fillStyle = !over ? '#40f0a0' : '#333'; c.fillRect(146, 176, 80, 26);
    text(c, '< OVER', 70, 185, over ? '#000' : '#888');
    text(c, 'UNDER >', 186, 185, !over ? '#000' : '#888');
    text(c, `${this.loops}/${this.need}`, 128, 208, '#aab');
  }
}

// ------------------------------------------------------ fix the fog machine ---
// Apple juice, with pulp. Three jobs, in the order Dustin said them: drain the
// tank a bucket at a time, flush the line when the pressure is right, and tape
// the hose where it leaks. Kyle watches. The words are THREADS.kyle.game.

const FG = THREADS.kyle.game;

class FogGame {
  constructor(canvas, sound, done) {
    this.c = canvas.getContext('2d');
    this.c.imageSmoothingEnabled = false;
    this.sound = sound;
    this.done = done;
    this.stage = 0; // 0 drain, 1 flush, 2 tape
    this.count = 0; // done in this stage, of three
    this.msg = FG.how[0];
    this.t = 0;
    this.shake = 0;
    this.endT = 0;
    this.prev = { action: true, exit: true };
    this.bucket = 0; // 0..1
    this.needle = 0; // 0..1, sweeping
    this.zone = 0.62; // where the green starts (it is 0.16 wide)
    this.x = 128; // Dustin's hand along the hose
    this.leak = 60;
  }
  /** Where the tape goes next: for whoever is watching, and the smoke run. */
  get want() { return this.stage === 2 ? this.leak : null; }
  miss() {
    this.shake = 0.4;
    this.msg = 'KYLE: ' + pick(FG.kyle);
    this.sound.sfx('error');
  }
  hit() {
    this.count++;
    this.sound.sfx('blip');
    this.msg = pick(FG.good);
    if (this.count < 3) return;
    this.count = 0;
    this.stage++;
    if (this.stage > 2) {
      this.stage = 2;
      this.count = 3;
      this.endT = 2.2;
      this.msg = FG.win;
      this.sound.sfx('task');
    } else {
      this.msg = FG.how[this.stage];
      this.sound.sfx('select');
    }
  }
  update(dt) {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt);
    const inp = this.input, press = inp.action && !this.prev.action, let_go = !inp.action && this.prev.action;
    if (inp.exit && !this.prev.exit) return this.done(false);
    this.prev.exit = inp.exit;
    this.prev.action = inp.action;
    if (this.endT > 0) {
      this.endT -= dt;
      if (this.endT <= 0) this.done(true);
      return;
    }
    if (this.stage === 0) {
      // hold to pour; a bucket is good between 70% and full, and over the top is the floor
      if (inp.action) {
        this.bucket += dt * 0.55;
        if (this.bucket > 1) { this.bucket = 0; this.miss(); }
      } else if (let_go) {
        if (this.bucket >= 0.7) this.hit();
        else if (this.bucket > 0.05) this.msg = 'MORE THAN THAT.';
        if (this.bucket >= 0.7) this.bucket = 0;
      }
    } else if (this.stage === 1) {
      this.needle = 0.5 + 0.5 * Math.sin(this.t * 2.1);
      if (press) {
        if (this.needle >= this.zone && this.needle <= this.zone + 0.16) { this.hit(); this.zone = 0.15 + Math.random() * 0.6; }
        else this.miss();
      }
    } else {
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      this.x = Math.max(30, Math.min(226, this.x + dir * 90 * dt));
      if (press) {
        if (Math.abs(this.x - this.leak) < 10) { this.hit(); this.leak = 40 + Math.random() * 176; }
        else this.miss();
      }
    }
  }
  render() {
    const c = this.c;
    const sx = this.shake > 0 ? Math.round(Math.sin(this.t * 80) * 3) : 0;
    c.fillStyle = '#15151b'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#2b2620'; c.fillRect(0, 160, W, 64);
    c.save(); c.translate(sx, 0);
    // the machine
    c.fillStyle = '#0c0c10'; c.fillRect(70, 88, 96, 56);
    c.fillStyle = '#2c2c34'; c.fillRect(70, 88, 96, 5);
    c.fillStyle = '#555'; c.fillRect(166, 108, 22, 10);
    c.fillStyle = '#c8d848'; c.fillRect(82, 70, 12, 18); // the juice box, still in it
    c.fillStyle = '#fff'; c.fillRect(84, 73, 8, 4);
    if (this.stage === 0) {
      // the tank, and what is left in it
      const left = 1 - this.count / 3 - (this.bucket * 0.9) / 3;
      c.fillStyle = '#333'; c.fillRect(100, 98, 54, 36);
      c.fillStyle = '#9a6a1e'; c.fillRect(100, 98 + 36 * (1 - Math.max(0, left)), 54, 36 * Math.max(0, left));
      // the bucket
      c.fillStyle = '#566'; c.fillRect(196, 120, 34, 40);
      c.fillStyle = '#9a6a1e'; c.fillRect(198, 158 - 36 * this.bucket, 30, 36 * this.bucket);
      c.fillStyle = '#40f0a0'; c.fillRect(232, 158 - 36, 3, 36 * 0.3); // good from here up
      if (this.input && this.input.action) { c.fillStyle = '#9a6a1e'; c.fillRect(186, 116, 3, 44 - 36 * this.bucket); c.fillRect(186, 116, 14, 3); }
    } else if (this.stage === 1) {
      // the pressure gauge
      c.fillStyle = '#222'; c.fillRect(48, 176, 160, 12);
      c.fillStyle = '#40f0a0'; c.fillRect(48 + 160 * this.zone, 176, 160 * 0.16, 12);
      c.fillStyle = '#fff'; c.fillRect(48 + 160 * this.needle - 1, 172, 3, 20);
      // what comes out
      c.fillStyle = 'rgba(200,170,90,0.5)';
      for (let i = 0; i < this.count * 3; i++) c.fillRect(190 + ((i * 13 + this.t * 30) % 50), 100 + ((i * 7) % 20), 5, 3);
    } else {
      // the hose, and where it is leaking
      c.strokeStyle = '#3a3a44'; c.lineWidth = 6; c.beginPath(); c.moveTo(20, 176);
      for (let x = 20; x <= 236; x += 12) c.lineTo(x, 176 + Math.sin(x * 0.08) * 5);
      c.stroke();
      if (this.endT <= 0) {
        c.fillStyle = 'rgba(200,170,90,0.8)';
        for (let i = 0; i < 5; i++) c.fillRect(this.leak - 4 + ((i * 5 + this.t * 40) % 9), 168 - ((i * 9 + this.t * 50) % 22), 2, 3);
      }
      // his hand, and a roll of the right tape
      c.fillStyle = '#e9b995'; c.fillRect(this.x - 5, 186, 10, 9);
      c.fillStyle = '#111'; c.fillRect(this.x - 6, 196, 12, 8); c.fillStyle = '#444'; c.fillRect(this.x - 2, 198, 4, 4);
    }
    c.restore();
    // Kyle, watching
    c.fillStyle = '#3fb7e8'; c.fillRect(14, 120, 18, 30);
    c.fillStyle = '#f2c9a4'; c.fillRect(16, 104, 14, 14);
    c.fillStyle = '#e8d27a'; c.fillRect(15, 100, 16, 6);
    text(c, 'FIX THE FOG MACHINE', 128, 8, '#ffd84a');
    text(c, this.msg, 128, 22, '#fff');
    text(c, `${FG.stages[this.stage]}  ${Math.min(3, this.count)}/3`, 128, 208, '#aab');
    for (let i = 0; i < 3; i++) { c.fillStyle = i < this.stage || this.endT > 0 ? '#40f0a0' : i === this.stage ? '#ffd84a' : '#333'; c.fillRect(104 + i * 18, 40, 12, 4); }
  }
}
