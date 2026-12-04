// What happens to the town when Dustin gives up on the casino argument.
//
// Ms. {last} cannot be convinced, and that never changes. What changes is what
// he does about it: once in each act she comes back to it (the rounds are in
// dialogue.js, the lines in DIVA). `casino` in the day's flags is unset,
// 'house' (he gave up, at any point, and it cannot be taken back that day) or
// 'theatre' (he told her the truth all three times).
//
// A casino night spreads: from the next act on the marquee has changed its
// mind, the lobby has been dressed for it, and people have a line about it.

import * as THREE from 'three';
import { G } from '../state.js';
import { CASINO } from '../data/cast.js';
import { BILL } from '../data/marquee.js';
import { signMaterial } from '../world/tex.js';
import { story } from './story.js';

const flat = (hex) => new THREE.MeshBasicMaterial({ color: hex });

export const casino = {
  scene: null, sign: null, lobby: null, lines: BILL.lines,

  init(scene, world) {
    this.scene = scene;
    this.sign = world.marquee;
    if (!this.hooked) { this.hooked = true; G.hooks.act.push(() => this.refresh()); }
    this.refresh();
  },

  /** He gave up, and an act has opened since: it has got around. */
  town() {
    return story.get('casino') === 'house' && story.act > (story.get('foldAct') ?? 9);
  },

  /** One line each, ahead of their own the first time and now and then after. */
  lineFor(npc) {
    const l = this.town() && CASINO.lines[npc.id];
    if (!l) return null;
    if (!story.has('cas-' + npc.id)) { story.set('cas-' + npc.id); return l; }
    return Math.random() < 0.2 ? l : null;
  },

  /** Make the marquee and the lobby match. */
  refresh() {
    const on = this.town();
    const lines = on ? [BILL.lines[0], CASINO.marquee] : BILL.lines;
    if (this.sign && lines.join('|') !== this.lines.join('|')) {
      const { opts } = this.sign.userData;
      const old = this.sign.material.map;
      this.sign.material.map = signMaterial(lines, opts).map;
      this.sign.material.needsUpdate = true;
      if (old) old.dispose();
    }
    this.lines = lines;
    if (on && !this.lobby) this.lobby = this.dress();
    if (this.lobby) this.lobby.visible = on;
  },

  /** The lobby, as Deb would do it: a sign on the box office, two card tables, a bowl of buttons. */
  dress() {
    const g = new THREE.Group();
    const box = (mat, x0, y0, z0, x1, y1, z1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      g.add(m);
    };
    const sign = (text, x, y, z, w, h, rotY, opts) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signMaterial(text, opts));
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      g.add(m);
    };
    const hand = { w: 256, h: 96, bg: '#efe6cf', fg: '#20242c', border: null, font: 'bold 54px "Comic Sans MS", "Marker Felt", cursive' };
    sign(CASINO.cashier, 17.44, 1.5, 12.5, 1.5, 0.56, -Math.PI / 2, hand);
    const leg = flat(0x2c2c30), felt = flat(0x1f6b3a);
    for (const [x, z] of [[14.2, 17.4], [11.4, 18]]) {
      box(leg, x + 0.05, 0, z + 0.05, x + 0.11, 0.72, z + 0.11);
      box(leg, x + 1.09, 0, z + 0.05, x + 1.15, 0.72, z + 0.11);
      box(leg, x + 0.05, 0, z + 1.09, x + 0.11, 0.72, z + 1.15);
      box(leg, x + 1.09, 0, z + 1.09, x + 1.15, 0.72, z + 1.15);
      box(felt, x, 0.72, z, x + 1.2, 0.78, z + 1.2); // the felt is hot-glued
    }
    box(flat(0xd8d2c0), 14.6, 0.78, 17.8, 15, 0.9, 18.2); // the bowl
    box(flat(0xb03030), 14.66, 0.9, 17.86, 14.94, 0.93, 18.14); // buttons
    sign(CASINO.chips, 14.8, 1.0, 18.22, 0.5, 0.2, 0, { ...hand, w: 128, h: 48, font: 'bold 30px "Comic Sans MS", "Marker Felt", cursive' });
    this.scene.add(g);
    return g;
  },
};
