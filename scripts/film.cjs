// Films a cutscene of the built game, picture and sound, to film/<scene>-<end>.mp4.
//   npm run build
//   npm run film -- --scene=presentation                # film/presentation-bit.mp4
//   npm run film -- --scene=presentation --end=landfill  # film/presentation-landfill.mp4
//   npm run film -- --scene=narrator --end=landfill      # film/narrator-landfill.mp4
//   npm run film                                         # every scene below, every ending
//   npm run film -- --fps=24                             # fewer frames, sooner (default 30)
//
// Headless Chromium draws the game in software, a few frames a second, and the
// game runs slower than the clock below 20 fps. Recording it as it plays would
// be slow motion, and its sound would run ahead of its picture. So the page
// runs on a clock of its own here: each frame of the film is one step of
// exactly 1/fps of a second of game time, however long it takes to draw.
// Timers, performance.now(), Date.now() and requestAnimationFrame all keep that
// clock, and so does the sound: the game's AudioContext is an
// OfflineAudioContext, rendered up to each step before the frame at that step
// runs, so everything the game sends to it (music, effects, the voices'
// mumble) is rendered in step with the picture. The audio is taken from the
// same mark as the first frame and muxed with ffmpeg.
//
// All of this is in this script, in the page it opens. The game is not
// changed: a player's copy has none of it.
//
// The browser's own text-to-speech cannot be recorded (and headless Chromium
// has no voices), so the voices are the game's mumble, as they are for a
// player with speech turned off.
const path = require('path');
const fs = require('fs');
const { spawn, spawnSync } = require('child_process');
const { chromium } = require('playwright');

// The scenes it knows. Each runs in the page, with `G` the game's debug handle:
// `start` begins it (true if it did; a function of the ending when the scene
// follows one), `over` says it has finished, and where it
// stops for a choice, `choosing` says so and `ends` names each reply's index.
// The first of `ends` is the default.
const SCENES = {
  presentation: {
    start: 'G.rage = 20; return G.hooks.theory.present();', // the hook, as the smoke run starts it
    choosing: 'return G.theory.choosing;',
    pick: (i) => `G.ui.dialogPick(${i});`,
    over: 'return !G.theory.on && G.mode === "play";',
    ends: { bit: 0, landfill: 1 },
  },
  // after the show, following one of the theory's endings: --end picks which, and its last line
  narrator: {
    start: (end) => `G.save.story.theory.end = ${JSON.stringify(end)}; return G.hooks.theory.narrator(${JSON.stringify(end)});`,
    over: 'return !G.narrator.on && G.mode === "ending";',
    ends: { bit: 0, landfill: 1 },
  },
};

const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').slice(name.length + 3);
const FPS = Number(arg('fps')) || 30;
const W = 1280, H = 720;
const HOLD = 1.5; // seconds the choice stays on screen before it is picked
const TAIL = 1.0; // seconds of picture after the scene is over
const MAX = 600; // seconds of game time a run may take, from Start to the end of the scene
const RATE = 48000;
const OUT = path.resolve(__dirname, '..', 'film');
const GAME = path.resolve(__dirname, '..', 'dist', 'index.html');

function plan() {
  const scene = arg('scene'), end = arg('end');
  if (scene && !SCENES[scene]) throw new Error(`no scene "${scene}": the scenes are ${Object.keys(SCENES).join(', ')}`);
  if (end && !scene) throw new Error('--end needs --scene');
  if (scene && end && !(end in SCENES[scene].ends)) throw new Error(`"${scene}" has no ending "${end}": its endings are ${Object.keys(SCENES[scene].ends).join(', ')}`);
  if (scene) return [[scene, end || Object.keys(SCENES[scene].ends)[0]]];
  return Object.entries(SCENES).flatMap(([s, d]) => Object.keys(d.ends).map((e) => [s, e]));
}

// In the page, before the game: the clock, and the sound, kept by the film.
function clock({ RATE, MAX }) {
  let now = 0, id = 1, rafs = [];
  const timers = new Map(), born = Date.now();
  const Native = window.OfflineAudioContext;
  performance.now = () => now;
  Date.now = () => born + now;
  window.setTimeout = (fn, ms = 0, ...a) => { const i = id++; timers.set(i, { at: now + Math.max(0, +ms || 0), fn, a }); return i; };
  window.setInterval = (fn, ms = 0, ...a) => { const i = id++, every = Math.max(1, +ms || 0); timers.set(i, { at: now + every, fn, a, every }); return i; };
  window.clearTimeout = window.clearInterval = (i) => { timers.delete(i); };
  window.requestAnimationFrame = (fn) => { const i = id++; rafs.push([i, fn]); return i; };
  window.cancelAnimationFrame = (i) => { rafs = rafs.filter((r) => r[0] !== i); };

  // The game makes one AudioContext, at Start. This one renders offline, a step at a time.
  let audio = null;
  class FilmAudio extends Native {
    constructor() {
      super({ numberOfChannels: 2, length: RATE * MAX, sampleRate: RATE });
      this.born = now;
      this.rendering = null;
      audio = this;
    }
    get state() { return 'running'; } // to the game it is always running: it never needs a gesture
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    /** Render up to `sec` of its own time, and stop there. */
    async to(sec) {
      const q = 128 / this.sampleRate, at = Math.ceil(sec / q) * q;
      if (at <= this.currentTime) return;
      if (at >= this.length / this.sampleRate) throw new Error(`the film ran past ${MAX} s of game time`);
      const there = Native.prototype.suspend.call(this, at);
      if (!this.rendering) this.rendering = this.startRendering();
      else Native.prototype.resume.call(this);
      await there;
    }
  }
  window.AudioContext = window.webkitAudioContext = FilmAudio;

  window.__film = {
    now: () => now / 1000,
    /** One step of game time: the sound up to the end of it, the timers due in it, then a frame. */
    async step(ms) {
      const to = now + ms;
      if (audio) await audio.to((to - audio.born) / 1000);
      for (;;) {
        let next = null;
        for (const [i, t] of timers) if (t.at <= to && (!next || t.at < next[1].at)) next = [i, t];
        if (!next) break;
        const [i, t] = next;
        now = Math.max(now, t.at);
        if (t.every) t.at += t.every; else timers.delete(i);
        try { typeof t.fn === 'function' ? t.fn(...t.a) : (0, eval)(t.fn); } catch (e) { console.error(e); }
      }
      now = to;
      const due = rafs;
      rafs = [];
      for (const [, fn] of due) fn(now);
    },
    /** The sound from `from` to `until` (seconds on this clock), as a 16-bit stereo WAV, base64. */
    async sound(from, until) {
      if (!audio) return null;
      const a = Math.round((from - audio.born / 1000) * RATE), b = Math.round((until - audio.born / 1000) * RATE);
      Native.prototype.resume.call(audio); // the rest of its length renders at once
      const buf = await audio.rendering;
      const n = b - a, L = buf.getChannelData(0), R = buf.getChannelData(1);
      const out = new DataView(new ArrayBuffer(44 + n * 4));
      const str = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
      str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
      out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, RATE, true);
      out.setUint32(28, RATE * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 4, true);
      const s16 = (v) => Math.max(-32768, Math.min(32767, Math.round((v || 0) * 32767)));
      for (let i = 0; i < n; i++) { out.setInt16(44 + i * 4, s16(L[a + i]), true); out.setInt16(46 + i * 4, s16(R[a + i]), true); }
      const bytes = new Uint8Array(out.buffer);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    },
  };
}

async function film(browser, name, end) {
  const S = SCENES[name], file = path.join(OUT, `${name}-${end}.mp4`);
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // the voices: the game's mumble, never the browser's speech; and no AI lines
  await page.addInitScript(() => { try { localStorage.setItem('dustinsim.settings.v1', JSON.stringify({ llmMode: 'off', tts: false })); } catch {} });
  await page.addInitScript(clock, { RATE, MAX });
  await page.goto('file://' + GAME);

  const E = (body, a) => page.evaluate(new Function('a', `const G = window.__dustin; ${body}`), a);
  const step = (ms) => page.evaluate((ms) => window.__film.step(ms), ms);
  // game time passes, with nobody filming
  const run = async (sec, until = null) => {
    for (let t = 0; t < sec; t += 0.05) {
      await step(50);
      if (until && (await page.evaluate(until))) return true;
    }
    return false;
  };
  if (!(await run(30, () => !!window.__dustin && window.__dustin.mode === 'title'))) throw new Error('the title screen never came up');
  await page.click('#btn-start');
  if (!(await run(30, () => window.__dustin.mode === 'play'))) throw new Error('the game never started');
  // the morning's card and the day's first toasts go before the scene starts, so they are not in the film
  await run(20, () => document.getElementById('wake').hidden && !document.getElementById('toasts').children.length);
  await E('G.rage = 0; G.save.wanted = 0; G.save.hr.record = 0; G.showTasks = false; for (const n of G.npcs) n.cool = 999;');

  // the mark: picture and sound both start here
  if (!(await E(typeof S.start === 'function' ? S.start(end) : S.start))) throw new Error(`"${name}" would not start`);
  const from = await page.evaluate(() => window.__film.now());
  const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', file + '.video.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const encoded = new Promise((res, rej) => enc.on('exit', (c) => (c ? rej(new Error('ffmpeg could not encode the picture')) : res())));
  const dt = 1000 / FPS;
  let frames = 0, choseAt = null, overAt = null, last = Date.now();
  for (;;) {
    const jpg = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })).data, 'base64');
    if (!enc.stdin.write(jpg)) await new Promise((r) => enc.stdin.once('drain', r));
    frames++;
    if (frames % (FPS * 5) === 0) console.log(`  ${name}-${end}: ${frames / FPS} s filmed  (${((Date.now() - last) / 5000).toFixed(1)} s a second)`), (last = Date.now());
    // the game takes no step longer than 1/20 s, so a film frame longer than 1/30 s is made of several game frames
    for (let k = Math.ceil(dt / (1000 / 30)), i = 0; i < k; i++) await step(dt / k);
    const t = frames / FPS;
    if (t > MAX) throw new Error(`"${name}" did not end`);
    if (overAt === null && S.choosing && choseAt === null && (await E(S.choosing))) choseAt = t;
    if (choseAt !== null && choseAt >= 0 && t >= choseAt + HOLD) { await E(S.pick(S.ends[end])); choseAt = -1; }
    if (overAt === null && (await E(S.over))) overAt = t;
    if (overAt !== null && t >= overAt + TAIL) break;
  }
  enc.stdin.end();
  await encoded;
  const until = from + frames / FPS;
  const wav = await page.evaluate(([a, b]) => window.__film.sound(a, b), [from, until]);
  await ctx.close();
  if (!wav) throw new Error('the game made no AudioContext');
  fs.writeFileSync(file + '.wav', Buffer.from(wav, 'base64'));
  const mux = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file + '.video.mp4', '-i', file + '.wav', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', file], { stdio: 'inherit' });
  fs.rmSync(file + '.video.mp4', { force: true });
  fs.rmSync(file + '.wav', { force: true });
  if (mux.status) throw new Error('ffmpeg could not put the picture and the sound together');
  if (errors.length) console.log('  page errors:\n   ' + [...new Set(errors)].join('\n   '));
  console.log(`${path.relative(process.cwd(), file)}  ${(frames / FPS).toFixed(1)} s, ${frames} frames at ${FPS} fps`);
}

(async () => {
  let todo;
  try { todo = plan(); } catch (e) { console.error(e.message); process.exit(2); }
  if (spawnSync('ffmpeg', ['-version']).error) {
    console.log('npm run film needs ffmpeg, and it is not installed (or not on the PATH). Nothing was filmed.');
    return;
  }
  if (!fs.existsSync(GAME)) { console.error('no dist/index.html: npm run build first'); process.exit(2); }
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  let failed = 0;
  for (const [name, end] of todo) {
    console.log(`filming ${name}, ending "${end}"`);
    try { await film(browser, name, end); } catch (e) {
      failed++;
      console.error(`  ${name}-${end} failed: ${e.message}`);
      for (const part of ['.video.mp4', '.wav']) fs.rmSync(path.join(OUT, `${name}-${end}.mp4${part}`), { force: true }); // what a failed take left half-made
    }
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
