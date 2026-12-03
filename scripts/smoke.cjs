// End-to-end check of the built single-file game in headless Chromium.
//   npm run build && npm run smoke [outDir]
// Drives the real page (keyboard, touch and a debug handle), asserts on game
// state, saves screenshots, and exits non-zero on any failure or page error.
// Software WebGL is slow, and the game slows down below 20 fps rather than
// skipping time, so every wait here is on game state, never on the clock.
const path = require('path');
const fs = require('fs');
const { chromium, devices } = require('playwright');

const out = path.resolve(process.argv[2] || 'shots');
const file = 'file://' + path.resolve(__dirname, '..', 'dist', 'index.html');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const errors = [];
const check = (ok, msg, extra = '') => {
  console.log((ok ? '  ok   ' : '  FAIL ') + msg + (extra !== '' ? '  [' + extra + ']' : ''));
  if (!ok) fails.push(msg);
};
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

async function open(browser, opts = {}, settings = { llmMode: 'off' }) {
  const ctx = await browser.newContext(opts.device || { viewport: { width: 800, height: 500 }, deviceScaleFactor: Number(process.env.DSF || 1) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.addInitScript((s) => {
    try { if (!localStorage.getItem('__seeded')) { localStorage.setItem('dustinsim.settings.v1', JSON.stringify(s)); localStorage.setItem('__seeded', '1'); } } catch {}
  }, settings);
  if (opts.route) await opts.route(page);
  await page.goto(file);
  await page.waitForSelector('#screen-title:not([hidden])', { timeout: 60000 });
  return page;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ARGS });
  const page = await open(browser);
  const shot = (name) => page.screenshot({ path: path.join(out, name + '.png') });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const until = (fn, arg = null, timeout = 30000) => page.waitForFunction(fn, arg, { timeout }).then(() => true).catch(() => false);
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
  const calm = () => E(() => { const g = window.__dustin; g.rage = 0; for (const n of g.npcs) n.cool = 999; });
  const tp = async (x, y, z, yaw, pitch = 0) => {
    await E(([x, y, z, yaw, pitch]) => { const g = window.__dustin; g.player.teleport(x, y, z, yaw); g.player.pitch = pitch; }, [x, y, z, yaw, pitch]);
    await gsleep(0.3);
  };
  const pos = () => E(() => { const p = window.__dustin.player.pos; return `${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)}`; });
  const mode = () => E(() => window.__dustin.mode);
  const stats = () => E(() => ({ ...window.__dustin.save.stats }));
  const task = (id) => E((id) => !!window.__dustin.save.tasks[id], id);

  console.log('boot + title');
  await sleep(600);
  await shot('01-title');
  await page.click('#btn-start');
  await until(() => window.__dustin.mode === 'play');
  check((await mode()) === 'play', 'starts in play mode');
  const fps = await E(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(Math.round(n / 2)); }; requestAnimationFrame(f); }));
  console.log(`  (headless software rendering: ${fps} fps)`);
  await gsleep(0.8);
  await shot('02-start');
  await calm();

  console.log('movement');
  check(await walkUntil(['KeyW'], () => { const p = window.__dustin.player.pos; return p.y > 0.95 && p.z > -19.5; }), 'walks from the shop up the ramp onto the stage, past Kyle', await pos());
  await shot('03-on-stage');

  await tp(-16.4, 0.2, -12.4, 0);
  let s0 = await stats();
  let ok = await walkUntil(['KeyW'], () => window.__dustin.player.pos.z < -15);
  let s1 = await stats();
  check(ok, 'walks through the office door', await pos());
  check((s1.bonks || 0) === (s0.bonks || 0) + 1, 'and bonks his head on the frame', `${s0.bonks || 0} -> ${s1.bonks || 0}`);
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
  ok = await walkUntil(['KeyW'], () => { const p = window.__dustin.player.pos; return p.y > 4.6 && p.x < 19.6; });
  check(ok && (await until(() => !!window.__dustin.save.achievements.roof, null, 5000)), 'the outside ladder leads to the roof (and the roof counts)', await pos());

  await tp(-10.4, 0.2, 0.8, Math.PI / 2);
  await walkUntil(['KeyW'], () => window.__dustin.player.pos.x < -11.05, 8000);
  await E(() => { window.__dustin.player.yaw = -Math.PI / 2; });
  check(await walkUntil(['KeyW'], () => { const p = window.__dustin.player.pos; return p.y > 5.9 && p.x > -10.4; }), 'climbs the ladder onto the catwalk', await pos());
  await E(() => { window.__dustin.player.pitch = -0.5; });
  await gsleep(0.3);
  await shot('05-catwalk');

  await page.keyboard.press('KeyV');
  await gsleep(0.2);
  check(await E(() => window.__dustin.player.third), 'V switches to third person');
  await tp(3, 1.1, -11, 0.6, -0.15);
  await shot('06-third-person');
  await page.keyboard.press('KeyV');

  console.log('props');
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

  console.log('shove + ragdoll');
  await E(() => { const g = window.__dustin; const n = g.npcs.find((x) => x.id === 'chadwick'); n.pos.set(0, 1, -12.4); n.state = 'scripted'; });
  await tp(0, 1.1, -14.2, Math.PI);
  await gsleep(0.3);
  await page.keyboard.press('KeyF');
  check(await until(() => !!window.__dustin.npcs.find((x) => x.id === 'chadwick').rag, null, 5000), 'a shove ragdolls an NPC');
  await gsleep(0.5);
  await shot('07-shove');
  check(await until(() => !window.__dustin.npcs.find((x) => x.id === 'chadwick').rag, null, 90000), 'who eventually gets back up');

  console.log('dialogue');
  await calm();
  await E(() => { const g = window.__dustin; const n = g.npcs.find((x) => x.id === 'director'); n.pos.set(-4, 0.05, -4.6); n.state = 'scripted'; });
  await tp(-4, 0.2, -2.7, 0);
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.mode === 'dialogue', null, 5000), 'E opens the reply box');
  await gsleep(0.5);
  await shot('08-dialogue');
  const subsTop = await E(() => { const s = document.getElementById('subs').getBoundingClientRect(), d = document.getElementById('dialog').getBoundingClientRect(); return s.bottom <= d.top + 1; });
  check(subsTop, 'subtitles are not hidden behind the reply box');
  await E(() => { window.__seenDlg = window.__dustin.ui._dlg; });
  await page.keyboard.press('Digit1');
  check(await until(() => { const g = window.__dustin; return g.mode === 'play' || (g.ui._dlg && g.ui._dlg !== window.__seenDlg); }, null, 60000), 'a sarcastic reply gets a response (deflated, or doubling down)', await mode());
  if ((await mode()) === 'dialogue') {
    await E(() => { const b = document.querySelector('#dialog .leave'); if (b) b.click(); });
  }
  check(await until(() => window.__dustin.mode === 'play', null, 5000), 'walking away closes the reply box');

  console.log('diva');
  await calm();
  await E(() => { const g = window.__dustin; g.diva.pos.set(0, 0.05, 15.5); g.diva.state = 'scripted'; });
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

  console.log('minigames');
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

  console.log('fixtures, cat, rats');
  await calm();
  await tp(-18.1, 0.2, -16.6, 0, -0.4);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.save.tasks.email, null, 5000), 'checking email completes the task');
  const cat = await E(() => window.__dustin.catPos());
  await tp(cat.x, cat.y, cat.z + 1.3, 0, -0.6);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.save.tasks.cat, null, 5000), 'petting the cat completes the task');
  const r0 = await E(() => Object.keys(window.__dustin.save.rats).length);
  await tp(-19, 0.2, -29, 0);
  check(await until((n) => Object.keys(window.__dustin.save.rats).length === n + 1, r0, 5000), 'walking into a blonchmaid rat collects it');

  console.log('pause');
  await page.keyboard.press('KeyP');
  check(await until(() => window.__dustin.mode === 'paused', null, 5000), 'P pauses');
  await sleep(300);
  await shot('15-pause');
  await page.click('#btn-resume');
  check(await until(() => window.__dustin.mode === 'play', null, 5000), 'resume returns to play');

  console.log('production meeting');
  await calm();
  await tp(-15.7, 0.2, 4.3, 0, -0.4);
  await page.keyboard.press('KeyE');
  check(await until(() => !!window.__dustin.meeting, null, 5000), 'the meeting starts');
  await gsleep(4);
  await shot('16-meeting');
  await E(() => { const g = window.__dustin; g.__cool = setInterval(() => { g.rage = Math.min(g.rage, 60); }, 200); });
  await until(() => !window.__dustin.meeting, null, 300000);
  await E(() => clearInterval(window.__dustin.__cool));
  check(await task('meeting'), 'sitting through the whole meeting completes the task');

  console.log('rage + meltdown');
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

  console.log('ending');
  await E(() => { const g = window.__dustin; for (const id of ['coffee', 'wrench', 'gaff', 'ghost', 'pigeons', 'actors', 'break', 'arcade']) g.save.tasks[id] = 1; g.rage = 0; });
  await tp(10.6, 1.1, -17.2, 0, -0.2);
  await page.keyboard.press('KeyE');
  check(await until(() => window.__dustin.mode === 'ending', null, 5000), 'calling places starts the ending');
  await sleep(3500);
  await shot('20-ending');
  await page.waitForSelector('#btn-ending:not([hidden])', { timeout: 90000 });
  await page.click('#btn-ending');
  check((await until(() => window.__dustin.mode === 'play', null, 5000)) && (await E(() => window.__dustin.save.endings)) === 1, 'the ending returns to the sandbox as new game plus');
  await page.context().close();

  console.log('AI NPCs (relay mocked)');
  let calls = 0, lastBody = null;
  const page2 = await open(browser, {
    route: (pg) => pg.route('**/chat', async (route) => {
      calls++;
      lastBody = JSON.parse(route.request().postData() || '{}');
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ choices: [{ message: { content: '"Could the ladder be shorter, but reach higher?"' } }] }) });
    }),
  }, { llmMode: 'auto', llmProxy: 'https://relay.test' });
  await page2.click('#btn-start');
  await page2.waitForFunction(() => window.__dustin.npcs.some((n) => n.fresh), null, { timeout: 60000 }).catch(() => {});
  const fresh = await page2.evaluate(() => window.__dustin.npcs.filter((n) => n.fresh).map((n) => n.fresh.t || n.fresh));
  check(calls > 0 && fresh.length > 0 && !String(fresh[0]).includes('"'), 'nearby NPCs pre-fetch an improvised line', `${calls} calls, e.g. ${fresh[0]}`);
  check(lastBody && Array.isArray(lastBody.messages) && lastBody.messages[0].role === 'system' && !('model' in lastBody) && !JSON.stringify(lastBody).includes('sk-or'), 'relay requests carry messages only: no model, no key');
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
  await page2.context().close();

  console.log('phone layout');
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
  await page3.screenshot({ path: path.join(out, '22-phone-list.png') });
  await page3.evaluate(() => { window.__dustin.showTasks = false; });
  await sleep(800);
  await page3.screenshot({ path: path.join(out, '23-phone.png') });
  await page3.context().close();

  await browser.close();
  console.log('');
  console.log(errors.length ? 'PAGE ERRORS:\n' + [...new Set(errors)].join('\n') : 'no page errors');
  console.log(fails.length ? `${fails.length} FAILED:\n - ` + fails.join('\n - ') : 'all checks passed');
  process.exit(fails.length || errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
