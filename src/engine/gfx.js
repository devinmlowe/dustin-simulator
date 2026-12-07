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
uniform float uDark;    // fade to black 0..1
uniform float uPull;    // the room pulled toward a point 0..1 (src/game/theory.js)
uniform vec2 uPullAt;   // where, on the screen (0..1; may be off it)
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
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }

void main() {
  vec2 uv = vUv;

  // bonk: quick double-vision wobble
  uv.x += sin(uv.y * 18.0 + uTime * 40.0) * 0.012 * uBonk;

  // the pull: the meltdown, slowed down and aimed. The picture swirls and pinches in toward
  // one point, most of all near it, and a slow tear runs through it. pd is kept for later.
  vec2 pd = vec2(1.0);
  if (uPull > 0.0) {
    float asp = uRes.x / uRes.y;
    pd = (uv - uPullAt) * vec2(asp, 1.0);
    float r = length(pd);
    float fall = exp(-r * 3.2);
    float ang = uPull * (1.9 * fall + 0.05 * sin(uTime * 0.6 + r * 5.0));
    float sc = 1.0 + uPull * 0.7 * fall;
    vec2 q = vec2(pd.x * cos(ang) - pd.y * sin(ang), pd.x * sin(ang) + pd.y * cos(ang)) * sc;
    uv = uPullAt + q / vec2(asp, 1.0);
    float band = floor(uv.y * 18.0 + uTime * 1.4);
    float n = hash(band * 57.3 + floor(uTime * 2.5));
    uv.x += (n - 0.5) * 0.05 * uPull * step(0.8, n);
    uv = clamp(uv, 0.001, 0.999);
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
  float pulse = 0.85 + 0.15 * sin(uTime * (3.0 + uRage * 7.0));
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

  // near the point the colours come apart along the pull, and in the middle of it there is nothing
  if (uPull > 0.0) {
    float r = length(pd);
    vec2 dir = normalize(pd + 1e-5) / vec2(uRes.x / uRes.y, 1.0);
    float sh = 0.014 * uPull * exp(-r * 2.0);
    col.r = mix(col.r, texture2D(tDiffuse, clamp(uv + dir * sh, 0.001, 0.999)).r, min(1.0, uPull * 2.0));
    col.b = mix(col.b, texture2D(tDiffuse, clamp(uv - dir * sh, 0.001, 0.999)).b, min(1.0, uPull * 2.0));
    col *= 1.0 - (1.0 - smoothstep(0.0, 0.05 * uPull, r)) * min(1.0, uPull * 1.4);
  }

  if (uGlitch > 0.0) {
    float sh = 0.012 * uGlitch;
    col.r = texture2D(tDiffuse, uv + vec2(sh, 0.0)).r;
    col.b = texture2D(tDiffuse, uv - vec2(sh, 0.0)).b;
    col = mix(col, 1.0 - col, step(0.985, hash(floor(uTime * 12.0))) * uGlitch);
  }

  // slight red wash everywhere, heavy at the edges
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 red = vec3(lum * 1.25 + 0.16, lum * 0.22, lum * 0.16);
  float redAmt = clamp(uRage * (0.22 + 0.75 * edge) * pulse, 0.0, 1.0);
  col = mix(col, red, redAmt);

  // vignette darkening at high rage
  col *= 1.0 - edge * uRage * 0.35;

  // 5 bits a channel, with the 4x4 ordered dither that hid it (laid out in low-res pixels)
  vec2 px = floor(vUv * uRes);
  float bayer = bayer2(0.5 * px) * 0.25 + bayer2(px);
  col = floor(col * 31.0 + 0.28 + bayer * 0.44) / 31.0;

  col = mix(col, vec3(1.0), uFlash);
  col *= 1.0 - uDark;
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

    this.fx = { rage: 0, glitch: 0, flash: 0, bonk: 0, dark: 0, pull: 0, pullAt: [0.5, 0.5] };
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
        uDark: { value: 0 },
        uPull: { value: 0 },
        uPullAt: { value: new THREE.Vector2(0.5, 0.5) },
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
    u.uBonk.value = this.fx.bonk;
    u.uDark.value = this.fx.dark;
    u.uPull.value = this.fx.pull;
    u.uPullAt.value.set(this.fx.pullAt[0], this.fx.pullAt[1]);
    u.uTime.value = time % 1000;
    if (this.sky) this.camera.getWorldPosition(this.sky.position);
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCam);
  }
}
