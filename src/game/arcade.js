/**
 * LOAD-IN! -- a Bonk Monk game. (The cabinet says whatever the publisher is called today.)
 * An original single-screen trusses-and-ladders arcade game, inverted: you are the
 * big guy at the top. No assets: sprites are character grids drawn with fillRect,
 * text is a built-in 3x5 bitmap font, sound is a handful of WebAudio bleeps.
 */
import { BRAND } from '../assets/brand.js';

const W = 256, H = 224;
const FLOOR = 5;                                   // tier 0 is Dustin's catwalk, tier 5 the stage deck
const TIER_Y = [50, 83, 116, 149, 182, 214];
const TIER_SPAN = [[40, 216], [0, 232], [24, 256], [0, 232], [24, 256], [-24, 280]];
const LADDERS = [[76, 180], [44, 148], [100, 212], [52, 164], [84, 196]]; // LADDERS[i] joins tier i and i+1
const MAX_SPOOLS = 4, THROW_COOLDOWN = 0.45;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (list) => list[(Math.random() * list.length) | 0];
const pad = (n) => String(Math.floor(n)).padStart(6, '0');
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Downhill direction of a tier: odd tiers drop to the right, even to the left.
const tierDir = (i) => (i === 0 ? 0 : i % 2 ? 1 : -1);
// Trusses are drawn in 8px steps, so walking height is stepped the same way.
function tierY(i, x) {
  if (i === 0 || i === FLOOR) return TIER_Y[i];
  return TIER_Y[i] + Math.round((tierDir(i) * (Math.floor(x / 8) * 8 + 4 - 128)) / 32);
}

// 3x5 font: one digit (0-7) per glyph row, bit 4 = left pixel.
const FONT = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755',
  I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644',
  Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
  Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616',
  6: '34757', 7: '71222', 8: '75757', 9: '75716', '.': '00002', ',': '00024', '!': '22202',
  '?': '61202', "'": '22000', '-': '00700', ':': '02020', '/': '11244', '(': '24442', ')': '21112',
};
const textW = (str, s = 1) => (str.length * 4 - 1) * s;

// ---------------------------------------------------------------- sprites
// A sprite is rows of palette keys ('.' = clear), compiled into horizontal runs.
function sprite(rows) {
  const runs = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const ch = row[x];
      let n = 1;
      while (row[x + n] === ch) n++;
      if (ch !== '.') runs.push([x, y, n, ch]);
      x += n;
    }
  });
  return { w: rows[0].length, h: rows.length, runs };
}
// Splits a sheet of same-height sprites laid side by side (space separated) into row lists.
function columns(rows) {
  const cells = rows.map((r) => r.split(' '));
  return cells[0].map((_, i) => cells.map((c) => c[i]));
}

const D_HEAD = [
  '....rrrrrr....',
  '...rrrrrrrr...',
  '...rrrrrrrr...',
  '...rrssssss...',
  '...rsskssks...',
  '...rssssssss..',
  '...RRRRRRRR...',
  '...RRRRkkkR...',
  '...RRRRRRRR...',
  '....RRRRRR....',
  '.....RRRR.....',
];
const D_TORSO = columns([ // idle, shoving
  '..hhhhhhhhhh.. ..hhhhhhhhhh..',
  '.hhhhhhhhhhhh. .hhhhhhhhhhhhh',
  '.hhhhhhhhhhhh. .hhhhhhhhhhhss',
  '.hh.hhhhhh.hh. .hh.hhhhhhhhss',
  '.hh.hhhhhh.hh. .hh.hhhhhh....',
  '.hh.hhhhhh.hh. .hh.hhhhhh....',
  '.ss.hhhhhh.ss. .ss.hhhhhh....',
  '....yyyyyy.... ....yyyyyy....',
]);
const D_LEGS = columns([ // standing, striding
  '....jjjjjj.... ....jjjjjj....',
  '....jjjjjj.... ....jjjjjj....',
  '....jj..jj.... ...jjj..jj....',
  '....jj..jj.... ...jj...jjj...',
  '....jj..jj.... ..jjj....jj...',
  '....jj..jj.... ..jj.....jjj..',
  '....jj..jj.... ..jj......jj..',
  '....ooo.ooo... ..ooo.....ooo.',
]);
const DUSTIN = D_TORSO.map((t) => D_LEGS.map((l) => sprite([...D_HEAD, ...t, ...l]))); // [torso][legs]
const DUSTIN_PAL = { r: '#f05a1e', R: '#c23c10', s: '#f2bc94', k: '#2a0c08', h: '#4e566e', y: '#d0a838', j: '#3a4c9c', o: '#8c5c2c' };

// Climbers share one body; palettes and a prop or two tell them apart.
// Frames: walk A, walk B, climb (back view, mirrored for its second frame), jazz-hands pose, T-pose.
const [C_WALK_A, C_WALK_B, C_CLIMB, C_POSE, C_TPOSE] = columns([
  '..hhhh.. ..hhhh.. s.hhhh.. ..hhhh.s ....hhhh....',
  '.hhhhhh. .hhhhhh. s.hhhh.s .hhhhhhs ...hhhhhh...',
  '.hsssks. .hsssks. c.hhhh.c .hsssksc ...skssks...',
  '..sssss. ..sssss. c..ss..c ..sssssc ...ssssss...',
  '..aaaa.. ..aaaa.. ccaaaacc ..aaaac. ....aaaa....',
  '.cccccc. .cccccc. .cccccc. sccccc.. ssccccccccss',
  'sccccccs .cccccc. ..cccc.. .scccc.. ....cccc....',
  's.cccc.s .sccccs. ..cccc.. ..cccc.. ....cccc....',
  '..cccc.. ..cccc.. ..cccc.. ..cccc.. ....cccc....',
  '..pppp.. ..pppp.. ..pppp.. ..pppp.. ....pppp....',
  '..p..p.. ..pppp.. ..p..p.. ..p..p.. ....p..p....',
  '..p..p.. ...pp... .pp..p.. ..p..p.. ....p..p....',
  '.pp..p.. ...pp... .f...p.. .pp..pp. ....p..p....',
  '.ff..ff. ..fff... .....f.. .ff..ff. ...ff..ff...',
]).map(sprite);
const SPOOL = sprite([
  '...tttt...',
  '.tttttttt.',
  '.ttoooott.',
  'ttoooooott',
  'ttoottoott',
  'ttoottoott',
  'ttoooooott',
  '.ttoooott.',
  '.tttttttt.',
  '...tttt...',
]);
const SPOOL_PAL = { t: '#dcae68', o: '#566078' };
const CUP = sprite(['wwwww..', 'wbbbwww', 'wwwww.w', 'wwwwwww', '.www...']);

const SKINS = ['#f2bc94', '#d39762', '#a06a3e', '#f8d4b4'];
const TYPES = {
  intern: { label: 'INTERN', speed: 40, climb: 32, hp: 1, pts: 100, jump: 0.5,
    pal: { h: '#8a5424', c: '#5cdc4c', a: '#5cdc4c', p: '#bca474', f: '#e8e8e8' } },
  actor: { label: 'ACTOR', speed: 30, climb: 26, hp: 1, pts: 150, jump: 0.36,
    pal: { h: '#f4dc4c', c: '#ec4cbc', a: '#f8f8f8', p: '#8050d0', f: '#f8f8f8' } },
  director: { label: 'DIRECTOR', speed: 19, climb: 18, hp: 2, pts: 300, jump: 0,
    pal: { h: '#5c64b8', c: '#a4a4b4', a: '#f8d030', p: '#646c7c', f: '#c4c4c4' } },
  board: { label: 'BOARD MEMBER', speed: 23, climb: 20, hp: 1, pts: 500, jump: 0,
    pal: { h: '#d4d4dc', c: '#3c64d8', a: '#e83434', p: '#2c4494', f: '#909090' } },
};
const SHOTS = { // r = half height, hw = half width
  spool: { r: 5, hw: 5, speed: 92 }, case: { r: 6, hw: 10, speed: 78 }, bag: { r: 4, hw: 4, speed: 0 },
};

const QUESTIONS = [
  "CAN'T YOU JUST...?", 'IS IT SUPPOSED TO DO THAT?', 'QUICK QUESTION', "IT'S THE SAME AS DUCT TAPE",
  'MORE BLUE BUT WARMER', 'WHERE DO I STAND?', 'ARE YOU THE JANITOR?', 'DO WE NEED ALL THESE CABLES?',
  'CAN IT BE DONE BY TONIGHT?', 'IS THE WIFI DOWN?', 'WHAT DOES THIS BUTTON DO?', 'CAN WE FLY THE PIANO?',
  'I MOVED SOME PLUGS, OK?', 'IS GAFF TAPE FREE?', 'CAN YOU MAKE IT POP?', 'MY MIC IS ON, RIGHT?',
  'WHO PAINTED THE FLOOR?', 'DO YOU HAVE A CHARGER?', 'CAN THE FOG SMELL NICER?', "WE CUT ACT TWO. THAT'S OK?",
  'WHY IS IT SO DARK BACK HERE?', 'IT WORKED AT MY OLD THEATRE',
];
const REPLIES = ['NO.', 'NO. NEXT.', 'READ THE CALLBOARD.', "IT'S IN THE EMAIL.", 'ASK STAGE MANAGEMENT.'];
const GELS = ['#ff4848', '#48a8ff', '#ffd448', '#ff68d8', '#58e888'];

// Background loop: 32 steps of MIDI notes (0 = rest). Own composition, D minor-ish.
const BASS = [38, 0, 38, 50, 0, 38, 45, 0, 41, 0, 41, 53, 0, 41, 48, 0, 43, 0, 43, 55, 0, 43, 50, 0, 45, 0, 45, 57, 45, 0, 49, 0];
const LEAD = [74, 0, 77, 0, 76, 74, 0, 69, 72, 0, 0, 77, 0, 76, 72, 0, 74, 0, 79, 0, 77, 74, 0, 70, 76, 0, 73, 0, 69, 0, 0, 0];

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', KeyD: 'right', d: 'right', D: 'right',
  Space: 'action', ' ': 'action', Enter: 'action', NumpadEnter: 'action',
  KeyZ: 'action', z: 'action', Z: 'action', KeyE: 'action', e: 'action', E: 'action',
  Escape: 'exit', KeyQ: 'exit', q: 'exit', Q: 'exit',
};
const ROT = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]]; // quarter turns

function makeClimber(type, x, y, face) {
  const T = TYPES[type];
  return {
    type, x, y, face, tier: FLOOR, state: 'walk', hp: T.hp, target: null, dead: false,
    anim: Math.random(), inv: 0, jump: 0, stun: 0, wait: 0, flick: 0, spin: 0, vx: 0, vy: 0,
    seen: new Set(), shield: type === 'board', cycle: 2.5 + Math.random(), err: 0, errDir: 1,
    tpose: false, pal: { k: '#181820', s: pick(SKINS), ...T.pal },
  };
}

export class ArcadeGame {
  constructor(canvas, opts) {
    this.opts = opts || {};
    this.canvas = canvas;
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.input = { left: false, right: false, action: false, exit: false };
    this._keys = { left: false, right: false, action: false, exit: false };
    this._taps = {};                               // presses latched until the next update()
    this._storageKey = this.opts.storageKey || 'dustinsim.arcade.hi';
    this._hi = 0;
    try { this._hi = Math.max(0, parseInt(localStorage.getItem(this._storageKey), 10) || 0); } catch (e) { /* no storage */ }
    this._score = 0;
    this._active = false;
    this._exited = false;
    this._mode = 'title';
    this._t = 0;
    this._frame = 0;
    this._ids = 0;
    this._ac = this.opts.audioCtx || null;
    this._master = null;
    this._musicOn = false;
    this._cast = Object.keys(TYPES).map((type) => makeClimber(type, 0, 0, 1)); // title screen extras
    this._onKeyDown = (e) => this._key(e, true);
    this._onKeyUp = (e) => this._key(e, false);
    this._onBlur = () => this._clearKeys();
    this._resetWorld();
  }

  get score() { return this._score; }
  get highScore() { return this._hi; }
  get active() { return this._active; }

  start() {
    if (this._active) return;
    this._active = true;
    this._exited = false;
    this._mode = 'title';
    this._t = 0;
    this._clearKeys();
    this._prevAction = this._prevExit = true;      // anything already held must be released first
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    if (!this._ac) return;
    try {
      this._master = this._ac.createGain();
      this._master.gain.value = 0.22;
      this._master.connect(this.opts.audioDest || this._ac.destination);
    } catch (e) { this._master = null; }
  }

  stop() {
    if (!this._active) return;
    this._active = false;
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this._clearKeys();
    this._musicOn = false;
    this._commitHi();
    if (!this._master) return;
    try {
      this._master.gain.value = 0;
      this._master.disconnect();                   // cuts off anything still scheduled
    } catch (e) { /* already gone */ }
    this._master = null;
  }

  update(dt) {
    if (!this._active || this._exited) return;
    dt = clamp(+dt || 0, 0, 0.05);
    const k = this._keys, h = this.input || {}, tap = this._taps; // taps: presses shorter than a frame
    const inp = {
      left: k.left || !!tap.left || !!h.left, right: k.right || !!tap.right || !!h.right,
      action: k.action || !!tap.action || !!h.action, exit: k.exit || !!tap.exit || !!h.exit,
    };
    this._taps = {};
    const actionHit = inp.action && !this._prevAction;
    const exitHit = inp.exit && !this._prevExit;
    this._prevAction = inp.action;
    this._prevExit = inp.exit;
    this._t += dt;
    if (exitHit) return this._exit();

    if (this._mode === 'title') {
      if (actionHit && this._t > 0.25) this._newGame();
    } else if (this._mode === 'over') {
      this._overT += dt;
      this._tickFx(dt);
      this.climbers = this.climbers.filter((c) => this._updateClimber(c, dt));
      this.shots = this.shots.filter((s) => this._updateShot(s, dt));
      if (actionHit && this._overT > 0.8) this._newGame();
    } else {
      this._updatePlay(dt, inp);
    }
  }

  render() {
    this._frame++;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this._mode === 'title') return this._renderTitle();
    this._renderPlay();
    if (this._mode === 'over') this._renderOver();
  }

  // ---------------------------------------------------------------- input / lifecycle
  _key(e, down) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const name = KEYMAP[e.code] || KEYMAP[e.key];
    if (!name) return;
    e.preventDefault();
    if (down && e.repeat) return;                  // a key held since before start() must be re-pressed
    this._keys[name] = down;
    if (down) this._taps[name] = true;
  }

  _clearKeys() {
    for (const n in this._keys) this._keys[n] = false;
    this._taps = {};
  }

  _commitHi() {
    if (this._score <= this._hi) return false;
    this._hi = this._score;
    try { localStorage.setItem(this._storageKey, String(this._hi)); } catch (e) { /* no storage */ }
    return true;
  }

  _exit() {
    this._exited = true;                           // inert until the host calls start() again
    this._musicOn = false;
    this._commitHi();
    if (typeof this.opts.onExit === 'function') this.opts.onExit(this._score, this._hi);
  }

  _resetWorld() {
    this.patience = 3;
    this.wave = 0;
    this.climbers = [];
    this.shots = [];
    this.parts = [];
    this.popups = [];
    this.dustin = { x: 128, face: 1, cool: 0.3, shove: 0, inv: 0, walk: 0, moving: false, held: null };
    this.pickup = null;
    this.pickupT = 11;
    this.freeze = null;
    this.banner = null;
    this.toSpawn = 0;
    this.clearT = 0;
    this.speedMul = 1;
    this._hudGlitch = 0;
  }

  _newGame() {
    this._resetWorld();
    this._score = 0;
    this._mode = 'play';
    this._newHi = false;
    this._musicOn = true;
    this._step = 0;
    this._nextNote = 0;
    this._startWave(1);
    this._sfx('start');
  }

  _startWave(n) {
    this.wave = n;
    this.toSpawn = Math.min(5 + 2 * n, 25);
    this.spawnT = 1.4;
    this.spawnGap = Math.max(0.8, 3.2 - 0.4 * n);
    this.speedMul = Math.min(2, 1 + 0.13 * (n - 1));
    this.clearT = 0;
    this.banner = { text: `WAVE ${n} - PLACES PLEASE`, t: 1.8 };
  }

  _gameOver() {
    this._mode = 'over';
    this._overT = 0;
    this._musicOn = false;
    this.freeze = null;
    this._newHi = this._commitHi();
    this._sfx('over');
    if (typeof this.opts.onScore === 'function') this.opts.onScore(this._score);
  }

  // ---------------------------------------------------------------- simulation
  _updatePlay(dt, inp) {
    this._tickFx(dt);
    if (this.freeze) return this._updateFreeze(dt);
    this._playMusic();
    const d = this.dustin;
    const mv = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    d.moving = mv !== 0;
    if (mv) {
      d.face = mv;
      d.x = clamp(d.x + mv * 74 * dt, 46, 210);
      d.walk += dt;
    }
    d.cool -= dt;
    d.shove -= dt;
    d.inv -= dt;
    if (inp.action && d.cool <= 0) this._throw();  // holding auto-repeats at the cooldown rate
    this._updatePickup(dt);
    this._updateWave(dt);
    this.climbers = this.climbers.filter((c) => this._updateClimber(c, dt));
    this.shots = this.shots.filter((s) => this._updateShot(s, dt));
    this._collide();
  }

  _tickFx(dt) {
    this.popups = this.popups.filter((p) => { p.y -= 14 * dt; return (p.t -= dt) > 0; });
    this.parts = this.parts.filter((p) => {
      p.vy += 300 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return (p.t -= dt) > 0;
    });
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
    // jank: the score display briefly forgets how numbers work
    if (this._hudGlitch > 0) this._hudGlitch -= dt;
    else if (Math.random() < dt / 70) this._hudGlitch = 0.25;
  }

  _spoolsOut() { return this.shots.reduce((n, s) => n + (s.kind === 'spool' ? 1 : 0), 0); }

  _throw() {
    const d = this.dustin;
    let kind = 'spool';
    if (d.held) {
      kind = d.held.kind;
      if (--d.held.n <= 0) d.held = null;
    } else if (this._spoolsOut() >= MAX_SPOOLS) return;
    d.cool = THROW_COOLDOWN;
    d.shove = 0.16;
    this.shots.push({
      id: ++this._ids, kind, x: clamp(d.x + d.face * 11, 42, 214), y: TIER_Y[0] - SHOTS[kind].r,
      dir: d.face, tier: 0, mode: kind === 'bag' ? 'drop' : 'roll', vy: 0, hits: 0, rot: 0, hop: 0,
    });
    this._sfx(kind === 'spool' ? 'throw' : 'heavy');
  }

  // Now and then the fly system lowers something better than a spool onto the catwalk.
  _updatePickup(dt) {
    const d = this.dustin, p = this.pickup;
    if (!p) {
      if ((this.pickupT -= dt) > 0 || d.held) return;
      let x = 56 + Math.random() * 144;
      if (Math.abs(x - d.x) < 30) x = d.x < 128 ? d.x + 50 : d.x - 50;
      this.pickup = { kind: Math.random() < 0.5 ? 'case' : 'bag', x: Math.round(x), y: 16, t: 10 };
      return;
    }
    const rest = TIER_Y[0] - SHOTS[p.kind].r;
    p.y = Math.min(p.y + 44 * dt, rest);
    p.t -= dt;
    if (p.y >= rest - 6 && Math.abs(p.x - d.x) < 10) {
      d.held = { kind: p.kind, n: p.kind === 'bag' ? 3 : 1 };
      this._popup(p.kind === 'bag' ? 'SANDBAGS X3' : 'ROAD CASE!', p.x, 30, '#58e888');
      this._sfx('pickup');
      this.pickup = null;
      this.pickupT = 13 + Math.random() * 8;
    } else if (p.t <= 0) {
      this.pickup = null;
      this.pickupT = 9 + Math.random() * 8;
    }
  }

  _updateWave(dt) {
    const alive = this.climbers.reduce((n, c) => n + (c.dead ? 0 : 1), 0);
    if (this.clearT > 0) {
      if ((this.clearT -= dt) <= 0) this._startWave(this.wave + 1);
    } else if (this.toSpawn > 0) {
      if ((this.spawnT -= dt) > 0 || alive >= 5 + this.wave) return;
      this.toSpawn--;
      this.spawnT = this.spawnGap * (0.7 + Math.random() * 0.6);
      const left = Math.random() < 0.5;
      const c = makeClimber(this._pickType(), left ? -8 : W + 8, TIER_Y[FLOOR], left ? 1 : -1);
      c.tpose = Math.random() < 0.04;              // jank: the animation rig didn't load. He slides.
      this.climbers.push(c);
    } else if (!alive) {
      const bonus = 500 * this.wave;
      this._score += bonus;
      this.clearT = 2.8;
      this.banner = { text: `WAVE ${this.wave} CLEAR - 10 MIN BREAK`, sub: `BONUS ${bonus}`, t: 2.8 };
      this._sfx('clear');
    }
  }

  _pickType() {
    const w = this.wave, r = Math.random();
    if (w === 1) return this.toSpawn === 0 ? 'director' : r < 0.5 ? 'intern' : 'actor';
    if (w >= 3 && r < Math.min(0.24, 0.08 + 0.03 * w)) return 'board';
    if (r < 0.45) return 'director';
    return r < 0.75 ? 'intern' : 'actor';
  }

  // Returns false when the climber should be removed.
  _updateClimber(c, dt) {
    const T = TYPES[c.type], d = this.dustin;
    if (c.dead) {
      c.vy += 420 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.spin += dt;
      return c.y < H + 30;
    }
    c.inv -= dt;
    c.anim += dt;
    if (c.jump > 0) c.jump -= dt;
    if (c.flick > 0) c.flick -= dt;
    else if (Math.random() < 0.02 * dt) c.flick = 0.4; // jank: sprite flicker
    if (c.stun > 0) { c.stun -= dt; return true; }

    if (c.state === 'climb') {
      c.y -= T.climb * this.speedMul * dt;
      const top = tierY(c.tier - 1, c.x);
      if (c.y > top) return true;
      c.y = top;
      c.tier--;
      c.state = 'walk';
      c.target = null;
      if (c.tier === 0) c.wait = 0.4;              // a beat to look around before pestering
      return true;
    }

    // Hop over an incoming spool, decided once per spool. Cases and sandbags can't be hopped.
    if (T.jump > 0 && c.jump <= 0 && !c.tpose) {
      for (const s of this.shots) {
        if (s.kind !== 'spool' || s.mode !== 'roll' || s.tier !== c.tier || c.seen.has(s.id)) continue;
        const dx = c.x - s.x;
        if (dx * s.dir <= 0 || Math.abs(dx) > 18) continue;
        c.seen.add(s.id);
        const chance = Math.min(0.8, T.jump + 0.05 * (this.wave - 1)) * (c.tier === 0 ? 0.5 : 1);
        if (Math.random() < chance) { c.jump = 0.5; c.wait = 0; break; }
      }
    }
    if (c.wait > 0) { c.wait -= dt; return true; }
    if (c.type === 'board') {
      // clipboard up = spool-proof; he stops now and then to take notes
      if ((c.cycle -= dt) <= 0) { c.shield = !c.shield; c.cycle = c.shield ? 2.6 + Math.random() * 1.2 : 1.5; }
      if (!c.shield) return true;
    }
    if (c.type === 'actor' && c.jump <= 0 && Math.random() < 0.12 * dt) { c.wait = 0.9; return true; }

    let tx = d.x;
    if (c.tier > 0) {
      if (c.target == null) {
        const ls = LADDERS[c.tier - 1];
        const nearest = Math.abs(ls[0] - c.x) < Math.abs(ls[1] - c.x) ? ls[0] : ls[1];
        c.target = c.type === 'intern' || Math.random() < 0.3 ? pick(ls) : nearest;
      }
      tx = c.target;
    } else if (Math.abs(tx - c.x) < 9) {
      if (d.inv <= 0 && this._mode === 'play') this._ask(c);
      return true;
    }
    let dir = Math.sign(tx - c.x) || 1;
    if (c.type === 'intern') {                     // erratic: bursts of walking the wrong way
      if ((c.err -= dt) <= 0) { c.errDir = Math.random() < 0.22 ? -1 : 1; c.err = 0.25 + Math.random() * 0.5; }
      dir *= c.errDir;
    }
    const step = T.speed * this.speedMul * (c.tpose ? 1.25 : 1) * dt;
    if (c.tier > 0 && Math.abs(tx - c.x) <= step && dir === Math.sign(tx - c.x)) {
      c.x = tx;
      c.state = 'climb';
    } else {
      const [a, b] = TIER_SPAN[c.tier];
      c.x = clamp(c.x + dir * step, a + 3, b - 3);
      c.face = dir;
    }
    c.y = tierY(c.tier, c.x);
    return true;
  }

  // Returns false when the shot should be removed.
  _updateShot(s, dt) {
    const S = SHOTS[s.kind];
    if (s.hop > 0) s.hop -= dt;
    if (s.mode === 'drop') {                       // sandbag: straight down through everything
      s.vy += 520 * dt;
      s.y += s.vy * dt;
      if (s.y < TIER_Y[FLOOR] - S.r) return true;
      this._burst(s.x, TIER_Y[FLOOR] - 2, '#c8b078', 5);
      this._sfx('bounce');
      return false;
    }
    if (s.mode === 'roll') {
      const px = s.x, v = S.speed * (1 + s.tier * 0.05);
      s.x += s.dir * v * dt;
      s.rot += (s.dir * v * dt) / 5;
      s.y = tierY(s.tier, s.x) - S.r;
      if (s.tier === FLOOR) return s.x > -16 && s.x < W + 16;
      const [a, b] = TIER_SPAN[s.tier];
      if (s.x < a - 2 || s.x > b + 2) {
        s.mode = 'fall';
        s.vy = 0;
        s.tier++;
      } else if (s.kind === 'spool') {
        for (const lx of LADDERS[s.tier]) {        // sometimes a spool takes the ladder instead
          if ((px - lx) * (s.x - lx) > 0 || px === s.x) continue;
          if (Math.random() < (s.tier === 0 ? 0.12 : 0.28)) { s.mode = 'ladder'; s.x = lx; s.tier++; break; }
        }
      }
      return true;
    }
    if (s.mode === 'fall') {
      s.vy += 600 * dt;
      s.y += s.vy * dt;
      s.x += s.dir * 28 * dt;
    } else {
      s.y += 64 * dt;
      s.rot += dt * 9;
    }
    const ground = tierY(s.tier, s.x) - S.r;
    if (s.y < ground) return true;
    if (s.tier === FLOOR && s.kind === 'spool') {  // spools don't survive the drop to the deck
      this._burst(s.x, ground, SPOOL_PAL.t, 7);
      this._sfx('thud');
      return false;
    }
    s.y = ground;
    s.mode = 'roll';
    s.dir = tierDir(s.tier) || s.dir || 1;
    s.hop = 0.18;
    this._sfx('bounce');
    return true;
  }

  _collide() {
    for (const s of this.shots) {
      const S = SHOTS[s.kind], spool = s.kind === 'spool';
      for (const c of this.climbers) {
        if (c.dead || c.inv > 0 || c.x < 0 || c.x > W || (spool && c.jump > 0)) continue;
        if (Math.abs(s.x - c.x) > S.hw + 4 || Math.abs(s.y - (c.y - 7)) > 11) continue;
        if (spool && c.shield) {
          if (c.seen.has(s.id)) continue;
          c.seen.add(s.id);
          this._popup('NOPE', c.x, c.y - 24, '#a0a8b8');
          this._sfx('tink');
          continue;
        }
        c.hp -= spool ? 1 : 9;
        if (c.hp > 0) {                            // director: the first hit only costs him the scarf
          c.inv = 0.7;
          c.stun = 0.5;
          this.parts.push({ x: c.x, y: c.y - 10, vx: -s.dir * 30, vy: -90, t: 1.2, c: c.pal.a, w: 4, h: 1 });
          this._sfx('thud');
          continue;
        }
        s.hits++;
        const pts = TYPES[c.type].pts * s.hits;    // combo: each extra victim of one shot is worth more
        this._score += pts;
        this._popup(s.hits > 1 ? `${pts} X${s.hits}` : String(pts), c.x, c.y - 18, s.hits > 1 ? '#50d8ff' : '#ffd448');
        this._knock(c, (s.dir || (Math.random() < 0.5 ? -1 : 1)) * (30 + Math.random() * 40), -130);
        this._sfx('hit', s.hits);
      }
    }
  }

  _knock(c, vx, vy) {
    c.dead = true;
    c.vx = vx;
    c.vy = vy;
  }

  _popup(text, x, y, color) {
    this.popups.push({ text, x: clamp(Math.round(x - textW(text) / 2), 1, W - textW(text) - 1), y, t: 0.9, color });
  }

  _burst(x, y, c, n) {
    for (let i = 0; i < n; i++) {
      this.parts.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 60, t: 0.4 + Math.random() * 0.3, c, w: 1, h: 1 });
    }
  }

  _ask(c) {
    this.patience--;
    this.freeze = { t: 0, who: c, q: pick(QUESTIONS), reply: this.patience > 0 ? pick(REPLIES) : 'I QUIT.', replied: false };
    this.dustin.face = Math.sign(c.x - this.dustin.x) || this.dustin.face;
    this._sfx('ask');
  }

  // The world holds still while the question lands; then Dustin answers and clears the catwalk.
  _updateFreeze(dt) {
    const f = this.freeze, d = this.dustin;
    f.t += dt;
    if (!f.replied && f.t > 1.7) {
      f.replied = true;
      for (const c of this.climbers) {
        if (!c.dead && c.tier === 0 && c.state === 'walk') this._knock(c, (Math.sign(c.x - d.x) || 1) * 80, -150);
      }
      this._sfx(this.patience > 0 ? 'no' : 'quit');
    }
    this.climbers = this.climbers.filter((c) => !c.dead || this._updateClimber(c, dt));
    if (f.t < 2.5) return;
    if (this.patience > 0) {
      this.freeze = null;
      d.inv = 1.5;
      return;
    }
    d.face = -1;                                   // walks out. The catwalk ending early does not stop him.
    d.moving = true;
    d.walk += dt;
    d.x -= 110 * dt;
    if (d.x < -12) this._gameOver();
  }

  // ---------------------------------------------------------------- audio
  _tone(type, f0, f1, dur, vol, delay = 0) {
    const ac = this._ac, m = this._master;
    if (!ac || !m) return;
    try {
      const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(m);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (e) { /* sound is optional */ }
  }

  _notes(type, midis, step, vol) {
    midis.forEach((n, i) => n && this._tone(type, hz(n), hz(n), step * 0.9, vol, i * step));
  }

  _sfx(name, n = 1) {
    switch (name) {
      case 'throw': return this._tone('square', 240, 110, 0.09, 0.4);
      case 'heavy': return this._tone('triangle', 160, 50, 0.22, 0.8);
      case 'bounce': return this._tone('triangle', 150, 70, 0.06, 0.35);
      case 'tink': return this._tone('square', 1500, 1300, 0.04, 0.2);
      case 'thud': return this._tone('square', 200, 90, 0.1, 0.4);
      case 'hit': return this._notes('square', [76 + n * 3, 83 + n * 3], 0.06, 0.4);
      case 'pickup': return this._notes('square', [72, 76, 79, 84], 0.05, 0.35);
      case 'start': return this._notes('square', [62, 66, 69, 74], 0.07, 0.35);
      case 'ask': return this._notes('square', [67, 0, 67, 63, 58], 0.12, 0.45);
      case 'no': return this._tone('square', 130, 80, 0.3, 0.5);
      case 'clear': return this._notes('square', [72, 76, 79, 76, 79, 84], 0.09, 0.4);
      case 'quit': return this._notes('triangle', [50, 49, 48, 47, 46, 45, 38], 0.14, 0.8);
      case 'over': return this._notes('square', [62, 0, 58, 0, 55, 0, 50], 0.16, 0.35);
      default: return undefined;
    }
  }

  // Schedule the loop a little ahead of the audio clock; called every play frame.
  _playMusic() {
    const ac = this._ac;
    if (!ac || !this._master || !this._musicOn || ac.state !== 'running') return;
    const step = Math.max(0.095, 0.15 - 0.006 * this.wave);
    if (this._nextNote < ac.currentTime) this._nextNote = ac.currentTime + 0.02;
    while (this._nextNote < ac.currentTime + 0.1) {
      const i = this._step++ % BASS.length, at = this._nextNote - ac.currentTime;
      if (BASS[i]) this._tone('triangle', hz(BASS[i]), hz(BASS[i]), step * 0.9, 0.55, at);
      if (LEAD[i]) this._tone('square', hz(LEAD[i]), hz(LEAD[i]), step * 0.8, 0.11, at);
      this._nextNote += step;
    }
  }

  // ---------------------------------------------------------------- drawing helpers
  _rect(color, x, y, w, h) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  _text(str, x, y, color = '#fff', s = 1) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    for (const ch of String(str)) {
      const g = FONT[ch] || '';
      for (let r = 0; r < g.length; r++) {
        const bits = +g[r];
        if (bits & 4) ctx.fillRect(x, y + r * s, s, s);
        if (bits & 2) ctx.fillRect(x + s, y + r * s, s, s);
        if (bits & 1) ctx.fillRect(x + 2 * s, y + r * s, s, s);
      }
      x += 4 * s;
    }
  }

  _ctext(str, y, color, s = 1, dx = 0) {
    this._text(str, Math.round((W - textW(str, s)) / 2) + dx, y, color, s);
  }

  // Draws a sprite with its bottom-centre at (x, y); q = quarter turns about its middle.
  _spr(spr, x, y, pal, flip = false, q = 0, tint = null) {
    const ctx = this.ctx, m = ROT[q & 3], fx = flip ? -1 : 1;
    const ox = spr.w >> 1, oy = spr.h >> 1;
    ctx.setTransform(m[0] * fx, m[1] * fx, m[2], m[3], Math.round(x), Math.round(y) - (spr.h - oy));
    for (const [rx, ry, n, ch] of spr.runs) {
      const col = tint || pal[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(rx - ox, ry - oy, n, 1);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  _truss(x0, x1, yAt) {
    for (let x = x0; x < x1; x += 8) {
      const y = yAt(x);
      this._rect('#aeb8d0', x, y, 8, 1);
      this._rect('#5c6888', x, y + 5, 8, 1);
      this.ctx.fillStyle = '#3e4864';
      for (let k = 0; k < 4; k++) {
        this.ctx.fillRect(x + k, y + 1 + k, 1, 1);
        this.ctx.fillRect(x + 4 + k, y + 4 - k, 1, 1);
      }
    }
  }

  _lights() {
    this._rect('#585c6e', 0, 9, W, 1);
    [22, 62, 104, 152, 194, 234].forEach((x, i) => {
      this._rect('#585c6e', x, 10, 1, 2);
      this._rect('#343846', x - 3, 12, 7, 4);
      this._rect(GELS[(i + ((this._t * 1.5) | 0)) % GELS.length], x - 2, 16, 5, 1);
      this.ctx.fillRect(x - 1, 17, 3, 1);
    });
  }

  _bubble(text, ax, tailTo) {
    const w = textW(text) + 8, h = 11, y = 11;
    const x = clamp(Math.round(ax - w / 2), 2, W - w - 2);
    this._rect('#fff', x + 1, y, w - 2, h);
    this.ctx.fillRect(x, y + 1, w, h - 2);
    this.ctx.fillRect(clamp(Math.round(ax), x + 3, x + w - 5), y + h, 2, Math.max(1, tailTo - y - h));
    this._text(text, x + 4, y + 3, '#101018');
  }

  _drawShot(kind, x, y, rot) {
    x = Math.round(x);
    y = Math.round(y);
    if (kind === 'spool') {
      this._spr(SPOOL, x, y + 5, SPOOL_PAL);
      for (const a of [rot, rot + Math.PI]) {      // two rim marks so you can see it roll
        this._rect('#7c5424', Math.round(x - 0.5 + Math.cos(a) * 4), Math.round(y - 0.5 + Math.sin(a) * 4), 1, 1);
      }
    } else if (kind === 'case') {
      this._rect('#c8d0dc', x - 10, y - 6, 20, 11);
      this._rect('#2c3446', x - 9, y - 5, 18, 9);
      this._rect('#c8d0dc', x - 10, y - 1, 20, 1);
      this._rect('#e8c030', x - 5, y - 2, 2, 3);
      this.ctx.fillRect(x + 3, y - 2, 2, 3);
      this._rect('#808890', x - 8, y + 5, 3, 1);
      this.ctx.fillRect(x + 5, y + 5, 3, 1);
    } else {
      this._rect('#806c3c', x - 1, y - 4, 3, 2);
      this._rect('#ccb47c', x - 3, y - 2, 7, 5);
      this.ctx.fillRect(x - 2, y + 3, 5, 1);
      this._rect('#a08c54', x + 2, y - 1, 1, 4);
    }
  }

  _drawClimber(c) {
    if (c.flick > 0 && this._frame & 1) return;
    const f = c.face < 0 ? -1 : 1;
    const tint = c.inv > 0 && this._frame & 2 ? '#fff' : null;
    let y = c.y;
    if (c.dead) return this._spr(C_TPOSE, c.x, y, c.pal, false, (c.spin * 12) | 0);
    if (c.tpose) return this._spr(C_TPOSE, c.x, y, c.pal);
    if (c.jump > 0) y -= Math.sin(Math.PI * (1 - c.jump / 0.5)) * 13;
    const climbing = c.state === 'climb';
    const still = c.wait > 0 || c.stun > 0 || (c.type === 'board' && !c.shield);
    let spr = (c.anim * 8) & 1 ? C_WALK_A : C_WALK_B;
    if (climbing) spr = C_CLIMB;
    else if (c.jump > 0 || (c.wait > 0 && c.type === 'actor')) spr = C_POSE;
    else if (still) spr = C_WALK_A;
    const pal = c.type === 'director' && c.hp < 2 ? { ...c.pal, a: c.pal.c } : c.pal;
    this._spr(spr, c.x, y, pal, climbing ? ((c.y / 5) & 1) === 1 : f < 0, 0, tint);

    // props, in facing-right coords relative to the feet, mirrored by f
    const cx = Math.round(c.x), cy = Math.round(y);
    const prop = (col, a, dy, w, h) => this._rect(col, f > 0 ? cx + a : cx - a - w, cy + dy, w, h);
    if (c.type === 'director' && c.hp > 1 && !climbing) {
      prop(pal.a, -6, -10, 2, 1);                  // scarf tail, fluttering
      prop(pal.a, -7, -10 + ((c.anim * 6) & 1), 1, 1);
    } else if (c.type === 'board' && c.shield) {   // clipboard held overhead
      prop('#c89858', -3, -20, 6, 5);
      prop('#f8f8f8', -2, -19, 4, 3);
      prop(pal.s, -1, -15, 2, 1);
    } else if (c.type === 'board') {               // clipboard down, taking notes
      prop('#c89858', 2, -9, 4, 5);
      prop('#f8f8f8', 3, -8, 2, 3);
    } else if (c.type === 'intern' && !climbing && c.jump <= 0) {
      prop('#f8f8f8', 4, -8, 2, 2);                // somebody's coffee
    }
  }

  _drawDustin(x, y, d, facepalm) {
    const legs = d.moving ? (d.walk * 7) & 1 : 0;
    this._spr(DUSTIN[d.shove > 0 ? 1 : 0][legs], x, y, DUSTIN_PAL, d.face < 0);
    if (!facepalm) return;
    const cx = Math.round(x), top = y - 27;
    const prop = (col, a, dy, w, h) => this._rect(col, d.face > 0 ? cx + a : cx - a - w, top + dy, w, h);
    prop(DUSTIN_PAL.s, -2, 4, 6, 2);               // hand over eyes
    prop(DUSTIN_PAL.h, 4, 5, 2, 7);
  }

  // ---------------------------------------------------------------- screens
  // Everything that never moves is drawn once and kept as pixels.
  _buildBg() {
    const ctx = this.ctx;
    this._rect('#000', 0, 0, W, H);
    ctx.fillStyle = '#12121c';                     // fly lines on the back wall
    for (let x = 14; x < W; x += 37) ctx.fillRect(x, 10, 1, 204);
    ctx.fillStyle = '#585c6e';                     // chains holding the catwalk
    for (const x of [42, 213]) for (let y = 10; y < TIER_Y[0]; y += 3) ctx.fillRect(x, y, 1, 2);
    LADDERS.forEach((xs, i) => xs.forEach((x) => {
      const y0 = tierY(i, x), y1 = tierY(i + 1, x);
      ctx.fillStyle = '#e8a850';
      for (let y = y0 + 3; y < y1; y += 4) ctx.fillRect(x - 3, y, 6, 1);
      this._rect('#c87830', x - 4, y0, 1, y1 - y0);
      ctx.fillRect(x + 3, y0, 1, y1 - y0);
    }));
    for (let i = 0; i < FLOOR; i++) this._truss(TIER_SPAN[i][0], TIER_SPAN[i][1], (x) => tierY(i, x));
    this._rect('#b47c3c', 0, 214, W, 1);           // stage deck
    this._rect('#6c4622', 0, 215, W, 9);
    this._rect('#422a10', 0, 219, W, 1);
    for (let x = 0; x < W; x += 32) { ctx.fillRect(x + 7, 215, 1, 4); ctx.fillRect(x + 23, 220, 1, 4); }
    this._rect('#70748a', 246, 199, 1, 15);        // ghost light
    ctx.fillRect(244, 213, 5, 1);
    this._rect('#fff4b0', 245, 196, 3, 3);
    this._bg = ctx.getImageData(0, 0, W, H);
  }

  _renderPlay() {
    const d = this.dustin, f = this.freeze, p = this.pickup;
    if (!this._bg) this._buildBg();
    this.ctx.putImageData(this._bg, 0, 0);
    this._lights();
    if (p && (p.t > 2.5 || this._frame & 4)) {     // blinks before it's hauled away
      this._rect('#8a8470', p.x, 10, 1, Math.max(0, Math.round(p.y) - 14));
      this._drawShot(p.kind, p.x, p.y, 0);
    }
    for (const c of this.climbers) this._drawClimber(c);
    for (const s of this.shots) {
      this._drawShot(s.kind, s.x, s.y - (s.hop > 0 ? Math.sin((s.hop / 0.18) * Math.PI) * 3 : 0), s.rot);
    }
    if (!(d.inv > 0 && this._frame & 2)) this._drawDustin(d.x, TIER_Y[0], d, !!f && !f.replied);
    for (const q of this.parts) this._rect(q.c, Math.round(q.x), Math.round(q.y), q.w, q.h);
    for (const q of this.popups) this._text(q.text, q.x, Math.round(q.y), q.color);

    this._text(`SCORE ${this._hudGlitch > 0 ? '   NAN' : pad(this._score)}`, 2, 1, '#fff');
    this._text(`HI ${pad(Math.max(this._hi, this._score))}`, 60, 1, '#ffd448');
    this._text(`WAVE ${this.wave}`, 106, 1, '#50d8ff');
    const left = MAX_SPOOLS - this._spoolsOut();
    if (d.held) this._text(`${d.held.kind === 'bag' ? 'SANDBAG' : 'ROAD CASE'} X${d.held.n}`, 142, 1, '#58e888');
    else this._text(`SPOOLS ${left}`, 142, 1, left ? '#8088a0' : '#ff4848');
    for (let i = 0; i < 3; i++) {                  // patience, measured in coffee
      this._spr(CUP, 232 + i * 9, 7, i < this.patience ? { w: '#f4f4f4', b: '#8a5424' } : { w: '#2c2c38', b: '#2c2c38' });
    }

    if (f && !f.replied) this._bubble(f.q, f.who.x + Math.sign(f.who.x - d.x) * 2, f.who.y - 15);
    else if (f && f.t < 2.9) this._bubble(f.reply, d.x, TIER_Y[0] - 27);
    const b = this.banner;
    if (b && this._mode === 'play') {
      const w = textW(b.text) + 12, h = b.sub ? 21 : 13, x = (W - w) >> 1, y = 92;
      this._rect('#ffd448', x, y, w, h);
      this._rect('#000', x + 1, y + 1, w - 2, h - 2);
      this._ctext(b.text, y + 4, '#fff');
      if (b.sub) this._ctext(b.sub, y + 12, '#ffd448');
    }
  }

  _renderOver() {
    this.ctx.globalAlpha = 0.78;
    this._rect('#000', 0, 22, W, H - 22);
    this.ctx.globalAlpha = 1;
    this._ctext('DUSTIN QUIT.', 58, '#7a1808', 3, 2);
    this._ctext('DUSTIN QUIT.', 56, '#ff4848', 3);
    this._ctext(`SCORE ${pad(this._score)}`, 90, '#fff', 2);
    this._ctext(`HIGH SCORE ${pad(this._hi)}`, 110, '#ffd448');
    if (this._newHi && this._frame & 16) this._ctext('NEW HIGH SCORE!', 122, '#58e888');
    this._ctext(`YOU MADE IT TO WAVE ${this.wave}`, 136, '#8088a0');
    if (this._overT < 0.8) return;
    if ((this._overT * 2) & 1) this._ctext('ACTION: ONE MORE SHOW', 160, '#fff');
    this._ctext('EXIT: GO HOME', 172, '#8088a0');
  }

  _renderTitle() {
    const t = this._t, cast = this._cast;
    this._rect('#000', 0, 0, W, H);
    this._lights();
    this._truss(40, 216, () => 23);
    this._truss(40, 216, () => 61);
    this._ctext('L0AD-IN!', 34, '#8a1c08', 5, 2);     // the zero glyph makes a chunkier O
    this._ctext('L0AD-IN!', 32, '#ffd448', 5);
    this._ctext(`A ${BRAND.name.toUpperCase()} GAME`, 72, '#50d8ff');
    cast.forEach((c, i) => {                       // the cast, and what they're worth
      const T = TYPES[c.type];
      Object.assign(c, { x: i % 2 ? 148 : 52, y: 104 + (i >> 1) * 24, face: 1, dead: false, anim: t });
      this._drawClimber(c);
      this._text(T.label, c.x + 10, c.y - 13, '#fff');
      this._text(`${T.pts} PTS`, c.x + 10, c.y - 6, '#ffd448');
    });
    if ((t * 2) & 1) this._ctext('PRESS ACTION', 140, '#fff');
    this._ctext(`HI ${pad(this._hi)}`, 150, '#ffd448');

    // attract loop: every four seconds Dustin introduces a spool to whoever is next
    const ph = t % 4, gy = 198, meet = 2.39, u = ph - meet;
    this._truss(16, 240, () => gy);
    this._drawDustin(34, gy, { face: 1, moving: false, walk: 0, shove: ph > 0.2 && ph < 0.5 ? 1 : 0 }, false);
    const sx = 46 + (ph - 0.3) * 70;
    if (ph > 0.3) this._drawShot('spool', sx, gy - 5, sx / 5);
    const v = cast[((t / 4) | 0) % cast.length];
    Object.assign(v, { x: 236 - Math.min(ph, meet) * 22, y: gy, face: -1, dead: u > 0, spin: u });
    if (u > 0) Object.assign(v, { x: v.x + u * 50, y: gy - 130 * u + 210 * u * u });
    this._drawClimber(v);
    this._text('DUSTIN (YOU)', 16, 207, '#f05a1e');
    this._ctext('ARROWS/AD MOVE  SPACE SHOVE  ESC QUIT', 216, '#70788c');
  }
}
