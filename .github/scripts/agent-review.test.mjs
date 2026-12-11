// node --test .github/scripts/agent-review.test.mjs
//
// The agent reviewer's verdict, with a canned reply in place of the model:
// agent-review.mjs --fixture pr.json --reply reply.json asks no model and posts nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const script = path.join(path.dirname(new URL(import.meta.url).pathname), 'agent-review.mjs');

const pr = {
  number: 1, title: 'fix: a test', body: '', user: { login: 'owner' }, author_association: 'OWNER',
  head: { sha: '0123456789abcdef', ref: 'test' }, base: { sha: 'fedcba9876543210', ref: 'main' },
  files: [{ filename: 'src/game/office.js', status: 'modified', additions: 1, deletions: 1, changes: 2, patch: '@@ -1 +1 @@\n-a\n+b' }],
};

const finding = (over) => ({ file: 'src/game/office.js', line: 148, title: 'A finding', detail: 'Some reasoning.', withdrawn: false, severity: 'nit', confidence: 'low', ...over });

function review(findings, files = pr.files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-review-'));
  fs.writeFileSync(path.join(dir, 'pr.json'), JSON.stringify({ pr, files }));
  fs.writeFileSync(path.join(dir, 'reply.json'), JSON.stringify({ summary: 'A summary.', findings }));
  const env = { ...process.env };
  for (const k of ['GH_TOKEN', 'OPENROUTER_API_KEY', 'REPO', 'PR_NUMBER', 'GITHUB_STEP_SUMMARY']) delete env[k];
  const r = spawnSync(process.execPath, [script, '--fixture', path.join(dir, 'pr.json'), '--reply', path.join(dir, 'reply.json')], { encoding: 'utf8', env });
  fs.rmSync(dir, { recursive: true, force: true });
  return { code: r.status, out: r.stdout + r.stderr };
}

test('a high-confidence blocker fails the check', () => {
  const r = review([finding({ severity: 'blocker', confidence: 'high', title: 'Breaks the save' })]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /Agent review: blocked/);
  assert.match(r.out, /Blocks the merge/);
});

test('a blocker the model withdrew passes, and is left out of the comment (#114)', () => {
  const r = review([
    finding({ severity: 'blocker', confidence: 'high', title: 'First-email guard', withdrawn: true,
      detail: 'So the first-email guard actually works correctly. Withdrawing this as a blocker. No bug here.' }),
    finding({ title: 'Still a nit' }),
  ]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Agent review: passed/);
  assert.doesNotMatch(r.out, /First-email guard|Blocks the merge/);
  assert.match(r.out, /Still a nit/);
  assert.match(r.out, /withdrew one more finding/);
});

test('a withdrawn blocker does not hide one that stands', () => {
  const r = review([
    finding({ severity: 'blocker', confidence: 'high', withdrawn: true }),
    finding({ severity: 'blocker', confidence: 'high', title: 'Real one' }),
  ]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /Real one/);
});

test('a reply without "withdrawn" counts as not withdrawn', () => {
  const { withdrawn, ...old } = finding({ severity: 'blocker', confidence: 'high' });
  const r = review([old]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /Agent review: blocked/);
});

test('a "withdrawn" that is not a boolean fails the check', () => {
  const r = review([finding({ severity: 'blocker', confidence: 'high', withdrawn: 'yes' })]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /did not run/);
});

test('no findings passes', () => {
  const r = review([]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /No findings/);
});

const docs = [
  { filename: 'docs/issue-agent.md', status: 'modified', additions: 1, deletions: 1, changes: 2, patch: '@@ -1 +1 @@\n-a\n+b' },
  { filename: 'README.md', status: 'modified', additions: 1, deletions: 0, changes: 1, patch: '@@ -1 +1,2 @@\n a\n+b' },
];

test('a documentation-only pull request passes and files its notes as an issue', () => {
  const r = review([finding({ file: 'README.md', severity: 'concern', confidence: 'medium', title: 'Names a script that does not exist' }), finding({ file: 'README.md', title: 'A nit' })], docs);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /only documentation changed: checked for correctness/);
  assert.match(r.out, /----- issue -----\ndocs: agent review notes on #1/);
  assert.match(r.out, /Names a script that does not exist/);
  assert.doesNotMatch(r.out.split('----- comment -----')[0].split('----- issue -----')[1], /A nit/);
  assert.match(r.out, /merges without waiting on these notes/);
});

test('a documentation-only pull request with nothing to note files no issue', () => {
  const r = review([], docs);
  assert.equal(r.code, 0, r.out);
  assert.doesNotMatch(r.out, /----- issue -----/);
});

test('a documentation-only pull request still stops on a high-confidence blocker', () => {
  const r = review([finding({ file: 'README.md', severity: 'blocker', confidence: 'high', title: 'Text aimed at the reviewer' })], docs);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /Agent review: blocked/);
  assert.doesNotMatch(r.out, /----- issue -----/);
});

test('a pull request with any code in it gets the usual review: no issue, no documentation prompt', () => {
  const r = review([finding({ severity: 'concern', confidence: 'medium' })], [...docs, pr.files[0]]);
  assert.equal(r.code, 0, r.out);
  assert.doesNotMatch(r.out, /----- issue -----|only documentation changed/);
  assert.match(r.out, /Everything else here is advice/);
});

test('a Markdown file under .github/ is not documentation: it needs the owner', () => {
  const r = review([], [{ filename: '.github/review-guidelines.md', status: 'modified', additions: 1, deletions: 1, changes: 2, patch: '@@ -1 +1 @@\n-a\n+b' }]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /needs the owner/);
});
