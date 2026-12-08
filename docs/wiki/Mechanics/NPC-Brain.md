[Home](../Home.md) › [Mechanics](Mechanics.md)

# NPC Brain

> **Experiment.** This page and everything it describes live on the `claude/project-thread-b5nm3m` branch. It may never merge to `main`.

The NPC brain is a small language model that runs in the player's browser and improvises NPC lines, so they don't have to come from the [AI Improviser](AI-Improviser.md)'s relay. It's a 135M-parameter base model, fine-tuned with LoRA on the game's own written lines plus lines from bigger open-weight models. It runs through transformers.js on WebGPU. Its files are served from Cloudflare R2, so the game stays one static HTML file. Anything the brain can't do falls back to the relay, and then to the written lines, as now.

## Status

| Phase | What | State |
| --- | --- | --- |
| 1 | Training data: canon from `cast.js`, teacher lines through OpenRouter | Built. 802 canon examples, and a live run of 24 teacher lines with all 24 kept |
| 2 | Training: mlx-lm LoRA, fuse, ONNX export, 4-bit quantization, pack | Built. Every step proven in a cloud container on a 4-iteration CPU run: LoRA, fuse, export, pack, and lines spoken in the game. A real training run is still to do on the Mac mini |
| 3 | Browser runtime, the setting, the fallback, and a smoke check | Built, and dormant in any build without `VITE_NPC_BRAIN_URL` |
| 4 | Hosting: R2 bucket, CORS, a build that points at it | Done: `dustin-sim-brain`, packs under `v1/` and `v2/` |
| 5 | Judge and evaluation: score lines for voice, the brief and spoilers, before a pack ships | Planned |
| 6 | One voice per main character (below) | Planned: design only |
| 7 | Optional GPU training on a DigitalOcean droplet (below) | Planned: only if the Mac is too slow |

## How a line is chosen

```mermaid
flowchart LR
  A[An NPC needs a line] --> K{Player's own key?}
  K -- yes --> OR[OpenRouter]
  K -- no --> B{Brain ticked and loaded?}
  B -- yes --> BR[On-device brain]
  B -- no --> R{Relay configured?}
  R -- yes --> RL[Game relay]
  R -- no --> W[Written lines]
  OR & BR & RL -- empty, garbled or timed out --> W
```

- The brain comes after the player's own key and before the relay. A player who downloaded it costs the relay nothing.
- The story's own scenes are never improvised, exactly as with the relay. The brain is told the same `story.brief()`.
- Every reply goes through the same `clean()` as the relay's (`src/game/prompts.js`). A garbled line is thrown away and a written one is used instead.
- The brain is also shown three of the character's written lines ("things you have said before"), the same way it was trained. This makes it lean on what was written rather than invent new things.

## The pieces

| File | What it does |
| --- | --- |
| `src/game/prompts.js` | The persona, the prompts and `clean()`. It's pure, so the game and the Node data tools use identical words |
| `src/game/brain.js` | Loads the pack and generates lines in a Web Worker, one at a time. A reply to Dustin displaces a waiting fresh line |
| `src/game/llm.js` | Source order: key, brain, relay |
| `brain/situations.mjs` | Builds the moments from game data: who, act, place, flags, memory |
| `brain/generate.mjs` | Writes canon examples and asks teacher models through OpenRouter. Can resume an interrupted run |
| `brain/teachers.json` | The allowed teacher models and their licences |
| `brain/build-dataset.mjs` | Splits examples into train, valid and test, with canon weighted ×2 |
| `brain/train/lora.yaml` | The mlx-lm LoRA run |
| `brain/train/train.sh` | Runs everything from the dataset to a pack that has been tried in the game |
| `brain/train/export.py` | Converts the fused model to ONNX in two builds: q4f16 for WebGPU and q8 for WebAssembly |
| `brain/pack.mjs` | Builds the pack: model, runtime and manifest |
| `brain/try-pack.mjs` | Plays a pack in a real build in headless Chromium before it's uploaded |

### The pack

```
manifest.json                 { format: 1, version, model, runtime, wasm, dtype: { webgpu, wasm }, bytes }
runtime/transformers.min.js   transformers.js 4.3.2, self-contained
runtime/ort-wasm-simd-threaded.asyncify.{mjs,wasm}
models/npc/                   config, tokenizer (with chat template), onnx/model_q4f16.onnx, onnx/model_quantized.onnx
```

The runtime ships inside the pack instead of being bundled into the game. That keeps the game's single HTML file the same size, and means the pack doesn't depend on a CDN. transformers.js stores the files in the browser's cache, so a player downloads them once.

## Running it

```sh
node brain/generate.mjs --canon-only                       # canon only, no key needed
OPENROUTER_API_KEY=… node brain/generate.mjs --n=4000      # teacher lines; safe to stop and restart
node brain/build-dataset.mjs
brain/train/train.sh                                       # on the Mac mini: train, fuse, export, pack, try
```

The key lives in the Mac's `.env.local` and is never committed. Teacher lines cost very little: the three teachers charge about $0.20 to $0.80 per million output tokens on OpenRouter today, and a line is about 30 tokens.

## Measured so far

These were measured in a cloud container, so the speeds are for CPU and WebAssembly, which is the slow path.

- **Download:** the q4f16 build is 134 MB, plus 27 MB of runtime, for 161 MB on WebGPU. On WebAssembly the q8 build makes it 192 MB.
- **End to end:** the stock SmolLM2-135M-Instruct, untrained, went through export, pack and `try-pack.mjs` in the real game. It loaded and spoke for 4 of 4 NPCs, at 3 to 7 seconds per line on WebAssembly. The lines were nonsense, as expected before training: that's the baseline the fine-tune has to beat.
- **The whole chain:** a 4-iteration mlx-lm LoRA run on CPU went through fuse, export, pack and the game. Its lines were still nonsense, since 4 iterations trains nothing, but every step worked. mlx-lm saves the tokenizer in a newer format than the exporter reads, so `export.py` copies it across as is.
- **First real run, Mac mini (2026-12-08):** 1,500 LoRA iterations took 39 minutes, at about 0.7 a second. Fuse, export and pack took under a minute together, and installing the tools once took about 17 minutes. Validation loss fell from 4.19 to 2.34 at iteration 1,000, then rose to 2.49 by 1,500. The pack ran on WebAssembly at 1.8 to 2.9 seconds per line, and 8 of 8 lines were usable. They had the theatre vocabulary but invented words, drifted and lost voices: Biscuit talked like a person. That's clearly weaker than the written lines.
- **WebGPU:** the first q4f16 build failed to load ("Type parameter (T) of Optype (Add) bound to different types"). The float16 step was at fault. It now uses ONNX Runtime's converter, and `export.py` loads every build and checks it against full precision. On the Mac the fixed build loads on WebGPU, but headless Chromium there has no `shader-f16`, so the first generation failed. `brain.js` now checks the adapter for `shader-f16` and uses WebAssembly without it. Desktop Chrome on Apple silicon reports it, so real players should get WebGPU, but that hasn't been measured yet.
- **Round two (Mac mini):** 1,000 iterations took 27 minutes. Teacher lines over 20 words were left out (612 of 3,000), leaving 3,580 training examples. Validation loss was lowest at 750, at 2.41. The lines are shorter and read more like requests to Dustin, with fewer invented words, but they're blander and still break character. That makes it slightly better than round one, but still far from the written lines.
- **Hosting:** live since 2026-12-08. Hermes created the `dustin-sim-brain` bucket, with round one under `v1/` and round two under `v2/`. Both are reachable with CORS from the game's origin. The URL is kept only in the Mac's `.env.local`.

## Hosting

Phase 4 needs Cloudflare account access, so Hermes sets it up from the Remote Control session on the Mac mini.

- **R2 bucket:** for example `dustin-sim-brain`, with public read access through an r2.dev URL or a custom domain. Upload `brain/out/pack/` under a versioned prefix such as `v1/`. A new pack goes under a new prefix, so caches never mix versions.
- **CORS:** `GET` and `HEAD` from the game's origin and from `http://localhost:5173` / `4173` for development.
- **The game:** a build with `VITE_NPC_BRAIN_URL=<public URL>/v1`, or `./brain` to serve the pack from beside the game (a LAN test server: copy the pack to `dist/brain/`). Per the project rules, the URL isn't committed. It's a build-time setting, and with none set the brain doesn't exist.
- **Cost:** R2 doesn't charge for downloads. Storage for one pack is about 300 MB.

## Licences

- **Base model:** SmolLM2-135M-Instruct is Apache-2.0.
- **Teachers:** each is an open-weight model whose licence allows training on its output: Mistral Small 3.2 (Apache-2.0), Qwen3-235B-A22B-2507 (Apache-2.0) and DeepSeek V3.2 (MIT). OpenRouter's own terms send users to each model's terms. The provider OpenRouter routes a request to may have terms of its own, so check before adding a teacher. Closed models are left out on purpose, because several of their providers forbid using output to train other models.
- **Runtime:** transformers.js and ONNX Runtime Web are Apache-2.0 and MIT. They ship in the pack, not the game, so `ATTRIBUTIONS.md` needs a line if this ever merges.

## Phase 6: one voice per main character

The goal is a dedicated small model for each main character: Kyle, Marge, Lou, the director, and so on.

**The training side is easy.** A LoRA adapter per character goes on the same base, trained on that character's slice of the data. At rank 8 it's about 2.5M parameters, around 5 MB at 16 bits.

**The runtime side is the open question.** As of transformers.js 4.3.2 and onnxruntime-web 1.31, neither loads LoRA adapters at run time. I checked both bundles. Three ways forward, to compare in a spike:

1. **Adapter weights as model inputs.** Export the base once with a LoRA branch on each projection, `x·A·B·scale`, whose `A` and `B` come in as inputs. Then feed one character's small adapter file at generation time. Downloads are few MB per character. It needs its own export and a generation loop that calls ONNX Runtime directly, without the pipeline.
2. **A fused model per character, loaded when needed.** No new runtime code, but each character costs the full download of about 134 MB. Only workable for two or three characters.
3. **One model, many voices.** Keep a single brain and weight each character's data so it holds their voice. This isn't really per-character, but it's the baseline to beat.

The pack format reserves room for this. A later format-2 manifest adds `adapters: { kyle: "adapters/kyle.bin", … }` beside the base model, and the loader keeps the base in memory and swaps in the speaker's adapter. Format 1, today's, has one model. A format-1 loader refuses a format-2 pack, so the game falls back cleanly rather than half-loading.

## Phase 7: training on a rented GPU

Only if training on the Mac mini turns out too slow, for example with a 360M base or once there are many per-character adapters. Workers AI can't train models, so Cloudflare isn't an option.

- **Where:** a DigitalOcean GPU droplet, rented by the hour. Prices in December 2026, from DigitalOcean's [pricing page](https://www.digitalocean.com/pricing/gpu-droplets) and third-party trackers: about $3.3 an hour for an H100, and the cheaper cards appear to start under $1 an hour. The sources disagree, so check the console first.
- **How:** Hermes creates the droplet, runs a CUDA version of step 1 of `train.sh` (PyTorch and PEFT, since MLX is Apple-only), uploads the pack to R2, and **destroys** the droplet. A droplet that's only powered off still bills.
- **What changes:** only the training step. The data, export, pack and runtime stay the same.

## Risks

- **Voice drift and spoilers:** a 135M model will sometimes ignore the brief. The guards are `clean()`, the written-line examples, and the phase 5 judge before a pack ships.
- **Freezing:** on the page's own thread, each line froze the game. On Devin's phone it locked up almost at once, and here the game drew 1 frame during a 5-second line. The model now runs in a worker made from a Blob, so the game stays one file. Measured the same way, the game kept its normal frame rate (18 frames in 3.7 s against 23 in 4 s idle). Fresh lines from the brain come at most every 8 seconds, and a slow line never counts as an outage.
- **Download size:** 161 MB is a lot for a browser game. That's why it's opt-in, behind a setting, and never automatic.
- **Device support:** WebGPU with 16-bit maths where the device has it, WebAssembly everywhere else, including plain-http addresses such as a LAN test server, where browsers offer no WebGPU. `?brain=wasm` forces WebAssembly.
- **Prompt drift:** changing `prompts.js` makes the training data stale. Generate and train again.

## See also

- [AI Improviser](AI-Improviser.md): the relay and the player's key
- [Settings and AI Lines](../How-to-Play/Settings-and-AI-Lines.md)
- [Story Engine](Story-Engine.md): `story.brief()`, what an improvised line is told
- [NPCs and Dialogue](NPCs-and-Dialogue.md)

<!-- backlinks:start -->
## Linked from

- [Mechanics](Mechanics.md)
- [Settings and AI Lines](../How-to-Play/Settings-and-AI-Lines.md)
<!-- backlinks:end -->
