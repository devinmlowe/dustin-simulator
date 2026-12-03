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
uniform float uTime;
varying vec2 vUv;

float hash(float n) { return fract(sin(n) * 43758.5453); }

void main() {
  vec2 uv = vUv;

  // bonk: quick double-vision wobble
  uv.x += sin(uv.y * 18.0 + uTime * 40.0) * 0.012 * uBonk;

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
  for (int i = 0; i < 10; i++) {
    float t = float(i) / 9.0;
    float s = 1.0 - blur * t * 3.0;
    float a = blur * t * 1.6;
    vec2 q = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a)) * s + 0.5;
    float w = 1.0 - t * 0.6;
    col += texture2D(tDiffuse, q).rgb * w;
    tw += w;
  }
  col /= tw;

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

  // cheap 5-bit colour banding
  float dith = hash(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) - 0.5;
  col = floor(col * 31.0 + 0.5 + dith * 0.6) / 31.0;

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
    });

    this.fx = { rage: 0, glitch: 0, flash: 0, bonk: 0, dark: 0 };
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
        uTime: { value: 0 },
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

  /** A sky that is haze at the horizon and blue overhead, painted with vertex colours. */
  addSky(horizon, mid, zenith) {
    const g = new THREE.SphereGeometry(190, 14, 10);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    const a = new THREE.Color(horizon), b = new THREE.Color(mid), c = new THREE.Color(zenith), o = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const t = Math.max(0, pos.getY(i) / 190);
      if (t < 0.28) o.copy(a).lerp(b, t / 0.28); else o.copy(b).lerp(c, (t - 0.28) / 0.72);
      col[i * 3] = o.r; col[i * 3 + 1] = o.g; col[i * 3 + 2] = o.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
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
    u.uTime.value = time % 1000;
    if (this.sky) this.camera.getWorldPosition(this.sky.position);
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCam);
  }
}
