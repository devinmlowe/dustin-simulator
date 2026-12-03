import * as THREE from 'three';
import { mulberry } from '../state.js';

// Every texture is painted at load time onto a tiny canvas, then smeared with
// bilinear filtering. No image files anywhere.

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

function speckle(g, w, h, rnd, colors, n, size = 1) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(rnd() * colors.length) | 0];
    g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, size, size);
  }
}

const painters = {
  brick(g, w, h, r) {
    g.fillStyle = '#7a3a2c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = -8; x < w; x += 16) {
      const o = (y / 8) % 2 ? 8 : 0;
      g.fillStyle = ['#9a4634', '#8a3d2e', '#a5503a', '#7f3628'][(r() * 4) | 0];
      g.fillRect(x + o + 1, y + 1, 14, 6);
    }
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
    g.fillStyle = '#d9d2c0'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#cfc7b3', '#e2dccd', '#c9c1ad'], 260, 2);
  },
  black(g, w, h, r) {
    g.fillStyle = '#26262c'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#2e2e36', '#1e1e24', '#33333c'], 240, 2);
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
    g.fillStyle = '#8c8c88'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#7e7e7a', '#9a9a96', '#868682'], 400, 2);
  },
  asphalt(g, w, h, r) {
    g.fillStyle = '#3c3c40'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#48484c', '#323236', '#55555a'], 500);
  },
  sidewalk(g, w, h, r) {
    g.fillStyle = '#b4b0a6'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#a8a49a', '#bebab0'], 300, 2);
    g.fillStyle = '#8a867c'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);
  },
  grass(g, w, h, r) {
    g.fillStyle = '#4f8f3a'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#5aa042', '#458232', '#62aa4a', '#3f7a2e'], 700, 2);
  },
  roof(g, w, h, r) {
    g.fillStyle = '#5a5650'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#666258', '#4e4a44', '#72706a'], 600);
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
    g.fillStyle = '#3a7a34'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#4a8e3e', '#2e662a', '#5aa048'], 400, 3);
  },
  water(g, w, h, r) {
    g.fillStyle = '#3a8ac0'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, ['#5aa8dc', '#8cc8ec', '#2e78ac'], 200, 3);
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
    const map = canvasTex(64, 64, (g, w, h) => painters[name](g, w, h, r));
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

/** Tiny face textures: one with mouth shut, one open. */
export function faceTextures(skin, style) {
  const make = (open) =>
    canvasTex(32, 32, (g) => {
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
        g.fillStyle = '#d0183c';
      } else if (style === 'mustache') {
        g.fillStyle = '#4a3a2a'; g.fillRect(8, 20, 16, 3); g.fillRect(6, 21, 3, 3); g.fillRect(23, 21, 3, 3);
      }
      if (style !== 'blank') {
        g.fillStyle = style === 'lashes' ? '#d0183c' : '#5a2020';
        if (open) g.fillRect(11, 23, 10, 6);
        else g.fillRect(11, 25, 10, 2);
        if (open) { g.fillStyle = '#fff'; g.fillRect(12, 23, 8, 2); }
      }
    }, false);
  return [make(false), make(true)];
}

/** Dustin's face: red beard, permanent frown. */
export function dustinFace() {
  return canvasTex(32, 32, (g) => {
    g.fillStyle = '#f0c8a8'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#c4501e'; g.fillRect(0, 18, 32, 14); g.fillRect(0, 12, 4, 8); g.fillRect(28, 12, 4, 8);
    g.fillStyle = '#f0c8a8'; g.fillRect(8, 18, 16, 3);
    g.fillStyle = '#fff'; g.fillRect(7, 11, 6, 4); g.fillRect(19, 11, 6, 4);
    g.fillStyle = '#234'; g.fillRect(9, 12, 3, 3); g.fillRect(21, 12, 3, 3);
    g.fillStyle = '#a03c12'; g.fillRect(5, 7, 9, 3); g.fillRect(18, 7, 9, 3); // heavy brows
    g.fillRect(6, 9, 3, 1); g.fillRect(23, 9, 3, 1);
    g.fillStyle = '#5a2020'; g.fillRect(11, 24, 10, 2); g.fillRect(10, 25, 2, 2); g.fillRect(20, 25, 2, 2);
  }, false);
}

export function imageTexture(img, w = 128, h = 128, bg = null) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    if (img) g.drawImage(img, 0, 0, w, h);
  }, false);
}
