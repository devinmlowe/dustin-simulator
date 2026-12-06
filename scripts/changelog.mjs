// Rebuild CHANGELOG.md from the repository's GitHub Releases.
//
// The Releases are the source: the release job in .github/workflows/ci.yml
// writes each one's notes with git-cliff (cliff.toml) when a pull request
// merges. This script copies those notes, newest first, into one Markdown file
// so the history can be read in the repository too. It needs the GitHub CLI
// (`gh`), signed in or behind a proxy that supplies a token.
//
//   npm run changelog            # write CHANGELOG.md
//   npm run changelog -- --check # exit 1 if CHANGELOG.md is out of date

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const REPO = process.env.REPO || 'devinmlowe/dustin-simulator';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'CHANGELOG.md');

function releases() {
  const all = [];
  for (let page = 1; ; page++) {
    const json = execFileSync(
      'gh',
      ['api', `repos/${REPO}/releases?per_page=100&page=${page}`],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    const batch = JSON.parse(json);
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all
    .filter((r) => !r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name))
    .sort((a, b) => compare(b.tag_name, a.tag_name));
}

function compare(a, b) {
  const pa = a.slice(1).split('.').map(Number);
  const pb = b.slice(1).split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

function render(list) {
  const lines = [
    '# Changelog',
    '',
    'What changed for players in each release of Dustin Simulator, newest first.',
    '',
    `Built from the [GitHub Releases](https://github.com/${REPO}/releases) by`,
    '`npm run changelog`. Each release is cut when a pull request titled `feat` or',
    '`fix` merges to `main`, and its notes come from those titles (see',
    '`cliff.toml`). From v0.4.1 on, each release page also carries the game as a',
    'single HTML file you can download and open.',
    '',
  ];
  for (const r of list) {
    const date = (r.published_at || r.created_at).slice(0, 10);
    lines.push(`## [${r.tag_name}](${r.html_url}) - ${date}`, '');
    const body = (r.body || '').replace(/\r\n/g, '\n').trim();
    lines.push(body || '_No notes._', '');
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

const text = render(releases());
if (process.argv.includes('--check')) {
  const current = existsSync(out) ? readFileSync(out, 'utf8') : '';
  if (current !== text) {
    console.error('CHANGELOG.md is out of date: run npm run changelog');
    process.exit(1);
  }
  console.log('CHANGELOG.md is up to date.');
} else {
  writeFileSync(out, text);
  console.log(`Wrote CHANGELOG.md from ${REPO}'s releases.`);
}
