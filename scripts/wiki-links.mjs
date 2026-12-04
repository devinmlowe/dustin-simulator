#!/usr/bin/env node
// Checks the wiki in docs/wiki and keeps its backlinks up to date.
//
//   node scripts/wiki-links.mjs           check, then rewrite every page's "Linked from" section
//   node scripts/wiki-links.mjs --check   check only; also fails if a "Linked from" section is out of date
//   node scripts/wiki-links.mjs --depth   also print how many hops each page is from Home
//
// The wiki is published from docs/wiki to the GitHub wiki, which finds a page by
// its file name whatever folder it is in, so names must be unique. Links are
// GitHub wiki links: [[Page Name]] or [[shown text|Page Name]], a space standing
// for a hyphen in the file name. Rules (see docs/wiki/About-This-Wiki.md):
//   - every link points at a page that exists;
//   - every page is reachable from Home in at most MAX_HOPS links, following page
//     bodies only: not the sidebar or footer, and not the generated backlinks.

import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'docs', 'wiki');
const MAX_HOPS = 5;
const START = '<!-- backlinks:start -->';
const END = '<!-- backlinks:end -->';
const args = new Set(process.argv.slice(2));
const checkOnly = args.has('--check');

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return walk(p);
    return f.endsWith('.md') ? [p] : [];
  });
}

/** The page a link points at, as a file name without .md. */
const pageOf = (target) => target.trim().replace(/\s+/g, '-');
/** How a page name reads in a link. */
const titleOf = (name) => name.replace(/-/g, ' ');
const special = (name) => name.startsWith('_');

/** The text with fenced code, inline code and the generated backlinks taken out. */
function body(text) {
  const i = text.indexOf(START);
  const main = i >= 0 ? text.slice(0, i) : text;
  return main.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '');
}

/** The breadcrumb: a first line of nothing but links back up. Not counted as a backlink. */
function crumb(text) {
  const first = text.split('\n', 1)[0];
  return /^(\s*\[\[[^\]]+\]\]\s*(›\s*)?)+$/.test(first) ? first : '';
}

/** Every [[link]] in some text: [[Page]], [[text|Page]], or [[text\|Page]] inside a table. */
function links(text) {
  const out = [];
  for (const m of text.matchAll(/\[\[([^\]]+)\]\]/g)) {
    const parts = m[1].split(/\\?\|/);
    out.push(pageOf(parts[parts.length - 1]));
  }
  return out;
}

const files = walk(ROOT);
const pages = new Map(); // name -> { path, text, out }
const errors = [];

for (const path of files) {
  const name = basename(path, '.md');
  if (pages.has(name)) errors.push(`two pages are called ${name}: ${relative(ROOT, pages.get(name).path)} and ${relative(ROOT, path)}`);
  const text = readFileSync(path, 'utf8');
  const b = body(text), c = crumb(b);
  pages.set(name, { path, text, out: links(b), refs: links(c ? b.slice(c.length) : b) });
}

for (const [name, p] of pages) {
  for (const t of p.out) if (!pages.has(t)) errors.push(`${relative(ROOT, p.path)}: [[${titleOf(t)}]] points at no page`);
}

// hops from Home, page bodies only
const depth = new Map([['Home', 0]]);
const queue = ['Home'];
while (queue.length) {
  const name = queue.shift();
  const p = pages.get(name);
  if (!p || special(name)) continue;
  for (const t of p.out) {
    if (!pages.has(t) || depth.has(t)) continue;
    depth.set(t, depth.get(name) + 1);
    queue.push(t);
  }
}
if (!pages.has('Home')) errors.push('there is no Home.md');
for (const name of pages.keys()) {
  if (special(name)) continue;
  if (!depth.has(name)) errors.push(`${name} cannot be reached from Home`);
  else if (depth.get(name) > MAX_HOPS) errors.push(`${name} is ${depth.get(name)} hops from Home (at most ${MAX_HOPS})`);
}

// backlinks: who links here, from page bodies (not the sidebar, the footer or a breadcrumb)
const from = new Map([...pages.keys()].map((n) => [n, new Set()]));
for (const [name, p] of pages) {
  if (special(name)) continue;
  for (const t of p.refs) if (t !== name && from.has(t)) from.get(t).add(name);
}

let stale = 0;
for (const [name, p] of pages) {
  if (errors.length) break; // fix the links first: backlinks from a broken wiki would be wrong
  if (special(name)) continue;
  const list = [...from.get(name)].sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
  const section = `${START}\n## Linked from\n\n${list.length ? list.map((n) => `- [[${titleOf(n)}]]`).join('\n') : '- (nothing yet)'}\n${END}`;
  const i = p.text.indexOf(START), j = p.text.indexOf(END);
  const next = i >= 0 && j > i
    ? p.text.slice(0, i) + section + p.text.slice(j + END.length)
    : p.text.replace(/\s*$/, '\n\n') + section + '\n';
  if (next === p.text) continue;
  stale++;
  if (!checkOnly) writeFileSync(p.path, next);
}

if (args.has('--depth')) {
  for (const [n, d] of [...depth].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))) console.log(`${d}  ${n}`);
}
if (checkOnly && stale) errors.push(`${stale} page(s) have an out-of-date "Linked from" section: run node scripts/wiki-links.mjs`);

const deepest = Math.max(...[...depth.values()]);
if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  process.exit(1);
}
console.log(`✓ ${pages.size} pages, every link resolves, deepest page ${deepest} hops from Home${checkOnly ? '' : stale ? `, ${stale} backlink section(s) updated` : ''}.`);
