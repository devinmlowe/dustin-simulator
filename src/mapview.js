import { AREAS } from './world/map.js';

// The fold-out map. North is up, Main Street runs along the bottom. Drawn on
// a 2D canvas from the same rectangles the game uses to name places, so it
// cannot drift out of date. Numbered pins match the to-do list beside it.

const VIEW = { x0: -57, z0: -45, x1: 57, z1: 49 }; // metres shown

const SHORT = {
  'Stage': 'STAGE', 'The House': 'HOUSE', 'Lobby': 'LOBBY', 'Green Room': 'GREEN RM', 'Dressing Room': 'DRESS.',
  "Dustin's Office": 'OFFICE', 'Prop Storage': 'PROPS', 'Box Office': 'BOX OFF.', 'Costume Shop': 'COSTUME',
  'Dimmer Room': 'DIMMERS', 'Scene Shop': 'SCENE SHOP', 'Nuts & Bolts Hardware': 'HARDWARE',
  'Grounds For Dismissal': 'COFFEE', 'The Dead Mic': 'BAR', 'Loading Dock': 'LOADING DOCK', 'Parking Lot': 'PARKING',
  'Founders Park': 'FOUNDERS PARK', 'Main Street': 'MAIN STREET',
};

const ROADS = [[-70, 23, 70, 31], [22, -46, 30, 23], [-22, -42, 22, -30.15], [30, -28, 54, 16]];
const WALKS = [[-30, 20.15, 22, 23], [-30, 31, 30, 34], [-24, -30, -20.15, 20.15], [20.15, -30, 22, 20.15]];

const C = {
  grass: '#55724a', park: '#6a8a56', road: '#3b3b44', walk: '#8f8b80', water: '#4f8fb8',
  room: '#e4d9bf', stage: '#b9a98a', line: '#2a2016', shop: '#d9cdb2', ink: '#1d160e',
  pin: '#ffd84a', pinDone: '#7a7566', you: '#e2311d', spot: '#3fa7d6',
};

export class MapView {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.t = 0;
  }

  /** Match the backing store to the element's size on screen. */
  fit() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(50, Math.round(r.width * dpr)), h = Math.max(50, Math.round(r.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.dpr = dpr;
  }

  /**
   * state: { x, z, fx, fz (facing), area, pins: [{ n, x, z, done }], spots: [{ x, z, label }], time }
   */
  draw(state) {
    this.fit();
    const g = this.g, W = this.canvas.width, H = this.canvas.height;
    const vw = VIEW.x1 - VIEW.x0, vh = VIEW.z1 - VIEW.z0;
    const s = Math.min(W / vw, H / vh);
    const ox = (W - vw * s) / 2 - VIEW.x0 * s, oz = (H - vh * s) / 2 - VIEW.z0 * s;
    const X = (x) => ox + x * s, Z = (z) => oz + z * s;
    const rect = (r, fill, stroke) => {
      const x = X(r[0]), y = Z(r[1]), w = (r[2] - r[0]) * s, h = (r[3] - r[1]) * s;
      if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
      if (stroke) { g.strokeStyle = stroke; g.strokeRect(x, y, w, h); }
    };
    const px = this.dpr;

    g.fillStyle = C.grass;
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.rect(X(VIEW.x0), Z(VIEW.z0), vw * s, vh * s);
    g.clip();

    rect([-54, -22, -24, 18], C.park);
    for (const r of ROADS) rect(r, C.road);
    for (const r of WALKS) rect(r, C.walk);
    // lane dashes, because a map without them is just rectangles
    g.fillStyle = '#c9b25a';
    for (let x = -54; x < 56; x += 8) g.fillRect(X(x), Z(26.9), 3 * s, Math.max(1, 0.25 * s));
    // fountain
    g.fillStyle = C.walk; g.beginPath(); g.arc(X(-38), Z(-2), 3.4 * s, 0, 7); g.fill();
    g.fillStyle = C.water; g.beginPath(); g.arc(X(-38), Z(-2), 2.6 * s, 0, 7); g.fill();

    // buildings: the theatre's rooms, then the shops
    g.lineWidth = Math.max(1, 1.2 * px);
    // Room names sit along the top edge of the room, clear of the pins, and
    // shrink (or split in two) until they fit. A name that still does not
    // fit is left off: the list beside the map says where things are.
    const label = (name, r, color = C.ink, top = true) => {
      const text = SHORT[name] || name.toUpperCase();
      const w = (r[2] - r[0]) * s - 3 * px, h = (r[3] - r[1]) * s - 2 * px;
      const words = text.split(' ');
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let size = Math.min(11 * px, Math.max(6 * px, s * 2.1)); size >= 6 * px; size -= 0.5 * px) {
        g.font = `700 ${size}px "Trebuchet MS", Verdana, sans-serif`;
        for (const lines of words.length > 1 ? [[text], words] : [[text]]) {
          if (Math.max(...lines.map((l) => g.measureText(l).width)) > w || lines.length * size * 1.05 > h) continue;
          const cy = top ? Z(r[1]) + px * 2 + (lines.length * size * 1.05) / 2 + size * 0.15 : Z((r[1] + r[3]) / 2);
          g.fillStyle = color;
          lines.forEach((l, i) => g.fillText(l, X((r[0] + r[2]) / 2), cy + (i - (lines.length - 1) / 2) * size * 1.05));
          return;
        }
      }
    };
    const here = state.area;
    for (const a of AREAS) {
      if (a.yMin !== undefined) continue;
      const indoors = a.song === 'theatre' || a.song === 'bar' || /Hardware|Grounds/.test(a.name);
      if (!indoors) continue;
      rect(a.r, a.name === 'Stage' ? C.stage : a.song === 'theatre' ? C.room : C.shop, C.line);
      if (a.name === here) { g.save(); g.globalAlpha = 0.28; rect(a.r, C.pin); g.restore(); }
      label(a.name, a.r);
    }
    g.lineWidth = Math.max(2, 2.4 * px);
    rect([-20, -30, 20, 20], null, C.line); // the playhouse's outer wall
    label('Loading Dock', [-6, -42, 22, -30.5], '#e9e2d0', false);
    label('Parking Lot', [30, -28, 54, 16], '#e9e2d0', false);
    label('Founders Park', [-54, -22, -24, -10], '#16240f', false);
    label('Main Street', [24, 23, 56, 31], '#e9e2d0', false);

    // other things worth knowing about
    for (const sp of state.spots || []) {
      const x = X(sp.x), y = Z(sp.z), r = Math.max(4 * px, s * 1.25);
      g.fillStyle = C.spot; g.strokeStyle = '#0b2836'; g.lineWidth = px;
      g.beginPath(); g.rect(x - r, y - r, r * 2, r * 2); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = `700 ${r * 1.5}px "Trebuchet MS", Verdana, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(sp.label, x, y + r * 0.08);
    }

    // numbered pins: the to-do list, where it happens
    const pr = Math.max(6 * px, s * 1.9);
    for (const p of state.pins || []) {
      const x = X(p.x), y = Z(p.z);
      g.beginPath(); g.arc(x, y, pr, 0, 7);
      g.fillStyle = p.done ? C.pinDone : C.pin; g.fill();
      g.lineWidth = Math.max(1, 1.4 * px); g.strokeStyle = '#000'; g.stroke();
      g.fillStyle = p.done ? '#d9d4c4' : '#000';
      g.font = `700 ${pr * 1.25}px "Trebuchet MS", Verdana, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(p.n), x, y + pr * 0.06);
    }

    // you are here
    const x = X(state.x), y = Z(state.z), a = Math.atan2(state.fz, state.fx);
    const pulse = 0.5 + 0.5 * Math.sin((state.time || 0) * 5);
    g.beginPath(); g.arc(x, y, pr * (1.5 + pulse * 0.9), 0, 7);
    g.strokeStyle = `rgba(255,255,255,${0.75 - pulse * 0.45})`; g.lineWidth = 2 * px; g.stroke();
    g.save();
    g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(pr * 1.5, 0); g.lineTo(-pr * 0.95, pr * 0.95); g.lineTo(-pr * 0.4, 0); g.lineTo(-pr * 0.95, -pr * 0.95); g.closePath();
    g.fillStyle = C.you; g.fill(); g.lineWidth = 1.6 * px; g.strokeStyle = '#fff'; g.stroke();
    g.restore();
    g.restore();

    // north
    const nx = X(VIEW.x1) - 13 * px, ny = Z(VIEW.z0) + 22 * px;
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3 * px; g.lineJoin = 'round';
    g.font = `700 ${11 * px}px "Trebuchet MS", Verdana, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeText('N', nx, ny + 9 * px); g.fillText('N', nx, ny + 9 * px);
    g.beginPath(); g.moveTo(nx, ny - 12 * px); g.lineTo(nx + 5 * px, ny - 1 * px); g.lineTo(nx - 5 * px, ny - 1 * px); g.closePath();
    g.lineWidth = 1.5 * px; g.stroke(); g.fill();
  }
}
