#!/usr/bin/env node
// Puts together the pack the game downloads (src/game/brain.js): the model, the runtime that
// runs it, and a manifest saying where each is.
//
//   node brain/pack.mjs <exported model dir> [--out=brain/out/pack] [--name=npc]
//
// <exported model dir> is what brain/train/export.py wrote. The runtime is transformers.js and
// ONNX Runtime's WebAssembly, fetched from npm at the versions below, so the pack never depends on a
// CDN the game does not control. Upload the whole of --out to the bucket (docs/wiki/Mechanics/NPC-Brain.md)
// and build the game with VITE_NPC_BRAIN_URL pointing at it.

import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const TRANSFORMERS = '4.3.2';
const ORT = '1.31.0-dev.20260914-8d85527a0'; // the onnxruntime-web that transformers.js 4.3.2 is built against
const WASM = 'ort-wasm-simd-threaded.asyncify';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=').slice(1).join('=') : d; };
const src = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!src) { console.error('usage: node brain/pack.mjs <exported model dir> [--out=brain/out/pack] [--name=npc]'); process.exit(1); }
const out = resolve(arg('out', 'brain/out/pack'));
const name = arg('name', 'npc');
const version = arg('version', new Date().toISOString().slice(0, 10));

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'runtime'), { recursive: true });

// the runtime, from npm
const tmp = mkdtempSync(join(tmpdir(), 'brain-pack-'));
const unpack = (spec) => {
  const file = execFileSync('npm', ['pack', spec, '--silent'], { cwd: tmp }).toString().trim().split('\n').pop();
  const dir = join(tmp, spec.replace(/[^a-z0-9.-]/gi, '_'));
  mkdirSync(dir);
  execFileSync('tar', ['xzf', join(tmp, file), '-C', dir]);
  return join(dir, 'package', 'dist');
};
cpSync(join(unpack(`@huggingface/transformers@${TRANSFORMERS}`), 'transformers.min.js'), join(out, 'runtime', 'transformers.min.js'));
const ort = unpack(`onnxruntime-web@${ORT}`);
for (const ext of ['mjs', 'wasm']) cpSync(join(ort, `${WASM}.${ext}`), join(out, 'runtime', `${WASM}.${ext}`));
rmSync(tmp, { recursive: true, force: true });

// the model
cpSync(resolve(src), join(out, 'models', name), { recursive: true });

const size = (p) => (statSync(p).isDirectory() ? readdirSync(p).reduce((a, f) => a + size(join(p, f)), 0) : statSync(p).size);
const runtimeBytes = size(join(out, 'runtime'));
const manifest = {
  format: 1,
  version,
  model: name,
  runtime: 'runtime/transformers.min.js',
  wasm: { mjs: `runtime/${WASM}.mjs`, wasm: `runtime/${WASM}.wasm` },
  dtype: { webgpu: 'q4f16', wasm: 'q8' },
  // what a player downloads on each path: the runtime and one build of the model
  bytes: {
    webgpu: runtimeBytes + statSync(join(out, 'models', name, 'onnx', 'model_q4f16.onnx')).size,
    wasm: runtimeBytes + statSync(join(out, 'models', name, 'onnx', 'model_quantized.onnx')).size,
  },
  transformers: TRANSFORMERS,
  ort: ORT,
};
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`pack -> ${out}\n  WebGPU download ${(manifest.bytes.webgpu / 1e6).toFixed(0)} MB, WebAssembly ${(manifest.bytes.wasm / 1e6).toFixed(0)} MB`);
