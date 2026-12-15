// End-to-end check of the built single-file game in headless Chromium.
//   npm run build && npm run smoke [outDir]
//   npm run build && npm run smoke:fast [outDir]   the first few sections only; CI's required check
//   npm run smoke -- --only=house,ending           some of the groups (first, house, ending, others, strays)
//   npm run smoke -- --section="sending email"     one section: its group runs just far enough to set it up, then stops after it
//   npm run smoke -- --retry                       a group that fails is run once more, and a pass on the second attempt says so
//   npm run smoke:parallel [outDir]                every group at once, a process each: the same checks in a third of the time
// The run is in groups. Each opens its own page and starts its own day, so a
// group passes or fails the same alone, in any order, or beside the others in
// another process: nothing a group needs is left behind by the one before it.
// Drives the real page (keyboard, touch and a debug handle), asserts on game
// state, saves screenshots, and exits non-zero on any failure or page error.
// Software WebGL is slow, and the game slows down below 20 fps rather than
// skipping time, so every wait here is on game state, never on the clock.
const path = require('path');
const fs = require('fs');
const { chromium, devices } = require('playwright');

const argv = process.argv.slice(2).filter((a) => !a.startsWith('--'));
// --fast: boot, movement, the roof, props, shoving, dialogue and errands, then stop. A couple of minutes instead of a quarter of an hour.
const FAST = process.argv.includes('--fast');
const PARALLEL = process.argv.includes('--parallel');
const RETRY = process.argv.includes('--retry');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const SECTION = (process.argv.find((a) => a.startsWith('--section=')) || '').slice(10);
const out = path.resolve(argv[0] || 'shots');
const file = 'file://' + path.resolve(__dirname, '..', 'dist', 'index.html');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const errors = [];
const check = (ok, msg, extra = '') => {
  console.log((ok ? '  ok   ' : '  FAIL ') + msg + (extra !== '' ? '  [' + extra + ']' : ''));
  if (!ok) { fails.push(msg); witness(msg, fails.length); }
};
// A check that fails some of the time has to explain itself the one time it does. So a failure is followed
// by a line saying what the game was doing (mode, place, prompt, who was near and in what state) and a
// screenshot, fail-N.png. Both are taken a moment after the check, from the page opened last.
let current = null;
const witnessed = [];
function witness(msg, n) {
  const page = current;
  if (!page) return;
  witnessed.push((async () => {
    const at = await page.evaluate(() => {
      const g = window.__dustin;
      if (!g || !g.player) return 'no game on the page';
      const p = g.player.pos, prompt = document.querySelector('#prompt');
      const near = g.npcs.filter((n) => !n.gone && Math.hypot(n.pos.x - p.x, n.pos.z - p.z) < 8).map((n) => `${n.id} ${n.state}${n.busy ? ' busy' : ''}${n.rag ? ' down' : ''}`);
      return `mode ${g.mode}, ${g.areaName || 'nowhere'} (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}), act ${g.story ? g.story.act : '?'}, prompt "${prompt ? prompt.textContent : ''}", near: ${near.join(', ') || 'nobody'}`;
    }).catch((e) => 'the page could not be asked (' + String(e.message).split('\n')[0] + ')');
    await page.screenshot({ path: path.join(out, `fail-${n}.png`) }).catch(() => {});
    console.log(`    (when "${msg}" failed: ${at}; fail-${n}.png)`);
  })());
}
const T0 = Date.now();
// --section: the plan (sectionPlan, at the end) says which group, which section the run starts from, and which it
// stops after. Reaching the section after that one ends the group there.
let plan = null;
const STOP = Symbol('stop');
const section = (name) => {
  if (plan && plan.reached) throw STOP;
  if (plan && name === plan.target) plan.reached = true;
  console.log(`${name}  (+${Math.round((Date.now() - T0) / 1000)} s)`);
};
// Whether --section leaves this section out: it comes before the one the run starts from.
const skipping = (name) => !!plan && plan.order.indexOf(name) < plan.order.indexOf(plan.start);
// Below 20 fps the game runs slower than the clock rather than skipping time, so
// a wait that is long enough on a fast machine is not on a slow one. Every wait
// is stretched by how slow this machine turned out to be, measured at boot.
let SLOW = 1;
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

const relay = { feedback: null };

async function finish(browser) {
  await Promise.all(witnessed);
  await browser.close();
  console.log('');
  console.log(errors.length ? 'PAGE ERRORS:\n' + [...new Set(errors)].join('\n') : 'no page errors');
  console.log((fails.length ? `${fails.length} FAILED:\n - ` + fails.join('\n - ') : 'all checks passed') + `  (${Math.round((Date.now() - T0) / 1000)} s)`);
  process.exit(fails.length || errors.length ? 1 : 0);
}

async function open(browser, opts = {}, settings = { llmMode: 'off' }) {
  const ctx = await browser.newContext(opts.device || { viewport: { width: 800, height: 500 }, deviceScaleFactor: Number(process.env.DSF || 1) });
  const page = await ctx.newPage();
  current = page;
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.addInitScript((s) => {
    try { if (!localStorage.getItem('__seeded')) { localStorage.setItem('dustinsim.settings.v1', JSON.stringify(s)); localStorage.setItem('__seeded', '1'); } } catch {}
  }, settings);
  // The feedback form posts to the game relay. No run of this ever reaches the real one: what the relay
  // says is whatever relay.feedback says, and until a section sets it, that is "not configured".
  await page.route('**/feedback', async (route) => {
    const r = relay.feedback ? relay.feedback(JSON.parse(route.request().postData() || '{}')) : { status: 200, body: { number: null, error: 'feedback is not configured' } };
    await route.fulfill({ status: r.status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(r.body) });
  });
  if (opts.route) await opts.route(page);
  // opts.origin: the built game served from a made-up http origin instead of file://, for a section that reloads the page
  // and needs its storage to come through the reload (file:// storage in headless Chromium sometimes does not)
  if (opts.origin) await page.route(opts.origin, (route) => route.fulfill({ path: path.resolve(__dirname, '..', 'dist', 'index.html') }));
  await page.goto(opts.origin || file + (opts.query || ''));
  await page.waitForSelector('#screen-title:not([hidden])', { timeout: 60000 });
  return page;
}

// Raulk and the dogs get their own page and their own save, so the long office
// saga cannot disturb (or be disturbed by) the main run above.
async function straysAndRaulk(browser) {
  if (skipping('raulk')) return eraseSave(browser);
  const page = await open(browser);
  const E = (fn, a) => page.evaluate(fn, a);
  const until = (fn, arg = null, timeout = 30000) => page.waitForFunction(fn, arg, { timeout: timeout * SLOW }).then(() => true).catch(() => false);
  const gsleep = async (sec) => { await E((s) => { window.__t0 = window.__dustin.time + s; }, sec); await until(() => window.__dustin.time >= window.__t0, null, 180000); };
  const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') });
  const tp = async (x, y, z, yaw, pitch = 0) => { await E(([x, y, z, yaw, pitch]) => { const g = window.__dustin; g.player.teleport(x, y, z, yaw); g.player.pitch = pitch; }, [x, y, z, yaw, pitch]); await gsleep(0.3); };
  await page.click('#btn-start');
  await until(() => window.__dustin.mode === 'play');
  // keep Dustin level-headed and unbothered: this run is about the board and the dogs
  await E(() => { const g = window.__dustin; g.showTasks = false; setInterval(() => { g.rage = Math.min(g.rage, 30); g.save.wanted = 0; g.save.hr.record = 0; for (const n of g.npcs) n.cool = 999; }, 200); });
  // (and only then take two seconds to measure the machine: left to themselves, somebody starts a conversation)
  await pace(E);

  section('raulk');
  await E(() => { const g = window.__dustin; g.showTasks = false; const t = g.npcs.find((n) => n.id === 'trent'); if (t) { t.pos.set(21, 0.1, 44); t.state = 'scripted'; } });
  await tp(13.5, 0.2, 36.9, Math.PI, -0.55);
  await shot('30-raulk-table');
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.mode === 'minigame' && !!window.__dustin.mini.game && window.__dustin.mini.game.phase === 'menu', null, 5000), 'board opens on its menu');
  await sleep(400); await shot('31-raulk-menu');
  // choose a board and tap a piece before another frame is drawn: the tap must reach the board, not the menu button that was there
  check(await E(() => { const g = window.__dustin.mini.game; g.onKey({ code: 'Digit1' }); g.tap(58, 54); return !!(g.phase === 'play' && g.sel && g.sel[0] === 9 && g.sel[1] === 1); }), 'a tap straight after choosing a board lands on the board');
  check(await until(() => window.__dustin.mini.game.phase === 'play', null, 5000), 'standard game starts');
  const cell = async (r, c) => {
    const p = await E(([r, c]) => { const cv = document.getElementById('mini-canvas'), b = cv.getBoundingClientRect(); const lx = 8 + (11 - r) * 20 + 10, ly = 24 + c * 20 + 10; return { x: b.left + (lx / cv.width) * b.width, y: b.top + (ly / cv.height) * b.height }; }, [r, c]);
    await page.mouse.click(p.x, p.y);
    await sleep(150);
  };
  await cell(9, 1);
  check(await E(() => { const g = window.__dustin.mini.game; return g.sel && g.mv.length === 1 && g.mv[0][0] === 8; }), 'clicking a Block selects it and shows its one move');
  await sleep(200); await shot('32-raulk-selected');
  await cell(8, 1);
  check(await until(() => { const g = window.__dustin.mini.game; return g.turn === 0 && g.b[8][1] && g.b[8][1].p === 0 && g.last && g.b[g.last[0]][g.last[1]].p === 1; }, null, 15000), 'the move is made and the house replies');
  await sleep(300); await shot('33-raulk-reply');
  // hop rule + promotion sanity through the engine the game uses
  const rules = await E(() => {
    const g = window.__dustin.mini.game;
    const sweepMoves = g.b[11][0].t;
    return { sweep: sweepMoves, pieces: g.b.flat().filter(Boolean).length };
  });
  check(rules.sweep === 'S' && rules.pieces === 18, 'standard setup: 9 pieces a side', JSON.stringify(rules));
  // rig a one-move win: one Light Block left, capturable
  await E(() => { const g = window.__dustin.mini.game; for (const row of g.b) for (let i = 0; i < row.length; i++) if (row[i] && row[i].p === 1) row[i] = null; g.b[8][1] = null; g.b[9][0] = { t: 'B', p: 0 }; g.b[8][1] = { t: 'B', p: 1 }; g.turn = 0; g.sel = null; g.mv = []; });
  await cell(9, 0); await cell(8, 1);
  check(await until(() => { const g = window.__dustin.mini.game; return g.phase === 'over' && g.winner === 0; }, null, 5000), 'capturing the last piece wins');
  await sleep(300); await shot('34-raulk-won');
  await page.keyboard.press('Escape');
  check(await until(() => window.__dustin.mode === 'play', null, 5000), 'Esc leaves');
  check(await until(() => !!window.__dustin.save.achievements.raulk, null, 3000), 'winning earns Corner Office');
  // 5-wide: the house finds a move in reasonable time
  await tp(13.5, 0.2, 36.9, Math.PI, -0.55);
  await page.keyboard.press('KeyE');
  await until(() => window.__dustin.mode === 'minigame', null, 5000);
  await page.keyboard.press('Digit2');
  await until(() => window.__dustin.mini.game.phase === 'play', null, 5000);
  await cell(9, 2); await cell(8, 2);
  const t0 = Date.now();
  check(await until(() => window.__dustin.mini.game.turn === 0, null, 20000), 'expanded 5 x 12 board: house replies', (Date.now() - t0) + ' ms');
  await sleep(200); await shot('35-raulk-5x12');
  await page.keyboard.press('Escape');
  await until(() => window.__dustin.mode === 'play', null, 5000);

  section('dogs');
  // Stand d metres from a dog with the crosshair on it, and wait until E would reach it: the prompt says so, the dog
  // has stopped, and it is where it is going. A dog standing still may only be between two walks: a pack dog whose
  // place has moved (the camps, after beat 3) stands in its old one until its wander timer runs out, up to 9 s, then
  // leaves at 5 m/s and is out of E's 3.3 m within a third of a second. So face() listens to which region the game
  // hands the dog's wander(), and waits until the dog is near enough to it that it will not be sent running.
  // Dead centre wins outright, so nobody standing by takes the conversation, whatever they are in the middle
  // of, and passers-by are left where they are. But a dog can walk off, and somebody can be standing in the
  // way, between Dustin and the dog. So the crosshair follows the dog, and if the prompt does not come,
  // Dustin goes to where the dog is now and stands on another side of it.
  // any: any dog under the crosshair will do (the pack speaks as one). From further off than E reaches, he only looks.
  const face = async (id, d = 1.7, any = false) => {
    const aim = ([id, any]) => {
      const g = window.__dustin, pl = g.player.pos, dg = g.dogs.byId(id);
      const dx = dg.pos.x - pl.x, dz = dg.pos.z - pl.z, dy = dg.pos.y + dg.height * 0.8 - (pl.y + 1.93);
      g.player.yaw = Math.atan2(-dx, -dz); g.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      // the dog E would reach is the one the prompt names. With `any`, that can be another dog than the one Dustin
      // stands by: one passing through the crosshair, gone again before the key lands. So what follows is asked of it.
      const prompt = document.querySelector('#prompt').textContent;
      const td = any ? g.dogs.list.find((x) => prompt.includes('Talk to ' + x.name)) : prompt.includes('Talk to ' + dg.name) ? dg : null;
      if (!td) { window.__dogAt = ''; return false; }
      // it is standing still: one on its way somewhere is out of reach by the time E is pressed
      const at = td.id + ' ' + td.pos.x.toFixed(2) + ' ' + td.pos.z.toFixed(2), still = window.__dogAt === at && !td.walking;
      window.__dogAt = at;
      // and it is not about to set off. Only listening: wander() itself is the game's, called as the game calls it.
      if (!td.__wander) {
        td.__wander = td.wander; td.__tapAt = g.time;
        td.wander = function (region, ...rest) { this.__region = region; this.__regionAt = g.time; return this.__wander(region, ...rest); };
      }
      // a dog that is not wandering now (a stray looking at Dustin, one at heel) has no region to be away from;
      // one further than r + 2.5 from its region is run there by wander() (`far`, src/game/dogs.js)
      const rg = g.time - td.__regionAt < 0.25 ? td.__region : null;
      return still && g.time > td.__tapAt && (!rg || Math.hypot(td.pos.x - rg.x, td.pos.z - rg.z) <= rg.r + 2.5);
    };
    for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const p = await E((id) => { const dg = window.__dustin.dogs.byId(id); return { x: dg.pos.x, y: dg.pos.y, z: dg.pos.z }; }, id);
      await tp(p.x + sx * d, p.y + 0.15, p.z + sz * d, 0, -0.62);
      // dogs already at heel wait behind Dustin
      await E(([id, sx, sz]) => {
        const g = window.__dustin, pl = g.player.pos;
        g.dogs.list.filter((x) => x.state === 'follow' && x.id !== id).forEach((x, i) => { const back = 1.2 + ((i / 3) | 0) * 0.4, side = (i % 3 - 1) * 0.5; x.pos.set(pl.x + sx * back + sz * side, x.pos.y, pl.z + sz * back + sx * side); });
      }, [id, sx, sz]);
      if (d > 3) { await E(aim, [id, any]); return; }
      if (await until(aim, [id, any], 5000)) return;
    }
  };
  const pickLabel = async (re) => { const i = await E((src) => { const o = window.__dustin.ui._dlg.options; return o.findIndex((x) => new RegExp(src).test(x.label)); }, re); await page.keyboard.press('Digit' + (i + 1)); return i; };
  const info = () => E(() => window.__dustin.dogs.list.map((d) => `${d.id}:${d.state}@${d.pos.x.toFixed(0)},${d.pos.y.toFixed(1)},${d.pos.z.toFixed(0)}`).join(' '));
  console.log('  ' + await info());
  // what the crosshair is on wins outright. Trent is in the middle of a conversation with Dustin and
  // stands nearer than the dog, a little off the crosshair, which is dead centre on the dog: E is the dog's
  await face('biscuit');
  await E(() => {
    const g = window.__dustin, pl = g.player.pos, dg = g.dogs.byId('biscuit'), t = g.npcs.find((n) => n.id === 'trent');
    const dx = dg.pos.x - pl.x, dz = dg.pos.z - pl.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    // 0.8 m toward the dog and 0.45 m to one side, waiting on Dustin's answer for as long as it takes
    t.pos.set(pl.x + ux * 0.8 - uz * 0.45, pl.y, pl.z + uz * 0.8 + ux * 0.45);
    t.state = 'wait'; t.stateT = 1e6;
    // where the two of them are from Dustin's eye, as findTarget() sees them, and whether that is still the arrangement
    window.__aim = () => {
      const f = g.player.forward(), eye = { x: pl.x, y: pl.y + 1.93, z: pl.z };
      const to = (x, y, z) => { const v = [x - eye.x, y - eye.y, z - eye.z], d = Math.hypot(...v); return { d: +d.toFixed(2), dot: +((v[0] * f.x + v[1] * f.y + v[2] * f.z) / d).toFixed(3) }; };
      const a = { dog: to(dg.pos.x, dg.pos.y + dg.height * 0.8, dg.pos.z), npc: to(t.pos.x, t.pos.y + 1.35, t.pos.z), busy: t.busy, barking: dg.talkT > 0, prompt: document.querySelector('#prompt').textContent };
      a.holds = a.busy && a.dog.dot > 0.97 && a.npc.dot < 0.97 && a.npc.dot > 0.55 && a.npc.d < a.dog.d;
      return a;
    };
  });
  check((await E(() => window.__aim())).holds, 'somebody busy stands nearer than the dog, off the crosshair', JSON.stringify(await E(() => window.__aim())));
  // the prompt is the dog's while they stand like that and the dog has nothing to say for itself:
  // a dog in the middle of a line was always louder than the person next to it, so that would show nothing
  check(await until(() => { const a = window.__aim(); return a.holds && !a.barking && /Talk to Biscuit/.test(a.prompt); }, null, 20000), 'the prompt is for the dog under the crosshair', JSON.stringify(await E(() => window.__aim())));
  await shot('40-dog');
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.mode === 'dialogue' && window.__dustin.ui._dlg && window.__dustin.ui._dlg.who === 'Biscuit', null, 5000), 'E starts a conversation with the dog, not with whoever is talking nearby', await E(() => window.__dustin.mode + ' ' + ((window.__dustin.ui._dlg || {}).who || '')));
  await E(() => { const t = window.__dustin.npcs.find((n) => n.id === 'trent'); t.pos.set(21, 0.1, 44); t.state = 'scripted'; delete window.__aim; });
  await gsleep(0.6); await shot('41-dog-talk');
  await E(() => { window.__seen = window.__dustin.ui._dlg; });
  await pickLabel('good dog');
  check(await until(() => window.__dustin.ui._dlg && window.__dustin.ui._dlg !== window.__seen, null, 40000), 'the dog answers and the box comes back');
  await pickLabel('With me');
  check(await until(() => { const d = window.__dustin.dogs.byId('biscuit'); return d.collected && d.state === 'follow' && window.__dustin.mode === 'play'; }, null, 40000), 'asking it to come collects it; it follows');
  await tp(-28, 0.2, 3.5, Math.PI / 2);
  await page.keyboard.down('KeyW');
  await gsleep(2.5);
  await page.keyboard.up('KeyW');
  const fol = await E(() => { const g = window.__dustin, d = g.dogs.byId('biscuit'); return d.distTo(g.player.pos); });
  check(fol < 6, 'it keeps up when Dustin walks', fol.toFixed(1) + ' m');
  await shot('42-dog-follow');

  // fetch: anything thrown is a ball
  await E(() => { const g = window.__dustin, pl = g.player.pos, p = g.props.list.find((x) => !x.held); g.props.release(p, { x: pl.x + 1, y: pl.y + 1.6, z: pl.z }, { x: 9, y: 3, z: 0 }, true); });
  check(await until(() => window.__dustin.dogs.byId('biscuit').state === 'fetch', null, 15000), 'a thrown prop is a ball: the dog goes after it');
  check(await until(() => window.__dustin.dogs.byId('biscuit').state === 'follow', null, 40000), 'and comes back to heel afterwards');

  // steal. The jogger is asked to stand still for a moment so the dog does too.
  await E(() => { const g = window.__dustin, j = g.npcs.find((n) => n.id === 'jogger'); if (j) { j.prevState = j.state; j.state = 'scripted'; } });
  await gsleep(2);
  await face('pretzel');
  await page.keyboard.press('KeyE');
  await until(() => window.__dustin.mode === 'dialogue', null, 5000);
  const lbl = await E(() => window.__dustin.ui._dlg.options.map((o) => o.label).join(' | '));
  check(/Steal this dog/.test(lbl), 'an owned dog offers stealing', await E(() => window.__dustin.ui._dlg.who) + ': ' + lbl);
  await pickLabel('Steal');
  check(await until(() => window.__dustin.dogs.byId('pretzel').collected && !!window.__dustin.save.achievements.steal, null, 40000), 'stealing collects it and earns the hidden achievement');
  await E(() => { const g = window.__dustin, j = g.npcs.find((n) => n.id === 'jogger'); if (j && j.state === 'scripted') j.release(3); });
  await until(() => window.__dustin.mode === 'play', null, 20000);

  // the cupcake dog: an errand that works from both ends
  const errand = (id) => E((id) => ({ ...window.__dustin.save.errands[id] }), id);
  const tracker = () => E(() => document.querySelector('#tracker').innerText.replace(/\n/g, ' / '));
  const leads = () => E(() => (window.__dustin.errands.leads || []).map((l) => l.key));
  await face('gravy', 6);
  await gsleep(0.5);
  check((await leads()).includes('ask-cupcake'), 'a dog with something to ask gets a marker', (await leads()).join(' '));
  check(/Dog Situation/i.test(await tracker()), 'having met a talking dog, the dogs are on the tracker', await tracker());
  await face('gravy', 2.2);
  await page.keyboard.press('KeyE');
  await until(() => window.__dustin.mode === 'dialogue', null, 5000);
  const gd = await E(() => ({ text: window.__dustin.ui._dlg.text, opts: window.__dustin.ui._dlg.options.map((o) => o.label).join(' | ') }));
  check(/cupcake/i.test(gd.text) && /see what I can do/.test(gd.opts), 'Gravy opens by asking for a cupcake, and Dustin can take it on', gd.opts);
  await E(() => { window.__seen = window.__dustin.ui._dlg; });
  await pickLabel('With me');
  await until(() => window.__dustin.ui._dlg && window.__dustin.ui._dlg !== window.__seen, null, 40000);
  check(await E(() => !window.__dustin.dogs.byId('gravy').collected), 'Gravy will not come without a cupcake');
  await E(() => { window.__seen = window.__dustin.ui._dlg; });
  await pickLabel('see what I can do');
  check(await until(() => window.__dustin.save.errands.cupcake.st === 1, null, 40000), 'saying so starts the errand');
  await until(() => window.__dustin.ui._dlg && window.__dustin.ui._dlg !== window.__seen, null, 40000);
  await E(() => { const b = document.querySelector('#dialog .leave'); if (b) b.click(); });
  await until(() => window.__dustin.mode === 'play', null, 20000);
  check(/Find Gravy a cupcake/.test(await tracker()), 'and puts it at the top of the screen', await tracker());
  // the cupcakes are in the lighting booth
  const cup = await E(() => { const p = window.__dustin.props.list.find((x) => x.type === 'cupcake' && !x.held), t = p.body.translation(); return { x: t.x, y: t.y, z: t.z }; });
  await tp(cup.x, cup.y - 0.6, cup.z + 1.0, 0, -0.7);
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.player.held && window.__dustin.player.held.type === 'cupcake', null, 5000), 'picks up a cupcake', JSON.stringify(cup));
  await gsleep(0.5);
  check(/Take the cupcake to Gravy/.test(await tracker()) && (await errand('cupcake')).have === 1, 'picking one up connects it to the dog who wants it', await tracker());
  await face('gravy', 2.2);
  check((await leads()).includes('track'), 'and the way there is marked');
  await page.keyboard.press('KeyE');
  await until(() => window.__dustin.mode === 'dialogue', null, 5000);
  await pickLabel('One cupcake');
  check(await until(() => window.__dustin.save.errands.cupcake.st === 2 && !window.__dustin.player.held, null, 40000), 'handing it over finishes the errand and takes the cupcake');
  check(await E(() => !document.getElementById('banner').hidden && /HANDLED/.test(document.getElementById('banner').textContent)), 'with a banner', await E(() => document.getElementById('banner').textContent));
  await gsleep(0.4); await shot('51-handled');
  await until(() => window.__dustin.ui._dlg && window.__dustin.mode === 'dialogue' && !window.__dustin.dogs.byId('gravy').talkT, null, 20000);
  if ((await E(() => window.__dustin.mode)) !== 'dialogue') { await face('gravy', 2.2); await page.keyboard.press('KeyE'); await until(() => window.__dustin.mode === 'dialogue', null, 5000); }
  await until(() => window.__dustin.ui._dlg && window.__dustin.ui._dlg.options.some((o) => /With me/.test(o.label)), null, 40000);
  await pickLabel('With me');
  check(await until(() => window.__dustin.dogs.byId('gravy').collected, null, 40000), 'a dog that has had its cupcake comes along');
  await until(() => window.__dustin.mode === 'play', null, 20000);

  // home is Dustin's office
  await tp(-15.6, 0.2, -15.2, 0, -0.3);
  check(await until(() => window.__dustin.dogs.pack().length === 3, null, 40000), 'followers settle in the office when Dustin gets there', await info());
  check(await E(() => window.__dustin.dogs.pack().every((d) => d.pos.x > -20 && d.pos.x < -12 && d.pos.z > -22 && d.pos.z < -14)), 'all of them inside it', await info());
  await gsleep(1.5); await shot('43-office');
  check(await E(() => !window.__dustin.dogs.beatReady()), 'three dogs is not yet a meeting');
  await E(() => { const g = window.__dustin; const d = g.dogs.byId('pickles'); g.dogs.collect(d); g.dogs.arrive(d); });
  check(await E(() => window.__dustin.dogs.beatReady()), 'four is: a critical mass of dogs is ready to organise');
  await tp(0, 0.2, 26, 0);
  check(await until(() => /dogs want a word/i.test(document.querySelector('#tracker').innerText), null, 20000), 'and the tracker says they want a word, wherever he is', await tracker());
  check((await leads()).some((k) => k === 'track' || k === 'dogs'), 'with a marker over the office', (await leads()).join(' '));
  await E(() => { const g = window.__dustin; for (const id of ['waffles', 'static', 'moth']) { const d = g.dogs.byId(id); g.dogs.collect(d); g.dogs.arrive(d); } });
  check(await E(() => !!window.__dustin.save.achievements.dogs && window.__dustin.dogs.packCount() === 7), 'six dogs earns the hidden Pack Leader');

  section('lord of the fleas');
  for (let b = 0; b < 6; b++) {
    await E(() => { const g = window.__dustin; g.dogs.lastBeatAt = -999; g.rage = 0; });
    const who = await E(() => { const g = window.__dustin; const d = g.dogs.pack().find((x) => !(g.dogs.mood() === 'circle' && g.dogs.circles(x))) || g.dogs.pack()[0]; return d.id; });
    await face(who, 1.7, true);
    await E(() => { window.__seen = window.__dustin.ui._dlg; });
    await page.keyboard.press('KeyE');
    const got = await until(() => { const d = window.__dustin.ui._dlg; return d && d !== window.__seen && d.options.length >= 3; }, null, 60000);
    if (!got) { check(false, 'beat ' + b + ' opened', await E(() => window.__dustin.mode)); break; }
    const title = await E(() => ({ who: window.__dustin.ui._dlg.who, text: window.__dustin.ui._dlg.text.slice(0, 60) }));
    if (b === 3) { await gsleep(0.3); await shot('44-pack-beat'); }
    await page.keyboard.press('Digit' + (1 + (b % 3)));
    const adv = await until((n) => window.__dustin.save.pack.beat === n && window.__dustin.mode === 'play', b + 1, 90000);
    check(adv, `beat ${b + 1}: ${title.who}: ${title.text}`);
    if (b === 3) { await tp(-16.4, 0.2, -14.6, 0, -0.3); await gsleep(2); await shot('45-pack-camps'); }
    if (b === 4) { await tp(-16.4, 0.2, -14.6, 0, -0.3); await gsleep(3); await shot('46-pack-circle'); check(await E(() => window.__dustin.packLoud === true), 'the office is no longer a quiet place'); }
  }
  check(await E(() => window.__dustin.dogs.hunting), 'the pack hunts Dustin');
  await tp(-37, 0.2, 9, Math.PI / 2); // across town, and clear of the car
  await gsleep(3);
  const near = await E(() => { const g = window.__dustin; return g.dogs.pack().filter((d) => d.distTo(g.player.pos) < 6).length; });
  check(near >= 5, 'wherever he goes', near + ' dogs within 6 m in the park');
  await page.keyboard.press('KeyV'); await gsleep(1.5); await shot('47-hunted'); await page.keyboard.press('KeyV');
  await gsleep(0.3);
  await page.keyboard.press('KeyQ');
  check(await until(() => window.__dustin.mode === 'dialogue' && window.__dustin.ui._dlg && /SIT/.test(window.__dustin.ui._dlg.options[0].label), null, 15000), 'sighing at them opens the last word');
  await gsleep(0.4); await shot('48-finale');
  await page.keyboard.press('Digit1');
  check(await until(() => window.__dustin.save.pack.done && !!window.__dustin.save.achievements.fleas, null, 30000), 'SIT. ends it and earns Lord Of The Fleas');
  await gsleep(1.5); await shot('49-sit');
  check(await until(() => window.__dustin.mode === 'play', null, 90000), 'and the conversation winds up');
  check(await E(() => !window.__dustin.dogs.hunting && window.__dustin.packLoud === false && window.__dustin.dogs.mood() === 'calm'), 'the office is calm again');
  // the evening after: they have heard there is a show
  check(await E(() => !window.__dustin.dogs.showReady()), 'the pack has no more questions in the morning');
  await E(() => window.__dustin.story.setAct(2));
  check(await E(() => window.__dustin.dogs.showReady()), 'in the evening they have one');
  await tp(0, 0.2, 26, 0);
  check(await until(() => /dogs have a question/i.test(document.querySelector('#tracker').innerText), null, 20000), 'and the tracker says so', await tracker());
  await tp(-16.4, 0.2, -14.6, 0, -0.3);
  await until(() => window.__dustin.dogs.pack().filter((d) => d.pos.x > -20 && d.pos.x < -12 && d.pos.z > -22 && d.pos.z < -14).length >= 1, null, 120000);
  // talk to the nearest pack dog, wait for a fresh 'is tonight the show?', and give answer `pickN`; resolves once the
  // conversation is over, with what the dogs said after it and what it paid. Rage starts at 20: above the floor and
  // under strays's own clamp of 30, so a payout's -10 is all there.
  const askShow = async (pickN, label) => {
    await E(() => { window.__dustin.rage = 20; });
    const who = await E(() => { const g = window.__dustin, p = g.player.pos; return g.dogs.pack().slice().sort((a, b) => a.distTo(p) - b.distTo(p))[0].id; });
    await face(who, 1.7, true);
    await E(() => { window.__seen = window.__dustin.ui._dlg; });
    await page.keyboard.press('KeyE');
    const got = await until(() => { const d = window.__dustin.ui._dlg; return d && d !== window.__seen && d.options.length >= 3 && /come\. Back row/.test(d.options[0].label); }, null, 60000);
    check(got, label, await E(() => window.__dustin.mode + ' ' + ((window.__dustin.ui._dlg || {}).text || '')));
    if (!got) return null;
    const before = await E(() => ({ score: window.__dustin.save.score }));
    // every line said from here on, for what the dogs answered
    // (the meter drifts down on its own in a quiet office, so a payout is the one sudden drop of 10 between two looks;
    // and it is topped back up to 20 when it gets low, so the floor never eats the 10; the payout closes the conversation
    // in the same call, so the last look is taken when the poll stops, not left to its next tick)
    await E(() => { window.__said = []; window.__drop = 0; window.__r = window.__dustin.rage; window.__poll = setInterval(() => { const g = window.__dustin, d = g.ui._dlg; if (d && d.text && window.__said[window.__said.length - 1] !== d.text) window.__said.push(d.text); window.__drop = Math.max(window.__drop, window.__r - g.rage); if (g.rage < 15) g.rage = 20; window.__r = g.rage; }, 20); });
    await page.keyboard.press('Digit' + pickN);
    await until(() => window.__dustin.mode === 'play', null, 90000);
    return E((b) => { clearInterval(window.__poll); const g = window.__dustin; window.__drop = Math.max(window.__drop, window.__r - g.rage); return { said: window.__said.join(' | '), score: g.save.score - b.score, drop: +window.__drop.toFixed(2), thanked: g.story.thanked('dogs'), ready: g.dogs.showReady() }; }, before);
  };
  await askShow(2, 'is tonight the show?');
  // he named the pack to HR and has not owned up: the dogs say no, every time, and nothing is paid or promised
  await E(() => window.__dustin.story.set('hrNamed:dogs', 'stands'));
  for (const n of [1, 2]) {
    const r = await askShow(1, n === 1 ? 'told no, they ask again' : 'refused, they ask again');
    check(r && /clipboard lady/.test(r.said) && !/Which tall lady/.test(r.said) && r.score === 0 && r.drop < 8 && !r.thanked && r.ready, `with a complaint standing, invited (${n}): the chief says why not, no points, no calm, and they are not coming`, JSON.stringify(r));
  }
  await E(() => { const g = window.__dustin; g.story.set('hrNamed:dogs', 'told'); g.story.set('hrShun', g.story.act); });
  const rTold = await askShow(1, 'told everybody, they still ask');
  check(rTold && /clipboard lady/.test(rTold.said) && rTold.score === 0 && rTold.drop < 8 && !rTold.thanked && rTold.ready, 'with the complaint told to everybody, the same: refused, nothing paid', JSON.stringify(rTold));
  const toldEnd = await E(() => window.__dustin.hooks.endingLines('good').join(' | '));
  check(!/back row for two hours/.test(toldEnd), 'and the ending does not seat them', toldEnd);
  // owned up instead (the state the reply to his thread leaves: that reply is checked in 'others'): the invitation goes through, once
  await E(() => { const g = window.__dustin; g.story.clear('hrShun'); g.story.set('hrNamed:dogs', 'owned'); });
  check(await E(() => !window.__dustin.story.complained('dogs') && window.__dustin.dogs.showReady()), 'owned up, nothing stands in the way');
  const rOwn = await askShow(1, 'owned up, they ask once more');
  check(rOwn && /Which tall lady/.test(rOwn.said) && !/clipboard lady/.test(rOwn.said) && rOwn.score === 300 && rOwn.drop >= 9.9 && rOwn.thanked && !rOwn.ready, 'and invited, they accept: 300 points and 10 off the meter', JSON.stringify(rOwn));
  check(await E(() => window.__dustin.story.thanked('dogs') && !window.__dustin.dogs.showReady()), 'invited, the pack is coming to the show');
  const dogEnd = await E(() => window.__dustin.hooks.endingLines('good').join(' | '));
  check(/back row for two hours/.test(dogEnd) && !/Four dogs live/.test(dogEnd), 'and the ending says where they sat', dogEnd);

  section('the pack is saved');
  // The save is checked by handing its stored text to a brand-new browser
  // profile, not by reloading this one: headless Chromium's in-memory
  // file:// storage occasionally comes back empty after a reload, with no
  // storage call from the page, which says nothing about the game.
  const raw = await E(() => localStorage.getItem('dustinsim.save.v1'));
  check(!!raw && /"fleas":1/.test(raw) && /"done":true/.test(raw), 'the save holds the dogs, the saga and the achievements');
  await page.context().close();
  const page2 = await open(browser, { route: (pg) => pg.addInitScript((r) => { try { localStorage.setItem('dustinsim.save.v1', r); } catch {} }, raw) });
  await page2.waitForFunction(() => window.__dustin && window.__dustin.dogs, null, { timeout: 60000 });
  const st = await page2.evaluate(() => { const g = window.__dustin; return { pack: g.dogs.packCount(), done: g.save.pack.done, strays: g.dogs.list.filter((d) => !d.collected).length, ach: ['raulk', 'dogs', 'steal', 'fleas'].filter((k) => g.save.achievements[k]).length, calm: g.dogs.mood() === 'calm' && !g.dogs.hunting }; });
  const lateLoad = await page2.evaluate(() => { const g = window.__dustin; return { act: g.story.act, time: g.timeOfDay, lamps: g.hooks.now().street, baked: g.rebakeMs || 0 }; });
  check(lateLoad.act === 2 && lateLoad.time === 2 && lateLoad.lamps === 1 && !lateLoad.baked, 'a save from the evening is built lit for the evening', JSON.stringify(lateLoad));
  check(st.pack === 7 && st.done && st.strays === 3 && st.ach === 4 && st.calm, 'a new session loads it: seven dogs in a calm office, three still out there', JSON.stringify(st));
  await page2.click('#btn-start');
  await page2.waitForFunction(() => window.__dustin.mode === 'play');
  await page2.evaluate(() => { const g = window.__dustin; g.showTasks = false; g.player.teleport(-16.4, 0.2, -14.6, 0); g.player.pitch = -0.3; window.__t0 = g.time + 2; });
  await page2.waitForFunction(() => window.__dustin.time >= window.__t0, null, { timeout: 120000 });
  await page2.screenshot({ path: path.join(out, '50-office-after.png') });
  await page2.context().close();
  return eraseSave(browser);
}

// ERASE SAVE starts the game again: the page reloads and the world is built once, from the fresh save. A page and a
// storage of its own, served over http so that what is stored comes through the reload.
async function eraseSave(browser) {
  section('erase save');
  const page = await open(browser, { origin: 'http://dustin-sim.test/' });
  const { E, until, gsleep, calm, tp } = kit(page);
  const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') });
  const stored = () => E(() => ({ save: JSON.parse(localStorage.getItem('dustinsim.save.v1') || 'null'), settings: JSON.parse(localStorage.getItem('dustinsim.settings.v1') || 'null') }));
  // the world as the smoke run can see it: the rats left to find (and that they are in the scene), the monitor planes in the scene
  const world = () => E(() => {
    const g = window.__dustin;
    let monitors = 0;
    g.player.gfx.scene.traverse((o) => { if (o.isMesh && o.material && o.material.map === g.office.tex) monitors++; });
    return { found: g.rats.found, rats: g.rats.items.map((it) => it.i).sort((a, b) => a - b).join(' '), inScene: g.rats.items.every((it) => !!it.m.parent && it.m.visible), saved: Object.keys(g.save.rats).join(' '), monitors };
  });
  // erase from whichever screen Settings was opened from, and wait for a new document with the title on it
  const erase = async (label) => {
    await E(() => { window.__erase_sentinel = 1; });
    await page.click('#btn-reset');
    const armed = await E(() => document.getElementById('btn-reset').textContent);
    const kept = (await stored()).save;
    check(/RESTART/.test(armed) && !!kept && Object.keys(kept.rats).length > 0, `${label}: the first press asks, says the game will restart, and erases nothing`, `${armed}; rats ${kept && JSON.stringify(kept.rats)}`);
    const loaded = page.waitForEvent('load', { timeout: 60000 * SLOW });
    await page.click('#btn-reset');
    await loaded;
    check(await until(() => !window.__erase_sentinel && !!window.__dustin && !!window.__dustin.rats && window.__dustin.mode === 'title' && !document.querySelector('#screen-title').hidden, null, 60000), `${label}: the second press reloads the game, to the title`);
  };

  await page.click('#btn-start');
  await until(() => window.__dustin.mode === 'play');
  await pace(E);
  await calm();
  const fresh = await world();
  check(fresh.found === 0 && fresh.rats === '0 1 2 3 4 5 6' && fresh.inScene && fresh.monitors === 1, 'a fresh game: every rat out there, one monitor', JSON.stringify(fresh));
  // a rat, found the way a player finds one: walk into it
  await E(() => { window.__dustin.showTasks = false; });
  await tp(-19, 0.2, -29, 0);
  check(await until(() => !!window.__dustin.save.rats[0] && !window.__dustin.rats.items.some((it) => it.i === 0), null, 10000), 'walking into a rat collects it', JSON.stringify(await world()));
  // a prop in his hands, away from the spawn point
  await tp(0, 1.1, -10.5, Math.PI);
  await E(() => { window.__dustin.props.spawn('sandbag', 0, 2.0, -9.2); });
  await gsleep(1);
  await E(() => { window.__dustin.player.pitch = -0.75; });
  await gsleep(0.2);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.player.held, null, 5000), 'and he is holding a prop, on the stage');
  // Pause, Settings: a setting changed, then ERASE SAVE twice
  await page.keyboard.press('KeyP');
  await until(() => window.__dustin.mode === 'paused', null, 5000);
  await page.click('#btn-pause-settings');
  await page.fill('#set-volume', '0.35');
  check((await stored()).settings.volume === 0.35, 'the volume is turned down, and kept');
  await erase('from Pause');
  await shot('36-erased-title');
  const after = await stored();
  check(!!after.save && Object.keys(after.save.rats).length === 0 && Object.keys(after.save.tasks).length === 0 && after.save.score === 0 && after.save.story.act === 0, 'the save after the reload is a fresh one', JSON.stringify(after.save && { rats: after.save.rats, tasks: after.save.tasks, act: after.save.story.act }));
  check(after.settings.volume === 0.35 && await E(() => Number(document.getElementById('set-volume').value)) === 0.35, 'and the settings are as they were', JSON.stringify(after.settings.volume));
  await page.click('#btn-start');
  await until(() => window.__dustin.mode === 'play');
  await calm();
  const re = await E(() => { const g = window.__dustin, p = g.player.pos; return { d: Math.hypot(p.x - 1.4, p.z + 28.6), held: !!g.player.held, act: g.story.act, time: g.timeOfDay, done: Object.keys(g.save.tasks).length }; });
  check(re.d < 1 && !re.held && re.act === 0 && re.time === 0 && re.done === 0, 'Start: Dustin at the spawn point, empty-handed, in the morning, no jobs done', JSON.stringify(re));
  const back = await world();
  check(back.found === 0 && back.saved === '' && back.rats === '0 1 2 3 4 5 6' && back.inScene && back.monitors === 1, 'and every rat is back where it was, with one monitor in the office', JSON.stringify(back));
  await tp(-19, 0.2, -29, 0);
  check(await until(() => window.__dustin.rats.found === 1 && !!window.__dustin.save.rats[0], null, 10000), 'the rat he had found can be found again', JSON.stringify(await world()));
  // From the title: a rat found in an earlier session, loaded as any save is, then erased before Start
  await page.reload();
  await until(() => !!window.__dustin && !!window.__dustin.rats && window.__dustin.mode === 'title', null, 60000);
  const loadedRat = await world();
  check(loadedRat.saved === '0' && loadedRat.rats === '1 2 3 4 5 6', 'a new session loads the rat he found: it is not out there', JSON.stringify(loadedRat));
  await page.click('#btn-settings');
  await erase('from the title');
  const t2 = await world();
  check(t2.found === 0 && t2.rats === '0 1 2 3 4 5 6' && t2.inScene && t2.monitors === 1 && (await stored()).settings.volume === 0.35, 'and after it, every rat is back, one monitor, the settings kept', JSON.stringify(t2));
  await page.context().close();
}

const untilOn = (pg) => (fn, arg = null, timeout = 30000) => pg.waitForFunction(fn, arg, { timeout: timeout * SLOW }).then(() => true).catch(() => false);

// What the groups of the main run drive their page with.
function kit(page) {
  const shot = (name) => page.screenshot({ path: path.join(out, name + '.png') });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const until = untilOn(page);
  /** wait for game time (not wall time) to pass */
  const gsleep = async (sec) => {
    await E((s) => { window.__t0 = window.__dustin.time + s; }, sec);
    await until(() => window.__dustin.time >= window.__t0, null, 180000);
  };
  const walkUntil = async (keys, fn, timeout = 20000) => {
    for (const k of keys) await page.keyboard.down(k);
    const ok = await until(fn, null, timeout);
    for (const k of keys) await page.keyboard.up(k);
    return ok;
  };
  // calm, a clean HR file and nothing on the record: only the HR sections want Human Resources to turn up
  const calm = () => E(() => { const g = window.__dustin; g.rage = 0; g.save.wanted = 0; g.save.hr.record = 0; for (const n of g.npcs) n.cool = 999; });
  const tp = async (x, y, z, yaw, pitch = 0) => {
    await E(([x, y, z, yaw, pitch]) => { const g = window.__dustin; g.player.teleport(x, y, z, yaw); g.player.pitch = pitch; }, [x, y, z, yaw, pitch]);
    await gsleep(0.3);
  };
  const pos = () => E(() => { const p = window.__dustin.player.pos; return `${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)}`; });
  const mode = () => E(() => window.__dustin.mode);
  const stats = () => E(() => ({ ...window.__dustin.save.stats }));
  const task = (id) => E((id) => !!window.__dustin.save.tasks[id], id);
  const day = () => E(() => { const g = window.__dustin, l = g.hooks.taskList(); return { act: g.story.act, n: l.length, later: l.later, ids: l.map((t) => t.id).join(' '), score: g.save.score, early: Object.keys(g.story.early).join(' '), places: g.hooks.canCallPlaces(), card: document.getElementById('wake').hidden ? '' : document.getElementById('wake').textContent, focusArrow: g.beacons.list.some((x) => x.task === 'focus' && x.g.visible) }; });
  const marks = () => E(() => { const b = window.__dustin.beacons.list, vis = (x) => x.g.visible; return { focus: b.some((x) => x.task === 'focus' && vis(x)), games: b.filter((x) => x.kind === 'game' && vis(x)).length, up: b.filter((x) => x.ladder && !x.ladder.top && vis(x)).length, down: b.filter((x) => x.ladder && x.ladder.top && vis(x)).length }; });
  // a conversation with one person, where nobody else can join it
  const talkTo = async (id) => {
    // a quiet corner of the park: nobody else within reach, no props lying about, and the crosshair on their chest
    // (and on their feet: Kyle follows Dustin about, and tends to be standing where things get thrown)
    await until((id) => !window.__dustin.npcs.find((x) => x.id === id).rag, id, 120000);
    await E((id) => { const g = window.__dustin; for (const n of [...g.npcs, ...g.dogs.list]) if (n.id !== id && Math.hypot(n.pos.x + 30, n.pos.z - 4) < 5) n.pos.set(30 + Math.random() * 4, n.pos.y, -38); const n = g.npcs.find((x) => x.id === id); n.pos.set(-30, 0.05, 4); n.state = 'scripted'; }, id);
    await tp(-30, 0.2, 5.9, 0, -0.1);
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('KeyE');
      if (await until(() => window.__dustin.mode === 'dialogue' && !!window.__dustin.ui._dlg, null, 6000)) return true;
      console.log('    (no conversation: prompt "' + await E(() => document.querySelector('#prompt').textContent) + '", mode ' + await mode() + ')');
      await gsleep(1);
    }
    return false;
  };
  const line = (n) => E((n) => { const li = document.querySelectorAll('#tasks li')[n - 1]; return li ? li.textContent : ''; }, n);
  // Kyle across the car park, standing still, with nothing to say: a calm() only stops him setting off, and one
  // already on his way (on a fresh day he sets off at once) walks into whatever a check is measuring and talks
  const kyleAway = () => E(() => { const n = window.__dustin.npcs.find((x) => x.id === 'kyle'); if (n.rag) n.getUp(); n.pos.set(30, 0.1, -38); n.state = 'idle'; n.stateT = 99; n.cool = 999; n.talkT = 0; });
  return { shot, E, until, gsleep, walkUntil, calm, tp, pos, mode, stats, task, day, marks, talkTo, line, kyleAway };
}

// How slow this machine is, measured with the game running, and every wait in the group stretched to match.
async function pace(E) {
  const fps = await E(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(Math.round(n / 2)); }; requestAnimationFrame(f); }));
  SLOW = Math.min(12, Math.max(1, (20 / Math.max(fps, 1)) * 1.5));
  console.log(`  (headless software rendering: ${fps} fps; waits stretched ${SLOW.toFixed(1)}x)`);
}

// A group after the first starts its own day the way the first does, without the checks on the way:
// press Start, measure the machine, calm everybody down, and stand at the spawn point facing the stage.
async function begin(page, { E, until, gsleep, calm, tp }) {
  await page.click('#btn-start');
  await until(() => window.__dustin.mode === 'play');
  await pace(E);
  await gsleep(0.8);
  await calm();
  await tp(1.4, 0.2, -28.6, Math.PI, 0);
}

// Text size (Settings): a page and a storage of its own, served over http so the size comes through a reload, and
// closed before the first group's own page opens. A save and settings from before the slider existed go in first.
async function textSize(browser) {
  section('text size');
  const OLD = { llmMode: 'off', volume: 0.5, music: 0.4, tts: true, sens: 1.2, invertY: false, hires: false }; // from before the slider
  const SAVE = { score: 4321, endings: 1, stats: { smokeKept: 7 } };
  const seed = (save) => (page) => page.addInitScript((s) => {
    try { if (!localStorage.getItem('__saved')) { localStorage.setItem('dustinsim.save.v1', JSON.stringify(s)); localStorage.setItem('__saved', '1'); } } catch {}
    Element.prototype.requestPointerLock = function () { return Promise.reject(new Error('no pointer here')); };
  }, save);
  const state = (page) => page.evaluate(() => {
    const g = window.__dustin, raw = localStorage.getItem('dustinsim.settings.v1');
    return { scale: getComputedStyle(document.body).getPropertyValue('--ui-scale').trim(), slider: document.getElementById('set-text-size').value, shown: document.getElementById('text-size-out').textContent, stored: raw ? JSON.parse(raw) : {}, score: g.save.score, endings: g.save.endings, kept: g.save.stats.smokeKept, tasks: Object.keys(g.save.tasks).length };
  });
  const titleReady = (page) => untilOn(page)(() => !!window.__dustin && !!window.__dustin.npcs && window.__dustin.mode === 'title' && !document.querySelector('#screen-title').hidden, null, 60000);
  // the reply box and the subtitle over it, measured together while both are on screen; and whether its last reply can be got at
  const talking = (page) => untilOn(page)(() => {
    const sub = [...document.querySelectorAll('#subs .sub')].reverse().find((s) => s.offsetHeight > 0 && s.textContent.trim()), d = document.getElementById('dialog');
    const opts = [...d.querySelectorAll('.dlg-opts button')];
    if (!sub || d.hidden || !opts.length || opts.some((b) => !b.offsetHeight)) return false;
    const s = sub.getBoundingClientRect(), r = d.getBoundingClientRect(), last = opts[opts.length - 1];
    d.scrollTop = d.scrollHeight; // as far down as the box goes: a swipe, the wheel, or Tab onto it
    const l = last.getBoundingClientRect(), at = document.elementFromPoint((l.left + l.right) / 2, (l.top + l.bottom) / 2);
    window.__talk = { subTop: s.top, subBottom: s.bottom, dlgTop: r.top, dlgBottom: r.bottom, h: innerHeight, scrolls: d.scrollHeight > d.clientHeight + 1, lastIn: l.top >= r.top - 1 && l.bottom <= r.bottom + 1 && l.bottom <= innerHeight, lastHit: !!at && last.contains(at), lines: Math.round(s.height / parseFloat(getComputedStyle(sub).lineHeight)), font: getComputedStyle(d.querySelector('.dlg-opts button')).fontSize };
    d.scrollTop = 0;
    return true;
  }, null, 60000).then((ok) => (ok ? page.evaluate(() => window.__talk) : null));
  const talkOk = (t) => !!t && t.subTop >= 0 && t.subBottom <= t.dlgTop + 1 && t.dlgBottom <= t.h + 1 && t.lastIn && t.lastHit;
  // a long line of his own, said aloud, while the box is open: two or more lines of subtitle at this size
  const LONG = 'Did you know the fog machine and the haze machine are different machines? Different fluid, different smell, different guy you have to ask about it.';

  // 1. a desktop window: 100% to start, 150% through the slider, and the same after a reload
  let page = await open(browser, { origin: 'http://text-size.test/', route: seed(SAVE) }, OLD);
  try {
    const { E, until, gsleep, calm, talkTo } = kit(page);
    let s = await state(page);
    check(s.scale === '1' && s.slider === '100' && s.shown === '100%' && s.stored.textSize === undefined && s.score === 4321 && s.kept === 7 && s.stored.volume === 0.5, 'settings from before Text size load at 100%, with the save and the other settings as they were', JSON.stringify(s));
    const base = await E(() => ({ toast: (window.__dustin.ui.toast('SIZE CHECK', 'small print'), getComputedStyle(document.querySelector('#toasts .toast:last-child')).fontSize), obj: getComputedStyle(document.querySelector('#tracker .obj')).fontSize, hr: getComputedStyle(document.querySelector('#wanted span')).fontSize, foot: getComputedStyle(document.getElementById('map-foot')).fontSize }));
    check(base.toast === '13px' && base.obj === '12px' && base.hr === '9px' && base.foot === '11px', 'and at 100% the text is the size it always was', JSON.stringify(base));
    await page.click('#btn-settings');
    await page.fill('#set-text-size', '150');
    s = await state(page);
    check(s.scale === '1.5' && s.shown === '150%' && s.stored.textSize === 150 && s.stored.volume === 0.5 && s.stored.sens === 1.2 && s.score === 4321 && s.kept === 7, 'moving the slider to 150% applies it at once and stores it, and nothing else', JSON.stringify(s));
    await page.click('#screen-settings .back');
    await page.reload();
    check(await titleReady(page) && await until(() => getComputedStyle(document.body).getPropertyValue('--ui-scale').trim() === '1.5', null, 10000), 'reloaded, the title comes up at 150% before Settings is opened', JSON.stringify(await state(page)));
    await page.click('#btn-settings');
    s = await state(page);
    check(s.slider === '150' && s.shown === '150%' && s.score === 4321 && s.kept === 7 && s.stored.volume === 0.5, 'and Settings shows 150%, with the save and the volume kept', JSON.stringify(s));
    await page.click('#screen-settings .back');

    await page.click('#btn-start');
    await until(() => window.__dustin.mode === 'play');
    check(await until(() => /Today: 0\/10 jobs/i.test(document.querySelector('#tracker').innerText), null, 30000), 'play begins with the goal on screen');
    await pace(E);
    await gsleep(0.8);
    await calm();
    const obj = await until(() => { const o = document.querySelector('#tracker .obj'); return !!o && o.offsetHeight > 0 && !!o.textContent.trim(); }, null, 30000) && await E(() => getComputedStyle(document.querySelector('#tracker .obj')).fontSize);
    check(obj === '18px', 'at 150% the to-do line under the meter is 18px (12px at 100%)', obj);

    // the air handler on the roof, as in "the roof": its toast, measured the moment it is added
    await E(() => {
      window.__sized = null;
      new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (!window.__sized && n.isConnected && /rattles|shudders/i.test(n.textContent)) window.__sized = { t: n.textContent, size: getComputedStyle(n).fontSize }; }).observe(document.querySelector('#toasts'), { childList: true });
    });
    await E(() => { const g = window.__dustin; g.player.teleport(16, 4.8, -2.2, 0); g.player.pitch = -0.25; });
    await until(() => /air handler/i.test(document.querySelector('#prompt').textContent), null, 20000);
    await page.keyboard.press('KeyE');
    const toast = await until(() => !!window.__sized, null, 10000) && await E(() => window.__sized);
    check(!!toast && toast.size === '19.5px', 'at 150% a toast is 19.5px (13px at 100%)', JSON.stringify(toast));

    // a conversation with a subtitle over the reply box, at 150%, and then at 175% with a line long enough to wrap
    await calm();
    await E(() => (window.__dustin.actT = 1e6, window.__dustin.story.setAct(1)));
    check(await talkTo('kyle'), 'at 150%, E opens the reply box');
    let t = await talking(page);
    check(talkOk(t) && t.font === '20.25px', 'at 150% the subtitle is above the reply box, and every reply can be reached', JSON.stringify(t));
    await E(() => { const b = document.querySelector('#dialog .leave'); if (b) b.click(); });
    check(await until(() => window.__dustin.mode === 'play', null, 10000), 'walking away closes the reply box');
    await gsleep(0.5);
    await page.keyboard.press('KeyP');
    await until(() => window.__dustin.mode === 'paused', null, 10000);
    await page.click('#btn-pause-settings');
    await page.fill('#set-text-size', '175');
    check((await state(page)).stored.textSize === 175, 'the slider goes to 175% from the pause screen');
    await page.click('#screen-settings .back');
    await page.click('#btn-resume');
    await until(() => window.__dustin.mode === 'play', null, 10000);
    await calm();
    check(await talkTo('kyle'), 'at 175%, E opens the reply box');
    await E((line) => window.__dustin.voice.subtitle('Kyle', line, '#ffd84a', 60), LONG);
    t = await talking(page);
    check(talkOk(t) && t.lines >= 2 && t.font === '23.625px', 'at 175%, desktop: a subtitle of two lines or more stays in view above the reply box, and the last reply can be reached', JSON.stringify(t));
    // the keyboard's way down a box that scrolls: Tab from the first reply to the last brings it into view
    const tabs = await E(() => { const ui = window.__dustin.ui, s = ui.dialogStops(), opts = [...document.querySelectorAll('#dialog .dlg-opts button')]; s[0].focus({ preventScroll: true }); document.getElementById('dialog').scrollTop = 0; return s.indexOf(opts[opts.length - 1]); });
    for (let i = 0; i < tabs; i++) await page.keyboard.press('Tab');
    const seen = await until(() => { const d = document.getElementById('dialog'), opts = d.querySelectorAll('.dlg-opts button'), last = opts[opts.length - 1], r = last.getBoundingClientRect(), b = d.getBoundingClientRect(); return document.activeElement === last && r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }, null, 10000);
    check(t.scrolls && seen, 'and Tab down to the last reply scrolls the box to it', `${tabs} presses`);
  } finally { await page.context().close().catch(() => {}); }

  // 2. a phone on its side, at 175% from the start: the touch rules grow too, and the reply box scrolls rather than cover the subtitle
  page = await open(browser, { device: { ...devices['iPhone 13 landscape'] }, route: seed(SAVE) }, { ...OLD, textSize: 175 });
  try {
    const { E, until, gsleep, calm, talkTo } = kit(page);
    await page.tap('#btn-start');
    await until(() => window.__dustin.mode === 'play');
    await gsleep(0.8);
    await calm();
    const sizes = await E((line) => { const g = window.__dustin; g.ui.toast('SIZE CHECK', 'small print'); g.voice.subtitle('Kyle', line, '#ffd84a', 60); return { sub: getComputedStyle(document.querySelector('#subs .sub:last-child')).fontSize, toast: getComputedStyle(document.querySelector('#toasts .toast:last-child')).fontSize, small: getComputedStyle(document.querySelector('#toasts .toast:last-child small')).fontSize }; }, LONG);
    check(sizes.sub === '22.75px' && sizes.toast === '21px' && sizes.small === '19.25px', 'on a phone at 175%, subtitles and toasts grow from their own phone sizes (13px, 12px, 11px)', JSON.stringify(sizes));
    check(await talkTo('kyle'), 'on a phone at 175%, a conversation opens');
    await E((line) => window.__dustin.voice.subtitle('Kyle', line, '#ffd84a', 60), LONG);
    const t = await talking(page);
    check(talkOk(t) && t.lines >= 2, 'and a subtitle of two lines or more stays in view above the reply box, whose last reply can be scrolled to and pressed', JSON.stringify(t));
    const s = await state(page);
    check(s.stored.textSize === 175 && s.stored.volume === 0.5 && s.endings === 1 && s.kept === 7, 'the size, the other settings and the save are as they were', JSON.stringify(s));
  } finally { await page.context().close().catch(() => {}); }

  // 3. a size that is not one of the four falls back to 100%, and keeps everything else; New Game+ and ERASE SAVE keep the size
  page = await open(browser, { route: seed(SAVE) }, { ...OLD, textSize: 'huge' });
  try {
    const s = await state(page);
    check(s.scale === '1' && s.slider === '100' && s.shown === '100%' && s.stored.textSize === 'huge' && s.stored.volume === 0.5 && s.score === 4321, 'a stored size that makes no sense is drawn at 100%, and nothing is thrown away', JSON.stringify(s));
  } finally { await page.context().close().catch(() => {}); }
  page = await open(browser, { origin: 'http://text-size.test/', route: seed(SAVE) }, { ...OLD, textSize: 125 });
  try {
    const { E, until } = kit(page);
    await page.click('#btn-start');
    await until(() => window.__dustin.mode === 'play');
    await E(() => window.__dustin.hooks.newGamePlus());
    let s = await state(page);
    check(s.scale === '1.25' && s.stored.textSize === 125 && s.stored.volume === 0.5 && s.endings === 2 && s.tasks === 0 && s.kept === 7, 'after New Game+, which starts the day again as it always has, the size is still 125%', JSON.stringify(s));
    await page.keyboard.press('KeyP');
    if (!(await until(() => window.__dustin.mode === 'paused', null, 5000))) { await E(() => { window.__t0 = window.__dustin.time + 0.5; }); await until(() => window.__dustin.time >= window.__t0); await page.keyboard.press('KeyP'); }
    await until(() => window.__dustin.mode === 'paused', null, 10000);
    await page.click('#btn-pause-settings');
    const loaded = page.waitForEvent('load', { timeout: 60000 * SLOW });
    await page.click('#btn-reset');
    await page.click('#btn-reset');
    await loaded;
    await titleReady(page);
    s = await state(page);
    check(s.scale === '1.25' && s.slider === '125' && s.stored.volume === 0.5 && s.score === 0 && s.endings === 0, 'ERASE SAVE starts a new game with a fresh save, and the size still 125%', JSON.stringify(s));
  } finally { await page.context().close().catch(() => {}); }
}

// The achievement count on a fresh save, against the wiki: a page and a storage of its own, nothing seeded but the
// usual settings, so the pause screen shows what a new player's would. Closed before the first group's own page opens,
// so its Start, the pointer lock and the movement checks there are as they were.
async function achievementCount(browser) {
  section('achievement count');
  const root = path.resolve(__dirname, '..');
  // what the guide says, read from the repository: the intro's visible total, and the denominator in its example
  const wiki = fs.readFileSync(path.join(root, 'docs', 'wiki', 'How-to-Play', 'Achievements.md'), 'utf8');
  const intro = wiki.split('\n## ')[0];
  const said = [...intro.matchAll(/There are (\d+) you can see from the start/g)].map((m) => Number(m[1]));
  const example = [...wiki.matchAll(/ACHIEVEMENTS \d+\/(\d+)/g)].map((m) => Number(m[1]));
  check(said.length === 1, 'the wiki\'s Achievements page gives one visible total in its intro', `found ${said.length}: ${said.join(', ')}`);
  // the hidden ones, from the list itself, to be sure none is earned when the count is read
  const rules = fs.readFileSync(path.join(root, 'src', 'game', 'rules.js'), 'utf8');
  const hidden = [...rules.matchAll(/\{ id: '(\w+)'[^\n]*hidden: true/g)].map((m) => m[1]);
  const page = await open(browser, { route: (pg) => pg.addInitScript(() => { Element.prototype.requestPointerLock = function () { return Promise.reject(new Error('no pointer here')); }; }) });
  try {
    const { E, until, gsleep } = kit(page);
    await page.click('#btn-start');
    await until(() => window.__dustin.mode === 'play');
    await gsleep(0.5); // within 300 ms of Start the game ignores the pause key
    const paused = () => until(() => {
      const s = document.querySelector('#screen-pause'), h = document.querySelector('#pause-ach b');
      return window.__dustin.mode === 'paused' && !!s && !s.hidden && s.offsetHeight > 0 && !!h && /^ACHIEVEMENTS \d+\/\d+$/.test(h.textContent.trim());
    }, null, 10000);
    await page.keyboard.press('Escape');
    let ok = await paused();
    if (!ok) { await gsleep(0.5); await page.keyboard.press('Escape'); ok = await paused(); }
    check(ok, 'Esc on a fresh save opens the pause screen, with an ACHIEVEMENTS count on it', `mode ${await E(() => window.__dustin.mode)}`);
    const got = await E((hidden) => {
      const h = document.querySelector('#pause-ach b'), m = h ? h.textContent.trim().match(/^ACHIEVEMENTS (\d+)\/(\d+)$/) : null;
      const earned = Object.keys(window.__dustin.save.achievements || {});
      return { heading: h ? h.textContent.trim() : '', earned: m ? Number(m[1]) : null, total: m ? Number(m[2]) : null, listed: document.querySelectorAll('#pause-ach span').length, hiddenEarned: earned.filter((id) => hidden.includes(id)) };
    }, hidden);
    check(hidden.length > 0 && got.hiddenEarned.length === 0 && got.total === got.listed, 'and no hidden achievement is earned when it is read: every one counted is listed', JSON.stringify({ ...got, hidden: hidden.length }));
    check(said.length === 1 && got.total === said[0], 'the pause screen\'s count on a fresh save is the visible total the wiki gives', `pause screen ${got.total}, wiki ${said.join(', ') || 'none'}`);
    check(example.length > 0 && example.every((n) => n === got.total), 'and the wiki\'s example count has the same denominator', `pause screen ${got.total}, example ${example.join(', ') || 'none'}`);
    await page.click('#btn-resume');
    check(await until(() => window.__dustin.mode === 'play', null, 10000), 'Resume goes back to play');
  } finally { await page.context().close().catch(() => {}); }
}

async function first(browser) {
  // Text size runs on pages of its own, closed before this group's page opens
  if (!skipping('text size')) await textSize(browser);
  // and so does the achievement count
  if (!skipping('achievement count')) await achievementCount(browser);
  // --section can start at a part of this group, each with a page of its own
  if (skipping('boot + title')) return skipping('reduced flashing and motion') ? audioSettings(browser) : skipping('keyboard look') ? comfort(browser) : keyboardLook(browser);
  const page = await open(browser);
  const { shot, E, until, gsleep, walkUntil, calm, tp, pos, mode, stats, task, day, marks, talkTo, line } = kit(page);

  section('boot + title');
  await sleep(600);
  await shot('01-title');
  const brand = await E(() => ({ name: window.__dustin.brand.name, shown: [...document.querySelectorAll('.brand')].map((x) => x.textContent), alt: document.querySelector('#splash-logo svg, #splash svg') ? document.querySelector('#splash-logo svg, #splash svg').getAttribute('aria-label') : null }));
  check(/^b[a-z ]+m[a-z]+$/i.test(brand.name) && brand.name.toLowerCase() !== 'benchmade', 'the publisher has a name today, and it is not the real one', brand.name);
  check(brand.shown.length >= 2 && brand.shown.every((x) => x === brand.name), 'and every mention on the page uses it', brand.shown.join(' | '));
  const bill = await E(() => { const g = window.__dustin, d = g.npcs.find((n) => n.id === 'diva'); return { ...g.bill, diva: d.name, persona: d.def.persona.slice(0, 40) }; });
  check([`NOW LOADING IN: ${bill.show}!`, `${bill.show}!`].includes(bill.lines[0]) && bill.lines[1] === `ONE NIGHT ONLY: ${bill.star.toUpperCase()}`, 'the marquee has tonight\'s show and headliner on it', bill.lines.join(' / '));
  check(bill.diva === bill.star && bill.persona.startsWith(bill.star + ','), 'and the star in the lobby is whoever the marquee says she is', bill.diva);

  section('analytics');
  // Visit counts load only on the published site: never here, on file://, and never without a token.
  const an = await E(() => {
    const a = window.__dustin.analytics, d = a.decide, gh = { protocol: 'https:', hostname: 'devinmlowe.github.io' }, hosts = ['devinmlowe.github.io'];
    return {
      status: a.status, tags: document.querySelectorAll('script[src*="cloudflareinsights"]').length,
      on: d(gh, {}, 'tok', hosts), noToken: d(gh, {}, '', hosts), other: d({ protocol: 'https:', hostname: 'example.com' }, {}, 'tok', hosts),
      http: d({ protocol: 'http:', hostname: 'devinmlowe.github.io' }, {}, 'tok', hosts), gpc: d(gh, { globalPrivacyControl: true }, 'tok', hosts), dnt: d(gh, { doNotTrack: '1' }, 'tok', hosts),
    };
  });
  check(an.status !== 'on' && an.tags === 0, 'no analytics beacon on a local copy of the game', JSON.stringify(an));
  check(an.on === 'on' && an.noToken === 'no token' && an.other !== 'on' && an.http !== 'on', 'the beacon is for the published site, over https, with a token', JSON.stringify(an));
  check(an.gpc !== 'on' && an.dnt !== 'on', 'and not for a browser that asked not to be tracked', JSON.stringify(an));

  section('npc brain');
  // The on-device brain (src/game/brain.js) exists only in a build told where its pack is. This one is not:
  // nothing is offered, nothing is downloaded, and ticking it anyway changes where no line comes from.
  const nb = await E(() => {
    const g = window.__dustin, b = g.brain, s = JSON.parse(localStorage.getItem('dustinsim.settings.v1') || '{}');
    return { offered: b.offered, status: b.status, rowHidden: document.getElementById('row-brain').hidden, says: b.describe(), kind: (g.llm.config() || {}).kind || 'none', ticked: !!s.brain };
  });
  check(!nb.offered && nb.status === 'off' && nb.rowHidden && nb.says === '', 'no NPC brain offered in a build without a pack', JSON.stringify(nb));
  check(nb.kind !== 'brain', 'and lines still come from the relay or the written ones', nb.kind);

  section('feedback');
  // a key in Settings, to be sure it never leaves with the feedback; AI lines are off on this page, so nothing uses it
  await page.click('#btn-settings');
  await page.fill('#set-key', 'sk-or-SMOKE-SECRET');
  await page.dispatchEvent('#set-key', 'change');
  await page.click('#screen-settings .back');
  await page.click('#btn-feedback');
  const fbInfo = () => E(() => Object.fromEntries([...document.querySelectorAll('#fb-info tr')].map((tr) => [tr.cells[0].textContent, tr.cells[1].textContent])));
  let info = await fbInfo();
  check(await E(() => !document.querySelector('#screen-feedback').hidden) && /^(v\d+\.\d+\.\d+|[0-9a-f]{7,})/.test(info.Version), 'FEEDBACK on the title screen opens the form, and the form knows which build it is', info.Version);
  check(info['Sent from'] === 'the title screen' && /^\d+x\d+ at /.test(info.Window) && /^Chrome \d+$/.test(info.Browser) && info.System !== 'unknown' && info.Graphics !== 'unknown' && /^1, act 1$/.test(info.Day), 'it lists what goes with the words: the machine in outline, and where the game had got to', `${info.Browser} on ${info.System}, ${info.Window}, ${info.Graphics}`);
  const ua = await E(() => navigator.userAgent);
  const leaks = (str) => ['SMOKE-SECRET', ua, 'sk-or-'].filter((x) => str.includes(x));
  await page.click('#fb-send');
  check(await E(() => !window.__dustin.ui.feedbackResult), 'an empty form sends nothing');
  await page.fill('#fb-text', 'Kyle should have a hat.\nA tall one, @everyone <b>agrees</b>.');
  await page.click('#fb-send');
  await until(() => !!window.__dustin.ui.feedbackResult);
  const fell = await E(() => ({ via: window.__dustin.ui.feedbackResult.via, href: document.querySelector('#fb-link').href, shown: !document.querySelector('#fb-link').hidden, status: document.querySelector('#fb-status').textContent }));
  const link = new URL(fell.href || 'https://x.invalid/');
  check(fell.via === 'github' && fell.shown && link.origin + link.pathname === 'https://github.com/devinmlowe/dustin-simulator/issues/new', 'with no relay to take it, the form offers GitHub\'s own new-issue page instead', fell.status);
  const lb = link.searchParams.get('body') || '';
  check(link.searchParams.get('labels') === 'from-game,enhancement' && link.searchParams.get('title') === 'From the game: Kyle should have a hat.' && lb.startsWith('<!-- from-game -->') && lb.includes('A tall one') && lb.includes(`| Version | ${info.Version} |`), 'filled in: labelled as from the game, marked in the body, with the words and the build', link.searchParams.get('title'));
  check(leaks(fell.href).length === 0 && leaks(decodeURIComponent(fell.href)).length === 0, 'and the link carries no key and no user agent');
  // the relay is there this time
  let posted = null;
  relay.feedback = (body) => { posted = body; return { status: 200, body: { number: 7 } }; };
  await E(() => { window.__dustin.ui.feedbackResult = null; });
  await page.fill('#fb-text', 'The ladder goes through the floor.');
  check(await E(() => document.querySelector('#fb-link').hidden && !document.querySelector('#fb-send').hidden), 'changing the words puts SEND back, so the link never carries an old draft');
  await page.check('input[name="fb-kind"][value="bug"]');
  await shot('01c-feedback-typed');
  await page.click('#fb-send');
  await until(() => !!window.__dustin.ui.feedbackResult);
  const sent = await E(() => ({ via: window.__dustin.ui.feedbackResult.via, status: document.querySelector('#fb-status').textContent, text: document.querySelector('#fb-text').value }));
  check(sent.via === 'relay' && /number 7/.test(sent.status) && sent.text === '', 'with the relay there, SEND files it and says which number it is', sent.status);
  check(posted && posted.kind === 'bug' && posted.text === 'The ladder goes through the floor.' && Array.isArray(posted.info) && posted.info.every((f) => Array.isArray(f) && f.length === 2 && f.every((x) => typeof x === 'string' && x.length <= 120)) && Object.keys(posted).sort().join() === 'info,kind,text', 'what goes to the relay is the kind, the words and the listed facts, and nothing else', posted && Object.keys(posted).join());
  check(posted && leaks(JSON.stringify(posted)).length === 0 && JSON.stringify(posted.info) === JSON.stringify(Object.entries(info)), 'no key, no user agent: exactly the facts the form showed');
  relay.feedback = null;
  await shot('01b-feedback');
  await page.click('#screen-feedback .back');
  check(await E(() => !document.querySelector('#screen-title').hidden), 'BACK returns to the title screen');
  await page.click('#btn-settings');
  await page.fill('#set-key', '');
  await page.dispatchEvent('#set-key', 'change');
  await page.click('#screen-settings .back');

  await page.click('#btn-start');
  await until(() => window.__dustin.mode === 'play');
  check((await mode()) === 'play', 'starts in play mode');
  // The tracker is filled on the game's own tick, a few frames after play begins.
  check(await until(() => /Today: 0\/10 jobs/i.test(document.querySelector('#tracker').innerText), null, 30000), 'the goal is on screen from the start', await E(() => document.querySelector('#tracker').innerText.replace(/\n/g, ' / ')));
  await pace(E);
  await gsleep(0.8);
  await shot('02-start');
  await calm();

  section('movement');
  // Start from the spawn point, facing the stage, whatever happened to the view since. The click on Start takes
  // the pointer lock, and on a slow machine the browser can report the pointer's jump to the middle of the page
  // as mouse movement: Dustin then begins the day looking at the ceiling and walks off sideways.
  await tp(1.4, 0.2, -28.6, Math.PI, 0);
  // the first thing asked of a cold machine: three seconds of walking, given a minute to happen in
  check(await walkUntil(['KeyW'], () => { const p = window.__dustin.player.pos; return p.y > 0.95 && p.z > -19.5; }, 60000), 'walks from the shop up the ramp onto the stage, past Kyle', await pos());
  await shot('03-on-stage');

  // Taking the pointer lock must not turn Dustin's head: movement reported in the moment the lock is taken is dropped, and looking around works again straight after.
  const view = () => E(() => { const p = window.__dustin.player; return [p.yaw, p.pitch]; });
  const nudge = () => E(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 400, movementY: -270 })));
  // Without the lock the check would test nothing, so a run where the click on Start did not take it fails here rather than quietly passing.
  if (await E(() => !!document.pointerLockElement)) {
    const v0 = await view();
    // in one step, so that no slow machine can put time between the lock and the jump
    await E(() => { document.dispatchEvent(new Event('pointerlockchange')); window.dispatchEvent(new MouseEvent('mousemove', { movementX: 400, movementY: -270 })); });
    await gsleep(0.2);
    const v1 = await view();
    await sleep(400);
    await nudge();
    await gsleep(0.2);
    const v2 = await view();
    check(v1[0] === v0[0] && v1[1] === v0[1] && v2[0] !== v0[0], 'a mouse jump as the pointer locks is ignored, and looking around works after it', JSON.stringify([v0, v1, v2].map((v) => v.map((n) => +n.toFixed(2)))));
  } else check(false, 'a mouse jump as the pointer locks is ignored, and looking around works after it', 'no pointer lock was held after the click on Start, so the check could not run');

  // A toast is on screen for five seconds of real time, which a slow machine can use up before the check below gets to it. Keep a record of every toast instead.
  await E(() => { window.__toasts = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) window.__toasts.push(n.textContent); }).observe(document.querySelector('#toasts'), { childList: true }); });
  await tp(-16.4, 0.2, -12.4, 0);
  let s0 = await stats();
  let ok = await walkUntil(['KeyW'], () => window.__dustin.player.pos.z < -15);
  let s1 = await stats();
  check(ok, 'walks through the office door', await pos());
  check((s1.bonks || 0) === (s0.bonks || 0) + 1, 'and bonks his head on the frame', `${s0.bonks || 0} -> ${s1.bonks || 0}`);
  check(await until(() => /duck/i.test(document.querySelector('#subs').textContent), null, 4000), 'and the first time, says he should have ducked', await E(() => document.querySelector('#subs').textContent));
  check(await until(() => window.__toasts.some((t) => /duck/i.test(t)), null, 4000), 'with a one-time hint for the duck control');
  await tp(-16.4, 0.2, -20.4, 0);
  ok = await walkUntil(['KeyC', 'KeyW'], () => window.__dustin.player.pos.z < -22.8);
  const s2 = await stats();
  check(ok && (s2.bonks || 0) === (s1.bonks || 0) && (s2.ducks || 0) === (s1.ducks || 0) + 1, 'ducking through a door avoids the bonk', `bonks ${s2.bonks}, ducks ${s2.ducks || 0}`);

  await tp(15.6, 0.2, 11, Math.PI / 2);
  check(await walkUntil(['KeyW'], () => { const p = window.__dustin.player.pos; return p.y > 4.6 && p.x < 5.6; }), 'climbs the stairs into the lighting booth', await pos());
  check((await E(() => window.__dustin.areaName)) === 'Lighting Booth', 'the booth is recognised as a place');
  check(!(await E(() => window.__dustin.save.achievements.roof)), 'and the stairs are not mistaken for the roof');
  await tp(2, 4.9, 12.4, 0, -0.25);
  await shot('04-booth');

  await tp(20.6, 0.1, 0.6, Math.PI / 2);
  await page.keyboard.down('KeyW');
  ok = await until(() => { const p = window.__dustin.player.pos; return p.y > 4.6 && p.x < 19.6; }, null, 20000);
  check(ok && (await until(() => !!window.__dustin.save.achievements.roof, null, 5000)), 'the outside ladder leads to the roof (and the roof counts)', await pos());
  await gsleep(1.2);
  check(await E(() => { const p = window.__dustin.player.pos; return p.y > 4.5 && p.x < 18; }), 'at the top it puts him down clear of the ladder: forward keeps walking, not back down', await pos());
  await page.keyboard.up('KeyW');

  section('acts');
  // The day comes in three acts, and only the list knows. Jobs are done here through the
  // game's own completeTask; afterwards the list is put back and left in the evening, so
  // every section below sees all fifteen.
  await E(() => { const g = window.__dustin; window.__tasks0 = { ...g.save.tasks }; });
  let d0 = await day();
  check(d0.act === 0 && d0.n === 5 && d0.later === 10 && d0.ids === 'coffee wrench gaff email pigeons', 'the morning list has the five morning jobs and a count of the rest', JSON.stringify(d0));
  check(!d0.focusArrow, 'a job the list has not shown yet has no arrow');
  await E(() => window.__dustin.hooks.job('cat'));
  let d1 = await day();
  check(d1.early === 'cat' && d1.score < d0.score + 250 && d1.n === 5, 'an evening job done in the morning is noted and nothing is said', JSON.stringify(d1));
  await E(() => { const g = window.__dustin; for (const id of ['coffee', 'wrench', 'gaff']) g.hooks.job(id); });
  check(await until(() => window.__dustin.story.act === 1, null, 20000), 'three morning jobs open the afternoon');
  d1 = await day();
  check(/2:00 PM\. TECH\./.test(d1.card) && d1.n === 10 && d1.later === 5, 'with a card, and the afternoon jobs on the list', JSON.stringify(d1));
  check(await until(() => window.__dustin.beacons.list.some((x) => x.task === 'focus' && x.g.visible), null, 10000), 'and the arrow over the light to focus');
  await E(() => { const g = window.__dustin; for (const id of ['email', 'pigeons', 'meeting', 'ghost', 'focus', 'cable', 'break']) g.save.tasks[id] = 1; });
  check(await until(() => window.__dustin.story.act === 2, null, 60000), 'three afternoon jobs open the evening');
  const d2 = await day();
  check(/7:30 PM\. HALF HOUR\./.test(d2.card) && d2.n === 15 && d2.later === 0 && d2.early === '' && d2.score >= d1.score + 250, 'and the job done early ticks itself off, with its points', JSON.stringify(d2));
  check(d2.places, 'ten done in the evening: places can be called', JSON.stringify(d2));
  const early2 = await E(() => { const g = window.__dustin; (g.actT = 1e6, g.story.setAct(1)); const r = g.hooks.canCallPlaces(); g.story.setAct(2); return r; });
  check(!early2, 'the same ten in the afternoon: not yet');
  await E(() => { const g = window.__dustin, t = g.save.tasks; for (const k of Object.keys(t)) delete t[k]; Object.assign(t, window.__tasks0); g.toldPlaces = false; g.hooks.taskList(); });

  section('the roof');
  await tp(16, 4.8, -2.2, 0, -0.25);
  check(/air handler/i.test(await E(() => document.querySelector('#prompt').textContent)), 'there is an air handler up there to kick');
  await page.keyboard.press('KeyE');
  check(await until(() => [...document.querySelectorAll('.toast')].some((t) => /rattles|shudders/i.test(t.textContent)), null, 5000), 'kicking it does something (not much)');
  await shot('52-roof');
  await tp(-2, 6.5, -24, 0, -0.5);
  check(await until(() => window.__dustin.save.errands.three.st === 1, null, 8000), 'on the shop roof Dustin notices the dumpster: an errand that starts by itself');
  await E(() => { const g = window.__dustin; const p = g.props.list.find((x) => !x.held); p.fromRoof = true; g.props.release(p, { x: -7.5, y: 3, z: -35.1 }, { x: 0, y: -1, z: 0 }, true); });
  check(await until(() => window.__dustin.save.errands.three.st === 2 && !!window.__dustin.save.achievements.hoops, null, 30000), 'something thrown from the roof into the dumpster finishes it');

  await tp(-10.4, 0.2, 0.8, Math.PI / 2);
  await walkUntil(['KeyW'], () => window.__dustin.player.pos.x < -11.05, 8000);
  await E(() => { window.__dustin.player.yaw = -Math.PI / 2; });
  await page.keyboard.down('KeyW');
  check(await until(() => { const p = window.__dustin.player.pos; return p.y > 5.9 && p.x > -10.4; }, null, 20000), 'climbs the ladder onto the catwalk', await pos());
  await gsleep(1.2);
  check(await E(() => window.__dustin.player.pos.y > 5.9), 'and stays up there with forward still held', await pos());
  await page.keyboard.up('KeyW');
  // markers: a job arrow over the light to focus, and the ladder arrow that points down from up here
  let mk = await marks();
  check(mk.focus && mk.games >= 3, 'the focus job and the games have arrows floating over them', JSON.stringify(mk));
  check(mk.down === 2 && mk.up === 0, 'from the catwalk the ladders are marked with down arrows', JSON.stringify(mk));
  // and back down: walk onto the ladder from the catwalk and keep holding forward
  await tp(-9.4, 6.2, 0.8, Math.PI / 2);
  check(/Ladder down/.test(await E(() => document.querySelector('#prompt').textContent)), 'near the top of the ladder the prompt says it goes down');
  // forward is held the whole way down and for a while after: letting go and pushing again would be asking to climb
  await page.keyboard.down('KeyW');
  check(await until(() => window.__dustin.player.pos.y < 0.3 && !window.__dustin.player.hop, null, 20000), 'walking onto the ladder from the top and holding forward climbs down', await pos());
  await gsleep(1.2);
  check(await E(() => window.__dustin.player.pos.y < 0.5), 'at the foot it lets go of him: forward does not start back up', await pos());
  await page.keyboard.up('KeyW');
  await gsleep(0.3);
  mk = await marks();
  check(mk.up === 2 && mk.down === 0, 'and from the floor they are marked with up arrows', JSON.stringify(mk));
  await tp(-9.2, 6.2, 0.8, -Math.PI / 2);
  await E(() => { window.__dustin.player.pitch = -0.5; });
  await gsleep(0.3);
  await shot('05-catwalk');

  await page.keyboard.press('KeyV');
  await gsleep(0.2);
  check(await E(() => window.__dustin.player.third), 'V switches to third person');
  await tp(3, 1.1, -11, 0.6, -0.15);
  await shot('06-third-person');
  await page.keyboard.press('KeyV');

  section('props');
  await tp(0, 1.1, -10.5, Math.PI);
  await E(() => { window.__dustin.props.spawn('sandbag', 0, 2.0, -9.2); });
  await gsleep(1);
  await E(() => { window.__dustin.player.pitch = -0.75; });
  await gsleep(0.2);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.player.held, null, 5000), 'picks up a prop');
  await E(() => { window.__dustin.player.pitch = 0.1; });
  await page.keyboard.press('KeyF');
  check(await until(() => !window.__dustin.player.held, null, 5000), 'throws it');

  section('shove + ragdoll');
  await E(() => { const g = window.__dustin; const n = g.npcs.find((x) => x.id === 'chadwick'); n.pos.set(0, 1, -12.4); n.state = 'scripted'; });
  await tp(0, 1.1, -14.2, Math.PI);
  await gsleep(0.3);
  await page.keyboard.press('KeyF');
  check(await until(() => !!window.__dustin.npcs.find((x) => x.id === 'chadwick').rag, null, 5000), 'a shove ragdolls an NPC');
  await gsleep(0.5);
  await shot('07-shove');
  check(await until(() => !window.__dustin.npcs.find((x) => x.id === 'chadwick').rag, null, 90000), 'who eventually gets back up');

  section('the taxi horn');
  // The horn is written out under the picture, so a player with the sound off gets the same warning, and is told
  // where it comes from (#181). The volume goes to zero first, the way a player would have it, and back after.
  const vol0 = await E(() => { const v = document.getElementById('set-volume'), was = v.value; v.value = '0'; v.dispatchEvent(new Event('input')); return was; });
  // every horn caption, with whether the taxi had hit him yet when it went up
  await E(() => { window.__horns = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('sfx')) window.__horns.push({ from: n.dataset.from, text: n.textContent, hit: window.__dustin.traffic.hitT > 0 }); }).observe(document.querySelector('#subs'), { childList: true }); });
  // Dustin in a lane of Main Street, the taxi twenty metres off and coming, and him looking where `yaw` says
  const approach = async (dir, yaw) => {
    await calm();
    await until(() => !document.querySelector('#subs .sfx'), null, 10000); // the last horn's caption gone
    await E(([dir, yaw]) => {
      const g = window.__dustin, tr = g.traffic, z = dir > 0 ? 29 : 25;
      g.player.teleport(30, 0.2, z, yaw);
      g.player.pitch = 0;
      Object.assign(tr, { dir, x: 30 - dir * 20, honkT: 0, hitT: 0 });
      window.__horns = [];
    }, [dir, yaw]);
    const cued = await until(() => window.__horns.length > 0, null, 20000);
    const hit = await until(() => window.__dustin.traffic.hitT > 0, null, 20000);
    const r = await E(() => ({ horns: window.__horns, ach: !!window.__dustin.save.achievements.car }));
    // and the taxi sent off down the street, so this approach ends here
    await E(() => Object.assign(window.__dustin.traffic, { x: -66, dir: 1, honkT: 0 }));
    return { cued, hit, ...r };
  };
  const horn = (r, from, msg) => check(r.cued && r.hit && r.horns.length === 1 && r.horns[0].from === from && !r.horns[0].hit && /taxi horn/i.test(r.horns[0].text), msg, JSON.stringify(r));
  // facing away from it, in the eastbound lane (it comes from the west) and the westbound one
  let r = await approach(1, -Math.PI / 2);
  horn(r, 'behind', 'with the sound off, the taxi coming from behind is captioned as a horn behind him, once, before it hits him');
  check(r.ach && /behind you/.test(r.horns[0].text), 'and the caption says so, and the hit still counts', JSON.stringify(r));
  check(await until(() => !document.querySelector('#subs .sfx'), null, 10000), 'and the caption goes away after the warning');
  r = await approach(-1, Math.PI / 2);
  horn(r, 'behind', 'from the other end of the street, facing away: behind him too');
  // side on to it: west is on his left when he faces north, and east on his right
  r = await approach(1, 0);
  horn(r, 'left', 'facing north, a taxi from the west is from his left');
  check(/from your left/.test(r.horns[0] && r.horns[0].text), 'and the caption says left', JSON.stringify(r.horns));
  r = await approach(-1, 0);
  horn(r, 'right', 'and one from the east is from his right');
  await E((v) => { const el = document.getElementById('set-volume'); el.value = v; el.dispatchEvent(new Event('input')); }, vol0);
  await calm();
  await tp(1.4, 0.2, -28.6, Math.PI, 0);

  section('dialogue');
  await calm();
  // Kyle: every reply on offer was written for the line he said, and gets the answer written for it
  // an ordinary chat with Kyle: in the afternoon, when his own story has nothing to say (in the evening it does)
  await E(() => (window.__dustin.actT = 1e6, window.__dustin.story.setAct(1)));
  check(await talkTo('kyle'), 'E opens the reply box');
  await gsleep(0.5);
  await shot('08-dialogue');
  const subsTop = await E(() => { const s = document.getElementById('subs').getBoundingClientRect(), d = document.getElementById('dialog').getBoundingClientRect(); return s.bottom <= d.top + 1; });
  check(subsTop, 'subtitles are not hidden behind the reply box');
  const conv = await E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'kyle'), l = n.lastLine || {}, d = g.ui._dlg || { options: [] }; return { line: l.t, shown: d.text, pairs: l.r || [['', '']], opts: d.options.map((o) => o.label) }; });
  check(conv.shown === conv.line && conv.pairs.length >= 2 && conv.pairs.every((p, i) => conv.opts[i] === p[0]) && /Walk away/.test(conv.opts[conv.opts.length - 1]), 'the replies on offer are the ones written for what he just said', JSON.stringify(conv.opts));
  await E(() => { window.__seenDlg = window.__dustin.ui._dlg; });
  await page.keyboard.press('Digit1');
  check(await until((want) => window.__dustin.npcs.find((x) => x.id === 'kyle').lastLine.t === want, conv.pairs[0][1], 60000), 'and the reply gets the answer written for it', conv.pairs[0].join('  ->  '));
  await until(() => { const g = window.__dustin; return g.mode === 'play' || (g.ui._dlg && g.ui._dlg !== window.__seenDlg && g.ui._dlg.options.length >= 2); }, null, 60000);
  if ((await mode()) === 'dialogue') {
    const more = await E(() => window.__dustin.ui._dlg.options.map((o) => o.label));
    check(more.length === 2 && /Walk away/.test(more[1]), 'after which he can ask for more, or go', more.join(' | '));
    await E(() => { const b = document.querySelector('#dialog .leave'); if (b) b.click(); });
  }
  check(await until(() => window.__dustin.mode === 'play', null, 5000), 'walking away closes the reply box');

  section('a late reply');
  // Played as a player would: he answers Kyle, and walks off (Esc) while he is still saying it. What would have come
  // next is held (G.dlgHold) until another conversation is open, then let go: it is dropped, and that conversation,
  // with somebody else and then with Kyle again, keeps its own line, choices and turn. Staying for it, it lands.
  // Still the afternoon, as in the chat above: in the evening Kyle's own story would answer instead.
  const kyleAnew = async () => {
    await calm();
    await E(() => { const n = window.__dustin.npcs.find((x) => x.id === 'kyle'); n.talkT = 0; n.lineAt = -99; }); // a line of his own to answer
    if (!(await talkTo('kyle'))) return -1;
    await until(() => (window.__dustin.ui._dlg || { options: [] }).options.length > 0, null, 5000);
    return E(() => { const g = window.__dustin, l = g.npcs.find((x) => x.id === 'kyle').lastLine || {}, d = g.ui._dlg || { options: [] }; return l.r && l.r.length ? d.options.findIndex((o) => o.label === l.r[0][0]) : -1; });
  };
  const box = () => E(() => { const g = window.__dustin, d = g.ui._dlg || {}; return { mode: g.mode, who: d.who, text: d.text, opts: (d.options || []).map((o) => o.label), busy: g.hooks.dlgBusy() }; });
  const kept = () => E(() => { const g = window.__dustin; return { score: g.save.score || 0, kyle: (g.npcs.find((x) => x.id === 'kyle').lastLine || {}).t }; });
  for (const [bWho, said] of [['director', 'somebody else'], ['kyle', 'Kyle again']]) {
    const reply = await kyleAnew();
    check(reply >= 0, `a written reply to Kyle is on offer (before talking to ${said})`, JSON.stringify(await box()));
    if (reply < 0) break;
    await E(() => { window.__dustin.dlgHold = []; });
    await page.keyboard.press('Digit' + (reply + 1));
    const held = await until(() => window.__dustin.dlgHold.length > 0 && window.__dustin.mode === 'dialogue', null, 30000);
    await page.keyboard.press('Escape');
    const left = await until(() => window.__dustin.mode === 'play', null, 5000);
    check(held && left, `Esc while Dustin is still answering Kyle walks away (then ${said})`, JSON.stringify(await box()));
    await calm();
    if (bWho === 'kyle') await E(() => { const n = window.__dustin.npcs.find((x) => x.id === 'kyle'); n.talkT = 0; n.lineAt = -99; });
    const opened = await talkTo(bWho) && await until(() => (window.__dustin.ui._dlg || { options: [] }).options.length > 0, null, 5000);
    const b0 = await box(), k0 = await kept(); // after the new conversation's own line, which is heard (and scores) as any line is
    const ran = await E(() => { const g = window.__dustin, h = g.dlgHold || []; g.dlgHold = null; for (const f of h) f(); return h.length; });
    const b1 = await box(), k1 = await kept();
    check(opened && ran > 0 && b0.mode === 'dialogue' && !b0.busy && JSON.stringify(b1) === JSON.stringify(b0),
      `what Kyle had coming is dropped: the conversation with ${said} keeps its own speaker, line and choices, and its turn`, JSON.stringify({ ran, b0, b1 }));
    check(k1.score === k0.score && k1.kyle === k0.kyle, `and Kyle's answer, and anything it would have earned, never comes (with ${said} open)`, JSON.stringify({ k0, k1 }));
    // its choices take a key straight away: walking away by number
    const walk = b1.opts.findIndex((o) => /^Walk away/.test(o));
    if (walk >= 0) await page.keyboard.press('Digit' + (walk + 1));
    check(walk >= 0 && await until(() => window.__dustin.mode === 'play', null, 5000), `and its choices answer at once: walking away from ${said} by key`, JSON.stringify(b1.opts));
  }
  // staying for it, it goes as it always did
  const pick2 = await kyleAnew();
  const want = await E(() => { const l = window.__dustin.npcs.find((x) => x.id === 'kyle').lastLine || {}; return l.r && l.r[0] ? l.r[0][1] : null; });
  await E(() => { window.__seenDlg = window.__dustin.ui._dlg; });
  if (pick2 >= 0) await page.keyboard.press('Digit' + (pick2 + 1));
  check(pick2 >= 0 && await until((w) => window.__dustin.npcs.find((x) => x.id === 'kyle').lastLine.t === w, want, 60000), 'staying for Kyle\'s answer, it comes as before', want);
  await until(() => { const g = window.__dustin; return g.mode === 'play' || (g.ui._dlg && g.ui._dlg !== window.__seenDlg && g.ui._dlg.options.length >= 2 && !g.hooks.dlgBusy()); }, null, 60000);
  if ((await mode()) === 'dialogue') {
    const more = await E(() => window.__dustin.ui._dlg.options.map((o) => o.label));
    check(more.length === 2 && /Walk away/.test(more[1]), 'and then he can ask for more, or go, as before', more.join(' | '));
    await E(() => { const b = document.querySelector('#dialog .leave'); if (b) b.click(); });
  }
  check(await until(() => window.__dustin.mode === 'play', null, 5000), 'and walking away closes it');
  await E(() => { const g = window.__dustin; g.npcs.find((x) => x.id === 'kyle').pos.set(30, 0.1, -38); g.story.setAct(2); });
  // a thread that has something new to say takes the tracker when it says it: let it, before anything else wants the tracker
  await until(() => { const t = window.__dustin.threads; return t.steps().every((s) => t.last[s.id] === s.text); }, null, 20000);

  section('errands');
  // somebody asks: the director wants a coffee
  await calm();
  check(await talkTo('director'), 'the director can be talked to');
  const ask = await E(() => { const d = window.__dustin.ui._dlg || { text: '', options: [] }; return { text: d.text, opts: d.options.map((o) => o.label) }; });
  check(/coffee/i.test(ask.text) && /find you a coffee/.test(ask.opts[0]), 'he opens with what he wants, and the first reply takes it on', ask.opts.join(' | '));
  await page.keyboard.press('Digit1');
  check(await until(() => window.__dustin.save.errands.coffee.st === 1 && window.__dustin.mode === 'play', null, 60000), 'accepting starts the errand and ends the conversation');
  check(/coffee/i.test(await E(() => document.querySelector('#tracker').innerText)), 'and it is tracked on screen', await E(() => document.querySelector('#tracker').innerText.replace(/\n/g, ' / ')));
  // somewhere with nobody in the way: a cup, dropped at his feet
  await E(() => { const g = window.__dustin; for (const n of g.npcs) if (Math.hypot(n.pos.x, n.pos.z + 10) < 4) n.pos.set(30 + Math.random() * 4, 0.1, -38); });
  await tp(0, 1.1, -10.5, Math.PI);
  await E(() => { window.__dustin.props.spawn('cup', 0, 2.0, -9.2); });
  await gsleep(1);
  await E(() => { window.__dustin.player.pitch = -0.75; });
  await gsleep(0.2);
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.player.held && window.__dustin.player.held.type === 'cup', null, 8000), 'any cup will do: picks one up', await E(() => document.querySelector('#prompt').textContent));
  check(await talkTo('director'), 'back to the director with it');
  const give = await E(() => (window.__dustin.ui._dlg || { options: [] }).options.map((o) => o.label));
  check(/Your coffee/.test(give[0] || ''), 'now the first reply hands it over', give.join(' | '));
  if (/Your coffee/.test(give[0] || '')) await page.keyboard.press('Digit1');
  check(await until(() => window.__dustin.save.errands.coffee.st === 2 && !window.__dustin.player.held, null, 60000), 'which finishes the errand');
  await E(() => { const b = document.querySelector('#dialog .leave'); if (b && window.__dustin.mode === 'dialogue') b.click(); });
  await until(() => window.__dustin.mode === 'play', null, 20000);
  await E(() => { const g = window.__dustin; g.npcs.find((x) => x.id === 'director').release(30); });

  section('where the jobs are');
  // The list says where a job is once Dustin has been there. Forget the green room, then go in.
  await calm();
  // M turns to the notebook, then M folds the map: one page at a time, so a slow frame cannot swallow a press
  const foldMap = async () => {
    await page.keyboard.press('KeyM');
    await until(() => document.getElementById('map-side').classList.contains('book') || document.getElementById('map').hidden, null, 5000);
    if (!(await E(() => document.getElementById('map').hidden))) await page.keyboard.press('KeyM');
    check(await until(() => document.getElementById('map').hidden && !window.__dustin.showTasks, null, 5000), 'the map folds away');
  };
  await E(() => { const g = window.__dustin; g.save.been = { ...g.save.been }; delete g.save.been['Green Room']; delete g.save.been['The Dead Mic']; });
  await page.keyboard.press('KeyM');
  check(await until(() => !document.getElementById('map').hidden && document.querySelectorAll('#tasks li').length === 15, null, 5000), 'the map opens on the list');
  const dealWith = await E(() => [...document.querySelectorAll('#tasks li')].map((li) => li.textContent).find((t) => /Deal with/.test(t)) || '');
  check(dealWith.includes(`Ms. ${bill.last}`), 'the list calls the star by tonight\'s name', dealWith);
  const unseen = { meeting: await line(5), arcade: await line(14), been: await E(() => Object.keys(window.__dustin.save.been).length) };
  check(/production meeting$/.test(unseen.meeting) && /LOAD-IN!$/.test(unseen.arcade), 'a job somewhere Dustin has not been does not say where', JSON.stringify(unseen));
  check(unseen.been >= 1, 'the places he has walked into are remembered', unseen.been);
  await foldMap();
  await tp(-18, 0.2, 7.5, Math.PI / 2);
  check(await until(() => !!window.__dustin.save.been['Green Room'], null, 10000), 'walking into the green room is noted', await E(() => window.__dustin.areaName));
  await page.keyboard.press('KeyM');
  await until(() => !document.getElementById('map').hidden, null, 5000);
  const known = { meeting: await line(5), arcade: await line(14) };
  check(/production meeting \(green room\)$/.test(known.meeting) && /LOAD-IN! \(green room\)$/.test(known.arcade), 'then the list says where: only the places he knows', JSON.stringify(known));
  await foldMap();
  await tp(16, 0.2, 40, Math.PI);
  check(await until(() => !!window.__dustin.save.been['The Dead Mic'], null, 10000), 'and the bar', await E(() => window.__dustin.areaName));
  await page.keyboard.press('KeyM');
  await until(() => !document.getElementById('map').hidden, null, 5000);
  const both = await line(14);
  check(/LOAD-IN! \(green room or the bar\)$/.test(both), 'a job in two places names both, once he knows both', both);
  await foldMap();

  section('kyle and the fog machine');
  // Kyle's thread, a beat in each act. The acts are set through the story's own setAct.
  await calm();
  const kyleNow = () => E(() => { const g = window.__dustin, s = g.threads.steps().find((x) => x.id === 'kyle'); return { step: g.threads.kyleStep(), text: s ? s.text : '', target: s && s.target ? [Math.round(s.target.x), Math.round(s.target.z)] : null, fog: g.story.get('fog'), notes: g.save.notes.join(' | '), track: g.save.track, thanks: g.story.thanks().join(' ') }; });
  await E(() => { const g = window.__dustin; window.__tasks1 = { ...g.save.tasks }; delete g.save.tasks.wrench; delete g.save.tasks.gaff; const f = g.save.story.flags; for (const k of ['kyleLine', 'kyleHint', 'fog', 'kyleTold']) delete f[k]; delete g.save.story.thanks.kyle; g.save.notes = g.save.notes.filter((n) => !/Kyle/.test(n)); (g.actT = 1e6, g.story.setAct(0)); g.threads.init(); });
  const hint = await E(() => { const g = window.__dustin, k = g.npcs.find((n) => n.id === 'kyle'); const l = k.nextLine(); return { t: l.t, r: (l.r || []).length, again: k.nextLine().t }; });
  check(/would you want to know/.test(hint.t) && hint.r === 2 && !/would you want to know/.test(hint.again), 'in the morning Kyle has a line about a noise, once', JSON.stringify(hint));
  check(await until(() => window.__dustin.save.notes.some((n) => /Kyle knows about a noise/.test(n)), null, 20000), 'and it goes in the notebook');
  let ky = await kyleNow();
  check(ky.step === 'find' && ky.text === 'Find out what Kyle did', 'the thread starts: find out what Kyle did', JSON.stringify(ky));
  await E(() => (window.__dustin.actT = 1e6, window.__dustin.story.setAct(1)));
  check(await until(() => window.__dustin.save.track === 't:kyle', null, 10000), 'in the afternoon it moves on, and goes to the top of the screen');
  ky = await kyleNow();
  check(ky.step === 'machine' && /fog machine \(prop storage\)/.test(ky.text) && ky.target && ky.target[0] === -16 && ky.target[1] === -28, 'and points at the fog machine in prop storage', JSON.stringify(ky));
  check(await E(() => window.__dustin.errands.tracker().title === 'What Kyle Did'), 'the tracker is following it');
  await tp(-15.7, 0.2, -26.6, 0, -0.35);
  check(/Look at the fog machine/.test(await E(() => document.querySelector('#prompt').textContent)), 'the fog machine can be looked at', await E(() => document.querySelector('#prompt').textContent));
  await page.keyboard.press('KeyE');
  check(await until(() => { const d = window.__dustin.ui._dlg; return !!d && d.options.length === 4; }, null, 30000), 'looking at it gives three things to do about it');
  const noTools = await E(() => window.__dustin.ui._dlg.options.map((o) => o.label));
  check(/you would need your wrench/.test(noTools[0]) && /sign/.test(noTools[1]) && /Not my juice/.test(noTools[2]), 'fixing it needs the wrench and the tape', noTools.join(' | '));
  await page.keyboard.press('Digit2');
  check(await until(() => window.__dustin.story.get('fog') === 'covered' && window.__dustin.mode === 'play', null, 30000), 'it can be unplugged and given a sign');
  ky = await kyleNow();
  check(ky.step === 'wait', 'after which there is nothing to do but wait for Kyle', JSON.stringify(ky));
  // with the tools: the third piece of real work
  await E(() => { const g = window.__dustin; g.save.tasks.wrench = 1; g.save.tasks.gaff = 1; });
  await gsleep(0.5);
  await page.keyboard.press('KeyE');
  await until(() => { const d = window.__dustin.ui._dlg; return !!d && d.options.length === 4; }, null, 30000);
  await page.keyboard.press('Digit1');
  check(await until(() => window.__dustin.mode === 'minigame' && !!window.__dustin.mini.game && window.__dustin.mini.game.stage === 0, null, 10000), 'with them, fixing it is a job to do by hand');
  await E(() => {
    const g = window.__dustin;
    g.__bot = setInterval(() => {
      const m = g.mini.game, i = g.mini.input;
      if (!m || m.stage === undefined) return clearInterval(g.__bot);
      if (m.endT > 0) { i.action = i.left = i.right = false; return; }
      if (m.stage === 0) i.action = m.bucket < 0.8;
      else if (m.stage === 1) i.action = !i.action && m.needle >= m.zone + 0.03 && m.needle <= m.zone + 0.13;
      else { const d = m.leak - m.x; i.left = d < -4; i.right = d > 4; i.action = !i.action && Math.abs(d) <= 4; }
    }, 30);
  });
  await until(() => { const m = window.__dustin.mini.game; return !m || m.stage >= 1; }, null, 60000); await shot('55-fog');
  check(await until(() => window.__dustin.story.get('fog') === 'fixed' && window.__dustin.mode === 'play', null, 180000), 'drained, flushed and taped: the fog machine is fixed');
  await E(() => clearInterval(window.__dustin.__bot));
  // the evening: Kyle owns up
  await E(() => window.__dustin.story.setAct(2));
  check(await until(() => window.__dustin.threads.kyleStep() === 'tell', null, 5000), 'in the evening Kyle has something to say');
  check(await talkTo('kyle'), 'and talking to him is that scene');
  check(await until(() => { const d = window.__dustin.ui._dlg; return !!d && /height you are/.test(d.text) && d.options.length === 4; }, null, 60000), 'with three things Dustin can say', await E(() => (window.__dustin.ui._dlg || {}).text));
  await page.keyboard.press('Digit1');
  check(await until(() => window.__dustin.story.thanked('kyle') && window.__dustin.mode === 'play', null, 120000), 'he is told, and says thank you');
  const kEnd = await E(() => {
    const g = window.__dustin, f = g.save.story.flags, read = () => g.hooks.endingLines('good').join(' | ');
    const fixed = read();
    f.fog = 'covered'; const covered = read();
    f.fog = 'left'; delete g.save.story.thanks.kyle; const left = read();
    f.fog = 'fixed'; g.save.story.thanks.kyle = 1;
    return { fixed, covered, left, journal: g.errands.journal().entries.filter((e) => e.done).map((e) => e.title).join(' | ') };
  });
  check(/best cue of the night/.test(kEnd.fixed) && /under a sign/.test(kEnd.covered) && /warm apple/.test(kEnd.left) && !/Kyle said thank you/.test(kEnd.left), 'and the ending says which way it went', JSON.stringify(kEnd).slice(0, 200));
  check(/What Kyle Did/.test(kEnd.journal), 'the notebook has it down as done', kEnd.journal);
  await E(() => { const g = window.__dustin, t = g.save.tasks; for (const k of Object.keys(t)) delete t[k]; Object.assign(t, window.__tasks1); g.npcs.find((x) => x.id === 'kyle').pos.set(30, 0.1, -38); });

  section('the HR file');
  await calm();
  const W = (fn, a) => E(fn, a);
  await until(() => !window.__dustin.npcs.find((x) => x.id === 'chadwick').rag, null, 120000);
  await W(() => { const g = window.__dustin; g.wanted.reset(); g.save.wanted = 0; const n = g.npcs.find((x) => x.id === 'chadwick'); n.pos.set(0, 1, -12.4); n.state = 'scripted'; });
  await tp(0, 1.1, -14.2, Math.PI);
  await page.keyboard.press('KeyF');
  check(await until(() => window.__dustin.save.wanted > 0.25 && !document.getElementById('wanted').hidden, null, 5000), 'a shove goes on the HR file, and a mark shows under the meter', await W(() => window.__dustin.save.wanted.toFixed(2)));
  const noted = await W(() => { const g = window.__dustin; return { file: g.save.wanted, record: g.save.hr.record, told: !!g.story.get('recorded') }; });
  check(noted.record > 0.25 && noted.record >= noted.file && noted.told, 'and on the record, which he is told about the first time', JSON.stringify(noted));
  // keeping his head down wears the file off. Not the record.
  await W(() => { const g = window.__dustin; g.save.wanted = 3; g.save.hr.record = 3; g.wanted.quietT = 0; });
  check(await until(() => window.__dustin.save.wanted < 2.97, null, 30000), 'the file wears off', await W(() => window.__dustin.save.wanted.toFixed(3)));
  check(await W(() => window.__dustin.save.hr.record) === 3, 'the record does not');
  // a full row of marks keeps people away (Kyle excepted)
  const seen = await W(() => {
    const g = window.__dustin, n = g.npcs.find((x) => x.id === 'marge'), p = g.player.pos;
    n.pos.set(p.x, p.y - 1.05, p.z + 3); n.cool = 0;
    g.save.wanted = 0; const before = n.canNotice(p, 3);
    g.save.wanted = 3.2; const after = n.canNotice(p, 3);
    g.save.wanted = 0.3; n.cool = 999; n.release(999);
    return { before, after };
  });
  check(seen.before && !seen.after, 'with three marks, nobody walks over to talk to him', JSON.stringify(seen));
  // four marks: somebody comes looking. Five: his office, now.
  await W(() => { const g = window.__dustin; g.wanted.len = 8; g.save.wanted = 4.2; g.save.hr.record = 3; g.save.hr.today = 0; g.rage = 0; });
  // the training and the inbox: an ignored email of this section's own (three notches a step, so a notch is only a notch), and what is unread
  const mail = () => W(() => { const g = window.__dustin, f = g.fuses.at('hrmail'); return { inbox: g.save.inbox, fuse: f.step + '.' + f.notch, pass: g.story.get('hrPass') || 0, spared: g.office.spared, add: g.office.lastAdd, monitor: g.office.unreadShown, cost: g.wanted.cost, in: g.office.inside }; });
  const ignored = () => W(() => { const g = window.__dustin, f = g.save.story.flags; delete f['imp:hrmail']; delete f['fuse:hrmail']; g.fuses.create({ id: 'hrmail', from: 'A Test', who: 'nobody', subj: 'Left while he was learning', fuse: 3 }); });
  await ignored();
  const m0 = await mail();
  check(await until(() => { const r = window.__dustin.wanted.reps[0]; return !!window.__dustin.wanted.seek && !r.gone && r.group.visible; }, null, 5000), 'at four marks HR comes looking');
  // Five marks, as trouble would put them there: add() restarts the quiet spell (WANTED.quietAfter, 10 s), so the file does not wear
  // off below five before HR has him. Setting the file by hand does not, and after 'the file wears off' it is already wearing off:
  // a frame later it is under five, and the presentation waited on the rep's walk across the stage instead (#119).
  await W(() => { const g = window.__dustin; g.save.wanted = 5; g.wanted.quietT = 10; });
  check(await until(() => window.__dustin.wanted.busy && window.__dustin.areaName === "Dustin's Office", null, 10000), 'at five he is in his office for a presentation', await W(() => { const g = window.__dustin; return `${g.areaName}; mode ${g.mode}, map ${!!g.showTasks}, meeting ${!!g.meeting}, meltdown ${g.meltdown > 0}`; }));
  await gsleep(2); await shot('21-hr-presentation');
  check(await W(() => window.__dustin.wanted.board.visible && window.__dustin.hrBusy), 'there are slides');
  const first = await W(() => { const s = window.__dustin.wanted.scene; return { ...s.title, slides: s.deck.length, quizzes: s.deck.filter((x) => x.quiz).length }; });
  check(first.title === 'YOUR RECORD' && first.sub === '3 INCIDENTS TODAY' && first.slides === 6 && first.quizzes === 1, 'the first of them is his record; the first visit of the day is six slides and one quiz', JSON.stringify(first));
  check(await until(() => window.__dustin.rage > 1.5, null, 20000), 'and his patience goes while it plays, in his own quiet office', await W(() => window.__dustin.rage.toFixed(1)));
  const badge = await W(() => { const g = window.__dustin, s = g.wanted.scene; return { badge: s.badge, shown: s.shown, junk: s.junk, inbox: g.save.inbox, monitor: g.office.unreadShown }; });
  check(badge.shown >= 1 && badge.junk === 12 * badge.shown && badge.inbox === m0.inbox + badge.junk && badge.badge === `INBOX ${badge.inbox - 12} \u2192 ${badge.inbox}` && badge.monitor === badge.inbox, 'and twelve more unread on every slide: on a badge in its corner, and on the monitor behind him', JSON.stringify(badge));
  await tp(-16.4, 0.1, -14.6, Math.PI);
  check(await until(() => window.__dustin.wanted.scene && window.__dustin.wanted.scene.blocks >= 1, null, 5000), 'making for the door: HR is in the doorway first');
  await gsleep(0.8);
  check(await W(() => { const p = window.__dustin.player.pos; return p.z < -14.2 && p.z > -22; }), 'and he is still in his office', await pos());
  check(await until(() => !window.__dustin.wanted.busy, null, 60000), 'sitting through it ends it');
  const satThrough = await W(() => { const g = window.__dustin; return { file: +g.save.wanted.toFixed(2), record: g.save.hr.record, sat: g.save.hr.sat, ach: !!g.save.achievements.hrsat }; });
  check(satThrough.file <= 2.05 && satThrough.sat === 1 && satThrough.ach, 'and takes three marks off the file', JSON.stringify(satThrough));
  check(satThrough.record === 1.5, 'and one and a half off the record', JSON.stringify(satThrough));
  const m1 = await mail();
  check(!!m1.cost && m1.cost.slides >= 6 && m1.cost.junk === 12 * m1.cost.slides && m1.inbox === m0.inbox + m1.cost.junk && m1.monitor === m1.inbox, 'sitting through it cost email: twelve for every slide shown, the one a slow answer added too', JSON.stringify(m1));
  check(m0.fuse === '0.0' && m1.fuse === '0.1', 'and what he has ignored burned a notch, as if he had stepped out once', JSON.stringify([m0.fuse, m1.fuse]));
  // out of the office door, and back to the desk
  const stepOut = async () => {
    await tp(-16.4, 0.2, -10, 0);
    await until(() => !window.__dustin.office.inside, null, 5000);
    const m = await mail();
    await tp(-18.1, 0.2, -16.6, 0, -0.4);
    await until(() => window.__dustin.office.inside, null, 5000);
    return m;
  };
  const m2 = await stepOut();
  check(m1.pass === 1 && m2.pass === 0 && m2.inbox === m1.inbox && m2.fuse === m1.fuse && m2.spared === m1.spared + 1, 'the first walk out of the office after it is still leaving the training: no email, and nothing burns', JSON.stringify([m1, m2]));
  const m3 = await stepOut();
  check(m3.add >= 20 && m3.inbox === m2.inbox + m3.add && m3.fuse === '0.2' && m3.spared === m2.spared, 'an ordinary exit afterwards brings email again, and burns a notch', JSON.stringify(m3));
  await ignored();
  // again, and this time the renegade exit: shove the presenter, make for the door
  await W(() => { const g = window.__dustin; g.wanted.coolT = 0; g.save.wanted = 5; g.wanted.quietT = 10; });
  check(await until(() => window.__dustin.wanted.busy, null, 10000), 'HR again');
  const m4 = await mail();
  await gsleep(0.5);
  await tp(-14.9, 0.1, -16.4, -Math.PI / 2);
  await page.keyboard.press('KeyF');
  check(await until(() => window.__dustin.wanted.scene && window.__dustin.wanted.scene.phase === 'escape', null, 5000), 'shoving the presenter stops the presentation');
  for (let k = 2; k <= 5; k++) {
    await tp(-16.4, 0.1, -14.5, Math.PI);
    if (!(await until((k) => window.__dustin.wanted.scene && window.__dustin.wanted.scene.spawned >= k, k, 8000))) break;
    await gsleep(1.3);
  }
  const lineUp = await W(() => { const g = window.__dustin, s = g.wanted.scene; return { phase: s && s.phase, up: g.wanted.reps.filter((r) => !r.gone && r.group.visible).length, names: g.wanted.reps.map((r) => r.name) }; });
  check(lineUp.phase === 'conga' && lineUp.up === 5, 'every try at the door brings another rep, and at five they form a conga line', JSON.stringify(lineUp));
  await gsleep(1); await shot('22-hr-conga');
  await tp(-16.4, 0.1, -15.6, Math.PI);
  await page.keyboard.press('KeyF');
  check(await until(() => window.__dustin.wanted.reps.filter((r) => r.rag).length >= 4, null, 8000), 'shove one and they all go down');
  await tp(-16.4, 0.1, -12.6, Math.PI);
  check(await until(() => !!window.__dustin.save.achievements.hresc, null, 5000), 'out the door before they are up: a renegade exit');
  const esc = await W(() => { const g = window.__dustin; return { file: +g.save.wanted.toFixed(2), escaped: g.save.hr.escaped, conga: g.save.hr.seen.conga }; });
  check(esc.file === 3 && esc.escaped === 1 && esc.conga === 1, 'which the file remembers', JSON.stringify(esc));
  check(await until(() => !window.__dustin.wanted.busy && window.__dustin.wanted.reps.every((r) => r.gone), null, 20000), 'and HR leaves');
  const m5 = await mail();
  check(!m5.in && m5.inbox === m4.inbox && m5.fuse === m4.fuse && m5.fuse === '0.0' && m5.spared > m4.spared, 'escaping cost no email: the inbox is as it was when HR began, and nothing burned', JSON.stringify([m4, m5]));
  check(m5.pass === 2, 'he was told so on the way out, and the next walk out of his office is free as well', JSON.stringify(m5));
  await W(([inbox]) => { const g = window.__dustin, f = g.save.story.flags; for (const k of ['imp:hrmail', 'fuse:hrmail', 'hrPass']) delete f[k]; g.save.inbox = inbox; g.office.draw(); }, [m0.inbox]);
  await hrQuizTime(page, kit(page));
  await hrUntimedKept(browser);
  await saveRefused(browser);
  current = page;
  check(await W(() => { const g = window.__dustin, t = []; for (const l of [0, 1.9, 2, 4.9, 5, 9]) { g.save.wanted = 5 - Math.min(5, l); g.save.hr.record = l; t.push(g.wanted.tier()); } g.save.wanted = 0; g.save.hr.record = 0; return t.join(' '); }) === 'good good neutral neutral bad bad', 'the record decides the ending, whatever the file says: good, neutral or bad');
  const byRecord = await W(() => { const g = window.__dustin, read = () => g.hooks.endingLines().join(' | ').slice(-40); g.save.wanted = 5; g.save.hr.record = 0; const clean = read(); g.save.wanted = 0; g.save.hr.record = 5; const thick = read(); g.save.hr.record = 0; return { clean, thick }; });
  check(/ending: Professional/.test(byRecord.clean) && /ending: A File Of Its Own/.test(byRecord.thick), 'and the cards read it from there: a full file with a clean record is a good day', JSON.stringify(byRecord));
  check(/built with three\.js and Rapier/.test(await W(() => window.__dustin.hooks.endingLines('good').join(' | '))), 'the credits name the libraries the game is built on (ATTRIBUTIONS.md)');
  // which renegade exit comes next: the story unlocks them, and the least seen goes first
  const picks = await W(() => {
    const g = window.__dustin, S = g.save, keep = { seen: { ...S.hr.seen }, marge: S.stats.talk_marge, done: S.pack.done };
    const D = g.dogs.list.slice(0, 2), had = D.map((d) => d.collected);
    const at = (seen, marge, dogs) => { S.hr.seen = seen; S.stats.talk_marge = marge; S.pack.done = dogs; D.forEach((d) => (d.collected = dogs)); return g.wanted.pickScenario(); };
    const out = [
      at({}, 0, false), at({ conga: 1 }, 0, false), at({ conga: 1 }, 1, false), at({ conga: 1, blackout: 1 }, 1, false),
      at({ conga: 1, blackout: 1 }, 1, true), at({ conga: 1, blackout: 1, dogs: 1 }, 1, true), at({ conga: 1, blackout: 1, dogs: 1, swat: 1 }, 1, true),
    ];
    S.hr.seen = keep.seen; S.stats.talk_marge = keep.marge; S.pack.done = keep.done; D.forEach((d, i) => (d.collected = had[i]));
    return out.join(' ');
  });
  check(picks === 'conga conga blackout swat dogs swat conga', 'the conga line first; the blackout once he has talked to Marge; the dogs once the saga is done; the fly crew once everything else has played', picks);
  await calm();

  // sending email (the whole of it is in the house group): F at the computer opens Compose, and a send is remembered.
  // The email is one of this run's own, on the game's own list (the ones in the game depend on the day).
  await W(() => { const g = window.__dustin; g.outbox.list.push({ id: 'smokefast', to: 'Nobody', subj: 'A test', reply: { subj: 'Re: A test' } }); window.__sf = { ach: g.save.achievements.sent }; });
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  await until(() => /send/.test(document.querySelector('#prompt').textContent), null, 5000);
  const sf0 = await W(() => document.querySelector('#prompt').textContent);
  await page.keyboard.press('KeyF');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.who === 'Compose'; }, null, 5000);
  const sf1 = await W(() => { const d = window.__dustin.ui._dlg || {}; return { who: d.who, opts: (d.options || []).map((o) => o.label) }; });
  // (whatever else the day lets him send is listed too: the test email is the last, ahead of the way out)
  const sfAt = sf1.opts.findIndex((o) => /^To: Nobody .* A test$/.test(o));
  check(/read.*F.*send/.test(sf0) && sf1.who === 'Compose' && sfAt >= 0 && sfAt === sf1.opts.length - 2 && /^Not now\./.test(sf1.opts[sf1.opts.length - 1]), 'at the computer E reads and F sends: F opens Compose, with what can be sent', JSON.stringify({ prompt: sf0, ...sf1 }));
  await page.keyboard.press('Digit' + (sfAt + 1));
  await until(() => { const g = window.__dustin; return g.mode === 'play' && !!g.outbox.last; }, null, 5000);
  const sf2 = await W(() => { const g = window.__dustin, f = g.save.story.flags; return { sent: f['sent:smokefast'], queued: (f.outQ || []).map((x) => x.id).join(' '), ach: !!g.save.achievements.sent, mode: g.mode }; });
  check(sf2.sent === 1 && sf2.queued === 're:smokefast:1' && sf2.ach && sf2.mode === 'play', 'and sending one is saved: the day remembers it, its reply is on its way, and it is an achievement', JSON.stringify(sf2));
  // (and the day is as it was: the email off the list, nothing on its way, and no walk out of the office to pay for)
  await W(() => {
    const g = window.__dustin, f = g.save.story.flags, L = g.outbox.list;
    L.splice(L.findIndex((x) => x.id === 'smokefast'), 1);
    delete f['sent:smokefast']; delete f.outQ;
    if (!window.__sf.ach) delete g.save.achievements.sent;
    g.outbox.last = null;
    g.office.inside = false;
  });
  await tp(1.4, 0.2, -28.6, Math.PI, 0);
  await calm();

  if (FAST) return finish(browser);

  section('renegade exits');
  // the same presentation, three more ways out of it. Each is started by shoving the presenter.
  const hrAgain = async () => {
    await W(() => { const g = window.__dustin; g.wanted.coolT = 0; g.save.wanted = 5; g.wanted.quietT = 10; });
    const ok = await until(() => window.__dustin.wanted.busy && window.__dustin.wanted.scene.phase === 'talk', null, 10000);
    await gsleep(0.5);
    await tp(-14.9, 0.1, -16.4, -Math.PI / 2);
    await page.keyboard.press('KeyF');
    return ok;
  };
  // the blackout: he has talked to Marge
  await W(() => { const g = window.__dustin; g.save.stats.talk_marge = Math.max(1, g.save.stats.talk_marge || 0); });
  check(await hrAgain(), 'HR, with Marge on his side');
  check(await until(() => { const g = window.__dustin, s = g.wanted.scene; return s && s.scenario === 'blackout' && s.step === 1 && g.areaName === 'Stage' && g.wanted.crowdG.visible; }, null, 10000), 'blackout: he is on stage, in front of a full house', await W(() => window.__dustin.areaName));
  await gsleep(1.6); await shot('23-hr-blackout');
  await tp(0, 0.2, -3, 0);
  check(await until(() => window.__dustin.wanted.scene && window.__dustin.wanted.scene.caught >= 1 && window.__dustin.areaName === 'Stage', null, 6000), 'off the front of the stage: back to his mark');
  await gsleep(2.2);
  await tp(-11.8, 1.1, -11.4, Math.PI / 2);
  check(await until(() => (window.__dustin.save.hr.seen.blackout || 0) === 1, null, 6000), 'out through a stage door: escaped');
  check(await until(() => !window.__dustin.wanted.busy && !window.__dustin.wanted.crowdG.visible, null, 20000), 'and the house empties');
  // a new day in the middle of one tidies it all away
  await W(() => { const g = window.__dustin; g.wanted.coolT = 0; g.save.wanted = 5; g.wanted.quietT = 10; });
  await until(() => window.__dustin.wanted.busy, null, 10000);
  await W(() => { const g = window.__dustin; g.wanted.reps[0].ragdoll(1, 2, 0); });
  await until(() => window.__dustin.wanted.scene && window.__dustin.wanted.scene.step === 1, null, 10000);
  const tidy = await W(() => { const g = window.__dustin; g.wanted.reset(); return { busy: g.wanted.busy, crowd: g.wanted.crowdG.visible, fade: document.getElementById('fade').style.opacity, reps: g.wanted.reps.every((r) => r.gone), hr: !!g.hrBusy }; });
  check(!tidy.busy && !tidy.crowd && tidy.fade === '0' && tidy.reps && !tidy.hr, 'ending the day mid-scene leaves nothing behind', JSON.stringify(tidy));
  await W(() => { const g = window.__dustin; g.wanted.coolT = 0; g.save.hr.seen.blackout = 1; });
  // the dogs: the saga is done, and there are dogs in the office
  await W(() => { const g = window.__dustin; g.__dogs = g.dogs.list.slice(0, 3).map((d) => d.id); for (const id of g.__dogs) { g.dogs.byId(id).collected = true; } g.__done = g.save.pack.done; g.save.pack.done = true; });
  check(await hrAgain(), 'HR, with the dog saga done', await W(() => { const g = window.__dustin, w = g.wanted; return `mode ${g.mode}, map ${!!g.showTasks}, meeting ${!!g.meeting}, meltdown ${g.meltdown > 0}, rage ${Math.round(g.rage)}, file ${g.save.wanted}, cool ${w.coolT}, scene ${w.scene && w.scene.phase}, seek ${!!w.seek}`; }));
  check(await until(() => { const s = window.__dustin.wanted.scene; return s && s.scenario === 'dogs' && s.phase === 'dogs' && window.__dustin.wanted.squeak.visible; }, null, 6000), 'the pack calls an emergency meeting, and the teacher has the Squeaky');
  await gsleep(1.5); await shot('24-hr-dogs');
  await tp(-16.4, 0.1, -14.5, Math.PI);
  await gsleep(0.6);
  check(await W(() => { const p = window.__dustin.player.pos; return p.z < -14.2; }), 'the door is not on the agenda', await pos());
  const tch = await W(() => { const t = window.__dustin.wanted.scene.teacher; return { x: t.pos.x, z: t.pos.z }; });
  await tp(tch.x - 1.5, 0.1, tch.z, -Math.PI / 2, -0.55);
  const dogPrompt = await W(() => document.querySelector('#prompt').textContent);
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.wanted.scene && window.__dustin.wanted.scene.stolen, null, 5000), 'E on the teacher steals the Squeaky', dogPrompt);
  await tp(-16.4, 0.1, -12.6, Math.PI);
  check(await until(() => (window.__dustin.save.hr.seen.dogs || 0) === 1, null, 6000), 'and then he can leave');
  check(await until(() => !window.__dustin.wanted.busy, null, 20000), 'meeting adjourned');
  await W(() => { const g = window.__dustin; for (const id of g.__dogs) g.dogs.byId(id).collected = false; g.save.pack.done = g.__done; });
  // the fly crew: everything else has played
  check(await hrAgain(), 'HR, once every other way out has been seen');
  check(await until(() => { const s = window.__dustin.wanted.scene; return s && s.scenario === 'swat' && s.step >= 2; }, null, 8000), 'the fly crew comes down through the ceiling and clips him on');
  await gsleep(1.5); await shot('25-hr-swat');
  check(await until(() => (window.__dustin.save.hr.seen.swat || 0) === 1, null, 20000), 'and flies him out');
  const landed = await W(() => ({ area: window.__dustin.areaName, locked: window.__dustin.player.locked }));
  check(landed.area === 'Stage' && !landed.locked, 'onto his mark on stage, free to go', JSON.stringify(landed));
  check(await until(() => !window.__dustin.wanted.busy, null, 20000), 'and the crew goes back up');

  section('HR, the boss');
  // The presentation fights back: the drip, the quiz, the write-up, shorter relief on later visits, and the review.
  // Each visit is set up from scratch: the file, the record and how many visits the day has had.
  const visit = async (today, record, rage = 0) => {
    await until(() => window.__dustin.meltdown <= 0 && !window.__dustin.wanted.busy && window.__dustin.mode === 'play', null, 120000);
    await W(([today, record, rage]) => { const g = window.__dustin, h = g.save.hr; g.wanted.len = 8; g.wanted.coolT = 0; h.today = today; h.record = record; h.writeups = 0; g.rage = rage; g.save.wanted = 5; g.wanted.quietT = 10; }, [today, record, rage]);
    return until(() => window.__dustin.wanted.dripping, null, 10000);
  };
  // answer the quiz that is up: the right answer, or the first wrong one. Keys 1 to 3, as the box says.
  const answer = async (right, pic) => {
    if (!(await until(() => { const s = window.__dustin.wanted.scene; return !s || !!s.quiz; }, null, 60000))) return null;
    const q = await W(() => { const g = window.__dustin, s = g.wanted.scene; return s && s.quiz ? { right: s.quiz.q.right, opts: (g.ui._dlg || { options: [] }).options.length, text: (g.ui._dlg || {}).text, n: s.right + s.wrong, slides: s.deck.length } : null; });
    if (!q) return null;
    if (pic) await shot(pic);
    await page.keyboard.press('Digit' + ((right ? q.right : (q.right + 1) % 3) + 1));
    await until((n) => { const s = window.__dustin.wanted.scene; return !s || s.right + s.wrong > n; }, q.n, 5000);
    return { ...q, ...(await W(() => { const s = window.__dustin.wanted.scene; return s ? { rightN: s.right, wrongN: s.wrong, after: s.deck.length, slowNext: s.slowNext, open: !!window.__dustin.ui._dlg } : {}; })) };
  };
  // the second visit of the day: seven slides, two quizzes, and less off for sitting through it
  // with the Out of Office sign up, sitting through it brings no email. It still burns.
  await ignored();
  await W(() => window.__dustin.story.set('ooo', 'up'));
  const o0 = await mail();
  check(await visit(1, 3), 'HR, for the second time today');
  const second = await W(() => { const s = window.__dustin.wanted.scene; return { v: s.v, slides: s.deck.length, quizzes: s.deck.filter((x) => x.quiz).length }; });
  check(second.v === 1 && second.slides === 7 && second.quizzes === 2, 'is seven slides and two quizzes', JSON.stringify(second));
  const q1 = await answer(true, '26-hr-quiz');
  check(!!q1 && q1.opts === 3 && q1.text.length > 5, 'a slide ends in a pop quiz: a question and three answers', JSON.stringify(q1));
  check(!!q1 && q1.rightN === 1 && q1.after === q1.slides && !q1.open, 'the HR answer is the right one, and adds nothing', JSON.stringify(q1));
  const slowed = await until(() => { const g = window.__dustin, s = g.wanted.scene; return s && s.slow; }, null, 10000) && await W(() => { const w = window.__dustin.wanted, s = w.scene, was = w.dripRate(); s.slow = false; const full = w.dripRate(); s.slow = true; return { was, full }; });
  check(!!slowed && slowed.was > 0 && slowed.was < slowed.full * 0.5, 'and the drip is slower on the slide after it', JSON.stringify(slowed));
  const later = await W(() => { const w = window.__dustin.wanted, s = w.scene, at = (i) => { const k = s.slide, sl = s.slow; s.slide = i; s.slow = false; const r = w.dripRate(); s.slide = k; s.slow = sl; return r; }; return [at(0), at(1), at(5)]; });
  check(later[0] < later[1] && later[1] < later[2], 'which is faster on every slide', JSON.stringify(later));
  const q2 = await answer(false);
  check(!!q2 && q2.wrongN === 1 && q2.after === q2.slides + 1, 'a wrong answer adds a slide', JSON.stringify(q2));
  check(await until(() => !window.__dustin.wanted.busy, null, 90000), 'and it still ends');
  const sat2 = await W(() => { const g = window.__dustin; return { file: +g.save.wanted.toFixed(2), record: g.save.hr.record, today: g.save.hr.today }; });
  check(sat2.file === 3 && sat2.record === 2 && sat2.today === 2, 'the second time, two marks off the file and one off the record', JSON.stringify(sat2));
  const o1 = await mail();
  check(o1.cost.slides === 8 && o1.cost.junk === 0 && o1.inbox === o0.inbox && o1.fuse === '0.1', 'with the Out of Office sign up, sitting through it brings no email, and what he has ignored still burns', JSON.stringify([o0, o1]));
  await W(() => window.__dustin.story.clear('ooo'));
  // a meltdown in front of HR: written up
  check(await visit(0, 1, 99.4), 'HR, with his patience already gone');
  check(await until(() => window.__dustin.save.hr.writeups === 1, null, 20000), 'a meltdown in the middle of it gets him written up');
  const wu = await W(() => { const g = window.__dustin, w = g.wanted; return { file: g.save.wanted, record: g.save.hr.record, floor: w.floor, coffee: w.coffee, busy: w.busy, ach: !!g.save.achievements.writeup, melt: g.meltdown > 0, reps: w.reps.every((r) => r.gone) }; });
  check(wu.file === 5 && wu.record === 4.5 && wu.ach && wu.melt, 'the file is full, and the write-up is on the record on top of the meltdown', JSON.stringify(wu));
  check(!wu.busy && wu.reps, 'and the presentation is over', JSON.stringify(wu));
  const o2 = await mail();
  check(o2.fuse === '0.2' && o2.inbox === o1.inbox + o2.cost.junk && o2.cost.junk === 12 * o2.cost.slides, 'a write-up ends it too: whatever slides he saw cost email, and what he has ignored burns a notch', JSON.stringify(o2));
  await until(() => window.__dustin.meltdown <= 0, null, 120000);
  await W(() => { const g = window.__dustin; g.save.wanted = 1.02; g.wanted.quietT = 0; g.wanted.coolT = 999; });
  check(await until(() => window.__dustin.save.wanted === 1, null, 30000), 'one mark of it stays: the file wears off as far as the floor', await W(() => window.__dustin.save.wanted));
  await gsleep(1.5);
  const held = await W(() => { const g = window.__dustin; return { file: g.save.wanted, record: g.save.hr.record }; });
  check(held.file === 1 && held.record === 4.5, 'and no further', JSON.stringify(held));
  await W(() => { const g = window.__dustin; g.rage = 0; for (const n of g.npcs) n.cool = 999; });
  await tp(-15.7, 0.2, 4.3, 0, -0.4);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.meeting, null, 5000) && await W(() => window.__dustin.meeting.sips) === 2, 'HR has one of his coffees: two sips in the production meeting, not three', await W(() => window.__dustin.meeting && window.__dustin.meeting.sips));
  await tp(1.4, 0.2, -28.6, Math.PI);
  await until(() => !window.__dustin.meeting, null, 10000);
  // the performance review: places, called on a day that was not good
  const places = async (record, rage = 0) => {
    await until(() => window.__dustin.meltdown <= 0 && !window.__dustin.wanted.busy && window.__dustin.mode === 'play', null, 120000);
    await W(([record, rage]) => { const g = window.__dustin, h = g.save.hr; g.wanted.len = 8; g.wanted.coolT = 999; g.story.clear('review'); g.story.clear('verdict'); h.record = record; h.writeups = 0; g.save.wanted = 0; g.rage = rage; g.hooks.callPlaces(); }, [record, rage]);
  };
  // the show that follows it is not this section's business: once it has started, put it away
  const showOn = async () => {
    const ok = await until(() => window.__dustin.mode === 'show', null, 120000);
    await W(() => { const g = window.__dustin; g.show.tidy(); g.mode = 'play'; g.player.locked = false; });
    return ok;
  };
  const outcome = () => W(() => { const g = window.__dustin; return { review: g.story.get('review'), verdict: g.story.get('verdict'), tier: g.wanted.tier(), end: g.wanted.endTier(), record: g.save.hr.record, file: g.save.wanted, last: g.hooks.endingLines().join(' | ').slice(-40) }; });
  await places(1.9);
  check(await W(() => !window.__dustin.wanted.busy) && await showOn(), 'with a good record, places is places: no review');
  await places(3);
  check(await until(() => { const s = window.__dustin.wanted.scene; return s && s.review && s.phase === 'talk' && window.__dustin.areaName === "Dustin's Office"; }, null, 10000), 'with a record of two or more, HR holds a performance review first, in his office');
  const rv = await W(() => { const s = window.__dustin.wanted.scene; return { ...s.title, slides: s.deck.length, quizzes: s.deck.filter((x) => x.quiz).length, mode: window.__dustin.mode }; });
  check(rv.title === 'PERFORMANCE REVIEW' && rv.sub === 'RECORD: CONCERNING' && rv.slides === 8 && rv.quizzes === 3 && rv.mode === 'play', 'which says what band the record is in, and is the longest there is', JSON.stringify(rv));
  await gsleep(1); await shot('27-hr-review');
  for (let i = 0; i < 3; i++) await answer(true);
  check(await until(() => !!window.__dustin.story.get('review'), null, 90000), 'sitting through it ends it');
  let oc = await outcome();
  check(oc.review === 'sat' && oc.tier === 'neutral' && oc.end === 'good' && oc.record === 3 && /ending: Professional/.test(oc.last), 'nothing comes off the record, and the ending is one band better than it says', JSON.stringify(oc));
  check(await showOn(), 'and then places goes ahead');
  await W(() => window.__dustin.hooks.callPlaces());
  check(await W(() => !window.__dustin.wanted.busy) && await showOn(), 'there is one review a day: calling places again is places');
  // written up in the review: the bad ending, whatever the record said
  await places(2, 99.4);
  check(await until(() => window.__dustin.story.get('review') === 'writeup', null, 30000), 'a meltdown in the review is a write-up');
  oc = await outcome();
  check(oc.end === 'bad' && /ending: A File Of Its Own/.test(oc.last), 'and the bad ending', JSON.stringify(oc));
  check(await showOn(), 'and places goes ahead when he has woken up');
  // leaving the review: the record stands, and the ending says how he left
  await places(5.5);
  await until(() => window.__dustin.wanted.dripping, null, 10000);
  await W(() => { const g = window.__dustin; g.wanted.scene.scenario = 'swat'; });
  await gsleep(0.5);
  await tp(-14.9, 0.1, -16.4, -Math.PI / 2);
  await page.keyboard.press('KeyF');
  check(await until(() => window.__dustin.story.get('review') === 'swat', null, 40000), 'a renegade exit from the review is still an exit');
  oc = await outcome();
  check(oc.end === 'bad' && oc.tier === 'bad' && /flown out of his performance review/.test(await W(() => window.__dustin.hooks.endingLines().join(' | '))), 'the record stands, and there is a card for how he left', JSON.stringify(oc));
  check(await showOn() && await W(() => !window.__dustin.wanted.busy && !window.__dustin.hrBusy && !window.__dustin.ui._dlg), 'and nothing of it is left behind');
  await W(() => { const g = window.__dustin, f = g.save.story.flags; g.story.clear('review'); g.story.clear('verdict'); for (const k of ['imp:hrmail', 'fuse:hrmail', 'hrPass']) delete f[k]; g.wanted.newDay(); });
  check(await W(() => { const g = window.__dustin, h = g.save.hr; return g.save.wanted === 0 && h.record === 0 && h.writeups === 0 && h.today === 0 && g.wanted.floor === 0 && g.wanted.coffee === 0; }), 'a new day: a clean file, no record, no floor, and the coffee back');
  await calm();
  await page.context().close();
  await keyboardLook(browser);
}

// HR's pop quiz and the time it gives (#165). Each quiz here is on a presentation of its own, opened by hand, and
// the game is held (mode 'paused': nothing moves) while the quiz's own update is stepped from here, a tenth of a
// second at a time. Pat's question is not left to the browser's synthesizer: `wanted.quizVoice` stands in for it,
// and hands back the `end` that says she has finished it (true) or could not say it (false).
async function hrQuizTime(page, { E, until, gsleep }) {
  const W = E;
  const keep = await W(() => { const g = window.__dustin; return { hr: JSON.parse(JSON.stringify(g.save.hr)), pass: g.story.get('hrPass'), file: g.save.wanted, rage: g.rage }; });
  // a presentation of its own, and the question on its quiz slide asked. `q` (a question's text, from an earlier
  // quiz here) asks that question again. Each quiz's `end` is kept, in order, in window.__qEnd.
  const open = (q) => W((q) => {
    const g = window.__dustin, w = g.wanted;
    if (w.scene) w.end();
    window.__qEnd = window.__qEnd || [];
    window.__qs = window.__qs || {};
    w.quizVoice = ({ end }) => window.__qEnd.push(end);
    w.begin();
    g.mode = 'paused';
    const s = w.scene, k = s.deck.findIndex((x) => x.quiz);
    if (q) s.deck[k].quiz = window.__qs[q];
    window.__qs[s.deck[k].quiz.q] = s.deck[k].quiz;
    s.slide = k; s.deck[k].asked = true;
    w.ask(s.deck[k].quiz);
    return { q: s.quiz.q.q, right: s.quiz.q.right, k, end: window.__qEnd.length - 1 };
  }, q);
  const look = () => W(() => {
    const g = window.__dustin, s = g.wanted.scene, z = s && s.quiz, role = document.querySelector('#dialog .dlg-who small');
    return { open: !!z, q: z ? z.q.q : null, hold: z ? z.hold : null, t: z ? +z.t.toFixed(3) : null, role: role ? role.textContent : '', box: !!z && g.ui._dlg === z.dlg, wrong: s ? s.wrong : null, right: s ? s.right : null, deck: s ? s.deck.length : null, titles: s ? s.deck.map((x) => x.title) : [] };
  });
  // one step of the quiz's update; false once there is no quiz up to step
  const step = () => W(() => { const w = window.__dustin.wanted; if (!w.scene || !w.scene.quiz) return false; w.updateQuiz(0.1); return true; });
  const said = (k, spoken) => W(([k, spoken]) => window.__qEnd[k](spoken), [k, spoken]);
  // a tap on the answer: the box's own button (the canvas is over it while he is not in a conversation)
  const pickIt = (i) => W((i) => document.querySelectorAll('#dialog .dlg-opts button')[i].click(), i);
  const BOUND = 400; // forty seconds of the quiz's own time: a quiz still up after that has failed, not passed

  // 1. The control: no assist, the question said, and nothing pressed. The steps it takes to be scored wrong are kept.
  const c = await open();
  const c0 = await look();
  await said(c.end, true);
  let n = 0, c1 = c0;
  while (n < BOUND && (c1 = await look()).open) { await step(); n++; }
  c1 = await look();
  check(!c1.open && c1.wrong === c0.wrong + 1 && c1.right === c0.right && c1.deck === c0.deck + 1 && c1.titles[c.k + 1] === 'REMEDIAL', 'a quiz nobody answers, once she has asked it, is scored wrong and adds the remedial slide', JSON.stringify({ steps: n, before: c0, after: c1 }));

  // 2. The same question again, and she is still saying it: the same steps, and the clock does not move.
  const h = await open(c.q);
  const h0 = await look();
  let held = true, hs = null;
  for (let i = 0; i < n; i++) {
    await step();
    hs = await look();
    if (!(hs.open && hs.q === c.q && hs.t === 4 && hs.role === 'Pop quiz. 4' && hs.wrong === h0.wrong && hs.deck === h0.deck)) { held = false; break; }
  }
  check(h0.q === c.q && held, 'while HR is still asking it, the same steps leave the question up, the clock full at 4, and nothing scored', JSON.stringify({ steps: n, at: hs }));
  await said(h.end, true);
  await step();
  const h1 = await look();
  check(h1.open && h1.hold === false && h1.t < 4 && h1.wrong === h0.wrong, 'once she has finished saying it, the clock starts', JSON.stringify(h1));
  // answered while she is still asking: scored as usual. Her old "finished" then starts no other question's clock.
  const a = await open();
  const a0 = await look();
  await pickIt(a.right);
  const a1 = await look();
  check(!a1.open && a1.right === a0.right + 1 && a1.wrong === a0.wrong, 'an answer while she is still asking is taken at once, and scored', JSON.stringify([a0, a1]));
  const b = await open();
  await said(a.end, true);
  for (let i = 0; i < 3; i++) await step();
  const b1 = await look();
  check(b.end !== a.end && b1.open && b1.hold === 'speech' && b1.t === 4, 'and the end of that question, heard late, does not start the next one\'s clock', JSON.stringify(b1));
  // she could not say it (Voices not on Speech, no voice, the synthesizer gave up): a reading allowance, and then the clock
  await said(b.end, false);
  const r0 = await look();
  let r = 0, r1 = r0;
  while (r < BOUND && (r1 = await look()).open && r1.t === 4) { await step(); r++; }
  check(r0.hold === 'read' && r1.open && r1.hold === false && r1.t < 4, 'when she cannot be heard, the clock waits a while for the question to be read, and then runs', JSON.stringify({ steps: r, before: r0, after: r1 }));
  // and a synthesizer that never says it has finished is not waited on for ever
  await open();
  let s = 0, s1 = null;
  while (s < BOUND && (s1 = await look()).open && s1.t === 4) { await step(); s++; }
  check(s1 && s1.open && s1.hold === false && s1.t < 4, 'and a question whose end is never heard still gets its clock', JSON.stringify({ steps: s, at: s1 }));

  // 3. No time limit on HR quizzes, ticked in Settings
  await W(() => { const g = window.__dustin; g.ui.backTo = 'pause'; g.ui.show('settings'); document.getElementById('set-hr-untimed').click(); });
  const ticked = await W(() => ({ stored: JSON.parse(localStorage.getItem('dustinsim.settings.v1') || '{}').hrUntimed }));
  await W(() => window.__dustin.ui.show(null));
  check(ticked.stored === true, 'Settings has a box for No time limit on HR quizzes, and ticking it is kept', JSON.stringify(ticked));
  const u = await open(c.q);
  await said(u.end, true);
  await step();
  const u0 = await look();
  check(u0.open && u0.box && u0.role === 'Pop quiz.' && !/\d/.test(u0.role), 'with it, the quiz shows no countdown', JSON.stringify(u0));
  let kept = true, us = null;
  for (let i = 0; i < n * 3; i++) {
    await step();
    us = await look();
    if (!(us.open && us.q === c.q && us.wrong === u0.wrong && us.deck === u0.deck)) { kept = false; break; }
  }
  check(kept, 'and three times the steps that ran out the clock leave the same question up, with nothing scored and no slide added', JSON.stringify({ steps: n * 3, at: us }));
  await pickIt(u.right);
  const u1 = await look();
  check(!u1.open && u1.right === u0.right + 1 && u1.wrong === u0.wrong, 'answered at last, it is scored like any other answer', JSON.stringify(u1));
  // the way out still works on a quiz nobody has answered: shove the presenter
  await open();
  await W(() => { const g = window.__dustin, r = g.wanted.reps[0]; g.mode = 'play'; g.player.teleport(-14.9, 0.1, -16.4, -Math.PI / 2); g.player.pitch = 0; r.pos.set(-13.3, 0.05, -16.4); });
  await gsleep(0.3);
  await page.keyboard.press('KeyF');
  const out = await until(() => { const s = window.__dustin.wanted.scene; return !!s && s.phase !== 'talk' && !s.quiz; }, null, 8000);
  const o1 = await W(() => { const g = window.__dustin, s = g.wanted.scene; return { phase: s && s.phase, quiz: !!(s && s.quiz), box: !!g.ui._dlg }; });
  check(out && !o1.quiz && !o1.box, 'and shoving the presenter still ends the presentation, unanswered quiz and all', JSON.stringify(o1));
  // as it was: the box unticked, no stand-in for the voice, no presentation, and the HR file of this section
  await W(() => { const g = window.__dustin; g.ui.backTo = 'pause'; g.ui.show('settings'); document.getElementById('set-hr-untimed').click(); });
  await W((keep) => {
    const g = window.__dustin, w = g.wanted;
    g.ui.show(null);
    if (w.scene) w.end();
    w.quizVoice = null;
    delete window.__qEnd; delete window.__qs;
    for (const r of w.reps) if (r.rag) r.rag = null;
    g.save.hr = keep.hr; g.save.wanted = keep.file; g.rage = keep.rage;
    if (keep.pass) g.story.set('hrPass', keep.pass); else g.story.clear('hrPass');
    w.coolT = 0; w.quietT = 0;
    g.mode = 'play';
  }, keep);
  check(await W(() => JSON.parse(localStorage.getItem('dustinsim.settings.v1') || '{}').hrUntimed === false && !window.__dustin.wanted.scene), 'unticked again, and HR is gone');
}

// A browser that will not save: the first refused save is said, once, and ERASE SAVE says what its own attempt came
// to. Each page here is a browser profile of its own, so the first page's save is left alone, and a new profile
// handed the stored save stands in for a reload (see 'the pack is saved': headless Chromium's file:// storage can
// come back empty after a real one). A page's init script makes writes of the game's save throw while
// window.__refusing is set; reads still work. No pointer lock either: a lock the browser grants and then takes back
// pauses the game (src/main.js onLockLost), which would move focus to the pause screen and turn P into resume.
async function saveRefused(browser) {
  const KEY = 'dustinsim.save.v1';
  const boot = async (raw, refusing) => {
    const page = await open(browser, {
      route: async (pg) => {
        await pg.addInitScript(([KEY, raw]) => { try { if (raw && !localStorage.getItem(KEY)) localStorage.setItem(KEY, raw); } catch {} }, [KEY, raw]);
        await pg.addInitScript(([KEY, refusing]) => {
          Element.prototype.requestPointerLock = function () { return Promise.reject(new Error('no pointer here')); };
          const set = Storage.prototype.setItem, rm = Storage.prototype.removeItem;
          window.__refused = 0; window.__refusing = refusing;
          const no = (st, k) => st === localStorage && k === KEY && window.__refusing;
          Storage.prototype.setItem = function (k, v) { if (no(this, k)) { window.__refused++; throw new DOMException('refused by the smoke run', 'QuotaExceededError'); } return set.call(this, k, v); };
          Storage.prototype.removeItem = function (k) { if (no(this, k)) { window.__refused++; throw new DOMException('refused by the smoke run', 'QuotaExceededError'); } return rm.call(this, k); };
        }, [KEY, refusing]);
      },
    });
    current = page;
    const k = kit(page);
    await page.click('#btn-start');
    await k.until(() => window.__dustin.mode === 'play');
    // nobody comes over to talk, and a moment of play goes by: P is not heard in the first 300 ms after a change of mode
    await k.calm();
    await k.gsleep(0.8);
    return { page, ...k };
  };
  const stored = (page) => page.evaluate((KEY) => localStorage.getItem(KEY), KEY);
  const listed = (E) => E(() => { const l = window.__dustin.hooks.taskList(), d = (id) => { const t = l.find((x) => x.id === id); return t ? !!t.done : null; }; return { coffee: d('coffee'), wrench: d('wrench'), gaff: d('gaff'), tasks: Object.keys(window.__dustin.save.tasks).join(' ') }; });
  // the way a player gets there: pause, SETTINGS, ERASE SAVE twice
  const erase = async ({ page, E, until }) => {
    await page.keyboard.press('KeyP');
    const paused = await until(() => window.__dustin.mode === 'paused' && !document.getElementById('screen-pause').hidden, null, 5000);
    check(paused, 'P pauses, to get to ERASE SAVE', await E(() => window.__dustin.mode));
    if (!paused) return;
    await page.click('#btn-pause-settings'); await page.click('#btn-reset'); await page.click('#btn-reset');
  };
  const close = (page) => page.context().close().catch(() => {});

  let p = await boot(null, false);
  let raw;
  try {
    await p.E(() => window.__dustin.hooks.job('coffee'));
    check(await p.until((KEY) => !!window.__dustin.save.tasks.coffee && !!JSON.parse(localStorage.getItem(KEY) || '{}').tasks?.coffee, KEY, 10000), 'with saving working, a morning job is saved');
    raw = await stored(p.page);
  } finally { await close(p.page); }

  p = await boot(raw, false);
  try {
    const { E, until } = p;
    let l = await listed(E);
    check(l.coffee === true && l.wrench === false, 'and is still done when the game is loaded again', JSON.stringify(l));
    // what the player is told from here on, recorded before the browser starts refusing
    await E(() => {
      window.__said = [];
      const rec = (el, as) => new MutationObserver(() => { const t = el.textContent.trim(); if (t) window.__said.push(as + ': ' + t); }).observe(el, { childList: true, characterData: true, subtree: true });
      rec(document.getElementById('announce'), 'announce'); rec(document.getElementById('reset-status'), 'status'); rec(document.getElementById('btn-reset'), 'button');
      new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) window.__said.push('toast: ' + n.textContent); }).observe(document.getElementById('toasts'), { childList: true });
      window.__refusing = true;
    });
    const warnings = () => E(() => window.__said.filter((x) => /^(toast|announce): Not saved/i.test(x)));
    await E(() => { window.__r0 = window.__refused; window.__dustin.hooks.job('wrench'); });
    // aloud: the notice lands in #toasts, a polite live log, and only there (no second announcer reads it again)
    check(await until(() => { const t = document.getElementById('toasts'); return !!window.__dustin.save.tasks.wrench && window.__refused > window.__r0 && window.__said.some((x) => /^toast: NOT SAVED/.test(x)) && t.getAttribute('role') === 'log' && t.getAttribute('aria-live') === 'polite'; }, null, 10000), 'when the browser refuses a save, the job still counts and the player is told, aloud as well', JSON.stringify(await E(() => window.__said)));
    // nothing it shows can be focused, and no screen comes up over the game
    check(await E(() => !['toasts', 'announce'].some((id) => document.getElementById(id).contains(document.activeElement)) && !document.querySelector('.screen:not([hidden])') && window.__dustin.mode === 'play'), 'without taking focus or stopping play', await E(() => `${window.__dustin.mode}, focus on ${document.activeElement && (document.activeElement.id || document.activeElement.tagName)}`));
    await E(() => { window.__r0 = window.__refused; window.__dustin.hooks.job('gaff'); });
    check(await until(() => !!window.__dustin.save.tasks.gaff && window.__refused > window.__r0, null, 10000), 'the next job counts too, and its save is refused as well');
    const w = await warnings();
    check(w.filter((x) => x.startsWith('toast')).length === 1 && w.filter((x) => x.startsWith('announce')).length === 0, 'and the warning is not given again (nor read out twice)', JSON.stringify(w));
    await erase(p);
    check(await until(() => /nothing was erased/i.test(document.getElementById('reset-status').textContent), null, 10000), 'an erase the browser refuses says so', await E(() => document.getElementById('reset-status').textContent));
    const said = await E(() => window.__said);
    check(!said.includes('button: ERASED') && said.includes('button: NOT ERASED'), 'and never says ERASED', JSON.stringify(said));
    l = await listed(E);
    check(l.coffee && l.wrench && l.gaff, 'and this session keeps what it had', JSON.stringify(l));
    raw = await stored(p.page);
  } finally { await close(p.page); }

  // loaded again, with the browser still refusing: what was stored is what comes back
  p = await boot(raw, true);
  try {
    const { E, until } = p;
    const l = await listed(E);
    check(l.coffee === true && l.wrench === false && l.gaff === false, 'loaded again: the job that was saved, and neither that was not', JSON.stringify(l));
    await E(() => { window.__refusing = false; });
    // an erase that works reloads the game: the world is built once, from the fresh save, to the title (#166, #252)
    await erase(p);
    check(await until(() => !!window.__dustin && window.__dustin.mode === 'title' && !document.querySelector('#screen-title').hidden, null, 60000), 'with saving working again, an erase reloads the game, to the title', await E(() => (window.__dustin && window.__dustin.mode) || 'none'));
    raw = await stored(p.page);
  } finally { await close(p.page); }

  p = await boot(raw, false);
  try {
    const l = await listed(p.E);
    check(l.tasks === '' && l.coffee === false, 'and loaded again, the save is empty', JSON.stringify(l));
  } finally { await close(p.page); }
}

// No time limit on HR quizzes is a setting: off for a player whose settings are from before it, kept across a
// reload and New Game+, and nothing else in the save is touched by it. New profiles stand in for reloads
// (see 'the pack is saved'); the save is one of this check's own.
async function hrUntimedKept(browser) {
  const OLD = { llmMode: 'off', volume: 0.5, music: 0.4, tts: true, sens: 1.2, invertY: false, hires: false }; // from before the box (and before Voices)
  const SAVE = { score: 4321, endings: 1, stats: { smokeKept: 7 }, hr: { visits: 3, sat: 1, escaped: 0, seen: {}, record: 0, writeups: 0, today: 2 } };
  const withSave = (page) => page.addInitScript((s) => { try { if (!localStorage.getItem('__saved')) { localStorage.setItem('dustinsim.save.v1', JSON.stringify(s)); localStorage.setItem('__saved', '1'); } } catch {} }, SAVE);
  const state = (page) => page.evaluate(() => { const g = window.__dustin, raw = localStorage.getItem('dustinsim.settings.v1'); return { box: document.getElementById('set-hr-untimed').checked, stored: raw ? JSON.parse(raw) : {}, score: g.save.score, endings: g.save.endings, kept: g.save.stats.smokeKept, today: g.save.hr.today, tasks: Object.keys(g.save.tasks).length }; });
  let stored = null;
  let page = await open(browser, { route: withSave }, OLD);
  try {
    let s = await state(page);
    check(!s.box && s.stored.hrUntimed === undefined && s.score === 4321 && s.kept === 7, 'settings from before No time limit on HR quizzes load with it off, and the save as it was', JSON.stringify(s));
    await page.click('#btn-settings');
    await page.click('#set-hr-untimed');
    await page.click('#screen-settings .back');
    s = await state(page);
    check(s.stored.hrUntimed === true && s.stored.volume === 0.5 && s.stored.sens === 1.2 && s.score === 4321 && s.kept === 7, 'ticking it stores it, and changes no other setting and nothing in the save', JSON.stringify(s));
    stored = s.stored;
  } finally { await page.context().close().catch(() => {}); }
  page = await open(browser, { route: withSave }, stored);
  try {
    const { E, until } = kit(page);
    let s = await state(page);
    check(s.box && s.score === 4321, 'loaded again, it is still ticked', JSON.stringify(s));
    await page.click('#btn-start');
    await until(() => window.__dustin.mode === 'play');
    await E(() => window.__dustin.hooks.newGamePlus());
    s = await state(page);
    check(s.box && s.stored.hrUntimed === true && s.endings === 2 && s.today === 0 && s.tasks === 0 && s.kept === 7, 'and after New Game+, which starts the day again as it always has, it is still on', JSON.stringify(s));
  } finally { await page.context().close().catch(() => {}); }
}

// A player with a keyboard and nothing else: started with Enter, and no pointer lock, so the view turns only by the
// look keys (J L turn, I K look up and down). A browser context of its own, so the click-to-start pointer-lock check
// and the first page's save are left as they were. Letting go of a lock the browser granted pauses the game and the
// next key press would take it again, so this page's browser does not hand one over at all.
async function keyboardLook(browser) {
  section('keyboard look');
  const noLock = (page) => page.addInitScript(() => { Element.prototype.requestPointerLock = function () { return Promise.reject(new Error('no pointer here')); }; });
  const page = await open(browser, { route: noLock });
  try {
    const { E, until, gsleep, calm, tp } = kit(page);
    await page.focus('#btn-start');
    await page.keyboard.press('Enter');
    check(await until(() => window.__dustin.mode === 'play'), 'Enter on START starts the day, keyboard alone');
    await pace(E);
    await calm();
    check(await E(() => !document.pointerLockElement && !window.__dustin.player.input.locked && window.__dustin.mode === 'play'), 'and plays on with no pointer lock');
    const view = () => E(() => { const p = window.__dustin.player; return { yaw: p.yaw, pitch: p.pitch, x: p.pos.x, z: p.pos.z }; });

    // the arrows still walk: sideways, without turning him
    await tp(0, 1.1, -10.5, Math.PI);
    let v0 = await view();
    await page.keyboard.down('ArrowRight');
    const strafed = await until((x) => Math.abs(window.__dustin.player.pos.x - x) > 0.5, v0.x, 20000);
    await page.keyboard.up('ArrowRight');
    let v1 = await view();
    check(strafed && Math.abs(v1.yaw - v0.yaw) < 1e-6, 'the right arrow walks sideways and does not turn the view', `moved ${(v1.x - v0.x).toFixed(2)}, turned ${(v1.yaw - v0.yaw).toFixed(3)}`);

    // a sandbag on the stage floor behind him, at rest within reach, and nothing else to pick up or talk to near him
    // (a chair someone knocked over, or a stagehand wandering past, would take the prompt from it)
    await tp(0, 1.1, -10.5, Math.PI);
    await E(() => {
      const g = window.__dustin, far = (x, z) => Math.hypot(x, z + 10.5) > 6;
      // Kyle follows Dustin about: everybody nearby goes off and stays there (this page is closed after this section)
      for (const n of g.npcs) if (!far(n.pos.x, n.pos.z)) { n.pos.set(30 + Math.random() * 4, n.pos.y, -38); n.state = 'scripted'; }
      for (const n of g.dogs.list) if (!far(n.pos.x, n.pos.z)) n.pos.set(30 + Math.random() * 4, n.pos.y, -38);
      g.props.list.forEach((p, i) => { const t = p.body.translation(); if (!p.held && !far(t.x, t.z)) { p.body.setTranslation({ x: 30 + (i % 5), y: 1, z: -34 - Math.floor(i / 5) }, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); } });
      g.props.spawn('sandbag', 0, 1.6, -11.6, { id: 'kbd-sandbag' });
    });
    check(await until(() => { const b = window.__dustin.props.list.find((x) => x.id === 'kbd-sandbag').body, l = b.linvel(); return Math.hypot(l.x, l.y, l.z) < 0.02 && b.translation().y < window.__dustin.player.pos.y + 1.2; }, null, 20000), 'a sandbag comes to rest behind him, below his eyes');
    check(await E(() => !/sandbag/.test(document.querySelector('#prompt').textContent)), 'with his back to it, nothing offers to pick it up');

    // J turns him round on the spot
    v0 = await view();
    await page.keyboard.down('KeyJ');
    const turned = await until((y0) => window.__dustin.player.yaw - y0 >= Math.PI - 0.08, v0.yaw, 30000);
    await page.keyboard.up('KeyJ');
    v1 = await view();
    check(turned && Math.abs(v1.yaw - v0.yaw - Math.PI) < 0.4 && Math.hypot(v1.x - v0.x, v1.z - v0.z) < 0.3, 'holding J turns him half way round, in place', `turned ${(v1.yaw - v0.yaw).toFixed(2)}, moved ${Math.hypot(v1.x - v0.x, v1.z - v0.z).toFixed(2)}`);

    // K looks down until the prompt offers the sandbag
    await page.keyboard.down('KeyK');
    const offered = await until(() => window.__dustin.player.pitch < 0 && /Pick up sandbag/.test(document.querySelector('#prompt').textContent), null, 30000);
    await page.keyboard.up('KeyK');
    v1 = await view();
    check(offered && v1.pitch < v0.pitch, 'holding K looks down until the prompt offers to pick it up', `pitch ${v1.pitch.toFixed(2)}, prompt "${await E(() => document.querySelector('#prompt').textContent)}", ${await E(() => { const g = window.__dustin, t = g.props.list.find((x) => x.id === 'kbd-sandbag').body.translation(), p = g.player.pos; return `sandbag ${(t.x - p.x).toFixed(2)}, ${(t.y - p.y).toFixed(2)}, ${(t.z - p.z).toFixed(2)} from him`; })}`);
    check(await until(() => /Pick up sandbag/.test(document.querySelector('#prompt').textContent), null, 5000), 'and the offer holds once the key is let go');
    await page.keyboard.press('KeyE');
    check(await until(() => { const h = window.__dustin.player.held; return !!h && h.id === 'kbd-sandbag'; }, null, 5000), 'E picks up that sandbag');

    // I looks up again
    v0 = await view();
    await page.keyboard.down('KeyI');
    const up = await until((p0) => window.__dustin.player.pitch > p0 + 0.3, v0.pitch, 20000);
    await page.keyboard.up('KeyI');
    check(up, 'holding I looks up');

    // a held key turns as far in the same game time at 30 updates a second as at 60
    const rate = await E(() => {
      const p = window.__dustin.player, inp = p.input, d = inp.down, keep = [p.yaw, p.pitch, inp.lookX, inp.lookY];
      const run = (hz) => {
        p.yaw = 0; p.pitch = 0; inp.lookX = inp.lookY = 0;
        d.turnR = d.lookU = true;
        for (let i = 0; i < hz / 2; i++) p.look(1 / hz);
        d.turnR = d.lookU = false;
        return [p.yaw, p.pitch];
      };
      const r = [run(30), run(60)];
      [p.yaw, p.pitch, inp.lookX, inp.lookY] = keep;
      return r;
    });
    const [a, b] = rate;
    check(a[0] < -0.5 && a[1] > 0.3 && a[1] < 1.4 && Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9, 'half a second of L and I turns the same at 30 and at 60 updates a second', JSON.stringify(rate.map((x) => x.map((n) => n.toFixed(4)))));
    await gsleep(0.1);
  } finally {
    await page.context().close().catch(() => {});
  }
  await comfort(browser);
}

// Reduce flashing and Reduce motion (Settings). Each case gets a browser context of its own, with the system's
// reduced-motion preference set before the page loads, and closes it however it ends: nothing here (an opt-out,
// held rage, a meltdown, an emulated preference) reaches another section's game.
async function comfort(browser) {
  section('reduced flashing and motion');
  const OLD = { llmMode: 'off', volume: 0.5, music: 0.4, tts: true, sens: 1.2, invertY: false, hires: false }; // settings from before these two existed
  const device = (os) => ({ viewport: { width: 800, height: 500 }, deviceScaleFactor: Number(process.env.DSF || 1), reducedMotion: os ? 'reduce' : 'no-preference' });
  const withPage = async (os, settings, fn) => {
    const page = await open(browser, { device: device(os) }, settings);
    try { return await fn(page, kit(page)); } finally { await page.context().close().catch(() => {}); }
  };
  const state = (page) => page.evaluate(() => {
    const g = window.__dustin, raw = localStorage.getItem('dustinsim.settings.v1');
    return { boxes: [document.getElementById('set-reduce-flash').checked, document.getElementById('set-reduce-motion').checked], on: [g.reduce.flash, g.reduce.motion], cls: document.documentElement.classList.contains('reduce-flash'), stored: raw ? JSON.parse(raw) : {} };
  });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // 1. Defaults and persistence
  let stored = null;
  await withPage(true, OLD, async (page, { until }) => {
    let s = await state(page);
    check(same(s.boxes, [true, true]) && same(s.on, [true, true]) && s.cls, 'with no choice made, both boxes follow a system that asks for reduced motion', JSON.stringify(s));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    check(await until(() => { const g = window.__dustin; return !g.reduce.flash && !g.reduce.motion && !document.getElementById('set-reduce-flash').checked && !document.getElementById('set-reduce-motion').checked; }, null, 10000), 'and follow it when it changes', JSON.stringify(await state(page)));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await until(() => window.__dustin.reduce.flash && window.__dustin.reduce.motion, null, 10000);
    await page.click('#btn-settings');
    s = await state(page);
    check(!has(s.stored, 'reduceFlash') && !has(s.stored, 'reduceMotion'), 'opening Settings stores no choice', JSON.stringify(s.stored));
    await page.click('#set-reduce-flash');
    check(await until(() => { const r = JSON.parse(localStorage.getItem('dustinsim.settings.v1') || '{}'); return r.reduceFlash === false; }, null, 10000), 'unticking Reduce flashing stores false');
    // an unrelated edit or two: the untouched preference stays unset, everything else stays as it was
    await page.fill('#set-key', '');
    await page.dispatchEvent('#set-key', 'change');
    await page.evaluate(() => { const v = document.getElementById('set-volume'); v.value = '0.35'; v.dispatchEvent(new Event('input')); });
    s = await state(page);
    check(s.stored.reduceFlash === false && !has(s.stored, 'reduceMotion') && s.stored.volume === 0.35 && s.stored.sens === 1.2 && s.stored.music === 0.4 && s.stored.llmMode === 'off', 'other edits keep the untouched one unset, and the rest of the settings', JSON.stringify(s.stored));
    check(same(s.on, [false, true]) && !s.cls, 'the choice applies at once: flashing back to normal, motion still reduced', JSON.stringify(s));
    stored = s.stored;
    await page.click('#screen-settings .back');
  });
  // a reload, as a new profile handed the stored settings (see 'the pack is saved' for why not a reload)
  await withPage(true, stored, async (page, { until }) => {
    let s = await state(page);
    check(same(s.boxes, [false, true]) && same(s.on, [false, true]), 'loaded again, the unticked box stays off and the other still follows the system', JSON.stringify(s));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    check(await until(() => !window.__dustin.reduce.motion && !document.getElementById('set-reduce-motion').checked, null, 10000), 'which it does when the system changes', JSON.stringify(await state(page)));
    s = await state(page);
    check(same(s.on, [false, false]) && s.boxes[0] === false && !has(s.stored, 'reduceMotion'), 'while the stored choice holds', JSON.stringify(s));
  });
  // the other way round: on a system with no preference, tick Reduce motion
  await withPage(false, OLD, async (page, { until }) => {
    let s = await state(page);
    check(same(s.boxes, [false, false]) && same(s.on, [false, false]) && !s.cls, 'with no system preference, both start off', JSON.stringify(s));
    await page.click('#btn-settings');
    await page.click('#set-reduce-motion');
    check(await until(() => JSON.parse(localStorage.getItem('dustinsim.settings.v1') || '{}').reduceMotion === true, null, 10000), 'ticking Reduce motion stores true');
    s = await state(page);
    check(!has(s.stored, 'reduceFlash') && same(s.on, [false, true]), 'and only that', JSON.stringify(s));
    stored = s.stored;
  });
  await withPage(false, stored, async (page, { E, until }) => {
    let s = await state(page);
    check(same(s.boxes, [false, true]) && same(s.on, [false, true]), 'loaded again, Reduce motion is still ticked', JSON.stringify(s));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    check(await until(() => window.__dustin.reduce.flash && document.getElementById('set-reduce-flash').checked && window.__dustin.reduce.motion, null, 10000), 'and Reduce flashing, never chosen, follows the system', JSON.stringify(await state(page)));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await until(() => !window.__dustin.reduce.flash, null, 10000);
    // New Game+: the curtain call, and the button that starts the next day
    await page.click('#btn-start');
    await until(() => window.__dustin.mode === 'play');
    const before = await E(() => window.__dustin.save.endings || 0);
    await E(() => window.__dustin.hooks.ending());
    await until(() => window.__dustin.mode === 'ending', null, 20000);
    await E(() => { window.__dustin.narrator.tonight = true; document.getElementById('btn-ending').click(); });
    check(await until((n) => { const g = window.__dustin; return g.mode === 'play' && g.save.endings === n + 1 && Object.keys(g.save.tasks).length === 0; }, before, 30000), 'New Game+ starts the next day as it always has', await E(() => window.__dustin.mode));
    s = await state(page);
    check(s.stored.reduceMotion === true && !has(s.stored, 'reduceFlash') && same(s.on, [false, true]), 'and the choice carries over to it', JSON.stringify(s));
  });

  // 2-5. What is drawn: a record, made as each frame is drawn, of what the picture and the view actually got
  const STEADY = 0x2a2731;
  const play = async (os, choice, want) => withPage(os, { ...OLD, ...choice }, async (page, k) => {
    const { E, until, walkUntil, calm, tp, stats } = k;
    const tag = `${os ? 'system reduce' : 'no system preference'}, ${JSON.stringify(choice)}`;
    await begin(page, k);
    check(await E((w) => { const r = window.__dustin.reduce; return r.flash === w.flash && r.motion === w.motion; }, want), `${tag}: in effect, flashing ${want.flash ? 'reduced' : 'normal'} and motion ${want.motion ? 'reduced' : 'normal'}`);
    await E(() => {
      const g = window.__dustin, orig = g.gfx.render.bind(g.gfx), label = document.getElementById('meter-label');
      g.gfx.render = (t) => {
        orig(t);
        const r = g.__rec;
        if (!r || r.length > 30000) return;
        const u = g.gfx.post.uniforms, sh = g.player.shake || {}, sc = g.gfx.scene;
        r.push({ melt: g.meltdown, tick: g.meltTick, white: g.flashOut > 0, black: g.blackOut > 0, glitch: u.uGlitch.value, flash: u.uFlash.value, dark: u.uDark.value, bonk: u.uBonk.value, rawBonk: g.gfx.fx.bonk, pulse: u.uPulse.value, blur: u.uRage.value, rage: g.rage, bob: sh.bob, roll: sh.roll, lift: sh.lift, hs: sh.hs, third: sh.third, grounded: g.player.grounded, bg: sc.background.getHex(), fog: sc.fog.color.getHex(), sky: g.gfx.sky.material.color.getHex(), rag: g.npcs.filter((n) => n.rag).length, hud: g.meltdown > 0 && !g.__hud ? (g.__hud = getComputedStyle(label).animationName) : '' });
      };
      window.__arm = () => { g.__rec = []; g.__hud = ''; };
    });
    const rec = () => E(() => window.__dustin.__rec);

    // walking with high rage: no bob, no tremble, a steady blur
    await tp(1.4, 0.2, -28.6, Math.PI, 0);
    await E(() => { const g = window.__dustin; g.__hold = setInterval(() => { g.rage = 80; }, 50); window.__arm(); });
    await walkUntil(['KeyW'], () => { const p = window.__dustin.player.pos; return p.y > 0.95 && p.z > -19.5; }, 60000);
    const walked = (f) => !f.third && f.grounded && f.hs > 1 && f.rage > 55;
    check(await until(() => window.__dustin.__rec.filter((f) => !f.third && f.grounded && f.hs > 1 && f.rage > 55 && f.blur > 0.3).length >= 5, null, 30000), `${tag}: walking at high rage is seen being drawn`);
    let r = await rec();
    await E(() => clearInterval(window.__dustin.__hold));
    const w = r.filter(walked), b = r.filter((f) => f.blur > 0.3), pulses = b.map((f) => f.pulse);
    const spread = pulses.length ? Math.max(...pulses) - Math.min(...pulses) : 0;
    const moved = w.filter((f) => f.bob !== 0 || f.roll !== 0 || f.lift !== 0).length;
    if (want.motion) {
      check(w.length && moved === 0, `${tag}: walking at high rage adds no bob, roll or tremble to the view`, `${moved} of ${w.length} frames`);
      check(b.length && pulses.every((p) => p === 1), `${tag}: the rage blur holds steady`, `pulse ${Math.min(...pulses)}..${Math.max(...pulses)}`);
    } else {
      check(w.some((f) => Math.abs(f.bob) > 1e-4) && w.some((f) => f.roll !== 0 && f.lift !== 0), `${tag}: walking at high rage bobs and trembles as it always has`, `${moved} of ${w.length} frames`);
      check(spread > 0.01, `${tag}: and the rage blur throbs`, spread.toFixed(3));
    }

    // the office door
    await calm();
    await tp(-16.4, 0.2, -12.4, 0);
    const s0 = await stats();
    await E(() => window.__arm());
    await walkUntil(['KeyW'], () => window.__dustin.player.pos.z < -15);
    check(await until((n) => (window.__dustin.save.stats.bonks || 0) === n + 1, s0.bonks || 0, 10000), `${tag}: walking through the office door bonks him once`);
    r = await rec();
    const raw = Math.max(0, ...r.map((f) => f.rawBonk)), drawn = Math.max(0, ...r.map((f) => f.bonk));
    if (want.motion) check(raw > 0.5 && drawn === 0, `${tag}: the bonk counts, but the picture does not wobble`, `bonk ${raw.toFixed(2)}, drawn ${drawn}`);
    else check(drawn > 0.5, `${tag}: the bonk wobbles the picture`, `drawn ${drawn.toFixed(2)}`);

    // the meltdown, through the real trigger: a full meter
    await calm();
    await tp(0, 1.1, -9.5, Math.PI);
    const m0 = (await stats()).meltdowns || 0;
    await E(() => { window.__toasts = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) window.__toasts.push(n.textContent); }).observe(document.querySelector('#toasts'), { childList: true }); window.__arm(); window.__dustin.rage = 100; });
    check(await until(() => window.__dustin.meltdown > 0, null, 10000), `${tag}: a full meter starts a meltdown`);
    // done when this one has been seen through: its chaos, its last second and a half, and the wake-up faded out
    const seen = await until(() => {
      const r = window.__dustin.__rec, i = r.findIndex((f) => f.melt > 0), j = r.findIndex((f, n) => n > i && f.melt <= 0);
      return i >= 0 && j > 0 && r.some((f) => f.melt > 0 && f.melt < 1.6) && r.slice(j).some((f) => !f.white && !f.black);
    }, null, 240000);
    check(seen, `${tag}: the meltdown is seen through to the wake-up`);
    r = await rec();
    const i0 = r.findIndex((f) => f.melt > 0), j0 = r.findIndex((f, n) => n > i0 && f.melt <= 0);
    const active = r.slice(i0, j0), ramp = active.filter((f) => f.melt < 1.6), after = r.slice(j0);
    const ticks = active.filter((f, n) => n > 0 && f.melt > 1.6 && f.tick > active[n - 1].tick).length;
    const m = await E(() => ({ stat: window.__dustin.save.stats.meltdowns || 0, toast: window.__toasts.some((t) => /STUPIDITY OVERFLOW/.test(t)), mode: window.__dustin.mode, melt: window.__dustin.meltdown, rage: window.__dustin.rage }));
    check(m.stat === m0 + 1 && m.toast && m.mode === 'play' && m.melt <= 0 && m.rage < 30, `${tag}: it counts once, says STUPIDITY OVERFLOW, and he wakes up`, JSON.stringify(m));
    check(active.length > 0 && ticks >= 1 && Math.max(...active.map((f) => f.rag)) > 0 && ramp.length > 0, `${tag}: with its chaos ticks, people thrown about and a last second and a half`, `${active.length} frames, ${ticks} ticks, ${ramp.length} in the ramp`);
    const hud = (active.find((f) => f.hud) || {}).hud;
    check(hud === want.hud, `${tag}: the meltdown HUD ${want.hud === 'none' ? 'is still' : 'jitters'}`, hud);
    if (want.flash) {
      check(active.every((f) => f.glitch === 0 && f.flash === 0), `${tag}: no tearing, inversion or white while it lasts`, `glitch ${Math.max(...active.map((f) => f.glitch))}, white ${Math.max(...active.map((f) => f.flash))}`);
      check(active.every((f) => f.bg === STEADY && f.fog === STEADY && f.sky === STEADY), `${tag}: one steady dim sky and fog, across every chaos tick`, [...new Set(active.map((f) => f.bg.toString(16)))].join(' '));
      check(Math.max(...ramp.map((f) => f.dark)) > 0.5 && ramp.every((f, n) => n === 0 || f.dark >= ramp[n - 1].dark), `${tag}: the last second and a half fades to black`, `to ${Math.max(...ramp.map((f) => f.dark)).toFixed(2)}`);
      check(after.every((f) => f.flash === 0 && f.glitch === 0) && after[after.length - 1].dark === 0 && after.every((f) => f.sky === 0xffffff && f.bg !== STEADY), `${tag}: he wakes out of black, not white, to the sky as it was`, `last dark ${after[after.length - 1].dark}`);
    } else {
      check(active.some((f) => f.glitch === 1) && Math.max(...ramp.map((f) => f.flash)) > 0.5 && active.every((f) => f.dark === 0), `${tag}: the meltdown tears and goes white as it always has`, `glitch ${Math.max(...active.map((f) => f.glitch))}, white ${Math.max(...ramp.map((f) => f.flash)).toFixed(2)}`);
      check(after.some((f) => f.flash > 0) && after.every((f) => f.glitch === 0 && f.sky === 0xffffff), `${tag}: and he wakes out of white`);
    }
  });
  // both explicitly off on a system that asks for reduced motion: today's picture, and today's CSS rule
  await play(true, { reduceFlash: false, reduceMotion: false }, { flash: false, motion: false, hud: 'none' });
  await play(false, { reduceFlash: false, reduceMotion: true }, { flash: false, motion: true, hud: 'jit' });
  await play(false, { reduceFlash: true, reduceMotion: false }, { flash: true, motion: false, hud: 'none' });
  await audioSettings(browser);
}

// Effects and Voices (Settings): an effects level of its own, and voices as Speech, Mumble or Silent. Pages of their
// own, each with its own storage, so the first page's save, its one-time bonk and the groups after it are left as they
// were. Speech is a stand-in synthesizer that records what it is handed: headless Chromium has no voices to speak with.
async function audioSettings(browser) {
  section('effects and voices');
  const BASE = { llmMode: 'off', volume: 0.5, music: 0.4, sens: 1.2, invertY: false, hires: false };
  const SAVE = { score: 4321, endings: 1, stats: { smokeKept: 7 }, hr: { visits: 3, sat: 1, escaped: 0, seen: {}, record: 0, writeups: 0, today: 2 } };
  const speech = (page) => page.addInitScript(() => {
    const said = (window.__speech = []);
    window.__cancels = 0;
    class Utterance {
      constructor(text) { this.text = text; this.ls = {}; }
      addEventListener(k, f) { (this.ls[k] = this.ls[k] || []).push(f); }
    }
    const fire = (u, k) => { if (u['on' + k]) u['on' + k](); for (const f of u.ls[k] || []) f(); };
    const synth = { pending: false, speaking: false, getVoices: () => [{ name: 'smoke', lang: 'en-US' }], addEventListener() {}, cancel() { window.__cancels++; }, speak(u) { said.push(u.text); setTimeout(() => { fire(u, 'start'); fire(u, 'end'); }, 0); } };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = Utterance;
  });
  const withSave = (page) => page.addInitScript((s) => { try { if (!localStorage.getItem('__saved')) { localStorage.setItem('dustinsim.save.v1', JSON.stringify(s)); localStorage.setItem('__saved', '1'); } } catch {} }, SAVE);
  const withPage = async (settings, route, fn) => {
    const page = await open(browser, { route }, settings);
    try { return await fn(page, kit(page)); } finally { await page.context().close().catch(() => {}); }
  };
  const state = (page) => page.evaluate(() => {
    const g = window.__dustin, s = g.sound, raw = localStorage.getItem('dustinsim.settings.v1');
    return { voices: document.getElementById('set-voices').value, effects: Number(document.getElementById('set-effects').value), stored: raw ? JSON.parse(raw) : {}, gain: s.sfxGain ? s.sfxGain.gain.value : null, master: s.master ? s.master.gain.value : null, music: s.musicGain ? s.musicGain.gain.value : null, score: g.save.score, endings: g.save.endings, kept: g.save.stats.smokeKept, tasks: Object.keys(g.save.tasks).length };
  });
  const near = (a, b) => typeof a === 'number' && Math.abs(a - b) < 1e-4;
  const slide = (page, v) => page.evaluate((v) => { const el = document.getElementById('set-effects'); el.value = String(v); el.dispatchEvent(new Event('input')); }, v);
  // Settings from the pause screen and back into the day
  // (P is not heard in the first 300 ms after a change of mode, as just after RESUME: pressed again until it is)
  const fromPause = async (page, { until }, fn) => {
    let paused = false;
    for (let i = 0; i < 5 && !paused; i++) {
      await page.keyboard.press('KeyP');
      paused = await until(() => window.__dustin.mode === 'paused' && !document.getElementById('screen-pause').hidden, null, 3000);
    }
    check(paused, 'P pauses, to get to Settings', await page.evaluate(() => window.__dustin.mode));
    await page.click('#btn-pause-settings');
    await fn();
    await page.click('#screen-settings .back');
    await page.click('#btn-resume');
    await until(() => window.__dustin.mode === 'play', null, 10000);
  };

  // Effects: minimum chosen on the title, then a quieter level and the top from the pause screen
  await withPage(BASE, null, async (page, k) => {
    const { until } = k;
    let s = await state(page);
    check(s.effects === 1 && s.voices === 'speech', 'a player with no Effects or Voices yet starts at the top of Effects, and with Speech', JSON.stringify(s));
    await page.click('#btn-settings');
    await slide(page, 0);
    await page.click('#screen-settings .back');
    await begin(page, k);
    check(await until(() => { const s = window.__dustin.sound; return !!s.sfxGain && s.sfxGain.gain.value === 0; }, null, 10000), 'Effects at the bottom: once the day starts, the effects gain is there and is 0', JSON.stringify(await state(page)));
    s = await state(page);
    check(near(s.master, 0.5) && near(s.music, 0.2) && s.stored.effects === 0 && s.stored.volume === 0.5 && s.stored.music === 0.4, 'and volume and music are as they were', JSON.stringify(s));
    await fromPause(page, k, () => slide(page, 0.5));
    s = await state(page);
    check(near(s.gain, 0.45) && near(s.master, 0.5) && near(s.music, 0.2) && s.stored.effects === 0.5, 'halfway, the effects are quieter but there', JSON.stringify(s));
    await fromPause(page, k, () => slide(page, 1));
    s = await state(page);
    check(near(s.gain, 0.9) && s.stored.effects === 1, 'and at the top, the mix is as it always was', JSON.stringify(s));
  });

  // Voices: one line of Kyle's, and his answer, with each choice
  await withPage(BASE, speech, async (page, k) => {
    const { E, until, calm, talkTo } = k;
    await begin(page, k);
    await calm();
    await E(() => {
      const g = window.__dustin, v = g.voice, m = v.mumble.bind(v), b = g.sound.tone.bind(g.sound);
      window.__mumbles = [];
      window.__tones = 0;
      v.mumble = (t, p, r) => { window.__mumbles.push(t); return m(t, p, r); };
      g.sound.tone = (o) => { if (!o.dest) window.__tones++; return b(o); };
      g.actT = 1e6; g.story.setAct(1); // an ordinary chat with Kyle, as in 'dialogue'
    });
    const heard = (t) => E((t) => { const c = t.replace(/[\[\]*_]/g, ''); return { speech: window.__speech.filter((x) => x === c).length, mumbles: window.__mumbles.filter((x) => x === t).length }; }, t);
    const chat = async (choice) => {
      await fromPause(page, k, () => page.selectOption('#set-voices', choice));
      check(await E((c) => JSON.parse(localStorage.getItem('dustinsim.settings.v1')).voices === c, choice), `Voices: ${choice} is stored`);
      // a line of his own from here on, said under this choice: one he said before it would only be shown again (src/game/dialogue.js openReply)
      await E(() => { const n = window.__dustin.npcs.find((x) => x.id === 'kyle'); n.lineAt = -99; n.talkT = 0; window.__speech.length = 0; window.__mumbles.length = 0; });
      const opened = await talkTo('kyle');
      const said = await E(() => (window.__dustin.npcs.find((x) => x.id === 'kyle').lastLine || {}).t || '');
      const shown = await until((t) => document.getElementById('subs').textContent.includes(t), said, 10000);
      const h = await heard(said);
      const want = { speech: choice === 'speech', mumbles: choice === 'mumble' };
      const as = (x) => (x.speech > 0) === want.speech && (x.mumbles > 0) === want.mumbles;
      check(opened && shown && as(h), `Voices: ${choice}: Kyle's line is subtitled, and ${choice === 'speech' ? 'spoken' : choice === 'mumble' ? 'mumbled' : 'neither spoken nor mumbled'}`, `${JSON.stringify(h)} "${said}"`);
      const answer = await E(() => { const n = window.__dustin.npcs.find((x) => x.id === 'kyle'); return (n.lastLine.r || [['', '']])[0][1]; });
      await page.keyboard.press('Digit1');
      const replied = await until((t) => window.__dustin.npcs.find((x) => x.id === 'kyle').lastLine.t === t && document.getElementById('subs').textContent.includes(t), answer, 60000);
      const a = await heard(answer);
      check(replied && as(a), `Voices: ${choice}: and the conversation goes on, his answer heard the same way`, `${JSON.stringify(a)} "${answer}"`);
      await until(() => { const g = window.__dustin, b = document.querySelector('#dialog .leave'); if (g.mode === 'dialogue' && b) b.click(); return g.mode === 'play'; }, null, 60000);
    };
    await chat('speech');
    await chat('mumble');
    await chat('silent');
    const t0 = await E(() => window.__tones);
    await E(() => window.__dustin.sound.sfx('bonk'));
    const bonk = await E(() => ({ tones: window.__tones, gain: window.__dustin.sound.sfxGain.gain.value }));
    check(bonk.tones > t0 && near(bonk.gain, 0.9), 'Silent quiets voices, not the bonk', JSON.stringify(bonk));
    // switched to Silent mid-line: what is still to be mumbled stops, the subtitle stays
    await fromPause(page, k, () => page.selectOption('#set-voices', 'mumble'));
    const long = 'This is a long line of mumbling that the smoke run says, and it goes on for quite a while yet.';
    await E((t) => window.__dustin.voice.say({ who: 'Smoke', text: t }), long);
    const queued = await E(() => window.__dustin.voice.blabs.length);
    const c0 = await E(() => window.__cancels);
    await E(() => { const el = document.getElementById('set-voices'); el.value = 'silent'; el.dispatchEvent(new Event('change')); });
    const after = await E((t) => ({ blabs: window.__dustin.voice.blabs.length, cancels: window.__cancels, sub: document.getElementById('subs').textContent.includes(t) }), long);
    check(queued > 0 && after.blabs === 0 && after.cancels > c0 && after.sub, 'switching to Silent mid-line stops the voice at once and keeps the subtitle', JSON.stringify({ queued, c0, ...after }));
  });

  // what a player's settings from before carry over to, kept through a save, a reload and New Game+
  const legacy = async (tts, want) => {
    let stored = null;
    await withPage({ ...BASE, tts, hrUntimed: true }, null, async (page) => {
      let s = await state(page);
      check(s.voices === want && s.effects === 1, `settings from before, with Robot voices ${tts ? 'on' : 'off'}, load as Voices: ${want}, and Effects at the top`, JSON.stringify(s));
      await page.click('#btn-settings');
      await page.evaluate(() => { const v = document.getElementById('set-volume'); v.value = '0.35'; v.dispatchEvent(new Event('input')); });
      await page.click('#screen-settings .back');
      s = await state(page);
      check(s.stored.voices === want && s.stored.effects === 1 && !('tts' in s.stored) && s.stored.hrUntimed === true && s.stored.sens === 1.2 && s.stored.volume === 0.35, 'saved, they are stored as that, and the other settings with them', JSON.stringify(s.stored));
      stored = s.stored;
    });
    await withPage(stored, null, async (page) => {
      const s = await state(page);
      check(s.voices === want && s.effects === 1, 'and loaded again, they mean the same', JSON.stringify(s));
    });
  };
  await legacy(true, 'speech');
  await legacy(false, 'mumble');
  let stored = null;
  await withPage({ ...BASE, voices: 'silent', effects: 0, tts: true, hrUntimed: true }, withSave, async (page) => {
    let s = await state(page);
    check(s.voices === 'silent' && s.effects === 0 && s.score === 4321, 'Voices: Silent and Effects at 0, once stored, load as that (a 0 is not taken for no choice)', JSON.stringify(s));
    await page.click('#btn-settings');
    await page.evaluate(() => { const v = document.getElementById('set-volume'); v.value = '0.35'; v.dispatchEvent(new Event('input')); });
    await page.click('#screen-settings .back');
    s = await state(page);
    check(s.stored.voices === 'silent' && s.stored.effects === 0 && s.stored.hrUntimed === true && s.kept === 7, 'and saved again, they stay so', JSON.stringify(s.stored));
    stored = s.stored;
  });
  await withPage(stored, withSave, async (page, { E, until }) => {
    let s = await state(page);
    check(s.voices === 'silent' && s.effects === 0, 'loaded again, still Silent and 0', JSON.stringify(s));
    await page.click('#btn-start');
    await until(() => window.__dustin.mode === 'play');
    check(await until(() => { const s = window.__dustin.sound; return !!s.sfxGain && s.sfxGain.gain.value === 0; }, null, 10000), 'and the day starts with no effects');
    await E(() => window.__dustin.hooks.newGamePlus());
    s = await state(page);
    check(s.stored.voices === 'silent' && s.stored.effects === 0 && s.gain === 0 && s.endings === 2 && s.tasks === 0 && s.kept === 7, 'after New Game+, which starts the day again as it always has, they are kept', JSON.stringify(s));
  });
}

async function house(browser) {
  const page = await open(browser);
  const k = kit(page), { shot, E, until, gsleep, walkUntil, calm, tp, pos, mode, stats, task, day, marks, talkTo, line, kyleAway } = k;
  await begin(page, k);
  if (skipping('diva')) return housePreReads(page, k);

  section('diva');
  await calm();
  await E(() => { const g = window.__dustin; g.diva.pos.set(0, 0.05, 15.5); g.diva.state = 'scripted'; });
  // wandering volunteers love to stand exactly between Dustin and a legend
  await E(() => { const g = window.__dustin; let i = 0; for (const n of g.npcs) if (n !== g.diva && !n.def.entourage && !n.rag && Math.hypot(n.pos.x, n.pos.z - 16.5) < 6) n.pos.set(-10 - 1.5 * i++, 0.1, 26); });
  await tp(0, 0.2, 17.6, 0);
  await shot('09-diva');
  await page.keyboard.press('KeyE');
  let rounds = 0;
  for (; rounds < 14; rounds++) {
    // each round re-renders the box with a fresh set of options
    const st = await page.waitForFunction(() => {
      const g = window.__dustin;
      if (g.save.tasks.diva) return 'done';
      const d = g.ui._dlg;
      return d && d !== window.__seenDlg && d.options.length >= 2 ? 'next' : false;
    }, null, { timeout: 90000 }).then((h) => h.jsonValue()).catch(() => 'timeout');
    if (st !== 'next') { if (st === 'timeout') check(false, 'diva dialogue advanced', 'timed out in round ' + rounds); break; }
    await E(() => { const g = window.__dustin; window.__seenDlg = g.ui._dlg; g.rage = 0; });
    if (rounds === 1) { await gsleep(0.3); await shot('10-diva-argument'); }
    await page.keyboard.press('Digit1');
  }
  check(rounds >= 3, 'she argues for several rounds first', rounds + ' rounds');
  check((await task('diva')) && (await until(() => window.__dustin.mode === 'play', null, 10000)), 'the argument can only be ended by giving in');
  check(await until(() => window.__dustin.diva.state === 'perform', null, 120000), 'she ends up performing on stage');
  await calm();
  await tp(0, 0.2, -2, 0, 0.1);
  await gsleep(0.6);
  await shot('11-diva-on-stage');

  // giving up cannot be taken back, and by the next act it has got around
  const folded = await E(() => { const g = window.__dustin; return { casino: g.story.get('casino'), town: g.casino.town(), bill: g.casino.lines[1] }; });
  check(folded.casino === 'house' && !folded.town && /ONE NIGHT ONLY/.test(folded.bill), 'giving up makes it a casino night, and the town has not heard yet', JSON.stringify(folded));
  await E(() => { const g = window.__dustin; g.story.set('foldAct', 0); (g.actT = 1e6, g.story.setAct(1)); });
  const town = await E(() => {
    const g = window.__dustin, kyle = g.npcs.find((n) => n.id === 'kyle'), lou = g.npcs.find((n) => n.id === 'lou');
    const k = g.casino.lineFor(kyle), l = g.casino.lineFor(lou);
    return { town: g.casino.town(), bill: g.casino.lines[1], lobby: !!(g.casino.lobby && g.casino.lobby.visible), kyle: k && k.t, lou: l && l.s, end: g.hooks.endingLines('good').join(' | ') };
  });
  check(town.town && town.bill === 'GRAND OPENING: SAPPHIRE SANDS', 'an act later the marquee has changed its mind', JSON.stringify([town.town, town.bill]));
  check(town.lobby, 'the lobby has a cashier and two card tables');
  check(/gave me a chip/.test(town.kyle || '') && town.lou === 0, 'and people have a line about it', JSON.stringify([town.kyle, town.lou]));
  check(/was a casino for one night/.test(town.end) && /ending: Professional \(House Rules\)/.test(town.end), 'the ending is a casino night', town.end);
  await tp(0, 0.2, 27.5, Math.PI, 0.25); await gsleep(0.5); await shot('11b-sapphire-sands');
  await tp(12, 0.2, 14.5, -Math.PI / 2, -0.1); await gsleep(0.5); await shot('11c-cashier');

  // the other way: tell her the truth in all three acts
  const divaAsk = async (re) => {
    await calm();
    await E(() => {
      const g = window.__dustin, d = g.diva;
      d.pos.set(0, 0.05, 15.5); d.state = 'scripted'; d.target = null; d.afterGoto = null;
      let i = 0; for (const n of g.npcs) if (n !== d && !n.def.entourage && !n.rag && Math.hypot(n.pos.x, n.pos.z - 16.5) < 6) n.pos.set(-10 - 1.5 * i++, 0.1, 26);
      window.__seenDlg = g.ui._dlg;
    });
    await tp(0, 0.2, 17.6, 0);
    await page.keyboard.press('KeyE');
    return until((src) => { const d = window.__dustin.ui._dlg; return d && d !== window.__seenDlg && d.options.some((o) => new RegExp(src).test(o.label)); }, re.source, 90000);
  };
  const divaPick = async (re) => {
    const i = await E((src) => window.__dustin.ui._dlg.options.findIndex((o) => new RegExp(src).test(o.label)), re.source);
    await E(() => { window.__seenDlg = window.__dustin.ui._dlg; });
    await page.keyboard.press('Digit' + (i + 1));
  };
  await E(() => {
    const g = window.__dustin, f = g.save.story.flags;
    for (const k of Object.keys(f)) if (/^(casino|foldAct|divaStage|cas-)/.test(k)) delete f[k];
    delete g.save.tasks.diva; delete g.save.achievements.front; delete g.save.story.early.diva;
    g.divaRound = 3; g.divaHeld = []; g.diva.def.onStage = null; g.diva.baseState = undefined;
    (g.actT = 1e6, g.story.setAct(0));
  });
  check(await E(() => !window.__dustin.casino.town() && /ONE NIGHT ONLY/.test(window.__dustin.casino.lines[1]) && !window.__dustin.casino.lobby.visible), 'a day that has not given up is a theatre again');
  check(await divaAsk(/It is NOT a casino/), 'in the morning she asks which way the showroom is');
  await divaPick(/It is NOT a casino/);
  check(await until(() => window.__dustin.story.get('divaStage') === 1 && window.__dustin.mode === 'play', null, 60000), 'insisting settles the morning');
  check(await E(() => !window.__dustin.save.tasks.diva && !window.__dustin.story.get('casino')), 'and nothing else');
  await E(() => (window.__dustin.actT = 1e6, window.__dustin.story.setAct(1)));
  check(await divaAsk(/sitting tournament/), 'in the afternoon she has walked the whole floor');
  await divaPick(/They face the stage/);
  check(await until(() => window.__dustin.story.get('divaStage') === 2 && window.__dustin.mode === 'play', null, 60000), 'the truth, a second time');
  await E(() => window.__dustin.story.setAct(2));
  check(await divaAsk(/too tired/), 'in the evening she asks about the shrimp tower');
  await divaPick(/too tired/);
  check(await until(() => { const d = window.__dustin.ui._dlg; return d && d !== window.__seenDlg && d.options.some((o) => /There is no shrimp/.test(o.label)); }, null, 60000), 'too tired to answer, he is asked again');
  check(await E(() => window.__dustin.story.get('divaStage') === 2), 'and it is not settled');
  await divaPick(/There is no shrimp/);
  check(await until(() => window.__dustin.story.get('casino') === 'theatre' && window.__dustin.mode === 'play', null, 60000), 'the truth, three times: it is still a theatre');
  const held = await E(() => { const g = window.__dustin; return { cost: g.divaHeld, job: !!g.save.tasks.diva, ach: !!g.save.achievements.front, town: g.casino.town(), end: g.hooks.endingLines('good').join(' | ') }; });
  check(held.cost.join() === '10,14,18', 'each time costs him more, and the same on any day', held.cost.join());
  check(held.job && held.ach && !held.town, 'which does the job, earns Front Of House and changes nothing', JSON.stringify([held.job, held.ach, held.town]));
  check(/in a theatre/.test(held.end) && !/House Rules/.test(held.end), 'and the ending says so', held.end);
  check(await until(() => window.__dustin.diva.state === 'perform', null, 120000), 'she sings anyway');

  section('keyboard dialogue');
  // A conversation with more replies than there used to be number keys, played from the keyboard: the number keys up to
  // 9, Tab and Shift+Tab round the box, Space and Enter on the focused reply, and play again after it. Each opening is a
  // real one (E on Chadwick, with the game capturing keys as it does in play); its replies are six of the test's own, put
  // through the conversation's own round (src/game/dialogue.js show), so every pick is counted and nothing else happens.
  await calm();
  await E(() => {
    const g = window.__dustin, k = (window.__kbd = { picks: [], leaks: [], next: 'close', n: 0 });
    k.round = () => {
      k.n++;
      g.hooks.dialog.show('Keyboard round ' + k.n, ['one', 'two', 'three', 'four', 'five', 'six'].map((w) => ({ label: 'Reply ' + w })), (i) => {
        k.picks.push(i);
        if (k.next === 'round') k.round();
        else g.hooks.dialog.close();
      }, null);
    };
    // every action the game takes from the keyboard while the test is pressing keys in the box: none should leak
    const inp = g.input;
    k.pressed = inp.pressed;
    inp.pressed = function (a) { const r = k.pressed.call(this, a); if (r && /^(jump|tasks|confirm|opt\d)$/.test(a)) k.leaks.push(a); return r; };
  });
  const kbd = () => E(() => { const k = window.__kbd, d = window.__dustin.ui._dlg, b = [...document.querySelectorAll('#dialog .dlg-opts button')]; return { picks: k.picks.slice(), leaks: k.leaks.slice(), n: k.n, mode: window.__dustin.mode, open: !!d, text: d ? d.text : '', opts: d ? d.options.length : 0, shown: b.filter((x) => x.offsetParent).length, focus: b.indexOf(document.activeElement), inBox: document.getElementById('dialog').contains(document.activeElement), tag: document.activeElement && document.activeElement.tagName, hidden: document.getElementById('dialog').hidden }; });
  // two animation frames: the game's frame has run since the key went down and up, and taken what it was going to take
  const frames = () => E(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const focused = (i) => until((i) => [...document.querySelectorAll('#dialog .dlg-opts button')].indexOf(document.activeElement) === i, i, 5000);
  const kbdOpen = async (next) => {
    if (!(await talkTo('chadwick'))) return false;
    await E((next) => { const k = window.__kbd; k.next = next; window.__seenDlg = window.__dustin.ui._dlg; k.round(); }, next);
    return until(() => { const g = window.__dustin, d = g.ui._dlg; return g.mode === 'dialogue' && d && d !== window.__seenDlg && d.text === 'Keyboard round ' + window.__kbd.n && d.options.length === 6 && [...document.querySelectorAll('#dialog .dlg-opts button')].filter((x) => x.offsetParent).length === 6; }, null, 10000);
  };
  const closed = () => until(() => { const g = window.__dustin, d = document.getElementById('dialog'); return g.mode === 'play' && g.ui._dlg === null && d.hidden && !d.contains(document.activeElement); }, null, 10000);

  // 5 picks the fifth reply
  check(await kbdOpen('close'), 'a conversation opens with six replies on six buttons', JSON.stringify(await kbd()));
  check(await focused(0), 'and the keyboard starts on the first of them', JSON.stringify(await kbd()));
  check(await E(() => window.__dustin.input.enabled), 'with the game still taking keys, as in play');
  await page.keyboard.press('Digit5');
  check(await until(() => window.__kbd.picks.length === 1, null, 10000), '5 picks a reply', JSON.stringify(await kbd()));
  await frames();
  let kb = await kbd();
  check(kb.picks.join() === '4', 'the fifth, once', JSON.stringify(kb.picks));
  check(await closed(), 'and that reply ends the conversation, the box hidden and the focus out of it', JSON.stringify(await kbd()));

  // Tab and Shift+Tab go round the box; Space picks the reply past the fourth, once, and the next round starts at the top
  check(await kbdOpen('round'), 'a second conversation', JSON.stringify(await kbd()));
  check(await focused(0), 'starts on the first reply too');
  await E(() => { window.__kbd.leaks.length = 0; });
  await page.keyboard.press('Tab');
  check(await focused(1), 'Tab goes to the second reply', JSON.stringify(await kbd()));
  await page.keyboard.press('Shift+Tab');
  check(await focused(0), 'Shift+Tab back to the first');
  await page.keyboard.press('Shift+Tab');
  check(await focused(5), 'and Shift+Tab from the first goes round to the last, the sixth', JSON.stringify(await kbd()));
  await page.keyboard.press('Tab');
  check(await focused(0), 'Tab from the last goes round to the first');
  await page.keyboard.press('Shift+Tab');
  await focused(5);
  const n0 = (await kbd()).n;
  await page.keyboard.press('Space');
  check(await until(() => window.__kbd.picks.length === 2, null, 10000), 'Space picks the focused reply', JSON.stringify(await kbd()));
  await frames();
  kb = await kbd();
  check(kb.picks.join() === '4,5' && kb.n === n0 + 1 && kb.mode === 'dialogue' && kb.open && kb.text === 'Keyboard round ' + kb.n, 'the sixth, once, and the conversation goes on to its next round', JSON.stringify(kb));
  check(await focused(0), 'which starts on its first reply', JSON.stringify(kb));
  check(!kb.leaks.length && !(await E(() => window.__dustin.showTasks)), 'and none of those keys did anything else (no map, no jump, no number)', JSON.stringify(kb.leaks));
  await page.keyboard.press('Escape');
  check(await closed(), 'Esc still walks out of it', JSON.stringify(await kbd()));

  // Enter on a focused reply that ends it: one pick, and nothing left over for play
  check(await kbdOpen('close'), 'a third conversation');
  await focused(0);
  await page.keyboard.press('Tab');
  await focused(1);
  await E(() => { window.__kbd.leaks.length = 0; });
  await page.keyboard.press('Enter');
  check(await until(() => window.__kbd.picks.length === 3, null, 10000), 'Enter picks the focused reply', JSON.stringify(await kbd()));
  check(await closed(), 'which ends it', JSON.stringify(await kbd()));
  await frames();
  kb = await kbd();
  check(kb.picks.join() === '4,5,1' && !kb.leaks.length, 'the second, once, and play got nothing from the key', JSON.stringify(kb));

  // the box to type in is on the way round, and typing in it picks nothing
  check(await kbdOpen('close'), 'a fourth conversation');
  const typed = () => E(() => {
    const g = window.__dustin, d = g.ui._dlg, k = window.__kbd;
    window.__seenDlg = d;
    g.ui.dialog({ ...d, text: 'Keyboard round ' + ++k.n, onType: (t) => { k.typed = t; } });
  });
  await typed();
  check(await focused(0), 'with a box to type in, it still starts on the first reply');
  await page.keyboard.press('Shift+Tab');
  check(await until(() => document.activeElement === document.querySelector('#dialog .dlg-input button'), null, 5000), 'Shift+Tab from the first goes round to the button that says it', JSON.stringify(await kbd()));
  await page.keyboard.press('Shift+Tab');
  check(await until(() => document.activeElement === document.querySelector('#dialog .dlg-input input'), null, 5000), 'and on to the box to type in');
  await page.keyboard.type('5 6 1');
  await frames();
  kb = await kbd();
  check(kb.picks.length === 3 && (await E(() => document.querySelector('#dialog .dlg-input input').value)) === '5 6 1', 'typing numbers and spaces there types them, and picks nothing', JSON.stringify(kb));
  await typed();
  check(await E(() => document.activeElement === document.querySelector('#dialog .dlg-input input')), 'a new round does not take the focus away from the typing');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  check(await focused(0), 'Tab from the button that says it goes round to the first reply', JSON.stringify(await kbd()));
  await E(() => { document.querySelector('#dialog .dlg-input input').value = ''; });
  await page.keyboard.press('Space');
  check(await until(() => window.__kbd.picks.length === 4, null, 10000) && (await kbd()).picks[3] === 0, 'and Space picks it', JSON.stringify(await kbd()));
  check(await closed(), 'which ends that one too');

  // back in play: he walks, and a new Tab is the map
  await E(() => { const g = window.__dustin, k = window.__kbd; g.input.pressed = k.pressed; delete window.__kbd; delete window.__seenDlg; });
  await E(() => { const p = window.__dustin.player.pos; window.__p0 = { x: p.x, z: p.z }; });
  check(await walkUntil(['KeyS'], () => Math.hypot(window.__dustin.player.pos.x - window.__p0.x, window.__dustin.player.pos.z - window.__p0.z) > 0.5, 20000), 'after it, S walks him again', await pos());
  check(!(await E(() => window.__dustin.showTasks)), 'with the map still folded');
  await page.keyboard.press('Tab');
  check(await until(() => window.__dustin.showTasks === true, null, 5000), 'and a new Tab opens the map');
  await E(() => window.__dustin.hooks.foldMap());
  check(await until(() => !window.__dustin.showTasks && window.__dustin.mode === 'play', null, 5000), 'which folds away again');
  await E(() => { delete window.__p0; });
  await calm();

  section('minigames');
  await tp(-14.4, 0.2, 8, -Math.PI / 2);
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.mode === 'minigame', null, 5000), 'the arcade cabinet opens');
  await sleep(500);
  await page.keyboard.press('Space');
  await sleep(1500);
  for (let i = 0; i < 6; i++) { await page.keyboard.down(i % 2 ? 'ArrowLeft' : 'ArrowRight'); await sleep(450); await page.keyboard.up(i % 2 ? 'ArrowLeft' : 'ArrowRight'); await page.keyboard.press('Space'); }
  await sleep(600);
  await shot('12-arcade');
  const arc = await E(() => { const m = window.__dustin.mini.game; return m ? { active: !!m.active, score: m.score } : null; });
  check(arc && typeof arc.score === 'number', 'LOAD-IN! is running inside the cabinet', JSON.stringify(arc));
  await page.keyboard.press('Escape');
  check(await until(() => window.__dustin.mode === 'play', null, 8000), 'Esc leaves the arcade');

  await tp(4.6, 6.1, 0.9, 0, -0.1);
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.mode === 'minigame', null, 5000), 'the focus minigame opens');
  await E(() => {
    const g = window.__dustin;
    g.__bot = setInterval(() => {
      const m = g.mini.game;
      if (!m || m.target === undefined) return;
      const flip = m.round === 2 || m.round === 4 ? -1 : 1; // the notes where the director means the other left
      const want = m.target - m.x;
      const dir = Math.abs(want) < 4 ? 0 : Math.sign(want) * flip;
      g.mini.input.left = dir < 0; g.mini.input.right = dir > 0;
    }, 16);
  });
  await sleep(2500);
  await shot('13-focus');
  await until(() => window.__dustin.mode === 'play', null, 120000);
  await E(() => clearInterval(window.__dustin.__bot));
  check(await task('focus'), 'focusing the light completes the task');
  // the arrows are updated once a frame, and a frame can take a while here
  check(await until(() => window.__dustin.beacons.list.some((x) => x.task === 'focus' && !x.g.visible), null, 10000), 'and its arrow goes away');

  await tp(-9.6, 1.1, -15.8, 0, -0.3);
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.mode === 'minigame', null, 5000), 'the cable minigame opens');
  await sleep(1200);
  await shot('14-cable');
  for (let i = 0; i < 40 && (await mode()) === 'minigame'; i++) {
    const m = await E(() => { const g = window.__dustin.mini.game; return g ? { next: g.next, loops: g.loops, end: g.endT } : null; });
    if (!m || m.end > 0) { await sleep(300); continue; }
    await page.keyboard.press(m.next === 'left' ? 'ArrowLeft' : 'ArrowRight', { delay: 180 });
    await sleep(120);
  }
  await until(() => window.__dustin.mode === 'play', null, 30000);
  check(await task('cable'), 'coiling the cable completes the task');

  section('fixtures, cat, rats');
  await calm();
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  const in0 = await E(() => window.__dustin.save.inbox);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.save.tasks.email, null, 5000), 'checking email completes the task');
  check((await E(() => window.__dustin.save.inbox)) === in0 - 1, 'and takes the number on the monitor down by one', `${in0} -> ${await E(() => window.__dustin.save.inbox)}`);
  // after the first, the day's own email comes in the order it was written, ahead of everything else
  const before2 = await E(() => { const g = window.__dustin, e = g.errands, f2 = e.list.find((x) => x.id === 'form2'); return { form2: e.available(f2), opener: e.opener('steve') }; });
  check(!before2.form2 && !/Twelve C/.test(before2.opener || ''), 'an errand that follows another is nowhere until the first is done', JSON.stringify(before2));
  await gsleep(0.3);
  await page.keyboard.press('KeyE');
  check(await until(() => Object.keys(window.__dustin.story.mail).join(' ') === 'five0', null, 5000), 'the second email is the first of the day\'s own', await E(() => Object.keys(window.__dustin.story.mail).join(' ')));
  // keep reading: the story's email runs out, and then it is somebody wanting something: form 12-B
  // in between come the ones that want an answer: a sender, a subject and three things to do about it
  const tri = [], pre = [];
  await E(() => { window.__dustin.rage = 20; });
  for (let i = 0; i < 32 && !(await E(() => window.__dustin.save.errands.form && window.__dustin.save.errands.form.st === 1)); i++) {
    const n = await E(() => window.__dustin.save.mailI);
    await gsleep(0.25);
    await page.keyboard.press('KeyE');
    await until((n) => { const g = window.__dustin; return g.save.mailI > n || (g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.options.length >= 2); }, n, 5000);
    const t = await E(() => {
      const g = window.__dustin, d = g.ui._dlg;
      if (g.mode !== 'dialogue' || !d) return null;
      return { who: d.who, role: d.role, text: d.text, opts: d.options.map((o) => o.label), inbox: g.save.inbox, read: g.save.mailI, story: Object.keys(g.story.mail).length, open: g.office.open().length, monitor: g.office.shown };
    });
    if (!t) continue;
    if (/^PRE-READ:/.test(t.text)) {
      // Marge's agenda, a pre-read (its own section, further on): after the story's email, ahead of these. Skipped: it is gone
      pre.push({ ...t, before: tri.length });
      await E(() => { window.__dustin.office.last = null; });
      await page.click('#dialog .dlg-opts button:nth-child(2)');
      await until(() => window.__dustin.mode === 'play' && window.__dustin.office.last && window.__dustin.office.last.pick === 'skip', null, 5000);
      continue;
    }
    tri.push(t);
    if (tri.length === 1) await shot('53a-triage');
    if (tri.length === 2) {
      // the second is ignored, with the button a phone would use
      await page.click('#dialog .dlg-opts button:nth-child(2)');
      await until(() => window.__dustin.mode === 'play' && window.__dustin.office.last && window.__dustin.office.last.pick === 'ignore', null, 5000);
      t.after = await E(() => { const g = window.__dustin; return { inbox: g.save.inbox, read: g.save.mailI, flag: g.story.get('imp:favour'), last: g.office.last }; });
    } else {
      // the rest are answered, by key
      await page.keyboard.press('Digit1');
      await until((n) => window.__dustin.mode === 'play' && window.__dustin.save.mailI > n && window.__dustin.office.last && window.__dustin.office.last.pick === 'reply', n, 10000);
      t.after = await E(() => { const g = window.__dustin; return { inbox: g.save.inbox, read: g.save.mailI, flag: g.story.get('imp:truck'), last: g.office.last }; });
    }
  }
  check(tri.length === 8 && tri[0].story === 11, 'email that wants an answer comes after the story\'s, and there are eight of them by the evening', `${tri.length}, after ${tri[0] && tri[0].story} of the story's`);
  check(pre.length === 1 && pre[0].story === 11 && pre[0].before === 0 && pre[0].opts.length === 2 && await E(() => window.__dustin.story.get('agenda')) === 'skipped', 'a pre-read comes up once, after the story\'s email and ahead of the ones that want an answer', JSON.stringify(pre));
  check(!!tri[0] && tri[0].who === 'From: Steve (Rentals)' && /sign for the truck/.test(tri[0].text) && tri[0].opts.length === 3 && /^Reply\./.test(tri[0].opts[0]) && /^Ignore\./.test(tri[0].opts[1]) && /^Reply All\./.test(tri[0].opts[2]), 'it shows its sender and subject, and offers Reply, Ignore and Reply All', JSON.stringify(tri[0]));
  const tRep = tri[0] && tri[0].after;
  check(!!tRep && tRep.flag === 'replied' && tRep.last.id === 'truck' && tRep.last.rose === 5 && tRep.last.fell === 4, 'Reply opens it (patience pays the read tax), then answers it (and gets 4 back)', JSON.stringify(tRep));
  check(!!tRep && tRep.inbox === tri[0].inbox - 1 && tRep.read === tri[0].read + 1 && tri[0].open === 8, 'and it counts as read; until then it was one of the eight waiting', JSON.stringify(tri[0]));
  check(tri.length === 8 && tri[0].monitor === 1 && tri[1].monitor === 1 && tri.slice(2).every((t) => t.monitor === 2), 'the monitor counts the one he ignored and the one in front of him, and not the ones he has yet to see', JSON.stringify(tri.map((t) => t.monitor)));
  const tIgn = tri[1] && tri[1].after;
  check(!!tIgn && tIgn.flag === 'open' && tIgn.inbox === tri[1].inbox && tIgn.read === tri[1].read && tIgn.last.rose === 0 && tIgn.last.fell === 0, 'Ignore is free: nothing is read and nothing is felt', JSON.stringify(tIgn));
  check(!!tri[2] && /Your availability/.test(tri[2].text), 'and an ignored email is not offered again while he sits there', tri[2] && tri[2].text);
  const tSaid = await E(() => {
    const g = window.__dustin, n = g.npcs.find((x) => x.id === 'steve'), l = g.hooks.storyLine(n), again = g.hooks.storyLine(n);
    return { first: l && l.t, again: again && again.t, open: g.office.open().map((x) => x.id).join(' '), burning: g.fuses.burning().map((x) => x.id).join(' '), monitor: g.office.shown, brief: g.story.brief(n) };
  });
  check(/You answered the truck email/.test(tSaid.first || '') && !/truck email/.test(tSaid.again || '') && /answered your email/.test(tSaid.brief), 'whoever was answered says so in person, once, and knows it when improvising', JSON.stringify(tSaid));
  check(tSaid.open === 'favour' && tSaid.burning === 'favour' && tSaid.monitor === 1, 'the monitor counts the one he ignored: it is burning', JSON.stringify([tSaid.open, tSaid.burning, tSaid.monitor]));
  const mail = await E(() => { const g = window.__dustin; return { order: Object.keys(g.story.mail).join(' '), form: (g.save.errands.form || {}).st, read: g.save.mailI, inbox: g.save.inbox }; });
  check(mail.order === 'five0 unsend loadin thought2 five1 technotes tech halfhour five2 headset thought31', 'the story\'s email arrives in order', mail.order);
  check(mail.form === 1, 'and after it, an email is an errand', JSON.stringify(mail));
  check(mail.inbox === in0 - mail.read - pre.length, 'and every one of them counts as read (the pre-read skipped on the way is gone, unread)', JSON.stringify(mail));
  await gsleep(0.5); await shot('53-email');
  await E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'marge'); window.__marge = [n.pos.x, n.pos.y, n.pos.z, n.state]; n.pos.set(-15.2, 0.05, -18.6); n.state = 'scripted'; });
  await tp(-15.2, 0.2, -16.7, 0);
  const talkMarge = async () => {
    // patience kept where the triage above left it: three talks with her are three times being talked at, and a meltdown would take him away
    await E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'marge'); g.rage = Math.min(g.rage, 20); n.pos.set(-15.2, 0.05, -18.6); n.state = 'scripted'; });
    await page.keyboard.press('KeyE');
    await until(() => window.__dustin.mode === 'dialogue' && !!window.__dustin.ui._dlg && window.__dustin.ui._dlg.options.length > 0, null, 5000);
    return E(() => (window.__dustin.ui._dlg || { options: [] }).options.findIndex((o) => /Sign this/.test(o.label)));
  };
  let sign = await talkMarge();
  check(sign >= 0, 'Marge can be asked to sign it', await E(() => (window.__dustin.ui._dlg || { options: [] }).options.map((o) => o.label).join(' | ')));
  // asked, and walked away from before she answers: her answer, held until another conversation is open, is dropped
  const formStep0 = await E(() => window.__dustin.save.errands.form.step);
  await E(() => { window.__dustin.dlgHold = []; });
  if (sign >= 0) await page.keyboard.press('Digit' + (sign + 1));
  const aHeld = await until(() => window.__dustin.dlgHold.length > 0 && window.__dustin.mode === 'dialogue', null, 30000);
  check(aHeld, 'asked to sign, Dustin starts to say so, and what comes next waits', await E(() => window.__dustin.mode));
  await page.keyboard.press('Escape');
  await until(() => window.__dustin.mode === 'play', null, 5000);
  sign = await talkMarge();
  const look = () => E(() => { const g = window.__dustin, d = g.ui._dlg || {}; return { mode: g.mode, who: d.who, text: d.text, opts: (d.options || []).map((o) => o.label), busy: g.hooks.dlgBusy(), step: g.save.errands.form.step }; });
  const b0 = await look();
  const aRan = await E(() => { const g = window.__dustin, h = g.dlgHold || []; g.dlgHold = null; for (const f of h) f(); return h.length; });
  const b1 = await look();
  check(aHeld && aRan > 0 && b0.mode === 'dialogue' && JSON.stringify(b1) === JSON.stringify(b0) && b1.step === formStep0,
    'Esc drops what was coming: the next conversation, with her again, keeps its own line, choices and turn, and the form is not signed', JSON.stringify({ aRan, b0, b1, formStep0 }));
  // and staying for it, it goes as it always did
  const walk = b1.opts.findIndex((o) => /^Walk away/.test(o));
  if (walk >= 0) await page.keyboard.press('Digit' + (walk + 1));
  await until(() => window.__dustin.mode === 'play', null, 30000);
  sign = await talkMarge();
  // The way back to play asks for the pointer lock, often from a line finishing rather than a key press, and the
  // browser may say no (#180). Here it always does: the canvas's own requestPointerLock is stubbed to refuse, and the
  // prompt says how to get the mouse back, beside what it offers, until the first click on the game.
  const lockOn = () => E(() => { const i = window.__dustin.input, l = document.querySelector('#prompt .look'); return { locked: !!document.pointerLockElement || i.locked, hint: i.lookHint, shown: !!l, text: document.querySelector('#prompt').innerText, mode: window.__dustin.mode }; });
  const lk0 = await lockOn();
  check(!lk0.locked && !lk0.hint && !lk0.shown, 'in the conversation, the lock is let go and nothing says to click', JSON.stringify(lk0));
  const refuse = () => E(() => {
    const c = document.getElementById('game');
    if (!window.__lockStub) window.__lockStub = { own: Object.getOwnPropertyDescriptor(c, 'requestPointerLock') };
    window.__lockCalls = 0;
    c.requestPointerLock = function () { window.__lockCalls++; return Promise.reject(new Error('refused, for the smoke run')); };
  });
  // asked for: each call waits for the smoke run to answer it (window.__lockAsks)
  const deferLock = () => E(() => {
    window.__lockAsks = [];
    document.getElementById('game').requestPointerLock = function () { return new Promise((ok, no) => window.__lockAsks.push({ ok, no })); };
  });
  const unstub = () => E(() => {
    const c = document.getElementById('game'), st = window.__lockStub;
    if (!st) return;
    if (st.own) Object.defineProperty(c, 'requestPointerLock', st.own);
    else delete c.requestPointerLock;
    window.__lockStub = null;
  });
  // a spot on the game view with nothing of the HUD over it
  const onCanvas = () => E(() => {
    const c = document.getElementById('game'), w = innerWidth, h = innerHeight;
    for (const [fx, fy] of [[0.3, 0.35], [0.7, 0.35], [0.25, 0.75], [0.75, 0.75], [0.5, 0.2]]) if (document.elementFromPoint(w * fx, h * fy) === c) return { x: w * fx, y: h * fy };
    return null;
  });
  try {
    await refuse();
    if (sign >= 0) await page.keyboard.press('Digit' + (sign + 1));
    check(await until(() => window.__dustin.save.errands.form.step === 1 && window.__dustin.mode === 'play', null, 60000), 'and signs');
    check(await until(() => window.__lockCalls > 0 && window.__dustin.mode === 'play' && /Click to look around/.test(document.querySelector('#prompt').innerText), null, 10000),
      'the browser refuses the mouse on the way back, and the prompt says "Click to look around"', JSON.stringify({ calls: await E(() => window.__lockCalls), ...(await lockOn()) }));
    // a real click on the game, still refused: the hint goes, and dragging turns him
    const at = await onCanvas();
    check(!!at, 'there is a clear spot on the game view to click');
    if (at) {
      const yaw0 = await E(() => window.__dustin.player.yaw);
      const calls0 = await E(() => window.__lockCalls);
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      check(await until((n) => window.__lockCalls > n && window.__dustin.mode === 'play' && !window.__dustin.input.lookHint && !document.querySelector('#prompt .look') && !document.pointerLockElement, calls0, 5000),
        'a click on the game asks again, and the hint goes, though the lock is still refused', JSON.stringify(await lockOn()));
      for (let i = 1; i <= 8; i++) await page.mouse.move(at.x + i * 15, at.y);
      const turned = await until((y) => Math.abs(window.__dustin.player.yaw - y) > 0.05, yaw0, 5000);
      await page.mouse.up();
      check(turned, 'and dragging turns him', JSON.stringify({ yaw0, yaw: await E(() => window.__dustin.player.yaw) }));
      await gsleep(0.3);
      check(!(await lockOn()).shown, 'the refusal of that click brings no hint back');
    }
    // An answer that comes after its moment is gone counts for nothing: one held while another conversation opens,
    // and one held through a pause, are refused late, and neither puts the hint up there or back in play.
    await deferLock();
    await calm();
    await gsleep(0.4);
    await talkMarge();
    await page.keyboard.press('Escape');
    check(await until(() => window.__dustin.mode === 'play' && window.__lockAsks.length === 1, null, 5000), 'walked away: back in play, the lock asked for and not yet answered', JSON.stringify(await lockOn()));
    await gsleep(0.4);
    await talkMarge();
    await E(() => window.__lockAsks[0].no(new Error('late')));
    await gsleep(0.3);
    const st1 = await lockOn();
    check(st1.mode === 'dialogue' && !st1.hint && !st1.shown, 'a refusal that comes once he is talking again puts up no hint', JSON.stringify(st1));
    await page.keyboard.press('Escape');
    check(await until(() => window.__dustin.mode === 'play' && window.__lockAsks.length === 2, null, 5000), 'and walking away again asks again');
    await gsleep(0.4);
    await page.keyboard.press('KeyP');
    check(await until(() => window.__dustin.mode === 'paused', null, 5000), 'paused with that one unanswered');
    await E(() => window.__lockAsks[1].no(new Error('late')));
    await page.click('#btn-resume');
    check(await until(() => window.__dustin.mode === 'play' && window.__lockAsks.length === 3, null, 5000), 'Resume asks for the lock itself');
    await E(() => window.__lockAsks[2].no(new Error('no')));
    await gsleep(0.4);
    const st2 = await lockOn();
    check(st2.mode === 'play' && !st2.hint && !st2.shown, 'and back in play, neither the late refusal nor one of Resume\'s own puts up the hint', JSON.stringify(st2));
  } finally {
    await unstub();
  }
  // and a click with the browser willing takes the lock again, for what comes next
  const at2 = await onCanvas();
  if (at2) await page.mouse.click(at2.x, at2.y);
  check(await until(() => !!document.pointerLockElement && window.__dustin.input.locked && !window.__dustin.input.lookHint, null, 5000), 'a click on the game takes the lock back', JSON.stringify(await lockOn()));
  await E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'marge'), m = window.__marge; n.pos.set(m[0], m[1], m[2]); n.release(30); });
  await tp(-14.2, 0.2, -19.4, -Math.PI / 2, -0.3);
  check(/File form 12-B/.test(await E(() => document.querySelector('#prompt').textContent)), 'the filing cabinet in the office now offers to file it', await E(() => document.querySelector('#prompt').textContent));
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.save.errands.form.st === 2, null, 5000), 'filing it finishes the errand');
  check(await E(() => !document.getElementById('banner').hidden && /HANDLED/.test(document.getElementById('banner').textContent)), 'with HANDLED. across the screen');
  const after2 = await E(() => {
    const g = window.__dustin, e = g.errands, f2 = e.list.find((x) => x.id === 'form2');
    (g.actT = 1e6, g.story.setAct(0)); const morning = e.available(f2);
    g.story.setAct(2);
    return { morning, evening: e.available(f2), opener: e.opener('steve') };
  });
  check(!after2.morning && after2.evening && /Twelve C/.test(after2.opener || ''), 'now the errand that follows it turns up, once its act has opened', JSON.stringify(after2));
  await gsleep(0.3); await shot('54-handled');
  const in1 = await E(() => window.__dustin.save.inbox);
  await tp(-16.4, 0.2, -10, 0);
  await gsleep(0.5);
  const in2 = await E(() => window.__dustin.save.inbox);
  check(in2 - in1 >= 20 && in2 - in1 <= 150, 'leaving the office puts the number up by 20 to 150', `${in1} -> ${in2}`);
  // back at the desk, the email he ignored is first in line. This time everybody gets the answer.
  await calm();
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  await until(() => window.__dustin.office.inside, null, 5000);
  await E(() => { window.__dustin.rage = 50; });
  await page.keyboard.press('KeyE');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.options.length === 3; }, null, 5000);
  const tBack = await E(() => { const g = window.__dustin, d = g.ui._dlg || {}; return { who: d.who, role: d.role, text: d.text, inbox: g.save.inbox, file: g.save.wanted, record: g.save.hr.record, act: g.story.act, fuse: JSON.stringify(g.fuses.at('favour')) }; });
  check(tBack.who === 'From: Bartholomew' && /A quick favour/.test(tBack.text || ''), 'an ignored email is the first one offered after leaving the office and coming back', JSON.stringify(tBack));
  // (the evening opened on it above, which is a whole step, and he has walked out on it once since, which is a notch)
  check(tBack.fuse === '{"step":1,"notch":1}' && tBack.role === 'following up' && /^Just bumping this ↑ \(a gentle bump\)/.test(tBack.text || ''), 'by now it is a follow-up', JSON.stringify(tBack));
  await page.keyboard.press('Digit3');
  await until(() => window.__dustin.mode === 'play' && window.__dustin.office.last && window.__dustin.office.last.pick === 'all', null, 5000);
  const tAll = await E(() => {
    const g = window.__dustin, w = g.wanted, n = g.npcs.find((x) => x.id === 'director');
    // The cards compete for a few places, and this group's day is its own. So the day the cards are read
    // for is set up here: the jobs whose undone cards would outrank these are done, and nothing else is flagged.
    g.mailDay = (read) => {
      const t = g.save.tasks, f = g.save.story.flags;
      g.save.tasks = { diva: 1, cable: 1, ghost: 1, pigeons: 1 };
      g.save.story.flags = Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith('imp:')));
      try { return read(); } finally { g.save.tasks = t; g.save.story.flags = f; }
    };
    const out = { inbox: g.save.inbox, file: g.save.wanted, record: g.save.hr.record, flag: g.story.get('imp:favour'), last: g.office.last, ach: !!g.save.achievements.triage, open: g.office.open().length };
    // a long quiet spell in his office, where the file wears off fastest
    w.quietT = 0; w.update(600);
    out.quiet = g.save.wanted;
    out.cards = g.mailDay(() => g.hooks.endingLines('good').join(' | '));
    out.line = (g.hooks.storyLine(n) || {}).t;
    return out;
  });
  check(tAll.flag === 'all' && tAll.last.fell === 20 && tBack.inbox - tAll.inbox >= 11 && tBack.inbox - tAll.inbox <= 31 && tAll.open === 0, 'Reply All closes it unopened, gives 20 back, and takes 10 to 30 of the junk with it', JSON.stringify({ ...tAll, cards: undefined }));
  check(tAll.file === tBack.file + 1 && tAll.quiet === tBack.file + 1, 'and puts a mark on the HR file that does not wear off while the act lasts', `${tBack.file} -> ${tAll.file}, after a quiet spell ${tAll.quiet}`);
  check(tAll.record === tBack.record + 1, 'and it goes on the record, like anything else that goes on the file', `${tBack.record} -> ${tAll.record}`);
  check(tAll.ach && /Dustin replied all/.test(tAll.cards) && !/answered every email/.test(tAll.cards) && /You replied to all of us/.test(tAll.line || ''), 'Reply All is the achievement, a card in the ending, and what its sender brings up', `${tAll.ach} | ${tAll.line} | ${tAll.cards}`);
  const tLater = await E(() => {
    const g = window.__dustin, w = g.wanted, a = g.story.act, f = g.save.story.flags;
    (g.actT = 1e6, g.story.setAct(a ? a - 1 : 1)); g.story.setAct(a);
    w.quietT = 0; w.update(600);
    // the same day with every one of them answered
    f['imp:favour'] = 'replied';
    const cards = g.mailDay(() => g.hooks.endingLines('good').join(' | '));
    f['imp:favour'] = 'all';
    return { file: g.save.wanted, cards };
  });
  check(tLater.file < 1, 'once the act changes the mark can wear off like any other', String(tLater.file));
  // the floor has two sources, a write-up (for the day) and a held mark (for the act), and they are counted together
  const tFloor = await E(() => {
    const g = window.__dustin, w = g.wanted, hr = g.save.hr, was = hr.writeups;
    hr.writeups = 1; g.story.set('allFloor', 1);
    const both = w.floor;
    hr.writeups = 2; g.story.set('allFloor', 2);
    const capped = w.floor;
    hr.writeups = was; g.story.clear('allFloor');
    return { both, capped, after: w.floor, was };
  });
  check(tFloor.both === 2 && tFloor.capped === 3 && tFloor.after === tFloor.was, 'a write-up and a reply all hold a mark each, and together they stop at three', JSON.stringify(tFloor));
  check(/answered every email that needed an answer/.test(tLater.cards) && !/Dustin replied all/.test(tLater.cards), 'answering every one of them is a card in the ending too', tLater.cards);
  section('fuses');
  // An ignored email that wants an answer burns: a notch each time he leaves the office, a whole step each time
  // an act opens. This group's day is its own, so the day these checks want is set here and put back at the end.
  await calm();
  await E(() => {
    const g = window.__dustin, F = g.fuses, f = g.save.story.flags, IDS = ['truck', 'favour', 'avail', 'lights', 'mylight', 'ladder', 'house', 'change'];
    const mine = (k) => /^(imp|fuse|said):/.test(k) || k === 'odAnswered';
    const who = ['steve', 'director', 'marge', 'board', 'chadwick', 'kyle'].map((id) => g.npcs.find((x) => x.id === id));
    window.__fz = {
      was: { flags: { ...f }, act: g.story.act, inbox: g.save.inbox, at: who.map((n) => [n.pos.x, n.pos.y, n.pos.z]) },
      // the day in `act`, with every email answered but these: { id: true | where its fuse stands }
      day(act, open = {}) {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        (g.actT = 1e6, g.story.setAct(act));
        for (const id of IDS) { f['imp:' + id] = open[id] ? 'open' : 'replied'; if (typeof open[id] === 'object') f['fuse:' + id] = open[id]; }
        F.last = null;
        g.office.draw();
      },
      // the senders stay where they are (a visit waits for them) except the one a check is about
      hold(free) { for (const n of who) { if (n.rag) continue; if (n.id === free) n.release(999); else n.state = 'scripted'; } },
      see: () => ({ burning: F.burning().map((x) => x.id).join(' '), monitor: g.office.shown, last: F.last, fuse: Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('fuse:')).map((k) => [k.slice(5), [f[k].step, f[k].notch].join('.')])), imp: Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('imp:') && f[k] !== 'replied').map((k) => [k.slice(4), f[k]])) }),
      // the cards for a day with nothing else in it (as g.mailDay above, which would drop the flag these need)
      cards() {
        const t = g.save.tasks, all = g.save.story.flags;
        g.save.tasks = { diva: 1, cable: 1, ghost: 1, pigeons: 1 };
        g.save.story.flags = Object.fromEntries(Object.entries(all).filter(([k]) => mine(k)));
        try { return g.hooks.endingLines('good').join(' | '); } finally { g.save.tasks = t; g.save.story.flags = all; }
      },
      back() {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        Object.assign(f, this.was.flags);
        (g.actT = 1e6, g.story.setAct(this.was.act));
        g.save.inbox = this.was.inbox;
        who.forEach((n, i) => { if (n.rag) return; n.pos.set(...this.was.at[i]); n.release(999); });
        g.office.draw();
      },
    };
  });
  const fz = () => E(() => window.__fz.see());
  // out of the office door and back to the desk: what the exit added that was not the usual email
  const leave = async () => {
    const b = await E(() => window.__dustin.save.inbox);
    await tp(-16.4, 0.2, -10, 0);
    await until(() => !window.__dustin.office.inside, null, 5000);
    const a = await E(() => ({ inbox: window.__dustin.save.inbox, add: window.__dustin.office.lastAdd }));
    await tp(-18.1, 0.2, -16.6, 0, -0.4);
    await until(() => window.__dustin.office.inside, null, 5000);
    return a.inbox - b - a.add;
  };
  // the afternoon, with three of them ignored: the truck (the usual two notches a step), the lights (one), Marge's (three)
  await E(() => { window.__fz.hold(null); window.__fz.day(1, { truck: true, lights: true, avail: true }); });
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  await until(() => window.__dustin.office.inside, null, 5000);
  const fz0 = await fz();
  check(fz0.burning === 'truck avail lights' && fz0.monitor === 3, 'an ignored email that wants an answer is burning, and the monitor counts the ones that are', JSON.stringify(fz0));
  await leave();
  const fz1 = await fz();
  check(fz1.fuse.truck === '0.1' && fz1.fuse.avail === '0.1', 'leaving the office burns a notch on each of them', JSON.stringify(fz1.fuse));
  check(fz1.fuse.lights === '1.0' && fz1.burning.split(' ')[0] === 'lights', 'one with a short fuse is a whole step on already, and first in the list of what is burning', JSON.stringify(fz1));
  await leave();
  const fz2 = await fz();
  check(fz2.fuse.truck === '1.0' && fz2.fuse.avail === '0.2' && fz2.fuse.lights === '2.0', 'each email has its own notches to a step: two for most, one for the board, three for Marge', JSON.stringify(fz2.fuse));
  check(fz2.monitor === 3 && fz2.burning === 'lights truck avail', 'the monitor still says three: how many, not how far', JSON.stringify(fz2));
  // the board is due in person and cannot get away. The fuse does not wait for her: from the board, that is HR
  await E(() => { const g = window.__dustin; g.save.wanted = 0; g.save.hr.record = 0; });
  const hrRose = await leave();
  const fz3 = await E(() => { const g = window.__dustin, out = { ...window.__fz.see(), file: g.save.wanted, record: g.save.hr.record, visit: !!g.fuses.visit }; g.save.wanted = 0; g.save.hr.record = 0; return out; });
  check(fz3.imp.lights === 'hr' && fz3.last.how === 'hr' && !fz3.visit && fz3.fuse.truck === '1.1' && fz3.fuse.avail === '1.0', 'a sender who cannot get to him does not stop the fuse: the next exit is the end of it', JSON.stringify(fz3));
  check(fz3.file === 1 && fz3.record === 1 && hrRose === 0 && fz3.burning === 'truck avail' && fz3.monitor === 2, 'from the board (or Marge) the consequence is a complaint: a mark on the HR file, and no reply all', JSON.stringify(fz3));
  // the follow-up: at the front of the queue, as a follow-up
  await E(() => { window.__dustin.rage = 20; });
  await page.keyboard.press('KeyE');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.options.length === 3; }, null, 5000);
  const fUp = await E(() => { const d = window.__dustin.ui._dlg || {}; return { who: d.who, role: d.role, text: d.text, opts: (d.options || []).map((o) => o.label) }; });
  check(fUp.who === 'From: Steve (Rentals)' && fUp.role === 'following up' && /^Bumping this ↑\. Truck's still out front/.test(fUp.text || '') && /> Can you sign for the truck/.test(fUp.text || ''), 'after its notches an ignored email is back at the front of the queue as a follow-up, in its sender\'s words', JSON.stringify(fUp));
  check(fUp.opts.length === 3 && /^Reply\./.test(fUp.opts[0]) && /^Ignore\./.test(fUp.opts[1]) && /^Reply All\./.test(fUp.opts[2]) && !/\d/.test(fUp.text + fUp.opts.join('')), 'it offers the same three things, and says nothing of how long is left', JSON.stringify(fUp));
  await gsleep(0.3); await shot('53b-follow-up');
  await page.keyboard.press('Digit2');
  await until(() => window.__dustin.mode === 'play' && window.__dustin.office.last && window.__dustin.office.last.pick === 'ignore', null, 5000);
  await page.keyboard.press('KeyE');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.options.length === 3; }, null, 5000);
  const fUp2 = await E(() => { const g = window.__dustin, d = g.ui._dlg || {}; return { who: d.who, role: d.role, text: d.text, n: g.save.mailI, at: JSON.stringify(g.fuses.at('avail')) }; });
  check(fUp2.who === 'From: Marge' && fUp2.role === 'following up' && /^Per my last email ↑/.test(fUp2.text || ''), 'the next most urgent follow-up comes after it', JSON.stringify(fUp2));
  // a reply at the follow-up stops the fuse
  await page.keyboard.press('Digit1');
  await until((n) => window.__dustin.mode === 'play' && window.__dustin.save.mailI > n && window.__dustin.office.last && window.__dustin.office.last.pick === 'reply', fUp2.n, 10000);
  check(await until(() => window.__dustin.office.shown === 1, null, 5000), 'a reply at the follow-up takes it off the count on the monitor', String(await E(() => window.__dustin.office.shown)));
  await leave();
  const fz4 = await fz();
  check(fz4.imp.avail === undefined && fz4.burning === 'truck' && fz4.monitor === 1 && JSON.stringify(await E(() => window.__dustin.fuses.at('avail'))) === fUp2.at, 'and stops the fuse: leaving the office burns it no further', JSON.stringify(fz4));
  check(fz4.fuse.truck === '2.0', 'while the other burns on', JSON.stringify(fz4.fuse));
  // an act opening moves every thread a whole step on, wherever its notches stood
  await E(() => { window.__fz.day(0, { truck: { step: 0, notch: 1 }, avail: true }); window.__dustin.story.setAct(1); });
  const fz5 = await fz();
  check(fz5.fuse.truck === '1.0' && fz5.fuse.avail === '1.0', 'an act opening moves each of them a whole step on', JSON.stringify(fz5.fuse));
  // the visit: unannounced, and it waits while he cannot be reached
  await E(() => { const g = window.__dustin; window.__fz.day(0, { truck: { step: 1, notch: 1 } }); g.rage = 20; });
  await leave();
  const vis0 = await E(() => {
    const g = window.__dustin, F = g.fuses, n = g.npcs.find((x) => x.id === 'steve'), out = { at: JSON.stringify(F.at('truck')), held: !F.visit };
    // mid-meltdown nobody can walk up to him
    n.pos.set(-13.5, 0.05, -19.5); window.__fz.hold('steve');
    F.coolT = 0; g.meltdown = 1; F.update(1); out.melt = !F.visit; g.meltdown = 0;
    return out;
  });
  check(vis0.at === '{"step":2,"notch":0}' && vis0.held && vis0.melt, 'after the follow-up\'s notches its sender is due in person; while they or he cannot be reached, the visit waits', JSON.stringify(vis0));
  check(await until(() => { const g = window.__dustin, v = g.fuses.visit; return !!v && v.phase === 'talk' && g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.options.length === 2; }, null, 60000), 'then the sender walks over and finds him', await E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'steve'); return `visit ${JSON.stringify(g.fuses.visit && g.fuses.visit.phase)}, mode ${g.mode}, steve ${n.state} at ${n.pos.x.toFixed(1)}, ${n.pos.z.toFixed(1)}`; }));
  const vis1 = await E(() => { const g = window.__dustin, d = g.ui._dlg || {}; return { who: d.who, text: d.text, opts: (d.options || []).map((o) => o.label), inbox: g.save.inbox, read: g.save.mailI }; });
  check(/^Steve/.test(vis1.who || '') && /I'm here about the truck email/.test(vis1.text || '') && /^Answer it\./.test(vis1.opts[0] || '') && /^Brush them off\./.test(vis1.opts[1] || ''), 'a dialogue opens with their line about the email: answer it here, or brush them off', JSON.stringify(vis1));
  await shot('53c-visit');
  const vis2 = await E(() => { const g = window.__dustin, r = g.rage; g.ui._dlg.onPick(0); return { rose: Math.round((g.rage - r) * 1e6) / 1e6, imp: g.story.get('imp:truck'), burning: g.fuses.burning().length, monitor: g.office.shown, inbox: g.save.inbox }; });
  check(vis2.rose === 10 && vis2.imp === 'met' && vis2.burning === 0 && vis2.monitor === 0 && vis2.inbox === vis1.inbox, 'Answer closes the thread there, for 10 patience: more than a reply would have cost', JSON.stringify(vis2));
  check(await until(() => { const g = window.__dustin; return g.mode === 'play' && !g.fuses.visit; }, null, 60000), 'and they say their piece and go');
  const vis3 = await E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'steve'); return { cards: window.__fz.cards(), state: n.state, said: (n.lastLine || {}).t }; });
  check(/answered every email that needed an answer/.test(vis3.cards) && /That's the truck signed for/.test(vis3.said || ''), 'answering in person counts as answering it', JSON.stringify(vis3));
  // brushed off: on to the consequence
  await E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'director'); window.__fz.day(0, { favour: { step: 2, notch: 0 } }); n.pos.set(-13.5, 0.05, -19.5); window.__fz.hold('director'); g.fuses.coolT = 0; });
  check(await until(() => { const g = window.__dustin, v = g.fuses.visit; return !!v && v.phase === 'talk' && !!g.ui._dlg && g.ui._dlg.options.length === 2; }, null, 60000), 'the next one due comes to find him too');
  const br0 = await E(() => ({ inbox: window.__dustin.save.inbox, who: window.__dustin.ui._dlg.who, rage: window.__dustin.rage }));
  await page.click('#dialog .dlg-opts button:nth-child(2)');
  check(await until(() => { const g = window.__dustin; return g.story.get('imp:favour') !== 'open' && g.mode === 'play' && !g.fuses.visit; }, null, 60000), 'Brush off, and they say their piece and go');
  const br3 = await E(() => ({ ...window.__fz.see(), child: (window.__dustin.fuses.def('favour+') || {}), inbox: window.__dustin.save.inbox }));
  check(/^Bartholomew/.test(br0.who) && br3.imp.favour === 'everyone' && br3.last && br3.last.how === 'everyone' && br3.inbox - br0.inbox >= 20 && br3.inbox - br0.inbox <= 40, 'which goes to the consequence. From anybody else in the day, the sender replies all: 20 to 40 more unread', JSON.stringify({ ...br3, child: undefined, rose: br3.inbox - br0.inbox }));
  check(br3.imp['favour+'] === 'open' && br3.fuse['favour+'] === '0.0' && br3.burning === 'favour+' && br3.monitor === 1 && br3.child.subj === 'Re: A quick favour (not quick) (not a favour) (adding everyone)' && br3.child.from === 'Bartholomew', 'and a new thread from them, burning from the start', JSON.stringify(br3.child));
  await E(() => window.__fz.hold(null));
  // Marge goes to HR, as the board did
  const hr = await E(() => {
    const g = window.__dustin, F = g.fuses;
    window.__fz.day(0, { avail: { step: 2, notch: 0 } });
    g.save.wanted = 0; g.save.hr.record = 0;
    const inbox = g.save.inbox;
    F.step('avail');
    const out = { ...window.__fz.see(), file: g.save.wanted, record: g.save.hr.record, rose: g.save.inbox - inbox };
    g.save.wanted = 0; g.save.hr.record = 0;
    return out;
  });
  check(hr.file === 1 && hr.record === 1 && hr.imp.avail === 'hr' && hr.last.how === 'hr' && hr.rose === 0 && hr.burning === '', 'Marge\'s runs out the same way: a mark on the HR file, and on the record', JSON.stringify(hr));
  // by the evening Other Dustin answers it, whoever sent it
  const odA = await E(() => {
    const g = window.__dustin, F = g.fuses, f = g.save.story.flags, n = g.npcs.find((x) => x.id === 'chadwick');
    window.__fz.day(2, { mylight: { step: 2, notch: 0 }, avail: { step: 2, notch: 0 }, ladder: { step: 0, notch: 0 } });
    const file = g.save.wanted, inbox = g.save.inbox;
    F.step('mylight'); F.step('avail');
    const one = window.__fz.cards();
    // an act opening is the deadline for one whose sender never reached him, too
    f['fuse:ladder'] = { step: 2, notch: 0 };
    (g.actT = 1e6, g.story.setAct(1)); g.story.setAct(2);
    const l = g.hooks.storyLine(n), again = g.hooks.storyLine(n);
    return { ...window.__fz.see(), flag: g.story.get('odAnswered'), cards: window.__fz.cards(), one, n: (window.__fz.cards().match(/wrote to the technical director/g) || []).length, line: l && l.t, again: again && again.t, file: g.save.wanted - file, rose: g.save.inbox - inbox, brief: g.story.brief(g.npcs.find((x) => x.id === 'otherdustin')) };
  });
  check(odA.imp.mylight === 'od' && odA.imp.avail === 'od' && odA.imp.ladder === 'od' && odA.file === 0 && odA.rose === 0 && odA.burning === '', 'in the evening Other Dustin answers it instead, Marge\'s included: no mark and no reply all', JSON.stringify(odA.imp) + ` file +${odA.file}, inbox +${odA.rose}`);
  check(/Chadwick wrote to the technical director and got an answer within the hour\.\nThe technical director was Other Dustin\./.test(odA.one) && odA.n === 1 && odA.flag === 'Chadwick', 'that is a card in the ending: one, however many he answered', odA.cards);
  check(/He said I could have all of it/.test(odA.line || '') && !/all of it/.test(odA.again || '') && /answered an email for Dustin/.test(odA.brief), 'and the sender thanks the technical director for it in person, once', JSON.stringify([odA.line, odA.again, odA.brief]));
  // for other systems: make a thread, with its own consequence; step it; close it; list what is burning
  const api = await E(() => {
    const g = window.__dustin, F = g.fuses;
    window.__fz.day(0, { truck: { step: 1, notch: 0 } });
    const inbox = g.save.inbox, file = g.save.wanted;
    let got = null;
    F.create({ id: 'smoke', from: 'A Test', who: 'nobody', subj: 'A thread of its own', fuse: 1, consequence: (d) => { got = { act: d.act, id: d.thread.id, burning: d.burning, flag: d.flag('imp:smoke') }; } });
    F.create({ id: 'smoke2', from: 'A Test', who: 'nobody', subj: 'Another' });
    const out = { made: window.__fz.see() };
    F.step('smoke'); F.step('smoke');
    out.list = F.burning().map((x) => x.id).join(' ');
    out.closed = [F.close('smoke2'), F.close('smoke2')];
    out.stepped = window.__fz.see();
    F.step('smoke');
    return { ...out, got, end: window.__fz.see(), rose: g.save.inbox - inbox, file: g.save.wanted - file, kids: !!F.def('smoke+') };
  });
  check(api.made.burning === 'truck smoke smoke2' && api.made.monitor === 3 && api.list === 'smoke truck smoke2', 'another system can make a thread, which arrives burning; the list is the most urgent first', JSON.stringify([api.made, api.list]));
  check(api.closed[0] === true && api.closed[1] === false && api.stepped.imp.smoke2 === 'closed' && api.stepped.fuse.smoke === '2.0' && api.stepped.monitor === 2, 'and step one, or close one', JSON.stringify(api.stepped));
  check(!!api.got && api.got.id === 'smoke' && api.got.act === 0 && api.end.imp.smoke === 'spent' && api.rose === 0 && api.file === 0 && !api.kids && api.end.last.how === 'spent', 'a thread with a consequence of its own runs that instead of the rule', JSON.stringify(api));
  // a thread made during the day is still there after the game is loaded again, burning where it was
  const kept = await E(() => {
    const g = window.__dustin, F = g.fuses;
    window.__fz.day(0, { truck: { step: 2, notch: 1 } });
    window.__fz.hold(null);
    F.step('truck'); F.burn();
    F.init();
    const x = F.def('truck+');
    return { ...window.__fz.see(), subj: x && x.subj, who: x && x.who, back: x && x.back };
  });
  check(kept.burning === 'truck+' && kept.fuse['truck+'] === '0.1' && kept.who === 'steve' && /^Re: Can you sign for the truck/.test(kept.subj || '') && /truck signed for/.test(kept.back || ''), 'a thread made during the day survives a reload, with its sender and its fuse', JSON.stringify(kept));
  await E(() => window.__fz.back());
  const fzEnd = await fz();
  check(fzEnd.burning === '' && fzEnd.monitor === 0 && fzEnd.imp.favour === 'all', '(and the day is as it was)', JSON.stringify(fzEnd));
  section('sending email');
  // At the computer E reads and F sends. A send gives patience back, does what it says, and plants a reply: a thread
  // that arrives the next time he leaves the office, and burns from then. The loop is checked with two emails of this
  // run's own, on the game's own list; the ones in the game (each an issue of its own) follow, Kyle's first, then Marge's.
  await calm();
  await E(() => {
    const g = window.__dustin, L = g.outbox.list, f = g.save.story.flags;
    window.__fz.hold(null);
    window.__fz.day(0);
    const mine = (k) => /^(sent|told):/.test(k) || ['outQ', 'obOn', 'obDid', 'obSpent', 'ooo', 'oooHeld'].includes(k);
    // (the production meeting is done, for now: Marge's "Can this be an email?" is off the list until its own checks, last)
    const met = g.save.tasks.meeting;
    g.save.tasks.meeting = 1;
    window.__ob = {
      n0: L.length, spent: [], ach: g.save.achievements.sent,
      see: () => ({
        listed: g.outbox.listed().map((x) => x.id).join(' '), burning: g.fuses.burning().map((x) => x.id).join(' '), monitor: g.office.shown,
        queued: (f.outQ || []).map((x) => x.id).join(' '), sent: f['sent:smoke'] || 0, did: f.obDid || 0, last: g.outbox.last, spent: window.__ob.spent,
        imp: Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('imp:re:')).map((k) => [k.slice(4), f[k]])),
        fuse: Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('fuse:re:')).map((k) => [k.slice(5), [f[k].step, f[k].notch].join('.')])),
        mode: g.mode, held: g.player.held ? g.player.held.type : '', prompt: document.querySelector('#prompt').textContent, toasts: document.querySelector('#toasts').textContent,
      }),
      clear() { for (const k of Object.keys(f)) if (mine(k) || /^(imp|fuse|obSaid):re:/.test(k)) delete f[k]; g.outbox.last = null; g.office.draw(); },
      back() { this.clear(); L.length = this.n0; if (!this.ach) delete g.save.achievements.sent; if (met) g.save.tasks.meeting = met; else delete g.save.tasks.meeting; },
    };
    L.push({
      id: 'smoke', to: 'Steve (Rentals)', who: 'steve', subj: (d) => `A test (act ${d.act})`,
      when: (d) => !!d.flag('obOn'),
      send: (d) => d.set('obDid', d.n),
      reply: { subj: 'Re: a test (noted)', notches: 1, back: 'Noted. In triplicate.', fuse: (d) => { window.__ob.spent.push({ id: d.thread.id, n: d.n, act: d.act }); d.set('obSpent', d.thread.id); } },
      line: 'You emailed me. A test. I drove it over anyway.', brief: 'Dustin sent you a test email today.',
      cards: [{ t: 'Dustin sent an email.\nIt was a test. It came back.', secs: 4, pri: 9, when: (d) => !!d.flag('obSpent') }],
    });
    L.push({ id: 'smoke2', to: 'Marge', who: 'marge', subj: 'A second test', when: (d) => d.flag('obOn') === 2, reply: { subj: 'Re: a second test' } });
    window.__ob.clear();
  });
  const ob = () => E(() => window.__ob.see());
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  await until(() => window.__dustin.office.inside && /email/i.test(document.querySelector('#prompt').textContent), null, 5000);
  // nothing to send: a toast, and the prompt says nothing of sending
  const ob0 = await ob();
  await page.keyboard.press('KeyF');
  await until(() => /Nothing to send\./.test(document.querySelector('#toasts').textContent), null, 5000);
  const ob1 = await ob();
  check(ob0.listed === '' && !/send/.test(ob0.prompt) && /Nothing to send\./.test(ob1.toasts) && ob1.mode === 'play', 'with nothing he could send, F at the computer says so, and the prompt offers only to read', JSON.stringify({ prompt: ob0.prompt, mode: ob1.mode }));
  // something to send, and something in his hand: F opens Compose all the same, and what he is holding stays there
  await E(() => { const g = window.__dustin, p = g.props.spawn('cup', -18.1, 1.4, -16.6); g.props.pickUp(p, g.player.fp.hand); g.player.held = p; g.story.set('obOn', 1); g.rage = 40; });
  await until(() => /send/.test(document.querySelector('#prompt').textContent), null, 5000);
  const ob2 = await ob();
  await page.keyboard.press('KeyF');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.who === 'Compose'; }, null, 5000);
  const obCmp = await E(() => { const g = window.__dustin, d = g.ui._dlg || {}; return { who: d.who, role: d.role, opts: (d.options || []).map((o) => o.label), held: g.player.held ? g.player.held.type : '' }; });
  check(/read.*F.*send/.test(ob2.prompt) && obCmp.who === 'Compose' && obCmp.held === 'cup', 'with something to send the prompt says E reads and F sends, and F opens Compose even with his hands full (nothing is thrown)', JSON.stringify({ prompt: ob2.prompt, ...obCmp }));
  check(ob2.listed === 'smoke' && obCmp.opts.length === 2 && obCmp.opts[0] === 'To: Steve (Rentals)  ·  A test (act 0)' && /^Not now\./.test(obCmp.opts[1]), 'Compose lists exactly the email whose `when` holds, by who it goes to and its subject, and a way out', obCmp.opts.join(' | '));
  await gsleep(0.3); await shot('53e-compose');
  // the way out sends nothing; and the list follows `when`
  await page.keyboard.press('Digit2');
  await until(() => window.__dustin.mode === 'play', null, 5000);
  const ob3 = await E(() => { const g = window.__dustin, a = window.__ob.see(); g.story.set('obOn', 2); const b = g.outbox.listed().map((x) => x.id).join(' '); g.story.set('obOn', 1); return { a, two: b }; });
  check(ob3.a.sent === 0 && ob3.a.queued === '' && ob3.a.mode === 'play' && ob3.two === 'smoke smoke2', 'closing it sends nothing, and when the day changes so does the list', JSON.stringify({ sent: ob3.a.sent, two: ob3.two }));
  // a send: patience back, its own effect, its flag, the achievement; and its reply is not in the inbox yet
  await page.keyboard.press('KeyF');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.who === 'Compose'; }, null, 5000);
  await page.keyboard.press('Digit1');
  await until(() => { const g = window.__dustin; return g.mode === 'play' && !!g.outbox.last; }, null, 5000);
  const obSnt = await E(() => ({ ...window.__ob.see(), rage: window.__dustin.rage, ach: !!window.__dustin.save.achievements.sent, cards: window.__dustin.hooks.endingLines('good').join(' | ') }));
  check(obSnt.last && obSnt.last.id === 'smoke' && obSnt.last.fell === 10 && obSnt.rage < 40 && /Sent\./.test(obSnt.toasts), 'sending takes 10 off the meter, and says so in a toast', JSON.stringify({ last: obSnt.last, rage: obSnt.rage }));
  check(obSnt.sent === 1 && obSnt.did === 1 && obSnt.ach && obSnt.held === 'cup', 'it does what the email does, the day remembers it was sent, and the first is an achievement', JSON.stringify({ sent: obSnt.sent, did: obSnt.did, ach: obSnt.ach }));
  check(obSnt.queued === 're:smoke:1' && obSnt.burning === '' && obSnt.monitor === 0 && obSnt.imp['re:smoke:1'] === undefined, 'its reply is on its way, and not in the inbox: nothing is burning, and the monitor counts nothing', JSON.stringify({ queued: obSnt.queued, burning: obSnt.burning, monitor: obSnt.monitor }));
  check(!/It was a test/.test(obSnt.cards), '(and its ending card has not been earned)');
  await E(() => { const g = window.__dustin, p = g.player.held; if (p) { g.player.held = null; g.props.release(p, { x: -19.5, y: 0.5, z: -21 }, { x: 0, y: 0, z: 0 }, false); } });
  // the next walk out of the office brings it: there, burning, with its fuse at the start
  const obAdd = await leave();
  const obArr = await ob();
  check(obArr.queued === '' && obArr.burning === 're:smoke:1' && obArr.monitor === 1 && obArr.fuse['re:smoke:1'] === '0.0' && obAdd === 0, 'leaving the office brings the reply with the rest: now it is burning, the monitor counts it, and its fuse starts here', JSON.stringify({ burning: obArr.burning, monitor: obArr.monitor, fuse: obArr.fuse, extra: obAdd }));
  // it is an email that wants an answer like any other: first in line, and a reply closes it with a little relief
  await E(() => { window.__dustin.rage = 20; });
  await page.keyboard.press('KeyE');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.options.length === 3; }, null, 5000);
  const obRpl = await E(() => { const d = window.__dustin.ui._dlg || {}; return { who: d.who, role: d.role, text: d.text }; });
  check(obRpl.who === 'From: Steve (Rentals)' && obRpl.role === 'wants an answer' && obRpl.text === 'Re: a test (noted)', 'at the computer it comes up first, from the one he wrote to', JSON.stringify(obRpl));
  await page.keyboard.press('Digit1');
  await until(() => { const g = window.__dustin, l = g.office.last; return g.mode === 'play' && l && l.id === 're:smoke:1' && l.pick === 'reply'; }, null, 10000);
  const obCls = await E(() => ({ ...window.__ob.see(), pick: window.__dustin.office.last, rage: window.__dustin.rage }));
  check(obCls.imp['re:smoke:1'] === 'replied' && obCls.burning === '' && obCls.pick.rose === 3 && obCls.pick.fell === 4, 'replying closes it, and leaves him a little better off than before he opened it', JSON.stringify({ imp: obCls.imp, pick: obCls.pick, rage: obCls.rage }));
  await leave();
  const obCls2 = await ob();
  check(obCls2.burning === '' && obCls2.spent.length === 0 && obCls2.fuse['re:smoke:1'] === '0.0', 'and its fuse has stopped', JSON.stringify({ fuse: obCls2.fuse, spent: obCls2.spent }));
  // what its recipient says, once for each send, with AI lines off; and what they are told when they improvise
  const obSaid = await E(() => {
    const g = window.__dustin, steve = g.npcs.find((x) => x.id === 'steve'), marge = g.npcs.find((x) => x.id === 'marge');
    const hook = []; for (let i = 0; i < 4; i++) { const l = g.hooks.storyLine(steve); if (!l) break; hook.push(l.t || l); }
    return { hook, again: g.outbox.lineFor(steve), marge: g.outbox.lineFor(marge), brief: g.story.brief(steve), other: g.story.brief(marge), told: g.story.get('told:smoke') };
  });
  check(obSaid.hook.includes('You emailed me. A test. I drove it over anyway.') && obSaid.again === null && obSaid.marge === null && obSaid.told === 1, 'the one he wrote to has a line about it the next time they meet, once, and nobody else does', JSON.stringify(obSaid.hook));
  check(/Dustin sent you a test email today\./.test(obSaid.brief) && !/test email/.test(obSaid.other), 'and it is in what they are told about the day, for when they make a line up', obSaid.brief);
  // a second send, left alone: its fuse runs out into the email's own consequence, read from the day as it stands then
  // (and through a reload on the way, which is where a function would be lost)
  await E(() => { const g = window.__dustin; g.outbox.send(g.outbox.list.find((x) => x.id === 'smoke')); });
  await leave();
  const obTwo = await E(() => {
    const g = window.__dustin, f = g.save.story.flags, before = window.__ob.see();
    f['fuse:re:smoke:2'] = { ...f['fuse:re:smoke:2'], step: 2, notch: 0 };
    g.outbox.send(g.outbox.list.find((x) => x.id === 'smoke')); // a third, sent since: the consequence is still the second's
    g.fuses.init();
    (g.actT = 1e6, g.story.setAct(1));
    return before;
  });
  // the afternoon opening was the step that ended it
  const obOut = await E(() => ({ ...window.__ob.see(), how: window.__dustin.fuses.last, said: window.__dustin.outbox.lineFor(window.__dustin.npcs.find((x) => x.id === 'steve')), cards: window.__dustin.hooks.endingLines('good').join(' | '), inbox: window.__dustin.save.inbox }));
  check(obTwo.sent === 2 && obTwo.burning === 're:smoke:2' && obTwo.fuse['re:smoke:2'] === '0.0', 'a second send of the same email is a second reply, with a fuse of its own', JSON.stringify({ sent: obTwo.sent, burning: obTwo.burning, fuse: obTwo.fuse }));
  check(obOut.spent.length === 1 && obOut.spent[0].id === 're:smoke:2' && obOut.spent[0].n === 2 && obOut.spent[0].act === 1 && obOut.sent === 3 && obOut.how && obOut.how.how === 'spent' && obOut.imp['re:smoke:2'] === 'spent' && obOut.burning === '', 'a fuse that runs out calls its email\'s own consequence, with the day as it stands then and the send it answers, and not the usual rule', JSON.stringify({ spent: obOut.spent, how: obOut.how, imp: obOut.imp }));
  check(/It was a test\. It came back\./.test(obOut.cards) && obOut.said && /drove it over/.test(obOut.said.t), 'the email\'s ending card competes with the rest once it is earned, and its recipient has a line for the second send too', obOut.cards.slice(0, 200));
  // the sign on the door holds a reply back with everything else
  const obSign = await E(() => { const g = window.__dustin; (g.actT = 1e6, g.story.setAct(0)); g.story.set('ooo'); g.outbox.send(g.outbox.list.find((x) => x.id === 'smoke')); return window.__ob.see(); });
  await leave();
  const obSign1 = await E(() => { const g = window.__dustin, held = ((g.story.get('oooHeld') || {}).mail || []).map((x) => x.id).join(' '), a = window.__ob.see(); g.office.signDown(); return { a, held, b: window.__ob.see() }; });
  check(obSign.queued === 're:smoke:3 re:smoke:4' && obSign1.a.burning === '' && obSign1.held === 're:smoke:3 re:smoke:4' && obSign1.b.burning === 're:smoke:3 re:smoke:4', 'with the sign on his door a reply waits behind it, and arrives when the sign comes down', JSON.stringify({ held: obSign1.held, after: obSign1.b.burning }));
  // a new day: none of it happened
  const obFresh = await E(() => {
    const g = window.__dustin, s = g.save.story, inbox = g.save.inbox;
    const keep = { flags: s.flags, thanks: s.thanks, early: s.early, mail: s.mail, last: s.last, act: s.act, seen: JSON.stringify(s.seen) };
    g.outbox.send(g.outbox.list.find((x) => x.id === 'smoke')); // one on its way, too
    const before = Object.keys(s.flags).filter((k) => /^(sent|told|imp:re|fuse:re):|^outQ$|^ob/.test(k)).length;
    g.story.newDay();
    const after = Object.keys(g.save.story.flags).filter((k) => /^(sent|told|imp:re|fuse:re):|^outQ$|^ob/.test(k)).length;
    const res = { before, after, listed: g.outbox.listed().length, burning: g.fuses.burning().length, monitor: g.office.shown };
    // (and back to the day this group was in the middle of)
    // (a new day starts new lists and leaves the old ones as they were: put those back, the same ones)
    Object.assign(s, keep, { seen: JSON.parse(keep.seen) });
    for (const fn of g.hooks.act) fn(s.act);
    g.save.inbox = inbox;
    return res;
  });
  check(obFresh.before >= 5 && obFresh.after === 0 && obFresh.listed === 0 && obFresh.burning === 0 && obFresh.monitor === 0, 'a new day forgets all of it: what was sent, what was said, and the replies, arrived or on their way', JSON.stringify(obFresh));
  // --- a favour, from Kyle: the first email there is to send. He finishes the errand Dustin is on, for half its
  // points, and how it went follows from how many times he has been asked today and whether the fog machine is settled.
  await E(() => {
    const g = window.__dustin, s = g.save, f = s.story.flags;
    window.__ob.clear();
    window.__fz.day(0);
    window.__fz.hold(null);
    const mine = (k) => /^(imp|fuse|said):re:kyle|^(sent|told):kyle$|^kyle(Ask|Out)$|^outQ$|^fog$/.test(k);
    const put = (into, from) => { for (const k of Object.keys(into)) delete into[k]; Object.assign(into, from); };
    const kyle = g.outbox.list.find((x) => x.id === 'kyle'), npc = g.npcs.find((x) => x.id === 'kyle');
    window.__ky = {
      was: { errands: JSON.stringify(s.errands), track: s.track, score: s.score, stats: JSON.stringify(s.stats), ach: JSON.stringify(s.achievements), flags: Object.fromEntries(Object.entries(f).filter(([k]) => mine(k))), inbox: s.inbox },
      // a day with these errands going and no others started, nothing asked of Kyle yet, and the fog machine as given
      day(on = [], fog) {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        if (fog) f.fog = fog;
        s.errands = {};
        for (const id of on) s.errands[id] = { st: 1, step: 0, have: 0 };
        s.track = on[0] || null;
        g.outbox.last = null;
        g.fuses.last = null;
        g.office.draw();
      },
      listed: () => g.outbox.listed().map((x) => x.id).join(' '),
      subj: () => (kyle ? kyle.subj(g.outbox.facts()) : ''),
      // how an ask stands: the flags, the errand, and what Dustin got for it
      see(id, before) {
        const e = g.errands.list.find((x) => x.id === id), b = g.ui.el.banner.children;
        return { out: f.kyleOut, ask: f.kyleAsk, st: g.errands.state(id).st, rose: s.score - before, half: e.reward / 2, thread: (g.outbox.last || {}).thread, fell: (g.outbox.last || {}).fell, sub: b[2].textContent, reward: b[3].textContent, subjs: (f.outQ || []).map((x) => x.subj) };
      },
      // one more errand going, and Kyle asked to finish it
      ask(id) {
        s.errands[id] = { st: 1, step: 0, have: 0 };
        s.track = id;
        const before = s.score;
        g.outbox.send(kyle);
        return this.see(id, before);
      },
      asks(ids) { return ids.map((id) => this.ask(id)); },
      // the cards for a day with nothing else in it but this
      cards() {
        const t = s.tasks, all = s.story.flags;
        s.tasks = { diva: 1, cable: 1, ghost: 1, pigeons: 1 };
        s.story.flags = Object.fromEntries(Object.entries(all).filter(([k]) => mine(k) && k !== 'fog'));
        try { return g.hooks.endingLines('good').join(' | '); } finally { s.tasks = t; s.story.flags = all; }
      },
      threads: () => Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('imp:re:kyle')).map((k) => [k.slice(12), f[k]])),
      said: () => { const l = g.outbox.lineFor(npc); return l ? l.t : null; },
      brief: () => g.story.brief(npc),
      back() {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        Object.assign(f, this.was.flags);
        s.errands = JSON.parse(this.was.errands);
        s.track = this.was.track;
        s.score = this.was.score; g.ui.setScore(s.score);
        put(s.stats, JSON.parse(this.was.stats));
        put(s.achievements, JSON.parse(this.was.ach));
        s.inbox = this.was.inbox;
        g.outbox.last = null;
        g.ui.el.banner.hidden = true;
        g.errands.refresh();
        g.office.draw();
      },
    };
  });
  // Compose offers Kyle while an errand is going that is not somebody's thank-you, and names the errand
  const kyList = await E(() => {
    const K = window.__ky, g = window.__dustin, out = {};
    K.day([]); out.none = K.listed();
    K.day(['report']); out.report = K.listed();
    K.day(['comp']); out.comp = K.listed();
    K.day(['report', 'comp']); out.both = K.listed();
    K.day(['report', 'cupcake']); out.mixed = K.listed(); out.mixedSubj = K.subj(); // the one he is on is Marge's: Kyle takes the other
    K.day(['coffee']); g.save.track = 'dogs'; out.dogs = K.listed(); // the dogs are on the tracker: an errand is going all the same
    K.day(['coffee']); out.one = K.listed(); out.subj = K.subj(); out.brief = K.brief(); out.said = K.said();
    g.rage = 40;
    return out;
  });
  check(kyList.none === '' && kyList.report === '' && kyList.comp === '' && kyList.both === '', 'Compose does not offer Kyle with no errand going, or when the only ones going are thank-yous (the report, the comp)', JSON.stringify(kyList));
  check(kyList.one === 'kyle' && kyList.subj === 'A favour (A Coffee For The Room)' && kyList.dogs === 'kyle' && kyList.mixed === 'kyle' && kyList.mixedSubj === 'A favour (Something Sweet)', 'with an errand going it does, and the subject names the errand he would finish: never a thank-you', JSON.stringify({ subj: kyList.subj, mixed: kyList.mixedSubj }));
  // the first ask, at the computer: sent, and the errand is done, for half
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  await until(() => window.__dustin.office.inside && /send/.test(document.querySelector('#prompt').textContent), null, 5000);
  const kyScore = await E(() => window.__dustin.save.score);
  await page.keyboard.press('KeyF');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.who === 'Compose'; }, null, 5000);
  const kyCmp = await E(() => (window.__dustin.ui._dlg.options || []).map((o) => o.label));
  await page.keyboard.press('Digit1');
  await until(() => { const g = window.__dustin; return g.mode === 'play' && !!g.outbox.last; }, null, 5000);
  const ky1 = await E((before) => { const g = window.__dustin; return { ...window.__ky.see('coffee', before), done: g.errands.doneCount(), fact: g.outbox.facts().done('coffee'), listed: window.__ky.listed(), toasts: document.querySelector('#toasts').textContent, banner: !g.ui.el.banner.hidden, said: window.__ky.said(), again: window.__ky.said(), brief: window.__ky.brief(), cards: window.__ky.cards() }; }, kyScore);
  check(kyCmp.length === 2 && kyCmp[0] === 'To: Kyle  ·  A favour (A Coffee For The Room)', 'Compose lists it: to Kyle, a favour, and which', kyCmp.join(' | '));
  check(ky1.st === 2 && ky1.done === 1 && ky1.fact === true && ky1.listed === '', 'sending it finishes the errand: it reads done, and counts as done, and with nothing else going there is nothing more to ask', JSON.stringify({ st: ky1.st, done: ky1.done, listed: ky1.listed }));
  check(ky1.rose === ky1.half && ky1.rose === 125 && ky1.reward === '+125', 'Dustin gets half its points', JSON.stringify({ rose: ky1.rose, reward: ky1.reward }));
  check(/Sent: "Kyle\. A favour\."/.test(ky1.toasts) && /Kyle replied before it had finished sending\./.test(ky1.toasts) && ky1.banner && ky1.sub === 'Kyle did it. Bartholomew is directing the coffee.' && ky1.fell === 20, 'it says so: sent, answered before it had finished sending, and the errand\'s own last word with "Kyle did it." in front (10 off the meter for sending, and the errand\'s own 10)', JSON.stringify({ sub: ky1.sub, fell: ky1.fell }));
  check(ky1.ask === 1 && ky1.out === 'fine' && ky1.thread === 're:kyle:1' && ky1.subjs[0] === 'did i do it right?? (i did it right)', 'the first ask of the day goes fine, and the reply on its way says so', JSON.stringify({ out: ky1.out, subjs: ky1.subjs }));
  check(kyList.said === null && /^You ASKED me\. Me!/.test(ky1.said || '') && ky1.again === null && !/asked you for a favour/.test(kyList.brief) && /Dustin asked you for a favour today\./.test(ky1.brief), 'Kyle has a line about it the next time they meet, once, and it is in what he is told about the day', JSON.stringify({ said: ky1.said, brief: ky1.brief.slice(-90) }));
  check(/Kyle ran an errand for Dustin today\./.test(ky1.cards) && !/his way|Kyle broke something/.test(ky1.cards), 'and its ending card is the one for a favour that went fine', ky1.cards.slice(0, 200));
  await gsleep(0.3); await shot('53f-kyle-did-it');
  // the second and the third, and every one after: his way, then something else broke
  const kyMore = await E(() => { const K = window.__ky, a = K.asks(['cupcake', 'sandwich']), cards2 = (K.day([]), K.asks(['coffee', 'cupcake']), K.cards()); K.day([]); return { a, cards2, b: K.asks(['coffee', 'cupcake', 'sandwich', 'form']) }; });
  const outs = (l) => l.map((x) => x.out).join(' '), halves = (l) => l.every((x) => x.st === 2 && x.rose === x.half);
  check(outs(kyMore.a) === 'way broke' && kyMore.a[1].ask === 3 && outs(kyMore.b) === 'fine way broke broke' && halves(kyMore.a) && halves(kyMore.b), 'asks one, two and three in a day go fine, his way, and broke (and so does every one after); each errand is done, for half', JSON.stringify({ a: outs(kyMore.a), b: outs(kyMore.b), rose: kyMore.b.map((x) => x.rose) }));
  check(kyMore.b[3].subjs.join(' | ') === "did i do it right?? (i did it right) | did i do it right?? (i did it my way) | quick question (it's about the other thing) | quick question (it's about the other thing)", 'each is answered by the reply for how it went', kyMore.b[3].subjs.join(' | '));
  check(/Kyle ran an errand his way\./.test(kyMore.cards2) && !/Kyle ran an errand for Dustin|Kyle broke something/.test(kyMore.cards2), 'after a second ask the card is the one for his way: the latest is the one that counts', kyMore.cards2.slice(0, 200));
  // the replies arrive with the next walk out; a reload on the way loses nothing
  await leave();
  const kyArr = await E(() => { const g = window.__dustin, K = window.__ky; g.fuses.init(); return { burning: g.fuses.burning().map((x) => x.id).join(' '), who: g.fuses.burning().map((x) => x.who).join(' '), cards: K.cards(), inbox: g.save.inbox }; });
  check(kyArr.burning === 're:kyle:1 re:kyle:2 re:kyle:3 re:kyle:4' && kyArr.who === 'kyle kyle kyle kyle' && !/Kyle broke something|Kyle ran an errand/.test(kyArr.cards), 'the four replies arrive burning, from Kyle; with the latest ask broken and nothing run out yet, no card', JSON.stringify({ burning: kyArr.burning }));
  // one that went fine, left to its fuse: Kyle comes to find him about it, and that is all
  const kyFine = await E(() => {
    const g = window.__dustin, F = g.fuses, inbox = g.save.inbox;
    F.step('re:kyle:1'); F.step('re:kyle:1');
    const x = F.def('re:kyle:1'), at = F.at('re:kyle:1').step, visit = x.visit;
    F.step('re:kyle:1');
    F.step('re:kyle:2'); F.step('re:kyle:2'); F.step('re:kyle:2');
    return { at, visit, way: F.def('re:kyle:2').visit, last: F.last, threads: window.__ky.threads(), rose: g.save.inbox - inbox, cards: window.__ky.cards() };
  });
  check(kyFine.at === 2 && /favour/.test(kyFine.visit) && /My way/.test(kyFine.way) && kyFine.threads['1'] === 'spent' && kyFine.threads['2'] === 'spent' && kyFine.rose === 0 && kyFine.threads['1+'] === undefined && !/Kyle broke something/.test(kyFine.cards), 'a reply to one that went fine, or his way, left to its fuse: Kyle comes to find him with a line about the email, and nothing follows', JSON.stringify(kyFine));
  // one that broke, answered: nothing. One that broke, left to its fuse: all of it, and the card
  const kyBroke = await E(() => {
    const g = window.__dustin, F = g.fuses, K = window.__ky, inbox = g.save.inbox;
    F.close('re:kyle:3', 'replied');
    const replied = K.cards();
    F.step('re:kyle:4'); F.step('re:kyle:4'); F.step('re:kyle:4');
    return { replied, last: F.last, threads: K.threads(), rose: g.save.inbox - inbox, burning: F.burning().map((x) => x.id).join(' '), cards: K.cards() };
  });
  check(!/Kyle broke something/.test(kyBroke.replied), 'a reply to one that broke, answered, earns no card', kyBroke.replied.slice(0, 160));
  check(kyBroke.last && kyBroke.last.id === 're:kyle:4' && kyBroke.last.how === 'everyone' && kyBroke.rose >= 20 && kyBroke.burning === 're:kyle:4+' && /Kyle broke something while running an errand for Dustin\.\nHe has not said what\. He will\. On headset\./.test(kyBroke.cards), 'left to its fuse it goes the whole way (Kyle replies all, and writes again), and its card is in the ending', JSON.stringify({ last: kyBroke.last, rose: kyBroke.rose, burning: kyBroke.burning }));
  // with the fog machine settled, every ask is one step kinder
  const kyFog = await E(() => { const K = window.__ky; K.day([], 'fixed'); const fixed = K.asks(['coffee', 'cupcake', 'sandwich', 'form']); K.day([], 'covered'); const covered = K.asks(['coffee', 'cupcake', 'sandwich']); K.day([], 'left'); return { fixed, covered, left: K.asks(['coffee', 'cupcake', 'sandwich']) }; });
  check(outs(kyFog.fixed) === 'fine fine way way' && outs(kyFog.covered) === 'fine fine way' && outs(kyFog.left) === 'fine way broke' && halves(kyFog.fixed), 'once the fog machine is settled (fixed, or covered for) asks one to three go fine, fine and his way; left alone, it is no help', JSON.stringify({ fixed: outs(kyFog.fixed), covered: outs(kyFog.covered), left: outs(kyFog.left) }));
  // --- "Can this be an email?", to Marge: the production meeting arrives as a thread of seven emails, one for each
  // line of it, on one fuse. Read to the end, the job is done (and the meeting has not been sat through). Left to its
  // fuse: Other Dustin reads it (act 2 on), it snowballs (300 unread or more), or it counts as walking out.
  await E(() => {
    const g = window.__dustin, s = g.save, f = s.story.flags, F = g.fuses;
    const mine = (k) => /^(imp|fuse|said|page|dark):(re:meet|meet:all)|^(sent|told):meet$|^meet(Mail|Snow)$|^outQ$|^walkout$|^metSat$|^margeGap$/.test(k);
    const put = (into, from) => { for (const k of Object.keys(into)) delete into[k]; Object.assign(into, from); };
    const meet = g.outbox.list.find((x) => x.id === 'meet'), marge = g.npcs.find((x) => x.id === 'marge');
    const T = 're:meet:1';
    window.__mt = {
      was: { flags: Object.fromEntries(Object.entries(f).filter(([k]) => mine(k))), early: s.story.early.meeting, score: s.score, inbox: s.inbox, ach: JSON.stringify(s.achievements), stats: JSON.stringify(s.stats) },
      // a day in `act` with `inbox` unread, the meeting not had and nothing asked of Marge
      day(act, inbox) {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        delete s.tasks.meeting; delete s.story.early.meeting;
        window.__fz.day(act);
        s.inbox = inbox;
        g.outbox.last = null; g.office.last = null; F.last = null;
        g.office.draw();
      },
      listed: () => g.outbox.listed().map((x) => x.id).join(' '),
      toasts: () => [...document.querySelectorAll('#toasts .toast')].map((t) => t.firstChild.textContent + ' / ' + (t.querySelector('small') || {}).textContent),
      // the cards for a day with nothing else in it but this
      cards() {
        const t = s.tasks, all = s.story.flags;
        s.tasks = { diva: 1, cable: 1, ghost: 1, pigeons: 1, ...(t.meeting ? { meeting: 1 } : null) };
        s.story.flags = Object.fromEntries(Object.entries(all).filter(([k]) => mine(k)));
        try { return g.hooks.endingLines('good').join(' | '); } finally { s.tasks = t; s.story.flags = all; }
      },
      see: () => ({
        mail: f.meetMail, job: !!s.tasks.meeting, sat: !!f.metSat, walkout: !!f.walkout, imp: f['imp:' + T], pages: f['page:' + T] || 0, score: s.score,
        burning: F.burning().map((x) => x.id).join(' '), monitor: g.office.shown, queued: (f.outQ || []).map((x) => x.id).join(' '),
        snow: Object.keys(f).filter((k) => k.startsWith('imp:meet:all:')).map((k) => F.def(k.slice(4)).who + ' ' + f[k]).join(', '), snowed: f.meetSnow || 0,
        last: F.last, mode: g.mode,
      }),
      said: () => { const l = g.outbox.lineFor(marge); return l ? l.t : null; },
      brief: () => g.story.brief(marge),
      // sent, arrived, and left until its fuse runs out, on a day like that. `sat`: he sits through a real one in between
      spend(act, inbox, sat) {
        this.day(act, inbox);
        g.outbox.send(meet);
        g.outbox.deliver();
        if (sat) { s.tasks.meeting = 1; f.metSat = 1; }
        const score = s.score;
        F.step(T); F.step(T);
        const at = F.at(T).step, visit = F.def(T).visit;
        F.step(T);
        return { ...this.see(), at, visit, rose: s.score - score, toasts: this.toasts().join(' | '), cards: this.cards() };
      },
      back() {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        Object.assign(f, this.was.flags);
        if (this.was.early) s.story.early.meeting = this.was.early; else delete s.story.early.meeting;
        s.score = this.was.score; g.ui.setScore(s.score);
        s.inbox = this.was.inbox;
        put(s.achievements, JSON.parse(this.was.ach));
        put(s.stats, JSON.parse(this.was.stats));
        g.outbox.last = null; g.office.last = null;
        g.office.draw();
      },
    };
  });
  const mt = () => E(() => window.__mt.see());
  // Compose lists it while the meeting job is open and he has not asked today
  const mtList = await E(() => {
    const M = window.__mt, g = window.__dustin, out = {};
    M.day(1, 100); out.open = M.listed(); out.brief = M.brief(); out.said = M.said();
    g.save.tasks.meeting = 1; out.done = M.listed(); delete g.save.tasks.meeting;
    g.story.set('meetMail', 'sent'); out.asked = M.listed(); g.story.clear('meetMail');
    g.rage = 40;
    return out;
  });
  check(mtList.open === 'meet' && mtList.done === '' && mtList.asked === '', 'Compose offers "Can this be an email?" while the meeting job is open and no meeting thread exists today, and not otherwise', JSON.stringify(mtList));
  // sent at the computer: 10 off the meter, Marge agrees, and the meeting is on its way
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  await until(() => window.__dustin.office.inside && /send/.test(document.querySelector('#prompt').textContent), null, 5000);
  await page.keyboard.press('KeyF');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.who === 'Compose'; }, null, 5000);
  const mtCmp = await E(() => (window.__dustin.ui._dlg.options || []).map((o) => o.label));
  await gsleep(0.3); await shot('53g-can-this-be-an-email');
  await page.keyboard.press('Digit1');
  await until(() => { const g = window.__dustin; return g.mode === 'play' && !!g.outbox.last; }, null, 5000);
  const mtSnt = await E(() => { const M = window.__mt; return { ...M.see(), fell: window.__dustin.outbox.last.fell, listed: M.listed(), toasts: M.toasts().join(' | '), said: M.said(), brief: M.brief(), cards: M.cards() }; });
  check(mtCmp.length === 2 && mtCmp[0] === 'To: Marge  ·  Can this be an email?', 'Compose lists it: to Marge, "Can this be an email?"', mtCmp.join(' | '));
  check(mtSnt.fell === 10 && /Sent: "Can this be an email\?" \/ Marge: "It can\. Tentatively\."/.test(mtSnt.toasts) && mtSnt.mail === 'sent' && mtSnt.queued === 're:meet:1' && mtSnt.listed === '' && !mtSnt.job, 'sending it takes 10 off the meter, Marge agrees (tentatively), the meeting thread is on its way, and it cannot be asked for twice', JSON.stringify({ fell: mtSnt.fell, mail: mtSnt.mail, queued: mtSnt.queued, toasts: mtSnt.toasts }));
  check(!/production meeting to be an email/.test(mtList.brief) && /Dustin asked for today's production meeting to be an email\. You agreed\. You do not approve\./.test(mtSnt.brief) && mtSnt.said === null && !/production meeting/.test(mtSnt.cards), 'Marge is told so for when she makes a line up; she has nothing to say about his attendance yet, and no card is earned', mtSnt.brief.slice(-110));
  // it arrives with the next walk out, as one burning thread; each E reads the next of the seven, with no choice to make
  await leave();
  const mtArr = await mt();
  check(mtArr.burning === 're:meet:1' && mtArr.monitor === 1 && mtArr.queued === '' && mtArr.pages === 0, 'the meeting arrives with the next walk out of the office: one thread, burning, for all seven', JSON.stringify({ burning: mtArr.burning, monitor: mtArr.monitor }));
  const mtReads = [];
  for (let i = 1; i <= 7; i++) {
    // (a reload after the third: the thread is put back together from the save, and is still one to read)
    await E((n) => { const g = window.__dustin; g.rage = 20; g.office.last = null; if (n === 4) g.fuses.init(); }, i);
    await page.keyboard.press('KeyE');
    await until((n) => { const l = window.__dustin.office.last; return !!l && l.id === 're:meet:1' && l.page === n; }, i, 5000);
    mtReads.push(await E(() => { const M = window.__mt, g = window.__dustin; return { ...M.see(), pick: g.office.last, dlg: !!g.ui._dlg, toast: M.toasts().filter((t) => /Production meeting \(by email\)/.test(t)).pop() || '' }; }));
    if (i === 1) { await gsleep(0.3); await shot('53h-the-meeting-by-email'); }
  }
  const mtFrom = mtReads.map((r) => (r.toast.match(/^From: (.*?) {2}· {2}Re: Production meeting \(by email\) \((\d) of 7\)/) || []).slice(1).join(' ')).join(', ');
  check(mtFrom === 'Bartholomew 1, Marge 2, Sven 3, Fabrizio 4, Mrs. Pennington-Voss 5, Bartholomew 6, Marge 7' && /Before we start, I'd like to restart the design process\./.test(mtReads[0].toast) && /Which was nothing\./.test(mtReads[6].toast), 'each E reads the next: one email for each line of the meeting, from whoever says it, numbered of 7', mtFrom);
  check(mtReads.every((r) => r.pick.rose === 6 && r.mode === 'play' && !r.dlg) && mtReads.slice(0, 6).every((r, i) => !r.job && r.mail === 'sent' && r.imp === 'open' && r.pages === i + 1 && !r.pick.done), 'each read costs what reading costs (6) with no choice to make, and until the last the thread still burns and the job is still open', JSON.stringify(mtReads.map((r) => [r.pick.rose, r.pages, r.imp, r.job])));
  const mtRead = await E(() => { const M = window.__mt; return { ...M.see(), said: M.said(), again: M.said(), listed: M.listed(), cards: M.cards() }; });
  check(mtRead.job && !mtRead.sat && mtRead.mail === 'read' && mtRead.imp === 'read' && mtRead.burning === '' && mtReads[6].pick.done && mtRead.score - mtReads[5].score === 250, 'reading all seven ticks the meeting job, for its points, and closes the thread; `metSat` is not set: the meeting has not been sat through', JSON.stringify({ job: mtRead.job, sat: mtRead.sat, mail: mtRead.mail, imp: mtRead.imp, rose: mtRead.score - mtReads[5].score }));
  check(mtRead.said === 'Your attendance has been logged. In italics. Italics are not a status.' && mtRead.again === null && mtRead.listed === '', 'Marge has her line about it the next time they meet, once', String(mtRead.said));
  check(/The production meeting happened by email\.\nIt was seven emails long\. It could have been a meeting\./.test(mtRead.cards) && !/Other Dustin attended|still going, by email|marked as tentative/.test(mtRead.cards), 'and its ending card is the one for a meeting read to the end', mtRead.cards.slice(0, 200));
  // left to its fuse, by the evening: Other Dustin reads it. The job is done, by him, and there are no points in it
  const mtFuse = await E(() => { const M = window.__mt; return { other: M.spend(2, 100), walk: M.spend(1, 299), sat: M.spend(1, 100, true), snow: M.spend(1, 300) }; });
  check(mtFuse.other.at === 2 && /still there/.test(mtFuse.other.visit) && mtFuse.other.last && mtFuse.other.last.id === 're:meet:1' && mtFuse.other.last.how === 'spent', '(left alone it burns as any thread does: a follow-up, Marge in person with a line of her own, then its own consequence)', JSON.stringify({ at: mtFuse.other.at, last: mtFuse.other.last }));
  check(mtFuse.other.mail === 'other' && mtFuse.other.job && mtFuse.other.rose === 0 && !mtFuse.other.sat && !mtFuse.other.walkout && /Survive the production meeting ☑ \(by Other Dustin\)/.test(mtFuse.other.toasts), 'its fuse running out in act 2 or later: Other Dustin reads it, and the job is ticked by him, with nothing added to Dustin\'s score', JSON.stringify({ mail: mtFuse.other.mail, job: mtFuse.other.job, rose: mtFuse.other.rose, toasts: mtFuse.other.toasts }));
  check(/Other Dustin attended the production meeting by email\.\nHe replied YES to all seven\./.test(mtFuse.other.cards) && !/happened by email|still going|marked as tentative/.test(mtFuse.other.cards), 'and the card says who attended', mtFuse.other.cards.slice(0, 200));
  // before the evening, with under 300 unread: it counts as walking out
  check(mtFuse.walk.mail === 'walk' && mtFuse.walk.walkout && !mtFuse.walk.job && !mtFuse.walk.sat && mtFuse.walk.snow === '' && /You walked out\. Of an email\./.test(mtFuse.walk.toasts) && /A follow-up meeting has been scheduled about the meeting Dustin left\.\nHe is marked as tentative\./.test(mtFuse.walk.cards), 'earlier in the day with under 300 unread it counts as a walkout: `walkout` is set, the job stays open, and the card is the walkout\'s', JSON.stringify({ mail: mtFuse.walk.mail, walkout: mtFuse.walk.walkout, job: mtFuse.walk.job }));
  check(mtFuse.sat.mail === 'sent' && !mtFuse.sat.walkout && mtFuse.sat.imp === 'spent' && !/marked as tentative|by email/.test(mtFuse.sat.cards), '(if he sat through a real meeting in the meantime, the thread running out changes nothing)', JSON.stringify({ mail: mtFuse.sat.mail, walkout: mtFuse.sat.walkout }));
  // with 300 or more unread: the snowball. Each walk out of the office brings one more reply all from the table, three at most
  check(mtFuse.snow.mail === 'snow' && !mtFuse.snow.walkout && !mtFuse.snow.job && mtFuse.snow.snow === '' && /still going\. By email\./.test(mtFuse.snow.toasts) && /The production meeting is still going, by email\.\nIt is on reply two hundred and eleven\./.test(mtFuse.snow.cards) && !/marked as tentative/.test(mtFuse.snow.cards), 'with 300 or more unread it snowballs instead: no walkout, the job stays open, and its card is in the ending', JSON.stringify({ mail: mtFuse.snow.mail, walkout: mtFuse.snow.walkout, snow: mtFuse.snow.snow }));
  const mtSnow = [];
  for (let i = 0; i < 5; i++) { await leave(); mtSnow.push(await mt()); }
  check(mtSnow.map((x) => x.snowed).join(' ') === '1 2 3 3 3' && mtSnow[0].snow === 'director open' && mtSnow[0].burning === 'meet:all:1' && mtSnow[0].monitor === 1, 'each walk out of the office while it snowballs adds one reply all from somebody at the table, as a new burning thread', JSON.stringify(mtSnow.map((x) => x.snow)));
  check(mtSnow[4].snow.split(', ').length === 3 && /^director \w+, sven \w+, board \w+$/.test(mtSnow[4].snow) && mtSnow[4].mail === 'snow', 'and the snowball stops at three', mtSnow[4].snow);
  await E(() => window.__mt.back());
  // --- "Fwd:", to Other Dustin: listed while something is burning, it forwards the most urgent thread. The first two
  // forwards of the day close it, and he says YES for Dustin, by sender: a thread from them when the next act opens
  // (sent in act 2: straight to the ending). The third and after come back one step further along, with no YES.
  await E(() => {
    const g = window.__dustin, s = g.save, f = s.story.flags, F = g.fuses;
    const mine = (k) => /^(odFwd|odYesQ|odAnswered)$|^odYes:|^(sent|told):od$|^(imp|fuse|said|dark):odyes:/.test(k);
    const od = g.outbox.list.find((x) => x.id === 'od'), npc = g.npcs.find((x) => x.id === 'otherdustin');
    window.__od = {
      was: { flags: Object.fromEntries(Object.entries(f).filter(([k]) => mine(k))), score: s.score, inbox: s.inbox },
      // a day in `act` with nothing forwarded and these of IMPORTANT burning (as __fz.day)
      day(act, open) {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        window.__fz.day(act, open);
        g.outbox.last = null;
      },
      send() { g.outbox.send(od); return this.see(); },
      listed: () => g.outbox.listed().map((x) => x.id),
      subj: () => od.subj(g.outbox.facts()),
      toasts: () => [...document.querySelectorAll('#toasts .toast')].map((t) => t.firstChild.textContent + ' / ' + (t.querySelector('small') || {}).textContent),
      // the cards for a day with nothing else in it but this
      cards() {
        const t = s.tasks, all = s.story.flags;
        s.tasks = { diva: 1, cable: 1, ghost: 1, pigeons: 1, meeting: 1 };
        s.story.flags = Object.fromEntries(Object.entries(all).filter(([k]) => mine(k)));
        try { return g.hooks.endingLines('good').join(' | '); } finally { s.tasks = t; s.story.flags = all; }
      },
      said: () => { const l = g.outbox.lineFor(npc); return l ? l.t : null; },
      brief: () => g.story.brief(npc),
      see: () => ({
        fwd: f.odFwd || 0, burning: F.burning().map((x) => x.id).join(' '),
        imp: Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('imp:') && f[k] !== 'replied').map((k) => [k.slice(4), f[k]])),
        fuse: Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('fuse:')).map((k) => [k.slice(5), [f[k].step, f[k].notch].join('.')])),
        yes: Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('odYes:')).map((k) => [k.slice(6), f[k]])),
        queued: (f.odYesQ || []).map((y) => y.def.id + ' ' + y.def.from).join(', '),
        last: g.outbox.last, mode: g.mode,
      }),
      back() {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        Object.assign(f, this.was.flags);
        s.score = this.was.score; g.ui.setScore(s.score);
        s.inbox = this.was.inbox;
        g.outbox.last = null;
        g.office.draw();
      },
    };
  });
  // nothing burning: not listed. The truck ignored (a step along) and the lights just burning: listed, naming the truck
  const fwList = await E(() => {
    const O = window.__od, out = {};
    O.day(1, {}); out.none = O.listed().includes('od');
    O.day(1, { lights: true, truck: { step: 1, notch: 0 } }); out.some = O.listed().includes('od'); out.subj = O.subj();
    window.__dustin.rage = 40;
    return out;
  });
  check(!fwList.none && fwList.some && fwList.subj === 'Fwd: Can you sign for the truck. It is your truck.', 'Compose lists Other Dustin only while something is burning, and names the most urgent thread (the one furthest along its fuse)', JSON.stringify(fwList));
  // the first forward, at the computer: 10 off the meter, the truck closes, and Steve's YES is on its way to the next act
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  await until(() => window.__dustin.office.inside && /send/.test(document.querySelector('#prompt').textContent), null, 5000);
  await page.keyboard.press('KeyF');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.who === 'Compose'; }, null, 5000);
  const fwCmp = await E(() => (window.__dustin.ui._dlg.options || []).map((o) => o.label));
  const fwAt = fwCmp.findIndex((l) => /^To: Other Dustin {2}· {2}Fwd: /.test(l));
  await gsleep(0.3); await shot('53i-forward-to-other-dustin');
  await page.keyboard.press('Digit' + (fwAt + 1));
  await until(() => { const g = window.__dustin; return g.mode === 'play' && !!g.outbox.last; }, null, 5000);
  const fw1 = await E(() => ({ ...window.__od.see(), toasts: window.__od.toasts().join(' | '), listed: window.__od.listed().includes('od') }));
  check(fwAt >= 0 && fwCmp[fwAt] === 'To: Other Dustin  ·  Fwd: Can you sign for the truck. It is your truck.', 'Compose shows it: to Other Dustin, "Fwd:" and the subject of the most urgent thread', fwCmp.join(' | '));
  check(fw1.last && fw1.last.id === 'od' && fw1.last.fell === 10 && fw1.fwd === 1 && fw1.imp.truck === 'fwd' && fw1.imp.lights === 'open' && /Sent: "Fwd: Can you sign for the truck\. It is your truck\." \/ Other Dustin replied YES before it arrived\./.test(fw1.toasts), 'the first forward takes 10 off the meter, closes that thread (its fuse stops) and nothing else, and says Other Dustin replied YES', JSON.stringify({ last: fw1.last, imp: fw1.imp, fwd: fw1.fwd }));
  check(fw1.yes.steve === 'thread' && fw1.queued === 'odyes:steve:1 Steve (Rentals)' && fw1.burning === 'lights', 'it sets the sender\'s YES (`odYes:steve`): a thread from Steve, waiting for the next act', JSON.stringify({ yes: fw1.yes, queued: fw1.queued }));
  // the second (Bartholomew's): a YES too. The third (Marge's): forwarded back, a step further along, and no YES
  const fw2 = await E(() => {
    const O = window.__od, g = window.__dustin, f = g.save.story.flags;
    f['imp:favour'] = 'open';
    const two = O.send();
    f['imp:avail'] = 'open'; f['fuse:avail'] = { step: 0, notch: 1 };
    g.fuses.close('lights', 'replied');
    const three = O.send(), toasts = O.toasts().join(' | ');
    return { two, three, toasts };
  });
  check(fw2.two.fwd === 2 && fw2.two.imp.favour === 'fwd' && fw2.two.yes.director === 'thread' && /odyes:director:2 Bartholomew/.test(fw2.two.queued), 'the second forward of the day gets a YES as well', JSON.stringify(fw2.two.yes));
  check(fw2.three.fwd === 3 && fw2.three.imp.avail === 'open' && fw2.three.fuse.avail === '1.0' && !fw2.three.yes.marge && fw2.three.queued.split(', ').length === 2 && /Other Dustin forwarded it back\. To everyone\. "I said yes to you too!"/.test(fw2.toasts), 'the third comes back to him, CC\'d to everyone: still burning, one step further along its fuse, and no YES', JSON.stringify({ imp: fw2.three.imp, fuse: fw2.three.fuse, yes: fw2.three.yes }));
  // the next act opens: the YESes arrive, burning from the start of their fuses, from their senders
  const fwAct = await E(() => {
    const O = window.__od, g = window.__dustin, F = g.fuses;
    g.fuses.close('avail', 'replied');
    (g.actT = 1e6, g.story.setAct(2));
    const see = O.see(), x = F.def('odyes:steve:1');
    F.init(); // (a reload: the thread is put back together from the save, and still knows whose YES it is)
    return { ...see, from: x.from, subj: x.subj, again: F.def('odyes:steve:1').yes, monitor: g.office.shown };
  });
  check(fwAct.burning === 'odyes:steve:1 odyes:director:2' && fwAct.queued === '' && fwAct.fuse['odyes:steve:1'] === '0.0' && fwAct.from === 'Steve (Rentals)' && fwAct.subj === 'DELIVERY: hazers (9) (no returns) (per your YES)' && fwAct.again === 'steve', 'when the next act opens each YES arrives as a new burning thread from its sender, at the start of its fuse', JSON.stringify({ burning: fwAct.burning, fuse: fwAct.fuse, subj: fwAct.subj }));
  // replying to one walks it back; ignoring the other to the end of its fuse: the YES happened, and the usual rule too
  await E(() => { const g = window.__dustin; g.office.triage(g.fuses.def('odyes:steve:1')); });
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && /hazers/.test(g.ui._dlg.text || ''); }, null, 5000);
  await page.keyboard.press('Digit1');
  await until(() => { const l = window.__dustin.office.last; return window.__dustin.mode === 'play' && !!l && l.id === 'odyes:steve:1'; }, null, 5000);
  const fwRun = await E(() => {
    const O = window.__od, g = window.__dustin, F = g.fuses, replied = { ...O.see(), cards: O.cards(), toasts: O.toasts().join(' | ') };
    F.step('odyes:director:2'); F.step('odyes:director:2'); F.step('odyes:director:2');
    return { replied, ignored: { ...O.see(), how: F.last, cards: O.cards() } };
  });
  check(fwRun.replied.imp['odyes:steve:1'] === undefined && fwRun.replied.yes.steve === 'undone' && /The truck is cancelled too/.test(fwRun.replied.toasts) && !/hazers/.test(fwRun.replied.cards), 'replying to a YES thread walks it back: `odYes:steve` is undone, and its card is not in the ending', JSON.stringify({ yes: fwRun.replied.yes }));
  check(fwRun.ignored.how && fwRun.ignored.how.id === 'odyes:director:2' && fwRun.ignored.how.how === 'od' && fwRun.ignored.yes.director === 'card' && /The set was redesigned at 7:15 PM\.\nBy Other Dustin\. It is further away now\./.test(fwRun.ignored.cards) && !/hazers/.test(fwRun.ignored.cards), 'ignored to the end of its fuse the YES happened: the usual rule for the evening (Other Dustin answers it), and its card in the ending', JSON.stringify({ how: fwRun.ignored.how, yes: fwRun.ignored.yes }));
  // in the evening there is no next act: a forward goes straight to the ending
  const fwEve = await E(() => { const O = window.__od; O.day(2, { lights: true }); const a = O.send(); return { ...a, cards: O.cards() }; });
  check(fwEve.imp.lights === 'fwd' && fwEve.yes.board === 'card' && fwEve.queued === '' && /The board halved the lighting budget, as agreed\.\nHalf the lights came on\. The board called it intimate\./.test(fwEve.cards), 'forwarded in act 2, the YES goes straight to the ending as its card', JSON.stringify({ yes: fwEve.yes, queued: fwEve.queued }));
  // anybody not in the table: the parade, in a thread from them
  const fwAny = await E(() => {
    const O = window.__od, g = window.__dustin;
    O.day(1, { mylight: true });
    const a = O.send();
    (g.actT = 1e6, g.story.setAct(2));
    const x = g.fuses.def('odyes:parade:1');
    g.fuses.step('odyes:parade:1'); g.fuses.step('odyes:parade:1'); g.fuses.step('odyes:parade:1');
    return { a, from: x && x.from, subj: x && x.subj, yes: O.see().yes, cards: O.cards(), said: O.said(), again: O.said(), brief: O.brief() };
  });
  check(fwAny.a.yes.parade === 'thread' && fwAny.from === 'Chadwick' && fwAny.subj === "Re: the parade (we're doing a parade!)" && fwAny.yes.parade === 'card' && /There was a parade\. Nobody knows whose\.\nOther Dustin led it, in a headset\./.test(fwAny.cards), 'a sender not in the table gets the fallback YES, the parade: a thread from them next act, and its card when ignored', JSON.stringify({ from: fwAny.from, yes: fwAny.yes }));
  check(fwAny.said === 'Dustin! I said yes for us! Everybody was so happy. What did we agree to?' && fwAny.again === null && /Dustin forwarded you his email today and you said yes to it\. You are proud of this\./.test(fwAny.brief), 'Other Dustin has his line about it the next time they meet, once, and is told so for when he makes one up', String(fwAny.said));
  await E(() => { window.__od.back(); window.__fz.day(0); });
  // --- "A concern about {name}", to Human Resources: listed only while HR is on her way to him and there is somebody
  // to name (whoever last cost him patience today; never HR, never Lou). The first two of the day turn her round: the
  // file drops to 3 and she gives the presentation to them. The third is a mediation. The one he named writes to him.
  await E(() => {
    const g = window.__dustin, s = g.save, f = s.story.flags, w = g.wanted;
    const mine = (k) => /^hr(Last|Complain|Who|Shun|Mediated|Told)$|^hrNamed:|^(sent|told):hr$|^(imp|fuse|said):re:hr:|^outQ$/.test(k);
    const hr = g.outbox.list.find((x) => x.id === 'hr');
    const ids = ['kyle', 'marge', 'director', 'lou'], at = ids.map((id) => { const n = g.npcs.find((x) => x.id === id); return [n.pos.x, n.pos.y, n.pos.z, n.state]; });
    window.__hc = {
      was: { flags: Object.fromEntries(Object.entries(f).filter(([k]) => mine(k))), thanks: { ...s.story.thanks }, file: s.wanted, hr: JSON.stringify(s.hr), len: w.len, inbox: s.inbox, act: g.story.act, at },
      npc: (id) => g.npcs.find((x) => x.id === id),
      // a day with nothing complained about, HR nowhere, and these the last to cost him patience
      day(last) {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        for (const k of ['kyle', 'marge', 'dogs']) delete s.story.thanks[k];
        w.reset(); s.wanted = 0; w.coolT = 0; w.quietT = 1e6; w.len = 6;
        if (last) f.hrLast = last;
        g.outbox.last = null;
      },
      send() { g.outbox.send(hr); return this.see(); },
      listed: () => g.outbox.listed().map((x) => x.id).includes('hr'),
      subj: () => hr.subj(g.outbox.facts()),
      toasts: () => [...document.querySelectorAll('#toasts .toast')].map((t) => t.firstChild.textContent + ' / ' + (t.querySelector('small') || {}).textContent).join(' | '),
      cards() {
        const t = s.tasks, all = s.story.flags;
        s.tasks = { diva: 1, cable: 1, ghost: 1, pigeons: 1, meeting: 1 };
        s.story.flags = Object.fromEntries(Object.entries(all).filter(([k]) => mine(k)));
        try { return g.hooks.endingLines('good').join(' | '); } finally { s.tasks = t; s.story.flags = all; }
      },
      see: () => {
        const v = w.diverted, sc = w.scene;
        return {
          file: s.wanted, seek: !!w.seek, busy: w.busy, n: f.hrComplain || 0, last: f.hrLast,
          named: Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('hrNamed:')).map((k) => [k.slice(8), f[k]])),
          diverted: v ? { id: v.v.id, phase: v.phase, rep: v.rep.name, state: v.rep.state, far: Math.hypot(v.rep.pos.x - v.v.who.pos.x, v.rep.pos.z - v.v.who.pos.z) } : null,
          pair: sc && sc.pair ? sc.pair.v.id : null,
          queued: (f.outQ || []).map((x) => x.id + ' ' + x.from).join(', '), shunned: w.shunned, mode: g.mode,
        };
      },
      back() {
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        Object.assign(f, this.was.flags);
        s.story.thanks = this.was.thanks;
        w.reset(); s.wanted = this.was.file; s.hr = JSON.parse(this.was.hr); w.len = this.was.len; w.quietT = 0; w.coolT = 0;
        s.inbox = this.was.inbox;
        (g.actT = 1e6, g.story.setAct(this.was.act));
        ids.forEach((id, i) => { const n = this.npc(id), a = this.was.at[i]; if (n.rag) return; n.pos.set(a[0], a[1], a[2]); n.state = a[3]; });
        g.outbox.last = null;
        g.office.draw();
      },
    };
  });
  // who he would name: the last line that cost him patience. Lou's never do, and HR's are never counted
  const hcWho = await E(() => {
    const H = window.__hc, g = window.__dustin, p = g.player.pos, out = {};
    H.day(null);
    const near = (n) => { n.pos.set(p.x + 1.5, p.y, p.z); };
    for (const id of ['marge', 'lou']) near(H.npc(id));
    g.hooks.heard(H.npc('marge'), { t: 'Per my last email.', s: 8 }); out.marge = g.story.get('hrLast');
    g.hooks.heard(H.npc('lou'), { t: 'Rough one?', s: 8 }); out.lou = g.story.get('hrLast');
    const rep = g.wanted.reps[0]; rep.pos.set(p.x + 1.5, p.y, p.z);
    g.hooks.heard(rep, { t: 'A word.', s: 8 }); out.rep = g.story.get('hrLast');
    rep.pos.set(0, -50, 0);
    // and with nobody to name, or a name that is not allowed, it is not on the list even with HR on her way
    g.wanted.seek = g.wanted.reps[0];
    H.day('lou'); g.wanted.seek = g.wanted.reps[0]; out.lou2 = H.listed();
    H.day(null); g.wanted.seek = g.wanted.reps[0]; out.nobody = H.listed();
    H.day('kyle'); out.noSeek = H.listed();
    g.wanted.seek = null;
    g.rage = 40;
    return out;
  });
  check(hcWho.marge === 'marge' && hcWho.lou === 'marge' && hcWho.rep === 'marge', 'the last one whose line cost him patience is remembered for the day: Lou\'s never do, and HR\'s are not counted', JSON.stringify(hcWho));
  check(!hcWho.lou2 && !hcWho.nobody && !hcWho.noSeek, 'the complaint is not on the list with HR not on her way, or with nobody to name (or only Lou)', JSON.stringify(hcWho));
  // HR on her way, Kyle the last: at the computer, Compose names him
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  await until(() => window.__dustin.office.inside, null, 5000);
  await E(() => { const g = window.__dustin; window.__hc.day('kyle'); g.save.wanted = 4.2; });
  await until(() => !!window.__dustin.wanted.seek && /send/.test(document.querySelector('#prompt').textContent), null, 5000);
  await page.keyboard.press('KeyF');
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.who === 'Compose'; }, null, 5000);
  const hcCmp = await E(() => (window.__dustin.ui._dlg.options || []).map((o) => o.label));
  const hcAt = hcCmp.indexOf('To: Human Resources  ·  A concern about Kyle');
  await gsleep(0.3); await shot('53j-complain-to-hr');
  check(hcAt >= 0, 'with HR on her way, Compose offers the complaint, and names the last one who cost him patience', hcCmp.join(' | '));
  await page.keyboard.press('Digit' + (hcAt + 1));
  await until(() => { const g = window.__dustin; return g.mode === 'play' && !!g.outbox.last; }, null, 5000);
  const hc1 = await E(() => ({ ...window.__hc.see(), toasts: window.__hc.toasts(), fell: window.__dustin.outbox.last.fell, thank: window.__dustin.story.thank('kyle') }));
  check(hc1.file === 3 && !hc1.seek && !hc1.busy && hc1.diverted && hc1.diverted.id === 'kyle' && hc1.fell === 10 && /Sent: "A concern about Kyle\." \/ HR has changed direction\./.test(hc1.toasts), 'the first complaint: the file drops to 3, she stops looking for him, and goes to Kyle instead; no presentation for Dustin', JSON.stringify(hc1));
  check(hc1.n === 1 && hc1.named.kyle === 'stands' && !hc1.thank && hc1.queued === 're:hr:1 Kyle', 'Kyle\'s thank-you is closed while it stands, and his reply is on its way', JSON.stringify({ named: hc1.named, thank: hc1.thank, queued: hc1.queued }));
  // she reaches him, stands over him with the clipboard for a presentation's length, and goes
  check(await until(() => { const v = window.__dustin.wanted.diverted; return !!v && v.phase === 'talk'; }, null, 30000), 'the rep walks to the one he named and starts the presentation on them', JSON.stringify(await E(() => window.__hc.see().diverted)));
  check(await until(() => !window.__dustin.wanted.diverted && window.__dustin.wanted.reps[0].gone, null, 30000) && !(await E(() => window.__dustin.wanted.busy)), 'and when it is over she goes, and Dustin never sat through anything', JSON.stringify(await E(() => window.__hc.see())));
  // (Kyle may have something still to say about the favour he was asked earlier in this group: that comes first)
  const hcSaid = await E(() => { const H = window.__hc, g = window.__dustin, k = H.npc('kyle'), said = []; for (let i = 0; i < 4; i++) { const l = g.outbox.lineFor(k); if (!l) break; said.push(l.t); } return { said, brief: g.story.brief(k), other: g.story.brief(H.npc('marge')) }; });
  check(hcSaid.said.filter((t) => t === "HR says I'm a hostile gesture. Is that bad? It sounds bad.").length === 1 && hcSaid.said.length < 4 && /Somebody complained about you\. You do not know who yet\./.test(hcSaid.brief) && !/complained about you/.test(hcSaid.other), 'Kyle has his line about it, once, and is told so for when he makes one up; nobody else is', JSON.stringify(hcSaid));
  // his reply arrives; answering it is owning up: a mark on the file, and his thank-you is open again
  await leave();
  await E(() => { const g = window.__dustin; g.wanted.quietT = 1e6; window.__hc.file = g.save.wanted; g.office.triage(g.fuses.def('re:hr:1')); });
  await until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && /hostile gesture/.test(g.ui._dlg.text || ''); }, null, 5000);
  await page.keyboard.press('Digit1');
  await until(() => { const l = window.__dustin.office.last; return window.__dustin.mode === 'play' && !!l && l.id === 're:hr:1'; }, null, 10000);
  const hcOwn = await E(() => { const H = window.__hc, g = window.__dustin, a = { ...H.see(), before: H.file, toasts: H.toasts(), thank: g.story.thank('kyle'), cards: H.cards() }; delete g.save.story.thanks.kyle; g.wanted.reset(); g.save.wanted = 0; return a; });
  check(hcOwn.named.kyle === 'owned' && Math.abs(hcOwn.file - hcOwn.before - 1) < 0.01 && hcOwn.thank && /You owned up\./.test(hcOwn.toasts) && !/complained to HR about/.test(hcOwn.cards), 'replying to his thread owns up: the file goes up by one, and Kyle\'s thank-you is open again', JSON.stringify({ named: hcOwn.named, file: hcOwn.file, before: hcOwn.before, thank: hcOwn.thank }));
  // the second, about Marge, and her thread ignored to the end of its fuse: everybody knows, and nobody comes over for the rest of the act
  const hcTold = await E(() => {
    const H = window.__hc, g = window.__dustin, F = g.fuses;
    g.story.set('hrLast', 'marge'); g.save.wanted = 4.2;
    const sent = H.send();
    const thank = g.story.thank('marge');
    g.outbox.deliver();
    F.step('re:hr:2'); F.step('re:hr:2'); F.step('re:hr:2');
    const out = { sent, thank, ...H.see(), how: F.last, toasts: H.toasts(), cards: H.cards(), again: g.story.thank('marge') };
    (g.actT = 1e6, g.story.setAct(g.story.act + 1)); out.later = g.wanted.shunned;
    g.wanted.reset(); g.save.wanted = 0;
    return out;
  });
  check(hcTold.sent.n === 2 && hcTold.sent.file === 3 && hcTold.sent.diverted && hcTold.sent.diverted.id === 'marge' && !hcTold.thank, 'the second complaint of the day turns her round as well, and closes Marge\'s thank-you', JSON.stringify(hcTold.sent));
  check(hcTold.how && hcTold.how.id === 're:hr:2' && hcTold.how.how === 'spent' && hcTold.named.marge === 'told' && hcTold.shunned && !hcTold.again && hcTold.later === false, 'her thread ignored to the end of its fuse: she tells everybody, nobody walks over to him for the rest of the act, and her thank-you stays closed', JSON.stringify({ how: hcTold.how, named: hcTold.named, shunned: hcTold.shunned, later: hcTold.later }));
  check(/Somebody complained to HR about Marge today\.\nEverybody knows who\. Nobody has said\./.test(hcTold.cards), 'and the ending has a card for it', hcTold.cards.slice(0, 300));
  // the third: HR sees a pattern. The presentation anyway, with the one he named sat beside him, and the file the same after
  const hc3 = await E(() => {
    const H = window.__hc, g = window.__dustin, w = g.wanted, b = H.npc('director');
    g.story.set('hrLast', 'director'); g.save.wanted = 4.2;
    const out = { ...H.send(), toasts: H.toasts(), at: Math.hypot(b.pos.x - -16.8, b.pos.z - -16.5) };
    window.__hc.file = g.save.wanted;
    w.sat(); // (as if he had sat through it)
    return out;
  });
  check(hc3.n === 3 && hc3.busy && hc3.pair === 'director' && hc3.at < 0.5 && !hc3.diverted && /HR has noticed a pattern\. \/ The pattern is you\./.test(hc3.toasts) && hc3.queued.includes('re:hr:3 Bartholomew'), 'the third complaint is a mediation: the presentation starts, with Bartholomew sat beside him, and his reply is on its way all the same', JSON.stringify(hc3));
  check(await until(() => !window.__dustin.wanted.busy, null, 10000), 'the mediation ends');
  const hc3b = await E(() => { const H = window.__hc, g = window.__dustin; return { file: g.save.wanted, before: H.file, state: H.npc('director').state, cards: H.cards() }; });
  check(Math.abs(hc3b.file - hc3b.before) < 0.01 && hc3b.state !== 'post' && /HR held a mediation in Dustin's office\./.test(hc3b.cards), 'sat through, nothing comes off the file for it; Bartholomew goes back where he belongs; and the ending has a card for it', JSON.stringify({ file: hc3b.file, before: hc3b.before, state: hc3b.state }));
  await E(() => { window.__hc.back(); window.__fz.day(0); });
  await E(() => window.__ky.back());
  await E(() => { window.__ob.back(); window.__fz.back(); });
  const obEnd = await E(() => ({ ...window.__fz.see(), list: window.__dustin.outbox.list.length, n0: window.__ob.n0, queued: (window.__dustin.story.get('outQ') || []).length, ach: !!window.__dustin.save.achievements.sent }));
  check(obEnd.burning === '' && obEnd.monitor === 0 && obEnd.list === obEnd.n0 && obEnd.queued === 0 && !obEnd.ach, '(and the day is as it was)', JSON.stringify(obEnd));

  section('inbox zero');
  // Inbox zero can be reached: the big red key archives everything, the sign on the door holds email back, and
  // each has its cost. This section sets up the day it wants and puts back the one it found.
  await calm();
  await E(() => {
    const g = window.__dustin, s = g.save, F = g.fuses, IDS = ['truck', 'favour', 'avail', 'lights', 'mylight', 'ladder', 'house', 'change'];
    const mine = (k) => /^(imp|fuse|said|dark):/.test(k) || ['odAnswered', 'zero', 'zeroAct', 'ooo', 'oooHeld', 'oooUses', 'allFloor'].includes(k);
    const who = ['steve', 'director', 'marge', 'board', 'chadwick', 'kyle'].map((id) => g.npcs.find((x) => x.id === id));
    window.__iz = {
      was: { story: JSON.stringify({ flags: s.story.flags, mail: s.story.mail }), act: g.story.act, errands: JSON.stringify(s.errands), notes: JSON.stringify(s.notes), tasks: JSON.stringify(s.tasks), track: s.track, inbox: s.inbox, mailI: s.mailI, score: s.score, ach: s.achievements.zero, read: s.achievements.inbox, at: who.map((n) => [n.pos.x, n.pos.y, n.pos.z]) },
      // the day in `act`, with every email that wants an answer answered but these: { id: true | where its fuse stands | null: not offered yet }
      day(act, open = {}) {
        const f = s.story.flags;
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        (g.actT = 1e6, g.story.setAct(act));
        for (const id of IDS) {
          if (open[id] === null) continue;
          f['imp:' + id] = open[id] ? 'open' : 'replied';
          if (typeof open[id] === 'object') f['fuse:' + id] = open[id];
        }
        s.wanted = 0; s.hr.record = 0;
        g.office.passed = {};
        g.office.wasZero = g.office.isZero();
        g.office.draw(); g.office.drawSign();
      },
      // nobody comes to find him about an email unless a check wants them to
      hold(free) { for (const n of who) { if (n.rag) continue; if (n.id === free) n.release(999); else n.state = 'scripted'; } },
      see() {
        const f = s.story.flags, o = g.office, ids = (l) => l.map((x) => x.id).join(' ');
        return {
          inbox: s.inbox, waiting: o.waiting(), burning: ids(F.burning()), dark: ids(F.dark()), monitor: o.shown, unread: o.unreadShown,
          fuse: Object.fromEntries(Object.keys(f).filter((k) => k.startsWith('fuse:')).map((k) => [k.slice(5), [f[k].step, f[k].notch].join('.')])),
          zero: f.zero, zeros: o.zeros, isZero: o.isZero(), rage: Math.round(g.rage * 100) / 100, score: s.score, ach: !!s.achievements.zero,
          file: s.wanted, floor: g.wanted.floor, sign: o.signShown, up: !!f.ooo, held: f.oooHeld || null, uses: f.oooUses || 0, read: s.mailI,
          prompt: document.querySelector('#prompt').textContent, toasts: document.querySelector('#toasts').textContent,
        };
      },
      // the cards for a day with nothing else in it
      cards() {
        const t = s.tasks, all = s.story.flags;
        s.tasks = { diva: 1, cable: 1, ghost: 1, pigeons: 1 };
        s.story.flags = Object.fromEntries(Object.entries(all).filter(([k]) => mine(k)));
        try { return g.hooks.endingLines('good').join(' | '); } finally { s.tasks = t; s.story.flags = all; }
      },
      back() {
        const w = this.was, st = JSON.parse(w.story);
        s.story.flags = st.flags; s.story.mail = st.mail;
        s.errands = JSON.parse(w.errands); s.notes = JSON.parse(w.notes); s.tasks = JSON.parse(w.tasks); s.track = w.track;
        (g.actT = 1e6, g.story.setAct(w.act));
        s.inbox = w.inbox; s.mailI = w.mailI; s.score = w.score; s.wanted = 0; s.hr.record = 0;
        if (w.ach) s.achievements.zero = w.ach; else delete s.achievements.zero;
        if (!w.read) delete s.achievements.inbox;
        who.forEach((n, i) => { if (n.rag) return; n.pos.set(...w.at[i]); n.release(999); });
        g.errands.refresh(); g.hooks.refreshTasks && g.hooks.refreshTasks();
        g.office.passed = {}; g.office.wasZero = g.office.isZero();
        g.office.draw(); g.office.drawSign();
      },
    };
    delete s.achievements.zero;
    // reading email for the first time is a job done and an achievement, with a score each: not what is counted here
    s.tasks.email = 1; s.achievements.inbox = 1;
    s.mailI = Math.max(1, s.mailI || 0); // the first email he ever reads is always the same one: this is not about that
  });
  const iz = () => E(() => window.__iz.see());
  const toDesk = async () => { await tp(-18.1, 0.2, -16.6, 0, -0.4); await until(() => window.__dustin.office.inside, null, 5000); };
  // out of the office door and back to the desk: what the exit brought, and what it left behind the sign
  const stepOut = async () => {
    const b = await E(() => window.__dustin.save.inbox);
    await tp(-16.4, 0.2, -10, 0);
    await until(() => !window.__dustin.office.inside, null, 5000);
    const a = await E(() => ({ rose: window.__dustin.save.inbox, add: window.__dustin.office.lastAdd, held: window.__dustin.office.lastHeld }));
    await toDesk();
    return { rose: a.rose - b, add: a.add, held: a.held };
  };
  // E on the next thing at the computer: an email read, or one that wants an answer offered, or nothing left to read
  const readOne = async () => {
    const n = await E(() => { window.__nt = document.querySelector('#toasts').textContent; return window.__dustin.save.mailI; });
    await page.keyboard.press('KeyE');
    await until((n) => { const g = window.__dustin; return g.save.mailI > n || (g.mode === 'dialogue' && !!g.ui._dlg) || document.querySelector('#toasts').textContent !== window.__nt; }, n, 5000);
  };

  // the afternoon. The truck has been ignored and is a notch along, the lights have been ignored, Chadwick's has
  // not come up yet, and there is a great deal of junk
  await E(() => { const g = window.__dustin; window.__iz.hold(null); window.__iz.day(1, { truck: { step: 0, notch: 1 }, lights: true, mylight: null }); g.save.inbox = 300; g.rage = 30; g.office.draw(); });
  await toDesk();
  const z0 = await iz();
  check(z0.burning === 'truck lights' && z0.monitor === 2 && z0.unread === 300 && z0.waiting > 0 && !z0.isZero, 'two ignored emails are burning on the monitor, over three hundred unread', JSON.stringify(z0));
  // the big red key, on the keyboard beside the monitor
  await tp(-17.28, 0.2, -16.9, 0, -0.56);
  const zKey = await iz();
  check(zKey.prompt.includes('Archive everything'), 'the big red key on his keyboard is a thing to use: Archive everything', zKey.prompt);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.office.lastArchive, null, 5000), 'E presses it');
  const z1 = await E(() => ({ ...window.__iz.see(), last: window.__dustin.office.lastArchive, imp: window.__dustin.story.get('imp:mylight') }));
  await shot('53d-archive');
  check(z1.inbox === z1.waiting && z1.inbox < 300 && z1.last.junk === 300 - z1.inbox && z1.toasts.includes(`Archived ${300 - z1.inbox} emails.`), 'all the junk goes at once: the number falls to the story\'s and the errands\' email still waiting', JSON.stringify({ inbox: z1.inbox, waiting: z1.waiting, last: z1.last, toasts: z1.toasts }));
  check(z1.rage > 0 && z1.rage <= 30, 'and it costs no patience and gives none back: nothing was read', String(z1.rage));
  check(z1.burning === '' && z1.monitor === 0 && z1.dark === 'truck lights mylight' && z1.imp === 'open' && z1.last.dark === 3, 'the burning ones go with it, and the one not offered yet: off the monitor\'s count, and dark', JSON.stringify(z1));
  check(z1.zeros === z0.zeros && !z1.isZero && z1.zero === undefined, 'that is not inbox zero while the day\'s own email is still waiting', JSON.stringify({ zeros: z1.zeros, waiting: z1.waiting }));
  // dark is not out: the fuse steps on the next exit all the same, and the next step is the visit, not the follow-up
  const zOut = await stepOut();
  const z2 = await iz();
  check(z2.fuse.truck === '2.0' && z2.fuse.lights === '2.0' && z2.fuse.mylight === '0.1', 'a dark thread still burns when he leaves the office, and its next step is the visit: it skips the follow-up', JSON.stringify(z2.fuse));
  check(z2.monitor === 0 && z2.burning === '' && zOut.add > 0, 'while the monitor says nothing is burning. It is lying', JSON.stringify({ monitor: z2.monitor, dark: z2.dark, out: zOut }));
  const zVis = await E(() => {
    const g = window.__dustin, F = g.fuses, n = g.npcs.find((x) => x.id === 'steve'), at = [n.pos.x, n.pos.y, n.pos.z];
    n.pos.set(-13.5, 0.05, -19.5); window.__iz.hold('steve');
    F.coolT = 0; F.update(0.1);
    const out = { id: F.visit && F.visit.id, who: F.visit && F.visit.npc.id };
    // and answering it there still works
    F.close('truck', 'met');
    out.imp = g.story.get('imp:truck'); out.dark = F.dark().map((x) => x.id).join(' '); out.visit = !!F.visit;
    n.pos.set(...at); window.__iz.hold(null);
    return out;
  });
  check(zVis.id === 'truck' && zVis.who === 'steve' && zVis.imp === 'met' && zVis.dark === 'lights mylight' && !zVis.visit, 'its sender still comes to find him about it, and it can still be answered there', JSON.stringify(zVis));
  // archive again (he stepped out, so there is more), then answer what is left: that is inbox zero
  await E(() => { const g = window.__dustin; g.office.lastArchive = null; g.rage = 40; });
  await tp(-17.28, 0.2, -16.9, 0, -0.56);
  await page.keyboard.press('KeyE');
  await until(() => !!window.__dustin.office.lastArchive, null, 5000);
  await toDesk();
  const z3 = await iz();
  for (let i = 0; i < 40 && !(await E(() => window.__dustin.office.isZero())); i++) { await gsleep(0.25); await readOne(); }
  check(await until((n) => window.__dustin.office.zeros === n + 1, z3.zeros, 5000), 'archive, then read what is left: inbox zero is reached', JSON.stringify(await iz()));
  const z4 = await iz();
  await shot('53e-zero');
  check(z4.inbox === 0 && z4.waiting === 0 && z4.read - z3.read >= z3.inbox && z3.inbox === z3.waiting, 'by reading the story\'s and the errands\' email, which the key left', JSON.stringify({ before: [z3.inbox, z3.waiting, z3.read], after: [z4.inbox, z4.waiting, z4.read] }));
  check(z4.rage <= 1 && z4.score - z3.score === 600 && z4.ach, 'the moment: patience back to nothing, +500, and the achievement (Inbox Zero)', JSON.stringify({ rage: z4.rage, score: z4.score - z3.score, ach: z4.ach }));
  check(z4.zero === 2, 'and the day remembers it, with how many dark threads were still burning', JSON.stringify(z4.zero));
  const zCards = await E(() => { const g = window.__dustin, c = window.__iz.cards(); g.save.story.flags.zero = true; const honest = window.__iz.cards(); g.save.story.flags.zero = 1; const one = window.__iz.cards(); g.save.story.flags.zero = 2; return { c, honest, one }; });
  check(/Dustin reached inbox zero today\.\n2 of them were still burning\./.test(zCards.c) && !/It lasted until he left the room/.test(zCards.c) && /One of them was still burning\./.test(zCards.one), 'zero with threads gone dark is a card in the ending', zCards.c);
  check(/Dustin reached inbox zero today\.\nIt lasted until he left the room\./.test(zCards.honest) && !/still burning/.test(zCards.honest), 'and an honest zero is another', zCards.honest);
  // with nothing left, E at the computer reads nothing, and it is not the moment again
  await gsleep(0.25); await readOne();
  const z5 = await iz();
  check(z5.read === z4.read && z5.inbox === 0 && z5.zeros === z4.zeros && /No new email\./.test(z5.toasts), 'at zero there is nothing to read', JSON.stringify({ read: z5.read, zeros: z5.zeros, toasts: z5.toasts }));
  // it lasts until he leaves the room; and the calm is once an act, however often he gets back there
  const zGone = await stepOut();
  check(zGone.rose > 0 && !(await E(() => window.__dustin.office.isZero())), 'it lasts until he steps out of his office', JSON.stringify(zGone));
  await E(() => { const g = window.__dustin; g.office.lastArchive = null; g.rage = 40; });
  await tp(-17.28, 0.2, -16.9, 0, -0.56);
  await page.keyboard.press('KeyE');
  check(await until((n) => window.__dustin.office.zeros === n + 1, z5.zeros, 5000), 'the key alone gets him back there, with nothing else waiting');
  const z6 = await iz();
  check(z6.rage > 20 && z6.score === z5.score, 'but the calm and the +500 come once an act', JSON.stringify({ rage: z6.rage, score: z6.score - z5.score }));
  // the evening is another act: step out, come back, and zero there (by the key, and whatever of the evening's own
  // email is left to read) is the calm again
  await E(() => { window.__iz.hold(null); window.__dustin.story.setAct(2); });
  await stepOut();
  const z7 = await E(() => { const g = window.__dustin; g.office.lastArchive = null; g.rage = 20; return window.__iz.see(); });
  await tp(-17.28, 0.2, -16.9, 0, -0.56);
  await page.keyboard.press('KeyE');
  await until(() => !!window.__dustin.office.lastArchive, null, 5000);
  await toDesk();
  for (let i = 0; i < 40 && !(await E(() => window.__dustin.office.isZero())); i++) { await gsleep(0.25); await readOne(); }
  await until((n) => window.__dustin.office.zeros === n + 1, z7.zeros, 5000);
  const z8 = await iz();
  check(!z7.isZero && z8.zeros === z7.zeros + 1 && z8.rage <= 1 && z8.score - z7.score === 500, 'in the next act it is the calm and the +500 again', JSON.stringify({ zeros: [z7.zeros, z8.zeros], rage: z8.rage, score: z8.score - z7.score }));

  // Out of Office: the sign on the outside of his door
  await E(() => { const g = window.__dustin; window.__iz.hold(null); window.__iz.day(1, { truck: { step: 0, notch: 0 } }); g.save.inbox = 100; g.office.draw(); });
  await tp(-15.35, 0.2, -12.3, 0, -0.2);
  await until(() => !window.__dustin.office.inside, null, 5000);
  const o0 = await iz();
  check(o0.prompt.includes('Hang the sign: OUT') && o0.sign === 'IN' && !o0.up, 'the sign on the outside of his office door says he is in, and can be hung', JSON.stringify({ prompt: o0.prompt, sign: o0.sign }));
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.story.get('ooo'), null, 5000), 'E hangs it: OUT');
  await gsleep(0.3);
  const o1 = await iz();
  await shot('53f-out-of-office');
  check(o1.sign === 'OUT' && o1.uses === 1 && o1.prompt.includes('Take the sign down') && /HR has read the sign/.test(o1.toasts), 'and it says so, to him and to HR', JSON.stringify({ sign: o1.sign, prompt: o1.prompt, toasts: o1.toasts }));
  check(o1.file === o0.file + 1 && o1.floor === 1, 'HR notices: a mark on the file', `${o0.file} -> ${o1.file}, floor ${o1.floor}`);
  await toDesk();
  const oOut = await stepOut();
  const o2 = await E(() => {
    const g = window.__dustin, w = g.wanted, F = g.fuses;
    // a long quiet spell in his office, where the file wears off fastest
    w.quietT = 0; w.update(600);
    // and a thread somebody makes while it is up
    F.create({ id: 'smokeooo', from: 'A Test', who: 'nobody', subj: 'Held behind the sign' });
    return window.__iz.see();
  });
  check(oOut.rose === 0 && oOut.add === 0 && oOut.held > 0 && o2.inbox === o1.inbox && o2.held.junk === oOut.held, 'with the sign up, leaving the office leaves the number as it was: what would have come is held', JSON.stringify({ out: oOut, inbox: [o1.inbox, o2.inbox], held: o2.held }));
  check(o1.fuse.truck === '0.1' && o2.fuse.truck === '1.0', 'what he has ignored burns all the same: it is an inbox, not a holiday', JSON.stringify([o1.fuse, o2.fuse]));
  check(o2.file === 1, 'the mark does not wear off while the act lasts', String(o2.file));
  check(o2.burning === 'truck' && o2.held.mail.length === 1 && o2.held.mail[0].id === 'smokeooo', 'an email that wants an answer does not arrive either: it waits behind the sign', JSON.stringify(o2.held));
  // the act changes: the sign comes down by itself and everything behind it arrives at once
  const o3 = await E(() => {
    const g = window.__dustin, w = g.wanted;
    g.story.setAct(2);
    const out = window.__iz.see();
    w.quietT = 0; w.update(600);
    return { ...out, later: g.save.wanted, down: g.office.lastDown };
  });
  check(!o3.up && o3.sign === 'IN' && o3.inbox === o2.inbox + oOut.held && o3.held === null && o3.down.junk === oOut.held, 'when the act changes the sign comes down by itself, and the held email arrives at once', JSON.stringify({ sign: o3.sign, inbox: [o2.inbox, o3.inbox], down: o3.down }));
  check(o3.burning.split(' ').includes('smokeooo') && o3.down.mail === 1, 'the one that wants an answer with it, burning from now', o3.burning);
  check(o3.later < 1 && o3.floor === 0, 'and the mark can wear off like any other', `${o3.file} -> ${o3.later}`);
  // the second time in a day HR notices twice as hard; and he can take it down himself
  const o4 = await E(() => {
    const g = window.__dustin, o = g.office;
    g.save.wanted = 0; g.save.hr.record = 0;
    o.sign();
    const up = window.__iz.see();
    o.arrive(7);
    const inbox = g.save.inbox;
    o.sign();
    return { up, down: window.__iz.see(), rose: g.save.inbox - inbox };
  });
  check(o4.up.up && o4.up.uses === 2 && o4.up.file === 2 && o4.up.floor === 2, 'the second time in a day it is two marks', JSON.stringify({ uses: o4.up.uses, file: o4.up.file, floor: o4.up.floor }));
  check(!o4.down.up && o4.down.sign === 'IN' && o4.rose === 7 && o4.down.floor === 2, 'E again takes it down, and what it held arrives; the marks stay until the act changes', JSON.stringify({ sign: o4.down.sign, rose: o4.rose, floor: o4.down.floor }));
  await E(() => window.__iz.back());
  const zEnd = await iz();
  check(!zEnd.up && zEnd.sign === 'IN' && zEnd.dark === '' && zEnd.zero === undefined && !zEnd.ach, '(and the day is as it was)', JSON.stringify({ sign: zEnd.sign, dark: zEnd.dark, zero: zEnd.zero, burning: zEnd.burning }));
  await calm();
  const cat = await E(() => window.__dustin.catPos());
  await tp(cat.x, cat.y, cat.z + 1.3, 0, -0.6);
  const atCat = await E(() => { const g = window.__dustin; return `prompt "${document.querySelector('#prompt').textContent}", mode ${g.mode}, busy: ${g.npcs.filter((n) => n.busy).map((n) => n.id + ' ' + n.state).join(', ') || 'nobody'}`; });
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.save.tasks.cat, null, 5000), 'petting the cat completes the task', atCat + ' -> ' + await E(() => `mode ${window.__dustin.mode}, "${document.querySelector('#prompt').textContent}"`));
  const r0 = await E(() => Object.keys(window.__dustin.save.rats).length);
  await tp(-19, 0.2, -29, 0);
  check(await until((n) => Object.keys(window.__dustin.save.rats).length === n + 1, r0, 5000), "walking into one of the publisher's rats collects it");

  section('the report');
  // Marge's story: the sandwich back, form 12-B filed (just now), a meeting sat through. Then the report, to the end.
  await calm();
  const rep = () => E(() => { const g = window.__dustin, e = g.errands, r = e.list.find((x) => x.id === 'report'); return { ok: e.available(r), st: e.state('report').st, step: e.state('report').step, page: g.story.get('report'), thanks: g.story.thanked('marge'), opener: e.opener('marge') }; });
  await E(() => { const g = window.__dustin; g.story.setAct(2); g.save.errands.sandwich = { st: 2, step: 1, have: 1 }; g.story.clear('metSat'); g.story.set('walkout'); g.story.clear('margeGap'); });
  let rp = await rep();
  check(!rp.ok, 'the report does not turn up while he has walked out of the meeting', JSON.stringify(rp));
  const gap = await E(() => { const g = window.__dustin, m = g.npcs.find((n) => n.id === 'marge'); return [m.nextLine().t, m.nextLine().t]; });
  check(/gap where you were/.test(gap[0]) && !/gap where you were/.test(gap[1]), 'and Marge says so, once', gap.join(' | '));
  await E(() => { const g = window.__dustin; g.story.clear('walkout'); g.story.set('metSat'); });
  rp = await rep();
  check(rp.ok && /two hundred and thirteen/.test(rp.opener || ''), 'with the meeting sat through, Marge has a report for him', JSON.stringify(rp));
  await E(() => { const g = window.__dustin; g.errands.start(g.errands.list.find((x) => x.id === 'report')); g.save.hr.record = 5; });
  await tp(8.6, 1.1, -17.7, 0, -0.25);
  check(/Read the report/.test(await E(() => document.querySelector('#prompt').textContent)), 'the lectern by her desk offers to read it', await E(() => document.querySelector('#prompt').textContent));
  for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyE'); await gsleep(0.4); }
  rp = await rep();
  check(rp.step === 1 && rp.page === 'bad', 'three presses reach page 94, which is what HR thinks: on a bad record, no thank-you yet', JSON.stringify(rp));
  check(await talkTo('marge'), 'telling Marge he read it is a scene');
  check(await until(() => { const d = window.__dustin.ui._dlg; return !!d && /To the end/.test(d.text) && d.options.length === 4; }, null, 60000), 'with three things to say', await E(() => (window.__dustin.ui._dlg || {}).text));
  await page.keyboard.press('Digit3');
  check(await until(() => window.__dustin.errands.state('report').st === 2 && window.__dustin.mode === 'play', null, 120000), 'and the errand is handled');
  await gsleep(6);
  rp = await rep();
  check(!rp.thanks && /The end was about him/.test(await E(() => window.__dustin.hooks.endingLines('bad').join(' | '))), 'on a bad record she has not thanked him, and the ending says he read it', JSON.stringify(rp));
  // the record lighter (a presentation sat through, a stray rescued), then read page 94 again
  await E(() => { window.__dustin.save.hr.record = 0; });
  await tp(8.6, 1.1, -17.7, 0, -0.25);
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.story.thanked('marge'), null, 60000), 'with the record lighter, page 94 has been revised: thank you, in writing');
  check(/on page 94 of a report nobody else will finish/.test(await E(() => window.__dustin.hooks.endingLines('good').join(' | '))), 'and that is in the ending');
  await E(() => { const g = window.__dustin; g.npcs.find((x) => x.id === 'marge').release(30); });

  section('one for Lou');
  // Lou's story: a line in the morning, a line in the afternoon, a ticket in the evening. None of it costs patience.
  await calm();
  await E(() => { const g = window.__dustin, f = g.save.story.flags; for (const k of ['louM', 'louA', 'louWear']) delete f[k]; delete g.save.story.thanks.lou; g.save.errands.comp = { st: 0, step: 0, have: 0 }; (g.actT = 1e6, g.story.setAct(0)); g.threads.init(); });
  const louSays = () => E(() => { const l = window.__dustin.npcs.find((n) => n.id === 'lou').nextLine(); return { t: l.t, s: l.s }; });
  const lm = await louSays(), lm2 = await louSays();
  check(/What is it this time/.test(lm.t) && lm.s === 0 && !/What is it this time/.test(lm2.t), 'in the morning Lou asks what it is this time, once, at no cost', JSON.stringify([lm, lm2]));
  await E(() => (window.__dustin.actT = 1e6, window.__dustin.story.setAct(1)));
  check(await until(() => window.__dustin.threads.steps().some((s) => s.id === 'lou' && /Look in on Lou again/.test(s.text) && s.target), null, 5000), 'in the afternoon the notebook says to look in again');
  const la = await louSays();
  check(/You came back/.test(la.t) && la.s === 0, 'and Lou has never seen a show', JSON.stringify(la));
  check(await until(() => window.__dustin.save.notes.some((n) => /never seen a show/.test(n)), null, 20000), 'which is worth writing down');
  const compEarly = await E(() => { const e = window.__dustin.errands; return e.available(e.list.find((x) => x.id === 'comp')); });
  await E(() => window.__dustin.story.setAct(2));
  const compNow = await E(() => { const e = window.__dustin.errands; return e.available(e.list.find((x) => x.id === 'comp')); });
  check(!compEarly && compNow, 'the ticket is an evening errand');
  await tp(15, 0.2, 13, -Math.PI / 2);
  check(await until(() => window.__dustin.errands.state('comp').st === 1, null, 20000), 'walking into the lobby gives him the idea');
  await tp(16.2, 0.2, 12.5, -Math.PI / 2, -0.2);
  check(/Take a comp ticket/.test(await E(() => document.querySelector('#prompt').textContent)), 'the box office has a drawer of comps', await E(() => document.querySelector('#prompt').textContent));
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.errands.state('comp').step === 1, null, 5000), 'one comp: row K, on the aisle');
  await E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'lou'); window.__lou = [n.pos.x, n.pos.y, n.pos.z]; });
  check(await talkTo('lou'), 'Lou can be talked to');
  const rowK = await E(() => (window.__dustin.ui._dlg || { options: [] }).options.findIndex((o) => /Row K/.test(o.label)));
  check(rowK >= 0, 'and offered the ticket', await E(() => (window.__dustin.ui._dlg || { options: [] }).options.map((o) => o.label).join(' | ')));
  if (rowK >= 0) await page.keyboard.press('Digit' + (rowK + 1));
  check(await until(() => window.__dustin.errands.state('comp').st === 2 && window.__dustin.mode === 'play', null, 60000), 'Lou will close the bar');
  check(await until(() => window.__dustin.story.thanked('lou'), null, 10000), 'which is the thank-you, for after the show');
  check(/sat in row K/.test(await E(() => window.__dustin.hooks.endingLines('good').join(' | '))), 'and it is in the ending');
  const wear = await louSays();
  check(/What do I wear/.test(wear.t), 'Lou has one more question', wear.t);
  await E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'lou'), p = window.__lou; n.pos.set(p[0], p[1], p[2]); n.release(30); });

  section('the ghost light');
  // on its mark it asks for three things, one at a time; the third is for the evening
  await calm();
  await E(() => {
    const g = window.__dustin, f = g.save.story.flags;
    for (const k of ['ghostFirst', 'ghostAsked', 'ghost']) delete f[k];
    delete g.save.story.thanks.ghost;
    g.save.tasks.ghost = 1; g.flags.ghostLit = true; g.ghostSecs = 2; // fifteen seconds, shortened for the run
    const gl = g.props.list.find((x) => x.id === 'ghostlight');
    gl.body.setTranslation({ x: 0, y: 1.9, z: -12 }, true); gl.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    (g.actT = 1e6, g.story.setAct(1)); g.threads.init();
  });
  const ghostSays = () => E(() => window.__dustin.threads.ghostSay());
  const ghostAt = () => E(() => window.__dustin.story.get('ghost') || 0);
  check(/Nobody has put me on my mark/.test(await ghostSays()), 'on its mark, the ghost light has a first line');
  check(/work lights on in the dimmer room/.test(await ghostSays()), 'then it asks for the work lights to be turned off');
  check(await until(() => window.__dustin.threads.steps().some((s) => s.id === 'ghost' && /work lights/.test(s.text) && s.target), null, 5000), 'which is tracked, with a marker');
  check(await until(() => window.__dustin.save.notes.some((n) => /The ghost light: /.test(n)), null, 20000), 'and written down');
  await tp(17.2, 0.2, -14.8, -Math.PI / 2);
  check(/Turn off the work lights/.test(await E(() => document.querySelector('#prompt').textContent)), 'the switch is in the dimmer room', await E(() => document.querySelector('#prompt').textContent));
  await page.keyboard.press('KeyE');
  check(await until(() => (window.__dustin.story.get('ghost') || 0) === 1, null, 5000), 'the work lights are off');
  check(/Stand here/.test(await ghostSays()), 'then it asks him to stand with it');
  // the cast is on stage by now and walks into the light: it does not stay on its mark, and has been
  // knocked off the stage and ten metres away inside the two seconds. So he stands by wherever it is
  // now, and when it gets away from him before the time is up he goes to it again, from the other side
  const lightNow = () => E(() => {
    const g = window.__dustin, p = g.player.pos, t = g.props.list.find((x) => x.id === 'ghostlight').body.translation();
    return { at: [t.x, t.y, t.z], away: +Math.hypot(p.x - t.x, p.z - t.z).toFixed(2) };
  });
  let stood = false, goes = 0;
  for (; goes < 8 && !stood; goes++) {
    const { at } = await lightNow(), side = goes % 2 ? -1 : 1;
    await tp(at[0] + side * 1.6, at[1] + 0.3, at[2], side * Math.PI / 2);
    // done, or the light is nearly out of his reach (3 m) again
    const moved = await until(() => {
      const g = window.__dustin, p = g.player.pos, t = g.props.list.find((x) => x.id === 'ghostlight').body.translation();
      return (g.story.get('ghost') || 0) === 2 || Math.hypot(p.x - t.x, p.z - t.z) > 2.5;
    }, null, 30000);
    if (!moved) break;
    stood = await ghostAt() === 2;
  }
  check(stood, 'he stands with it', `${goes} goes, ${JSON.stringify(await lightNow())}, ${await ghostAt()}`);
  const notYet = await ghostSays();
  await E(() => window.__dustin.story.setAct(2));
  const night = await ghostSays();
  check(!/say good night/.test(notYet) && /say good night/.test(night), 'in the evening it asks to be said good night to', notYet + ' | ' + night);
  // (it may have been walked into since: go to wherever it is now)
  const gp2 = await E(() => { const t = window.__dustin.props.list.find((x) => x.id === 'ghostlight').body.translation(); return [t.x, t.y, t.z]; });
  // the headliner performs centre stage, right where it stands, and nobody is moved out of the way.
  // Dead centre wins outright, so Dustin looks down at the light itself, from whichever side of it
  // has nobody standing in between: she would be in the way there, and he would step round her
  const side = await E(([x, z]) => {
    const near = (sx) => Math.min(...window.__dustin.npcs.filter((n) => !n.rag && !n.gone).map((n) => Math.hypot(n.pos.x - sx, n.pos.z - z)));
    return near(x + 1.1) >= near(x - 1.1) ? 1 : -1;
  }, [gp2[0], gp2[2]]);
  await tp(gp2[0] + side * 1.6, gp2[1] + 0.3, gp2[2], side * Math.PI / 2);
  await E(() => {
    const g = window.__dustin, pl = g.player.pos, t = g.props.list.find((x) => x.id === 'ghostlight').body.translation();
    const dx = t.x - pl.x, dz = t.z - pl.z, dy = t.y + 0.4 - (pl.y + 1.93);
    g.player.yaw = Math.atan2(-dx, -dz); g.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  });
  check(await until(() => /Say good night/.test(document.querySelector('#prompt').textContent), null, 5000), 'the light itself can be spoken to', await E(() => document.querySelector('#prompt').textContent));
  await page.keyboard.press('KeyE');
  check(await until(() => (window.__dustin.story.get('ghost') || 0) === 3, null, 5000), 'good night');
  check(await until(() => window.__dustin.story.thanked('ghost'), null, 30000), 'and the ghost light says thank you');
  check(/ghost light said thank you/.test(await E(() => window.__dustin.hooks.endingLines('good').join(' | '))), 'which is in the ending');
  await E(() => { window.__dustin.ghostSecs = 0; });

  section('other dustin');
  // by the evening he has been taken for the technical director, and nothing stops it
  await E(() => { const g = window.__dustin, f = g.save.story.flags; for (const k of ['od1', 'od2', 'od3']) delete f[k]; g.save.errands.wrongdustin = { st: 0, step: 0, have: 0 }; (g.actT = 1e6, g.story.setAct(1)); });
  const od = () => E(() => { const g = window.__dustin, n = g.npcs.find((x) => x.id === 'otherdustin'); return { x: n.pos.x, z: n.pos.z, headset: !!(n.headset && n.headset.visible), line: n.nextLine().t }; });
  const od1 = await od();
  check(od1.z > 30 && !od1.headset && /backbone of the production/.test(od1.line), 'in the afternoon Other Dustin is in the coffee shop, and has been called the backbone', JSON.stringify(od1));
  await E(() => window.__dustin.story.setAct(2));
  const od2 = await od();
  check(od2.z < 0 && od2.headset && /They gave me a headset/.test(od2.line), 'in the evening he is in the house with a headset on', JSON.stringify(od2));
  const odEnd = await E(() => { const g = window.__dustin, read = () => g.hooks.endingLines('good').join(' | '); const a = read(); g.save.errands.wrongdustin.st = 2; return [a, read()]; });
  check(/"our technical director, Dustin"/.test(odEnd[0]) && !/delivered to Dustin's office/.test(odEnd[0]), 'the director thanks the wrong Dustin', odEnd[0]);
  check(/delivered to Dustin's office by mistake/.test(odEnd[1]), "and seeing the email business through gets the flowers sent to the right office", odEnd[1]);
  await tp(0, 0.2, -1, Math.PI); await gsleep(0.5); await shot('12-other-dustin');

  section('time of day');
  // the town is lit once, into its vertices; when an act opens it is all lit again
  const lit = () => E(() => {
    const g = window.__dustin, B = g.world.builder;
    let sum = 0; for (const m of B.meshes) { const c = m.geometry.attributes.color.array; for (let i = 0; i < c.length; i += 97) sum += c[i]; }
    const mq = g.world.marquee.material.color;
    return { act: g.timeOfDay, sum: Math.round(sum), street: g.hooks.lightAt(30, 0, 27, 0, 1, 0).map((x) => +x.toFixed(2)), stage: g.hooks.lightAt(0, 1, -12, 0, 1, 0).map((x) => +x.toFixed(2)), lamps: g.hooks.now().street, shadows: B.blobMesh.visible, marquee: +mq.r.toFixed(2), sky: g.gfx.scene.background.getHex(), haze: g.hooks.now().haze, ms: Math.round(g.rebakeMs || 0) };
  });
  await tp(6, 0.2, 27, 0); await gsleep(0.3);
  const eve = await lit();
  await E(() => (window.__dustin.actT = 1e6, window.__dustin.story.setAct(0))); await gsleep(0.3);
  const morn = await lit();
  await tp(4, 0.2, 31, Math.PI, 0.1); await gsleep(0.4); await shot('60-morning');
  // (the README's views of Main Street: down the street from its east end, then back to where the section stood)
  await tp(30, 0.2, 29, Math.PI / 2, 0.05); await gsleep(0.4); await shot('60b-street'); await tp(4, 0.2, 31, Math.PI, 0.1);
  await E(() => (window.__dustin.actT = 1e6, window.__dustin.story.setAct(1))); await gsleep(0.4);
  const noon = await lit();
  await shot('61-afternoon');
  await tp(30, 0.2, 29, Math.PI / 2, 0.05); await gsleep(0.4); await shot('61b-street'); await tp(4, 0.2, 31, Math.PI, 0.1);
  await E(() => window.__dustin.story.setAct(2)); await gsleep(0.4);
  const dusk = await lit();
  await shot('62-evening');
  await tp(30, 0.2, 29, Math.PI / 2, 0.05); await gsleep(0.4); await shot('62b-street'); await tp(4, 0.2, 31, Math.PI, 0.1);
  check(morn.act === 0 && noon.act === 1 && dusk.act === 2, 'the light follows the act', JSON.stringify([morn.act, noon.act, dusk.act]));
  check(noon.sum !== morn.sum && dusk.sum < morn.sum * 0.9 && dusk.sum === eve.sum, 'the town is lit again each time, and the same way for the same hour', JSON.stringify([morn.sum, noon.sum, dusk.sum, eve.sum]));
  check(noon.street.join() !== morn.street.join() && dusk.street[2] > dusk.street[0] && morn.street[0] > dusk.street[0], 'the street is brighter at two and blue at half past seven', JSON.stringify([morn.street, noon.street, dusk.street]));
  check(morn.stage.join() === noon.stage.join() && noon.stage.join() === dusk.stage.join(), 'indoors keeps its own gloom', JSON.stringify([morn.stage, dusk.stage]));
  check(!morn.lamps && dusk.lamps === 1 && morn.shadows && !dusk.shadows && dusk.marquee > noon.marquee, 'in the evening the lamps and the marquee are on and the shadows are gone', JSON.stringify([dusk.lamps, dusk.shadows, noon.marquee, dusk.marquee]));
  check(dusk.sky !== morn.sky, 'and the sky is a different colour', JSON.stringify([morn.sky.toString(16), dusk.sky.toString(16)]));
  const worst = await E(() => Math.round(window.__dustin.rebakeMax || 0));
  console.log(`  (lighting the town again took ${dusk.ms} ms; the longest this run was ${worst} ms)`);
  check(worst > 0 && worst < 4000 * SLOW, 'lighting the town again is quick enough to do behind a card', worst + ' ms');

  section('pause');
  await page.keyboard.press('KeyP');
  check(await until(() => window.__dustin.mode === 'paused', null, 5000), 'P pauses');
  await sleep(300);
  await shot('15-pause');
  await page.click('#btn-pause-feedback');
  const info = await E(() => Object.fromEntries([...document.querySelectorAll('#fb-info tr')].map((tr) => [tr.cells[0].textContent, tr.cells[1].textContent])));
  const here = await E(() => window.__dustin.areaName);
  check(info['Sent from'] === 'the pause screen' && info.Where === here.replace(/[^\w .,:;()/+%#'-]/g, ' ').replace(/\s+/g, ' ').trim() && / fps$/.test(info['Frame rate']), 'FEEDBACK on the pause screen says where Dustin was standing', `${info.Where}, ${info['Jobs done']} jobs, ${info['Frame rate']}`);
  await page.click('#screen-feedback .back');
  check(await E(() => !document.querySelector('#screen-pause').hidden && window.__dustin.mode === 'paused'), 'and BACK returns to the pause screen, still paused');
  await page.click('#btn-resume');
  check(await until(() => window.__dustin.mode === 'play', null, 5000), 'resume returns to play');

  section('some people shove back');
  await calm();
  await E(() => { const g = window.__dustin, c = g.npcs.find((n) => n.id === 'cop'); c.pos.set(-37, 0.1, 8); c.state = 'scripted'; g.shoveBacks = 0; });
  const sb = [];
  for (let i = 0; i < 2; i++) {
    await tp(-37, 0.2, 9.6, 0); // the park: the road has a car on it
    // the cost is read as the highest the meter gets in the half second after: a dog standing near takes a little back off it
    await E(() => { const g = window.__dustin; g.rage = 0; window.__z0 = g.player.pos.z; window.__peak = 0; clearInterval(window.__pk); window.__pk = setInterval(() => { window.__peak = Math.max(window.__peak, g.rage); }, 10); });
    await page.keyboard.press('KeyF');
    await gsleep(0.5);
    sb.push(await E(() => { const g = window.__dustin, c = g.npcs.find((n) => n.id === 'cop'); clearInterval(window.__pk); return { rage: +Math.max(window.__peak, g.rage).toFixed(1), down: !!c.rag, moved: +(g.player.pos.z - window.__z0).toFixed(1) }; }));
    if (i === 0) await shot('25-shoved-back');
  }
  check(!sb[0].down && sb[0].moved > 1.5 && sb[0].rage > 5, 'shoving the cop gets Dustin shoved back, and it costs patience', JSON.stringify(sb[0]));
  check(sb[1].rage > sb[0].rage + 1.5, 'each shove back costs more than the last', sb.map((x) => x.rage).join(' -> '));
  check(await E(() => !!window.__dustin.save.achievements.shoved), 'and there is an achievement for finding that out');
  await E(() => { const g = window.__dustin; g.npcs.find((n) => n.id === 'cop').release(30); const gd = g.guards[0]; gd.state = 'scripted'; g.rage = 0; g.player.teleport(gd.pos.x, gd.pos.y + 0.15, gd.pos.z + 1.4, 0); window.__z0 = g.player.pos.z; });
  await gsleep(0.4);
  await E(() => { window.__dustin.rage = 0; });
  await page.keyboard.press('KeyF');
  await gsleep(0.5);
  const gb = await E(() => { const g = window.__dustin; const r = { rage: +g.rage.toFixed(1), down: g.guards.filter((x) => x.rag).length, divaDown: !!g.diva.rag }; g.guards[0].state = g.guards[0].baseState; return r; });
  check(gb.down === 0 && !gb.divaDown && gb.rage > 8 && gb.rage < 24, 'the entourage shoves back too: once per shove', JSON.stringify(gb));
  await calm();

  section('map');
  await tp(1.4, 0.2, -28.6, Math.PI);
  await page.keyboard.press('KeyM');
  check(await until(() => !document.getElementById('map').hidden && document.querySelectorAll('#tasks li').length === 15, null, 5000), 'M opens the map with the to-do list beside it');
  await gsleep(0.4);
  const mp = await E(() => {
    const c = document.getElementById('map-canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
    const r = c.getBoundingClientRect(), side = document.getElementById('map-side').getBoundingClientRect();
    const clipped = [...document.querySelectorAll('#tasks li')].filter((li) => li.getBoundingClientRect().bottom > side.bottom + 1).length;
    return { colours: seen.size, w: Math.round(r.width), h: Math.round(r.height), clipped, mode: window.__dustin.mode };
  });
  check(mp.colours >= 8 && mp.w > 200 && mp.h > 200, 'the map is drawn', JSON.stringify(mp));
  check(mp.clipped === 0, 'every job on the list is visible');
  await shot('26-map');
  const mz = await E(() => window.__dustin.player.pos.z);
  check(mp.mode === 'play' && (await walkUntil(['KeyW'], () => window.__dustin.player.pos.z > -27.6, 15000)), 'the game keeps running and Dustin can walk with the map open', mz.toFixed(1));
  await page.keyboard.press('Tab');
  check(await until(() => document.getElementById('map-side').classList.contains('book') && document.querySelectorAll('#notes li').length >= 3 && !document.getElementById('map').hidden, null, 5000), 'Tab turns to the notebook: errands and things overheard', await E(() => document.querySelectorAll('#notes li').length + ' entries'));
  const nb = await E(() => { const side = document.getElementById('map-side').getBoundingClientRect(); return { text: document.getElementById('notes').innerText.slice(0, 400), done: document.querySelectorAll('#notes li.done').length, tasksHidden: getComputedStyle(document.getElementById('tasks')).display === 'none', footIn: document.getElementById('map-foot').getBoundingClientRect().bottom <= side.bottom + 1 }; });
  check(nb.done >= 2 && nb.tasksHidden && nb.footIn, 'it lists what has been handled, in place of the to-do list', JSON.stringify(nb));
  await gsleep(0.3); await shot('27-notebook');
  await page.keyboard.press('Tab');
  check(await until(() => document.getElementById('map').hidden, null, 5000), 'Tab again folds it away');

  section('production meeting');
  // no help with the meter here: from empty, three sips in the gaps is what gets him out.
  // Three days ended, to show the day's multiplier does not reach the meeting.
  await calm();
  const endingsBefore = await E(() => window.__dustin.save.endings || 0);
  await E(() => { window.__dustin.save.endings = 3; });
  // the agenda (a pre-read: the section after this one) skipped: the meeting is the one it always was
  const agendaBefore = await E(() => { const st = window.__dustin.story, was = st.get('agenda'); st.set('agenda', 'skipped'); return was; });
  await kyleAway(); // the meeting's lines are what this measures: nobody else's
  await tp(-15.7, 0.2, 4.3, 0, -0.4);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.meeting, null, 5000), 'the meeting starts');
  check(await until(() => /Sip coffee \(3 left\)/.test(document.getElementById('prompt').textContent), null, 3000), 'E is the coffee while it lasts', await E(() => document.getElementById('prompt').textContent));
  await E(() => { window.__dustin.rage = 0; });
  let peak = 0, sipsOk = 0;
  for (const after of [2, 4, 5]) {
    // the quiet after a line: nobody talking, with time left before the next
    await until((k) => { const m = window.__dustin.meeting; return !m || (m.i >= k && m.gap && m.t > 1.2); }, after, 120000);
    peak = Math.max(peak, await E(() => window.__dustin.rage));
    const before = await E(() => { const m = window.__dustin.meeting; return m && { sips: m.sips, rage: window.__dustin.rage }; });
    if (!before) break;
    await page.keyboard.press('KeyE');
    if (await until((n) => { const m = window.__dustin.meeting; return m && m.sips < n && !m.callout; }, before.sips, 5000)) sipsOk++;
    if (after === 2) await shot('16-meeting');
  }
  await until(() => !window.__dustin.meeting, null, 300000);
  const sat = await E(() => ({ rage: Math.round(window.__dustin.rage), melt: window.__dustin.meltdown > 0, met: window.__dustin.met }));
  check(sipsOk === 3, 'three sips, each in a gap between lines, and nobody calls him out', sipsOk);
  check(await task('meeting') && !sat.melt && sat.rage >= 50 && sat.rage < 99.5, 'from empty, the meeting can be sat through with the coffee well spent: only just', JSON.stringify(sat));
  check(!!sat.met && sat.met.sat && sat.met.said === 7 && !sat.met.struck && await E(() => window.__dustin.story.get('agenda')) === 'skipped', 'with the agenda skipped it runs all seven lines', JSON.stringify(sat.met));
  await E((was) => { const st = window.__dustin.story; if (was) st.set('agenda', was); else st.clear('agenda'); }, agendaBefore);

  // a sip while somebody is talking: he is called out, and it costs him
  await calm();
  await tp(-15.7, 0.2, 4.3, 0, -0.4);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.meeting, null, 5000), 'a second meeting, because there is always a second meeting');
  await until(() => { const m = window.__dustin.meeting; return m && m.i >= 1 && !m.gap; }, null, 20000);
  await page.keyboard.press('KeyE');
  check(await until(() => { const m = window.__dustin.meeting; return m && m.callout; }, null, 3000), 'a sip mid-sentence: everybody heard');
  check(await until(() => /with us|coffee more interesting|slurping/i.test(document.getElementById('subs').textContent), null, 30000), 'and once they finish, the director makes it about Dustin', await E(() => document.getElementById('subs').textContent.slice(0, 120)));
  await tp(-6, 0.2, 4.3, 0);
  check(await until(() => !window.__dustin.meeting && !!window.__dustin.save.achievements.walkout, null, 5000), 'walking out still ends it, and still counts');
  await E((n) => { window.__dustin.save.endings = n; }, endingsBefore);
  return housePreReads(page, k);
}

// The end of the house group: the notebook, then the pre-reads. Each sets up the day it wants, so --section can start here and leave out the rest.
// (Inbox zero says the same, but it needs the day the sections before it leave: on a fresh one it fails.)
async function housePreReads(page, k) {
  const { shot, E, until, gsleep, walkUntil, calm, tp, pos, mode, stats, task, day, marks, talkTo, line, kyleAway } = k;

  section('the notebook scrolls');
  // A notebook longer than its pane, on a short landscape phone screen (568x320): a swipe on the list reads on
  // without folding the map, and so do PgDn and the wheel. The notes, the errands, the screen and touch are put
  // back as they were.
  await until(() => window.__dustin.mode === 'play' && !window.__dustin.meeting, null, 120000);
  await calm();
  const vp0 = page.viewportSize();
  await E(() => {
    const g = window.__dustin, s = g.save;
    window.__nb = { notes: JSON.stringify(s.notes), errands: JSON.stringify(s.errands), track: s.track, touch: document.body.classList.contains('touch'), tab: g.ui.mapTab };
    for (let i = 1; i <= 7; i++) s.notes.push(`Smoke note ${i}: somebody said something worth writing down, and it went in the notebook.`);
    let n = 0;
    for (const e of g.errands.list) if (n < 8 && !(s.errands[e.id] && s.errands[e.id].st)) { s.errands[e.id] = { st: 2, step: 0, have: 0 }; n++; }
    if (g.showTasks) g.hooks.foldMap();
    g.ui.touch(true);
  });
  await page.setViewportSize({ width: 568, height: 320 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  const touchAt = async (pts) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] });
    for (const p of pts.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  // where the last entry is against the list's visible pane, and what else is on screen
  const nbAt = () => E(() => {
    const n = document.getElementById('notes'), box = n.getBoundingClientRect(), last = n.lastElementChild.getBoundingClientRect(), tabs = document.getElementById('map-tabs').getBoundingClientRect();
    return { open: !document.getElementById('map').hidden, book: document.getElementById('map-side').classList.contains('book'), entries: n.children.length, overflow: n.scrollHeight > n.clientHeight + 1,
      below: last.bottom > box.bottom + 1, inView: last.top >= box.top - 1 && last.bottom <= box.bottom + 1, tabsTop: Math.round(tabs.top), mid: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)], fold: (() => { const c = document.getElementById('map-canvas').getBoundingClientRect(); return [Math.round(c.left + c.width / 2), Math.round(c.top + c.height / 2)]; })() };
  });
  const atTop = () => until(() => { const n = document.getElementById('notes'), box = n.getBoundingClientRect(), last = n.lastElementChild.getBoundingClientRect(); return !document.getElementById('map').hidden && document.getElementById('map-side').classList.contains('book') && n.scrollHeight > n.clientHeight + 1 && last.bottom > box.bottom + 1; }, null, 8000);
  const lastInView = (t = 3000) => until(() => { const n = document.getElementById('notes'), box = n.getBoundingClientRect(), last = n.lastElementChild.getBoundingClientRect(); return last.top >= box.top - 1 && last.bottom <= box.bottom + 1; }, null, t);
  await page.keyboard.press('KeyM');
  await until(() => !document.getElementById('map').hidden, null, 5000);
  await page.keyboard.press('KeyM');
  const nb0 = (await atTop()) && await nbAt();
  check(!!nb0 && nb0.entries >= 15, 'at 568x320, seven notes and eight errands run the notebook past the bottom of its pane', JSON.stringify(nb0));
  if (nb0) {
    // swipes up, each starting on an entry, until the last one is all there
    let swipes = 0, stayed = true, reached = false;
    const [x, y] = nb0.mid;
    for (; swipes < 14 && !reached; swipes++) {
      await touchAt([{ x, y: y + 50 }, { x, y: y + 30 }, { x, y: y + 10 }, { x, y: y - 10 }, { x, y: y - 30 }, { x, y: y - 50 }]);
      stayed = stayed && await E(() => !document.getElementById('map').hidden);
      reached = await lastInView(1500);
    }
    const sw = await nbAt();
    check(reached && stayed && sw.open && sw.book && sw.tabsTop === nb0.tabsTop, 'a swipe on the list reads on to its last entry: the map stays open and the tabs stay put', JSON.stringify({ swipes, stayed, ...sw }));
    await shot('27b-notebook-swiped');
    // the tabs still turn the page, and the notebook opens at its top again
    await touchAt([{ x: (await E(() => { const r = document.getElementById('map-title').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }))[0], y: nb0.tabsTop + 8 }]);
    check(await until(() => !document.getElementById('map-side').classList.contains('book') && !document.getElementById('map').hidden, null, 5000), 'a tap on TO DO still turns to the list');
    const nt = await E(() => { const r = document.getElementById('notes-title').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await touchAt([{ x: nt[0], y: nt[1] }]);
    check(await atTop(), 'and NOTEBOOK back to the notebook, at its top');
    // the keyboard: PgDn, as often as it takes
    let presses = 0, keyed = false;
    for (; presses < 14 && !keyed; presses++) {
      await page.keyboard.press('PageDown');
      keyed = await lastInView(1500);
    }
    const kb = await nbAt();
    check(keyed && kb.open && kb.book, 'PgDn reads on to the last entry too, and the map stays open', JSON.stringify({ presses, ...kb }));
    await page.keyboard.press('Home');
    check(await atTop(), 'Home goes back to the top');
    // the wheel, turned over the map beside the list (where a locked pointer's wheel lands too)
    await page.mouse.move(nb0.fold[0], nb0.fold[1]);
    let turns = 0, wheeled = false;
    for (; turns < 20 && !wheeled; turns++) {
      await page.mouse.wheel(0, 120);
      wheeled = await lastInView(1500);
    }
    check(wheeled && (await nbAt()).open, 'and so does the wheel', JSON.stringify({ turns }));
    // a tap off the list, on the map, still folds it
    await touchAt([{ x: nb0.fold[0], y: nb0.fold[1] }]);
    check(await until(() => document.getElementById('map').hidden, null, 5000), 'a tap on the map, off the list, still folds it away');
  }
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await cdp.detach();
  await page.setViewportSize(vp0);
  await E(() => {
    const g = window.__dustin, s = g.save, w = window.__nb;
    if (g.showTasks) g.hooks.foldMap();
    s.notes = JSON.parse(w.notes); s.errands = JSON.parse(w.errands); s.track = w.track;
    g.ui.touch(w.touch); g.ui.mapTab = w.tab;
    g.errands.refresh();
  });

  section('pre-reads');
  // Email that helps with a scene coming up, if it is read before the scene starts: Marge's agenda for the
  // production meeting, and HR's for the next presentation. This section sets up the day it wants (the afternoon,
  // with nothing else in the queue) and puts back the one it found.
  await until(() => window.__dustin.meltdown <= 0 && !window.__dustin.meeting && !window.__dustin.wanted.busy && window.__dustin.mode === 'play', null, 120000);
  await calm();
  await E(() => {
    const g = window.__dustin, s = g.save;
    const mine = (k) => /^(imp|fuse|said|dark):/.test(k) || ['agenda', 'hrPre', 'ooo', 'oooHeld', 'allFloor', 'hrPass', 'outQ'].includes(k);
    window.__pr = {
      was: { flags: JSON.stringify(s.story.flags), mail: JSON.stringify(s.story.mail), act: g.story.act, inbox: s.inbox, mailI: s.mailI, tasks: JSON.stringify(s.tasks), score: s.score, hr: JSON.stringify(s.hr), ach: JSON.stringify(s.achievements), len: g.wanted.len },
      // the afternoon: the story's email read, everything that wants an answer answered, a clean file, and junk to read
      day() {
        const f = s.story.flags;
        for (const k of Object.keys(f)) if (mine(k)) delete f[k];
        (g.actT = 1e6, g.story.setAct(1));
        for (const x of g.fuses.threads()) f['imp:' + x.id] = 'replied';
        for (const x of g.office.dueAll()) s.story.mail[x.id] = 1;
        s.wanted = 0; s.hr.record = 0; s.inbox = 60; s.mailI = Math.max(1, s.mailI || 0);
        g.office.passed = {}; g.office.last = null; g.met = null;
        g.office.wasZero = g.office.isZero();
        g.office.draw();
      },
      see() {
        const f = s.story.flags, d = g.mode === 'dialogue' && g.ui._dlg;
        return {
          waiting: g.prereads.waiting().map((x) => x.id).join(' '), agenda: f.agenda, hrPre: f.hrPre, inbox: s.inbox, read: s.mailI, rage: Math.round(g.rage * 100) / 100,
          burning: g.fuses.burning().length, monitor: g.office.shown, last: g.office.last, toasts: document.querySelector('#toasts').textContent,
          dlg: d ? { who: d.who, role: d.role, text: d.text, opts: d.options.map((o) => o.label) } : null,
        };
      },
      back() {
        const w = this.was;
        (g.actT = 1e6, g.story.setAct(w.act)); // before the flags are back: an act opening moves what is burning on
        s.story.flags = JSON.parse(w.flags); s.story.mail = JSON.parse(w.mail);
        s.inbox = w.inbox; s.mailI = w.mailI; s.tasks = JSON.parse(w.tasks); s.score = w.score; s.hr = JSON.parse(w.hr); s.achievements = JSON.parse(w.ach); s.wanted = 0;
        g.wanted.len = w.len; g.wanted.coolT = 0; g.met = null;
        g.hooks.refreshTasks && g.hooks.refreshTasks();
        g.office.passed = {}; g.office.wasZero = g.office.isZero();
        g.office.draw();
      },
    };
    window.__pr.day();
  });
  const pr = () => E(() => window.__pr.see());
  // E at the computer, until an email with a choice is up or one has been read
  const email = async () => {
    await settled();
    await tp(-18.1, 0.2, -16.6, 0, -0.4);
    const n = await E(() => window.__dustin.save.mailI);
    await page.keyboard.press('KeyE');
    await until((n) => { const g = window.__dustin; return g.save.mailI > n || (g.mode === 'dialogue' && !!g.ui._dlg); }, n, 5000);
    return pr();
  };
  const settled = () => until(() => window.__dustin.meltdown <= 0 && !window.__dustin.meeting && !window.__dustin.wanted.busy && window.__dustin.mode === 'play', null, 120000);
  const picked = (how) => until((how) => { const g = window.__dustin; return g.mode === 'play' && !!g.office.last && g.office.last.pick === how; }, how, 5000);

  // the agenda: in the queue once the afternoon has opened, after the story's email
  const p0 = await pr();
  check(p0.waiting === 'agenda' && p0.agenda === undefined && p0.burning === 0, 'when act 1 opens, Marge\'s agenda is waiting: a pre-read, and nothing burning', JSON.stringify(p0));
  const p1 = await email();
  check(!!p1.dlg && p1.dlg.who === 'From: Marge' && /^PRE-READ: Agenda, production meeting/.test(p1.dlg.text) && p1.dlg.role === 'optional', 'it comes up as a sender and a subject tagged PRE-READ', JSON.stringify(p1.dlg));
  check(!!p1.dlg && p1.dlg.opts.length === 2 && /^Read/.test(p1.dlg.opts[0]) && /^Skip/.test(p1.dlg.opts[1]), 'with two choices: read it, or skip it. No reply', JSON.stringify(p1.dlg && p1.dlg.opts));
  check(p1.read === p0.read && p1.inbox === p0.inbox && p1.burning === 0 && p1.monitor === 0 && p1.agenda === undefined, 'offering it reads nothing and burns nothing: it has no fuse', JSON.stringify(p1));
  await shot('53g-pre-read');
  // skipped, with the button a phone would use
  await E(() => { window.__dustin.rage = 20; });
  await page.click('#dialog .dlg-opts button:nth-child(2)');
  check(await picked('skip'), 'Skip closes it');
  const p2 = await pr();
  check(p2.agenda === 'skipped' && p2.waiting === '' && p2.rage <= 20 && p2.read === p1.read && p2.inbox === p1.inbox - 1 && /Skipped\./.test(p2.toasts), 'skipping is free, and it is gone', JSON.stringify(p2));
  const p3 = await email();
  check(!p3.dlg && p3.read === p2.read + 1 && p3.agenda === 'skipped', 'the next email is just email', JSON.stringify({ dlg: p3.dlg, read: p3.read }));

  // read: it costs patience now, and the next meeting is a line shorter
  await E(() => { const g = window.__dustin; g.story.clear('agenda'); g.office.last = null; });
  const p4 = await email();
  await E(() => { window.__dustin.rage = 20; });
  await page.keyboard.press('Digit1');
  check(!!p4.dlg && await picked('read'), 'Read, with the key the box says');
  const p5 = await pr();
  check(p5.agenda === 'read' && p5.waiting === '' && p5.last.rose === 8 && p5.read === p4.read + 1 && p5.burning === 0, 'reading it costs 8 patience and counts as an email read', JSON.stringify(p5));
  check(/PRE-READ: Agenda/.test(p5.toasts) && /Somebody will be surprised/.test(p5.toasts), 'and says so', p5.toasts.slice(-160));
  await E(() => { const g = window.__dustin; g.rage = 0; for (const n of g.npcs) n.cool = 999; });
  await kyleAway(); // Marge's line is what this measures: a line of Kyle's before it costs what hers does not
  await tp(-15.7, 0.2, 4.3, 0, -0.4);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.meeting, null, 5000) && await E(() => window.__dustin.meeting.struck && window.__dustin.story.get('agenda') === 'gone'), 'the meeting starts with an item struck, and the agenda is used up');
  await E(() => { window.__dustin.rage = 0; });
  // coffee in the quiet after a line, as in the meeting before: after the second, Marge speaks in place of Sven
  const trail = [];
  const sipAfter = async (k) => {
    await until((k) => { const m = window.__dustin.meeting; return !m || (m.said >= k && m.gap && m.t > 1.2); }, k, 120000);
    const at = await E(() => { const g = window.__dustin, m = g.meeting; return m && { said: m.said, i: m.i, rage: Math.round(g.rage * 10) / 10, sips: m.sips }; });
    trail.push(at);
    if (!at) return;
    await page.keyboard.press('KeyE');
    await until((n) => { const m = window.__dustin.meeting; return !m || m.sips < n; }, at.sips, 5000);
  };
  await sipAfter(2);
  const before3 = await E(() => window.__dustin.rage);
  const struck = await until(() => { const m = window.__dustin.meeting; return !!m && m.marge; }, null, 60000) && await E(() => { const g = window.__dustin, m = g.meeting; return m && { i: m.i, said: m.said, rage: g.rage, subs: document.getElementById('subs').textContent.slice(0, 160) }; });
  check(!!struck && /Sven's item has been struck\. By Dustin, who read the agenda/.test(struck.subs), 'at the struck item Marge says who struck it', JSON.stringify(struck));
  // when she has finished, and before the next line: the meter is no higher than it was before she started
  const after3 = await until(() => { const m = window.__dustin.meeting; return !m || (m.marge && m.gap && m.t > 0.3); }, null, 60000) && await E(() => { const g = window.__dustin, m = g.meeting; return m && { i: m.i, said: m.said, rage: g.rage }; });
  check(!!struck && !!after3 && after3.i === 3 && after3.said === 2 && struck.rage <= before3 + 0.01 && after3.rage <= before3 + 0.01, 'and her saying so costs him nothing', JSON.stringify({ before3, struck, after3 }));
  await sipAfter(4);
  await sipAfter(5);
  await until(() => !window.__dustin.meeting, null, 300000);
  const met6 = await E(() => ({ met: window.__dustin.met, melt: window.__dustin.meltdown > 0, rage: Math.round(window.__dustin.rage) }));
  check(!!met6.met && met6.met.sat && met6.met.said === 6 && met6.met.struck && met6.met.marge && !met6.melt, 'the meeting ends after six lines, not seven', JSON.stringify({ ...met6, trail }));

  // left unread: when the meeting starts it is no longer in the queue, and the meeting is the usual one
  await settled();
  await calm();
  await E(() => { const g = window.__dustin; g.story.clear('agenda'); g.office.last = null; });
  const p6 = await pr();
  await tp(-15.7, 0.2, 4.3, 0, -0.4);
  await page.keyboard.press('KeyE');
  check(p6.waiting === 'agenda' && await until(() => !!window.__dustin.meeting, null, 5000), 'another agenda, unread, and another meeting');
  const p7 = await E(() => ({ ...window.__pr.see(), struck: window.__dustin.meeting && window.__dustin.meeting.struck }));
  check(p7.agenda === 'gone' && p7.waiting === '' && p7.struck === false, 'an agenda left unread when the meeting starts leaves the queue, and strikes nothing', JSON.stringify(p7));
  await tp(-6, 0.2, 4.3, 0);
  await settled();
  await calm();
  const p8 = await email();
  check(!p8.dlg && p8.read === p7.read + 1, 'and at the computer there is only email', JSON.stringify({ dlg: p8.dlg, read: p8.read }));

  // HR's: each time the file reaches three marks, one at a time
  await settled();
  await E(() => { const g = window.__dustin, w = g.wanted; g.story.set('agenda', 'gone'); w.coolT = 999; g.save.wanted = 2; w.level = 3; w.level = 2.5; w.level = 3.2; g.office.last = null; });
  const h0 = await pr();
  check(h0.waiting === 'hr' && h0.hrPre === 'wait' && h0.burning === 0, 'when the HR file reaches three marks, HR sends a pre-read: one, however often it gets there', JSON.stringify(h0));
  const h1 = await email();
  check(!!h1.dlg && h1.dlg.who === 'From: HR' && /^PRE-READ: Professionalism: what to expect/.test(h1.dlg.text) && h1.dlg.opts.length === 2, 'it comes up the same way', JSON.stringify(h1.dlg));
  await page.keyboard.press('Digit1');
  check(await picked('read') && await E(() => window.__dustin.story.get('hrPre')) === 'read', 'and can be read');
  await E(() => { const g = window.__dustin, w = g.wanted; g.save.wanted = 2; w.level = 3; });
  const h2 = await pr();
  check(h2.hrPre === 'read' && h2.waiting === '', 'with one read and not yet used, HR sends no other', JSON.stringify(h2));
  // the next presentation: the right answer on its quiz is starred
  const hrVisit = async () => {
    await until(() => window.__dustin.meltdown <= 0 && !window.__dustin.wanted.busy && window.__dustin.mode === 'play', null, 120000);
    await E(() => { const g = window.__dustin, h = g.save.hr; g.wanted.len = 8; g.wanted.coolT = 0; h.today = 0; h.record = 1; h.writeups = 0; g.rage = 0; g.save.wanted = 5; g.wanted.quietT = 10; });
    if (!(await until(() => window.__dustin.wanted.dripping, null, 10000))) return null;
    const at = await E(() => ({ starred: window.__dustin.wanted.scene.starred, ...window.__pr.see() }));
    await until(() => { const s = window.__dustin.wanted.scene; return !s || !!s.quiz; }, null, 60000);
    const q = await E(() => { const g = window.__dustin, s = g.wanted.scene; return s && s.quiz && g.ui._dlg === s.quiz.dlg ? { right: s.quiz.q.right, opts: g.ui._dlg.options.map((o) => o.label), plain: s.quiz.q.a } : null; });
    return { at, q };
  };
  const hrOver = async (q) => {
    if (q) await page.keyboard.press('Digit' + (q.right + 1));
    return until(() => !window.__dustin.wanted.busy && window.__dustin.mode === 'play', null, 90000);
  };
  const v1 = await hrVisit();
  check(!!v1 && v1.at.starred === true && v1.at.hrPre === undefined, 'the next presentation is the one he read up for, and the pre-read is used up', JSON.stringify(v1 && v1.at));
  check(!!v1 && !!v1.q && v1.q.opts.every((o, i) => (i === v1.q.right ? o === v1.q.plain[i] + ' ★' : o === v1.q.plain[i])), 'its quiz has the right answer starred, and only that one', JSON.stringify(v1 && v1.q));
  if (v1 && v1.q) await shot('53h-pre-read-star');
  check(await hrOver(v1 && v1.q), 'it ends');
  // the one after: HR has sent another, it goes unread, and nothing is starred
  await E(() => { const g = window.__dustin, w = g.wanted; w.coolT = 999; g.save.wanted = 2; w.level = 3; });
  const h3 = await pr();
  check(h3.waiting === 'hr' && h3.hrPre === 'wait', 'the file reaches three marks again: another', JSON.stringify(h3));
  const v2 = await hrVisit();
  check(!!v2 && v2.at.starred === false && v2.at.hrPre === undefined && v2.at.waiting === '', 'left unread when the presentation starts, it leaves the queue', JSON.stringify(v2 && v2.at));
  check(!!v2 && !!v2.q && v2.q.opts.every((o, i) => o === v2.q.plain[i]), 'and on that presentation the quiz marks nothing', JSON.stringify(v2 && v2.q));
  check(await hrOver(v2 && v2.q), 'it ends too');
  await E(() => window.__pr.back());
  const pEnd = await pr();
  check(pEnd.waiting === (await E(() => (window.__dustin.story.act >= 1 && !window.__dustin.story.get('agenda') ? 'agenda' : ''))) && pEnd.hrPre === undefined && pEnd.burning === (await E(() => window.__dustin.fuses.burning().length)), '(and the day is as it was)', JSON.stringify(pEnd));
  await calm();
  await page.context().close();
}

async function ending(browser) {
  const page = await open(browser);
  const k = kit(page), { shot, E, until, gsleep, walkUntil, calm, tp, pos, mode, stats, task, day, marks, talkTo, line } = k;
  await begin(page, k);
  // The day as the sections before this one used to leave it, set here so the group needs none of them:
  // the evening, eight jobs done, the errands run, the threads with Kyle, Marge, Lou and the ghost light
  // played out, and what Dustin wrote down along the way.
  await E(() => {
    const g = window.__dustin, s = g.save;
    (g.actT = 1e6, g.story.setAct(2));
    for (const id of ['diva', 'focus', 'cable', 'email', 'cat', 'ghost', 'actors', 'meeting']) s.tasks[id] = 1;
    Object.assign(s.story.flags, { kyleLine: 1, kyleHint: 1, fog: 'fixed', kyleTold: 1, divaStage: 3, casino: 'theatre', margeGap: 1, metSat: 1, report: 'good', louM: 1, louA: 1, louWear: 1, ghostFirst: 1, ghostAsked: 3, ghost: 3, od1: 1, od2: 1, walkout: 1 });
    for (const who of ['kyle', 'marge', 'lou', 'ghost']) s.story.thanks[who] = 1;
    for (const id of ['five0', 'unsend', 'loadin', 'thought2', 'five1', 'technotes', 'tech', 'halfhour', 'five2', 'headset', 'thought31']) s.story.mail[id] = 1;
    for (const [id, st, step, have] of [['comp', 2, 2, 0], ['coffee', 2, 1, 1], ['form', 2, 2, 0], ['report', 2, 2, 0], ['wrongdustin', 2, 0, 0], ['three', 2, 1, 0]]) s.errands[id] = { st, step, have };
    s.notes.push('Kyle knows about a noise. It is also a smell.', 'Kyle wants to "unsend" the fog machine.', 'Lou has never seen a show. Nobody ever brought a ticket.',
      'The ghost light: "Somebody left the work lights on in the dimmer room. It was not me this time. Turn them off."',
      'The ghost light: "Stand here. With me. Fifteen seconds. They put me out and they run. Nobody stands."',
      'The ghost light: "When you go tonight, say good night. Not to the house. To me."');
    g.flags.ghostLit = true;
    g.hooks.taskList();
  });

  section('rage + meltdown');
  await calm();
  await tp(6, 0.2, 29.5, 0.5);
  await E(() => { const g = window.__dustin; g.__hold = setInterval(() => { g.rage = 82; }, 100); });
  await gsleep(1.5);
  await shot('17-rage');
  await E(() => clearInterval(window.__dustin.__hold));
  await tp(0, 1.1, -9.5, Math.PI);
  await E(() => { window.__dustin.rage = 100; });
  check(await until(() => window.__dustin.meltdown > 0, null, 5000), 'a full meter starts a meltdown');
  await gsleep(3);
  await shot('18-meltdown');
  await until(() => window.__dustin.meltdown <= 0, null, 120000);
  const after = await E(() => { const g = window.__dustin; return { melt: g.meltdown, rage: Math.round(g.rage), mode: g.mode }; });
  check(after.melt <= 0 && after.rage < 30 && after.mode === 'play', 'the meltdown ends and resets the meter', JSON.stringify(after));
  await gsleep(1);
  await shot('19-wake');
  check(await until(() => window.__dustin.npcs.filter((n) => n.rag).length <= 2, null, 120000), 'everyone recovers after a meltdown');
  const woke = await E(() => { const g = window.__dustin, n = g.hooks.now(); return { act: n.act, sky: g.gfx.sky.material.color.getHex(), top: n.top }; });
  check(woke.act === 2 && woke.sky === 0xffffff, 'and he wakes up at the time of day he melted down in', JSON.stringify(woke));

  section('ending');
  // Marge's sandwich, found on the roof and handed over: the errand takes it out of the world for good
  const sandwiches = () => E(() => window.__dustin.props.list.filter((p) => p.type === 'sandwich').map((p) => { const t = p.body.translation(); return { id: p.id, held: p.held, home: [p.home.x, p.home.y, p.home.z].join(), near: Math.hypot(t.x - 17.95, t.y - 5.3, t.z - 3.55) < 1.5 }; }));
  const handOver = () => E(() => {
    const g = window.__dustin, er = g.errands, e = er.list.find((x) => x.id === 'sandwich'), p = g.props.list.find((x) => x.id === 'sandwich');
    if (!p) return 'no sandwich';
    er.start(e, true);
    g.props.pickUp(p, g.player.fp.hand); g.player.held = p; er.onPickup(p);
    const o = er.optionsFor('marge').find((x) => x.label === e.steps[0].say);
    if (!o) return 'nothing to say to Marge';
    o.then();
    return 'handed over';
  });
  const onRoof = (l) => l.length === 1 && l[0].id === 'sandwich' && !l[0].held && l[0].home === '17.95,5.3,3.55' && l[0].near;
  const gave = await handOver();
  check(gave === 'handed over' && await until(() => window.__dustin.save.errands.sandwich?.st === 2, null, 5000), 'Marge gets her sandwich', gave);
  check((await sandwiches()).length === 0, 'and it is gone from the world', JSON.stringify(await sandwiches()));
  await E(() => { const g = window.__dustin; for (const id of ['coffee', 'wrench', 'gaff', 'ghost', 'pigeons', 'actors', 'break', 'arcade']) g.save.tasks[id] = 1; g.rage = 0; g.save.wanted = 0; g.save.hr.record = 0; });
  // Nobody at the console: USE goes to whoever is nearest, and after a meltdown Marge is often right there.
  // (they are held there until the show is over, and let go at the curtain call below)
  await E(() => { const g = window.__dustin; window.__held = []; for (const n of g.npcs) { n.cool = 999; if (Math.hypot(n.pos.x - 10.6, n.pos.z + 17.2) < 8) { n.pos.set(1.4, 0.05, -26.5); n.state = 'scripted'; window.__held.push(n.id); } } });
  // the cards follow the day: the same day with two jobs the other way round reads differently
  const cards = await E(() => {
    const g = window.__dustin, t = g.save.tasks, keep = { ...t }, f = g.save.story.flags;
    const read = () => g.hooks.endingLines('good').join(' | ');
    t.focus = 1; delete t.pigeons; delete t.diva; delete t.cable; f.walkout = 1;
    const wrong = read();
    delete t.focus; t.pigeons = 1; delete f.walkout;
    const other = read();
    for (const k of Object.keys(t)) delete t[k];
    Object.assign(t, keep);
    return { wrong, other, n: g.hooks.endingLines('good').length, bad: g.hooks.endingLines('bad').join(' | ') };
  });
  check(/Nobody noticed the lighting/.test(cards.wrong) && /One of them left a review/.test(cards.wrong) && /marked as tentative/.test(cards.wrong), 'the ending has cards for what went right and what was left undone', cards.wrong);
  check(/pointing at the exit sign/.test(cards.other) && !/left a review/.test(cards.other) && !/tentative/.test(cards.other), 'a different day gets different cards', cards.other);
  check(!/unread emails/.test(cards.wrong) && /A short man in a headset stood up and waved/.test(cards.wrong), 'only the best four of the cards that compete are shown, and the fixed ones always are', cards.wrong);
  check(/its own file/.test(cards.bad) && /ending: A File Of Its Own/.test(cards.bad), 'what HR thinks still follows the file', cards.bad);
  // The meltdown throws people and furniture about, and whatever is dead centre under the crosshair
  // takes the prompt, nearest first (findTarget's first rule). So stand whoever and whatever landed
  // by the desk a few paces upstage of it before looking at it: this check is about the desk.
  await E(() => {
    const g = window.__dustin, near = (x, z) => Math.hypot(x - 10.6, z + 17.2) < 4;
    for (const n of g.npcs) {
      if (n.id === 'kyle' || n.gone || !near(n.pos.x, n.pos.z)) continue;
      if (n.rag) n.getUp();
      n.pos.x -= 6; n.target = { x: n.pos.x, z: n.pos.z }; n.sync();
    }
    for (const q of g.props.list) { const t = q.body.translation(); if (!q.held && near(t.x, t.z)) q.body.setTranslation({ x: t.x - 6, y: t.y + 0.2, z: t.z }, true); }
  });
  await tp(10.6, 1.1, -17.2, 0, -0.2);
  // whatever the meltdown threw over here, the desk is what USE means once the day can be ended
  const atDesk = await E(() => { const g = window.__dustin, p = g.player.pos; return `prompt "${document.querySelector('#prompt').textContent}", mode ${g.mode}, holding ${g.player.held ? g.player.held.type : 'nothing'}, props near: ${g.props.list.filter((q) => { const t = q.body.translation(); return Math.hypot(t.x - p.x, t.z - p.z) < 3; }).map((q) => q.type).join(' ') || 'none'}`; });
  check(/Call places/.test(atDesk), 'at the stage manager\'s desk the prompt is to call places', atDesk);
  // two people who are not in the show, standing in it: Kyle, who lives on the stage, and Deb, who is passing through
  // (and her guards doing what they do, if clearing the console just now caught them with her)
  await until(() => window.__dustin.guards.every((q) => !q.rag && q.state !== 'getup'), null, 30000); // on their feet after the meltdown
  await until(() => window.__dustin.show.cast().every((q) => !q.rag && q.state !== 'getup'), null, 30000); // and so is the cast
  await E(() => { const g = window.__dustin; for (const q of g.guards) q.state = 'escort'; for (const [id, x] of [['kyle', -3], ['deb', 3]]) { const n = g.npcs.find((q) => q.id === id); if (n.rag) n.getUp(); n.pos.set(x, 1, -11.5); n.state = 'idle'; n.stateT = 99; } });
  // Where everybody is, for the show: who is on the deck, and what her guards are doing.
  const stagePicture = () => E(() => {
    const g = window.__dustin, cast = ['chadwick', 'brynleigh', 'gerald'];
    const at = (n) => (n.rag ? n.rag.bodies.torso.translation() : n.pos);
    const on = (p) => p.x > -8.5 && p.x < 8.5 && p.z > -20 && p.z < -6.5 && p.y > 0.4 && p.y < 5;
    const deb = g.npcs.find((n) => n.id === 'deb'), r = deb.home.r, d = g.diva;
    return {
      on: [...g.npcs.filter((n) => !n.gone && !n.def.statue && on(at(n))).map((n) => n.id), ...g.dogs.list.filter((q) => on(q.pos)).map((q) => 'dog:' + q.id)],
      extras: g.npcs.filter((n) => !n.gone && !n.def.statue && n !== d && !cast.includes(n.id) && on(at(n))).map((n) => n.id),
      guards: g.guards.map((q) => ({ x: +q.pos.x.toFixed(1), y: +q.pos.y.toFixed(1), z: +q.pos.z.toFixed(1), out: +Math.cos(q.yaw).toFixed(2), state: q.state, near: +Math.hypot(q.pos.x - d.pos.x, q.pos.z - d.pos.z).toFixed(1) })),
      debHome: deb.pos.x >= r[0] && deb.pos.x <= r[2] && deb.pos.z >= r[1] && deb.pos.z <= r[3],
      kyle: g.npcs.find((n) => n.id === 'kyle').state,
    };
  });
  const before = await stagePicture();
  check(before.extras.includes('kyle') && before.extras.includes('deb') && before.guards.every((q) => q.state === 'escort'), 'before places, Kyle and Deb are on the stage and her guards are circling her', JSON.stringify(before));
  // and somebody out in the house, on their feet, in front of the seats
  // (there are two who live out there, and the meltdown can leave both by the console, held: then one is let out of that to do this)
  // ponytail: a held one is simply taken off the list; it is in the house now, not at the console
  const goer = await E(() => { const g = window.__dustin, live = g.npcs.filter((q) => q.def.zone === 'house' && !q.gone), n = live.find((q) => !window.__held.includes(q.id)) || live[0]; window.__held = window.__held.filter((id) => id !== n.id); if (n.rag) n.getUp(); n.pos.set(3.2, 0.05, -5.2); n.state = 'idle'; n.stateT = 99; return n.id; });
  // Is the house seated? The figures in the seats, and anybody out there who is not one of her guards (or a mannequin,
  // which the show leaves where it lies: src/game/show.js, clear): [all seated, what is not]
  await E(() => { window.__houseSeated = () => {
    const g = window.__dustin, sat = (h) => h.group.position.y < 0 && Math.abs(h.parts.legL.rotation.x + Math.PI / 2) < 0.01 && Math.abs(h.parts.legR.rotation.x + Math.PI / 2) < 0.01;
    const figures = g.wanted.crowdG.visible && g.wanted.crowdG.children.every((o) => sat(o.userData.h));
    const out = g.npcs.filter((n) => !n.gone && !n.def.entourage && !n.def.statue && !n.rag && n.pos.x > -10.5 && n.pos.x < 10.5 && n.pos.z > -6.5 && n.pos.z < 10 && n.pos.y < 1.2);
    const standing = out.filter((n) => !n.seated || !sat(n.h) || Math.hypot(n.pos.x - n.seated[0], n.pos.z - n.seated[1]) > 0.01).map((n) => `${n.id} ${n.state} (${n.pos.x.toFixed(1)}, ${n.pos.z.toFixed(1)})`);
    return [figures && !standing.length, `figures ${figures ? 'seated' : 'not seated'}; on their feet: ${standing.join(', ') || 'nobody'}`];
  }; });
  await page.keyboard.press('KeyE');
  // the show: sixteen cues on headset, with the window widened and the pace picked up for the run
  check(await until(() => window.__dustin.mode === 'show', null, 8000), 'calling places starts the show', atDesk);
  await E(() => { const g = window.__dustin; g.show.window = 4; g.show.pace = 2.5; });
  // the stage is cleared for it
  const during = await stagePicture();
  check(during.extras.length === 0 && during.debHome && during.kyle === 'scripted', 'during the show nobody but the performers is on the stage: Deb is back in the lobby and Kyle is by the desk', JSON.stringify(during));
  check(during.guards.every((q) => q.state === 'post' && q.z > -6.5 && q.z < -4 && q.y < 0.5 && q.out > 0.95), 'her guards are in front of the stage, facing the house', JSON.stringify(during.guards));
  // the house sits: the figures in the seats, and whoever was out there at places, in an empty seat (and stays in it)
  check(await until(() => { const n = window.__dustin.npcs.find((q) => q.def.zone === 'house' && q.seated); return !!n && n.group.position.y < 0; }, null, 8000), 'whoever is in the house at places takes a seat');
  // and the rest of the house settles: anybody the meltdown left out there is seated on the next frame, or once they are up
  // off the floor, so wait for the whole house, not just the one above, before looking
  await until(() => window.__houseSeated()[0], null, 15000);
  const sat0 = await E(() => window.__houseSeated());
  check(sat0[0], 'during the show nobody in the house is on their feet: the figures in the seats sit, and so does whoever was out there', sat0[1]);
  const seatOf = await E((id) => { const n = window.__dustin.npcs.find((q) => q.id === id); return n.seated && [n.seated[0], n.seated[1]]; }, goer);
  // (at the last cue, as it goes to standby: where they are, and the house)
  await E((id) => {
    const g = window.__dustin, s = g.show;
    const f = () => {
      if (!s.on) return;
      const c = s.cues[s.cues.length - 1];
      if (c.state === 'wait') return requestAnimationFrame(f);
      const n = g.npcs.find((q) => q.id === id);
      window.__atLast = { seated: n.seated && [n.seated[0], n.seated[1]], pos: [n.pos.x, n.pos.z], y: n.group.position.y };
    };
    requestAnimationFrame(f);
  }, goer);
  // and it stays cleared: somebody who walks on in the middle of it is sent home again
  await E(() => { const g = window.__dustin, n = g.npcs.find((q) => q.id === 'deb'); n.pos.set(3, 1, -11.5); });
  check(await until(() => { const g = window.__dustin, p = g.npcs.find((q) => q.id === 'deb').pos; return g.mode !== 'show' || p.z > -6.5; }, null, 8000) && (await stagePicture()).extras.length === 0, 'and anybody who wanders on mid-show is sent off again', JSON.stringify(await stagePicture()));
  // the cast: a stage picture for each cue, written down in SHOW.cues and worked out again here
  const { SHOW: SHOWDATA } = await import(require('url').pathToFileURL(path.join(__dirname, '..', 'src', 'data', 'cast.js')).href);
  const { POSES } = await import(require('url').pathToFileURL(path.join(__dirname, '..', 'src', 'game', 'models.js')).href);
  const POOLX = { right: -5.4, centre: 0, left: 5.4 }, POOLZ = { right: -13.2, centre: -12.4, left: -13.2 }, DROPZ = -14.4;
  // where a picture puts each of the four: [who, x, z, pose, pool]
  const pictureOf = (pic) => Object.entries(pic).map(([who, at]) => {
    const [mark, pose] = at.split(': '), [pool, spot] = mark.split(' ');
    const [dx, dz] = { up: [0, -2.4], down: [0, 1.6], in: [1.7, 0], out: [-1.5, 0] }[spot] || [0, 0];
    return [who, POOLX[pool] - Math.sign(POOLX[pool]) * dx, POOLZ[pool] + dz, pose, pool];
  });
  const pictures = [SHOWDATA.places, ...SHOWDATA.cues.map((c) => c.pic)].map((pic) => pictureOf(pic || {}));
  const FOUR = ['brynleigh', 'chadwick', 'gerald', 'star'];
  const badPic = [];
  let dropIn = false;
  pictures.forEach((pic, n) => {
    const def = SHOWDATA.cues[n - 1] || {};
    if (def.k === 'fly') dropIn = def.fly === 'in';
    if (pic.map((m) => m[0]).sort().join() !== FOUR.join()) badPic.push(`${n}: not the four`);
    for (const [who, x, z, pose, pool] of pic) {
      if (!(Math.hypot(x - POOLX[pool], z - POOLZ[pool]) < 3)) badPic.push(`${n}: ${who} is not in a pool`);
      if (!POSES.includes(pose)) badPic.push(`${n}: ${who} has no pose "${pose}"`);
      if (dropIn && z < DROPZ + 0.5) badPic.push(`${n}: ${who} is behind the drop`);
      if (pic.some((o) => o[0] !== who && Math.hypot(o[1] - x, o[2] - z) < 1)) badPic.push(`${n}: ${who} is standing on somebody`);
    }
    if (n && JSON.stringify(pic) === JSON.stringify(pictures[n - 1])) badPic.push(`${n}: the same picture as the cue before`);
  });
  check(pictures.length === 17 && badPic.length === 0, 'each of the sixteen cues has a stage picture: the four of them, each in a pool of light and in a pose, in front of the drop when it is in, and never the picture before', badPic.join('; '));
  // Is the cast where picture `n` says, facing the house and in the pose? Run in the page; `pic` is pictures[n].
  const castThere = ([n, pic]) => {
    const g = window.__dustin, s = g.show;
    return s.pic === n && pic.every(([who, x, z, pose]) => {
      const q = who === 'star' ? g.diva : g.npcs.find((o) => o.id === who);
      return !q.rag && Math.hypot(q.pos.x - x, q.pos.z - z) < 0.1 && q.pos.y > 0.9 && q.pos.y < 1.2 && q.pose === pose && Math.cos(q.yaw) > 0.95;
    });
  };
  const castNow = () => E(() => { const g = window.__dustin; return JSON.stringify([g.show.pic, ...g.show.cast().map((q) => [q.id, +q.pos.x.toFixed(1), +q.pos.z.toFixed(1), q.pose, q.state])]); });
  check(await until(castThere, [0, pictures[0]], 8000), 'at places the cast is on its marks in the dark', await castNow());
  await gsleep(1.5); await shot('20a-the-show');
  // Plays a show: GO on every green light, and the fog machine killed. `fakes` is how many of Other
  // Dustin's "go"s to fall for; `early` is a cue, or a list of them, to press on while it is only on standby.
  // It also keeps what the cue light was doing whenever somebody else said "go" or Marge said "hold",
  // and for a cue that ran wrong, who the cast's reaction says it hit (`reacted`).
  // Who a wrong cue of kind `k` should hit, from the picture the cast is standing in: [who, where they end up, pose].
  const NEAR = { lights: [10.6, -9.2], fly: [0, -12.2] }, LIPZ = -7.6;
  const hitBy = (k, pic) => {
    if (k === 'sound') { const m = pic.find((o) => o[0] === 'gerald'); return ['gerald', m[1], LIPZ, 'look']; }
    const [x, z] = NEAR[k], m = pic.reduce((a, o) => (Math.hypot(o[1] - x, o[2] - z) < Math.hypot(a[1] - x, a[2] - z) ? o : a));
    return k === 'lights' ? [m[0], x, z, 'present'] : [m[0], m[1], m[2], 'duck'];
  };
  // Has the cast reacted to cue `n` running wrong? Run in the page; `hit` is hitBy's answer and `pic` the picture they were in.
  const castReacted = ([n, k, hit, pic]) => {
    const g = window.__dustin, s = g.show, npc = (who) => (who === 'star' ? g.diva : g.npcs.find((o) => o.id === who));
    const w = s.wrong.find((o) => o.n === n), q = npc(hit[0]);
    const at = (o, x, z, pose) => !o.rag && Math.hypot(o.pos.x - x, o.pos.z - z) < 0.1 && o.pose === pose && Math.cos(o.yaw) > 0.95;
    // the rest of them are where the picture had them: in the dark and still for a lights cue, as they were for the others
    const rest = pic.filter((m) => m[0] !== hit[0]).every((m) => at(npc(m[0]), m[1], m[2], k === 'lights' ? 'still' : m[3]));
    return !!w && w.who === q.name && at(q, hit[1], hit[2], hit[3]) && rest;
  };
  // (the README's pictures of the show: the first lit picture after a cue ran right, and the first reaction to one that ran wrong)
  const showPics = { lit: false, wrong: false };
  const playShow = async ({ fakes = 0, early = 0 } = {}) => {
    let his = fakes;
    const toPress = [].concat(early || []);
    const seen = { fake: [], hold: [], there: [], missed: [], stayed: [], reacted: [], unmoved: [] };
    for (let i = 0; i < 80; i++) {
      const st = await page.waitForFunction(([his, early]) => {
        const g = window.__dustin, s = g.show;
        if (!s.on) return 'over';
        if (s.kill) return 'kill';
        if (s.fake) { (s._seenFake = s._seenFake || []).push(s.light); if (his > 0) return 'fake'; }
        const held = s.cues.find((c) => c.hold);
        if (held) (s._seenHold = s._seenHold || []).push(s.light);
        const e = early.find((n) => s.cues[n - 1].state === 'standby');
        if (e && !s.cur) return 'early:' + e;
        return s.light === 'green' ? 'go:' + s.cur.n : false;
      }, [his, toPress], { timeout: 180000 * SLOW }).then((h) => h.jsonValue()).catch(() => 'timeout');
      if (st === 'over' || st === 'timeout') {
        Object.assign(seen, await E(() => { const s = window.__dustin.show, r = { fake: s._seenFake || [], hold: s._seenHold || [] }; s._seenFake = s._seenHold = null; return r; }));
        return { st, ...seen };
      }
      if (st === 'fake') his--;
      if (st.startsWith('early')) toPress.splice(toPress.indexOf(+st.slice(6)), 1);
      const picWas = await E(() => window.__dustin.show.pic);
      await page.keyboard.press('KeyE');
      await page.waitForFunction((st) => {
        const s = window.__dustin.show;
        if (!s.on) return true;
        if (st === 'kill') return !s.kill;
        if (st === 'fake') return !s.fake;
        if (st.startsWith('early')) return s.cues[+st.slice(6) - 1].state !== 'standby';
        return !(s.cur && 'go:' + s.cur.n === st);
      }, st, { timeout: 20000 * SLOW }).catch(() => {});
      // the cast goes to the cue's picture when it ran right, and reacts from the one it was in when it did not
      const n = st.startsWith('go:') ? +st.slice(3) : st.startsWith('early:') ? +st.slice(6) : 0;
      if (n && st.startsWith('go:')) {
        // (the wait ends on the picture, or on the show having moved on without it)
        await page.waitForFunction(([n, pic, there]) => { const s = window.__dustin.show; return !s.on || s.pic !== n || new Function('return ' + there)()([n, pic]); }, [n, pictures[n], castThere.toString()], { timeout: 20000 * SLOW }).catch(() => {});
        if (await E(castThere, [n, pictures[n]])) {
          seen.there.push(n);
          if (!showPics.lit && n >= 2) { showPics.lit = true; await gsleep(0.6); await shot('20d-show-lit'); }
        } else seen.missed.push(`${n}: ${await castNow()}`);
      } else if (n) {
        seen.stayed.push([n, await E(() => window.__dustin.show.pic)]);
        const k = SHOWDATA.cues[n - 1].k, arg = [n, k, hitBy(k, pictures[picWas]), pictures[picWas]];
        // (the wait ends on the reaction, or on the show having moved on without it)
        await page.waitForFunction(([arg, was, reacted]) => { const s = window.__dustin.show; return !s.on || s.pic !== was || new Function('return ' + reacted)()(arg); }, [arg, picWas, castReacted.toString()], { timeout: 20000 * SLOW }).catch(() => {});
        const who = await E((n) => (window.__dustin.show.wrong.find((o) => o.n === n) || {}).who, n);
        if (await E(castReacted, arg)) {
          seen.reacted.push([n, k, arg[2][0], who]);
          if (!showPics.wrong) { showPics.wrong = true; await shot('20e-show-wrong'); }
        } else seen.unmoved.push(`${n} (${k}, ${arg[2].join(' ')}; hit ${who}): ${await castNow()}`);
      }
    }
    return { st: 'too many', ...seen };
  };
  const show1 = await playShow();
  check(show1.st === 'over', 'the show runs to the blackout', show1.st);
  check(show1.there.length === 16 && show1.missed.length === 0, 'at each cue the cast is where the cue says: on its marks, in its poses, facing the house', `${show1.there.length} of 16; ${show1.missed.join(' | ')}`);
  check(show1.fake.length > 0 && show1.fake.every((l) => l !== 'green'), 'the cue light is never green on Other Dustin\'s "go"', JSON.stringify(show1.fake.slice(0, 12)));
  const clean = await E(() => { const g = window.__dustin; return { ...g.showResult, ach: !!g.save.achievements.go, flag: g.story.get('show') }; });
  check(clean.total === 16 && clean.on === 16 && clean.his === 0 && clean.wrong.length === 0 && clean.ach && clean.flag === 16, 'every cue on time is a clean show, and earns Go.', JSON.stringify(clean));
  const atLast = await E(() => window.__atLast);
  check(!!atLast && JSON.stringify(atLast.seated) === JSON.stringify(seatOf) && Math.hypot(atLast.pos[0] - seatOf[0], atLast.pos[1] - seatOf[1]) < 0.01 && atLast.y < 0, 'and at the last cue they are still in the same seat', JSON.stringify([seatOf, atLast]));
  const letGo = await E((id) => { const g = window.__dustin, n = g.npcs.find((q) => q.id === id); return { seated: n.seated, y: +n.group.position.y.toFixed(2), state: n.state, crowd: g.wanted.crowdG.visible }; }, goer);
  check(!letGo.seated && letGo.y >= 0 && letGo.state !== 'scripted' && !letGo.crowd, 'after the show they are let go, on their feet, and the house is empty again', JSON.stringify(letGo));
  // afterwards the guards go back to circling her (they catch up in their own time) and Kyle is let go
  const backToHer = () => until(() => { const g = window.__dustin, d = g.diva; return g.guards.every((q) => q.state === 'escort' && Math.hypot(q.pos.x - d.pos.x, q.pos.z - d.pos.z) < 2.5); }, null, 20000);
  check(await backToHer() && (await stagePicture()).kyle !== 'scripted', 'after the show her guards are circling her again, and Kyle is his own man', JSON.stringify(await stagePicture()));
  const castAfter = await E(() => { const g = window.__dustin; return g.show.cast().map((q) => [q.id, q.state, q.baseState, !!q.mark]); });
  check(castAfter.every(([, st, base, mark]) => st !== 'mark' && base !== 'mark' && !mark) && castAfter.some(([id, st]) => id === 'diva' && st === 'perform'), 'and the cast is off its marks: the actors are their own again and she goes on with the number', JSON.stringify(castAfter));
  const ended = await until(() => window.__dustin.mode === 'ending', null, 8000);
  check(ended, 'and the curtain call follows', atDesk);
  check(/called every cue on time/.test(await E(() => window.__dustin.hooks.endingLines('good').join(' | '))), 'which says how the show went');
  if (!ended) return finish(browser);
  // whoever was held away from the console is let go. The show report puts Marge back as she was when it began,
  // so a Marge still held here would be handed back held, and would never be back at her desk.
  await E(() => { const g = window.__dustin; for (const n of g.npcs) if (window.__held.includes(n.id) && n.state === 'scripted') n.release(999); });
  await sleep(3500);
  await shot('20-ending');
  // a press moves on a card
  await until(() => window.__dustin.endingCard >= 2, null, 20000);
  const card = await E(() => window.__dustin.endingCard);
  await sleep(500);
  await page.keyboard.press('Space');
  // the card would stay up four seconds by itself: this wait is on the press, so it is short and not stretched
  check(await page.waitForFunction((c) => window.__dustin.endingCard > c, card, { timeout: 1500 }).then(() => true).catch(() => false), 'a press moves the ending on to the next card', `card ${card}`);
  await page.waitForSelector('#btn-ending:not([hidden])', { timeout: 90000 });
  check(/ending: Professional/.test(await E(() => document.getElementById('ending-text').textContent)), 'a clean record earns the good ending', await E(() => window.__dustin.endingTier));
  // something left burning overnight (nobody's: there is nobody to come and find him about it)
  await E(() => { const g = window.__dustin; g.story.set('imp:truck', 'open'); g.story.set('fuse:truck', { step: 1, notch: 1 }); g.fuses.create({ id: 'smoke', from: 'A Test', who: 'nobody', subj: 'Left overnight' }); });
  const lit = await E(() => window.__dustin.fuses.burning().map((x) => x.id).join(' '));
  // and the ghost light left lit on its mark, centre stage, as the day had it
  const litOnMark = await E(() => {
    const g = window.__dustin, gl = g.props.list.find((x) => x.id === 'ghostlight');
    gl.body.setTranslation({ x: 0, y: 1.9, z: -12 }, true); gl.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    return !!g.save.tasks.ghost && g.flags.ghostLit;
  });
  await page.click('#btn-ending');
  // after the credits: Marge reads the show report in his office, and nothing in it is played
  check(await until(() => window.__dustin.mode === 'report', null, 5000), 'after the credits comes the show report');
  await E(() => { window.__dustin.report.pace = 3; });
  const showRep = await E(() => {
    const g = window.__dustin, r = g.report, m = g.npcs.find((n) => n.id === 'marge'), inOffice = (p) => p.x > -20 && p.x < -12 && p.z > -22 && p.z < -14;
    return { lines: r.lines.map((l) => l.text), marge: inOffice(m.pos), him: inOffice(g.player.pos), locked: g.player.locked, endings: g.save.endings || 0 };
  });
  check(showRep.marge && showRep.him && showRep.locked && showRep.endings === 0, 'in his office, with Marge, before the morning comes', JSON.stringify([showRep.marge, showRep.him, showRep.locked, showRep.endings]));
  check(/Every cue was on time/.test(showRep.lines.join(' | ')) && showRep.lines.some((l) => /^However\./.test(l)), 'a clean show still has one thing found in it', showRep.lines.join(' | '));
  check(await until(() => window.__dustin.report.i >= 2, null, 60000), 'she reads it out, a line at a time');
  await shot('20c-the-report');
  // what she reads, for other shows
  const repScripts = await E(() => {
    const r = window.__dustin.report, t = (d) => r.script(d).map((l) => `${l.who}: ${l.text}`).join(' | ');
    const w = (n, k, num, how, who) => ({ n, k, num, how, who });
    return {
      rough: t({ result: { on: 9, total: 16, his: 2, wrong: [w(1, 'lights', 1, 'early', 'Chadwick'), w(2, 'sound', 1, 'late', 'Gerald'), w(3, 'fly', 1, 'early', 'Ms. Test'), w(4, 'lights', 2, 'late', 'Brynleigh'), w(5, 'lights', 3, 'late', 'Gerald'), w(6, 'sound', 2, 'early', 'Gerald')], fogAsked: true, fogKilled: false, held: true }, pat: true, dogs: true }),
      skipped: t({ result: null, skipped: true }),
    };
  });
  check(/Lights 1 was early.*Sound 1 was late.*Fly 1 was early\. It came in on Ms\. Test.*Lights 2 was late.*And 2 others/.test(repScripts.rough) && !/Lights 3/.test(repScripts.rough), 'a rough show is read in order, four cues and then the others', repScripts.rough.slice(0, 500));
  check(/Lights 1 was early[^|]*Chadwick went and stood in it/.test(repScripts.rough) && /Sound 1 was late[^|]*Gerald is still looking/.test(repScripts.rough) && /Lights 2 was late[^|]*Brynleigh followed it/.test(repScripts.rough), 'and each wrong cue is read with the name of who it hit', repScripts.rough.slice(0, 600));
  check(/2 cues went on Other Dustin/.test(repScripts.rough) && /Row B/.test(repScripts.rough) && /Row A lost/.test(repScripts.rough) && /pat: I also took notes/.test(repScripts.rough) && /The dogs are not in the report/.test(repScripts.rough) && !/However/.test(repScripts.rough), 'with Other Dustin, the fog, the hand, Pat and the pack in it', repScripts.rough.slice(-420));
  check(/so I called it/.test(repScripts.skipped) && /You were missed/.test(repScripts.skipped), 'a skipped show gets the report on the one she called', repScripts.skipped);
  await page.keyboard.press('KeyE');
  check((await until(() => window.__dustin.mode === 'play', null, 5000)) && (await E(() => window.__dustin.save.endings)) === 1, 'a press skips it, and the ending returns to the sandbox as new game plus');
  check(await until(() => { const g = window.__dustin, m = g.npcs.find((n) => n.id === 'marge'); return !g.report.on && !g.player.locked && !(m.pos.x > -20 && m.pos.x < -12 && m.pos.z > -22 && m.pos.z < -14) && m.state !== 'scripted'; }, null, 5000), 'and Marge is back at her desk', await E(() => { const g = window.__dustin, m = g.npcs.find((n) => n.id === 'marge'); return `report ${g.report.on}, locked ${g.player.locked}, at ${m.pos.x.toFixed(1)}, ${m.pos.z.toFixed(1)}, ${m.state}`; }));
  const again = await E(() => { const g = window.__dustin; const redone = ['coffee', 'gaff', 'pigeons', 'break', 'arcade', 'diva'].filter((id) => g.save.tasks[id]); return { jobs: redone.length, which: redone.join(), held: g.heldName, act: g.story.act, n: g.hooks.taskList().length, card: document.getElementById('wake').textContent, pigeons: g.pigeonsOut }; });
  // (a job whose thing is still where he left it, like a stage with no actors on it, is quietly done again at once)
  check(again.jobs === 0 && again.act === 0 && again.n === 5 && /9:00 AM\. LOAD-IN\./.test(again.card) && again.pigeons === 0, 'and it is the morning again, with a clear list', JSON.stringify(again));
  // but not the ghost light: it was put back in the dimmer room overnight, dark, and has to be fetched again.
  // The wait is on a task poll having run on the new day (rules.js sets pollT back to 0.4 when it polls).
  await E(() => { window.__dustin.pollT = 0; });
  await until(() => window.__dustin.pollT > 0, null, 5000);
  const lamp = await E(() => {
    const g = window.__dustin, gl = g.props.list.find((x) => x.id === 'ghostlight'), t = gl.body.translation();
    return { done: !!g.save.tasks.ghost, lit: g.flags.ghostLit, early: !!g.save.story.early.ghost, held: gl.held, home: +Math.hypot(t.x - gl.home.x, t.y - gl.home.y, t.z - gl.home.z).toFixed(2) };
  });
  check(litOnMark && !lamp.done && !lamp.lit && !lamp.early && !lamp.held && lamp.home < 0.5, 'and the ghost light is back in the dimmer room, dark, its job not done until it is fetched again', JSON.stringify({ litOnMark, ...lamp }));
  const lunch = await sandwiches();
  check(!(await E(() => window.__dustin.save.errands.sandwich?.st)) && onRoof(lunch), 'the sandwich errand starts again, and the one sandwich is back on the roof', JSON.stringify(lunch));
  const unlit = await E(() => { const g = window.__dustin; return { burning: g.fuses.burning().length, monitor: g.office.shown, flags: Object.keys(g.save.story.flags).filter((k) => /^(imp|fuse):/.test(k)).join(' ') }; });
  check(lit === 'truck smoke' && unlit.burning === 0 && unlit.monitor === 0 && unlit.flags === '', 'and nothing is burning: the threads and their fuses went with the day', `${lit} -> ${JSON.stringify(unlit)}`);

  // the same day, and the set remembers
  const day2 = await E(() => {
    const g = window.__dustin, s = g.save.story, mult = (n) => { const was = g.save.endings; g.save.endings = n; const m = g.hooks.stupidity(); g.save.endings = was; return m; };
    return {
      card: document.getElementById('wake').textContent, seen: Object.keys(s.seen).sort().join(), today: Object.keys(s.thanks).length, flags: Object.keys(s.flags).filter((k) => k !== 'kyleHint').length,
      notes: g.save.notes.length, lou: g.save.notes.some((n) => /never seen a show/.test(n)), errands: Object.values(g.save.errands).filter((e) => e.st).length,
      mult: [mult(0), mult(1), mult(3), mult(6)].join(), last: s.last,
    };
  });
  check(/LOAD-IN\. AGAIN\./.test(day2.card) && /same truck/.test(day2.card), 'the first card of the second day says so', day2.card);
  check(/ghost/.test(day2.seen) && /lou/.test(day2.seen) && day2.today === 0 && day2.flags === 0, 'who said thank you is remembered; the day itself is not', JSON.stringify(day2));
  check(day2.notes > 0 && day2.lou && day2.errands === 0, 'the notebook carries over, and the errands start again', JSON.stringify([day2.notes, day2.lou, day2.errands]));
  check(day2.mult === '1,1.25,1.75,1.75', 'everybody gets more stupid for three days and then stops', day2.mult);
  const again2 = await E(() => {
    const g = window.__dustin, lou = g.npcs.find((n) => n.id === 'lou');
    const l = lou.nextLine(), l2 = lou.nextLine();
    const first = g.threads.ghostSay();
    g.save.story.flags.ghostFirst = 0; delete g.save.story.flags.ghostFirst; g.save.endings = 3; const many = g.threads.ghostSay(); g.save.endings = 1;
    return { lou: l.t, s: l.s, lou2: l2.t, first, many };
  });
  check(/had this day before/.test(again2.lou) && again2.s === 0 && !/had this day before/.test(again2.lou2), 'Lou has it on the tip of the tongue, once', JSON.stringify([again2.lou, again2.lou2]));
  check(/You said good night\. Then it was morning/.test(again2.first), 'the ghost light knows what happened yesterday', again2.first);
  check(/done this day four times/.test(again2.many), 'and from the fourth day it is counting', again2.many);

  // the show on a later day: the day's leftovers turn up in it, and it can be skipped
  await E(() => {
    const g = window.__dustin;
    g.story.set('fog', 'left'); g.story.set('casino', 'house');
    g.show.window = 4; g.show.pace = 2.5;
    g.show.start(() => {});
  });
  // a fly cue pressed on its standby, one of Other Dustin's fallen for, the fog machine, and a hand dealt to row A
  const second = await playShow({ fakes: 1, early: 8 });
  check(second.st === 'over', 'a second show, with the fog machine left and a casino night', second.st);
  const rough = await E(() => { const g = window.__dustin; return { ...g.showResult, mode: g.mode, end: g.hooks.endingLines('good').join(' | ') }; });
  check(rough.his === 1 && rough.early === 1 && rough.on === 14, 'a press on Other Dustin\'s "go" makes the next cue his, and a press on a standby runs the cue early', JSON.stringify(rough));
  check(rough.wrong.length === 1 && rough.wrong[0].k === 'fly' && rough.wrong[0].how === 'early', 'the show keeps what went wrong, for the report', JSON.stringify(rough.wrong));
  check(second.stayed.length === 1 && second.stayed[0][0] === 8 && second.stayed[0][1] === 7 && second.there.length === 15 && second.missed.length === 0, 'the cast moves on a cue that runs right, Other Dustin\'s included, and is left in the picture before when one runs wrong', JSON.stringify([second.stayed, second.there, second.missed]));
  // the drop came in on whoever was under it, and after cue 7 that is Chadwick, not the headliner
  const repOf = () => E(() => { const g = window.__dustin; return g.report.script({ result: g.showResult }).map((l) => l.text).join(' | '); });
  check(second.unmoved.length === 0 && JSON.stringify(second.reacted) === JSON.stringify([[8, 'fly', 'chadwick', 'Chadwick']]) && rough.wrong[0].who === 'Chadwick', 'a fly cue that runs wrong lands the drop on whoever is on that mark, who ducks, and the show keeps who', JSON.stringify([second.reacted, second.unmoved, rough.wrong]));
  check(/Fly 2 was early\. It came in on Chadwick/.test(await repOf()), 'and the report says who it came in on', await repOf());
  check(rough.fogAsked && rough.fogKilled, 'the fog machine goes off and has to be killed', JSON.stringify([rough.fogAsked, rough.fogKilled]));
  check(rough.held && second.hold.length > 0 && second.hold.every((l) => l === 'red'), 'while she is dealing Marge holds the cue, and the light stays red', JSON.stringify([rough.held, second.hold.slice(0, 8)]));
  check(rough.mode === 'play' && /Dustin called 14 of 16 cues/.test(rough.end), 'the crawl has the count', rough.end.slice(0, 400));
  // the day ending in the middle of a show leaves nobody where the show put them
  await E(() => { const g = window.__dustin; g.show.start(() => {}); });
  const midShow = await stagePicture();
  await E(() => { const g = window.__dustin; g.show.tidy(); g.mode = 'play'; });
  check(midShow.guards.every((q) => q.state === 'post') && midShow.kyle === 'scripted' && await backToHer() && (await stagePicture()).kyle !== 'scripted', 'a show cut short puts her guards and Kyle back as well', JSON.stringify([midShow, await stagePicture()]));
  check(await E(() => window.__dustin.show.cast().every((q) => q.state !== 'mark' && q.baseState !== 'mark' && !q.mark)), 'and lets the cast go');
  // with a bad record, Pat From HR is in row A and writes down what goes wrong
  const pat = await E(() => {
    const g = window.__dustin, w = g.wanted, was = w.record;
    w.record = 5;
    g.show.start(() => {});
    g.show.window = 4; g.show.pace = 2.5;
    const r0 = w.reps[0], seated = !r0.gone && r0.group.visible && r0.pos.z > -6.5;
    w.record = was;
    return seated;
  });
  check(pat, 'with a bad record Pat From HR is in the front row');
  // two cues pressed on their standby: the first lights cue, and a sound cue once the cast is back in a picture
  const third = await playShow({ early: [1, 6] });
  const noted = await E(() => { const g = window.__dustin; return { notes: g.showResult.notes, gone: g.wanted.reps[0].gone, wrong: g.showResult.wrong }; });
  check(third.st === 'over' && noted.notes === 2 && noted.gone, 'and makes a note of each cue that runs wrong, and leaves with the house', JSON.stringify([third.st, noted]));
  check(third.unmoved.length === 0 && JSON.stringify(third.reacted) === JSON.stringify([[1, 'lights', 'chadwick', 'Chadwick'], [6, 'sound', 'gerald', 'Gerald']]), 'a lights cue that runs wrong leaves the cast still in the dark while whoever is nearest walks to the exit sign to be lit, and the car horn has Gerald at the lip of the stage looking for the car', JSON.stringify([third.reacted, third.unmoved]));
  check(third.there.length === 14 && third.missed.length === 0, 'and the next cue that runs right has them all back in its picture', JSON.stringify([third.there, third.missed]));
  check(noted.wrong.map((o) => o.who).join() === 'Chadwick,Gerald' && /Lights 1 was early[^|]*Chadwick went and stood in it/.test(await repOf()) && /Sound 2 was early[^|]*Gerald went to look for the car/.test(await repOf()), 'the show keeps who each one hit, and the report names them', await repOf());
  await E(() => window.__dustin.hooks.callPlaces());
  const placesAsk = await E(() => (window.__dustin.ui._dlg || { options: [] }).options.map((o) => o.label).join(' | '));
  check(/Run the show/.test(placesAsk) && /Straight to the bows/.test(placesAsk), 'from the second day, places offers the show or the bows', placesAsk);
  await page.keyboard.press('Digit3');
  check(await until(() => window.__dustin.mode === 'play', null, 5000), 'or neither');
  await E(() => window.__dustin.story.set('show', 'skipped'));
  check(/straight to the bows/.test(await E(() => window.__dustin.hooks.endingLines('good').join(' | '))), 'a skipped show has a line of its own in the crawl');
  await E(() => window.__dustin.story.clear('show'));

  // the last ending: all five, over however many days it took
  const seenEnd = await E(() => {
    const g = window.__dustin, s = g.save.story;
    const before = g.hooks.endingLines('bad').join(' | ');
    for (const w of ['kyle', 'marge', 'lou', 'ghost']) s.seen[w] = 1;
    const four = g.hooks.endingLines('bad').join(' | ');
    g.story.thank('dogs');
    return { before, four, five: g.hooks.endingLines('bad').join(' | ') };
  });
  check(!/ending: Seen/.test(seenEnd.before) && !/ending: Seen/.test(seenEnd.four) && /ending: Seen/.test(seenEnd.five) && /The lamp stayed on/.test(seenEnd.five) && !/its own file/.test(seenEnd.five), 'the fifth thank-you makes the ending Seen, whatever HR thinks', seenEnd.five);
  await E(() => window.__dustin.hooks.ending());
  await until(() => window.__dustin.mode === 'ending', null, 5000);
  for (let i = 0; i < 12 && !(await E(() => !document.getElementById('btn-ending').hidden)); i++) {
    const c = await E(() => window.__dustin.endingCard);
    await sleep(450);
    await page.keyboard.press('Space');
    await page.waitForFunction((c) => window.__dustin.endingCard > c || !document.getElementById('btn-ending').hidden, c, { timeout: 8000 }).catch(() => {});
  }
  check(/ending: Seen/.test(await E(() => document.getElementById('ending-text').textContent)), 'and that is the crawl he gets', await E(() => document.getElementById('ending-text').textContent));
  await shot('20b-seen');
  await page.click('#btn-ending');
  // left alone, the report reads itself to the end
  await until(() => window.__dustin.mode === 'report', null, 5000);
  await E(() => { window.__dustin.report.pace = 6; });
  check(await until(() => window.__dustin.mode === 'play', null, 120000), 'the report, left alone, ends by itself');
  const afterSeen = await E(() => { const g = window.__dustin; return { ach: !!g.save.achievements.seen, days: g.save.endings, end: g.hooks.endingLines('good').join(' | '), ghost: g.threads.ghostSay() }; });
  check(afterSeen.ach && afterSeen.days === 2, 'it earns Seen, and the day comes round again', JSON.stringify([afterSeen.ach, afterSeen.days]));
  // nobody took Marge her sandwich yesterday: the morning leaves it be, and makes no second one
  const kept = await sandwiches();
  check(onRoof(kept), 'a sandwich never handed over is not doubled by the morning', JSON.stringify(kept));
  const gaveAgain = await handOver();
  check(gaveAgain === 'handed over' && await until(() => window.__dustin.save.errands.sandwich?.st === 2, null, 5000) && (await sandwiches()).length === 0, 'and Marge can have it again, the next day', gaveAgain);
  check(!/ending: Seen/.test(afterSeen.end) && /ending: Professional/.test(afterSeen.end), 'with the ordinary endings back', afterSeen.end.slice(-80));
  check(/You can stop, you know/.test(afterSeen.ghost), 'and the ghost light will leave a light on', afterSeen.ghost);

  section('good night, then a reload');
  // The new day: the ghost light has not said thank you yet. Good night is said, and the save is taken in the same
  // breath, with the banner's cue still pending: that save handed to a new profile is the reload before the banner.
  // (A new profile stands in for a reload: see 'the pack is saved'.)
  const night = await E(() => {
    const g = window.__dustin, f = g.save.story.flags;
    Object.assign(f, { ghostFirst: 1, ghostAsked: 3, ghost: 2 });
    delete g.save.story.thanks.ghost; delete f['hrNamed:ghost'];
    const before = { score: g.save.score, credited: g.story.thanked('ghost'), step: g.threads.ghostStep() };
    window.__banners = 0;
    const banner = g.ui.banner.bind(g.ui);
    g.ui.banner = (...a) => {
      if (/ghost/i.test(a[1])) { window.__banners++; const s0 = g.save.score; queueMicrotask(() => { window.__bannerGave = g.save.score - s0; }); }
      return banner(...a);
    };
    g.threads.goodNight();
    return { before, days: g.save.endings, step: g.threads.ghostStep(), credited: g.story.thanked('ghost'), score: g.save.score, banners: window.__banners, raw: localStorage.getItem('dustinsim.save.v1') };
  });
  const gained = night.score - night.before.score;
  check(night.before.step === 'night' && !night.before.credited && night.step === 'done' && night.credited && night.banners === 0,
    'good night counts the ghost light toward Seen at once, ahead of its banner', JSON.stringify({ ...night, raw: undefined }));
  // left alone, the banner comes once, and gives nothing more
  check(await until(() => window.__banners === 1, null, 60000), 'without a reload, the thank-you banner still comes');
  const stayed = await E(() => { const g = window.__dustin; return { gave: window.__bannerGave, banners: window.__banners, credited: g.story.thanked('ghost') }; });
  check(stayed.gave === 0 && stayed.banners === 1 && stayed.credited && gained === 650, 'once, scoring nothing more: good night and the thank-you, 650 in all', JSON.stringify({ ...stayed, gained }));
  await page.context().close();
  // the reload, twice: the credit and the score are what one uninterrupted good night left, and nothing is given again
  const reloaded = async (raw) => {
    const pg = await open(browser, { route: (x) => x.addInitScript((r) => { try { if (!localStorage.getItem('__reloaded')) { localStorage.setItem('dustinsim.save.v1', r); localStorage.setItem('__reloaded', '1'); } } catch {} }, raw) });
    await pg.waitForFunction(() => window.__dustin && window.__dustin.threads, null, { timeout: 60000 });
    await pg.click('#btn-start');
    await pg.waitForFunction(() => window.__dustin.mode === 'play', null, { timeout: 60000 });
    const st = await pg.evaluate(() => {
      const g = window.__dustin, score = g.save.score;
      g.threads.goodNight(); g.threads.ghostDid(2); // he goes back to it: it has had its good night
      return { days: g.save.endings, step: g.threads.ghostStep(), credited: g.story.thanked('ghost'), seen: g.story.thanks().includes('ghost'), score, after: g.save.score, raw: localStorage.getItem('dustinsim.save.v1') };
    });
    await pg.context().close();
    return st;
  };
  const once = await reloaded(night.raw);
  const show = (x) => JSON.stringify({ ...x, raw: undefined, want: night.score });
  check(once.days === night.days && once.step === 'done' && once.credited && once.seen && once.score === night.score && once.after === night.score,
    'reloaded before the banner, the same day still has the good night and the thank-you, with the same score', show(once));
  const twice = await reloaded(once.raw);
  check(twice.days === night.days && twice.step === 'done' && twice.credited && twice.score === night.score && twice.after === night.score, 'and reloaded again, nothing changes', show(twice));
}

async function others(browser) {
  if (skipping('AI NPCs (relay mocked)')) return screenReaders(browser);
  // an ordinary load: what it calls the publisher, to set beside a pinned one below, and how slow this machine is
  const plain = await open(browser);
  const brand = { name: await plain.evaluate(() => window.__dustin.brand.name) };
  await plain.click('#btn-start');
  await untilOn(plain)(() => window.__dustin.mode === 'play');
  await pace((fn, a) => plain.evaluate(fn, a));
  await plain.context().close();

  section('AI NPCs (relay mocked)');
  let calls = 0, lastBody = null;
  const page2 = await open(browser, {
    route: (pg) => pg.route('**/chat', async (route) => {
      calls++;
      lastBody = JSON.parse(route.request().postData() || '{}');
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ choices: [{ message: { content: '"Could the ladder be shorter, but reach higher?"' } }] }) });
    }),
    query: '?brand=Bonk%20Monk&bill=matinee',
  }, { llmMode: 'auto', llmProxy: 'https://relay.test' });
  const pinned = await page2.evaluate(() => ({ name: window.__dustin.brand.name, first: window.__dustin.brand.first, shown: document.querySelector('.brand').textContent }));
  check(pinned.name === 'Bonk Monk' && pinned.shown === 'Bonk Monk' && pinned.name !== brand.name, 'the publisher is spelled differently on another load (and ?brand= pins it)', `${brand.name} / ${JSON.stringify(pinned)}`);
  // What the rats say is the first word of the name, up to its m.
  const { pinBrand } = await import(require('url').pathToFileURL(path.join(__dirname, '..', 'src', 'assets', 'brand.js')).href);
  const rats = ['Bonk Monk', 'Blenchmant', 'Monk Monk', 'Mad-Dog', '-Bonk', 'm'].map((n) => pinBrand(n).first);
  check(pinned.first === 'bonk' && rats.join() === 'bonk,blench,monk,mad,bonk,m' && pinBrand('123') === null, 'and a pinned name gives the rats one short word to say', `${pinned.first} / ${rats.join()}`);
  check(['Benchmade', 'benchmade', 'Bench-Made', "bench made", "Bench'made"].every((n) => pinBrand(n) === null) && pinBrand('Benchmaid').name === 'Benchmaid', 'and nobody can pin the real company\'s name', 'Benchmade, Bench-Made, bench made -> today\'s spelling');
  // the bill: a seed pins it, the seeds between them reach every show and every soup, and the page and the star agree
  const { makeBill, SHOWS, LASTS } = await import(require('url').pathToFileURL(path.join(__dirname, '..', 'src', 'data', 'marquee.js')).href);
  const { hashRnd } = await import(require('url').pathToFileURL(path.join(__dirname, '..', 'src', 'assets', 'brand.js')).href);
  const bills = Array.from({ length: 60 }, (_, i) => makeBill(hashRnd('night ' + i)));
  check(SHOWS.includes('BRIGADOOM') && SHOWS.every((s) => bills.some((b) => b.show === s)) && LASTS.every((l) => bills.some((b) => b.last === l)), 'different nights put up every show and every headliner, Brigadoom among them', `${new Set(bills.map((b) => b.show)).size} shows, ${new Set(bills.map((b) => b.last)).size} headliners in 60 nights`);
  const want = makeBill(hashRnd('matinee'));
  const got2 = await page2.evaluate(() => { const g = window.__dustin; return { lines: g.bill.lines, diva: g.npcs.find((n) => n.id === 'diva').name }; });
  check(got2.lines.join() === want.lines.join() && got2.diva === want.star, '?bill= pins the night, and the star on that page matches its marquee', `${got2.lines[1]} / ${got2.diva}`);
  const { logoSvg } = await import(require('url').pathToFileURL(path.join(__dirname, '..', 'src', 'assets', 'logo.js')).href);
  const odd = logoSvg('B"><i>&\'', '#fff');
  check(!/<i>|label="B"/.test(odd) && odd.includes('B&#34;&#62;&#60;i&#62;&#38;&#39;</text>'), 'and the logo spells any name as text, never as markup', odd.slice(odd.indexOf('aria-label'), odd.indexOf('aria-label') + 60));
  await page2.click('#btn-start');
  await page2.waitForFunction(() => window.__dustin.npcs.some((n) => n.fresh), null, { timeout: 60000 }).catch(() => {});
  const fresh = await page2.evaluate(() => window.__dustin.npcs.filter((n) => n.fresh).map((n) => n.fresh.t || n.fresh));
  check(calls > 0 && fresh.length > 0 && !String(fresh[0]).includes('"'), 'nearby NPCs pre-fetch an improvised line', `${calls} calls, e.g. ${fresh[0]}`);
  check(lastBody && Array.isArray(lastBody.messages) && lastBody.messages[0].role === 'system' && !('model' in lastBody) && !JSON.stringify(lastBody).includes('sk-or'), 'relay requests carry messages only: no model, no key');
  // an improvised line is told where the day stands, and what not to give away
  check(/Today: It is nine in the morning on load-in day/.test(lastBody.messages[0].content) && /\nRules: /.test(lastBody.messages[0].content), 'the improviser is told the time of day, ahead of the rules', lastBody.messages[0].content.slice(-420));
  const briefs = await page2.evaluate(() => {
    const g = window.__dustin, who = (id) => g.npcs.find((n) => n.id === id), out = {};
    out.kyle0 = g.story.brief(who('kyle')); out.lou0 = g.story.brief(who('lou')); out.diva = g.story.brief(who('diva'));
    g.story.set('kyleTold'); g.story.set('casino', 'house'); g.story.set('foldAct', 0); g.story.thank('lou'); g.story.setAct(2);
    out.kyle1 = g.story.brief(who('kyle')); out.lou1 = g.story.brief(who('lou')); out.diva1 = g.story.brief(who('diva')); out.other = g.story.brief(who('otherdustin'));
    out.statue = g.npcs.filter((n) => n.def.statue || n.def.entourage).map((n) => g.story.brief(n)).join('');
    for (const k of ['kyleTold', 'casino', 'foldAct']) g.story.clear(k);
    delete g.save.story.thanks.lou; (g.actT = 1e6, g.story.setAct(0));
    return out;
  });
  check(/have not told Dustin/.test(briefs.kyle0) && !/have told Dustin/.test(briefs.kyle0) && /have told Dustin about the fog machine/.test(briefs.kyle1) && !/have not told/.test(briefs.kyle1), 'Kyle keeps his secret until he has told it', JSON.stringify([briefs.kyle0, briefs.kyle1]));
  check(/would not ask for a ticket/.test(briefs.lou0) && /closing the bar tonight/.test(briefs.lou1) && /half an hour before the show/.test(briefs.lou1), 'Lou knows whether Lou is coming, and what time it is', JSON.stringify([briefs.lou0, briefs.lou1]));
  check(/Never concede it/.test(briefs.diva) && !/is a casino tonight/.test(briefs.diva1) && /is a casino tonight/.test(briefs.kyle1) && /given you a headset/.test(briefs.other), 'a casino night is news to everybody but her, and Other Dustin knows about the headset', JSON.stringify([briefs.diva1, briefs.other]));
  check(briefs.statue === '', 'and the ones who never improvise are told nothing');
  await page2.evaluate(() => { const g = window.__dustin; g.rage = 0; for (const n of g.npcs) n.cool = 999; const n = g.npcs.find((x) => x.id === 'marge'); n.pos.set(1.4, 0.05, -26.5); n.state = 'scripted'; g.player.teleport(1.4, 0.2, -28.6, Math.PI); g.player.pitch = 0; });
  await sleep(1500);
  await page2.keyboard.press('KeyE');
  await page2.waitForFunction(() => window.__dustin.mode === 'dialogue', null, { timeout: 8000 }).catch(() => {});
  const hasInput = await page2.evaluate(() => !document.querySelector('#dialog .dlg-input').hidden);
  check(hasInput, 'the reply box offers free typing when AI is on');
  if (hasInput) {
    await page2.fill('#dialog .dlg-input input', 'Marge, where is the schedule?');
    await page2.keyboard.press('Enter');
    await page2.waitForFunction(() => { const n = window.__dustin.npcs.find((x) => x.id === 'marge'); return n.lastLine && n.lastLine.t.startsWith('Could the ladder'); }, null, { timeout: 60000 }).catch(() => {});
  }
  const said = await page2.evaluate(() => { const n = window.__dustin.npcs.find((x) => x.id === 'marge'); return { line: n.lastLine && n.lastLine.t, mem: n.memory.length }; });
  check(said.line === 'Could the ladder be shorter, but reach higher?' && said.mem >= 2, 'a typed message gets an in-character answer and is remembered', JSON.stringify(said));
  await page2.screenshot({ path: path.join(out, '21-typed-reply.png') });

  // a model that has lost the thread: its lines are dropped, and the written ones carry on
  let garbled = 0;
  const page2b = await open(browser, {
    route: (pg) => pg.route('**/chat', async (route) => {
      garbled++;
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ choices: [{ message: { content: garbled % 2 ? 'Dustin, the 灯光 需要 more gaffer tape.' : 'Oh D thwner wased because ta kessners cowak soundtracks don make a tonk and the barrels not pasting its pasty straight so the wiib armjack up audio incorrectyl and then the flats use a curtain to the mordern soundboard or cable economy makes it easier to radiate big curb' } }] }) });
    }),
  }, { llmMode: 'auto', llmProxy: 'https://relay.test' });
  await page2b.click('#btn-start');
  // The game asks for one line at a time, a couple of seconds apart. Wait until it has asked three times and has every answer in hand.
  const heard = await untilOn(page2b)(() => { const l = window.__dustin.llm; return l.count >= 3 && l.inflight === 0; }, null, 60000);
  const seen = await page2b.evaluate(() => { const l = window.__dustin.llm; return { asked: l.count, answered: l.count - l.inflight, outages: l.fails, kept: window.__dustin.npcs.filter((n) => n.fresh).length }; });
  check(heard && seen.kept === 0 && seen.outages === 0, 'garbled AI lines (foreign script, rambling) are thrown away, and not counted as an outage', `${garbled} replies served, ${JSON.stringify(seen)}`);
  await page2b.context().close();

  await page2.context().close();

  section('phone layout');
  const page3 = await open(browser, { device: { ...devices['iPhone 13 landscape'] } });
  await page3.tap('#btn-start');
  await page3.waitForFunction(() => window.__dustin.mode === 'play', null, { timeout: 20000 });
  check(await page3.evaluate(() => !document.getElementById('touch').hidden), 'touch controls appear on a phone');
  await page3.evaluate(() => { const g = window.__dustin; g.rage = 0; for (const n of g.npcs) { n.cool = 999; if (n.id === 'kyle') n.pos.set(8, 0.05, -26); } });
  const box = await page3.locator('#stick').boundingBox();
  const z0 = await page3.evaluate(() => window.__dustin.player.pos.z);
  await page3.evaluate(([cx, cy]) => {
    const el = document.getElementById('stick');
    window.__ev = (type, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: cx, clientY: y, bubbles: true, pointerType: 'touch' }));
    window.__ev('pointerdown', cy); window.__ev('pointermove', cy - 40);
  }, [box.x + box.width / 2, box.y + box.height / 2]);
  const moved = await page3.waitForFunction((z) => window.__dustin.player.pos.z > z + 1.5, z0, { timeout: 20000 }).then(() => true).catch(() => false);
  await page3.evaluate(([cy]) => window.__ev('pointerup', cy - 40), [box.y + box.height / 2]);
  check(moved, 'the virtual stick walks Dustin forward');
  const fit = await page3.evaluate(() => [...document.querySelectorAll('#touch button, #stick')].every((b) => { const r = b.getBoundingClientRect(); return r.width === 0 || (r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight); }));
  check(fit, 'every touch control fits on the screen');
  const overlap = await page3.evaluate(() => {
    const els = [...document.querySelectorAll('#touch button, #stick')].map((b) => [b.textContent.trim() || 'stick', b.getBoundingClientRect()]);
    const bad = [];
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i][1], b = els[j][1];
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(els[i][0] + '/' + els[j][0]);
    }
    return bad;
  });
  check(overlap.length === 0, 'no touch controls overlap each other', overlap.join(' '));
  await page3.tap('#touch [data-act="tasks"]');
  const pm = await page3.waitForFunction(() => !document.getElementById('map').hidden && document.querySelectorAll('#tasks li').length === 6, null, { timeout: 8000 }).then(() => true).catch(() => false);
  check(pm, 'MAP opens the map on a phone');
  await sleep(700);
  const pmFit = await page3.evaluate(() => {
    const side = document.getElementById('map-side').getBoundingClientRect(), panel = document.getElementById('map-panel').getBoundingClientRect();
    const clipped = [...document.querySelectorAll('#tasks li')].filter((li) => li.getBoundingClientRect().bottom > side.bottom + 1).length;
    return { clipped, inside: panel.left >= 0 && panel.top >= 0 && panel.right <= innerWidth + 0.5 && panel.bottom <= innerHeight + 0.5 };
  });
  check(pmFit.inside && pmFit.clipped === 0, 'the map and all fifteen jobs fit the phone screen', JSON.stringify(pmFit));
  await page3.screenshot({ path: path.join(out, '22-phone-map.png') });
  await page3.tap('#notes-title');
  check(await page3.waitForFunction(() => document.getElementById('map-side').classList.contains('book') && !document.getElementById('map').hidden, null, { timeout: 8000 }).then(() => true).catch(() => false), 'tapping NOTEBOOK turns to the notebook, and does not fold the map');
  await sleep(300);
  await page3.screenshot({ path: path.join(out, '22b-phone-notebook.png') });
  await page3.touchscreen.tap(300, 200);
  check(await page3.waitForFunction(() => document.getElementById('map').hidden, null, { timeout: 8000 }).then(() => true).catch(() => false), 'a tap folds it away');
  await sleep(800);
  await page3.screenshot({ path: path.join(out, '23-phone.png') });

  section('Raulk by thumb');
  const wait3 = (fn, timeout = 15000) => page3.waitForFunction(fn, null, { timeout }).then(() => true).catch(() => false);
  await page3.evaluate(() => { const g = window.__dustin; g.rage = 0; const t = g.npcs.find((n) => n.id === 'trent'); if (t) { t.pos.set(21, 0.1, 44); t.state = 'scripted'; } g.player.teleport(13.5, 0.2, 36.9, Math.PI); g.player.pitch = -0.55; window.__t0 = g.time + 0.6; });
  await wait3(() => window.__dustin.time >= window.__t0, 60000);
  await page3.tap('#touch button[data-act="interact"]');
  check(await wait3(() => window.__dustin.mode === 'minigame' && !!window.__dustin.mini.game && window.__dustin.mini.game.phase === 'menu' && window.__dustin.mini.game.buttons.length > 0), 'USE opens the Raulk board on a phone');
  const tapAt = async (lx, ly) => {
    const p = await page3.evaluate(([lx, ly]) => { const cv = document.getElementById('mini-canvas'), b = cv.getBoundingClientRect(); return { x: b.left + (lx / cv.width) * b.width, y: b.top + (ly / cv.height) * b.height }; }, [lx, ly]);
    await page3.touchscreen.tap(p.x, p.y);
    await sleep(200);
  };
  const first = await page3.evaluate(() => { const b = window.__dustin.mini.game.buttons.find((x) => x.act === 0); return [b.x + b.w / 2, b.y + b.h / 2]; });
  await tapAt(first[0], first[1]);
  check(await wait3(() => window.__dustin.mini.game.phase === 'play'), 'tapping a board size starts a game');
  await sleep(300);
  await tapAt(8 + (11 - 9) * 20 + 10, 24 + 1 * 20 + 10);
  await tapAt(8 + (11 - 8) * 20 + 10, 24 + 1 * 20 + 10);
  check(await wait3(() => { const g = window.__dustin.mini.game; return g.turn === 0 && g.b[8][1] && g.b[8][1].p === 0 && !!g.last; }, 20000), 'tapping a piece, then a square, moves it; the house answers');
  const rk = await page3.evaluate(() => {
    const inside = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5; };
    const quit = document.querySelector('#mini-touch [data-m="exit"]');
    return { board: inside(document.getElementById('mini-canvas')), quit: inside(quit), others: [...document.querySelectorAll('#mini-touch [data-m]')].filter((b) => b !== quit && b.getBoundingClientRect().width > 0).length };
  });
  check(rk.board && rk.quit && rk.others === 0, 'the board and QUIT fit the phone; the arcade buttons are hidden', JSON.stringify(rk));
  await page3.screenshot({ path: path.join(out, '24-phone-raulk.png') });
  await page3.tap('#mini-touch [data-m="exit"]');
  check(await wait3(() => window.__dustin.mode === 'play'), 'QUIT leaves the board');
  await page3.context().close();
  return screenReaders(browser);
}

// What a screen reader is given (#174): the conversation box, the notices, the meter and the subtitles. On a page of
// its own, so nothing set up here reaches the relay, typed-reply and phone checks before it, and --section can start here.
async function screenReaders(browser) {
  if (skipping('screen readers')) return presentation(browser);
  const page = await open(browser);
  const k = kit(page), { E, until, calm, talkTo } = k;
  await page.click('#btn-start');
  check(await until(() => window.__dustin.mode === 'play'), 'screen readers: the game starts');
  await pace(E);
  await calm();

  section('screen readers');
  // the meter: a progressbar named by its label, read from the same rounded level as the bar's width.
  // setMeter is synchronous, so each level is given and read back in the same evaluation (the next frame redraws it)
  const meter = await E(() => {
    const ui = window.__dustin.ui, bar = document.getElementById('meter-bar');
    const read = (v) => {
      ui.setMeter(v, false);
      const by = document.getElementById(bar.getAttribute('aria-labelledby'));
      return { role: bar.getAttribute('role'), min: bar.getAttribute('aria-valuemin'), max: bar.getAttribute('aria-valuemax'), now: bar.getAttribute('aria-valuenow'), width: bar.querySelector('i').style.width, name: by ? by.textContent : null, label: document.getElementById('meter-label').textContent, text: bar.getAttribute('aria-valuetext') };
    };
    return [read(31.6), read(68.2)];
  });
  const [m1, m2] = meter;
  check(meter.every((m) => m.role === 'progressbar' && m.min === '0' && m.max === '100' && m.name && m.name === m.label && m.text === null) && m1.now === '32' && m1.width === '32%' && m2.now === '68' && m2.width === '68%' && m1.now !== m2.now && m1.name === 'PATIENCE: THINNING' && m2.name === 'JAW: CLENCHED', 'the meter is a progress bar named by its label, and reads the level its bar shows (0 to 100)', JSON.stringify(meter));
  // and the game's own frame keeps it: the value follows the level the bar is drawn at, and the role is found by its name
  check(await until(() => { const b = document.getElementById('meter-bar'); return b.getAttribute('aria-valuenow') === String(Math.round(window.__dustin.rage)) && b.querySelector('i').style.width === b.getAttribute('aria-valuenow') + '%'; }, null, 10000) && (await page.getByRole('progressbar', { name: await E(() => document.getElementById('meter-label').textContent), exact: true }).count()) === 1, 'and the game keeps it there, frame by frame', await E(() => document.getElementById('meter-bar').outerHTML.slice(0, 200)));
  // the conversation box: a dialog named for whoever is talking (the name alone, not the role beside it)
  const box = () => E(() => {
    const d = document.getElementById('dialog'), by = document.getElementById(d.getAttribute('aria-labelledby'));
    return { mode: window.__dustin.mode, shown: !d.hidden && d.getClientRects().length > 0, role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), inside: !!by && d.contains(by), name: by ? by.textContent : null, who: window.__dustin.ui._dlg ? window.__dustin.ui._dlg.who : null, replies: d.querySelectorAll('.dlg-opts button').length };
  });
  const named = async (b) => b.mode === 'dialogue' && b.shown && b.role === 'dialog' && b.modal === null && b.inside && !!b.who && b.name === b.who && b.replies > 0 && (await page.getByRole('dialog', { name: b.who, exact: true }).count()) === 1;
  check(await talkTo('marge'), 'screen readers: Marge can be talked to');
  const b1 = await box();
  check(await named(b1), 'the conversation box is a dialog named for whoever is talking', JSON.stringify(b1));
  await E(() => { const b = document.querySelector('#dialog .leave'); if (b && window.__dustin.mode === 'dialogue') b.click(); });
  check(await until(() => window.__dustin.mode === 'play' && document.getElementById('dialog').hidden, null, 20000), 'screen readers: and the conversation ends');
  check(await talkTo('lou'), 'screen readers: Lou can be talked to');
  const b2 = await box();
  check(await named(b2) && b2.name !== b1.name, 'and its name changes with the speaker', JSON.stringify({ before: b1.name, after: b2 }));
  await E(() => { const b = document.querySelector('#dialog .leave'); if (b && window.__dustin.mode === 'dialogue') b.click(); });
  check(await until(() => window.__dustin.mode === 'play' && document.getElementById('dialog').hidden, null, 20000), 'screen readers: and that one ends too');
  // the notices: a polite log before anything is in it, and a new errand's own notice lands there, once
  const log0 = await E(() => { const t = document.getElementById('toasts'); window.__heard = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) window.__heard.push(n.textContent); }).observe(t, { childList: true }); return { role: t.getAttribute('role'), live: t.getAttribute('aria-live'), subs: document.getElementById('subs').getAttribute('aria-live') }; });
  check(log0.role === 'log' && log0.live === 'polite', 'the notices are a polite live log before the first one arrives', JSON.stringify(log0));
  const title = await E(() => { const g = window.__dustin, e = g.errands.list.find((x) => x.id === 'report'); g.errands.start(e); return e.title; });
  check(await until((t) => window.__heard.filter((x) => x.startsWith('New errand: ' + t)).length === 1 && [...document.querySelectorAll('#toasts .toast')].some((d) => d.textContent.startsWith('New errand: ' + t)), title, 10000), 'a new errand\'s notice is read out from that log, once', JSON.stringify(await E(() => window.__heard)));
  check(await E(() => !document.getElementById('toasts').contains(document.activeElement) && window.__dustin.mode === 'play' && document.getElementById('announce').textContent === ''), 'without taking the focus, and not read out again anywhere else');
  check(log0.subs === 'polite', 'the subtitles are still a polite live region, as they were', log0.subs);
  await page.context().close();
  return presentation(browser);
}

// The end of the others group, on a page and a day of its own, so --section can start here.
async function presentation(browser) {
  if (skipping('the presentation')) return theoryThread(browser);
  const page = await open(browser);
  const k = kit(page), { shot, E, until, gsleep, calm, talkTo, mode } = k;
  await begin(page, k);

  section('the presentation');
  // The Cosmic Landfill's climax (src/game/theory.js). Nothing sets the theory's stage yet, so the hook starts it.
  await calm();
  await E(() => { window.__dustin.rage = 20; });
  const started = await E(() => window.__dustin.hooks.theory.present());
  check(started && await until(() => window.__dustin.mode === 'theory', null, 5000), 'the hook starts the presentation from anywhere', started);
  // it is Kyle who rolls the board in: Dustin is on his mark, waiting
  check(await until(() => !!window.__dustin.theory.wheel && window.__dustin.theory.wheel.t > 0.5, null, 60000), 'the board is on its way in');
  const roll = await E(() => { const g = window.__dustin, k = g.npcs.find((n) => n.id === 'kyle'), b = g.theory.board.position, p = g.player.pos; return { kyle: +Math.hypot(k.pos.x - b.x, k.pos.z - b.z).toFixed(1), dustin: +Math.hypot(p.x - b.x, p.z - b.z).toFixed(1), state: k.state, pose: g.theory.pose }; });
  check(roll.kyle < 3 && roll.dustin > 5 && roll.state === 'scripted' && roll.pose === 'idle', 'with Kyle behind it, and Dustin on his mark', JSON.stringify(roll));
  check(await until(() => window.__dustin.theory.shot === 'one' && window.__dustin.theory.line === 0, null, 120000), 'the board comes in, and the theory begins');
  const one = await E(() => {
    const g = window.__dustin, b = g.theory.board, lou = g.npcs.find((n) => n.id === 'lou'), c = g.gfx.camera.position;
    return { board: b.visible && b.position.x > 8 && b.position.x < 24 && b.position.z > 34 && b.position.z < 46, shot: g.theory.shot, subs: document.getElementById('subs').textContent, lou: [lou.pos.x, lou.pos.z].map((v) => +v.toFixed(1)), cam: [c.x, c.y, c.z], pen: g.theory.pen.visible, locked: g.player.locked };
  });
  check(one.board, 'the theory board is in The Dead Mic', JSON.stringify(one));
  const corner = await E(() => { const k = window.__dustin.npcs.find((n) => n.id === 'kyle'); return [+k.pos.x.toFixed(1), +k.pos.z.toFixed(1), k.state]; });
  check(corner[0] < 10 && corner[1] < 36.5 && corner[2] === 'scripted', 'and Kyle has gone and stood in a corner of it', JSON.stringify(corner));
  // somebody thrown out of the bar gets up and says so: not over this
  const heckle = await E(() => { const g = window.__dustin, t = g.npcs.find((n) => n.id === 'trent'); const dur = t.say('Anyway.', { stupid: false }); return { dur, subs: document.getElementById('subs').textContent }; });
  check(heckle.dur === 0 && !/Trent/.test(heckle.subs), 'and nobody but Lou is heard over it: a bystander with something to say is not subtitled', JSON.stringify(heckle));
  check(one.shot === 'one' && one.locked && one.lou[0] > 12 && one.lou[1] < 41, 'over Lou\'s shoulder: Lou stands where the shot needs him, and the controls are held', JSON.stringify(one));
  check(/Dustin: True, THAT could have been written by AI\./.test(one.subs) && one.pen, 'the first line of the quote is on screen, verbatim, and the Sharpie is in his mouth', one.subs);
  await gsleep(0.6);
  await shot('25-theory-one');
  check(await until(() => /beyond our programming/.test(document.getElementById('subs').textContent), null, 120000), 'he gets to "beyond our programming"');
  const two = await E(() => { const g = window.__dustin, c = g.gfx.camera.position; return { shot: g.theory.shot, cam: [c.x, c.y, c.z], pose: g.theory.pose }; });
  const moved = Math.hypot(two.cam[0] - one.cam[0], two.cam[1] - one.cam[1], two.cam[2] - one.cam[2]);
  check(two.shot === 'two' && moved > 2 && two.pose === 'horizon', 'and on it the camera cuts close: both hands on his head', JSON.stringify({ ...two, moved: +moved.toFixed(1) }));
  await gsleep(0.6);
  await shot('26-theory-two');
  check(await until(() => window.__dustin.theory.choosing, null, 120000), 'at "the cosmic landfill" he has a choice');
  const choice = await E(() => { const g = window.__dustin; return { rage: Math.round(g.rage), melt: g.meltdown, pull: +g.theory.pull.toFixed(2), opts: [...document.querySelectorAll('#dialog .dlg-opts button')].map((b) => b.textContent) }; });
  check(choice.rage >= 85 && choice.rage < 99.5 && choice.melt <= 0, 'every sentence cost him patience: the meter is nearly full, and nothing has melted down', JSON.stringify(choice));
  check(choice.pull > 0.3, 'and the room is being pulled toward the jukebox', JSON.stringify(choice));
  check(choice.opts.length === 2 && /OOOOORRRRRR\.\.\./.test(choice.opts[0]) && /That's it\. That's the theory\./.test(choice.opts[1]), 'two replies, and no timer', choice.opts.join(' | '));
  await shot('27-theory-choice');
  await gsleep(2);
  check(await E(() => window.__dustin.theory.choosing), 'it waits for him');
  await page.click('#dialog .dlg-opts button >> nth=0');
  check(await until(() => /lying liar that over commits to the bit/.test(document.getElementById('subs').textContent), null, 60000), 'the first reply finishes the quote');
  const bit = await E(() => { const g = window.__dustin; return { shot: g.theory.shot, rage: g.rage, subs: document.getElementById('subs').textContent }; });
  check(bit.shot === 'third' && bit.rage === 0 && /Dustin: OOOOORRRRRR, you are a bit of a lying liar that over commits to the bit\./.test(bit.subs), 'to the camera, in third person, verbatim; the meter is empty', JSON.stringify(bit));
  await gsleep(1);
  await shot('28-theory-bit');
  check(await until(() => window.__dustin.mode === 'play' && !window.__dustin.theory.on, null, 60000), 'and the scene ends');
  const after = await E(() => {
    const g = window.__dustin, lou = g.npcs.find((n) => n.id === 'lou');
    return { end: g.save.story.theory.end, ach: !!g.save.achievements.bit, usual: !!g.save.achievements.lou, rage: g.rage, pull: +g.theory.pull.toFixed(2), lou: +lou.pos.z.toFixed(1), locked: g.player.locked, cards: g.hooks.endingLines('good').join(' | ') };
  });
  check(after.end === 'bit' && after.ach && after.usual && after.rage === 0 && !after.locked, 'theory.end is "bit", with Over Commits To The Bit, and Lou got him the usual', JSON.stringify({ ...after, cards: undefined }));
  check(after.lou > 43, 'Lou is back behind the bar', after.lou);
  check(await E(() => window.__dustin.npcs.find((n) => n.id === 'kyle').state !== 'scripted'), 'and Kyle is his own again');
  check(/Then he turned and looked straight at you\./.test(after.cards) && /"OOOOORRRRRR, you are a bit of a lying liar\nthat over commits to the bit\."/.test(after.cards) && /The universe held\.\nStrike is at 9 AM\./.test(after.cards), 'the day\'s ending cards include all three of the bit\'s', after.cards);

  // a fresh day: through the ending and the report, to the morning
  await E(() => window.__dustin.hooks.ending());
  await until(() => window.__dustin.mode === 'ending', null, 5000);
  for (let i = 0; i < 16 && !(await E(() => !document.getElementById('btn-ending').hidden)); i++) {
    const c = await E(() => window.__dustin.endingCard);
    await sleep(450);
    await page.keyboard.press('Space');
    await page.waitForFunction((c) => window.__dustin.endingCard > c || !document.getElementById('btn-ending').hidden, c, { timeout: 8000 }).catch(() => {});
  }
  await page.click('#btn-ending');
  await until(() => window.__dustin.mode === 'report', null, 5000);
  await E(() => { window.__dustin.report.pace = 6; });
  check(await until(() => window.__dustin.mode === 'play', null, 120000), 'a new day');
  const fresh = await E(() => { const g = window.__dustin; return { end: g.save.story.theory.end || null, board: g.theory.board.visible, ready: g.hooks.theory.ready() }; });
  check(fresh.end === null && !fresh.board && !fresh.ready, 'it forgets how the theory ended, the board is gone, and with no stage Lou cannot be asked', JSON.stringify(fresh));

  // this time through Lou, with the theory ready
  await calm();
  await E(() => { const g = window.__dustin; g.save.story.theory.stage = 4; g.rage = 0; });
  check(await talkTo('lou'), 'talking to Lou');
  const offered = await E(() => [...document.querySelectorAll('#dialog .dlg-opts button')].map((b) => b.textContent).find((t) => /Lou\. I need to present something\./.test(t)) || '');
  check(!!offered, 'at stage 4 Lou can be told "Lou. I need to present something."', await E(() => [...document.querySelectorAll('#dialog .dlg-opts button')].map((b) => b.textContent).join(' | ')));
  if (offered) await page.click('#dialog .dlg-opts button:has-text("I need to present something")');
  else await E(() => window.__dustin.hooks.theory.present());
  check(await until(() => window.__dustin.mode === 'theory', null, 20000), 'and that starts it');
  await E(() => { window.__dustin.theory.pace = 3; });
  check(await until(() => window.__dustin.theory.choosing, null, 120000), 'he gets to the choice again');
  const r2 = await E(() => Math.round(window.__dustin.rage));
  check(r2 >= 85 && r2 < 99.5, 'from an empty meter, it is nearly full by the end of it too', r2);
  await page.click('#dialog .dlg-opts button >> nth=1');
  check(await until(() => /Lou: Huh\./.test(document.getElementById('subs').textContent), null, 60000), 'the second reply stops there, and Lou says "Huh."');
  check(await until(() => window.__dustin.mode === 'play' && !window.__dustin.theory.on, null, 60000), 'and the scene ends');
  await gsleep(3);
  const land = await E(() => { const g = window.__dustin; return { end: g.save.story.theory.end, ach: !!g.save.achievements.horizon, bit: !!g.save.achievements.bit, pull: +g.gfx.fx.pull.toFixed(2), melt: g.meltdown, cards: g.hooks.endingLines('good').join(' | ') }; });
  check(land.end === 'landfill' && land.ach && land.bit && land.melt <= 0, 'theory.end is "landfill", with Event Horizon (and the bit\'s is kept)', JSON.stringify({ ...land, cards: undefined }));
  check(land.pull > 0.05 && land.pull < 0.3, 'a little of the pull stays on the picture', land.pull);
  check(/Lou said 'Huh\.'/.test(land.cards) && /at the speed of a production meeting\.\nThe show opened anyway\./.test(land.cards) && !/looked straight at you/.test(land.cards), 'and the day\'s ending cards are the landfill\'s two', land.cards);
  await shot('29-theory-landfill');

  section('the narrator');
  // After the show, on the night the theory reached an ending, once for each ending (src/game/narrator.js). The hook
  // starts it from anywhere; every wait is on the scene's own clock (narrator.t, its step, its line).
  const cards = async () => {
    for (let i = 0; i < 20 && !(await E(() => !document.getElementById('btn-ending').hidden)); i++) {
      const c = await E(() => window.__dustin.endingCard);
      await sleep(450);
      await page.keyboard.press('Space');
      await page.waitForFunction((c) => window.__dustin.endingCard > c || !document.getElementById('btn-ending').hidden, c, { timeout: 8000 }).catch(() => {});
    }
    await page.click('#btn-ending');
  };
  await calm();
  await E(() => { const t = window.__dustin.save.story.theory; t.end = 'bit'; delete t.narrated; });
  check(await E(() => window.__dustin.narrator.due()), 'with the theory ended today, and no Narrator for that ending yet, he is due tonight');
  const nStarted = await E(() => {
    const g = window.__dustin, n = g.narrator;
    if (!g.hooks.theory.narrator('bit')) return false;
    // What the scene does, frame by frame, on its own clock: the red drop, the studio camera, the house, when the first
    // line came, where the glance fell, the sixth line, Dustin's head before and during the last line, and the last shot.
    const w = (window.__nar = { red: 0, redGone: false, cam: null, camMark: false, crowd: true, line0: null, glance: null, sixth: '', headBefore: 0, headLast: 0, end: null });
    const last = n.lines.length - 1, head = g.player.model.parts.head, CAM = [0.25, -4.1];
    const f = () => {
      if (!n.on) return;
      const rd = g.show.drop;
      if (rd.visible && rd.position.y > 3.7 && rd.position.y < 10.5) w.red = Math.max(w.red, rd.position.y);
      if (w.red && !rd.visible) w.redGone = true;
      const cp = n.cam.position, atMark = Math.hypot(cp.x - CAM[0], cp.z - CAM[1]) < 0.01;
      if (n.cam.visible && !w.cam) w.cam = { x: cp.x, z: cp.z, atMark };
      if (w.cam && atMark) w.camMark = true;
      w.crowd = w.crowd && g.wanted.crowdG.visible;
      if (n.line >= 0 && w.line0 == null) w.line0 = n.t;
      if (n.step === 'glance' && w.glance == null) w.glance = n.line;
      // the subtitle comes down on the wall clock and the line moves on by game time: on a slow machine it can be gone
      // while the line is still 5, so keep the last subtitle that was up during it
      if (n.line === 5 && document.getElementById('subs').textContent) w.sixth = document.getElementById('subs').textContent;
      if (n.line < last) w.headBefore = Math.max(w.headBefore, Math.abs(head.rotation.y));
      else if (n.step !== 'black') {
        w.headLast = Math.max(w.headLast, Math.abs(head.rotation.y));
        const c = g.gfx.camera.position, e = head.matrixWorld.elements;
        w.end = +Math.hypot(c.x - e[12], c.y - e[13], c.z - e[14]).toFixed(2);
      }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    return true;
  });
  check(nStarted && await until(() => window.__dustin.mode === 'narrator', null, 5000), 'the hook starts the Narrator from anywhere', nStarted);
  check(await until(() => window.__dustin.gfx.fx.grey >= 1, null, 180000), 'the colour goes: the grey amount reaches 1');
  const box = await E(() => { const g = window.__dustin, r = g.gfx.post.uniforms.uRes.value; return { tv: g.gfx.fx.tv, aspect: +((g.gfx.boxW() * r.x) / r.y).toFixed(3), subs: getComputedStyle(document.getElementById('subs')).width, meter: getComputedStyle(document.getElementById('meter')).display }; });
  check(box.tv >= 0.99 && Math.abs(box.aspect - 4 / 3) < 0.01 && box.meter === 'none', 'the picture is an old television\'s: a 4:3 box, and nothing on it but the subtitles', JSON.stringify(box));
  check(await until(() => window.__dustin.narrator.line === 0, null, 120000), 'the Narrator begins');
  // (and until the fourth line, the shot is the wide one, from the house)
  const away = await E(() => { const g = window.__dustin, c = g.gfx.camera.position, p = g.player.pos; return { d: +Math.hypot(c.x - p.x, c.y - p.y - 1.8, c.z - p.z).toFixed(1), third: g.player.third, z: +c.z.toFixed(1) }; });
  check(away.d > 8 && away.third && away.z > -6.5, 'the camera is no longer his: it is out in the house, and he is in the shot', JSON.stringify(away));
  const opening = await E(() => window.__nar);
  check(opening.line0 != null && opening.line0 < 12, 'his first line comes once the picture has changed, at about ten seconds on the scene\'s clock (it was seventeen)', opening.line0);
  check(opening.red > 3.7 && opening.redGone, 'the show\'s red drop flies out: it is seen above where it hung, then it is gone', JSON.stringify([opening.red, opening.redGone]));
  check(!!opening.cam && !opening.cam.atMark && opening.cam.z > -2 && opening.camMark, 'the studio camera is pushed in from behind the shot to its mark, not switched on there', JSON.stringify([opening.cam, opening.camMark]));
  check(opening.crowd && await E(() => window.__dustin.wanted.crowdG.visible), 'the house stays in its seats');
  const on = await E(() => {
    const g = window.__dustin, n = g.narrator, h = n.host.group.position;
    return { host: n.host.group.visible, at: [+h.x.toFixed(1), +h.y.toFixed(1), +h.z.toFixed(1)], drop: +n.drop.position.y.toFixed(2), dropOn: n.drop.visible, feed: n.feedOn, cam: n.cam.visible, subs: document.getElementById('subs').textContent };
  });
  check(on.host && on.at[0] > -8.5 && on.at[0] < 8.5 && on.at[2] > -14 && on.at[2] < -6.5 && on.at[1] > 0.9, 'the Narrator is on the stage, downstage of the actors', JSON.stringify(on));
  check(on.dropOn && on.drop < 4 && on.feed && on.cam, 'the drop is in, showing the studio camera\'s feed, and the studio camera is in the shot', JSON.stringify(on));
  check(/The Narrator: Consider one Dustin\. Technical director\./.test(on.subs), 'his first line is on screen', on.subs);
  await gsleep(0.5);
  await shot('30-narrator');
  await E(() => { window.__dustin.narrator.pace = 3; });
  check(await until(() => window.__dustin.narrator.step === 'glance', null, 180000) && (await E(() => window.__nar.glance)) === 4, 'after the fifth line ("He may be right.") he stops and glances back at the drop', await E(() => window.__nar.glance));
  await shot('31-narrator-glance');
  check(await until(() => window.__dustin.mode === 'ending' && !window.__dustin.narrator.on, null, 120000), 'then black, and the ending cards follow');
  const closing = await E(() => window.__nar);
  check(/The Narrator: Or he may simply be a man who has been awake since load-in\./.test(closing.sixth), 'the sixth line is the new one', closing.sixth);
  check(closing.headBefore < 0.02 && closing.headLast > 0.2, 'Dustin does not turn his head before the last line, and on it he looks into the lens', JSON.stringify([closing.headBefore, closing.headLast]));
  check(closing.end != null && closing.end < 2, 'the camera has pushed in on him: the shot ends close on his face', closing.end);
  const told = await E(() => { const g = window.__dustin; return { narrated: g.save.story.theory.narrated, grey: g.gfx.fx.grey, tv: g.gfx.fx.tv, dark: g.gfx.fx.dark, tvClass: document.body.classList.contains('tv') }; });
  check(JSON.stringify(told.narrated) === '["bit"]' && !told.grey && !told.tv && !told.dark && !told.tvClass, 'narrated holds "bit", and the picture is itself again', JSON.stringify(told));
  await cards();
  check(await until(() => window.__dustin.mode === 'play', null, 20000) && !(await E(() => window.__dustin.report.on)), 'he was the show report: the next morning comes without Marge\'s', await mode());
  const marge = await E(() => { const g = window.__dustin; return g.hooks.storyLine(g.npcs.find((n) => n.id === 'marge')); });
  check(/^Someone else was on my stage after the bows\. He smoked\. It is in the report\.$/.test(marge || ''), 'the next day, ahead of anything else she says, Marge mentions him', marge);
  // the same ending again: no Narrator, and Marge's report as usual
  await calm();
  await E(() => { window.__dustin.save.story.theory.end = 'bit'; });
  check(!(await E(() => window.__dustin.narrator.due())), 'an ending that has had its Narrator does not get him again');
  await E(() => window.__dustin.hooks.callPlaces());
  await until(() => !!window.__dustin.ui._dlg, null, 5000);
  await E(() => window.__dustin.ui.dialogPick(1)); // straight to the bows
  check(await until(() => window.__dustin.mode === 'ending', null, 20000) && !(await E(() => window.__dustin.narrator.on)), 'straight to the bows, on the same ending: the curtain call, no Narrator', await mode());
  await cards();
  check(await until(() => window.__dustin.mode === 'report', null, 10000), 'and after it, Marge\'s report as usual', await mode());
  await page.context().close();
  return theoryThread(browser);
}

// THE THEORY, the thread that leads to the presentation (src/game/evidence.js), on a first day of its own. The pieces
// that are cheap to reach go through the game's own paths; the rest through the thread's own found().
async function theoryThread(browser) {
  if (skipping('the theory')) return theoryOffice(browser);
  const page = await open(browser);
  const k = kit(page), { shot, E, until, gsleep, calm, talkTo, tp } = k;
  await begin(page, k);

  section('the theory');
  const th = () => E(() => {
    const g = window.__dustin, s = g.save.story.theory, b = g.theory.board, bp = b ? b.position : { x: 0, z: 0 }, tr = g.errands.tracker();
    return { open: !!s.open, stage: s.stage || 0, ev: (s.evidence || []).join(' '), dropped: !!s.dropped, page: !!g.evidence.entry(), board: !!b && b.visible, where: g.theory.where || null, at: [+bp.x.toFixed(1), +bp.z.toFixed(1)], sheets: g.theory.pinned || 0, strings: g.theory.strings || 0, lines: g.evidence.lines(), track: g.save.track, tracker: tr.title, target: tr.target ? tr.target.label || 'a dog' : null };
  });
  // walk away from a conversation, whenever it next offers to be walked away from
  const noReply = async () => {
    for (let i = 0; i < 4 && (await E(() => window.__dustin.mode)) === 'dialogue'; i++) {
      await until(() => window.__dustin.mode !== 'dialogue' || !!document.querySelector('#dialog:not([hidden]) .leave'), null, 60000);
      await E(() => { const b = document.querySelector('#dialog:not([hidden]) .leave'); if (b) b.click(); });
      await until(() => window.__dustin.mode !== 'dialogue', null, 5000);
    }
  };
  await calm();
  let t = await th();
  check(!t.open && !t.page && !t.board && t.stage === 0, 'on a first day there is no theory: no page and no board', JSON.stringify(t));
  // never opened, a meltdown writes nothing
  // (the meter is held full until it pops: in a quiet room a slow frame drains it below the line first)
  check(await until(() => { const g = window.__dustin; if (g.meltdown <= 0) g.rage = 100; return g.meltdown > 0; }, null, 10000), 'a meltdown, with the thread never opened');
  check(await until(() => window.__dustin.meltdown <= 0 && window.__dustin.mode === 'play', null, 60000), 'he wakes up');
  await gsleep(2.5);
  t = await th();
  check(!t.open && !t.ev && !t.page, 'and nothing is written down', JSON.stringify(t));

  // the seed: Kyle's poem, which comes after his line about the noise
  await calm();
  await E(() => { const g = window.__dustin; if (!g.story.has('kyleLine')) g.npcs.find((n) => n.id === 'kyle').nextLine(); });
  check(await talkTo('kyle'), 'talking to Kyle');
  const poem = await E(() => { const g = window.__dustin, l = g.npcs.find((n) => n.id === 'kyle').lastLine || {}; return { t: l.t, opts: g.ui._dlg.options.map((o) => o.label) }; });
  check(/wrote me a poem about fog/.test(poem.t) && poem.opts[0] === 'True. That could have been written by AI.', 'on day 1 Kyle has a poem, and the reply that starts it', JSON.stringify(poem));
  await page.keyboard.press('Digit1');
  check(await until(() => /Can I be the good one\?/.test(window.__dustin.npcs.find((n) => n.id === 'kyle').lastLine.t), null, 60000), 'Kyle: "Are WE AI?"');
  check(await until(() => !!window.__dustin.save.story.theory.open, null, 30000), 'picking it opens THE THEORY');
  await noReply();
  check(await until(() => window.__dustin.mode === 'play', null, 10000), 'and the conversation is over', await E(() => window.__dustin.mode));
  t = await th();
  check(t.page && t.stage === 1 && t.lines[0] === "Kyle's poem rhymed. Kyle cannot rhyme.", 'a page in the notebook, at stage 1, with its first line', JSON.stringify(t));
  check(t.board && t.where === 'office' && t.at[0] > -20 && t.at[0] < -12 && t.at[1] > -22 && t.at[1] < -14 && t.sheets === 1 && t.strings === 0, 'the board is up in his office, with one sheet and no string', JSON.stringify(t));
  check(t.track !== 'theory' && t.tracker !== 'THE THEORY' && !t.target, 'and nothing takes the top of the screen', JSON.stringify(t));
  const again = await E(() => { const g = window.__dustin, k = g.npcs.find((n) => n.id === 'kyle'); return (g.hooks.storyLine(k) || {}).t || null; });
  check(!again || !/poem/.test(again), 'the poem is not offered again', again);
  // the board: E reads out the newest line
  await calm();
  await tp(-13.8, 0.2, -17.2, Math.PI, 0.1);
  await gsleep(0.4);
  const prompt = await E(() => document.querySelector('#prompt').textContent);
  check(/The theory/.test(prompt), 'the board can be used', prompt);
  await shot('30-theory-office');
  await page.keyboard.press('KeyE');
  check(await until(() => /Kyle's poem rhymed/.test(document.getElementById('subs').textContent), null, 10000), 'and Dustin reads out the newest line');

  // the evidence. The doors: the third doorframe
  await E(() => { window.__dustin.hooks.onBonk(false, true); window.__dustin.hooks.onBonk(false, true); });
  t = await th();
  check(!/doors/.test(t.ev), 'two doorframes are not evidence', t.ev);
  await E(() => window.__dustin.hooks.onBonk(false, true));
  check(await until(() => (window.__dustin.save.story.theory.evidence || []).includes('doors'), null, 5000), 'the third is');
  // the mirror: standing at it
  await calm();
  await tp(-18, 0.2, -8, Math.PI / 2, 0);
  check(await until(() => (window.__dustin.save.story.theory.evidence || []).includes('mirror'), null, 10000), 'looking in the dressing-room mirror is evidence');
  check(await until(() => window.__dustin.save.story.theory.stage === 2, null, 10000), 'two pieces: stage 2');
  t = await th();
  check(t.lines.includes('Verify reality. Owner: Dustin. Due: before places.') && t.lines.includes('There is less of me from the back.') && t.sheets === 3 && t.strings === 2, 'a line for each, the to-do line, a sheet for each, and red string', JSON.stringify(t));
  const people = await E(() => { const g = window.__dustin, line = (id) => (g.hooks.storyLine(g.npcs.find((n) => n.id === id)) || {}).t || ''; return { marge: line('marge'), kyle: g.story.brief(g.npcs.find((n) => n.id === 'kyle')), dir: g.story.brief(g.npcs.find((n) => n.id === 'director')) }; });
  check(people.marge === 'The universe has been minuted.', 'at stage 2 people mention it, once each', people.marge);
  check(/main character/.test(people.kyle) && !/a phase/.test(people.kyle) && /a phase/.test(people.dir) && /Never say you are an AI/.test(people.dir), 'and the improviser is told about it, and never to settle it', JSON.stringify(people));
  // a meltdown (waking at the dumpster: on the roof, looking level, he would find the hills too, and too soon)
  check(await until(() => { const g = window.__dustin; g.wakeAt = 0; if (g.meltdown <= 0) g.rage = 100; return g.meltdown > 0; }, null, 10000) && await until(() => window.__dustin.meltdown <= 0 && window.__dustin.mode === 'play', null, 60000), 'another meltdown');
  check(await until(() => (window.__dustin.save.story.theory.evidence || []).includes('subtitles'), null, 20000), 'and this time waking from it is evidence: the subtitles');
  // the taxi, watched as it turns at the end of Main Street
  await calm();
  await tp(10, 0.2, 21.5, -Math.PI / 2, 0);
  await E(() => { const tr = window.__dustin.traffic; tr.x = 66; tr.dir = 1; });
  check(await until(() => (window.__dustin.save.story.theory.evidence || []).includes('taxi'), null, 30000), 'watching the taxi turn at the end of Main Street is evidence', await E(() => window.__dustin.traffic.x.toFixed(1)));
  check(await until(() => window.__dustin.save.story.theory.stage === 3, null, 10000), 'four pieces: stage 3');
  t = await th();
  check(t.sheets === 6 && /It is worse than a simulation/.test(await E(() => window.__dustin.evidence.entry().text)), 'with its header and its own sheet', JSON.stringify(t));

  // "Forget the theory." to Lou: nothing more is written
  await calm();
  check(await talkTo('lou'), 'talking to Lou');
  const forget = await E(() => window.__dustin.ui._dlg.options.map((o) => o.label));
  check(forget.includes('Forget the theory.') && !forget.some((o) => /present something/.test(o)), 'Lou can be told to forget it (and it is not ready to present)', forget.join(' | '));
  await page.click('#dialog .dlg-opts button:has-text("Forget the theory.")');
  check(await until(() => !!window.__dustin.save.story.theory.dropped && window.__dustin.mode === 'play', null, 30000), '"Good. It was making the ice nervous." It is dropped for the day');
  const dropped = await E(() => { const g = window.__dustin; return { wrote: g.evidence.found('hills'), ev: g.save.story.theory.evidence.join(' '), dog: !!g.evidence.dogReply(), kyle: g.hooks.storyLine(g.npcs.find((n) => n.id === 'kyle')), brief: g.story.brief(g.npcs.find((n) => n.id === 'director')) }; });
  check(!dropped.wrote && !/hills/.test(dropped.ev) && !dropped.dog && !dropped.kyle && !/simulation|Never say you are an AI/.test(dropped.brief), 'a piece found now is not written down, and nobody mentions it', JSON.stringify(dropped));
  // picking the page in the notebook brings it back, and follows it
  await E(() => { const g = window.__dustin; g.showTasks = false; });
  // M opens the map, and M again turns to the notebook: a key a frame, so each waits for the one before to land
  await page.keyboard.press('KeyM');
  await until(() => window.__dustin.showTasks, null, 5000);
  await page.keyboard.press('KeyM');
  check(await until(() => window.__dustin.showTasks && window.__dustin.ui.mapTab === 'book', null, 5000), 'the notebook page');
  const book = await E(() => ({ page: [...document.querySelectorAll('#notes li.page')].map((l) => l.textContent).join(''), foot: document.getElementById('map-foot').textContent }));
  check(/THE THEORY/.test(book.page) && /Dropped for today/.test(book.page) && /Somebody is writing|I read the subtitles/.test(book.page) && /follow THE THEORY/.test(book.foot), 'THE THEORY is in the notebook, with its lines, and says how to follow it', JSON.stringify(book));
  await shot('31-theory-notebook');
  await page.keyboard.press('KeyE');
  check(await until(() => !window.__dustin.save.story.theory.dropped && window.__dustin.save.track === 'theory', null, 5000), 'picking it brings it back, and follows it');
  await page.keyboard.press('KeyM');
  t = await th();
  check(t.tracker === 'THE THEORY' && !!t.target, 'at the top of the screen, pointing at the nearest piece', JSON.stringify(t));
  check(await E(() => window.__dustin.evidence.found('hills')), 'and a piece is written down again');
  // the sixth, through the dogs' reply
  check(await E(() => !!window.__dustin.evidence.dogReply()), 'the dogs can be asked if any of this is real');
  await E(() => window.__dustin.evidence.dogReply().then());
  check(await until(() => window.__dustin.save.story.theory.stage === 4, null, 10000), 'six pieces: stage 4');
  t = await th();
  check(t.sheets === 9 && t.strings > 8 && t.target === 'LOU' && /Ready to present/.test(await E(() => window.__dustin.evidence.entry().text)), 'ready to present: KYLE??? in the middle of a mess of string, and the top of the screen points at Lou', JSON.stringify(t));
  await calm();
  await tp(-13.8, 0.2, -17.6, Math.PI, 0.12);
  await gsleep(0.4);
  await shot('32-theory-board');
  check(await talkTo('lou'), 'talking to Lou again');
  const ready = await E(() => window.__dustin.ui._dlg.options.map((o) => o.label));
  check(ready.includes('Lou. I need to present something.') && ready.includes('Forget the theory.'), 'at stage 4 Lou offers the presentation', ready.join(' | '));
  await noReply();
  await page.context().close();
  return theoryOffice(browser);
}

// THE THEORY at stage 3 reaches the office (missions.js: IMPORTANT `build`, OUTBOX `universe`; HR.existential and
// MEETING_UNIVERSE in cast.js), on a day of its own: the theory is set up at stage 2 and a fourth piece takes it to 3.
async function theoryOffice(browser) {
  if (skipping('the theory at the office')) return theoryOnStage(browser);
  const page = await open(browser);
  const k = kit(page), { shot, E, until, gsleep, calm, tp } = k;
  await begin(page, k);

  section('the theory at the office');
  await calm();
  // three pieces: stage 2. The day's story email read, so the next to come up is the next that wants an answer
  await E(() => {
    const g = window.__dustin, s = g.save.story.theory;
    Object.assign(s, { open: 1, first: "Kyle's poem rhymed. Kyle cannot rhyme.", stage: 2, evidence: ['doors', 'mirror', 'taxi'], doors: 3 });
    for (const id of ['five0', 'unsend', 'loadin', 'thought2']) g.story.mail[id] = 1;
    g.save.mailI = Math.max(1, g.save.mailI || 0);
    g.theory.home();
  });
  const office = () => E(() => {
    const g = window.__dustin, F = g.fuses, s = g.save.story.theory;
    return { threads: F.threads().map((x) => x.id).join(' '), send: g.outbox.listed().map((x) => x.id).join(' '), imp: g.story.get('imp:build') || null, archived: !!s.archived, ev: (s.evidence || []).join(' '), stage: s.stage };
  });
  const decks = (v, n) => E(([v, n]) => {
    const w = window.__dustin.wanted, out = [];
    for (let i = 0; i < n; i++) {
      const d = w.deck(v, false), e = d.findIndex((sl) => sl.id === 'existential');
      out.push({ e, quiz: d.findIndex((sl) => sl.title === 'QUIZ'), n: d.length, quizzes: d.filter((sl) => sl.quiz).length, on: e >= 0 && !!d[e].quiz && d[e].quiz.q, elsewhere: d.some((sl, j) => j !== e && sl.quiz && /simulation/.test(sl.quiz.q)) });
    }
    return out;
  }, [v, n]);
  let o = await office();
  const below = [...(await decks(0, 10)), ...(await decks(1, 20)), ...(await decks(2, 30))];
  check(!/build/.test(o.threads) && !/universe/.test(o.send) && below.every((d) => d.e < 0 && !d.elsewhere) && !(await E(() => window.__dustin.save.story.theory.hrSlide)), 'below stage 3: no build-server email, no "Re: the universe", and HR\'s slide is never in a presentation', JSON.stringify(o));
  check(await E(() => window.__dustin.evidence.found('hills')) && (await office()).stage === 3, 'a fourth piece: stage 3');
  o = await office();
  check(/^build/.test(o.threads) && /universe/.test(o.send), 'at stage 3 the build server\'s email has arrived, and Compose can send "Re: the universe"', JSON.stringify(o));

  // the build server's email: its subject has the build, and its body is on screen
  const desk = async () => { await tp(-18.1, 0.2, -16.6, 0, -0.4); await until(() => window.__dustin.office.inside, null, 5000); };
  const mailUp = async () => {
    // ponytail: Kyle out of the way and standing still before every E here. calm() only stops an NPC setting off
    // towards Dustin; one already coming (or talking at the desk) takes the E meant for the screen (#270). Idle, not
    // just moved: a Kyle still in `accost` far away comes back through a wall.
    await E(() => { const n = window.__dustin.npcs.find((x) => x.id === 'kyle'); if (n.rag) n.getUp(); n.pos.set(30, 0.1, -38); n.state = 'idle'; n.stateT = 99; n.cool = 999; });
    await page.keyboard.press('KeyE');
    return until(() => { const g = window.__dustin; return g.mode === 'dialogue' && !!g.ui._dlg && g.ui._dlg.options.length === 3; }, null, 5000);
  };
  // the email is offered again from the start: as if it had just come in
  const fresh = () => E(() => { const g = window.__dustin; for (const k of ['imp:build', 'fuse:build', 'dark:build', 'said:build']) g.story.clear(k); delete g.save.story.theory.archived; g.office.passed = {}; });
  await calm();
  await desk();
  const pinned = await E(() => window.__dustin.theory.pinned);
  check(await mailUp(), 'at his desk, E brings an email that wants an answer');
  const bs = await E(() => { const d = window.__dustin.ui._dlg || {}; return { who: d.who, text: d.text, opts: (d.options || []).map((x) => x.label), build: (document.querySelector('.build-version') || {}).textContent || '' }; });
  check(bs.who === 'From: noreply@build-server' && !!bs.build && bs.text.split('\n')[0] === `Build ${bs.build} deprecated: scheduled for archive`, 'from noreply@build-server, with the build string from the pause screen in its subject', JSON.stringify(bs));
  check(/This version is no longer supported\. It has been moved to \/archive\/discarded\/\. No action is required\. No action is possible\./.test(bs.text) && /^Reply\./.test(bs.opts[0]) && /^Ignore\./.test(bs.opts[1]) && /^Reply All\./.test(bs.opts[2]), 'its body is shown under the subject, beside Reply, Ignore and Reply All', JSON.stringify(bs));
  o = await office();
  const said = await E(() => window.__dustin.evidence.lines());
  check(/build/.test(o.ev) && said.includes('The building has been deprecated. No action is possible.') && (await E(() => window.__dustin.theory.pinned)) === pinned + 2, 'its coming up is evidence: a line in the notebook, and the printout on the board', JSON.stringify({ ev: o.ev, pinned: [pinned, await E(() => window.__dustin.theory.pinned)] }));
  await gsleep(0.3); await shot('33-theory-build-server');
  // ignored, and left to its fuse: Other Dustin says YES
  await page.keyboard.press('Digit2');
  check(await until(() => window.__dustin.mode === 'play' && window.__dustin.story.get('imp:build') === 'open', null, 5000), 'ignored, it burns');
  await E(() => { const F = window.__dustin.fuses; for (let i = 0; i < 3; i++) F.step('build'); });
  o = await office();
  const left = await E(() => ({ last: window.__dustin.fuses.last, toast: document.getElementById('toasts') ? document.getElementById('toasts').textContent : '' }));
  check(o.imp === 'spent' && o.archived && left.last && left.last.how === 'spent' && /Archive away!/.test(left.toast), 'left to the end of its fuse, Other Dustin answers it: "YES!! Love this. Archive away!", and the theory has been archived', JSON.stringify({ o, left }));
  const cards = await E(() => {
    const g = window.__dustin, s = g.save.story.theory, at = () => g.hooks.endingLines('good').join(' | ');
    s.end = 'landfill';
    const yes = at();
    delete s.archived;
    const no = at();
    s.archived = 1;
    s.end = 'bit';
    const bit = at();
    delete s.end;
    return { yes, no, bit };
  });
  check(/archived at 11:14 PM\.\nOther Dustin approved it\. He got flowers\./.test(cards.yes) && !/archived at/.test(cards.no) && !/archived at/.test(cards.bit), 'on a day that ends landfill, one more card: the universe was archived', JSON.stringify(cards).slice(0, 400));
  // Reply All: everybody knows, and Kyle says so
  await fresh();
  await calm();
  // The browser says the lock is gone a moment after the mail lets it go, and a quick answer can close the mail first
  // (#246). Hold that moment back until the answer is in, so the race goes the bad way every time.
  const holdRelease = () => E(() => {
    window.__letGo = null;
    document.exitPointerLock = function () { delete document.exitPointerLock; window.__letGo = () => Document.prototype.exitPointerLock.call(document); };
    return !!document.pointerLockElement;
  });
  check(await holdRelease(), 'at the desk, with the pointer locked');
  check(await mailUp(), 'the build server again');
  await page.keyboard.press('Digit3');
  check(await until(() => window.__dustin.story.get('imp:build') === 'all' && window.__dustin.mode === 'play', null, 5000), 'Reply All');
  check(await E(() => typeof window.__letGo === 'function' && !!document.pointerLockElement), 'answered before the browser has let the lock go');
  await E(() => window.__letGo());
  check(await until(() => !window.__dustin.input.letGo, null, 5000) && (await E(() => window.__dustin.mode)) === 'play', 'and when it does, the game plays on: a lock let go on purpose is not a lock lost', await E(() => window.__dustin.mode));
  check(await until(() => !!document.pointerLockElement && window.__dustin.input.locked, null, 5000), 'and it takes the lock back');
  check(await E(() => { const i = window.__dustin.input; return !i.lookHint && !i._attempt && !document.querySelector('#prompt .look'); }), 'a lock taken back needs no hint (#180)');
  // a lock the browser takes away by itself (Escape, another window) still pauses
  await E(() => document.exitPointerLock());
  check(await until(() => window.__dustin.mode === 'paused', null, 5000), 'a lock lost in play still pauses the game');
  await page.click('#btn-resume');
  check(await until(() => window.__dustin.mode === 'play' && !!document.pointerLockElement, null, 5000), 'and Resume takes it up again, with the lock');
  const kyle = await E(() => { const g = window.__dustin; return (g.office.lineFor(g.npcs.find((n) => n.id === 'kyle')) || {}).t || null; });
  check(kyle === 'Dustin! Are we deprecated? Is that good?' && !(await office()).archived, 'and Kyle\'s next line is about it', kyle);
  // Reply: it closes, and nobody archives anything
  await fresh();
  await calm();
  check(await mailUp(), 'and again');
  await page.keyboard.press('Digit1');
  check(await until(() => { const l = window.__dustin.office.last; return !!l && l.id === 'build' && l.pick === 'reply'; }, null, 5000), 'Reply');
  const replied = await E(() => document.getElementById('toasts') ? document.getElementById('toasts').textContent : '');
  o = await office();
  check(o.imp === 'replied' && !o.archived && /The build server does not read replies\./.test(replied), '"Dustin replied to the build server. The build server does not read replies." It closes', JSON.stringify(o));
  // Fwd: to Other Dustin: the same as its fuse, at once
  await fresh();
  await calm();
  check(await mailUp(), 'and once more');
  await page.keyboard.press('Digit2');
  await until(() => window.__dustin.mode === 'play' && window.__dustin.story.get('imp:build') === 'open', null, 5000);
  const fwd = await E(() => { const g = window.__dustin, od = g.outbox.listed().find((x) => x.id === 'od'); if (od) g.outbox.send(od); return !!od; });
  o = await office();
  check(fwd && o.imp === 'fwd' && o.archived && !(await E(() => window.__dustin.story.get('odYesQ'))), 'forwarded to Other Dustin, he says YES to it at once', JSON.stringify(o));

  // HR: the first presentation after stage 3 has the slide, on a first visit, before the slide that says there is a quiz
  await calm();
  await E(() => { const g = window.__dustin; g.wanted.len = 8; g.save.hr.today = 0; g.wanted.begin(); });
  const hr = await E(() => { const s = window.__dustin.wanted.scene; return { v: s.v, titles: s.deck.map((x) => x.title).join(' | '), quizzes: s.deck.filter((x) => x.quiz).map((x) => x.title).join(' | ') }; });
  check(hr.v === 0 && /EXISTENTIAL CONCERNS \| QUIZ \| THANK YOU$/.test(hr.titles) && hr.quizzes === 'EXISTENTIAL CONCERNS', 'the first presentation after stage 3 has HR\'s new slide, on a first visit, before the quiz slide; and its quiz is the visit\'s one', JSON.stringify(hr));
  check(await until(() => { const g = window.__dustin, s = g.wanted.scene; if (g.rage > 50) g.rage = 20; return !s || !!s.quiz; }, null, 60000), 'the presentation reaches its quiz');
  const ex = await E(() => { const g = window.__dustin, s = g.wanted.scene, d = g.ui._dlg || {}; return s && s.quiz ? { slide: s.deck[s.slide].title, say: s.deck[s.slide].say, q: s.quiz.q.q, right: s.quiz.q.right, opts: (d.options || []).map((x) => x.label) } : null; });
  check(!!ex && ex.slide === 'EXISTENTIAL CONCERNS' && ex.say === 'Simulation or not, the dress code applies.' && ex.q === 'You suspect reality is a simulation. Do you:' && ex.opts.join(' | ') === 'Tell the cast | Tell the dogs | Fill in form EX-1', 'it is asked on that slide: "You suspect reality is a simulation. Do you:"', JSON.stringify(ex));
  await shot('34-theory-hr-slide');
  await page.keyboard.press('Digit3');
  check(await until(() => { const s = window.__dustin.wanted.scene; return !s || s.right === 1; }, null, 5000) && !!ex && ex.right === 2, 'and 3, form EX-1, is the right answer');
  check(await until(() => { const g = window.__dustin; if (g.rage > 50) g.rage = 20; return !g.wanted.busy; }, null, 120000), 'the presentation ends');
  const later = [...(await decks(1, 40)), ...(await decks(2, 40))], firsts = await decks(0, 10);
  check(firsts.every((d) => d.e < 0) && later.some((d) => d.e >= 0) && later.some((d) => d.e < 0), 'after that it is one of the later-visit slides, by chance', JSON.stringify({ firsts: firsts.filter((d) => d.e >= 0).length, later: later.filter((d) => d.e >= 0).length, of: later.length }));
  check(later.every((d) => !d.elsewhere && (d.e < 0 || d.on === 'You suspect reality is a simulation. Do you:')) && later.every((d) => d.quizzes === 2), 'wherever it comes, its quiz is on it and on no other slide, and the visit has no extra quiz', JSON.stringify(later.filter((d) => d.e >= 0).slice(0, 3)));

  // "Re: the universe", to Marge, answered: the meeting has an eighth item
  await calm();
  await desk();
  const sent = await E(() => { const g = window.__dustin, x = g.outbox.listed().find((x) => x.id === 'universe'); if (x) g.outbox.send(x); g.outbox.deliver(); return { ok: !!x, again: g.outbox.listed().some((x) => x.id === 'universe') }; });
  check(sent.ok && !sent.again, '"Re: the universe" is sent, once a day', JSON.stringify(sent));
  check(await mailUp(), 'Marge\'s reply comes up');
  const marge = await E(() => { const d = window.__dustin.ui._dlg || {}; return { who: d.who, text: d.text }; });
  check(marge.who === 'From: Marge' && /Logged\. Please bring it to the production meeting as an agenda item\./.test(marge.text), 'Marge: "Logged. Please bring it to the production meeting as an agenda item."', JSON.stringify(marge));
  await page.keyboard.press('Digit1');
  check(await until(() => window.__dustin.story.get('universe') === 'answered', null, 5000), 'answered');
  // the meeting by email: eight emails, and the eighth gives back
  await until(() => window.__dustin.mode === 'play', null, 5000);
  await E(() => { const g = window.__dustin, x = g.outbox.listed().find((x) => x.id === 'meet'); g.outbox.send(x); g.outbox.deliver(); });
  let pg = null;
  for (let i = 0; i < 8; i++) {
    await E(() => { window.__dustin.rage = 40; });
    await page.keyboard.press('KeyE');
    await until((i) => { const l = window.__dustin.office.last; return !!l && l.pick === 'page' && l.page === i + 1; }, i, 5000);
    pg = await E(() => window.__dustin.office.last);
  }
  const mm = await E(() => window.__dustin.story.get('meetMail'));
  check(!!pg && pg.page === 8 && pg.of === 8 && pg.done && pg.rose < 0 && mm === 'read', 'a meeting read as email is eight emails, and the eighth gives patience back', JSON.stringify({ pg, mm }));
  // and the real one: eight items, and the eighth costs him nothing
  await calm();
  await E(() => { window.__dustin.story.set('agenda', 'skipped'); window.__set8 = 0; });
  await tp(-15.7, 0.2, 4.3, 0, -0.4);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.meeting, null, 5000), 'the production meeting');
  // (the meter held down through the seven, which are not what this is about; from the eighth it is left alone)
  await until(() => { const g = window.__dustin, m = g.meeting; if (!m) return true; if (m.u === 0 && m.i < 7) g.rage = 0; else if (!window.__set8 && m.u === 0) { g.rage = 40; window.__set8 = 1; } return false; }, null, 300000);
  const met = await E(() => ({ met: window.__dustin.met, rage: Math.round(window.__dustin.rage) }));
  check(!!met.met && met.met.sat && met.met.items === 8 && met.met.said === 7, 'the meeting has eight items', JSON.stringify(met));
  check(!!met.met.eighth && met.met.eighth.rose === 0 && met.met.eighth.back === 10 && met.rage < 40, 'and the eighth, the universe, costs him nothing and gives 10 back', JSON.stringify(met));
  await page.context().close();
  return theoryOnStage(browser);
}

// THE THEORY on the stage, on a first day of its own: the stage-3 evidence (src/game/rebill.js, page 95), cue 17
// (src/game/show.js) on the three kinds of night, and the ghost light's venue (src/game/theory.js). Every wait is on
// game state: the show's clock, its cues, the Narrator's step.
async function theoryOnStage(browser) {
  const page = await open(browser);
  const k = kit(page), { shot, E, until, gsleep, calm, tp, walkUntil } = k;
  await begin(page, k);

  section('the theory on stage');
  const evs = () => E(() => (window.__dustin.save.story.theory.evidence || []).join(' '));
  await calm();
  // open, with four pieces: stage 3
  await E(() => { const g = window.__dustin, s = g.save.story.theory; g.evidence.seed('poem'); s.evidence = ['doors', 'mirror', 'hills', 'dogs']; g.evidence.restage(true); });
  check(await E(() => window.__dustin.save.story.theory.stage === 3 && window.__dustin.evidence.thin()), 'the theory is open at stage 3');
  // Kyle, the first time he comes through a wall while it is open
  // (the theory's own line, asked of evidence.lineFor: a line of his from another storyline may come first in the chain)
  const wall = await E(() => { const g = window.__dustin; g.hooks.kylePop(); const k = g.npcs.find((n) => n.id === 'kyle'); return [(g.evidence.lineFor(k) || {}).t || '', (g.evidence.lineFor(k) || {}).t || '']; });
  check(wall[0] === "Did you see that? I didn't." && wall[1] !== wall[0], 'Kyle, through a wall: "Did you see that? I didn\'t.", once', JSON.stringify(wall));
  // the marquee: into the theatre, and out again
  const bill = () => E(() => { const g = window.__dustin; return { star: g.bill.star, diva: g.diva.name, sign: g.casino.lines.join(' / '), job: g.hooks.taskList().map((t) => t.text).join(' | ') }; });
  const before = await bill();
  await tp(1.4, 0.2, -28.6, Math.PI, 0);
  await gsleep(0.5);
  check(!/marquee/.test(await evs()) && (await bill()).star === before.star, 'inside the theatre nothing has changed yet', JSON.stringify(await bill()));
  await tp(0, 0.2, 25.5, Math.PI, 0.25);
  check(await until(() => (window.__dustin.save.story.theory.evidence || []).includes('marquee'), null, 10000), 'out again, and the marquee is evidence');
  const after = await bill();
  const surname = (n) => n.split(' ').pop();
  check(after.star !== before.star && after.diva === after.star && after.sign.includes(after.star.toUpperCase()) && !after.sign.includes(before.star.toUpperCase()), 'the headliner on the marquee is somebody else, and so is she', JSON.stringify([before, after]));
  check(!after.job.includes(surname(before.star)) || !before.job.includes(surname(before.star)) || after.job.includes(surname(after.star)), 'and the job on the list says so too', after.job);
  const mline = await E(() => window.__dustin.evidence.line('marquee'));
  check(mline === `She was ${before.star} when I went in. She is ${after.star} now. Nobody finds this interesting.`, 'the notebook has both her names', mline);
  await shot('33-theory-marquee');
  // in and out once more: once a day
  await tp(1.4, 0.2, -28.6, Math.PI, 0);
  await gsleep(0.4);
  await tp(0, 0.2, 25.5, Math.PI, 0);
  await gsleep(0.4);
  check((await bill()).star === after.star, 'and it changes once a day', (await bill()).star);
  // page 95, after the report's last page
  const thanks0 = await E(() => window.__dustin.story.thanks().join());
  await E(() => { const g = window.__dustin; g.story.set('report', 'good'); g.threads.useFixture({ id: 'report' }); });
  check(await until(() => (window.__dustin.save.story.theory.evidence || []).includes('page95'), null, 15000), 'reading Marge\'s report to the end, there is a page 95, and it is evidence');
  const p95 = await E(() => ({ line: window.__dustin.evidence.line('page95'), report: window.__dustin.story.get('report'), thanks: window.__dustin.story.thanks().join(), toasts: document.getElementById('toasts') ? document.getElementById('toasts').textContent : '' }));
  check(p95.line === "Marge's report has a page 95. There has never been a page 95." && p95.report === 'good' && p95.thanks === thanks0, 'it changes nothing about the report or Marge\'s thank-you', JSON.stringify(p95));
  // a meltdown: from stage 3 he can wake under the stage
  await calm();
  check(await until(() => { const g = window.__dustin; g.wakeAt = 7; if (g.meltdown <= 0) g.rage = 100; return g.meltdown > 0; }, null, 10000) && await until(() => window.__dustin.meltdown <= 0 && window.__dustin.mode === 'play', null, 60000), 'a meltdown');
  const under = await E(() => { const g = window.__dustin, p = g.player.pos; return { y: +p.y.toFixed(2), x: +p.x.toFixed(1), z: +p.z.toFixed(1), card: document.getElementById('wake').textContent }; });
  check(under.y < -1 && under.x > -12 && under.x < -8.7 && under.z > -16.6 && under.z < -13.4 && /under the stage\. In the dark\. A monitor beside him says NO SIGNAL\./.test(under.card), 'he wakes under the stage, in the dark, by a monitor that says NO SIGNAL', JSON.stringify(under));
  await gsleep(1.6);
  await shot('34-under-the-stage');
  // and it is not a trap: the ladder goes up through the wing
  await tp(-11.0, -1.9, -15, Math.PI / 2, 0);
  check(await walkUntil(['KeyW'], () => window.__dustin.player.pos.y > 0.9, 30000), 'the ladder takes him up to the stage', await k.pos());
  // and the bar's line, a little thinner
  await calm();
  check(await until(() => { const g = window.__dustin; g.wakeAt = 6; if (g.meltdown <= 0) g.rage = 100; return g.meltdown > 0; }, null, 10000) && await until(() => window.__dustin.meltdown <= 0 && window.__dustin.mode === 'play', null, 60000), 'another, at the bar');
  check(/Lou says he was only gone a frame\./.test(await E(() => document.getElementById('wake').textContent)), 'Lou says he was only gone a frame', await E(() => document.getElementById('wake').textContent));

  // cue 17, on the Narrator's night: the theory presented today (landfill), and no Narrator for it yet
  await calm();
  await E(() => { const t = window.__dustin.save.story.theory; t.end = 'landfill'; t.ended = ['landfill']; delete t.narrated; });
  check(await E(() => window.__dustin.narrator.due()), 'the Narrator is due tonight');
  // every frame of it, on the show's clock: the sixteenth, cue 17's standby and its light, the wireframe second,
  // and what the picture comes back to; and in the Narrator's scene, the mannequins
  const watch = () => E(() => {
    const g = window.__dustin, s = g.show, n = g.narrator, fade = document.getElementById('fade');
    const w = (window.__c17 = { black: null, standby: false, red: false, label: '', wire: 0, wireFrom: null, wireTo: null, hud: true, back: null, lastShow: null, nar: null, dollsTo: 0, actorsHid: true });
    const f = () => {
      if (s.on) {
        // GO on every one of the sixteen, on green
        if (s.cur && s.cur.state === 'open') s.resolve(s.cur, 'on');
        const sixteen = s.cues[s.cues.length - 1];
        if (sixteen.state !== 'wait' && sixteen.state !== 'standby' && !w.black) w.black = { pools: s.pools.map((p) => p.material.color.getHex()), fade: fade.style.opacity, c17: !!s.c17 };
        const x = s.c17;
        if (x && x.state === 'standby') { w.standby = true; w.red = w.red || s.light === 'red'; w.label = s.label; }
        if (g.gfx.fx.wire > 0) { w.wire = g.gfx.fx.wire; if (w.wireFrom == null) w.wireFrom = s.t; w.wireTo = s.t; w.hud = w.hud && !document.getElementById('hud').hidden; }
        if (w.wireTo != null && !g.gfx.fx.wire) {
          const h = n.host && n.host.group, dolls = (s.dolls || []).filter((d) => d.group.visible).length;
          w.lastShow = { grey: +g.gfx.fx.grey.toFixed(3), tv: g.gfx.fx.tv, fade: fade.style.opacity, dolls, actors: s.cast().filter((q) => q.group.visible).length, host: !!h && h.visible, at: h ? [+h.position.x.toFixed(1), +h.position.y.toFixed(1), +h.position.z.toFixed(1)] : null, pools: s.pools.map((p) => p.material.color.getHex()) };
          if (!w.back) w.back = w.lastShow;
        }
      }
      if (n.on) {
        const h = n.host.group.position;
        if (n.step === 'bows' && !w.nar) w.nar = { grey: +g.gfx.fx.grey.toFixed(3), tv: g.gfx.fx.tv, host: n.host.group.visible, at: [+h.x.toFixed(1), +h.y.toFixed(1), +h.z.toFixed(1)], cam: g.gfx.camera.position.z };
        if (n.step !== 'black') { const d = (s.dolls || []).filter((x) => x.group.visible).length; w.dollsTo = d; w.actorsHid = w.actorsHid && s.cast().every((q) => !q.group.visible); }
        w.walked = Math.max(w.walked || 0, n.walk && n.walk.down != null ? n.walk.down : 0);
      }
      if (s.on || n.on || g.mode === 'show') requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await E(() => window.__dustin.hooks.callPlaces());
  check(await until(() => window.__dustin.mode === 'show', null, 8000), 'places: the show');
  await E(() => { const s = window.__dustin.show; s.window = 30; s.pace = 4; });
  await watch();
  check(await until(() => !!window.__dustin.show.c17 && window.__dustin.show.c17.state === 'open', null, 240000), 'after the sixteenth, Marge calls a seventeenth, and its light goes green', await E(() => JSON.stringify(window.__c17)));
  let c = await E(() => window.__c17);
  check(c.black && c.black.c17 && c.black.pools.every((h) => h === 0) && Number(c.black.fade) >= 0.9, 'the sixteenth gives the blackout and holds it, though the Narrator is due', JSON.stringify(c.black));
  check(c.standby && c.red && /Cue 17/.test(c.label), 'cue 17 goes to standby in the dark, with the cue light red', JSON.stringify([c.standby, c.red, c.label]));
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.mode === 'narrator', null, 60000), 'GO on it, and after it the Narrator', await E(() => window.__dustin.mode));
  c = await E(() => window.__c17);
  const span = c.wireTo - c.wireFrom;
  check(c.wire === 1 && span > 0.6 && span < 1.3 && c.hud, 'on GO the stage is drawn in its lines for a second, with the HUD still up', JSON.stringify([c.wire, span, c.hud]));
  check(c.back && c.back.pools.some((h) => h) && Number(c.back.fade) === 0, 'and it comes back on the bows, lit', JSON.stringify(c.back));
  const L = c.lastShow;
  check(L.grey > 0 && L.grey < 0.35 && L.tv === 0, 'a little of the colour has gone before his scene starts, no more than a hint, and the frame has not begun to close', JSON.stringify(L));
  check(L.dolls === 4 && L.actors === 0, 'the four on stage are mannequins', JSON.stringify(L));
  check(L.host && L.at[0] > -8.5 && L.at[0] < 8.5 && L.at[2] > -14.4 && L.at[2] < -12 && L.at[1] > 0.9, 'and the Narrator is already standing among them, upstage', JSON.stringify(L.at));
  check(await until(() => !!window.__c17.nar, null, 10000), 'the Narrator\'s scene begins');
  c = await E(() => window.__c17);
  check(c.nar.host && c.nar.cam < -15 && c.nar.grey >= L.grey - 0.01 && c.nar.grey < 0.35 && c.nar.tv < 0.05, 'he is on the stage before the camera leaves Dustin, and the hint holds', JSON.stringify(c.nar));
  const res = await E(() => ({ ...window.__dustin.showResult }));
  check(res.total === 16 && res.on === 16 && res.c17 === 'on' && !!(await E(() => window.__dustin.save.achievements.go)), 'and the show still counts sixteen: sixteen of sixteen is Go., and cue 17 ran clean', JSON.stringify({ ...res, wrong: undefined }));
  await gsleep(0.5);
  await shot('35-cue17-bows');
  await E(() => { window.__dustin.narrator.pace = 6; });
  check(await until(() => (window.__c17.walked || 0) >= 1, null, 120000), 'he turns and walks down, between them');
  check(await until(() => window.__dustin.mode === 'ending', null, 180000), 'then black, and the ending cards');
  c = await E(() => window.__c17);
  const back = await E(() => { const s = window.__dustin.show; return { dolls: (s.dolls || []).filter((d) => d.group.visible).length, actors: s.cast().filter((q) => q.group.visible).length, grey: window.__dustin.gfx.fx.grey }; });
  check(c.dollsTo === 4 && c.actorsHid && back.dolls === 0 && back.actors === 4 && back.grey === 0, 'the mannequins stay mannequins to the end of his scene, and are the actors again after it', JSON.stringify([c.dollsTo, c.actorsHid, back]));
  const cards = async () => {
    for (let i = 0; i < 20 && !(await E(() => !document.getElementById('btn-ending').hidden)); i++) {
      const n = await E(() => window.__dustin.endingCard);
      await sleep(450);
      await page.keyboard.press('Space');
      await page.waitForFunction((n) => window.__dustin.endingCard > n || !document.getElementById('btn-ending').hidden, n, { timeout: 8000 }).catch(() => {});
    }
    await page.click('#btn-ending');
  };
  await cards();
  check(await until(() => window.__dustin.mode === 'play', null, 20000), 'the next morning');
  check(await E(() => window.__dustin.bill.star) === before.star, 'and the marquee has the bill the day began with', await E(() => window.__dustin.bill.star));

  // the same ending again: no Narrator. Cue 17 runs itself, and it is black again after it
  await calm();
  await E(() => { window.__dustin.save.story.theory.end = 'landfill'; });
  check(!(await E(() => window.__dustin.narrator.due())), 'an ending that has had its Narrator');
  await E(() => window.__dustin.hooks.callPlaces());
  await until(() => !!window.__dustin.ui._dlg, null, 5000);
  await E(() => window.__dustin.ui.dialogPick(0)); // run the show
  check(await until(() => window.__dustin.mode === 'show', null, 8000), 'places: the show again');
  await E(() => { const s = window.__dustin.show; s.window = 30; s.pace = 4; });
  await watch();
  check(await until(() => !!window.__dustin.show.c17 && window.__dustin.show.c17.state === 'open', null, 240000), 'cue 17 again');
  await E(() => { window.__dustin.show.window = 0.5; }); // nobody presses it
  check(await until(() => window.__dustin.mode === 'ending', null, 120000), 'it runs itself, and the show ends');
  c = await E(() => window.__c17);
  check(c.wire === 1 && c.back && Number(c.back.fade) >= 0.9 && c.back.dolls === 0 && c.back.actors === 4 && c.back.grey === 0 && !c.back.host, 'black again after the wireframe: no mannequins, no colour gone, nobody waiting', JSON.stringify(c.back));
  check((await E(() => window.__dustin.showResult.c17)) === 'late', 'it ran late');
  await cards();
  check(await until(() => window.__dustin.mode === 'report', null, 10000), 'Marge\'s report, as usual');
  const rep1 = await E(() => window.__dustin.report.lines.map((l) => l.text).join(' | '));
  check(/Cue 17: not a cue\. Ran late\. It is in the report\./.test(rep1) && /16 cues/.test(rep1), 'and it has cue 17\'s line, with the count still sixteen', rep1);
  await E(() => { window.__dustin.report.pace = 8; });
  check(await until(() => window.__dustin.mode === 'play', null, 120000), 'the next morning');

  // with the show skipped: no cue 17, and the report does not mention one
  await calm();
  await E(() => { window.__dustin.save.story.theory.end = 'landfill'; });
  await E(() => window.__dustin.hooks.callPlaces());
  await until(() => !!window.__dustin.ui._dlg, null, 5000);
  await E(() => window.__dustin.ui.dialogPick(1)); // straight to the bows
  check(await until(() => window.__dustin.mode === 'ending', null, 20000) && !(await E(() => window.__dustin.show.on)), 'straight to the bows: no show, so no cue 17', await k.mode());
  await cards();
  check(await until(() => window.__dustin.mode === 'report', null, 10000), 'and the report');
  const rep2 = await E(() => window.__dustin.report.lines.map((l) => l.text).join(' | '));
  check(!/Cue 17/.test(rep2), 'with nothing about a cue 17', rep2);
  await E(() => { window.__dustin.report.pace = 8; });
  check(await until(() => window.__dustin.mode === 'play', null, 120000), 'another morning');

  // another day, at stage 4: the ghost light, on its mark
  await calm();
  await E(() => {
    const g = window.__dustin, s = g.save.story.theory;
    s.evidence = ['doors', 'mirror', 'hills', 'dogs', 'marquee', 'page95'];
    g.evidence.restage(true);
    g.flags.ghostLit = true;
    const gl = g.props.list.find((x) => x.id === 'ghostlight');
    gl.body.setTranslation({ x: 0, y: 1.6, z: -12 }, true);
    gl.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    gl.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    gl.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  });
  await gsleep(1);
  check(await E(() => window.__dustin.save.story.theory.stage === 4 && window.__dustin.theory.ghostReady()), 'stage 4, with the ghost light on its mark: it can be told');
  // (the stage to himself, so that nobody is under the crosshair but the lamp)
  await E(() => { const g = window.__dustin; for (const n of g.npcs) if (!n.def.statue && n.pos.x > -12 && n.pos.x < 12 && n.pos.z > -20 && n.pos.z < -6.5) { n.pos.set(-30 + Math.random() * 4, 0.05, 30); n.target = { x: n.pos.x, z: n.pos.z }; n.release(60); } });
  await tp(0, 1.2, -9.6, 0, -0.25);
  await gsleep(0.4);
  const gprompt = await E(() => document.querySelector('#prompt').textContent);
  check(/I need to present something\./.test(gprompt), 'E on it: "I need to present something."', gprompt);
  await E(() => { window.__dustin.rage = 10; });
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.mode === 'theory' && window.__dustin.theory.venue === 'ghost', null, 10000), 'and he presents it to the ghost light', await k.mode());
  await E(() => {
    const g = window.__dustin;
    const w = (window.__gl = { rage: 0, lines: [], subs: [], third: false, cam: 0 });
    const f = () => {
      if (!g.theory.on) return;
      w.rage = Math.max(w.rage, g.rage);
      w.third = w.third || g.player.third;
      const sub = document.getElementById('subs').textContent;
      if (!w.subs.includes(sub)) w.subs.push(sub);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  check(await until(() => /cosmic landfill/.test(document.getElementById('subs').textContent), null, 120000), 'the quote, to "the cosmic landfill"');
  await gsleep(0.3);
  await shot('36-theory-ghost-light');
  await E(() => { window.__dustin.theory.pace = 3; });
  check(await until(() => window.__dustin.mode === 'play' && !window.__dustin.theory.on, null, 120000), 'and the scene ends');
  const gl = await E(() => window.__gl);
  const said = gl.subs.join(' ');
  check(!(await E(() => !!window.__dustin.ui._dlg)) && /Ghost Light: A world built by people\. Lit for two hours\. Struck at nine\./.test(said) && /Ghost Light: It was still worth doing\./.test(said), 'there is no choice: the light answers', said);
  check(gl.rage >= 85 && gl.rage < 99.5 && !gl.third, 'it cost him the same patience, in his own eyes, and nothing melted down', JSON.stringify(gl));
  const struck = await E(() => { const g = window.__dustin, s = g.save.story.theory; return { end: s.end, rage: g.rage, ach: !!g.save.achievements.struck, cards: g.hooks.endingLines('good').join(' | '), lines: g.evidence.lines(), board: g.theory.where, sheet: g.theory.dressed }; });
  check(struck.end === 'struck' && struck.ach && struck.rage === 0, 'theory.end is "struck", with The Set Remembers, and the meter is empty', JSON.stringify({ ...struck, cards: undefined }));
  check(/The ghost light heard the whole theory\. Then it said:/.test(struck.cards) && /It was still worth doing\.'/.test(struck.cards), 'its ending card', struck.cards);
  check(struck.lines[struck.lines.length - 1] === 'Conclusion: it is a theatre.' && /struck/.test(struck.sheet) && struck.board === 'office', 'the notebook\'s conclusion, and the board\'s sheet, in his office', JSON.stringify(struck));
  check(!(await E(() => window.__dustin.hooks.theory.ready())), 'and Lou cannot be asked today');
  // the Narrator's last paragraph that night
  const nl = await E(() => { const g = window.__dustin; g.hooks.theory.narrator('struck'); return g.narrator.lines; });
  check(nl.includes('Every set is a world somebody built and somebody strikes. This one was well lit.') && !nl.some((l) => /Our Dustin believes|since load-in/.test(l)), 'the Narrator\'s paragraph that night is the set\'s', nl.join(' | '));
  await E(() => window.__dustin.narrator.finish(true));
  await page.context().close();
}

// --parallel: a process for each group, all at once. Each writes its own log beside the screenshots; a
// group that fails has its log printed in full, and the run fails if any group does.
async function besideEachOther(names) {
  const { spawn } = require('child_process');
  const done = await Promise.all(names.map((name) => new Promise((res) => {
    const log = path.join(out, `smoke-${name}.log`), fd = fs.openSync(log, 'w');
    spawn(process.execPath, [__filename, out, `--only=${name}`, ...(RETRY ? ['--retry'] : [])], { stdio: ['ignore', fd, fd] }).on('exit', (code) => {
      fs.closeSync(fd);
      console.log(`${code ? 'FAIL' : 'ok  '} ${name}  (+${Math.round((Date.now() - T0) / 1000)} s)  ${log}`);
      res({ name, code, log });
    });
  })));
  const failed = done.filter((d) => d.code);
  for (const d of failed) console.log(`\n===== ${d.name} =====\n` + fs.readFileSync(d.log, 'utf8'));
  console.log(failed.length ? `\n${failed.length} of ${done.length} groups FAILED: ${failed.map((d) => d.name).join(', ')}` : `\nall ${done.length} groups passed  (${Math.round((Date.now() - T0) / 1000)} s)`);
  process.exit(failed.length ? 1 : 0);
}

// --retry: each group in a process of its own, and a group that fails is run once more, from the start, on a
// fresh page. If the second attempt passes, the run passes, and says so where it will be seen: a line at the
// end, and on GitHub a warning on the job and a paragraph in its summary, with the checks that failed the first
// time. A check that fails some of the time is a bug, in the check or in the game, and still has to be found:
// the second attempt keeps one from holding up a change that did not cause it. Nothing is retried inside a run.
async function withASecondAttempt(names) {
  const { spawn } = require('child_process');
  const attempt = (name, dir) => new Promise((res) => {
    let text = '';
    const child = spawn(process.execPath, [__filename, dir, FAST ? '--fast' : SECTION ? `--section=${SECTION}` : `--only=${name}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { text += d; process.stdout.write(d); });
    child.on('exit', (code) => res({ code, text }));
  });
  const second = [], failed = [];
  for (const name of names) {
    const a = await attempt(name, out);
    if (!a.code) continue;
    const why = a.text.split('\n').filter((l) => l.startsWith('  FAIL ')).map((l) => l.slice(7).replace(/  \[.*$/, ''));
    if (!why.length) why.push(`it stopped before the end (exit ${a.code})`);
    console.log(`\n===== ${name} failed: a second attempt, from the start =====\n`);
    const b = await attempt(name, path.join(out, 'second-attempt'));
    (b.code ? failed : second).push({ name, why });
  }
  console.log('');
  for (const r of second) {
    const title = `smoke: ${r.name} passed on a second attempt`, text = `The first attempt failed ${r.why.length} check${r.why.length > 1 ? 's' : ''}: ${r.why.join('; ')}. A check that fails some of the time is a bug in the check or in the game.`;
    console.log(`NOTE ${title}. ${text}`);
    if (process.env.GITHUB_ACTIONS) console.log(`::warning title=${title}::${text.replace(/%/g, '%25').replace(/\r?\n/g, ' ')}`);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${title}\n\nThe first attempt failed:\n\n${r.why.map((w) => '- ' + w).join('\n')}\n\nIts log is above the second attempt's in this job, and its screenshots are in the job's artifact. A check that fails some of the time is a bug in the check or in the game.\n\n`);
  }
  if (second.length && process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'second_attempt=true\n');
  console.log(failed.length ? `FAILED twice: ${failed.map((r) => r.name).join(', ')}` : `all groups passed${second.length ? `, ${second.map((r) => r.name).join(', ')} on a second attempt` : ''}  (${Math.round((Date.now() - T0) / 1000)} s)`);
  process.exit(failed.length ? 1 : 0);
}

const GROUPS = { first, house, ending, others, strays: straysAndRaulk };
// Where a group can begin besides its first section: a function that carries on the group from a section that
// sets up the day it wants itself, so --section can leave out everything before it.
const PARTS = { first: [textSize, achievementCount, keyboardLook, comfort, audioSettings], house: [housePreReads], strays: [eraseSave], others: [screenReaders, presentation, theoryThread, theoryOffice, theoryOnStage] };
// --section="<name>": the sections are the section('...') calls in this file, in the order they are written, each
// belonging to the group whose function (or part, above) it is written in. The run starts from the nearest place
// at or before the named section where its group can begin, and stops after it.
function sectionPlan(name) {
  const owner = {};
  for (const [g, run] of Object.entries(GROUPS)) owner[run.name] = { g, start: true };
  for (const [g, fns] of Object.entries(PARTS)) for (const fn of fns) owner[fn.name] = { g, start: true };
  const sections = [];
  let fn = null;
  for (const l of fs.readFileSync(__filename, 'utf8').split('\n')) {
    const f = l.match(/^async function (\w+)\(/);
    if (f) fn = owner[f[1]] ? { ...owner[f[1]] } : null;
    const m = fn && l.match(/^  section\('([^']+)'\);/);
    if (m) { sections.push({ name: m[1], group: fn.g, start: fn.start }); fn.start = false; }
  }
  const hit = sections.find((x) => x.name === name);
  if (!hit) {
    console.error(`no such section: "${name}". There are:`);
    for (const g of Object.keys(GROUPS)) console.error(`  ${g}: ${sections.filter((x) => x.group === g).map((x) => x.name).join(', ')}`);
    process.exit(2);
  }
  const mine = sections.filter((x) => x.group === hit.group), at = mine.indexOf(hit);
  const start = mine.slice(0, at + 1).filter((x) => x.start).pop();
  return { group: hit.group, target: name, start: start.name, order: mine.map((x) => x.name), before: at - mine.indexOf(start), reached: false };
}

(async () => {
  const unknown = ONLY.filter((g) => !GROUPS[g]);
  if (unknown.length) { console.error(`no such group: ${unknown.join(', ')} (there are: ${Object.keys(GROUPS).join(', ')})`); process.exit(2); }
  if (SECTION) {
    if (FAST || PARALLEL || ONLY.length) { console.error('--section picks its own group: leave out --fast, --parallel and --only'); process.exit(2); }
    plan = sectionPlan(SECTION);
  }
  fs.mkdirSync(out, { recursive: true });
  if (PARALLEL) return besideEachOther(ONLY.length ? ONLY : Object.keys(GROUPS));
  if (RETRY) return withASecondAttempt(FAST ? ['first'] : plan ? [plan.group] : ONLY.length ? ONLY : Object.keys(GROUPS));
  // Full Chromium, not the headless shell: on macOS the shell refuses the pointer lock, and the lock check below needs it held.
  const browser = await chromium.launch({ args: ARGS, channel: 'chromium' });
  if (FAST) console.log('(--fast: the first group only, as far as the HR file)');
  if (plan) {
    console.log(!plan.before
      ? `(--section="${plan.target}": the ${plan.group} group, starting at this section, and stopping after it)`
      : `(--section="${plan.target}" cannot start on its own yet: the ${plan.group} group runs from "${plan.start}", ${plan.before > 1 ? `the ${plan.before} sections` : 'the section'} before it setting up what it needs, and stops after it)`);
  }
  for (const [name, run] of Object.entries(GROUPS)) {
    if (plan ? name !== plan.group : FAST ? name !== 'first' : ONLY.length && !ONLY.includes(name)) continue;
    try { await run(browser); } catch (e) { if (e !== STOP) throw e; }
  }
  await finish(browser);
})().catch((e) => { console.error(e); process.exit(2); });
