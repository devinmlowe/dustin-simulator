import * as THREE from 'three';
import { G, rand, pick, stat } from '../state.js';
import { GRAVITY } from '../engine/phys.js';
import { worldMats } from '../world/tex.js';
import { NOW } from '../world/light.js';
import { WAKE, WAKE_UNDER } from '../world/map.js';
import { DUSTIN } from '../data/cast.js';
import { achieve, addScore } from './rules.js';
import { closeDialog } from './dialogue.js';

// When the stupidity meter fills, reality stops pretending. Physics, textures
// and gravity all take a personal day; then Dustin wakes up somewhere.

// Reduce flashing: one steady dim sky and fog for the whole meltdown, no tearing or inversion, and black
// at the end where there was white. Everything that happens still happens; only the picture is calmer.
const STEADY = new THREE.Color(0x2a2731);
function steady() {
  const s = G.gfx.scene;
  s.background.copy(STEADY);
  s.fog.color.copy(STEADY);
  if (G.gfx.sky) G.gfx.sky.material.color.copy(STEADY);
}

const GARBAGE = ['STUPID_LINE_NOT_FOUND', 'npc.say(undefined)', 'ERR: PATIENCE == NULL', 'missing string #D057', 'AAAAAAAAAAAAAAAA', 'please restart Dustin', 'texture "calm.png" failed to load'];

export function startMeltdown() {
  if (G.meltdown > 0) return;
  G.meltdown = 11;
  G.meltTick = 0;
  closeDialog();
  achieve('melt');
  stat('meltdowns');
  addScore(200);
  if (G.wanted) G.wanted.melted(); // trouble, or in front of HR a write-up
  G.sound.sfx('glitch');
  G.voice.hush();
  G.ui.toast('STUPIDITY OVERFLOW', 'Reality will resume shortly.', 'bad');
  G.player.locked = false;
  G.player.gravScale = 0.12;
  G.player.ext.y = 7;
  G.props.blast(G.player.pos, 40, 3);
  if (G.reduce.flash) steady();
  for (const n of G.npcs) {
    if (n.gone) continue;
    n.ragdoll(rand(-6, 6), rand(8, 17), rand(-6, 6), 12);
  }
}

export function updateMeltdown(dt) {
  if (G.meltdown <= 0) return;
  G.meltdown -= dt;
  const t = G.meltdown;
  const fx = G.gfx.fx;
  const calm = G.reduce.flash;
  const ramp = t < 1.6 ? 1 - t / 1.6 : 0;
  fx.glitch = calm ? 0 : 1;
  fx.flash = calm ? 0 : ramp;
  fx.black = calm ? ramp : 0;
  if (calm) steady();

  G.meltTick -= dt;
  if (G.meltTick <= 0 && t > 1.6) {
    G.meltTick = rand(0.45, 0.9);
    G.phys.setGravity(rand(-7, 7), rand(-9, 6), rand(-7, 7));
    // somebody's texture is now somebody else's
    const a = pick(worldMats), b = pick(worldMats);
    a.map = b.userData.origMap;
    if (!calm) {
      G.gfx.scene.background.setHSL(Math.random(), 0.9, 0.55);
      G.gfx.scene.fog.color.copy(G.gfx.scene.background);
      if (G.gfx.sky) G.gfx.sky.material.color.copy(G.gfx.scene.background);
    }
    G.sound.sfx('glitch');
    G.voice.subtitle(pick(G.npcs).name, pick(GARBAGE), '#f33', 1.2);
    const n = pick(G.npcs);
    if (!n.gone) n.ragdoll(rand(-8, 8), rand(6, 14), rand(-8, 8), 6);
    G.props.blast(G.player.pos, 30, 1.5);
  }
  if (t < 1.6 && !G.meltWhite) {
    G.meltWhite = true;
    G.sound.sfx('whiteout');
  }
  if (t <= 0) endMeltdown();
}

function endMeltdown() {
  G.meltdown = 0;
  G.meltWhite = false;
  G.phys.setGravity(0, GRAVITY, 0);
  for (const m of worldMats) m.map = m.userData.origMap;
  // back to whatever time of day it is, not to the morning
  G.gfx.scene.background.set(NOW.haze);
  G.gfx.scene.fog.color.set(NOW.haze);
  if (G.gfx.sky) G.gfx.sky.material.color.set(0xffffff);
  G.gfx.fx.glitch = 0;
  // he wakes out of white, or with Reduce flashing out of black, over the same second and a half
  if (G.reduce.flash) {
    G.gfx.fx.black = 1;
    G.blackOut = 1.4;
  } else {
    G.gfx.fx.black = 0;
    G.gfx.fx.flash = 1;
    G.flashOut = 1.4;
  }
  G.rage = 6;
  // from THE THEORY's stage 3 there is one more place, under the stage, and the bar's line is a little thinner
  const thin = !!(G.evidence && G.evidence.thin());
  const places = thin ? [...WAKE, WAKE_UNDER] : WAKE;
  const i = G.wakeAt != null ? G.wakeAt : (Math.random() * places.length) | 0; // (the smoke run picks one)
  G.wakeAt = null;
  const w = places[i] || WAKE[0];
  G.player.gravScale = 1;
  G.player.teleport(w.x, w.y, w.z);
  const said = w === WAKE_UNDER ? DUSTIN.wakeThin.under : thin && w.id === 'bar' ? DUSTIN.wakeThin.bar : DUSTIN.wake[i];
  G.ui.wake('Dustin wakes up ' + (w === WAKE_UNDER ? '' : 'in ') + said);
  // THE THEORY: he read every word of that (src/game/evidence.js)
  G.after(2, () => { if (G.evidence) G.evidence.found('subtitles'); });
  for (const n of G.npcs) if (n.rag) n.rag.t = rand(0.5, 3);
}
