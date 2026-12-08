#!/usr/bin/env node
// Puts canon.jsonl and teacher.jsonl together as the training set mlx-lm reads:
// brain/out/data/{train,valid,test}.jsonl, one { "messages": [...] } a line.
//
//   node brain/build-dataset.mjs [--canon-weight=2]
//
// The canon examples are the written lines, so each is repeated --canon-weight times: they are
// what keeps the brain in voice. The test split is never trained on; eval.mjs reads it.
// The split goes by situation, so the same moment never lands in two splits.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { rng } from './situations.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const WEIGHT = Number(arg('canon-weight', 2));
// The written lines run 12 words at the median and 16 at the 90th percentile. Teacher lines past this are
// dropped: the first trained brain learned to ramble from them.
const MAX_WORDS = Number(arg('max-words', 20));
const OUT = new URL('./out/', import.meta.url);
const read = (f) => (existsSync(new URL(f, OUT)) ? readFileSync(new URL(f, OUT), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

const canon = read('canon.jsonl');
// teacher lines from this machine's generate.mjs run, or else the set committed in brain/data/ (3,000 lines,
// written 2026-12-08 by the three models in teachers.json), so training needs no OpenRouter key
const committed = new URL('./data/teacher.jsonl', import.meta.url);
const teacher = read('teacher.jsonl').length ? read('teacher.jsonl') : readFileSync(committed, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
if (!canon.length) { console.error('No brain/out/canon.jsonl: run node brain/generate.mjs --canon-only first.'); process.exit(1); }

const long = teacher.filter((x) => x.messages[x.messages.length - 1].content.split(' ').length > MAX_WORDS).length;
teacher.splice(0, teacher.length, ...teacher.filter((x) => x.messages[x.messages.length - 1].content.split(' ').length <= MAX_WORDS));

const rnd = rng(7);
const split = { train: [], valid: [], test: [] };
for (const x of [...canon, ...teacher]) {
  const r = rnd();
  const to = r < 0.05 ? 'test' : r < 0.1 ? 'valid' : 'train';
  const copies = to === 'train' && x.source === 'canon' ? WEIGHT : 1;
  for (let i = 0; i < copies; i++) split[to].push(x);
}
// shuffle the training set, so canon and teacher lines are mixed in every batch
for (let i = split.train.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [split.train[i], split.train[j]] = [split.train[j], split.train[i]]; }

mkdirSync(new URL('data/', OUT), { recursive: true });
for (const [k, v] of Object.entries(split)) {
  // mlx-lm wants only the messages; the test split keeps its id and npc for eval.mjs
  writeFileSync(new URL(`data/${k}.jsonl`, OUT), v.map((x) => JSON.stringify(k === 'test' ? { id: x.id, npc: x.npc, kind: x.kind, source: x.source, messages: x.messages } : { messages: x.messages })).join('\n') + '\n');
}
console.log(`canon ${canon.length} (x${WEIGHT} in train), teacher ${teacher.length} (${long} over ${MAX_WORDS} words left out) -> train ${split.train.length}, valid ${split.valid.length}, test ${split.test.length} in brain/out/data/`);
