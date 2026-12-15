import './style.css';
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { G, settings, save, saveGame, eraseSave, onSaveRefused, rand, pick, clamp, stat, reduced, onSystemMotion } from './state.js';
import { Gfx } from './engine/gfx.js';
import { Phys } from './engine/phys.js';
import { Input } from './engine/input.js';
import { Sound } from './engine/audio.js';
import { Voice } from './engine/voice.js';
import { buildMaterials, imageTexture } from './world/tex.js';
import { buildWorld, SPAWN, POINTS, ZONES, inRect } from './world/map.js';
import { markSvg, loadSvgImage } from './assets/logo.js';
import { BRAND } from './assets/brand.js';
import { BILL } from './data/marquee.js';
import { makePlainMaterials, makeHumanoid, poseHumanoid } from './game/models.js';
import { Player } from './game/player.js';
import { NPC } from './game/npc.js';
import { Props, populateProps, restoreErrandProps } from './game/props.js';
import { Cat, Rats, Traffic, spawnPigeons } from './game/critters.js';
import { Beacons } from './game/beacons.js';
import { Attract } from './game/attract.js';
import { errands } from './game/errands.js';
import { office } from './game/office.js';
import { outbox } from './game/outbox.js';
import { fuses } from './game/fuses.js';
import { MiniHost } from './game/minigames.js';
import { llm } from './game/llm.js';
import { brain } from './game/brain.js';
import * as feedback from './game/feedback.js';
import { startAnalytics, analyticsDecision, trackProgress } from './analytics.js';
import { CAST, DIVA, DUSTIN, POOLS, CASINO, SHOW, SEEN, NEW_GAME, STUPID_DAYS, ENDING, TIERS, THANKS, THREADS, ACT_NOT_YET, HR, THEORY } from './data/cast.js';
import { prereads } from './game/prereads.js';
import { story } from './game/story.js';
import { threads } from './game/threads.js';
import { ui } from './ui.js';
import {
  ACH, TASKS_FOR_ENDING, canCallPlaces, actCard, initRules, updateRules, addScore, addRage, achieve, completeTask, tasksDone, taskList, refreshTasks, dustinSays, sighAt,
  stupidity,
} from './game/rules.js';
import { begin as beginDialog, show as showDialog, openReply, closeDialog, dialogOpen, dialogBusy, startMeeting, updateMeeting, meetingSip, sendDivaToStage, divaGuardLine, divaTwirlLine } from './game/dialogue.js';
import { startMeltdown, updateMeltdown } from './game/meltdown.js';
import { MapView } from './mapview.js';
import { moodAt, lightAt, NOW, setTimeOfDay } from './world/light.js';
import { dogs, openDog } from './game/dogs.js';
import { casino } from './game/casino.js';
import { show } from './game/show.js';
import { report } from './game/report.js';
import { theory } from './game/theory.js';
import { evidence } from './game/evidence.js';
import { rebill } from './game/rebill.js';
import { narrator } from './game/narrator.js';
import { wanted, TROUBLE } from './game/wanted.js';

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
let gfx, phys, input, sound, voice, player, props, mini, cat, pigeons, rats, traffic, mirror, world, beacons, attract;
let hvacAt = -99, hintT = 0;
const _cam = new THREE.Vector3(), _mood = { sky: [0, 0, 0], ground: [0, 0, 0], key: [0, 0, 0], dir: [0, 1, 0], fog: [0, 0, 0], near: 16, far: 120 };
const _warm = new THREE.Color(1.0, 0.62, 0.26); // the amber of the bows' light
let last = 0, modeAt = 0, target = null, shoveCd = 0, sighCd = 0, llmT = 0, ghostT = 20, smooth = 0, mapT = 0, mapView = null, hemi = null, sun = null;

// tiny scheduler so "after he finishes talking" survives pausing
const timers = [];
G.after = (sec, fn) => timers.push({ t: sec, fn });

boot().catch((e) => {
  console.error(e);
  ui.boot('It broke. (' + (e && e.message ? e.message : e) + ') Glitches are features, but not this one.');
});

async function boot() {
  ui.init();
  ui.show('splash');
  const t0 = performance.now();
  const canvas = document.getElementById('game');

  gfx = G.gfx = new Gfx(canvas);
  gfx.setHires(settings.hires);
  gfx.reduce = G.reduce;
  applyReduce();
  onSystemMotion(() => { applyReduce(); if (ui.loadReduce) ui.loadReduce(); });
  // a save that is already past the morning is built lit for the time it has got to
  setTimeOfDay(story.act);
  G.timeOfDay = NOW.act;
  gfx.scene.background = new THREE.Color(NOW.haze);
  gfx.scene.fog = new THREE.Fog(NOW.haze, 16, 120);
  gfx.addSky(NOW.haze, NOW.mid, NOW.top, NOW.clouds);
  // two real lights, for the things that move; the town itself is painted (world/light.js)
  hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, Math.PI);
  sun = new THREE.DirectionalLight(0xffffff, Math.PI);
  gfx.scene.add(hemi, sun, sun.target);
  setMood(0, true);

  ui.boot('compiling physics (WebAssembly)…');
  phys = G.phys = await Phys.create();
  ui.boot('painting textures…');
  buildMaterials();
  makePlainMaterials();
  const markImg = await loadSvgImage(markSvg(BRAND.accent));
  ui.boot('building the theatre…');
  world = G.world = buildWorld(gfx.scene, phys, { markImg, brand: BRAND.name });

  input = G.input = new Input(canvas);
  input.owner = (e) => ui.dialogKey(e); // an open conversation has Tab, Space and Enter on its buttons
  sound = G.sound = new Sound();
  voice = G.voice = new Voice(sound, ui.el.subs);
  G.ui = ui;
  mapView = new MapView(ui.el['map-canvas']);
  ui.onMapTap = () => toggleMap(false);
  G.hooks.foldMap = () => toggleMap(false);
  ui.onFollow = () => evidence.follow();
  ui.onMapTab = (tab) => { if (ui.mapTab !== tab) { ui.mapTab = tab; refreshTasks(); sound.sfx('blip'); } };
  player = G.player = new Player(gfx, phys, input, sound);
  player.doors = world.doors;

  props = G.props = new Props(gfx.scene, phys);
  populateProps(props);

  ui.boot('hiring the cast…');
  const ctx = { scene: gfx.scene, phys, voice, player, sound };
  G.npcs = CAST.map((def) => new NPC(def, ctx));
  const kyle = G.npcs.find((n) => n.id === 'kyle');
  kyle.pos.set(2, 0.05, -23);
  kyle.cool = 1.5;

  const diva = new NPC({ ...DIVA, lines: DIVA.idle, noTall: true, at: [POINTS.divaStart.x, 0.05, POINTS.divaStart.z] }, ctx);
  G.npcs.push(diva);
  G.diva = diva;
  G.guards = [0, Math.PI].map((slot, i) => {
    const g = new NPC({
      id: 'guard' + i, name: 'Entourage', role: 'Sunglasses Indoors', zone: 'lobby', entourage: true,
      look: { shirt: '#111114', pants: '#111114', hair: '#111', skin: i ? '#b98060' : '#e9b995', face: 'flat', height: 1.86, extra: 'shades' },
      voice: { pitch: 0.4, rate: 0.9 }, lines: [], at: [POINTS.divaStart.x + (i ? 1.3 : -1.3), 0.05, POINTS.divaStart.z],
    }, ctx);
    g.state = g.baseState = 'escort';
    g.boss = diva;
    g.slot = slot;
    G.npcs.push(g);
    return g;
  });
  if (save.tasks.diva) {
    sendDivaToStage(diva);
    diva.pos.set(POINTS.stageCenter.x, 1, POINTS.stageCenter.z + 1.5);
    diva.state = 'perform';
  }

  cat = new Cat(gfx.scene);
  dogs.init(gfx.scene);
  G.dogs = dogs;
  pigeons = spawnPigeons(gfx.scene);
  beacons = G.beacons = new Beacons(gfx.scene, world.fixtures);
  attract = new Attract(gfx.scene, world.fixtures);
  office.init(gfx.scene);
  G.office = office;
  G.fuses = fuses;
  G.outbox = outbox;
  wanted.init(gfx.scene);
  G.wanted = wanted;
  rats = new Rats(gfx.scene, imageTexture(markImg, 128, 128));
  traffic = new Traffic(gfx.scene);

  // the founder: a statue who also had questions
  const statue = makeHumanoid({ skin: '#8a8f96', shirt: '#8a8f96', pants: '#7a7f86', hair: '#6a6f76', face: 'blank', height: 2.2, hairStyle: 'bald' });
  poseHumanoid(statue, 'tpose', 0);
  statue.group.position.set(-38, 1.0, 10);
  statue.shadow.visible = false;
  gfx.scene.add(statue.group);

  // dressing-room mirror: the only way to see Dustin without leaving his head
  mirror = new Reflector(new THREE.PlaneGeometry(5.4, 1.8), { textureWidth: 384, textureHeight: 128, color: 0xb4bcc4, clipBias: 0.003 });
  mirror.position.set(-19.83, 1.85, -8);
  mirror.rotation.y = Math.PI / 2;
  gfx.scene.add(mirror);
  const rc = mirror.getReflectionCamera(gfx.camera);
  rc.layers.enable(1);
  rc.layers.disable(2);

  initRules();
  const heard = G.hooks.heard;
  G.hooks.heard = (npc, line) => {
    if (npc.distTo(player.pos) < 11) errands.onHeard(npc, line);
    const before = G.rage;
    heard(npc, line);
    if (G.rage > before) G.spike = 1;
  };
  G.flags = { ghostLit: !!save.tasks.ghost };
  G.brand = BRAND;
  G.bill = BILL; // tonight's show and headliner: the marquee and the star both read it
  G.errands = errands;
  G.llm = llm; // so the smoke run can watch how many lines were asked for and answered
  G.brain = brain; // and whether the on-device brain is offered, loading or ready (brain/try-pack.mjs drives it)
  errands.init();
  threads.init();
  G.threads = threads;
  G.hooks.storyLine = (npc) => narrator.margeLine(npc) || threads.lineFor(npc) || evidence.lineFor(npc) || office.lineFor(npc) || outbox.lineFor(npc) || casino.lineFor(npc);
  G.hooks.act.push((n) => { for (const p of G.npcs) p.applyAct(n); });
  for (const p of G.npcs) p.applyAct(story.act);
  G.casino = casino;
  casino.init(gfx.scene, world);
  G.hooks.openMini = (kind, done) => openMini(kind, done);
  G.hooks.ghostVoice = ghostVoice;
  G.hooks.callPlaces = callPlaces;
  G.show = show;
  G.report = report;
  G.theory = theory;
  // the presentation, from anywhere: Lou's reply calls it, and so do the smoke run and anybody filming it
  G.hooks.theory = { present: () => theory.present(), ready: () => theory.ready(), ghost: () => theory.presentGhost(), narrator: (end) => narrator.start(end || story.theory.end, startEnding) };
  G.narrator = narrator;
  // THE THEORY: the thread that leads to it, and the board in his office
  G.evidence = evidence;
  G.rebill = rebill;
  G.traffic = traffic;
  evidence.init();
  G.hooks.act.push(timeOfDay);
  G.hooks.lightAt = (...a) => [...lightAt(...a)]; // and what the light is doing, for the smoke run
  G.hooks.now = () => ({ ...NOW });
  G.hooks.stupidity = stupidity;
  G.hooks.ending = startEnding; // the curtain call, whatever is or is not done: for the smoke run
  G.hooks.newGamePlus = endEnding; // the morning after the credits, without them: for the smoke run
  G.hooks.refreshTasks = refreshTasks;
  G.hooks.journal = () => errands.journal();
  G.hooks.dialog = { show: showDialog, close: closeDialog }; // a round of a conversation, and its end: for the smoke run

  mini = new MiniHost(ui, sound);
  G.mini = mini;
  wireUi();
  input.bindTouch(document.getElementById('touch'));
  input.onLockLost = () => { if (G.mode === 'play') pause(); };
  ui.setScore(save.score || 0);
  window.__dustin = G; // debug handle. A real 1998 game would have shipped with this too.
  G.story = story;
  Object.assign(G.hooks, { job: completeTask, taskList, canCallPlaces, dlgBusy: dialogBusy }); // for the smoke run, with the line below
  G.hooks.endingLines = (tier = wanted.endTier()) => endingLines(tier).map((l) => l[0]); // the cards the day would get, for the smoke run
  G.save = save;
  G.prereads = prereads; // for the smoke run
  G.rats = rats; // for the smoke run
  G.catPos = () => ({ x: cat.pos.x, y: cat.pos.y, z: cat.pos.z });
  window.__dustin_stats = () => save.stats;
  G.analytics = { status: startAnalytics(), decide: analyticsDecision }; // visit counts; off unless this is the published site

  ui.boot('ready.');
  const wait = Math.max(0, 1700 - (performance.now() - t0));
  setTimeout(() => {
    ui.show('title');
    setMode('title');
  }, wait);
  requestAnimationFrame(frame);
}

function setMode(m) {
  G.mode = m;
  modeAt = performance.now();
}

function wireUi() {
  const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
  on('btn-start', startGame);
  on('btn-settings', () => { ui.backTo = 'title'; ui.show('settings'); });
  on('btn-how', () => { ui.backTo = 'title'; ui.show('how'); });
  on('btn-pause-settings', () => { ui.backTo = 'pause'; ui.show('settings'); });
  on('btn-pause-how', () => { ui.backTo = 'pause'; ui.show('how'); });
  on('btn-feedback', () => ui.openFeedback('title'));
  on('btn-pause-feedback', () => ui.openFeedback('pause'));
  on('btn-resume', resume);
  on('btn-pause-cam', () => { player.setThird(!player.third); sound.sfx('blip'); resume(); });
  // after the credits, the show report; then the morning. (Not on a night the Narrator had the stage: he was the report.)
  on('btn-ending', () => { if (narrator.tonight) { narrator.tonight = false; endEnding(); } else report.start(endEnding); });
  // any press on the ending moves it along a card
  ui.el['ending-text'].parentElement.addEventListener('pointerdown', (e) => { if (e.target.id !== 'btn-ending' && G.endingSkip) G.endingSkip(); });
  addEventListener('keydown', (e) => { if (G.mode === 'ending' && G.endingSkip && !e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) G.endingSkip(); });
  ui.bindFeedback({
    facts: (from) => feedback.facts({ from, gl: gfx.renderer.getContext(), third: player.third, jobs: `${tasksDone()} of ${TASKS_FOR_ENDING}`, llm: { relay: 'on, through the relay', key: 'on, with the player\'s own key', brain: 'on, with the on-device brain' }[(llm.config() || {}).kind] || 'off' }),
    send: feedback.send,
  });
  ui.bindSettings({
    onChange: (key) => {
      if (key === 'hires') gfx.setHires(settings.hires);
      if (key === 'reduceFlash' || key === 'reduceMotion') applyReduce();
      sound.applyVolume();
      if (key === 'voices' && settings.voices === 'silent') voice.hush(); // mid-line too: the subtitle stays and the talk goes on
      if (key === 'llmKey' || key === 'llmModel' || key === 'brain') llm.fails = 0;
      if (key === 'brain') brain.load(ui.brainStatus);
      if (key === 'brain' || key === 'llmMode') ui.brainStatus();
    },
    // the save is erased, then the page starts again, so the world is built once, from the fresh save, the way any boot
    // builds it. A refused erase changes nothing, here or in the browser: it says so and does not reload.
    onReset: () => {
      const ok = eraseSave();
      if (ok) location.reload();
      return ok;
    },
    llmStatus: () => 'Status: ' + llm.describe(),
    brainStatus: () => brain.describe(),
  });
  onSaveRefused(() => ui.saveRefused());
  brain.load(ui.brainStatus); // when the player ticked it on an earlier visit
}

/** What Reduce flashing and Reduce motion come to now: the player's choice, or the system's until there is one. */
function applyReduce() {
  G.reduce.flash = reduced('flash');
  G.reduce.motion = reduced('motion');
  document.documentElement.classList.toggle('reduce-flash', G.reduce.flash);
}

function startGame() {
  sound.init();
  ui.show(null);
  ui.hud(true);
  ui.touch(input.touch);
  input.enabled = true;
  input.requestLock();
  setMode('play');
  player.setThird(false);
  sound.playSong('theatre');
  if (!G.started) {
    G.started = true;
    trackProgress('start');
    actCard();
    ui.toast('Load-in day.', `Get ${TASKS_FOR_ENDING} jobs done, then call places at Marge's desk (stage left). ${input.touch ? 'MAP' : 'M'} shows the list and where things are.`);
  }
}

/**
 * Ease the two real lights and the fog toward the mood of wherever the camera
 * is: a room's own gloom indoors, sun and haze outside. A meltdown owns the
 * fog while it lasts.
 */
function setMood(dt, snap = false) {
  gfx.camera.getWorldPosition(_cam);
  const m = moodAt(_cam.x, _cam.y, _cam.z), k = snap ? 1 : Math.min(1, dt * 3.2), c = _mood;
  for (let i = 0; i < 3; i++) {
    c.sky[i] += (m.sky[i] - c.sky[i]) * k;
    c.ground[i] += (m.ground[i] - c.ground[i]) * k;
    c.key[i] += (m.key[i] - c.key[i]) * k;
    c.dir[i] += (m.keyDir[i] - c.dir[i]) * k;
    c.fog[i] += (m.fog[i] - c.fog[i]) * k;
  }
  c.near += (m.near - c.near) * k;
  c.far += (m.far - c.far) * k;
  hemi.color.setRGB(c.sky[0], c.sky[1], c.sky[2]);
  hemi.groundColor.setRGB(c.ground[0], c.ground[1], c.ground[2]);
  sun.color.setRGB(c.key[0], c.key[1], c.key[2]);
  if (G.warmKey) { sun.color.lerp(_warm, G.warmKey * 0.75); hemi.color.multiplyScalar(1 - 0.35 * G.warmKey); } // the bows' amber, for the Narrator
  sun.position.set(_cam.x + c.dir[0] * 40, _cam.y + c.dir[1] * 40, _cam.z + c.dir[2] * 40);
  sun.target.position.copy(_cam);
  if (G.meltdown > 0) return;
  const fog = gfx.scene.fog;
  fog.color.setRGB(c.fog[0], c.fog[1], c.fog[2]);
  // the fog machine, if it goes off in the show
  G.fogNow = (G.fogNow || 0) + ((G.showFog || 0) - (G.fogNow || 0)) * Math.min(1, dt * 1.5 + (snap ? 1 : 0));
  fog.near = c.near + (1.5 - c.near) * G.fogNow;
  fog.far = c.far + (13 - c.far) * G.fogNow;
  gfx.scene.background.copy(fog.color);
}

/** M or Tab: the map with the to-do list, then the notebook page, then away again. */
function toggleMap(on) {
  if (on === undefined) {
    if (G.showTasks && ui.mapTab === 'todo') return ui.onMapTab('book');
    on = !G.showTasks;
  }
  if (on === !!G.showTasks) return;
  G.showTasks = on;
  ui.mapTab = 'todo';
  mapT = 0;
  refreshTasks();
  sound.sfx('blip');
}

/** Redraw the open map a few times a second: Dustin, the pins, the things that wander. */
function updateMap(dt) {
  if (!G.showTasks) return;
  if (G.mode !== 'play') return toggleMap(false);
  mapT -= dt;
  if (mapT > 0) return;
  mapT = 0.1;
  const f = player.forward(v2), p = player.pos;
  const pins = [];
  for (const t of taskList()) for (const at of t.at) pins.push({ n: t.n, x: at[0], z: at[1], done: t.done });
  const spots = world.fixtures.filter((x) => x.kind === 'raulk').map((x) => ({ x: x.x, z: x.z, label: 'R' }));
  spots.push({ x: 10.6, z: -18.2, label: '★' }); // where the day ends
  for (const t of errands.leads || []) if (t.key === 'track' || t.key.startsWith('ask-') || t.key.startsWith('thread-')) spots.push({ x: t.x, z: t.z, label: t.key.startsWith('ask-') ? '?' : '!' });
  mapView.draw({ x: p.x, z: p.z, fx: f.x, fz: f.z, area: G.areaName, pins, spots, time: G.time });
}

function pause() {
  if (G.mode !== 'play' && G.mode !== 'dialogue' && G.mode !== 'theory') return;
  if (dialogOpen()) closeDialog();
  G.pausedFrom = G.mode === 'theory' ? 'theory' : 'play'; // a scene picks up where it was
  setMode('paused');
  input.enabled = false;
  input.releaseLock();
  voice.hush();
  ui.el['pause-quip'].textContent = pick(['Marge has noted the time.', 'The meeting continues without you.', 'Kyle is waiting. Kyle is always waiting.', 'Ten minute break. Thank you, ten.']);
  ui.renderAchievements(ACH);
  ui.show('pause');
}

function resume() {
  ui.show(null);
  input.enabled = true;
  if (!theory.choosing) input.requestLock();
  setMode(G.pausedFrom || 'play');
  G.pausedFrom = null;
}

// ------------------------------------------------------------------ frame ---

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  G.dt = dt;
  G.fps = G.fps ? G.fps + (1000 / Math.max(1, now - (frame.at || now - 16)) - G.fps) * 0.05 : 60; // smoothed, for feedback
  frame.at = now;

  if (input.pressed('pause') && now - modeAt > 300) {
    if (G.mode === 'play' || G.mode === 'theory') pause();
    else if (G.mode === 'dialogue') closeDialog();
    else if (G.mode === 'paused' && ui.current === 'pause') resume();
  }

  const mode = G.mode;
  // the hint that the mouse was refused (src/engine/input.js) is for play: anything else forgets it, and a late refusal with it
  if (mode !== 'play') input.dropLookHint();
  ui.setLookHint(mode === 'play' && input.lookHint);
  if (mode === 'title') {
    G.time += dt;
    const a = G.time * 0.07;
    gfx.camera.position.set(Math.sin(a) * 34, 11 + Math.sin(a * 2) * 3, 30 + Math.cos(a) * 16);
    gfx.camera.lookAt(0, 4, 6);
    updateWorld(dt, false);
  } else if (mode === 'play' || mode === 'dialogue') {
    G.time += dt;
    if (mode === 'play') handleInput(dt);
    updateMap(dt);
    if (mode !== 'play') {
      for (let i = 0; i < 9; i++) if (input.pressed('opt' + (i + 1))) ui.dialogPick(i); // only an option the box has now
      ui.setPrompt(null);
    }
    updateWorld(dt, true);
  } else if (mode === 'show') {
    G.time += dt;
    updateWorld(dt, false);
    show.update(dt);
  } else if (mode === 'report') {
    G.time += dt;
    updateWorld(dt, false);
    report.update(dt);
  } else if (mode === 'theory') {
    G.time += dt;
    updateWorld(dt, false);
    theory.update(dt);
  } else if (mode === 'narrator') {
    G.time += dt;
    updateWorld(dt, false);
    narrator.update(dt);
  } else if (mode === 'minigame') {
    mini.update(dt);
  }

  // screen effects
  const fx = gfx.fx;
  fx.bonk = Math.max(0, fx.bonk - dt * 2.2);
  G.spike = Math.max(0, (G.spike || 0) - dt * 1.4);
  if (G.flashOut > 0) {
    G.flashOut -= dt;
    fx.flash = clamp(G.flashOut / 1.4, 0, 1);
  }
  if (G.blackOut > 0) {
    // out of a meltdown with Reduce flashing on: out of black, not white (src/game/meltdown.js)
    G.blackOut -= dt;
    fx.black = clamp(G.blackOut / 1.4, 0, 1);
  }
  const r = mode === 'title' ? 0 : G.rage / 100;
  smooth += (r - smooth) * clamp(dt * 4, 0, 1);
  fx.rage = clamp(smooth * smooth * 0.35 + smooth * 0.65 + G.spike * 0.22 * (0.4 + smooth), 0, 1);
  if (mode !== 'title' && mode !== 'boot') theory.frame(dt);
  setMood(dt);
  gfx.render(now / 1000);
  input.endFrame();
}

function updateWorld(dt, playing) {
  for (let i = timers.length - 1; i >= 0; i--) {
    timers[i].t -= dt;
    if (timers[i].t <= 0) {
      const f = timers[i].fn;
      timers.splice(i, 1);
      f();
    }
  }
  if (playing) player.update(dt);
  for (const n of G.npcs) n.update(dt);
  phys.step(dt);
  props.update(dt, G.npcs, propHit);
  cat.update(dt, player, sound);
  dogs.update(dt, playing);
  for (const p of pigeons) p.update(dt, player, sound);
  beacons.update(dt, gfx.camera.getWorldPosition(_cam), player.pos.y);
  attract.update(dt, _cam, sound, !playing || G.mode !== 'play' || G.meltdown > 0);
  // anything flying near a pigeon ends the pigeon's shift
  for (const pr of props.list) {
    if (pr.hot <= 0) continue;
    const t = pr.body.translation();
    for (const p of pigeons) if (!p.gone && p.fly <= 0 && Math.abs(p.pos.x - t.x) < 0.9 && Math.abs(p.pos.y - t.y) < 0.9 && Math.abs(p.pos.z - t.z) < 0.9) scarePigeon(p, t);
  }
  traffic.update(dt, player, G.npcs, sound, () => { achieve('car'); addRage(10); evidence.found('taxi'); }, honkCaption);
  evidence.taxi();
  voice.update(dt);

  if (playing) {
    rats.update(dt, player, (n) => {
      sound.sfx('squeak');
      ui.toast(`${BRAND.first}. (${n}/7)`, `A ${BRAND.name} rat in a maid's cap curtsies and vanishes.`);
      addScore(150);
      evidence.rat();
    });
    updateRules(dt);
    office.update();
    fuses.update(dt);
    wanted.update(dt);
    errands.update(dt);
    evidence.update(dt);
    rebill.update();
    gameHints(dt);
    updateMeeting(dt);
    if (G.rage >= 99.5 && G.meltdown <= 0) startMeltdown(); // a full-looking meter always pops
    updateMeltdown(dt);
    ui.setMeter(G.rage, G.meltdown > 0);
    ui.setHeld(player.held ? player.held.def.name : '');
    G.heldName = player.held ? player.held.def.name : '';

    llmT -= dt;
    if (llmT <= 0) {
      llmT = 1;
      llm.prefetch(G.npcs, player);
    }
    updateGhostLight(dt);
  }
  sound.update(playing ? G.rage / 100 : 0, G.meltdown > 0);
  mirror.visible = inRect([-20.5, -14.5, -11.5, -1.5], player.pos.x, player.pos.z) && playing;
}

// The taxi's horn, written out under the picture whatever the volume, saying where it is coming from (#181)
const HONK_FROM = { ahead: 'ahead of you', behind: 'behind you', left: 'from your left', right: 'from your right' };
function honkCaption(from) {
  const el = voice.subtitle('', `[Taxi horn — ${HONK_FROM[from]}]`, '#ffe14a', 1.6);
  el.classList.add('sfx');
  el.dataset.from = from;
}

function updateGhostLight(dt) {
  if (!G.flags.ghostLit) return;
  ghostT -= dt;
  const p = player.pos;
  if (ghostT > 0 || !inRect([-9, -19, 9, -8], p.x, p.z) || G.talkers > 0) return;
  ghostT = rand(22, 40);
  ghostVoice(threads.ghostSay());
}

/**
 * An act has opened: the light says what time it is. The town is lit once, into
 * its vertices (world/light.js), so it is all lit again; this happens under the
 * act's card.
 */
function timeOfDay(n) {
  if (NOW.act === Math.max(0, Math.min(2, n))) return;
  if (n >= 1) trackProgress('act' + n);
  setTimeOfDay(n);
  G.timeOfDay = NOW.act;
  G.rebakeMs = world.builder.rebake();
  G.rebakeMax = Math.max(G.rebakeMax || 0, G.rebakeMs);
  gfx.addSky(NOW.haze, NOW.mid, NOW.top, NOW.clouds);
  setMood(0, true);
}

/**
 * Places. The show first (src/game/show.js), then the curtain call. From the
 * second day he has seen it, and can go straight to the bows.
 */
function callPlaces() {
  // a day that was not good gets a performance review first; places is called again when it is over
  if (wanted.reviewDue()) {
    if (!wanted.review(callPlaces)) ui.toast(HR.review.busy[0], HR.review.busy[1], 'bad');
    return;
  }
  if (!save.endings) return show.start(afterBows);
  const A = SHOW.ask;
  beginDialog(null);
  ui.dialog({
    who: A.who, role: A.role, text: A.text, options: A.opts.map((label) => ({ label })), onType: null,
    onPick: (i) => {
      closeDialog();
      if (i === 0) show.start(afterBows);
      else if (i === 1) { story.set('show', 'skipped'); afterBows(); }
    },
  });
}

/** After the bows: the curtain call, or, on the night the theory reached an ending it has not had before, the Narrator first. */
function afterBows() {
  if (narrator.due() && narrator.start(story.theory.end, startEnding)) return;
  startEnding();
}

/** E on the ghost light: good night, or the theory (THE THEORY at stage 4, the light on its mark), or, with both, a choice. */
function ghostAsked() {
  const present = theory.ghostReady(), night = threads.ghostStep() === 'night', A = THEORY.ghost;
  if (!present) return threads.goodNight();
  if (!night) return theory.presentGhost();
  beginDialog(null);
  ui.dialog({
    who: 'Ghost Light', role: A.role, text: A.text, options: [A.ask, A.night, A.later].map((label) => ({ label })), onType: null,
    onPick: (i) => {
      closeDialog();
      if (i === 0) theory.presentGhost();
      else if (i === 1) threads.goodNight();
    },
  });
}

function ghostVoice(text) {
  voice.say({ who: 'Ghost Light', text, pitch: 0.1, rate: 0.65, color: '#fff2b0', seed: 11 });
}

// ------------------------------------------------------------------ input ---

function findTarget() {
  const eye = player.eye(v1), f = player.forward(v2);
  // Two rules. If anything is dead centre under the crosshair, only those count and the
  // nearest of them wins, whatever it is: what is in front of Dustin blocks what is behind it,
  // and nobody merely talking nearby takes an E press aimed at something else.
  // When nothing is dead centre, the lowest score wins: nearest, nudged by how far off the
  // crosshair it is and by each kind's bias, so somebody who has walked up to Dustin can be
  // answered without aiming at them.
  let best = null, bestScore = 1e9, centre = null, centreDist = 1e9;
  const consider = (kind, obj, x, y, z, reach, minDot, bias = 0) => {
    v3.set(x - eye.x, y - eye.y, z - eye.z);
    const d = v3.length();
    if (d > reach) return;
    const dot = d > 0.5 ? v3.dot(f) / d : 1;
    if (dot < minDot) return;
    if (dot > 0.97) {
      if (d < centreDist) { centreDist = d; centre = { kind, obj }; }
      return;
    }
    const score = d + bias + (1 - dot) * 4;
    if (score < bestScore) { bestScore = score; best = { kind, obj }; }
  };
  for (const n of G.npcs) {
    if (n.rag || n.gone || n.def.entourage || n.def.hr) continue;
    consider('npc', n, n.pos.x, n.pos.y + 1.35, n.pos.z, 3.5, 0.55, n.busy || n.talking ? -1.6 : 0);
  }
  consider('cat', cat, cat.pos.x, cat.pos.y + 0.2, cat.pos.z, 2.6, 0.4, -0.4);
  for (const d of dogs.list) consider('dog', d, d.pos.x, d.pos.y + d.height * 0.8, d.pos.z, 3.3, 0.45, d.talkT > 0 ? -1.2 : -0.3);
  // what he came here to do wins over whatever else is lying or standing about:
  // the desk once the day can be ended, and anywhere an errand ends
  const ready = canCallPlaces();
  for (const fxr of world.fixtures) {
    const aim = (fxr.id === 'smdesk' && ready) || !!errands.fixtureLabel(fxr) || !!threads.fixtureLabel(fxr);
    consider('fixture', fxr, fxr.x, fxr.y, fxr.z, fxr.r + 0.7, 0.3, aim ? -2.2 : -0.2);
  }
  // the ghost light, when it has asked to be said good night to, or can be presented to
  // (it is one thing: while it is asking, it is not also something to pick up)
  let asking = null;
  if (threads.ghostStep() === 'night' || theory.ghostReady()) {
    const gl = props.list.find((x) => x.id === 'ghostlight');
    if (gl && !gl.held) { asking = gl; const t = gl.body.translation(); consider('ghost', gl, t.x, t.y + 0.4, t.z, 3.2, 0.3, -2.2); }
  }
  if (!player.held) {
    const p = props.findCarry(eye, f);
    if (p && p !== asking) {
      const t = p.body.translation();
      consider('prop', p, t.x, t.y, t.z, 2.7, 0.5, 0.3);
    }
  }
  return centre || best;
}

function handleInput(dt) {
  shoveCd -= dt;
  sighCd -= dt;
  const key = input.touch ? 'USE' : 'E';

  if (input.pressed('tasks')) toggleMap();
  if (input.pressed('cam')) { player.setThird(!player.third); sound.sfx('blip'); }

  // in the production meeting, E is the coffee, while there is any left
  const sip = G.meltdown <= 0 && G.meeting && G.meeting.sips > 0;
  target = G.meltdown > 0 ? null : sip ? { kind: 'sip' } : findTarget();
  const atComputer = !!target && target.kind === 'fixture' && target.obj.id === 'email' && !wanted.busy; // (with HR in the room, F is still a shove)
  if (!target) {
    const h = G.meltdown > 0 ? null : player.ladderHint();
    if (h) ui.setPrompt(h.up ? '▲' : '▼', h.text, h.sub, false);
    else ui.setPrompt(null);
  }
  else if (target.kind === 'sip') ui.setPrompt(key, `Sip coffee (${G.meeting.sips} left)`, 'Between lines. Not while somebody is talking.');
  else if (target.kind === 'npc') ui.setPrompt(key, 'Talk back to ' + target.obj.name, target.obj.def.role);
  else if (target.kind === 'cat') ui.setPrompt(key, 'Pet the cat');
  else if (target.kind === 'dog') ui.setPrompt(key, wanted.dogLabel(target.obj) || 'Talk to ' + target.obj.name, target.obj.def.role);
  else if (target.kind === 'prop') ui.setPrompt(key, 'Pick up ' + target.obj.def.name);
  else if (target.kind === 'ghost') ui.setPrompt(key, theory.ghostReady() ? THEORY.ghost.ask : THREADS.ghost.asks[2].label);
  else {
    const label = errands.fixtureLabel(target.obj) || threads.fixtureLabel(target.obj) || target.obj.label;
    // at his computer E reads and F sends, when there is anything he could send
    if (atComputer && outbox.listed().length) ui.setPrompt(key, outbox.prompt(input.touch));
    else ui.setPrompt(key, label);
  }

  // on the notebook page, E picks THE THEORY: it is followed, or back on if it was dropped
  if (input.pressed('interact') && G.showTasks && ui.mapTab === 'book' && evidence.page()) evidence.follow();
  else if (input.pressed('interact') && target) interact(target);
  if (input.pressed('shove') && atComputer) outbox.compose(); // whatever he is holding stays in his hand
  else if (input.pressed('shove') && shoveCd <= 0) {
    shoveCd = 0.35;
    if (player.held) throwHeld(15);
    else shove();
  }
  if (input.pressed('drop') && player.held) throwHeld(1.5);
  if (input.pressed('sigh') && sighCd <= 0) {
    sighCd = 1.1;
    sighAt();
    dogs.onSigh();
    for (const n of G.npcs) {
      if ((n.state === 'talk' || n.state === 'wait') && n.distTo(player.pos) < 5 && !n.def.calming && !n.def.statue) {
        n.remember('Dustin sighed loudly at you.');
        if (Math.random() < 0.35) G.after(0.9, () => { if (!n.rag && G.mode === 'play') n.say({ t: pick(POOLS.sighReact), s: 4 }); });
        break;
      }
    }
  }
}

function interact(t) {
  if (t.kind === 'sip') meetingSip();
  else if (t.kind === 'npc') {
    sound.sfx('select');
    openReply(t.obj);
  } else if (t.kind === 'cat') {
    sound.sfx('purr');
    addRage(-14);
    addScore(25);
    completeTask('cat');
    dustinSays(pick(DUSTIN.pet));
  } else if (t.kind === 'dog') {
    if (wanted.onDog(t.obj)) return;
    sound.sfx('bark', 1.3);
    openDog(t.obj);
  } else if (t.kind === 'ghost') ghostAsked();
  else if (t.kind === 'prop') {
    props.pickUp(t.obj, player.fp.hand);
    player.held = t.obj;
    sound.sfx('pickup');
    errands.onPickup(t.obj);
  } else useFixture(t.obj);
}

function useFixture(f) {
  if (f.kind === 'raulk') {
    openMini('raulk', ({ won, games = 0 }) => {
      if (!games) return;
      addRage(-15); // a quiet game with somebody who does not talk
      if (won) {
        achieve('raulk');
        addScore(300, 'Won at Raulk.');
      }
      const lou = f.foe === 'Lou' && G.npcs.find((n) => n.id === 'lou');
      if (lou && !lou.rag) G.after(0.8, () => lou.say({ t: won ? 'Good game. You see the whole board. Figures.' : 'Again some time. No hurry.', s: 0 }, { stupid: false }));
      else if (f.foe !== 'Lou') ui.toast(won ? 'The Founder concedes.' : 'The Founder wins.', won ? 'He did not move. He has never moved.' : 'Nobody saw him move a piece.');
    }, { foe: f.foe });
  } else if (f.kind === 'arcade') {
    openMini('arcade', ({ score = 0 }) => {
      ui.toast(`LOAD-IN!  score ${score}`, score >= 1500 ? 'Lou nods, almost imperceptibly.' : 'The list wants 1500.');
      if (score >= 1500) completeTask('arcade');
      addScore(Math.round(score / 10));
    });
  } else if (f.id === 'focus') {
    openMini('focus', ({ ok }) => {
      if (!ok) return;
      completeTask('focus');
      const d = G.npcs.find((n) => n.id === 'director');
      if (d && !d.rag) G.after(1, () => d.say({ t: 'I liked it better before. Before what? Before.', s: 12 }));
    });
  } else if (f.id === 'theoryboard') {
    evidence.useBoard();
  } else if (threads.useFixture(f)) {
    /* somebody's story */
  } else if (f.id === 'comps') {
    if (!errands.useFixture(f)) { sound.sfx('blip'); ui.toast(THREADS.lou.boxOffice[0], THREADS.lou.boxOffice[1]); }
  } else if (f.id === 'cable') {
    openMini('cable', ({ ok }) => ok && completeTask('cable'));
  } else if (f.id === 'meeting') {
    startMeeting();
  } else if (f.id === 'email') {
    office.check(f);
  } else if (f.id === 'archive') {
    office.archive();
  } else if (f.id === 'ooo') {
    office.sign();
  } else if (f.id === 'files') {
    if (!errands.useFixture(f)) { sound.sfx('blip'); ui.toast('Nothing to file.', 'For once.'); }
  } else if (f.id === 'hvac') {
    player.shoveT = 0.25;
    sound.sfx('thud', 0.7);
    gfx.fx.bonk = 0.5;
    if (!errands.useFixture(f)) {
      ui.toast('It rattles.', G.time - hvacAt > 20 ? 'Nothing changes. It felt good, though.' : 'It has had enough.');
      if (G.time - hvacAt > 20) addRage(-6);
      wanted.add(TROUBLE.hvac, 'kicked the air handler');
      hvacAt = G.time;
    }
  } else if (f.id === 'smdesk') {
    const done = tasksDone();
    if (canCallPlaces()) callPlaces();
    else if (story.act < 2) {
      sound.sfx('error');
      ui.toast(ACT_NOT_YET[0], ACT_NOT_YET[1], 'bad');
    } else {
      sound.sfx('error');
      ui.toast('Not yet.', `${done}/${TASKS_FOR_ENDING} jobs done. Marge has standards. (${input.touch ? 'MAP' : 'M'}: the list)`, 'bad');
    }
  }
}

/** The first time he comes near a game, say that it is one. */
function gameHints(dt) {
  hintT -= dt;
  if (hintT > 0 || G.meltdown > 0) return;
  hintT = 0.5;
  const p = player.pos, use = input.touch ? 'USE' : 'E';
  for (const f of world.fixtures) {
    if (f.kind !== 'arcade' && f.kind !== 'raulk') continue;
    if (Math.hypot(f.x - p.x, f.z - p.z) > 5 || Math.abs(f.y - p.y) > 2.5 || save.stats['seen_' + f.kind]) continue;
    stat('seen_' + f.kind);
    if (f.kind === 'arcade') ui.toast('LOAD-IN! An arcade cabinet.', `Walk up to it and press ${use} to play. The list wants 1500.`, 'ach');
    else ui.toast('A Raulk board, set up for a game.', `Walk up to it and press ${use}. ${f.foe === 'Lou' ? 'Lou plays.' : 'Somebody plays.'} It is quiet.`, 'ach');
  }
}

function openMini(kind, done, opts) {
  setMode('minigame');
  input.enabled = false;
  input.releaseLock();
  voice.hush();
  if (kind === 'arcade') sound.duck(true);
  ui.setPrompt(null);
  mini.open(kind, (res) => {
    sound.duck(false);
    input.enabled = true;
    setMode('play');
    input.requestLock();
    done(res);
  }, opts);
}

function throwHeld(power) {
  const p = player.held;
  player.held = null;
  const f = player.forward(v2);
  const eye = player.eye(v1);
  const pos = { x: eye.x + f.x * 0.8, y: eye.y + f.y * 0.8 - 0.15, z: eye.z + f.z * 0.8 };
  const vel = { x: f.x * power + player.vel.x, y: f.y * power + (power > 5 ? 2.6 : 0.5), z: f.z * power + player.vel.z };
  props.release(p, pos, vel, power > 5);
  p.fromRoof = !!G.onRoof; // somebody is keeping score
  if (G.onRoof && power > 5 && p.type === 'sandwich') wanted.add(TROUBLE.lunch, "threw somebody's lunch off the roof");
  player.shoveT = 0.25;
  sound.sfx(power > 5 ? 'throw' : 'pickup');
}

function scarePigeon(p, from) {
  if (!p.scare(from, sound)) return;
  if (p.task) {
    G.pigeonsOut = (G.pigeonsOut || 0) + 1;
    ui.toast(`Pigeon evicted. (${G.pigeonsOut}/3)`);
    addScore(40);
  }
}

function shove() {
  player.shoveT = 0.25;
  sound.sfx('shove');
  const f = player.forward(v2);
  const fl = Math.hypot(f.x, f.z) || 1;
  const fx = f.x / fl, fz = f.z / fl;
  const p = player.pos;
  const strong = G.meltdown > 0;
  let hit = false, returned = false;
  for (const n of G.npcs) {
    if (n.rag || n.gone) continue;
    const dx = n.pos.x - p.x, dz = n.pos.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > 2.5 || Math.abs(n.pos.y - p.y) > 1.7) continue;
    if (d > 0.4 && (dx * fx + dz * fz) / d < 0.5) continue;
    if (n === G.diva) {
      // nobody shoves the talent: whoever is still standing shoves for her
      const guard = G.guards.filter((g) => !g.rag && !g.gone).sort((a, b) => a.distTo(p) - b.distTo(p))[0];
      if (guard) { if (!returned) shovedBack(guard); returned = hit = true; }
      else { n.say({ t: divaTwirlLine(), s: 6 }); n.yaw += 3; }
      continue;
    }
    // the law and the entourage give as good as they get (a meltdown outranks them)
    if ((n.def.id === 'cop' || n.def.entourage) && !strong) {
      if (!returned) { shovedBack(n); wanted.add(TROUBLE.shoveLaw, 'shoved ' + n.name); } // one shove, one answer, however many of them are in reach
      n.remember('Dustin shoved you. You shoved him right back.');
      returned = hit = true;
      continue;
    }
    const pw = strong ? 17 : 8.5;
    n.ragdoll(fx * pw + rand(-1, 1), (strong ? 9 : 4.6) + rand(0, 1.5), fz * pw + rand(-1, 1));
    n.remember('Dustin shoved you across the room.');
    if (!n.def.hr) wanted.add(TROUBLE.shove, 'shoved ' + n.name);
    addScore(40);
    const c = stat('shoves');
    achieve('shove1');
    if (c >= 25) achieve('shove25');
    hit = true;
  }
  for (const pr of props.list) {
    if (pr.held) continue;
    const t = pr.body.translation();
    const dx = t.x - p.x, dz = t.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > 2.4 || Math.abs(t.y - p.y - 1) > 1.6) continue;
    if (d > 0.3 && (dx * fx + dz * fz) / d < 0.5) continue;
    const k = Math.min(pr.def.mass, 60) * (strong ? 14 : 7);
    pr.body.applyImpulse({ x: fx * k, y: k * 0.35, z: fz * k }, true);
    pr.hot = 1.5;
    hit = true;
  }
  for (const pg of pigeons) {
    if (pg.gone || pg.fly > 0) continue;
    const dx = pg.pos.x - p.x, dz = pg.pos.z - p.z;
    if (Math.hypot(dx, dz) < 2.3 && Math.abs(pg.pos.y - p.y - 1) < 1.8) scarePigeon(pg, p);
  }
  if (hit) sound.sfx('thud');
}

/** Someone Dustin shoved (or their client) returns it. Every one of these costs more patience than the last. */
function shovedBack(by) {
  const p = player.pos;
  const dx = p.x - by.pos.x, dz = p.z - by.pos.z, d = Math.hypot(dx, dz) || 1;
  by.yaw = Math.atan2(dx, dz);
  by.pushT = 0.45;
  player.ext.set((dx / d) * 9.5, 4, (dz / d) * 9.5);
  gfx.fx.bonk = 1;
  sound.sfx('shove');
  G.after(0.08, () => sound.sfx('thud'));
  const n = (G.shoveBacks = (G.shoveBacks || 0) + 1);
  addRage(Math.min(9 + (n - 1) * 3, 27));
  by.say({ t: by.def.entourage ? pick(n === 1 ? DIVA.guard : POOLS.shoveBackGuard) : pick(POOLS.shoveBackCop), s: 0 });
  if (Math.random() < 0.6) G.after(1.3, () => { if (G.mode === 'play' && G.meltdown <= 0) dustinSays(pick(POOLS.shovedBackDustin)); });
  stat('shovedBack');
  achieve('shoved');
  if (n === 1) ui.toast('Some people shove back.', 'The cop. The entourage. It adds up.', 'bad');
}

function propHit(prop, npc, v) {
  sound.sfx('thud');
  if (npc === G.diva) {
    npc.say({ t: pick(['A bouquet! For me!', 'They are throwing chips! I love this casino!']), s: 6 });
    return;
  }
  npc.ragdoll(v.x * 0.55, 4 + Math.abs(v.y) * 0.2, v.z * 0.55);
  npc.remember(`Dustin threw ${prop.def.name} at you.`);
  if (!npc.def.hr) wanted.add(TROUBLE.hit, 'threw ' + prop.def.name + ' at ' + npc.name);
  addScore(60, `Direct hit: ${prop.def.name}`);
  stat('shoves');
  achieve('shove1');
  if (prop.type === 'duct' && npc.id === 'hank') achieve('duct');
  if (prop.type === 'cupcake') achieve('cupcake');
}

// ----------------------------------------------------------------- ending ---

// The cards themselves are script: ENDING, TIERS and THANKS in src/data/cast.js.

/** What the day looks like from the last page of it. */
function dayFacts() {
  return {
    job: (id) => !!save.tasks[id],
    flag: (id) => story.get(id),
    errands: errands.doneCount() >= errands.list.length,
    pack: !!(save.pack && save.pack.done),
    thanked: (id) => story.thanked(id),
    done: (id) => errands.state(id).st === 2,
    inbox: save.inbox ?? 247,
    mail: office.tally(),
    theory: story.theory.end || null, // 'bit' | 'landfill' | 'struck': how the presentation ended today
    archived: !!story.theory.archived, // Other Dustin said YES to the build server today (missions.js: `build`)
  };
}

/** The cards for today, as [text, seconds]: what happened, what HR thinks, who said thank you. */
function endingLines(tier) {
  // all five, over however many days: one ending, whatever HR thinks
  if (story.seenAll()) return SEEN.lines.map((l, i) => [l.t + (i === SEEN.lines.length - 1 ? `\n\nending: ${SEEN.name}` : ''), l.secs]);
  const d = dayFacts();
  const t = TIERS[tier] || TIERS.neutral;
  const on = (l) => !l.when || l.when(d);
  // the email he sent brings cards of its own (OUTBOX), ahead of whatever the script says comes last (`last`: the unread count)
  const fits = [...ENDING.lines.filter((l) => !l.last), ...outbox.cards(), ...ENDING.lines.filter((l) => l.last)].filter(on);
  // the ones that compete: the best few, still in the order they were written
  const best = fits.filter((l) => !l.keep).sort((a, b) => (b.pri || 0) - (a.pri || 0)).slice(0, ENDING.most);
  const cards = [
    { t: ENDING.title, secs: 2.6 },
    ...fits.filter((l) => l.keep || best.includes(l)),
    ...t.lines,
    ...ENDING.after.filter(on),
    ...story.thanks().map((who) => THANKS[who]).filter(Boolean),
    ENDING.credit,
  ];
  const out = cards.map((l) => [typeof l.t === 'function' ? l.t(d) : l.t, l.secs]);
  out[out.length - 1][0] += `\n\nending: ${t.name}${d.flag('casino') === 'house' ? CASINO.tier : ''}`;
  return out;
}

function startEnding() {
  trackProgress('ending');
  show.tidy();
  setMode('ending');
  input.enabled = false;
  input.releaseLock();
  voice.hush();
  ui.hud(false);
  ui.touch(false);
  ui.show('ending');
  sound.playSong('title');
  const el = ui.el['ending-text'];
  const btn = document.getElementById('btn-ending');
  btn.hidden = true;
  G.endingTier = wanted.endTier();
  const lines = endingLines(G.endingTier);
  let i = 0, timer = 0, shownAt = 0;
  const next = () => {
    clearTimeout(timer);
    if (G.mode !== 'ending') return;
    if (i >= lines.length) { btn.hidden = false; G.endingSkip = null; return; }
    const [text, secs] = lines[i++];
    el.innerHTML = '';
    if (i === 1) {
      const b = document.createElement('span');
      b.className = 'big';
      b.textContent = text;
      el.append(b);
    } else el.textContent = text;
    G.endingCard = i;
    shownAt = performance.now();
    timer = setTimeout(next, secs * 1000);
  };
  // a press moves on to the next card (not the one that called places, and not a held key)
  G.endingSkip = () => { if (performance.now() - shownAt > 350) next(); };
  next();
}

function endEnding() {
  const seen = story.seenAll(); // the ending he has just had was the last one
  if (seen) story.seenDone();
  save.endings = (save.endings || 0) + 1;
  wanted.newDay(); // a new day, a clean file and no record
  wanted.reset();
  newDay();
  threads.init();
  saveGame();
  ui.show(null);
  ui.hud(true);
  ui.touch(input.touch);
  input.enabled = true;
  input.requestLock();
  setMode('play');
  achieve('ending');
  if (seen) achieve('seen');
  ui.toast(NEW_GAME.title, NEW_GAME.text.replace('{stupid}', save.endings > STUPID_DAYS ? NEW_GAME.most : NEW_GAME.more));
  player.teleport(SPAWN.x, SPAWN.y, SPAWN.z, SPAWN.yaw);
  actCard();
}

/** The same morning again: the list is clear, and whatever the jobs moved is back where it was. */
function newDay() {
  save.tasks = {};
  narrator.tonight = false;
  save.errands = {}; // the errands start again; the notebook does not
  restoreErrandProps(props); // and what one handed over is back where he found it
  save.track = null;
  story.newDay();
  theory.newDay();
  evidence.newDay();
  rebill.newDay();
  G.toldPlaces = false;
  G.actT = 0;
  G.breakT = 0;
  // the pigeons are back on the rail
  G.pigeonsOut = 0;
  for (const p of pigeons) if (p.task) { p.gone = false; p.fly = 0; p.mesh.visible = true; p.pos.copy(p.home); }
  // the ghost light was put back in the dimmer room after the bows, and is dark until it is fetched again
  // ("Come and get me in the morning"); the rest of the set remembers where it was left
  const gl = props.list.find((x) => x.id === 'ghostlight');
  if (gl) {
    if (player.held === gl) player.held = null;
    props.putBack(gl);
  }
  G.flags.ghostLit = false;
  // and she is back in the lobby, as sure as ever
  const d = G.diva;
  if (d && !d.rag) d.pos.set(POINTS.divaStart.x, 0.05, POINTS.divaStart.z);
  if (d) {
    d.home = ZONES.lobby;
    d.state = 'idle';
    d.baseState = undefined;
    d.afterGoto = null;
    d.target = null;
    d.def.onStage = null;
  }
  G.divaRound = 0;
  G.divaHeld = [];
  casino.refresh();
  refreshTasks();
}
