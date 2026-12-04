#!/usr/bin/env node
// Checks the wiki in docs/wiki and keeps its backlinks up to date.
//
//   node scripts/wiki-links.mjs           check, then rewrite every page's "Linked from" section (npm run wiki:links)
//   node scripts/wiki-links.mjs --check   check only; also fails if a "Linked from" section is out of date (npm run wiki:check)
//   node scripts/wiki-links.mjs --depth   also print how many hops each page is from Home
//
// The wiki is published from docs/wiki to the GitHub wiki by a workflow that
// turns links between pages into wiki links. Pages link to each other with
// ordinary relative Markdown links to the .md file, e.g.
// [What Kyle Did](Storylines/What-Kyle-Did.md), so they also work when browsing
// the repository. The GitHub wiki finds a page by its file name whatever folder
// it is in, so file names must be unique, ignoring case. Rules (see docs/wiki/About-This-Wiki.md):
//   - every link to a .md file points at a page that exists;
//   - every page is reachable from Home in at most MAX_HOPS links, following page
//     bodies only: not the sidebar or footer, and not the generated backlinks.

import { readdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'docs', 'wiki');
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

const nameOf = (path) => basename(path, '.md');
const special = (path) => nameOf(path).startsWith('_');
const show = (path) => relative(ROOT, path);

/** The text with fenced code, inline code and the generated backlinks taken out. */
function body(text) {
  const i = text.indexOf(START), j = text.indexOf(END);
  const main = i >= 0 && j > i ? text.slice(0, i) + text.slice(j + END.length) : text;
  return main.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '');
}

const LINK = /\[[^\]]*\]\(([^)\s]+?\.md)(?:#[^)\s]*)?\)/g;

/** The breadcrumb: a first line of nothing but links back up. Not counted as a backlink. */
function crumb(text) {
  const first = text.split('\n', 1)[0];
  return /^(\s*\[[^\]]+\]\([^)\s]+\.md\)\s*(›\s*)?)+$/.test(first) ? first : '';
}

/** Every link to a .md file in some text, resolved to an absolute path. Web links are ignored. */
function links(text, from) {
  return [...text.matchAll(LINK)]
    .map((m) => m[1])
    .filter((href) => !/^[a-z]+:/i.test(href))
    .map((href) => resolve(dirname(from), decodeURI(href)));
}

/** A page's title: its first heading, or its name. */
const titleOf = (text, path) => (text.match(/^# (.+)$/m) || [, nameOf(path).replace(/-/g, ' ')])[1].trim();

const pages = new Map(); // absolute path -> { text, title, out, refs }
const names = new Map(); // lower-cased file name -> path, for the wiki's flat namespace
const errors = [];

for (const path of walk(ROOT)) {
  // compared without case, so that story.md and Story.md count as the same page
  const name = nameOf(path), key = name.toLowerCase();
  if (names.has(key)) errors.push(`two pages are called ${name}: ${show(names.get(key))} and ${show(path)}`);
  names.set(key, path);
  const text = readFileSync(path, 'utf8');
  const b = body(text), c = crumb(b);
  pages.set(path, { text, title: titleOf(text, path), out: links(b, path), refs: links(c ? b.slice(c.length) : b, path) });
}

for (const [path, p] of pages) {
  for (const t of p.out) {
    if (!pages.has(t)) errors.push(`${show(path)}: links to ${relative(dirname(path), t)}, which ${existsSync(t) ? 'is outside docs/wiki' : 'does not exist'}`);
  }
}

// hops from Home, page bodies only
const HOME = join(ROOT, 'Home.md');
const depth = new Map();
if (!pages.has(HOME)) errors.push('there is no Home.md');
else {
  depth.set(HOME, 0);
  const queue = [HOME];
  while (queue.length) {
    const path = queue.shift();
    if (special(path)) continue; // the sidebar and footer are on every page: they do not count as a path
    for (const t of pages.get(path).out) {
      if (!pages.has(t) || depth.has(t)) continue;
      depth.set(t, depth.get(path) + 1);
      queue.push(t);
    }
  }
}
for (const path of pages.keys()) {
  if (special(path)) continue;
  if (!depth.has(path)) errors.push(`${show(path)} cannot be reached from Home`);
  else if (depth.get(path) > MAX_HOPS) errors.push(`${show(path)} is ${depth.get(path)} hops from Home (at most ${MAX_HOPS})`);
}

// backlinks: who links here, from page bodies (not the sidebar, the footer or a breadcrumb)
const from = new Map([...pages.keys()].map((p) => [p, new Set()]));
for (const [path, p] of pages) {
  if (special(path)) continue;
  for (const t of p.refs) if (t !== path && from.has(t)) from.get(t).add(path);
}

let stale = 0;
for (const [path, p] of pages) {
  if (errors.length) break; // fix the links first: backlinks from a broken wiki would be wrong
  if (special(path)) continue;
  const list = [...from.get(path)]
    .map((s) => ({ title: pages.get(s).title, href: relative(dirname(path), s) }))
    .sort((a, b) => a.title.localeCompare(b.title));
  const items = list.length ? list.map((l) => `- [${l.title}](${l.href})`).join('\n') : '- (nothing yet)';
  const section = `${START}\n## Linked from\n\n${items}\n${END}`;
  const i = p.text.indexOf(START), j = p.text.indexOf(END);
  const next = i >= 0 && j > i
    ? p.text.slice(0, i) + section + p.text.slice(j + END.length)
    : p.text.replace(/\s*$/, '\n\n') + section + '\n';
  if (next === p.text) continue;
  stale++;
  if (!checkOnly) writeFileSync(path, next);
}

if (args.has('--depth')) {
  for (const [p, d] of [...depth].sort((a, b) => a[1] - b[1] || show(a[0]).localeCompare(show(b[0])))) console.log(`${d}  ${show(p)}`);
}
if (checkOnly && stale) errors.push(`${stale} page(s) have an out-of-date "Linked from" section: run node scripts/wiki-links.mjs`);

if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  process.exit(1);
}
const deepest = depth.size ? Math.max(...depth.values()) : 0;
console.log(`✓ ${pages.size} pages, every link resolves, deepest page ${deepest} hops from Home${checkOnly ? '' : stale ? `, ${stale} backlink section(s) updated` : ''}.`);
