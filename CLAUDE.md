# Working in this repository

Dustin Simulator is a browser game that builds into one `dist/index.html`.
The README covers the game and the layout of `src/`. This file covers how a
change gets to `main`.

## A merge is a release

`main` deploys to GitHub Pages on every push. Nothing is pushed to `main`
directly: a change goes through a pull request, and the pull request merges by
itself once three required checks pass.

- `test` (`.github/workflows/ci.yml`): `npm ci`, `npm run build`,
  `npm run smoke:fast`.
- `agent-review` (`.github/workflows/agent-review.yml`): a model reads the
  diff. Only a blocker it is highly confident in fails the check; the rest of
  what it says is advice in a comment on the pull request.
- `pr-title` (`.github/workflows/pr-title.yml`): the pull request's title is
  a Conventional Commit (`fix: ...`, `feat(map): ...`, `feat!: ...`).

The whole smoke run also happens, as four jobs side by side, one for each
group of `scripts/smoke.cjs`: `smoke (first)`, `smoke (house)`,
`smoke (ending)` and `smoke (others,strays)`. The longest takes about 13
minutes on CI. They are not required. Look at them anyway.

## A merge can also cut a release

The pull request's title becomes the squash commit on `main`, and once `test`
and every `smoke (...)` job pass on that push, the `release` job in `ci.yml` reads the
Conventional Commits since the last `v*` tag with git-cliff (`cliff.toml`):
`fix` makes a patch release, `feat` a minor one, and a `!` after the type
(`feat!: ...`, `fix(save)!: ...`) a major one. The squash commit carries the
title only, with a blank message, so a `BREAKING CHANGE:` footer in the pull
request's description never reaches `main`: the `!` in the title is the only
way to mark a breaking change. It tags the commit and publishes a GitHub Release with the
notes and the built game, `dist/index.html` as `dustin-simulator-vX.Y.Z.html`,
the same file Pages deploys. `chore`, `ci`, `docs`, `test` and dependency bumps release nothing on
their own. No CHANGELOG file is committed; the notes live on the Releases page.
So pick the title's type for what a player would notice.

To see what the next release would be, without publishing anything:

```sh
npx git-cliff@2.14.2 --bump --unreleased --strip all   # the notes
npx git-cliff@2.14.2 --bumped-version                   # the version
```

Empty notes mean no release, even when `--bumped-version` prints a version.

The rules on `main` live in the repository's settings, not in a workflow.
`.github/rulesets/main.json` is a copy of them that Settings, Rules, Rulesets
can import. The repository's admins can bypass them, which is how the owner
merges what the agent reviewer will not pass.

## Before you push

```sh
npm ci
npm run build
npm run smoke:fast   # about two minutes
npm run smoke        # the whole thing, when the change touches anything past the first few sections
npm run smoke:parallel   # the same checks, its five groups side by side: about a third of the time
npm run wiki:links   # when the change touches docs/wiki: checks the links, rewrites the backlinks
```

A change to how the game behaves comes with a change to `scripts/smoke.cjs`.
Checks there wait on game state, never on the clock. The script runs in five
groups (`first`, `house`, `ending`, `others`, `strays`), each on its own page
with its own day: a group sets up the state it needs and relies on nothing an
earlier group left behind. `npm run smoke -- --only=house` runs one.

## Opening the pull request

1. Push the branch and open the pull request.
2. When you consider it finished, mark it ready for review and turn on
   auto-merge with the squash method. Turn it on yourself, as the owner's
   session: a merge that a workflow's own token sets off does not start the
   Pages deploy.
3. If `agent-review` blocks, read its comment. Fix what is real and push; the
   review runs again on the new commit. If the finding is wrong, say why in a
   comment on the pull request and leave the merge to the owner. Do not reword
   the diff or the description to talk the reviewer round.

## What the agent reviewer never passes

These fail `agent-review` whatever the diff says, and wait for the owner to
merge by hand:

- anything under `.github/` (the workflows, the review script, the review
  guidelines);
- a pull request from anyone but the owner, or from a fork;
- a diff too large for the reviewer to read.

So keep a change to the machinery in a pull request of its own, apart from
changes to the game.

## Trying the reviewer locally

```sh
REPO=devinmlowe/dustin-simulator PR_NUMBER=<n> node .github/scripts/agent-review.mjs --dry-run
```

It prints the comment and posts nothing. It needs `GH_TOKEN` and
`OPENROUTER_API_KEY`. In a Claude Code cloud session on the `dustin-sim`
environment, the network supplies both: set `OPENROUTER_API_KEY=proxy-injected`
and `NODE_USE_ENV_PROXY=1` for that command.

## Issues

Three scheduled Claude Code tasks take an issue from opened to merged: deep
triage approves it, dispatch queues one approved issue at a time with
`agent-ready`, and a work session builds it. A fourth, weekly, checks the
docs against the code (`docs/docs-audit.md`). `docs/issue-automation.md`
describes them all and the labels they use. Issues labelled `tracking` collect
sub-issues and are not work in themselves.

A new issue gets a first read from a model (`.github/workflows/issue-triage.yml`,
`.github/scripts/issue-triage.mjs`): a kind label, up to three `area:` labels,
`needs-info` with the questions it would ask, and `possible-duplicate` with a
pointer when an open issue looks the same. It only labels and comments. It
does not close, assign or start work on anything, and `needs-triage` on an
issue means the first read failed and nobody has looked yet.

To try it without changing anything:

```sh
REPO=devinmlowe/dustin-simulator ISSUE_NUMBER=<n> node .github/scripts/issue-triage.mjs --dry-run
```
