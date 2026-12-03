import * as THREE from 'three';
import { G, save } from '../state.js';
import { LADDERS } from '../world/map.js';

// Things worth walking over to get a floating arrow: it turns, bobs and
// glows, the way a 1998 game told you a thing could be used. Gold is a job
// on the list, green is a game, blue is a ladder. Job arrows go away when
// the job is done. Ladder arrows point the way the ladder goes from where
// Dustin is standing: up from the bottom, down from the top.

const COLORS = {
  job: [0xffd84a, 0xb8741a],
  game: [0x6ff09a, 0x1f8a4c],
  ladder: [0x8fe4ff, 0x2a7fc4],
};

let arrowGeo = null;
function arrow() {
  if (arrowGeo) return arrowGeo;
  const s = new THREE.Shape();
  s.moveTo(0, -0.3); s.lineTo(0.27, 0.02); s.lineTo(0.11, 0.02); s.lineTo(0.11, 0.3); s.lineTo(-0.11, 0.3); s.lineTo(-0.11, 0.02); s.lineTo(-0.27, 0.02); s.closePath();
  arrowGeo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false });
  arrowGeo.translate(0, 0, -0.06);
  return arrowGeo;
}

let haloTex = null;
function halo() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 1, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  haloTex = new THREE.CanvasTexture(c);
  return haloTex;
}

export class Beacons {
  constructor(scene, fixtures) {
    this.list = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    const mats = {};
    const make = (kind, x, y, z, up = false) => {
      if (!mats[kind]) {
        const [face, side] = COLORS[kind];
        mats[kind] = [new THREE.MeshBasicMaterial({ color: face, fog: false }), new THREE.MeshBasicMaterial({ color: side, fog: false })];
      }
      const g = new THREE.Group();
      const a = new THREE.Mesh(arrow(), mats[kind]);
      if (up) a.rotation.z = Math.PI;
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: COLORS[kind][0], blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
      g.add(a, h);
      g.position.set(x, y, z);
      this.group.add(g);
      const b = { kind, g, a, h, x, y, z, up, t: this.list.length * 1.7, on: true };
      this.list.push(b);
      return b;
    };
    for (const f of fixtures) {
      const game = f.kind === 'arcade' || f.kind === 'raulk';
      const b = make(game ? 'game' : 'job', f.x, f.y + (f.kind === 'arcade' ? 1.2 : f.kind === 'raulk' ? 0.75 : 0.85), f.z);
      b.fixture = f;
      // done jobs lose their arrow; games can always be played again, and the stage manager's desk ends the day
      b.task = game || f.id === 'smdesk' ? null : f.id;
    }
    for (const l of LADDERS) {
      const x = (l.r[0] + l.r[2]) / 2 + (l.out || 0), z = (l.r[1] + l.r[3]) / 2;
      // above Dustin's eye line at either end, so the arrow never sits in front of what he is looking at
      make('ladder', x, l.y0 + 2.9, z, true).ladder = { l, top: false };
      make('ladder', x, l.y1 + 2.5, z, false).ladder = { l, top: true };
    }
  }

  /** eye: where the camera is. feet: Dustin's height off the ground decides which end of a ladder is marked. */
  update(dt, eye, feetY) {
    const hide = G.meltdown > 0;
    for (const b of this.list) {
      let on = !hide;
      if (b.task && save.tasks[b.task]) on = false;
      if (b.ladder) {
        const mid = (b.ladder.l.y0 + b.ladder.l.y1) / 2;
        on = on && (b.ladder.top ? feetY > mid : feetY <= mid);
      }
      const d = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z);
      if (d > 60) on = false;
      b.g.visible = on;
      if (!on) continue;
      b.t += dt;
      // ladders: the arrow travels the way you would; everything else just bobs
      const slide = b.ladder ? ((b.t * 0.9) % 1) : 0;
      const off = b.ladder ? (b.up ? 1 : -1) * (slide * slide * (3 - 2 * slide)) * 0.4 : Math.sin(b.t * 2.6) * 0.07;
      b.g.position.y = b.y + off;
      b.a.rotation.y = b.t * 2.2;
      // bigger from across the room, out of the way up close
      const s = Math.min(2.4, Math.max(1, d / 9)) * Math.min(1, Math.max(0.4, (d - 0.5) / 1.3));
      b.a.scale.setScalar(s);
      const pulse = 1 + Math.sin(b.t * 4) * 0.12;
      b.h.scale.setScalar(s * 1.5 * pulse);
      b.h.material.opacity = (b.ladder ? 1 - slide * 0.6 : 0.8) * Math.min(1, Math.max(0.25, (d - 0.5) / 1.3));
    }
  }
}
