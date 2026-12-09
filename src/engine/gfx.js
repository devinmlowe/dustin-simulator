import * as THREE from 'three';

// Old-console pipeline: render the 3D scene tiny (240 lines), then stretch it
// to the screen with bilinear filtering. The final blit is also where the
// "you just heard something stupid" effect lives: edges blur, picture goes red.

THREE.ColorManagement.enabled = false; // 1998 did not have a colour pipeline

const POST_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const POST_FRAG = /* glsl */ `
precision mediump float;
uniform sampler2D tDiffuse;
uniform float uRage;    // 0..1
uniform float uGlitch;  // 0..1
uniform float uFlash;   // white flash 0..1
uniform float uBonk;    // short hit wobble 0..1
uniform float uPulse;   // how hard the rage blur throbs this frame: 0.7..1, or 1 held steady (Reduce motion)
uniform float uDark;    // fade to black 0..1
uniform float uPull;    // the picture pulled toward a point on it, 0..1 (the theory: src/game/theory.js)
uniform vec2 uPullAt;   // that point, 0..1 across the picture
uniform float uGrey;    // the colour going, 0..1: from the edges in, blues and greens first, the stage's amber last (src/game/narrator.js)
uniform float uTv;      // the picture as an old television's, 0..1: a 4:3 box, round corners, a bezel, a glare
uniform float uBoxW;    // how much of the picture's width a 4:3 box is (1 on a screen narrower than that)
uniform float uTime;
uniform vec2 uRes;      // size of the low-res picture, in its own pixels
varying vec2 vUv;

// The console's video filter: every pixel is smeared a little into its
// neighbours on the way to the television. It is most of the look.
vec3 tap(vec2 q) {
  vec2 d = vec2(0.62 / uRes.x, 0.0);
  vec2 e = vec2(0.0, 0.3 / uRes.y);
  return texture2D(tDiffuse, q).rgb * 0.4
    + (texture2D(tDiffuse, q + d).rgb + texture2D(tDiffuse, q - d).rgb) * 0.22
    + (texture2D(tDiffuse, q + e).rgb + texture2D(tDiffuse, q - e).rgb) * 0.08;
}

float hash(float n) { return fract(sin(n) * 43758.5453); }

// a box with round corners: less than 0 inside, in the units p is in
float roundBox(vec2 p, vec2 hb, float r) {
  vec2 q = abs(p) - hb + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// How far the colour has gone from this pixel, 0..1, at progress uGrey. Each
// pixel waits by its family of hue and by how far in from the edge it is.
float greyAt(vec3 col, vec2 uv) {
  float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b));
  float sat = (mx - mn) / (mx + 1e-4);
  float h = 0.0;
  if (mx - mn > 1e-4) {
    if (mx == col.r) h = mod((col.g - col.b) / (mx - mn), 6.0);
    else if (mx == col.g) h = (col.b - col.r) / (mx - mn) + 2.0;
    else h = (col.r - col.g) / (mx - mn) + 4.0;
    h /= 6.0;
  }
  // blues and greens (and anything with little colour in it) go first; then the reds; last, bright saturated warm light
  float red = step(h, 0.17) + step(0.86, h);
  float amber = step(0.03, h) * step(h, 0.17) * step(0.4, mx) * step(0.3, sat);
  float fam = sat < 0.12 ? 0.0 : amber > 0.5 ? 0.5 : red > 0.5 ? 0.22 : 0.0;
  float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)) * 2.0; // 0 at the edge, 1 in the middle
  float wait = fam + edge * 0.2;
  return clamp((uGrey - wait) / 0.3, 0.0, 1.0);
}
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }

void main() {
  vec2 uv = vUv;

  // bonk: quick double-vision wobble
  uv.x += sin(uv.y * 18.0 + uTime * 40.0) * 0.012 * uBonk;

  // pull: a slow swirl and pinch toward one point, the meltdown's tearing slowed down and aimed.
  // Near the point the picture is read from further out, so everything is drawn in toward it.
  vec2 pullDir = vec2(0.0);
  if (uPull > 0.0) {
    vec2 asp = vec2(uRes.x / uRes.y, 1.0);
    vec2 d = (uv - uPullAt) * asp;
    float f = exp(-length(d) * 1.7);
    float a = uPull * f * (1.7 + 0.25 * sin(uTime * 0.7));
    float s = 1.0 + uPull * f * 0.9;
    d = vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a)) * s;
    pullDir = normalize(d + 1e-5) / asp * uPull * f;
    uv = uPullAt + d / asp;
  }

  // glitch: torn horizontal bands
  if (uGlitch > 0.0) {
    float band = floor(uv.y * 26.0 + uTime * 9.0);
    float n = hash(band * 91.7 + floor(uTime * 14.0));
    uv.x += (n - 0.5) * 0.3 * uGlitch * step(0.62, n);
    uv.y += sin(uTime * 37.0 + uv.x * 31.0) * 0.012 * uGlitch;
    uv = fract(uv);
  }

  vec2 c = uv - 0.5;
  float d = length(c * vec2(1.0, 0.82));
  float pulse = uPulse;
  float edge = smoothstep(0.50 - 0.38 * uRage, 0.74, d); // blur creeps inward with rage
  float blur = edge * uRage * 0.085 * pulse;

  // radial + slightly swirled blur toward the centre
  vec3 col = vec3(0.0);
  float tw = 0.0;
  for (int i = 0; i < 6; i++) {
    float t = float(i) / 5.0;
    float s = 1.0 - blur * t * 3.0;
    float a = blur * t * 1.6;
    vec2 q = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a)) * s + 0.5;
    float w = 1.0 - t * 0.6;
    col += tap(q) * w;
    tw += w;
  }
  col /= tw;

  if (uGlitch > 0.0) {
    float sh = 0.012 * uGlitch;
    col.r = texture2D(tDiffuse, uv + vec2(sh, 0.0)).r;
    col.b = texture2D(tDiffuse, uv - vec2(sh, 0.0)).b;
    col = mix(col, 1.0 - col, step(0.985, hash(floor(uTime * 12.0))) * uGlitch);
  }

  // the colours come apart a little, along the pull
  if (uPull > 0.0) {
    col.r = mix(col.r, texture2D(tDiffuse, uv + pullDir * 0.02).r, 0.7);
    col.b = mix(col.b, texture2D(tDiffuse, uv - pullDir * 0.02).b, 0.7);
  }

  // slight red wash everywhere, heavy at the edges
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 red = vec3(lum * 1.25 + 0.16, lum * 0.22, lum * 0.16);
  float redAmt = clamp(uRage * (0.22 + 0.75 * edge) * pulse, 0.0, 1.0);
  col = mix(col, red, redAmt);

  // vignette darkening at high rage
  col *= 1.0 - edge * uRage * 0.35;

  // the colour going, and the old television's glass: its own glare, and darker toward the corners
  vec2 tq = vec2(0.0);
  float tvD = -1.0;
  if (uGrey > 0.0) col = mix(col, vec3(dot(col, vec3(0.299, 0.587, 0.114))), greyAt(col, vUv));
  if (uTv > 0.0) {
    float bh = mix(1.0, 0.94, uTv), bw = mix(1.0, uBoxW * 0.94, uTv);
    float asp = uRes.x / uRes.y;
    tq = (vUv - 0.5) / vec2(bw, bh); // -0.5..0.5 across the box
    // the edges bow outward, like the face of a tube: the corners are drawn in
    vec2 bq = tq * (1.0 + uTv * 0.06 * vec2(4.0 * tq.y * tq.y, 4.0 * tq.x * tq.x));
    vec2 size = vec2(bw * asp, bh);
    tvD = roundBox(bq * size, size * 0.5, uTv * bh / 6.0);
    col *= 1.0 - uTv * 0.5 * pow(clamp(length(tq * 2.0) / 1.42, 0.0, 1.0), 2.5);
    vec2 gl = (tq - vec2(-0.2, 0.25)) * vec2(4.5, 7.0);
    col += uTv * 0.07 * exp(-dot(gl, gl));
  }

  // 5 bits a channel, with the 4x4 ordered dither that hid it (laid out in low-res pixels)
  vec2 px = floor(vUv * uRes);
  float bayer = bayer2(0.5 * px) * 0.25 + bayer2(px);
  col = floor(col * 31.0 + 0.28 + bayer * 0.44) / 31.0;

  col = mix(col, vec3(1.0), uFlash);
  col *= 1.0 - uDark;
  if (uTv > 0.0) {
    // outside the box: a thin grey bezel, then black
    float bez = smoothstep(-0.002, 0.001, tvD) * (1.0 - smoothstep(0.006, 0.009, tvD));
    col = mix(col, vec3(0.32 * (1.0 - uDark)), bez * uTv);
    col *= 1.0 - smoothstep(0.006, 0.009, tvD) * uTv;
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

export class Gfx {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = true;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(66, 4 / 3, 0.08, 260);
    this.camera.layers.enable(2); // first-person arms
    this.scene.add(this.camera);

    this.lines = 240;
    this.rt = new THREE.WebGLRenderTarget(320, 240, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      samples: 4, // edges are anti-aliased at low resolution, then blurred: soft, never jagged
    });

    // black: the meltdown's ending when Reduce flashing is on, in place of the white of flash
    // wire: cue 17's second, the whole scene in pale green lines on the dark (src/game/show.js)
    this.fx = { rage: 0, glitch: 0, flash: 0, bonk: 0, dark: 0, black: 0, pull: 0, pullX: 0.5, pullY: 0.5, grey: 0, tv: 0, wire: 0 };
    this.wireMat = new THREE.MeshBasicMaterial({ color: 0x9cf0b4, wireframe: true, fog: false });
    this.wireBg = new THREE.Color(0x020604);
    this.before = null; // (renderer) => void: anything that has to be drawn first, each frame (the studio camera's feed)
    this.reduce = { flash: false, motion: false }; // G.reduce: Reduce motion holds the bonk wobble and the blur's throb still
    this.post = new THREE.ShaderMaterial({
      vertexShader: POST_VERT,
      fragmentShader: POST_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: this.rt.texture },
        uRage: { value: 0 },
        uGlitch: { value: 0 },
        uFlash: { value: 0 },
        uBonk: { value: 0 },
        uPulse: { value: 1 },
        uDark: { value: 0 },
        uPull: { value: 0 },
        uPullAt: { value: new THREE.Vector2(0.5, 0.5) },
        uGrey: { value: 0 },
        uTv: { value: 0 },
        uBoxW: { value: 1 },
        uTime: { value: 0 },
        uRes: { value: new THREE.Vector2(320, 240) },
      },
    });
    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    quad.frustumCulled = false;
    this.postScene.add(quad);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /**
   * The sky is a painting: a dome with a gradient and a few smeared clouds,
   * and in front of it a ring of far hills and rooftops. Both follow the
   * camera, so neither ever gets any closer.
   */
  /** Paint the sky dome and the far ring. Call it again when the time of day changes: it repaints them. */
  addSky(horizon, mid, zenith, clouds = 1) {
    const hex = (c) => '#' + new THREE.Color(c).getHexString();
    const W = 256, H = 128;
    const cv = this._skyCv || (this._skyCv = document.createElement('canvas'));
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, H / 2);
    gr.addColorStop(0, hex(zenith)); gr.addColorStop(0.55, hex(mid)); gr.addColorStop(0.9, hex(horizon)); gr.addColorStop(1, hex(horizon));
    g.fillStyle = gr; g.fillRect(0, 0, W, H / 2);
    g.fillStyle = hex(horizon); g.fillRect(0, H / 2, W, H / 2);
    // clouds: flat-bottomed heaps, lit warm from one side, wrapped so the seam does not show
    let seed = 20;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    g.globalAlpha = clouds;
    for (let i = 0; i < 16; i++) {
      const cx = rnd() * W, cy = 36 + rnd() * 20, len = 10 + rnd() * 22, puffs = 5 + ((rnd() * 5) | 0);
      for (let k = 0; k < puffs; k++) {
        const t = k / (puffs - 1), x = cx + (t - 0.5) * len, r = (1.3 + rnd() * 2.2) * (0.5 + Math.sin(t * Math.PI) * 0.8) * (0.5 + cy / 70);
        for (const ox of [-W, 0, W]) {
          g.fillStyle = 'rgba(190,170,170,0.5)'; g.beginPath(); g.ellipse(x + ox, cy + 0.6, r * 1.5, r * 0.6, 0, 0, 7); g.fill();
          g.fillStyle = 'rgba(255,244,226,0.75)'; g.beginPath(); g.ellipse(x + ox + 0.8, cy - r * 0.35, r * 1.3, r * 0.6, 0, 0, 7); g.fill();
        }
      }
    }
    g.globalAlpha = 1;
    if (this.sky) this.sky.material.map.needsUpdate = true;
    else {
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
      this.sky = new THREE.Mesh(new THREE.SphereGeometry(190, 16, 12), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
      this.sky.renderOrder = -10;
      this.sky.frustumCulled = false;
      this.scene.add(this.sky);
    }

    // the far ring: two ranges of hills and a town that is not this one
    const BW = 1024, BH = 64;
    const bc = this._ringCv || (this._ringCv = document.createElement('canvas'));
    bc.width = BW; bc.height = BH;
    const b = bc.getContext('2d');
    b.clearRect(0, 0, BW, BH);
    const hz = new THREE.Color(horizon);
    const mix = (c, k) => '#' + new THREE.Color(c).lerp(hz, k).getHexString();
    const ridge = (base, amp, color, f1, f2, ph) => {
      b.fillStyle = color; b.beginPath(); b.moveTo(0, BH);
      for (let x = 0; x <= BW; x += 4) {
        const a = (x / BW) * Math.PI * 2;
        b.lineTo(x, base - amp * (0.5 + 0.3 * Math.sin(a * f1 + ph) + 0.2 * Math.sin(a * f2 + ph * 2.3)));
      }
      b.lineTo(BW, BH); b.fill();
    };
    ridge(34, 24, mix(0x6f7f9c, 0.55), 3, 7, 0.4);
    ridge(42, 18, mix(0x4f6a58, 0.4), 5, 11, 1.7);
    // rooftops, a steeple, a water tower
    for (let x = 0; x < BW; x += 6 + ((rnd() * 10) | 0)) {
      const w = 5 + ((rnd() * 9) | 0), h = 4 + ((rnd() * 9) | 0), y = 50 - h;
      b.fillStyle = mix([0x7a6a5c, 0x8a7460, 0x6c6460, 0x94806a][(rnd() * 4) | 0], 0.3);
      b.fillRect(x, y, w, h + 4);
      b.fillStyle = mix(0x5a3e36, 0.3);
      if (rnd() > 0.45) { b.beginPath(); b.moveTo(x - 1, y); b.lineTo(x + w / 2, y - 3 - rnd() * 3); b.lineTo(x + w + 1, y); b.fill(); }
      if (rnd() > 0.93) { b.fillRect(x + w / 2 - 1, y - 12, 2, 12); b.beginPath(); b.moveTo(x + w / 2 - 2, y - 12); b.lineTo(x + w / 2, y - 18); b.lineTo(x + w / 2 + 2, y - 12); b.fill(); }
      b.fillStyle = 'rgba(255,226,150,0.55)';
      if (rnd() > 0.5) b.fillRect(x + 1 + ((rnd() * (w - 3)) | 0), y + 2, 1, 2);
    }
    ridge(52, 6, mix(0x3f5a3c, 0.25), 9, 23, 0.9); // the near tree line
    const fade = b.createLinearGradient(0, 50, 0, BH);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.5, hex(horizon)); fade.addColorStop(1, hex(horizon));
    b.fillStyle = fade; b.fillRect(0, 50, BW, BH - 50);
    if (this._ring) { this._ring.material.map.needsUpdate = true; return; }
    const bt = new THREE.CanvasTexture(bc);
    bt.wrapS = THREE.RepeatWrapping;
    bt.magFilter = THREE.LinearFilter; bt.minFilter = THREE.LinearFilter;
    const ring = this._ring = new THREE.Mesh(
      new THREE.CylinderGeometry(180, 180, 44, 24, 1, true),
      new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true }),
    );
    ring.renderOrder = -9;
    ring.frustumCulled = false;
    ring.position.y = 16;
    this.sky.add(ring);
  }

  /** How much of the picture's width a 4:3 box takes: the old television's (fx.tv). All of it on a screen narrower than 4:3. */
  boxW() {
    const r = this.post.uniforms.uRes.value;
    return Math.min(1, (4 / 3) / (r.x / r.y));
  }

  setHires(on) {
    this.lines = on ? 480 : 240;
    this.resize();
  }

  resize() {
    const w = window.innerWidth || 800;
    const h = window.innerHeight || 600;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    const rh = this.lines;
    const rw = Math.max(160, Math.round(rh * Math.min(aspect, 2.4)));
    this.rt.setSize(rw, rh);
    this.post.uniforms.uRes.value.set(rw, rh);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  render(time) {
    const u = this.post.uniforms;
    u.uRage.value = this.fx.rage;
    u.uGlitch.value = this.fx.glitch;
    u.uFlash.value = this.fx.flash;
    u.uBonk.value = this.reduce.motion ? 0 : this.fx.bonk;
    u.uPulse.value = this.reduce.motion ? 1 : 0.85 + 0.15 * Math.sin((time % 1000) * (3 + this.fx.rage * 7));
    u.uDark.value = Math.max(this.fx.dark, this.fx.black);
    u.uPull.value = this.fx.pull;
    u.uPullAt.value.set(this.fx.pullX, this.fx.pullY);
    u.uGrey.value = this.fx.grey;
    u.uTv.value = this.fx.tv;
    u.uBoxW.value = this.boxW();
    u.uTime.value = time % 1000;
    if (this.sky) this.camera.getWorldPosition(this.sky.position);
    if (this.before) this.before(this.renderer);
    this.renderer.setRenderTarget(this.rt);
    if (this.fx.wire > 0) {
      // every surface drawn as its lines, and nothing behind them
      const sc = this.scene, bg = sc.background, sky = this.sky && this.sky.visible;
      sc.overrideMaterial = this.wireMat;
      sc.background = this.wireBg;
      if (this.sky) this.sky.visible = false;
      this.renderer.render(sc, this.camera);
      sc.overrideMaterial = null;
      sc.background = bg;
      if (this.sky) this.sky.visible = sky;
    } else this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCam);
  }
}
