import * as THREE from 'three';
import { mulberry } from '../state.js';

// Every texture is painted at load time onto a 64x64 canvas: drawn features
// (courses of brick, floorboards, shingles), a little film grain, and then
// bilinear filtering stretches it soft across a wall, the way a 1998
// cartridge would. No image files anywhere.

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const hex2 = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
/** A colour made lighter or darker: tone('#8f4636', 1.2) */
const tone = (c, k) => { const [r, g, b] = hex2(c); return `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`; };

/** Stains: soft round patches of the given colours, wrapped so the texture still tiles. */
function speckle(g, w, h, rnd, colors, n, size = 1, alpha = 0.3) {
  const count = Math.max(4, Math.round(n / 7));
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h, r = size * (1.6 + rnd() * 3.4);
    g.globalAlpha = alpha * (0.5 + rnd() * 0.5);
    g.fillStyle = colors[(rnd() * colors.length) | 0];
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox < -r || x + ox > w + r || y + oy < -r || y + oy > h + r) continue;
      g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
}

/** Film grain: every texel nudged lighter or darker. What makes a flat fill read as a surface. */
function grain(g, w, h, rnd, amt) {
  const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const n = (rnd() - 0.5) * 2 * amt;
    a[i] += n; a[i + 1] += n; a[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
}

/** Smear a finished texture: down to half size and back up, like a cartridge short on memory. */
function soften(g, w, h) {
  const t = document.createElement('canvas');
  t.width = w / 2; t.height = h / 2;
  const tg = t.getContext('2d');
  tg.imageSmoothingEnabled = true;
  tg.drawImage(g.canvas, 0, 0, w / 2, h / 2);
  g.imageSmoothingEnabled = true;
  g.drawImage(t, 0, 0, w, h);
}

/** Darken toward the bottom of the tile. */
function shade(g, w, h, top = 0, bottom = 0.18) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, `rgba(0,0,0,${top})`);
  gr.addColorStop(1, `rgba(0,0,0,${bottom})`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

/** Courses of bricks, each its own shade, lit along the top edge and dark along the bottom. */
function bricks(g, w, h, r, mortar, palette, bw = 16, bh = 8) {
  g.fillStyle = mortar; g.fillRect(0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += bh, row++) for (let x = -bw; x < w; x += bw) {
    const o = row % 2 ? bw / 2 : 0, c = palette[(r() * palette.length) | 0];
    g.fillStyle = c; g.fillRect(x + o + 1, y + 1, bw - 1, bh - 1);
    g.fillStyle = tone(c, 1.16); g.fillRect(x + o + 1, y + 1, bw - 1, 1);
    g.fillStyle = tone(c, 0.78); g.fillRect(x + o + 1, y + bh - 1, bw - 1, 1);
  }
}

/** Floorboards running up the tile: seams, butt joints, a little grain along each board. */
function planks(g, w, h, r, palette, seam, pw = 8) {
  for (let x = 0; x < w; x += pw) {
    const c = palette[(r() * palette.length) | 0];
    g.fillStyle = c; g.fillRect(x, 0, pw, h);
    for (let k = 0; k < 3; k++) { g.fillStyle = tone(c, r() > 0.5 ? 0.9 : 1.08); g.fillRect(x + 1 + ((r() * (pw - 2)) | 0), 0, 1, h); }
    g.fillStyle = seam; g.fillRect(x, 0, 1, h);
    g.fillStyle = tone(c, 1.14); g.fillRect(x + 1, 0, 1, h);
    const j = (r() * h) | 0;
    g.fillStyle = seam; g.fillRect(x, j, pw, 1);
  }
}

const painters = {
  brick(g, w, h, r) {
    bricks(g, w, h, r, '#8c8072', ['#93473a', '#843f31', '#9c5340', '#75382d', '#8a4c3c', '#a25a45', '#6c332a']);
    speckle(g, w, h, r, ['#3a1c16', '#b47a5e'], 60, 3, 0.16);
    grain(g, w, h, r, 9);
  },
  brick2(g, w, h, r) {
    bricks(g, w, h, r, '#857a66', ['#c7b08a', '#b9a37c', '#d0bb96', '#ad9772', '#c2a984']);
    speckle(g, w, h, r, ['#7a6a50', '#e0d0ae'], 50, 3, 0.14);
    grain(g, w, h, r, 8);
  },
  stone(g, w, h, r) {
    // coursed ashlar: big blocks of slightly different greys, bevelled by the light
    g.fillStyle = '#5c584f'; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 16, row++) {
      for (let x = row % 2 ? -12 : 0; x < w; ) {
        const bw = 16 + ((r() * 3) | 0) * 8, c = ['#a39c8c', '#968f80', '#aea796', '#8c8576', '#9f978a'][(r() * 5) | 0];
        g.fillStyle = c; g.fillRect(x + 1, y + 1, bw - 1, 15);
        g.fillStyle = tone(c, 1.14); g.fillRect(x + 1, y + 1, bw - 1, 2); g.fillRect(x + 1, y + 1, 1, 15);
        g.fillStyle = tone(c, 0.8); g.fillRect(x + 1, y + 14, bw - 1, 2);
        x += bw;
      }
    }
    speckle(g, w, h, r, ['#6e6a5e', '#bab3a2'], 70, 3, 0.16);
    grain(g, w, h, r, 10);
  },
  plaster(g, w, h, r) {
    g.fillStyle = '#cfc5ad'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#bdb297', '#ddd4be', '#b3a88d', '#c7bca2'], 120, 5, 0.22);
    g.strokeStyle = 'rgba(110,98,78,0.45)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(40, 0); g.lineTo(44, 14); g.lineTo(41, 26); g.lineTo(47, 40); g.stroke();
    grain(g, w, h, r, 7);
  },
  black(g, w, h, r) {
    g.fillStyle = '#2a2a31'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) { g.fillStyle = r() > 0.5 ? 'rgba(70,70,84,0.3)' : 'rgba(10,10,14,0.3)'; g.fillRect(x, 0, 1 + ((r() * 2) | 0), h); }
    speckle(g, w, h, r, ['#3a3a46', '#17171c'], 60, 4, 0.2);
    grain(g, w, h, r, 8);
  },
  wood(g, w, h, r) {
    planks(g, w, h, r, ['#a8763f', '#9c6c38', '#b28149', '#946432', '#a9793f'], '#5e3e1c');
    grain(g, w, h, r, 8);
  },
  stage(g, w, h, r) {
    planks(g, w, h, r, ['#2d2d32', '#27272b', '#34343a', '#2a2a2f'], '#131316');
    speckle(g, w, h, r, ['#5a5a62', '#48484e'], 40, 2.5, 0.2); // scuffs
    // spike tape. so much spike tape.
    g.fillStyle = '#e84a8a'; g.fillRect(10, 20, 6, 2); g.fillRect(12, 18, 2, 6);
    g.fillStyle = '#40d0e8'; g.fillRect(44, 50, 6, 2);
    g.fillStyle = '#f0e040'; g.fillRect(30, 8, 2, 5);
    grain(g, w, h, r, 7);
  },
  carpet(g, w, h, r) {
    // the lobby carpet every old theatre has: a gold lattice of lozenges on wine red
    g.fillStyle = '#74172a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
      g.fillStyle = '#8f2136';
      g.beginPath(); g.moveTo(x + 8, y + 1); g.lineTo(x + 15, y + 8); g.lineTo(x + 8, y + 15); g.lineTo(x + 1, y + 8); g.fill();
      g.strokeStyle = '#c59a38'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 8, y + 1); g.lineTo(x + 15, y + 8); g.lineTo(x + 8, y + 15); g.lineTo(x + 1, y + 8); g.closePath(); g.stroke();
      g.fillStyle = '#d8b24a'; g.fillRect(x + 7, y + 7, 2, 2); g.fillRect(x - 1, y - 1, 2, 2);
    }
    speckle(g, w, h, r, ['#4e0e1c', '#99283e'], 60, 3, 0.2);
    grain(g, w, h, r, 9);
  },
  concrete(g, w, h, r) {
    g.fillStyle = '#8a8880'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#77756d', '#99978f', '#6c6a63', '#908e86'], 160, 5, 0.25);
    g.fillStyle = '#5d5b55'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h); // the pour joint
    g.fillStyle = '#a3a199'; g.fillRect(1, 1, w - 1, 1); g.fillRect(1, 1, 1, h - 1);
    g.strokeStyle = 'rgba(70,68,62,0.6)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(8, 2); g.lineTo(20, 26); g.lineTo(14, 44); g.lineTo(22, 62); g.stroke();
    grain(g, w, h, r, 11);
  },
  asphalt(g, w, h, r) {
    g.fillStyle = '#3e3e43'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#4a4a50', '#323236', '#55555a', '#2c2c30'], 160, 5, 0.3);
    for (let i = 0; i < 90; i++) { g.fillStyle = r() > 0.5 ? '#6a6a70' : '#222226'; g.fillRect((r() * w) | 0, (r() * h) | 0, 1, 1); }
    g.strokeStyle = 'rgba(20,20,24,0.55)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(50, 0); g.lineTo(44, 18); g.lineTo(52, 30); g.lineTo(46, 50); g.lineTo(50, 64); g.stroke();
    grain(g, w, h, r, 9);
  },
  sidewalk(g, w, h, r) {
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) {
      const c = ['#aaa69b', '#a29e93', '#b2aea3', '#9c988d'][(r() * 4) | 0];
      g.fillStyle = c; g.fillRect(x, y, 32, 32);
      g.fillStyle = '#6c685f'; g.fillRect(x, y, 32, 1); g.fillRect(x, y, 1, 32);
      g.fillStyle = tone(c, 1.1); g.fillRect(x + 1, y + 1, 31, 1); g.fillRect(x + 1, y + 1, 1, 31);
    }
    speckle(g, w, h, r, ['#8a867b', '#bcb8ad'], 90, 4, 0.2);
    grain(g, w, h, r, 9);
  },
  grass(g, w, h, r) {
    g.fillStyle = '#4b6b36'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#5c7c3e', '#3c592e', '#68823f', '#33502a', '#5a733a'], 200, 5, 0.34);
    // tufts: short strokes, lighter at the tip
    for (let i = 0; i < 170; i++) {
      const x = (r() * w) | 0, y = (r() * h) | 0, len = 2 + ((r() * 3) | 0);
      g.fillStyle = ['#7a9448', '#6c8a42', '#2e4826', '#84a04e'][(r() * 4) | 0];
      g.fillRect(x, y, 1, len);
    }
    grain(g, w, h, r, 8);
  },
  roof(g, w, h, r) {
    // shingles: staggered tabs, each row shadowed by the one above
    g.fillStyle = '#4a4640'; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 8, row++) for (let x = -8; x < w; x += 8) {
      const o = row % 2 ? 4 : 0, c = ['#6a655c', '#5e5952', '#746f66', '#565149', '#6f6a60'][(r() * 5) | 0];
      g.fillStyle = c; g.fillRect(x + o, y + 2, 7, 6);
      g.fillStyle = tone(c, 1.15); g.fillRect(x + o, y + 6, 7, 2);
      g.fillStyle = tone(c, 0.6); g.fillRect(x + o, y, 8, 2);
    }
    grain(g, w, h, r, 9);
  },
  curtain(g, w, h, r) {
    for (let x = 0; x < w; x++) {
      const f = Math.sin((x / w) * Math.PI * 8), v = 0.5 + 0.5 * f, hi = Math.max(0, f - 0.8) * 2.2;
      g.fillStyle = `rgb(${(128 * v + 44 + hi * 70) | 0},${(12 * v + 2 + hi * 30) | 0},${(24 * v + 8 + hi * 30) | 0})`;
      g.fillRect(x, 0, 1, h);
    }
    shade(g, w, h, 0, 0.2);
    grain(g, w, h, r, 6);
  },
  metal(g, w, h, r) {
    g.fillStyle = '#8c9198'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) { g.fillStyle = `rgba(${r() > 0.5 ? '200,206,214' : '70,74,80'},0.16)`; g.fillRect(0, y, w, 1); }
    g.fillStyle = '#5c6066'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
    g.fillStyle = '#b4bac2'; g.fillRect(2, 2, w - 2, 1); g.fillRect(2, 2, 1, h - 2);
    g.fillStyle = '#4c5056'; for (const [x, y] of [[6, 6], [58, 6], [6, 58], [58, 58]]) g.fillRect(x, y, 2, 2);
    grain(g, w, h, r, 6);
  },
  seat(g, w, h, r) {
    g.fillStyle = '#8a1f2c'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      const gr = g.createLinearGradient(x, 0, x + 32, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0.4)'); gr.addColorStop(0.2, 'rgba(255,170,170,0.14)'); gr.addColorStop(0.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.4)');
      g.fillStyle = gr; g.fillRect(x, 0, 32, h);
    }
    g.fillStyle = '#c9a23a'; for (let x = 16; x < w; x += 32) g.fillRect(x - 1, 30, 2, 2); // a button
    grain(g, w, h, r, 9);
  },
  ceiling(g, w, h, r) {
    g.fillStyle = '#c9c4b6'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#b9b4a6', '#d6d1c4'], 60, 4, 0.2);
    for (let i = 0; i < 80; i++) { g.fillStyle = '#8f8a7e'; g.fillRect((r() * w) | 0, (r() * h) | 0, 1, 1); }
    g.fillStyle = '#8c887c'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
    g.fillStyle = '#e2ddd0'; g.fillRect(2, 2, w - 2, 1); g.fillRect(2, 2, 1, h - 2);
    grain(g, w, h, r, 5);
  },
  tile(g, w, h, r) {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? '#e6e0d0' : '#33333a';
      g.fillRect((x * w) / 2, (y * h) / 2, w / 2, h / 2);
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect((x * w) / 2 + 1, (y * h) / 2 + 1, w / 2 - 2, 2);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect((x * w) / 2, (y * h) / 2, w / 2, 1); g.fillRect((x * w) / 2, (y * h) / 2, 1, h / 2);
    }
    grain(g, w, h, r, 5);
  },
  shelf(g, w, h, r) {
    g.fillStyle = '#5c4a32'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = '#2e2416'; g.fillRect(0, y, w, 13); // the dark behind the stock
      for (let x = 1; x < w; ) {
        const bw = 3 + ((r() * 6) | 0);
        const bh = 5 + ((r() * 7) | 0);
        const c = ['#c0453a', '#3a74c0', '#d2ac3a', '#4a9c58', '#cfcfcf', '#d07a2e', '#7c56c0'][(r() * 7) | 0];
        g.fillStyle = c; g.fillRect(x, y + 13 - bh, bw, bh);
        g.fillStyle = tone(c, 1.25); g.fillRect(x, y + 13 - bh, 1, bh);
        g.fillStyle = tone(c, 0.7); g.fillRect(x + bw - 1, y + 13 - bh, 1, bh);
        x += bw + 1;
      }
      g.fillStyle = '#8a7250'; g.fillRect(0, y + 13, w, 1);
      g.fillStyle = '#4a3a26'; g.fillRect(0, y + 14, w, 2);
    }
    grain(g, w, h, r, 6);
  },
  facade(g, w, h, r) {
    painters.brick2(g, w, h, r);
    for (let y = 6; y < h; y += 20) for (let x = 6; x < w; x += 20) {
      g.fillStyle = '#35435a'; g.fillRect(x, y, 10, 12);
      g.fillStyle = r() > 0.6 ? '#f0d878' : '#5a6e8e'; g.fillRect(x + 1, y + 1, 8, 10);
      g.fillStyle = '#35435a'; g.fillRect(x + 4, y, 2, 12);
    }
  },
  glass(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#6f98b4'); gr.addColorStop(0.45, '#b9d6e4'); gr.addColorStop(0.55, '#8fb4c8'); gr.addColorStop(1, '#4f7890');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a4650'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
  },
  case(g, w, h) {
    g.fillStyle = '#1c1c20'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b8bcc4';
    g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h);
    g.fillRect(w / 2 - 4, h / 2 - 2, 8, 4);
  },
  bark(g, w, h, r) {
    g.fillStyle = '#5a3e26'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 3) {
      g.fillStyle = r() > 0.5 ? '#3e2a18' : '#72512f';
      for (let y = 0; y < h; ) { const len = 6 + ((r() * 14) | 0); g.fillRect(x + ((r() * 2) | 0), y, 1 + ((r() * 2) | 0), len); y += len + 2 + ((r() * 5) | 0); }
    }
    grain(g, w, h, r, 9);
  },
  leaves(g, w, h, r) {
    // needles and leaves: dark underneath, dabs of lighter green catching the light
    g.fillStyle = '#23422a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h, k = r();
      g.fillStyle = k > 0.75 ? '#6f9a4a' : k > 0.4 ? '#3f6e3a' : '#2d5630';
      g.beginPath(); g.ellipse(x, y, 1.5 + r() * 2, 1 + r(), r() * 3, 0, 7); g.fill();
    }
    grain(g, w, h, r, 10);
  },
  hedge(g, w, h, r) {
    g.fillStyle = '#1f3a22'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 380; i++) {
      const x = r() * w, y = r() * h, k = r();
      g.fillStyle = k > 0.8 ? '#5c8840' : k > 0.4 ? '#366234' : '#284a2a';
      g.fillRect(x | 0, y | 0, 2, 2);
    }
    shade(g, w, h, 0, 0.3);
    grain(g, w, h, r, 9);
  },
  water(g, w, h, r) {
    g.fillStyle = '#356f96'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#4f8cb2', '#2a5f86'], 90, 5, 0.3);
    g.strokeStyle = 'rgba(190,228,244,0.7)'; g.lineWidth = 1;
    for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * h, l = 5 + r() * 8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 2, x + l, y); g.stroke(); }
  },
  awning(g, w, h, r) {
    // canvas stripes; tinted to each shop's colour
    for (let x = 0; x < w; x += 16) { g.fillStyle = '#f2ecdc'; g.fillRect(x, 0, 8, h); g.fillStyle = '#8c8c8c'; g.fillRect(x + 8, 0, 8, h); }
    shade(g, w, h, 0, 0.22);
    grain(g, w, h, r, 6);
  },
  trim(g, w, h, r) {
    // painted woodwork: mouldings, door frames, cornices
    g.fillStyle = '#d8ceb6'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = '#f0e8d4'; g.fillRect(0, y, w, 2); g.fillStyle = '#a89c82'; g.fillRect(0, y + 13, w, 3); }
    grain(g, w, h, r, 5);
  },
  gold(g, w, h, r) {
    g.fillStyle = '#e6b422'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#fff0a0', '#c89010'], 120, 2);
  },
  sequin(g, w, h, r) {
    g.fillStyle = '#c0142a'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#ff8a9a', '#ffffff', '#e8364e', '#ffd0d8'], 260, 2);
  },
  white(g, w, h) {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  },
};

// name -> metres of world per texture repeat. Features are deliberately
// oversized (a brick is 80 cm long): small textures stretched big is the look.
const TILE = {
  brick: 3.2, brick2: 3.2, stone: 3.2, plaster: 4, black: 3, wood: 2.4, stage: 3.2, carpet: 2.4, concrete: 4, asphalt: 5,
  sidewalk: 3, grass: 6, roof: 3.2, curtain: 3, metal: 2, seat: 1, ceiling: 2.4, tile: 1.6, shelf: 2,
  facade: 6, glass: 2, case: 1, bark: 1.6, leaves: 3, hedge: 2.4, water: 3, awning: 1.6, trim: 1.6, gold: 1, sequin: 0.6, white: 1,
};
const SOFT = new Set(['plaster', 'grass', 'asphalt', 'water', 'gold', 'sequin', 'leaves']); // smeared once more: no hard edges in these

export const M = {}; // materials by name
export const worldMats = []; // world materials whose textures get shuffled in a meltdown

export function buildMaterials() {
  let seed = 7;
  for (const name of Object.keys(painters)) {
    const r = mulberry(seed++ * 977);
    const map = canvasTex(64, 64, (g, w, h) => {
      painters[name](g, w, h, r);
      if (SOFT.has(name)) soften(g, w, h);
    });
    // unlit: the light is already in the vertex colours (see light.js)
    const mat = new THREE.MeshBasicMaterial({ map, vertexColors: true });
    mat.userData.tile = TILE[name] || 2;
    mat.userData.origMap = map;
    mat.name = name;
    M[name] = mat;
    worldMats.push(mat);
  }
  M.glow = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  M.glowRed = new THREE.MeshBasicMaterial({ color: 0xff3a3a });
  M.glow.userData.lit = M.glowRed.userData.lit = false;
  M.shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false });
  return M;
}

/** Flat-colour Lambert material, cached by colour. */
const flatCache = new Map();
export function flat(color) {
  const key = String(color);
  if (!flatCache.has(key)) flatCache.set(key, new THREE.MeshLambertMaterial({ color: new THREE.Color(color), flatShading: true })); // every face its own shade: nothing is rounded off
  return flatCache.get(key);
}

/** A sign: text painted on a board. Not tiled. */
export function signMaterial(lines, { w = 256, h = 64, bg = '#1c1c20', fg = '#ffe14a', border = '#c9a23a', font = 'bold 28px Impact, "Arial Black", sans-serif', image = null } = {}) {
  const map = canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6); }
    let x0 = w / 2;
    if (image) {
      const s = h - 16;
      g.drawImage(image, 8, 8, s, s);
      x0 = (w + s) / 2 + 4;
    }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const arr = Array.isArray(lines) ? lines : [lines];
    arr.forEach((ln, i) => {
      let f = font;
      g.font = f;
      // shrink to fit
      let size = parseInt(/(\d+)px/.exec(f)[1], 10);
      const maxW = (image ? w - h : w) - 20;
      while (g.measureText(ln).width > maxW && size > 8) {
        size -= 2;
        f = font.replace(/\d+px/, size + 'px');
        g.font = f;
      }
      g.fillText(ln, x0, (h * (i + 1)) / (arr.length + 1) + (arr.length > 1 ? (i - (arr.length - 1) / 2) * 4 : 0));
    });
  }, false);
  return new THREE.MeshBasicMaterial({ map });
}

/**
 * A window, painted: frame, glass with the sky sliding across it, and a hint
 * of whatever is inside. kind: 'sash' (four panes) | 'shop' (one big pane).
 * lit: lamps on inside.
 */
export function windowMaterial(kind = 'sash', { lit = false, frame = '#d8ceb6', seed = 3 } = {}) {
  const r = mulberry(seed * 7919);
  const map = canvasTex(64, 64, (g) => {
    g.fillStyle = frame; g.fillRect(0, 0, 64, 64);
    const gr = g.createLinearGradient(0, 4, 0, 58);
    if (lit) { gr.addColorStop(0, '#f6d27c'); gr.addColorStop(1, '#b06a2a'); } else { gr.addColorStop(0, '#22303f'); gr.addColorStop(0.6, '#46627a'); gr.addColorStop(1, '#7d9cae'); }
    g.fillStyle = gr; g.fillRect(4, 4, 56, kind === 'shop' ? 46 : 54);
    if (kind === 'shop') {
      // stock on show, as silhouettes
      g.fillStyle = lit ? 'rgba(70,36,14,0.6)' : 'rgba(14,16,22,0.6)';
      for (let x = 6; x < 58; ) { const w = 3 + ((r() * 7) | 0), h = 5 + ((r() * 14) | 0); g.fillRect(x, 50 - h, w, h); x += w + 1 + ((r() * 3) | 0); }
      g.fillStyle = tone(frame, 0.62); g.fillRect(0, 50, 64, 14); // the stall riser under the glass
      g.fillStyle = tone(frame, 0.8); g.fillRect(4, 54, 56, 6);
    } else {
      g.fillStyle = lit ? 'rgba(120,60,20,0.35)' : 'rgba(10,12,18,0.4)'; g.fillRect(4, 4, 56, 12); // a blind, half down
      g.fillStyle = frame; g.fillRect(30, 4, 4, 54); g.fillRect(4, 29, 56, 4);
      g.fillStyle = tone(frame, 0.7); g.fillRect(0, 58, 64, 6); // sill
    }
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.beginPath(); g.moveTo(8, 50); g.lineTo(30, 4); g.lineTo(42, 4); g.lineTo(20, 50); g.fill();
    g.fillStyle = tone(frame, 1.12); g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64);
    g.fillStyle = tone(frame, 0.6); g.fillRect(62, 0, 2, 64); g.fillRect(3, 3, 58, 1); g.fillRect(3, 3, 1, kind === 'shop' ? 47 : 55);
    grain(g, 64, 64, r, 5);
  }, false);
  const mat = new THREE.MeshBasicMaterial({ map });
  if (lit) mat.userData.night = 0.9; // somebody is in: after dark it is the brightest thing on the wall
  return mat;
}

// ------------------------------------------------------------- people ---
// A person is three textures: a head wrapped once round a lump (face on the
// front quarter, hair painted over the top and back), the same head with the
// mouth open, and a torso with the clothes drawn on. On both, u = 0.25 is
// dead ahead and the canvas is 64 wide, so "front and centre" is x = 16.

const FX = 16; // the middle of the face

function paintHead(g, look, open, dustin) {
  const skin = dustin ? '#f0c8a8' : look.skin, hair = dustin ? '#c4501e' : look.hair, style = dustin ? 'dustin' : look.face || 'flat';
  const hs = look.hairStyle || 'short';
  g.fillStyle = skin; g.fillRect(0, 0, 64, 64);
  if (style === 'blank') { grainFlat(g); return; } // the statue has no opinions
  // the shape of a face: shadow under the jaw and round the sides, a little colour in the cheeks
  let gr = g.createLinearGradient(0, 34, 0, 64);
  gr.addColorStop(0, 'rgba(90,30,10,0)'); gr.addColorStop(1, 'rgba(90,30,10,0.42)');
  g.fillStyle = gr; g.fillRect(0, 34, 64, 30);
  g.fillStyle = 'rgba(210,70,60,0.22)';
  for (const x of [FX - 9, FX + 9]) { g.beginPath(); g.ellipse(x, 38, 4, 3, 0, 0, 7); g.fill(); }
  // ears, either side of the face
  for (const x of [0, 32, 64]) {
    g.fillStyle = tone(skin, 0.86); g.beginPath(); g.ellipse(x, 31, 2.5, 4.5, 0, 0, 7); g.fill();
    g.fillStyle = tone(skin, 0.62); g.fillRect(x - 1, 29, 2, 4);
  }

  // hair: over the crown, down the back, with a hairline across the forehead
  g.fillStyle = hair;
  const crown = hs === 'bald' ? 0 : 15, back = hs === 'long' || hs === 'bob' ? 64 : hs === 'bald' ? 0 : 40;
  if (crown) {
    g.fillRect(0, 0, 64, crown - 3);
    g.beginPath(); g.moveTo(0, crown + 6); g.lineTo(3, crown + 2);
    for (let x = 4; x <= 28; x += 4) g.lineTo(x, crown - 1 + ((x / 4) % 2) * 2 - Math.sin(((x - 4) / 24) * Math.PI) * 2);
    g.lineTo(29, crown + 2); g.lineTo(32, crown + 6); g.lineTo(32, 0); g.lineTo(0, 0); g.fill();
    g.fillRect(0, crown - 4, 2, 16); g.fillRect(30, crown - 4, 4, 16); g.fillRect(62, crown - 4, 2, 16); // sideburns
  }
  if (back) g.fillRect(34, 0, 28, back);
  if (hs === 'bald') { g.fillRect(33, 24, 30, 14); g.fillRect(29, 26, 6, 10); g.fillRect(0, 26, 2, 10); g.fillRect(62, 26, 2, 10); }
  if (hs === 'long' || hs === 'bob') { g.fillRect(28, 12, 8, 52); g.fillRect(0, 12, 3, 52); g.fillRect(61, 12, 3, 52); }

  // eyes
  const ey = style === 'vacant' ? 28 : 29, wide = style === 'vacant';
  for (const sx of [-1, 1]) {
    const ex = FX + sx * 6.2;
    // cut with a knife rather than drawn with a compass: a flat lid, a corner at each end, plenty of white
    const eh = wide ? 4.2 : 3.3, o = sx * 4.3, i = -sx * 3.7, px = ex + (wide ? sx * 0.7 : -sx * 0.3);
    g.fillStyle = '#fffdf6'; g.beginPath();
    g.moveTo(ex + i, ey + 0.3); g.lineTo(ex + i * 0.65, ey - eh); g.lineTo(ex + o * 0.75, ey - eh); g.lineTo(ex + o, ey - 0.8); g.lineTo(ex + o * 0.6, ey + eh); g.lineTo(ex + i * 0.5, ey + eh); g.fill();
    g.fillStyle = dustin ? '#2f86c4' : look.eyes || '#6a3c1a'; g.fillRect(px - 1.5, ey - (wide ? 1.6 : eh - 1.1), 3, wide ? 3.2 : eh * 2 - 1.8);
    g.fillStyle = '#0c0c0c'; g.fillRect(px - 0.8, ey - 0.6, 1.6, 1.9);
    g.fillStyle = '#ffffff'; g.fillRect(px - 1.5, ey - 1.6, 1, 1);
    g.fillStyle = '#1c0e08'; g.beginPath(); g.moveTo(ex + i * 1.06, ey - eh + 1.1); g.lineTo(ex + i * 0.65, ey - eh - 0.9); g.lineTo(ex + o * 0.8, ey - eh - 0.9); g.lineTo(ex + o * 1.14, ey - eh + 1); g.lineTo(ex + o * 0.75, ey - eh); g.lineTo(ex + i * 0.65, ey - eh); g.fill(); // upper lid
  }
  // brows carry most of the expression
  g.strokeStyle = dustin ? '#8a3410' : tone(hair, hair > '#c' ? 0.5 : 0.75); g.lineWidth = dustin ? 2.8 : 2.1; g.lineCap = 'butt';
  const brow = (sx, inner, outer) => { g.beginPath(); g.moveTo(FX + sx * 2.6, inner - 1.4); g.lineTo(FX + sx * 10.4, outer - 1.4); g.stroke(); };
  if (dustin) { brow(-1, 25.5, 23); brow(1, 25.5, 23); }
  else if (style === 'smug') { brow(-1, 23.5, 22.5); brow(1, 21, 23.5); }
  else if (style === 'vacant') { brow(-1, 20.5, 20); brow(1, 20.5, 20); }
  else if (style === 'lashes') {
    brow(-1, 22.5, 21.5); brow(1, 22.5, 21.5);
    g.fillStyle = '#111'; for (const sx of [-1, 1]) { g.fillRect(FX + sx * 6 - 4, ey - 3.4, 8, 1.4); g.fillRect(FX + sx * 10 - 0.5, ey - 5, 1.4, 2.4); g.fillRect(FX + sx * 8 - 0.5, ey - 5.4, 1.2, 2); }
  } else { brow(-1, 23.5, 23.5); brow(1, 23.5, 23.5); }
  if (style === 'glasses') {
    g.strokeStyle = '#141414'; g.lineWidth = 1.4;
    g.strokeRect(FX - 11.2, ey - 4.6, 9.2, 8.8); g.strokeRect(FX + 2, ey - 4.6, 9.2, 8.8);
    g.beginPath(); g.moveTo(FX - 2.5, ey - 1); g.lineTo(FX + 2.5, ey - 1); g.moveTo(FX - 10.5, ey - 1); g.lineTo(FX - 16, ey - 2); g.moveTo(FX + 10.5, ey - 1); g.lineTo(FX + 16, ey - 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(FX - 9.5, ey - 3, 3, 2); g.fillRect(FX + 3.5, ey - 3, 3, 2);
  }
  if (look.extra === 'shades') {
    g.fillStyle = '#060606'; g.fillRect(FX - 12, ey - 4, 24, 7); g.fillRect(FX - 16, ey - 3, 32, 2);
    g.fillStyle = '#4a4a58'; g.fillRect(FX - 10, ey - 3, 5, 1); g.fillRect(FX + 3, ey - 3, 5, 1);
  }
  // nose: a shadow down one side, two nostrils
  g.fillStyle = 'rgba(110,50,25,0.4)'; g.fillRect(FX + 1.5, 29, 1.5, 8); g.fillRect(FX - 2.5, 37, 5.5, 1.5);
  g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(FX - 1, 30, 1.5, 6);
  g.fillStyle = 'rgba(60,20,10,0.6)'; g.fillRect(FX - 2.5, 37.5, 1.5, 1.2); g.fillRect(FX + 1.5, 37.5, 1.5, 1.2);

  if (dustin) {
    // the beard: jaw to sideburns, moustache, and a mouth that is not having it
    g.fillStyle = '#c4501e';
    g.beginPath(); g.moveTo(0, 30); g.lineTo(3, 38); g.lineTo(9, 42); g.lineTo(FX, 40.5); g.lineTo(23, 42); g.lineTo(29, 38); g.lineTo(32, 30); g.lineTo(36, 30); g.lineTo(36, 64); g.lineTo(-4, 64); g.lineTo(-4, 30); g.fill();
    g.fillRect(60, 30, 4, 34);
    g.fillStyle = '#a84010'; for (let x = 1; x < 34; x += 3) g.fillRect(x, 44 + (x % 2) * 3, 1, 9);
    g.fillStyle = '#d2622a'; g.fillRect(FX - 6, 40.5, 12, 2.5);
    g.fillStyle = '#4a1810'; g.fillRect(FX - 4, 45, 8, 1.6); g.fillRect(FX - 5.5, 46, 2, 1.6); g.fillRect(FX + 3.5, 46, 2, 1.6);
  } else {
    if (style === 'mustache') { g.fillStyle = tone(hair, 0.7); g.fillRect(FX - 6, 40, 12, 2.6); g.fillRect(FX - 7.5, 41.5, 3, 2.6); g.fillRect(FX + 4.5, 41.5, 3, 2.6); }
    const lip = style === 'lashes' ? '#c8183c' : tone(skin, 0.62);
    if (open) {
      g.fillStyle = '#3a1010'; g.beginPath(); g.ellipse(FX, 46.5, 4.6, 3.6, 0, 0, 7); g.fill();
      g.fillStyle = '#f4f0e6'; g.fillRect(FX - 3.5, 43.6, 7, 1.8);
      g.fillStyle = '#b0453c'; g.fillRect(FX - 2.5, 48, 5, 1.6);
    } else {
      g.fillStyle = lip; g.fillRect(FX - 4.5, 45, 9, 1.5);
      g.fillStyle = tone(skin, 0.82); g.fillRect(FX - 3, 47, 6, 1);
      if (style === 'smug') { g.fillStyle = lip; g.fillRect(FX + 3.5, 44, 2, 1.5); }
      if (style === 'lashes') g.fillRect(FX - 3.5, 46.2, 7, 1.4);
    }
  }
  grainFlat(g);
}

function grainFlat(g) {
  let s = 77;
  grain(g, g.canvas.width, g.canvas.height, () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, 5);
}

/** [mouth shut, mouth open] head textures for a look. */
export function headTextures(look, { dustin = false } = {}) {
  // painted at twice the size of everything else: the face is where people look
  const make = (open) => {
    const t = canvasTex(128, 128, (g) => { g.scale(2, 2); paintHead(g, look, open, dustin); }, false);
    t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; // eyes stay eyes across the street
    return t;
  };
  const shut = make(false);
  return [shut, dustin ? shut : make(true)];
}

/**
 * The torso, clothes drawn on: collar and buttons, a belt, the top of the
 * trousers, and whatever the character is known for (lanyard, apron, scarf).
 * Canvas top is the shoulders, bottom is the hips.
 */
export function bodyTexture(look, { dustin = false } = {}) {
  return canvasTex(64, 64, (g) => {
    const shirt = look.shirt, pants = look.pants, dark = shirt < '#5';
    g.fillStyle = shirt; g.fillRect(0, 0, 64, 64);
    if (look.face === 'blank') { grainFlat(g); return; } // statues do not accessorise
    // folds: darker down the sides and under the arms
    for (const x of [0, 32, 64]) {
      const gr = g.createLinearGradient(x - 9, 0, x + 9, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - 9, 0, 18, 64);
    }
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(FX - 7, 8, 14, 22); // the chest catches the light
    if (look.extra === 'sequins') {
      let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let i = 0; i < 420; i++) { g.fillStyle = ['#ff9aa8', '#ffffff', '#ff5a72', '#ffd0d8', '#a00a20'][(r() * 5) | 0]; g.fillRect((r() * 64) | 0, (r() * 50) | 0, 1, 1); }
    }
    // trousers and belt
    g.fillStyle = pants; g.fillRect(0, 50, 64, 14);
    g.fillStyle = dustin ? '#5a3a1e' : tone(pants, 0.55); g.fillRect(0, 47, 64, 4);
    g.fillStyle = '#d8b24a'; g.fillRect(FX - 2, 47, 4, 4);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(FX - 0.5, 52, 1.2, 12); // the fly, the seam
    // collar: an open neck with a bit of skin, lapels either side (a suit has a shirt and tie in there instead)
    const neck = look.extra === 'scarf' || look.extra === 'suit' || dustin ? null : look.skin;
    if (look.extra === 'suit') {
      // narrow lapels, a white shirt front, a thin dark tie, and a pocket square
      g.fillStyle = '#e8e6e0'; g.beginPath(); g.moveTo(FX - 6, 0); g.lineTo(FX, 22); g.lineTo(FX + 6, 0); g.fill();
      g.fillStyle = '#0c0c10'; g.fillRect(FX - 1, 2, 2, 22); g.fillRect(FX - 1.5, 1, 3, 3);
      g.strokeStyle = tone(shirt, 1.8); g.lineWidth = 1;
      g.beginPath(); g.moveTo(FX - 7, 0); g.lineTo(FX - 1, 24); g.moveTo(FX + 7, 0); g.lineTo(FX + 1, 24); g.stroke();
      g.fillStyle = tone(shirt, 1.6); for (const y of [30, 37]) g.fillRect(FX - 0.8, y, 1.6, 1.6);
      g.fillStyle = '#e8e6e0'; g.fillRect(FX + 7, 15, 4, 2);
    }
    if (neck) {
      g.fillStyle = neck; g.beginPath(); g.moveTo(FX - 5, 0); g.lineTo(FX, 9); g.lineTo(FX + 5, 0); g.fill();
      g.strokeStyle = tone(shirt, dark ? 1.6 : 0.72); g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(FX - 6.5, 0); g.lineTo(FX, 10.5); g.lineTo(FX + 6.5, 0); g.stroke();
    }
    if (!look.extra || look.extra === 'cap' || look.extra === 'clipboard' || look.extra === 'beret' || look.extra === 'headset') {
      g.fillStyle = tone(shirt, dark ? 1.9 : 0.6);
      for (let y = 15; y < 46; y += 7) g.fillRect(FX - 0.8, y, 1.8, 1.8); // buttons
      g.strokeStyle = tone(shirt, dark ? 1.5 : 0.75); g.lineWidth = 1; g.strokeRect(FX + 4.5, 16.5, 6, 6); // a pocket
    }
    if (look.extra === 'cap' && shirt === '#27407a') {
      // the law: tie, badge, epaulettes
      g.fillStyle = '#10182c'; g.fillRect(FX - 1.5, 8, 3, 30);
      g.fillStyle = '#e8c24a'; g.beginPath(); g.moveTo(FX - 9, 14); g.lineTo(FX - 5, 14); g.lineTo(FX - 5, 19); g.lineTo(FX - 7, 21); g.lineTo(FX - 9, 19); g.fill();
    }
    if (look.extra === 'lanyard') {
      g.strokeStyle = '#e84a8a'; g.lineWidth = 2; g.beginPath(); g.moveTo(FX - 6, 0); g.lineTo(FX, 26); g.lineTo(FX + 6, 0); g.stroke();
      g.fillStyle = '#ffffff'; g.fillRect(FX - 4, 26, 8, 10); g.fillStyle = '#3a6ad0'; g.fillRect(FX - 3, 27, 6, 3); g.fillStyle = '#888'; g.fillRect(FX - 3, 32, 6, 1); g.fillRect(FX - 3, 34, 4, 1);
    } else if (look.extra === 'apron') {
      g.fillStyle = '#e6dfcc'; g.fillRect(FX - 9, 12, 18, 52); g.fillRect(FX - 13, 40, 26, 24);
      g.strokeStyle = '#e6dfcc'; g.lineWidth = 2; g.beginPath(); g.moveTo(FX - 7, 12); g.lineTo(FX - 4, 0); g.moveTo(FX + 7, 12); g.lineTo(FX + 4, 0); g.stroke();
      g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(FX - 6, 36, 12, 1); g.fillRect(FX - 6, 37, 1, 8); g.fillRect(FX + 5, 37, 1, 8);
    } else if (look.extra === 'scarf') {
      g.fillStyle = '#c0392b'; g.fillRect(0, 0, 64, 7); g.fillRect(FX + 2, 6, 7, 26);
      g.fillStyle = '#8f2a20'; g.fillRect(0, 6, 64, 1.5); for (let y = 10; y < 32; y += 5) g.fillRect(FX + 2, y, 7, 1.2);
    }
    if (dustin) {
      // crew blacks, a radio on the belt, and a faded logo across the back
      g.fillStyle = '#8a8a94'; g.fillRect(40, 16, 16, 2); g.fillRect(42, 20, 12, 2);
      g.fillStyle = '#2c2c34'; g.fillRect(FX + 8, 44, 5, 9); g.fillStyle = '#b8bcc4'; g.fillRect(FX + 12, 38, 1, 7);
      g.strokeStyle = '#3a3a44'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(FX - 5, 0); g.quadraticCurveTo(FX, 6, FX + 5, 0); g.stroke();
    }
    grainFlat(g);
  }, false);
}

export function imageTexture(img, w = 128, h = 128, bg = null) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    if (img) g.drawImage(img, 0, 0, w, h);
  }, false);
}
