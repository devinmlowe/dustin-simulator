import * as THREE from 'three';

// The LOAD-IN! cabinets run an attract mode, the way a machine in the corner
// of a bar does when nobody is playing it: the title flashes, a spool falls,
// and it says what to press.

const W = 64, H = 56;

export class Attract {
  constructor(scene, fixtures) {
    this.screens = [];
    this.t = 0;
    this.tick = 0;
    this.beepT = 5;
    for (const f of fixtures) {
      if (f.kind !== 'arcade' || !f.screen) continue;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.62), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
      m.position.set(f.screen.x, f.screen.y, f.screen.z);
      m.rotation.y = f.screen.rot;
      scene.add(m);
      // the glow it throws on whoever stands in front of it
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.3), new THREE.MeshBasicMaterial({ color: 0x40f0a0, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      glow.position.copy(m.position);
      glow.position.x += Math.sin(f.screen.rot) * 0.012;
      glow.position.z += Math.cos(f.screen.rot) * 0.012;
      glow.rotation.y = f.screen.rot;
      scene.add(glow);
      this.screens.push({ f, g: c.getContext('2d'), tex, glow, phase: this.screens.length * 1.3 });
    }
  }

  draw(s, touch) {
    const g = s.g, t = this.t + s.phase, beat = Math.floor(t * 2);
    g.fillStyle = '#080818';
    g.fillRect(0, 0, W, H);
    // the truss, and who is on it
    g.fillStyle = '#5a5a78';
    g.fillRect(4, 16, 56, 2);
    for (let x = 6; x < 60; x += 6) g.fillRect(x, 18, 1, 3);
    const dx = 14 + Math.round((Math.sin(t * 0.9) * 0.5 + 0.5) * 34);
    g.fillStyle = '#c4501e'; g.fillRect(dx, 9, 3, 2); // the hair
    g.fillStyle = '#f0c8a8'; g.fillRect(dx, 11, 3, 2);
    g.fillStyle = '#222230'; g.fillRect(dx - 1, 13, 5, 3);
    // a spool on its way down
    const fall = (t * 22) % 34;
    g.fillStyle = '#ffd84a'; g.fillRect(dx + 1 - ((beat % 2) ? 0 : 1), 20 + fall, 3, 3);
    // somebody climbing up with a note
    const cy = 50 - ((t * 5) % 28);
    g.fillStyle = '#3fb7e8'; g.fillRect(30, cy, 3, 4);
    g.fillStyle = '#fff'; g.fillRect(33, cy, 2, 2);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 9px Impact, "Arial Black", sans-serif';
    g.fillStyle = beat % 2 ? '#40f0a0' : '#f04090';
    g.fillText('LOAD-IN!', W / 2, 5);
    if (beat % 4 < 3) {
      g.fillStyle = '#000'; g.fillRect(8, 43, 48, 11);
      g.fillStyle = '#fff8c0';
      g.font = 'bold 8px Impact, "Arial Black", sans-serif';
      g.fillText(touch ? 'USE TO PLAY' : 'E TO PLAY', W / 2, 49);
    }
    s.tex.needsUpdate = true;
  }

  /** eye: the camera. Only the screens near enough to see are redrawn. */
  update(dt, eye, sound, quiet) {
    this.t += dt;
    this.tick -= dt;
    let nearest = 99;
    for (const s of this.screens) {
      const d = Math.hypot(s.f.screen.x - eye.x, s.f.screen.z - eye.z);
      if (d < nearest) nearest = d;
      s.glow.material.opacity = 0.12 + Math.sin((this.t + s.phase) * 6.3) * 0.05;
      if (this.tick <= 0 && d < 26) this.draw(s, document.body.classList.contains('touch'));
    }
    if (this.tick <= 0) this.tick = 0.14;
    this.beepT -= dt;
    if (!quiet && nearest < 6.5 && this.beepT <= 0) {
      this.beepT = 9 + Math.random() * 6;
      sound.sfx('coin', 1.3);
    }
  }
}
