import * as THREE from 'three';
import { mulberry } from '../state.js';

// Every texture is painted at load time onto a tiny canvas, smeared once here
// and again by bilinear filtering on the way to the screen, the way a 1998
// cartridge would: soft blotches and gradients, never crisp pixels. No image
// files anywhere.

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

/** Mottle: soft round patches of the given colours, wrapped so the texture still tiles. */
function speckle(g, w, h, rnd, colors, n, size = 1) {
  const count = Math.max(10, Math.round(n / 7));
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h, r = size * (1.6 + rnd() * 3.4);
    g.globalAlpha = 0.22 + rnd() * 0.3;
    g.fillStyle = colors[(rnd() * colors.length) | 0];
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox < -r || x + ox > w + r || y + oy < -r || y + oy > h + r) continue;
      g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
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

/** Darken toward the bottom of the tile: grime where a wall meets the floor of its own repeat. */
function shade(g, w, h, top = 0, bottom = 0.18) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, `rgba(0,0,0,${top})`);
  gr.addColorStop(1, `rgba(0,0,0,${bottom})`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

const painters = {
  brick(g, w, h, r) {
    g.fillStyle = '#5a4238'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = -8; x < w; x += 16) {
      const o = (y / 8) % 2 ? 8 : 0;
      g.fillStyle = ['#8f4636', '#80402f', '#96503c', '#74382b', '#885040'][(r() * 5) | 0];
      g.fillRect(x + o + 1, y + 1, 14, 6);
    }
    speckle(g, w, h, r, ['#5e2c22', '#a0604a'], 160, 3);
  },
  brick2(g, w, h, r) {
    g.fillStyle = '#8f8068'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = -8; x < w; x += 16) {
      const o = (y / 8) % 2 ? 8 : 0;
      g.fillStyle = ['#c9b48e', '#bda77f', '#d2bf9a'][(r() * 3) | 0];
      g.fillRect(x + o + 1, y + 1, 14, 6);
    }
  },
  plaster(g, w, h, r) {
    g.fillStyle = '#cfc6b0'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#c2b89f', '#d9d1bd', '#b8ad94', '#c9bfa6'], 300, 3);
  },
  black(g, w, h, r) {
    g.fillStyle = '#25252b'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#30303a', '#1c1c22', '#363640'], 260, 3);
  },
  wood(g, w, h, r) {
    for (let x = 0; x < w; x += 8) {
      g.fillStyle = ['#a8763f', '#9c6c38', '#b28149', '#946432'][(r() * 4) | 0];
      g.fillRect(x, 0, 8, h);
      g.fillStyle = '#6e4a22'; g.fillRect(x, 0, 1, h);
      g.fillRect(x, (r() * h) | 0, 8, 1);
    }
    speckle(g, w, h, r, ['#8a5e2e'], 60);
  },
  stage(g, w, h, r) {
    for (let x = 0; x < w; x += 8) {
      g.fillStyle = ['#2a2a2e', '#242428', '#303036'][(r() * 3) | 0];
      g.fillRect(x, 0, 8, h);
      g.fillStyle = '#141416'; g.fillRect(x, 0, 1, h);
    }
    speckle(g, w, h, r, ['#55555c', '#44444a'], 70);
    // spike tape. so much spike tape.
    g.fillStyle = '#e84a8a'; g.fillRect(10, 20, 6, 2); g.fillRect(12, 18, 2, 6);
    g.fillStyle = '#40d0e8'; g.fillRect(44, 50, 6, 2);
    g.fillStyle = '#f0e040'; g.fillRect(30, 8, 2, 5);
  },
  carpet(g, w, h, r) {
    g.fillStyle = '#7a1626'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9a23a';
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
      g.fillRect(x + 7, y + 3, 2, 10); g.fillRect(x + 3, y + 7, 10, 2);
      g.fillRect(x, y, 2, 2);
    }
    speckle(g, w, h, r, ['#8c1c30', '#691220'], 200);
  },
  concrete(g, w, h, r) {
    g.fillStyle = '#86857f'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#78776f', '#94938b', '#6e6d66', '#8d8c84'], 420, 3);
    g.strokeStyle = '#5e5d57'; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(8, 0); g.lineTo(20, 26); g.lineTo(14, 44); g.stroke(); g.globalAlpha = 1;
  },
  asphalt(g, w, h, r) {
    g.fillStyle = '#3b3b3f'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#47474b', '#303034', '#515156', '#2b2b2f'], 520, 2.5);
  },
  sidewalk(g, w, h, r) {
    g.fillStyle = '#a9a59a'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#9b978c', '#b6b2a7', '#8f8b80'], 320, 3);
    g.fillStyle = '#6f6b62'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
  },
  grass(g, w, h, r) {
    g.fillStyle = '#4c6b38'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#5b7a40', '#3e5a30', '#667f45', '#35502b', '#57703a'], 520, 3);
  },
  roof(g, w, h, r) {
    g.fillStyle = '#58544e'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#666258', '#4a4640', '#706c64'], 600, 2.5);
  },
  curtain(g, w, h) {
    for (let x = 0; x < w; x++) {
      const v = 0.55 + 0.45 * Math.sin((x / w) * Math.PI * 8);
      g.fillStyle = `rgb(${(150 * v + 40) | 0},${(14 * v) | 0},${(26 * v + 6) | 0})`;
      g.fillRect(x, 0, 1, h);
    }
  },
  metal(g, w, h, r) {
    g.fillStyle = '#8e939a'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#9aa0a8', '#80858c'], 200);
    g.fillStyle = '#6a6f76'; g.fillRect(0, 0, w, 2);
  },
  seat(g, w, h, r) {
    g.fillStyle = '#8a1f2c'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#9a2634', '#781826'], 200);
    g.fillStyle = '#4a1018';
    for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h);
  },
  ceiling(g, w, h, r) {
    g.fillStyle = '#c8c4b8'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#b8b4a8'], 300);
    g.fillStyle = '#9a968a'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);
  },
  tile(g, w, h) {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? '#e8e2d2' : '#2e2e34';
      g.fillRect((x * w) / 2, (y * h) / 2, w / 2, h / 2);
    }
  },
  shelf(g, w, h, r) {
    g.fillStyle = '#6e5a40'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = '#4a3a26'; g.fillRect(0, y + 14, w, 2);
      for (let x = 1; x < w; ) {
        const bw = 3 + ((r() * 6) | 0);
        const bh = 5 + ((r() * 8) | 0);
        g.fillStyle = ['#d0453a', '#3a7fd0', '#e0b83a', '#4aa85a', '#d8d8d8', '#e07a2a', '#8a5ad0'][(r() * 7) | 0];
        g.fillRect(x, y + 14 - bh, bw, bh);
        x += bw + 1;
      }
    }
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
    gr.addColorStop(0, '#9cc8e0'); gr.addColorStop(0.5, '#d4ecf6'); gr.addColorStop(1, '#7fb0cc');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4a5a66'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
  },
  case(g, w, h) {
    g.fillStyle = '#1c1c20'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b8bcc4';
    g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h);
    g.fillRect(w / 2 - 4, h / 2 - 2, 8, 4);
  },
  bark(g, w, h, r) {
    g.fillStyle = '#5c4026'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) { g.fillStyle = r() > 0.5 ? '#4a321c' : '#6a4a2c'; g.fillRect(x, 0, 2, h); }
  },
  leaves(g, w, h, r) {
    g.fillStyle = '#2f5a34'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#3f6e3a', '#234a2b', '#4c7a3e', '#2a5230'], 420, 3);
    shade(g, w, h, 0, 0.25);
  },
  water(g, w, h, r) {
    g.fillStyle = '#3f7fa6'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#5a9cc0', '#86bcd6', '#2f6a90'], 260, 3);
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

// name -> metres of world per texture repeat
const TILE = {
  brick: 2, brick2: 2, plaster: 3, black: 3, wood: 2, stage: 4, carpet: 2, concrete: 3, asphalt: 4,
  sidewalk: 2, grass: 5, roof: 4, curtain: 3, metal: 1.5, seat: 1, ceiling: 2, tile: 1.2, shelf: 2,
  facade: 6, glass: 2, case: 1, bark: 1, leaves: 2, water: 2, gold: 1, sequin: 0.6, white: 1,
};

export const M = {}; // materials by name
export const worldMats = []; // world materials whose textures get shuffled in a meltdown

export function buildMaterials() {
  let seed = 7;
  for (const name of Object.keys(painters)) {
    const r = mulberry(seed++ * 977);
    const map = canvasTex(64, 64, (g, w, h) => {
      painters[name](g, w, h, r);
      if (name !== 'white' && name !== 'tile' && name !== 'case') soften(g, w, h);
    });
    const mat = new THREE.MeshLambertMaterial({ map, vertexColors: true });
    mat.userData.tile = TILE[name] || 2;
    mat.userData.origMap = map;
    mat.name = name;
    M[name] = mat;
    worldMats.push(mat);
  }
  M.glow = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  M.glowRed = new THREE.MeshBasicMaterial({ color: 0xff3a3a });
  M.shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false });
  return M;
}

/** Flat-colour Lambert material, cached by colour. */
const flatCache = new Map();
export function flat(color) {
  const key = String(color);
  if (!flatCache.has(key)) flatCache.set(key, new THREE.MeshLambertMaterial({ color: new THREE.Color(color) }));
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

/** Paint a 32x32 face. style: flat | smug | vacant | glasses | lashes | mustache | blank */
function paintFace(g, skin, style, open) {
  g.fillStyle = skin; g.fillRect(0, 0, 32, 32);
  const eyeY = 12;
  const wide = style === 'vacant';
  const ex = wide ? 6 : 8;
  if (style !== 'blank') {
    g.fillStyle = '#fff'; g.fillRect(ex, eyeY, 6, wide ? 7 : 5); g.fillRect(26 - ex, eyeY, 6, wide ? 7 : 5);
    g.fillStyle = '#111';
    if (wide) { g.fillRect(ex + 1, eyeY + 2, 3, 3); g.fillRect(28 - ex, eyeY + 3, 3, 3); }
    else { g.fillRect(ex + 2, eyeY + 1, 3, 3); g.fillRect(28 - ex, eyeY + 1, 3, 3); }
  }
  if (style === 'smug') {
    g.fillStyle = '#3a2a1a'; g.fillRect(7, 8, 8, 2); g.fillRect(18, 10, 8, 2);
  } else if (style === 'flat') {
    g.fillStyle = '#3a2a1a'; g.fillRect(7, 9, 8, 2); g.fillRect(18, 9, 8, 2);
  } else if (style === 'glasses') {
    g.strokeStyle = '#111'; g.lineWidth = 2;
    g.strokeRect(6, 10, 9, 8); g.strokeRect(18, 10, 9, 8); g.fillStyle = '#111'; g.fillRect(15, 13, 3, 2);
  } else if (style === 'lashes') {
    g.fillStyle = '#111'; g.fillRect(6, 9, 10, 2); g.fillRect(18, 9, 10, 2);
    g.fillRect(5, 7, 2, 3); g.fillRect(27, 7, 2, 3); g.fillRect(9, 7, 2, 2); g.fillRect(23, 7, 2, 2);
  } else if (style === 'mustache') {
    g.fillStyle = '#4a3a2a'; g.fillRect(8, 20, 16, 3); g.fillRect(6, 21, 3, 3); g.fillRect(23, 21, 3, 3);
  }
  if (style !== 'blank') {
    // a nose is two darker pixels and some optimism
    g.fillStyle = 'rgba(90,40,20,0.28)'; g.fillRect(15, 17, 3, 3);
    g.fillStyle = style === 'lashes' ? '#d0183c' : '#5a2020';
    if (open) g.fillRect(11, 23, 10, 6);
    else g.fillRect(11, 25, 10, 2);
    if (open) { g.fillStyle = '#fff'; g.fillRect(12, 23, 8, 2); }
  }
}

/** Dustin's face: red beard, permanent frown. */
function paintDustin(g) {
  g.fillStyle = '#f0c8a8'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#c4501e'; g.fillRect(0, 18, 32, 14); g.fillRect(0, 12, 4, 8); g.fillRect(28, 12, 4, 8);
  g.fillStyle = '#f0c8a8'; g.fillRect(8, 18, 16, 3);
  g.fillStyle = '#fff'; g.fillRect(7, 11, 6, 4); g.fillRect(19, 11, 6, 4);
  g.fillStyle = '#234'; g.fillRect(9, 12, 3, 3); g.fillRect(21, 12, 3, 3);
  g.fillStyle = '#a03c12'; g.fillRect(5, 7, 9, 3); g.fillRect(18, 7, 9, 3); // heavy brows
  g.fillRect(6, 9, 3, 1); g.fillRect(23, 9, 3, 1);
  g.fillStyle = 'rgba(120,50,20,0.3)'; g.fillRect(15, 15, 3, 3);
  g.fillStyle = '#5a2020'; g.fillRect(11, 24, 10, 2); g.fillRect(10, 25, 2, 2); g.fillRect(20, 25, 2, 2);
}

/**
 * Whole-head textures (mouth shut, mouth open). The head is a lump with the
 * texture wrapped once around it: the face sits on the front quarter, ear to
 * ear, the rest is skin (hair is separate geometry). Smeared like everything
 * else. style 'dustin' is his own face. opts: { shades, hair }
 */
export function headTextures(skin, style, opts = {}) {
  const W = 64, H = 32;
  const make = (open) =>
    canvasTex(W, H, (g) => {
      const f = document.createElement('canvas');
      f.width = f.height = 32;
      const fg = f.getContext('2d');
      if (style === 'dustin') paintDustin(fg); else paintFace(fg, skin, style, open);
      g.fillStyle = style === 'dustin' ? '#f0c8a8' : skin; g.fillRect(0, 0, W, H);
      if (style === 'dustin') { g.fillStyle = '#c4501e'; g.fillRect(0, 19, 34, 13); g.fillRect(62, 19, 2, 13); }
      g.imageSmoothingEnabled = true;
      g.drawImage(f, 3, 3, 26, 27); // centred on u = 0.25: the front of the head
      if (opts.shades) { g.fillStyle = '#050505'; g.fillRect(2, 12, 28, 6); g.fillStyle = '#3a3a44'; g.fillRect(6, 13, 6, 1); g.fillRect(20, 13, 6, 1); }
      // ears, and a little shadow under the chin and round the back
      g.fillStyle = 'rgba(120,60,40,0.35)'; g.fillRect(0, 14, 2, 6); g.fillRect(31, 14, 2, 6);
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.72, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.3)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(36, 0, 24, H);
    }, false);
  const shut = make(false);
  return [shut, style === 'dustin' ? shut : make(true)];
}

export function imageTexture(img, w = 128, h = 128, bg = null) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    if (img) g.drawImage(img, 0, 0, w, h);
  }, false);
}
