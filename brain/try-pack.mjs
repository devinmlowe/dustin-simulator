#!/usr/bin/env node
// Plays a pack in the real game, in headless Chromium, before it is uploaded anywhere.
//
//   npm run build -- && node brain/try-pack.mjs <pack dir> [--webgpu] [--n=8]
//
// Serves the pack and a build of the game on localhost, builds the game pointed at the pack
// (VITE_NPC_BRAIN_URL), ticks the setting, waits for the brain to load, and has a few people
// say something: the lines are printed, with how long each took. Without --webgpu it runs on
// WebAssembly (?brain=wasm), which any machine can, slowly.

import { createServer } from 'node:http';
import { createReadStream, statSync, existsSync } from 'node:fs';
import { join, resolve, extname, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const pack = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || 'brain/out/pack');
const WEBGPU = process.argv.includes('--webgpu');
const N = Number((process.argv.find((a) => a.startsWith('--n=')) || '--n=8').slice(4));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };

function serve(root, port) {
  return new Promise((ok) => {
    const s = createServer((req, res) => {
      const p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (!p.startsWith(root + sep) || !existsSync(p) || statSync(p).isDirectory()) { res.statusCode = 404; return res.end(); }
      res.setHeader('Content-Type', TYPES[extname(p)] || 'application/octet-stream');
      res.setHeader('Content-Length', statSync(p).size);
      createReadStream(p).pipe(res);
    }).listen(port, '127.0.0.1', () => ok(s));
  });
}

const packServer = await serve(pack, 8791);
execFileSync('npx', ['vite', 'build', '--outDir', 'brain/out/game', '--emptyOutDir'], { stdio: 'inherit', env: { ...process.env, VITE_NPC_BRAIN_URL: 'http://127.0.0.1:8791' } });
const gameServer = await serve(resolve('brain/out/game'), 8792);

const browser = await chromium.launch({ args: WEBGPU ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan', ...(process.platform === 'linux' ? ['--use-webgpu-adapter=swiftshader'] : [])] : [] });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('  [page]', m.text()); });
await page.addInitScript(() => localStorage.setItem('dustinsim.settings.v1', JSON.stringify({ brain: true, tts: false })));
await page.goto('http://127.0.0.1:8792/index.html' + (WEBGPU ? '' : '?brain=wasm'));
await page.waitForFunction(() => window.__dustin && window.__dustin.brain && ['ready', 'failed', 'unsupported'].includes(window.__dustin.brain.status), null, { timeout: 15 * 60 * 1000, polling: 1000 });
const st = await page.evaluate(() => ({ status: window.__dustin.brain.status, device: window.__dustin.brain.device, error: window.__dustin.brain.error, says: window.__dustin.brain.describe() }));
console.log('brain:', st.says);
let ok = st.status === 'ready';
if (ok) {
  // the prompts are built in Node, from the same module the game uses, and sent to the page's brain
  const { speakers } = await import('./situations.mjs');
  const { persona, approach, examplesFor, clean } = await import('../src/game/prompts.js');
  const who = speakers().filter((d) => ['kyle', 'marge', 'director', 'lou', 'biscuit', 'chadwick', 'sven', 'otherdustin'].includes(d.id)).slice(0, N);
  let good = 0;
  for (const def of who) {
    const messages = [
      { role: 'system', content: persona({ def, brief: 'It is the afternoon, in the middle of technical rehearsal. The show opens tonight.', examples: examplesFor(def) }) },
      { role: 'user', content: approach({ area: 'Stage' }) },
    ];
    const t0 = Date.now();
    const raw = await page.evaluate((m) => window.__dustin.brain.generate(m), messages);
    const line = raw && clean(raw);
    if (line) good++;
    console.log(`  ${def.id.padEnd(12)} ${((Date.now() - t0) / 1000).toFixed(1)}s  ${line || '(thrown away: ' + JSON.stringify(raw) + ')'}`);
  }
  console.log(`${good} of ${who.length} lines usable`);
  ok = good > 0;
}
await browser.close();
packServer.close();
gameServer.close();
process.exit(ok ? 0 : 1);
