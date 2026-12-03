// RAULK: a strategy game for two, here for one. Dustin plays Dark against the
// house (Light). The rules and the computer opponent are those of the original
// game; only the presentation changed. The board is turned on its side to fit a
// landscape screen: Dark starts on the left and advances to the right.
//
//   Block  1 space forward; captures diagonally forward only
//   Cross  up to 2 spaces in straight lines
//   Sweep  up to 3 spaces on diagonals
//   Cross and Sweep may hop their own pieces, never an enemy's.
//   A Block reaching the far row becomes a Cross. A Cross that reaches the far
//   row and returns home becomes a Sweep (a converted Block only has to return).
//   Win by capturing everything, or by holding all four corners.

const ROWS = 12;
const CELL = 20, X0 = 8, Y0 = 24, CW = 256;
const DARK = 0, LIGHT = 1;

const home = (p) => (p ? 0 : 11);
const far = (p) => (p ? 11 : 0);
const dir = (p) => (p ? 1 : -1);

export const RAULK_MODES = [
  { name: 'STANDARD', sub: '3 x 12', w: 3, kind: 'ord' },
  { name: 'EXPANDED', sub: '5 x 12', w: 5, kind: 'ord' },
  { name: 'FULL FIELD', sub: '5 x 12', w: 5, kind: 'full' },
];

// ------------------------------------------------------------- the rules ---

export function setup(w, kind) {
  const b = Array.from({ length: ROWS }, () => Array(w).fill(null));
  const cols = kind === 'full' ? [1, 2, 3] : [...Array(w).keys()];
  for (const c of cols) {
    for (const p of [DARK, LIGHT]) {
      const h = home(p), d = dir(p);
      b[h][c] = { t: 'S', p };
      b[h + d][c] = { t: 'C', p };
      b[h + 2 * d][c] = { t: 'B', p };
    }
  }
  return b;
}

const clone = (b) => b.map((row) => row.map((x) => x && { ...x }));

/** Legal destinations for the piece on (r, c). */
export function movesFrom(b, r, c) {
  const x = b[r][c], p = x.p, out = [], W = b[0].length;
  const ok = (a, d) => a >= 0 && a < ROWS && d >= 0 && d < W;
  if (x.t === 'B') {
    const d = dir(p);
    if (ok(r + d, c) && !b[r + d][c]) out.push([r + d, c]);
    for (const k of [-1, 1]) {
      if (!ok(r + d, c + k)) continue;
      const y = b[r + d][c + k];
      if (y && y.p !== p) out.push([r + d, c + k]);
    }
    return out;
  }
  const ds = x.t === 'C' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const n = x.t === 'C' ? 2 : 3;
  for (const [a, d] of ds) {
    for (let i = 1; i <= n; i++) {
      const R = r + a * i, K = c + d * i;
      if (!ok(R, K)) break;
      const y = b[R][K];
      if (!y) out.push([R, K]);
      else if (y.p !== p) { out.push([R, K]); break; }
      // own piece: hop it and keep going
    }
  }
  return out;
}

export function allMoves(b, p) {
  const m = [];
  b.forEach((row, r) => row.forEach((x, c) => {
    if (x && x.p === p) for (const t of movesFrom(b, r, c)) m.push([r, c, t[0], t[1]]);
  }));
  return m;
}

/** Moves a piece, applying promotions. Returns the captured piece, if any. */
export function applyMove(b, r, c, R, K) {
  const x = b[r][c], taken = b[R][K];
  b[r][c] = null;
  b[R][K] = x;
  if (x.t === 'B' && R === far(x.p)) { x.t = 'C'; x.conv = 1; }
  else if (x.t === 'C') {
    if (R === far(x.p)) x.far = 1;
    if (R === home(x.p) && (x.conv || x.far)) x.t = 'S';
  }
  return taken;
}

export function hasWon(b, p) {
  const W = b[0].length;
  let enemies = 0;
  b.forEach((row) => row.forEach((x) => { if (x && x.p !== p) enemies++; }));
  if (!enemies) return true;
  return [[0, 0], [0, W - 1], [11, 0], [11, W - 1]].every(([r, c]) => b[r][c] && b[r][c].p === p);
}

function evaluate(b, p) {
  let s = 0;
  const V = { B: 1, C: 3, S: 5 };
  b.forEach((row, r) => row.forEach((x) => {
    if (!x) return;
    const v = V[x.t] + (x.t === 'B' ? 0.15 * Math.abs(r - home(x.p)) : 0);
    s += x.p === p ? v : -v;
  }));
  return s;
}

function search(b, p, depth, alpha, beta) {
  if (!depth) return evaluate(b, p);
  const ms = allMoves(b, p);
  if (!ms.length) return -900;
  let best = -1e9;
  for (const m of ms) {
    const nb = clone(b);
    applyMove(nb, ...m);
    const s = hasWon(nb, p) ? 900 + depth : -search(nb, 1 - p, depth - 1, -beta, -alpha);
    if (s > best) best = s;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** The house's move: every reply looked at two plies deep, with a little noise. */
export function houseMove(b) {
  const ms = allMoves(b, LIGHT);
  for (let i = ms.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [ms[i], ms[j]] = [ms[j], ms[i]];
  }
  let best = -1e9, bm = null;
  for (const m of ms) {
    const nb = clone(b);
    applyMove(nb, ...m);
    const s = hasWon(nb, LIGHT) ? 9999 : -search(nb, DARK, 2, -1e9, 1e9) + Math.random() * 0.3;
    if (s > best) { best = s; bm = m; }
  }
  return bm;
}

// ----------------------------------------------------------- the cabinet ---

const COL = {
  bg: '#22160e', frame: '#5a3b25', gilt: '#d9b676', t1: '#b88f5e', t2: '#a97f50', edge: '#5a3b25',
  dark: '#2b1b12', darkEdge: '#0f0805', light: '#e8d6ab', lightEdge: '#5a4128',
  hint: '#3f7a2a', cap: '#b8301c', sel: '#f0b83a', ink: '#ecdcba', dim: '#a08a66',
};

// pixel rectangles [x, y, w, h] inside a 20 px cell
const SHAPES = {
  B: [[4, 9, 12, 7]],
  C: [[4, 9, 12, 7], [4, 5, 4, 4], [12, 5, 4, 4]],
  S: [[3, 9, 14, 7], [3, 3, 3, 6], [8, 3, 4, 6], [14, 3, 3, 6]],
};

function label(c, s, x, y, color = COL.ink, size = 8, align = 'center') {
  c.font = `bold ${size}px monospace`;
  c.textAlign = align;
  c.textBaseline = 'top';
  c.fillStyle = '#000';
  c.fillText(s, x + 1, y + 1);
  c.fillStyle = color;
  c.fillText(s, x, y);
}

export class RaulkGame {
  /** host: the MiniHost (for resizing the canvas). foe: who plays Light. */
  constructor(canvas, sound, done, host, foe = 'LOU') {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.sound = sound;
    this.done = done;
    this.host = host;
    this.foe = String(foe).toUpperCase();
    this.phase = 'menu';
    this.menuSel = 0;
    this.buttons = [];
    this.wins = 0;
    this.games = 0;
    this.prevExit = true;
    this.cursor = null; // keyboard cursor [xi, yi], shown once a key is used
    this.resize(3);
  }

  resize(w) {
    this.h = Y0 + w * CELL + 28;
    this.host.setSize(CW, this.h);
    this.c.imageSmoothingEnabled = false;
  }

  start(mode) {
    this.mode = mode;
    this.w = mode.w;
    this.b = setup(mode.w, mode.kind);
    this.turn = DARK;
    this.sel = null;
    this.mv = [];
    this.last = null;
    this.sure = false;
    this.think = 0;
    this.msg = '';
    this.phase = 'play';
    this.buttons = []; // the menu's buttons are gone now, not when the next frame is drawn: a quick tap on the board must not land on one
    this.games++;
    if (this.cursor) this.cursor = [1, Math.floor(this.w / 2)];
    this.resize(mode.w);
    this.sound.sfx('select');
  }

  leave() {
    this.done({ won: this.wins > 0, wins: this.wins, games: this.games });
  }

  finish(winner, msg = '') {
    this.phase = 'over';
    this.buttons = [];
    this.winner = winner;
    this.msg = msg;
    this.sel = null;
    this.mv = [];
    if (winner === DARK) { this.wins++; this.sound.sfx('task'); }
    else this.sound.sfx('error');
  }

  play(r, c, R, K) {
    const taken = applyMove(this.b, r, c, R, K);
    this.sound.sfx(taken ? 'thud' : 'blip');
    this.sel = null;
    this.mv = [];
    this.sure = false;
    this.last = [R, K];
    const p = this.turn;
    if (hasWon(this.b, p)) return this.finish(p);
    this.turn = 1 - p;
    if (!allMoves(this.b, this.turn).length) return this.finish(p, (this.turn === DARK ? 'YOU HAVE' : this.foe + ' HAS') + ' NO LEGAL MOVES.');
    if (this.turn === LIGHT) this.think = 0.55;
  }

  cellAt(x, y) {
    const xi = Math.floor((x - X0) / CELL), yi = Math.floor((y - Y0) / CELL);
    if (xi < 0 || xi >= ROWS || yi < 0 || yi >= this.w) return null;
    return [ROWS - 1 - xi, yi];
  }

  click(r, c) {
    if (this.phase !== 'play' || this.turn !== DARK) return;
    const x = this.b[r][c];
    if (this.sel && this.mv.some((v) => v[0] === r && v[1] === c)) return this.play(this.sel[0], this.sel[1], r, c);
    if (x && x.p === DARK) {
      this.sel = [r, c];
      this.mv = movesFrom(this.b, r, c);
      this.sound.sfx('blip');
    } else {
      this.sel = null;
      this.mv = [];
    }
    this.sure = false;
  }

  act(a) {
    if (a === 'leave') return this.leave();
    if (a === 'again') return this.start(this.mode);
    if (a === 'menu') { this.phase = 'menu'; this.buttons = []; this.resize(3); return; }
    if (a === 'surrender') {
      if (!this.sure) { this.sure = true; return; }
      return this.finish(LIGHT, 'YOU SURRENDERED.');
    }
    if (typeof a === 'number') this.start(RAULK_MODES[a]);
  }

  /** Pointer or tap, in canvas pixels. */
  tap(x, y) {
    this.cursor = null;
    for (const b of this.buttons) {
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return this.act(b.act);
    }
    if (this.phase !== 'play') return;
    const cell = this.cellAt(x, y);
    if (cell) this.click(cell[0], cell[1]);
  }

  /** Keyboard. Returns true when the key was used. */
  onKey(e) {
    const k = e.code;
    if (k === 'Escape') { this.leave(); return true; }
    if (this.phase === 'menu') {
      if (k === 'ArrowLeft' || k === 'KeyA') this.menuSel = (this.menuSel + RAULK_MODES.length - 1) % RAULK_MODES.length;
      else if (k === 'ArrowRight' || k === 'KeyD') this.menuSel = (this.menuSel + 1) % RAULK_MODES.length;
      else if (k === 'Enter' || k === 'Space') this.start(RAULK_MODES[this.menuSel]);
      else if (/^Digit[1-3]$/.test(k)) this.start(RAULK_MODES[Number(k[5]) - 1]);
      else return false;
      return true;
    }
    if (this.phase === 'over') {
      if (k === 'Enter' || k === 'Space') { this.start(this.mode); return true; }
      return false;
    }
    const mv = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[k];
    if (mv) {
      if (!this.cursor) this.cursor = [1, Math.floor(this.w / 2)];
      else {
        this.cursor[0] = Math.max(0, Math.min(ROWS - 1, this.cursor[0] + mv[0]));
        this.cursor[1] = Math.max(0, Math.min(this.w - 1, this.cursor[1] + mv[1]));
      }
      return true;
    }
    if ((k === 'Enter' || k === 'Space') && this.cursor) {
      this.click(ROWS - 1 - this.cursor[0], this.cursor[1]);
      return true;
    }
    return false;
  }

  update(dt) {
    const inp = this.input || {};
    if (inp.exit && !this.prevExit) return this.leave(); // the touch QUIT button
    this.prevExit = !!inp.exit;
    if (this.phase === 'play' && this.turn === LIGHT && this.think > 0) {
      this.think -= dt;
      if (this.think <= 0) {
        const m = houseMove(this.b);
        if (m) this.play(...m);
      }
    }
  }

  button(text, x, y, w, h, act, on = false) {
    const c = this.c;
    c.fillStyle = on ? COL.gilt : '#3b2a1b';
    c.fillRect(x, y, w, h);
    c.strokeStyle = COL.gilt;
    c.lineWidth = 1;
    c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const lines = Array.isArray(text) ? text : [text];
    lines.forEach((s, i) => label(c, s, x + w / 2, y + (h - lines.length * 9) / 2 + i * 9 + 1, on ? '#1a0f08' : COL.ink));
    this.buttons.push({ x, y, w, h, act });
  }

  piece(x, y, t, p) {
    const c = this.c;
    c.fillStyle = p ? COL.lightEdge : COL.darkEdge;
    for (const [a, b, w, h] of SHAPES[t]) c.fillRect(x + a - 1, y + b - 1, w + 2, h + 2);
    c.fillStyle = p ? COL.light : COL.dark;
    for (const [a, b, w, h] of SHAPES[t]) c.fillRect(x + a, y + b, w, h);
  }

  render() {
    const c = this.c, H = this.h;
    this.buttons = [];
    c.fillStyle = COL.bg;
    c.fillRect(0, 0, CW, H);
    c.strokeStyle = COL.gilt;
    c.lineWidth = 1;
    c.strokeRect(1.5, 1.5, CW - 3, H - 3);

    if (this.phase === 'menu') {
      label(c, 'RAULK', CW / 2, 8, COL.gilt, 18);
      label(c, `YOU ARE DARK AND MOVE FIRST. ${this.foe} IS LIGHT.`, CW / 2, 31, COL.ink);
      RAULK_MODES.forEach((m, i) => this.button([m.name, m.sub], 10 + i * 80, 46, 76, 30, i, this.cursor !== undefined && i === this.menuSel));
      label(c, '1 - 3 OR TAP TO PLAY', CW / 2, 84, COL.dim);
      this.button('LEAVE', 104, H - 16, 48, 12, 'leave');
      return;
    }

    // header
    label(c, 'RAULK', 9, 8, COL.gilt, 10, 'left');
    const status = this.phase === 'over'
      ? (this.winner === DARK ? 'YOU WIN. ' : this.foe + ' WINS. ') + this.msg
      : this.turn === DARK ? 'YOUR MOVE' : this.foe + ' IS THINKING...';
    label(c, status, CW - 9, 9, this.phase === 'over' ? COL.sel : COL.ink, 8, 'right');

    // board
    const bw = ROWS * CELL, bh = this.w * CELL;
    c.fillStyle = COL.frame;
    c.fillRect(X0 - 3, Y0 - 3, bw + 6, bh + 6);
    c.strokeStyle = COL.gilt;
    c.strokeRect(X0 - 2.5, Y0 - 2.5, bw + 5, bh + 5);
    for (let r = 0; r < ROWS; r++) {
      for (let col = 0; col < this.w; col++) {
        const x = X0 + (ROWS - 1 - r) * CELL, y = Y0 + col * CELL;
        c.fillStyle = (r + col) % 2 ? COL.t2 : COL.t1;
        c.fillRect(x, y, CELL - 1, CELL - 1);
        if ((r === 0 || r === ROWS - 1) && (col === 0 || col === this.w - 1)) {
          c.strokeStyle = COL.edge;
          c.strokeRect(x + 2.5, y + 2.5, CELL - 6, CELL - 6);
        }
        const pc = this.b[r][col];
        const target = this.mv.some((v) => v[0] === r && v[1] === col);
        if (this.last && this.last[0] === r && this.last[1] === col) {
          c.strokeStyle = COL.sel;
          c.setLineDash([2, 2]);
          c.strokeRect(x + 0.5, y + 0.5, CELL - 2, CELL - 2);
          c.setLineDash([]);
        }
        if (pc) this.piece(x, y, pc.t, pc.p);
        if (this.sel && this.sel[0] === r && this.sel[1] === col) {
          c.strokeStyle = COL.sel;
          c.lineWidth = 2;
          c.strokeRect(x + 1, y + 1, CELL - 3, CELL - 3);
          c.lineWidth = 1;
        }
        if (target && pc) {
          c.strokeStyle = COL.cap;
          c.lineWidth = 2;
          c.strokeRect(x + 1, y + 1, CELL - 3, CELL - 3);
          c.lineWidth = 1;
        } else if (target) {
          c.fillStyle = COL.hint;
          c.fillRect(x + 7, y + 7, 5, 5);
        }
      }
    }
    if (this.cursor && this.phase === 'play') {
      const x = X0 + this.cursor[0] * CELL, y = Y0 + this.cursor[1] * CELL;
      c.fillStyle = '#fff';
      for (const [a, b] of [[0, 0], [CELL - 6, 0], [0, CELL - 2], [CELL - 6, CELL - 2]]) c.fillRect(x + a, y + b, 5, 1);
      for (const [a, b] of [[0, 0], [CELL - 2, 0], [0, CELL - 6], [CELL - 2, CELL - 6]]) c.fillRect(x + a, y + b, 1, 5);
    }

    // footer
    const fy = Y0 + bh + 9;
    if (this.phase === 'over') {
      this.button('PLAY AGAIN', 40, fy, 64, 13, 'again', true);
      this.button('MENU', 110, fy, 40, 13, 'menu');
      this.button('LEAVE', 156, fy, 48, 13, 'leave');
    } else {
      this.button(this.sure ? 'REALLY?' : 'SURRENDER', 66, fy, 64, 13, 'surrender');
      this.button('LEAVE', 136, fy, 48, 13, 'leave');
    }
  }
}
