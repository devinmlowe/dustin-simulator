# Docs audit

What the weekly docs-audit task does: check that the documentation still
says what the code does, and fix it where it does not. See
`docs/issue-automation.md` for how it fits with the other tasks.

## What it reads

| In scope | Checked against |
|---|---|
| `docs/wiki/` built pages (How to Play, Mechanics, Story) | the code on `main`: the files a page cites, and what the game does |
| `docs/wiki/Mechanics/Design-Notes/` | the GitHub issues each page names (the issue wins), and the code once an issue is built |
| `docs/issue-*.md`, `docs/docs-audit.md` | labels, paths, commands and API routes in the repository |
| `README.md`, `CLAUDE.md` | the code, the scripts in `package.json`, the workflows |

Out of scope: `docs/setup-bot-prompt.md` (a record of the first setup, not a
description of now), `docs/retro/` (each ledger is a record of its week) and
`docs/screens/` (pictures; retaking them is its own work).

## 1. Find what changed

- **Since when:** the merge of the last pull request labelled `docs-audit`.
  If there is none, the last 8 days.
- **Changed code:** files under `src/`, `scripts/`, `package.json` and
  `.github/` changed by commits on `main` since then.
- **Changed issues:** issues closed or edited since then that a Design Notes
  page names.

## 2. Pick the pages

1. **Touched:** every in-scope page that cites a changed file, names a
   changed issue, or describes a mechanic those commits changed. Use the
   commits' titles and diffs, not only file names.
2. **Rotation:** list the remaining wiki pages, sorted by path, and take
   every page whose position modulo 4 equals the ISO week number modulo 4.
   The whole wiki is read about once a month even when nothing touches it.
3. **Always:** `README.md`, `CLAUDE.md` and the `docs/issue-*.md` files.

Skip any file an open pull request is changing; it is checked next week.

## 3. Check each page

A page is wrong when it says something the code or the issue contradicts:

- a file, function, label, key, command or path that does not exist or was
  renamed;
- a number (a cost, a time, a count) that differs from the code;
- a behaviour the code does differently, or no longer has;
- a Design Notes section whose issue has since changed what it says;
- a Design Notes piece whose issue is closed: the mechanic is built, so what
  it says moves to the page that describes the built mechanic (with the
  numbers the code really uses), and the Design Notes page keeps only what
  is still unbuilt.

Not wrong: wording, style, things a page leaves out, a story page's
**Planned / ideas** section, Design Notes for issues still open.

For each finding, decide which side is right:

- **The code is right** (it changed on purpose: a merged pull request or a
  closed issue says so, or the page is simply out of date): fix the page.
- **Cannot tell**, or **the page describes what the code should do and the
  code looks wrong**: do not edit. File an issue (step 5).

## 4. Fix

- One branch, one pull request for the week, titled
  `docs: weekly docs audit (<YYYY-MM-DD>)` and labelled `docs-audit`.
- Touch only the in-scope files. Never `src/`, `scripts/` or `.github/`.
- Keep the wiki's conventions (`docs/wiki/About-This-Wiki.md`): breadcrumbs,
  spoiler blocks, cited source files. Run `npm run wiki:links` after any wiki
  change, commit what it rewrites, then `npm run wiki:check`.
- The body lists each change: the page, what it said, what the code says
  (file and line), and the commit or issue that changed it.
- Open it as a draft. When its first `agent-review` and `pr-title` runs have
  finished, mark it ready and turn on auto-merge with the squash method.
  Marking it ready while they are still running cancels them, and the
  cancelled run can hold up the merge.
- Handle the review as `docs/issue-agent.md` step 7 says, advisory notes
  included.

If nothing needs fixing, open no pull request.

## 5. Issues for what it cannot fix

One issue per finding it should not settle itself, labelled `docs-audit` and
`documentation`, plus `bug` when the code looks wrong. Say what the page
says, what the code does (file and line), and the question. At most five a
week; the rest wait for next week.

Deep triage reads these but never approves them: the owner decides.

## 6. Report

If it opened a pull request or filed an issue, send the owner one push
notification: the pull request, the issues, and how many pages it read.
Otherwise send nothing.

## 7. Log the run

Before the session ends, however it ends, add its entry to the run log:
`docs/issue-run-log.md` says when, where and what. This is the one comment
this task makes outside the issues it is working on.

## Never

- Change code, tests, workflows or `docs/setup-bot-prompt.md`.
- Delete a wiki page. Moving built content out of Design Notes is fine; a
  page that would be left empty stays, with a line saying where its content
  went, for the owner to remove.
- Edit a file another open pull request is changing.
- Add `approved` or `agent-ready`, or comment on issues other than its own
  and the run log.
