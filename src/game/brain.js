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

// The model runs in a worker, never on the page: a line takes seconds on WebAssembly, and on the page's own
// thread the game would freeze for every one of them. The worker is made from this text, so the game stays
// one file; it imports transformers.js from the pack.
const WORKER = `
let gen = null;
self.onmessage = async (e) => {
  const d = e.data;
  try {
    if (d.kind === 'load') {
      const tf = await import(d.runtime);
      tf.env.allowLocalModels = false;
      tf.env.remoteHost = d.models;
      tf.env.remotePathTemplate = '{model}/';
      tf.env.backends.onnx.wasm.wasmPaths = d.wasm;
      const seen = new Map();
      gen = await tf.pipeline('text-generation', d.model, {
        device: d.device,
        dtype: d.dtype,
        progress_callback: (p) => {
          if (p.status !== 'progress' || !p.total) return;
          seen.set(p.file, [p.loaded, p.total]);
          let a = 0, b = 0;
          for (const [l, t] of seen.values()) { a += l; b += t; }
          self.postMessage({ id: d.id, progress: b ? a / b : 0 });
        },
      });
      self.postMessage({ id: d.id, ok: true });
    } else if (d.kind === 'generate') {
      const out = await gen(d.messages, d.opts);
      const turn = out && out[0] && out[0].generated_text;
      const last = Array.isArray(turn) ? turn[turn.length - 1] : null;
      self.postMessage({ id: d.id, ok: true, value: last && last.role === 'assistant' && typeof last.content === 'string' ? last.content : null });
    }
  } catch (err) {
    self.postMessage({ id: d.id, ok: false, error: String((err && err.message) || err) });
  }
};
`;

function startWorker() {
  const w = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })), { type: 'module' });
  w.onmessage = (e) => {
    const { id, progress, ok, value, error } = e.data;
    const job = brain.waiting.get(id);
    if (!job) return;
    if (progress !== undefined) return job.onProgress && job.onProgress(progress);
    brain.waiting.delete(id);
    if (ok) job.ok(value);
    else job.fail(new Error(error));
  };
  w.onerror = (e) => {
    for (const job of brain.waiting.values()) job.fail(new Error(e.message || 'the brain stopped'));
    brain.waiting.clear();
    brain.status = 'failed';
    brain.error = 'the brain stopped';
  };
  return w;
}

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
  worker: null,
  ids: 0,
  waiting: new Map(), // id -> { ok, fail, onProgress }
  busy: false,
  pending: null, // the one request waiting for the worker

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
      // the WebGPU build does its maths in 16 bits, which not every GPU offers: without it, WebAssembly
      const device = !forceWasm && (await webgpuF16()) ? 'webgpu' : 'wasm';
      this.worker = startWorker();
      await this.call({ kind: 'load', runtime, wasm, models: new URL('models/', base).href, model: m.model, device, dtype: m.dtype[device] }, (p) => {
        this.progress = p;
        onChange();
      });
      this.device = device === 'webgpu' ? 'WebGPU' : 'WebAssembly';
      this.status = 'ready';
    } catch (e) {
      this.status = 'failed';
      this.error = String((e && e.message) || e).slice(0, 80);
    }
    onChange();
  },

  /** A message to the worker; resolves with its answer. `onProgress` hears the load's progress. */
  call(msg, onProgress) {
    const id = ++this.ids;
    return new Promise((ok, fail) => {
      this.waiting.set(id, { ok, fail, onProgress });
      this.worker.postMessage({ ...msg, id });
    });
  },

  /**
   * One line from chat messages, or null. The model runs in a worker, one line at a time. While it is
   * busy at most one request waits: an answer to Dustin ('reply') displaces a waiting fresh line
   * ('prefetch'), which then gets null and the NPC keeps to the written lines; a prefetch never
   * displaces anything.
   */
  generate(messages, { maxTokens = 48, temperature = 0.8, priority = 'prefetch' } = {}) {
    if (!this.ready) return Promise.resolve(null);
    return new Promise((ok) => {
      const job = { messages, opts: { max_new_tokens: maxTokens, temperature, do_sample: temperature > 0, top_p: 0.9, repetition_penalty: 1.1 }, priority, ok };
      if (!this.busy) return this.run(job);
      if (this.pending && (priority !== 'reply' || this.pending.priority === 'reply')) return ok(null);
      if (this.pending) this.pending.ok(null);
      this.pending = job;
    });
  },

  async run(job) {
    this.busy = true;
    try {
      job.ok(await this.call({ kind: 'generate', messages: job.messages, opts: job.opts }));
    } catch {
      job.ok(null);
    }
    this.busy = false;
    const next = this.pending;
    this.pending = null;
    if (next) this.run(next);
  },

};
