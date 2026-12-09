#!/usr/bin/env node
// Has bigger models write the brain's lines for the moments nobody wrote one for (situations.mjs),
// through OpenRouter, and writes the canon examples beside them.
//
//   node brain/generate.mjs --n=3000             situations for the teachers, then canon
//   node brain/generate.mjs --n=20 --dry-run     print a few prompts, call nothing
//   node brain/generate.mjs --canon-only         canon only: needs no key
//
// Writes brain/out/canon.jsonl and brain/out/teacher.jsonl. teacher.jsonl is appended to and a
// situation already in it is skipped, so a run that stops can be started again.
//
// Needs OPENROUTER_API_KEY in the environment (keep it in .env.local, never in a committed file).
// The teachers are in teachers.json: only models whose weights are under a licence that allows
// training on their output. Read docs/wiki/Mechanics/NPC-Brain.md before adding one.

import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { canon, forTeacher } from './situations.mjs';
import { clean } from '../src/game/prompts.js';

const arg = (k, d) => {
  const a = process.argv.find((x) => x === `--${k}` || x.startsWith(`--${k}=`));
  if (!a) return d;
  return a.includes('=') ? a.split('=').slice(1).join('=') : true;
};
const N = Number(arg('n', 3000));
const SEED = Number(arg('seed', 2));
const DRY = !!arg('dry-run', false);
const CANON_ONLY = !!arg('canon-only', false);
const CONCURRENCY = Number(arg('concurrency', 6));
const OUT = new URL('./out/', import.meta.url);
const TEACHERS = JSON.parse(readFileSync(new URL('./teachers.json', import.meta.url), 'utf8')).teachers;

mkdirSync(OUT, { recursive: true });

const c = canon({ seed: 1 });
writeFileSync(new URL('canon.jsonl', OUT), c.map((x) => JSON.stringify(x)).join('\n') + '\n');
console.log(`canon: ${c.length} examples from the written lines -> brain/out/canon.jsonl`);
if (CANON_ONLY) process.exit(0);

const todo = forTeacher({ seed: SEED, n: N });
if (DRY) {
  for (const s of todo.slice(0, 3)) console.log('\n---', s.id, s.npc, s.kind, '\n' + s.messages.map((m) => `[${m.role}] ${m.content}`).join('\n'));
  console.log(`\n${todo.length} situations; teachers: ${TEACHERS.map((t) => t.model).join(', ')}`);
  process.exit(0);
}

const KEY = process.env.OPENROUTER_API_KEY;
if (!KEY) { console.error('OPENROUTER_API_KEY is not set.'); process.exit(1); }

const file = new URL('teacher.jsonl', OUT);
const done = new Set(existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : []);
const queue = todo.filter((s) => !done.has(s.id));
console.log(`teacher: ${queue.length} to write (${done.size} already done)`);

let ok = 0, dropped = 0, failed = 0;

async function ask(model, messages) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'X-Title': 'Dustin Simulator brain data' },
        body: JSON.stringify({ model, messages, max_tokens: 90, temperature: 0.9 }),
        signal: AbortSignal.timeout(30000),
      });
      if (res.status === 429 || res.status >= 500) throw new Error('HTTP ' + res.status);
      if (!res.ok) return { error: 'HTTP ' + res.status + ' ' + (await res.text()).slice(0, 200) };
      const data = await res.json();
      return { text: data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content };
    } catch (e) {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      if (attempt === 2) return { error: String(e.message || e) };
    }
  }
}

/** A line a game would throw away is not worth teaching. */
function usable(t, s) {
  if (!t) return null;
  const line = clean(t);
  if (!line) return null;
  if (line.split(' ').length > 34) return null;
  if (/\b(as an ai|language model|i'm an ai|i am an ai)\b/i.test(line)) return null;
  // a copy of a line it was shown is a written line, which canon already has
  const shown = s.messages[0].content;
  if (shown.includes(line)) return null;
  return line;
}

let i = 0;
async function worker() {
  while (i < queue.length) {
    const s = queue[i++];
    const t = TEACHERS[Math.abs(hash(s.id)) % TEACHERS.length];
    const r = await ask(t.model, s.messages);
    if (r.error) { failed++; if (failed < 5) console.error(s.id, t.model, r.error); continue; }
    const line = usable(r.text, s);
    if (!line) { dropped++; continue; }
    ok++;
    appendFileSync(file, JSON.stringify({ ...s, teacher: t.model, messages: [...s.messages, { role: 'assistant', content: line }] }) + '\n');
    if ((ok + dropped) % 100 === 0) console.log(`  ${ok} kept, ${dropped} dropped, ${failed} failed`);
  }
}
function hash(s) {
  let h = 0;
  for (const ch of s) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return h;
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log(`teacher: ${ok} kept, ${dropped} dropped by the same checks the game uses, ${failed} failed -> brain/out/teacher.jsonl`);
