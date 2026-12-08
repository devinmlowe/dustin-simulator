import { BUILD, settings } from '../state.js';

// The NPC brain: a small language model, trained on this game's own lines, that runs in the
// player's browser. It is one more place an improvised line can come from (src/game/llm.js);
// the written lines stay underneath it, as they do under the relay.
//
// Nothing of it is in the game's one HTML file. A "pack" (brain/pack.mjs) holds everything:
//
//   <BUILD.brainUrl>/manifest.json        { format: 1, version, model, runtime, wasm, dtype: { webgpu, wasm }, bytes }
//   <BUILD.brainUrl>/runtime/...          transformers.js and ONNX Runtime's WebAssembly, served from the pack
//   <BUILD.brainUrl>/models/<model>/...   the model: config, tokenizer, onnx/model_<dtype>.onnx
//
// The pack is downloaded only after the player ticks the setting. It runs on WebGPU where it can, else WebAssembly.
// transformers.js keeps the files in the browser's cache, so it is a one-time download.
//
// With no BUILD.brainUrl (VITE_NPC_BRAIN_URL at build time) none of this does anything, and the
// setting is not shown. See docs/wiki/Mechanics/NPC-Brain.md.

const FORMAT = 1;

// ?brain=wasm runs it without WebGPU, slowly: for the smoke test and for trying a pack on any machine.
const forceWasm = typeof location !== 'undefined' && new URLSearchParams(location.search).get('brain') === 'wasm';

async function webgpuF16() {
  try {
    const a = 'gpu' in navigator && (await navigator.gpu.requestAdapter());
    return !!a && a.features.has('shader-f16');
  } catch {
    return false;
  }
}

export const brain = {
  status: 'off', // off | unsupported | loading | ready | failed
  progress: 0, // 0..1 while loading
  bytes: 0, // the download, from the manifest
  device: '',
  error: '',
  gen: null,
  queue: Promise.resolve(),

  /** Is there a pack to download at all, and could this browser run it? */
  get offered() {
    return !!BUILD.brainUrl;
  },
  // WebGPU when the GPU can do 16-bit maths, WebAssembly otherwise: slower (2 to 3 seconds a line on a Mac),
  // but it is the only way in on a plain-http address, where browsers offer no WebGPU at all
  get supported() {
    return typeof WebAssembly === 'object';
  },
  get ready() {
    return this.status === 'ready';
  },

  describe() {
    if (!this.offered) return '';
    if (!settings.brain) return 'On-device brain: off';
    switch (this.status) {
      case 'unsupported': return 'On-device brain: this browser cannot run it';
      case 'loading': return `On-device brain: downloading (${Math.round(this.progress * 100)}%)`;
      case 'ready': return `On-device brain: ready (${this.device})`;
      case 'failed': return 'On-device brain: could not load (' + this.error + ')';
      default: return 'On-device brain: waiting';
    }
  },

  /** Load it if the player wants it. Safe to call again: a load in progress or done is kept. */
  async load(onChange = () => {}) {
    if (!this.offered || !settings.brain || this.status === 'loading' || this.status === 'ready') return;
    if (!this.supported) { this.status = 'unsupported'; onChange(); return; }
    this.status = 'loading';
    this.progress = 0;
    onChange();
    try {
      // absolute, or relative to the page: "./brain" serves the pack from beside the game, on any host
      const base = new URL(BUILD.brainUrl + '/', location.href).href;
      const res = await fetch(base + 'manifest.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('manifest ' + res.status);
      const m = await res.json();
      if (m.format !== FORMAT) throw new Error('pack format ' + m.format);
      // Every file the manifest names must be inside the pack: a manifest cannot send the game anywhere else.
      const inPack = (rel) => {
        const u = new URL(String(rel), base);
        if (!u.href.startsWith(base)) throw new Error('manifest points outside the pack');
        return u.href;
      };
      const runtime = inPack(m.runtime), wasm = { mjs: inPack(m.wasm.mjs), wasm: inPack(m.wasm.wasm) };
      if (!/^[\w-]+$/.test(m.model)) throw new Error('bad model name');
      this.bytes = m.bytes || 0;
      const tf = await import(/* @vite-ignore */ runtime);
      tf.env.allowLocalModels = false;
      tf.env.remoteHost = new URL('models/', base).href;
      tf.env.remotePathTemplate = '{model}/';
      tf.env.backends.onnx.wasm.wasmPaths = wasm;
      // the WebGPU build does its maths in 16 bits, which not every GPU offers: without it, WebAssembly
      const device = !forceWasm && (await webgpuF16()) ? 'webgpu' : 'wasm';
      const seen = new Map();
      this.gen = await tf.pipeline('text-generation', m.model, {
        device,
        dtype: m.dtype[device],
        progress_callback: (p) => {
          if (p.status !== 'progress' || !p.total) return;
          seen.set(p.file, [p.loaded, p.total]);
          let a = 0, b = 0;
          for (const [l, t] of seen.values()) { a += l; b += t; }
          this.progress = b ? a / b : 0;
          onChange();
        },
      });
      this.device = device === 'webgpu' ? 'WebGPU' : 'WebAssembly';
      this.status = 'ready';
    } catch (e) {
      this.status = 'failed';
      this.error = String((e && e.message) || e).slice(0, 80);
    }
    onChange();
  },

  /** One line from chat messages, or null. One generation at a time. */
  generate(messages, { maxTokens = 70, temperature = 0.8 } = {}) {
    if (!this.ready) return Promise.resolve(null);
    const run = this.queue.then(async () => {
      const out = await this.gen(messages, { max_new_tokens: maxTokens, temperature, do_sample: temperature > 0, top_p: 0.9, repetition_penalty: 1.1 });
      const turn = out && out[0] && out[0].generated_text;
      const last = Array.isArray(turn) ? turn[turn.length - 1] : null;
      return last && last.role === 'assistant' && typeof last.content === 'string' ? last.content : null;
    });
    this.queue = run.catch(() => null);
    return run;
  },
};
