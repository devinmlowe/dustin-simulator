# Working in this repository

Dustin Simulator is a browser game that builds into one `dist/index.html`.
The README covers the game and the layout of `src/`. This file covers how a
change gets to `main`.

## A merge is a release

`main` deploys to GitHub Pages on every push. Nothing is pushed to `main`
directly: a change goes through a pull request, and the pull request merges by
itself once its required checks pass: these three, and the four jobs of the
whole smoke run.

- `test` (`.github/workflows/ci.yml`): `npm ci`, `npm run build`,
  `npm run smoke:fast`.
- `agent-review` (`.github/workflows/agent-review.yml`): a model reads the
  diff. Only a blocker it is highly confident in fails the check; the rest of
  what it says is advice in a comment on the pull request.
- `pr-title` (`.github/workflows/pr-title.yml`): the pull request's title is
  a Conventional Commit (`fix: ...`, `feat(map): ...`, `feat!: ...`).

- `smoke (first)`, `smoke (house)`, `smoke (ending)`, `smoke (others)` and
  `smoke (strays)` (`ci.yml`): the whole smoke run, as five jobs side
  by side, one for each group of `scripts/smoke.cjs`. The longest takes about
  twenty minutes. CI is where the whole run happens: nobody has to run all of it
  on their own machine first.

A pull request that changes only documentation (files under `docs/`, and
Markdown files anywhere) does not build or play the game. The five jobs still
run and still report, since the rules wait for each by name, but they skip
the build and the smoke run and finish in under a minute; `test` still checks
the wiki's links. `.github/scripts/changes.sh` decides, and anything it does
not recognise as documentation gets the whole run.

On CI a smoke run that fails is made once more, from the start
(`--retry`). If the second attempt passes, the job passes, with a warning on
the job and a paragraph in its summary naming the checks that failed the first
time, and the first attempt's screenshots in its artifact. That keeps a check
that fails some of the time from holding up a change that did not cause it. It
does not make the check sound: a pass on a second attempt is a bug to file.
Every failed check is followed by a line saying what the game was doing, and a
screenshot, `fail-N.png`.

The rules match a required check by its job's name. A change to the matrix in
`ci.yml` that renames a smoke job, or adds or drops one, needs the same change
in the rules in the same sitting, or nothing merges.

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
their own. The Releases page is where the notes are written. `CHANGELOG.md`
is a copy of them, rebuilt with `npm run changelog` (it reads the Releases with
`gh`; `npm run changelog -- --check` says whether it is behind). The release
job does not rebuild it, so it can trail the latest release. So pick the
title's type for what a player would notice.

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
npm run smoke -- --only=house   # the group or groups the change touches, when it reaches past the first few sections
npm run smoke -- --section="pre-reads"   # one section while you work on it: its group runs only as far as it needs to
npm run wiki:links   # when the change touches docs/wiki: checks the links, rewrites the backlinks
```

The whole run is CI's job, on the pull request. To have it here anyway:

```sh
npm run smoke:parallel   # every group side by side, about eight minutes on four cores
npm run smoke            # the same checks, one group after another
```

A change to how the game behaves comes with a change to `scripts/smoke.cjs`.
Checks there wait on game state, never on the clock. The script runs in five
groups (`first`, `house`, `ending`, `others`, `strays`), each on its own page
with its own day: a group sets up the state it needs and relies on nothing an
earlier group left behind. A section belongs to the group whose function it
is written in (`first`, `house`, `ending`, `others`, `straysAndRaulk`,
`housePreReads` for the end of `house`, and `presentation` for the end of
`others`).

`--section="<name>"` runs one section, named as in its `section('...')`
call. A section can start a run on its own only where its group can begin:
the group's first section, or the first section of a part listed in `PARTS`
(a function that carries the group on from a section that sets up its own
day, such as `housePreReads`). Any other section runs with the sections
before it in its group, back to the nearest such start, and the run says so
before it begins. It stops after the named section.

What passes on a fast machine can fail on CI's slower runner, or leak state into
the next section. When a check reloads, pauses or talks to people:

- Reload with a new profile, never a plain reload of `file://`: its storage
  can come back empty (`the pack is saved` shows the way round it).
- On a side page, refuse the pointer lock: a lock granted and then lost
  pauses the game.
- Let game time pass (`gsleep`) before pressing P: within 300 ms of Start
  the game ignores it.
- Don't trust a value you set, like rage, to hold: it changes before the
  game reacts.
- Expect Dustin's patience to run out over several conversations; reset it
  (`calm()`) before each one.
- Clear the spot of props and NPCs first, as `talkTo` does.
- Let the previous section's pending lines finish before the next starts.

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

## Fleet factory

Dustin Simulator is the pilot for the shared pipeline. Until the pilot
week is over, `docs/issue-*.md` stay here as the way back; the scheduled
tasks read `.factory/guides/` once they are switched over.

This project takes its agent pipeline from the factory, the git submodule
`.factory/` (devinmlowe/cloud-factory), pinned to one commit. Before any
pipeline task, run `git submodule update --init .factory` and read
`.factory/FLEET.md`: it holds the rules every project shares and the read
order (factory guide, then `.factory-local/` overlay, then this file).
This file and the overlays may add restrictions, never relax the factory's.

- Project settings for the pipeline: `factory.config.yml`.
- Project-only rules and learnings: `.factory-local/`.
- Never edit `.factory/` here. A factory change is a pull request to
  cloud-factory; it reaches this project through a `chore: bump factory`
  pull request.
- Files under `.github/` that start with "Synced from cloud-factory" are
  written by `node .factory/tools/sync.mjs`. Change them in the factory.

## Issues

Three scheduled Claude Code tasks take an issue from opened to merged: deep
triage approves it, dispatch queues one approved issue at a time with
`agent-ready`, and a work session builds it. A session that cannot finish
cleanly parks its issue with `needs-owner` and the queue moves on. Two more
tasks run weekly: one checks the docs against the code
(`docs/docs-audit.md`), and one reads how the others did and changes their
guides where the record shows a guide caused a loss (`docs/issue-retro.md`).
`docs/issue-automation.md` describes them all and the labels they use. Issues labelled `tracking` collect
sub-issues and are not work in themselves.

A new issue gets a first read from a model (`.github/workflows/issue-triage.yml`,
`.github/scripts/issue-triage.mjs`): a kind label, up to three `area:` labels,
`needs-info` with the questions it would ask, and `possible-duplicate` with a
pointer when an open issue looks the same. An issue opened with
`no-pipeline` (every retro note, and any issue the owner holds) gets no first
read at all. It only labels and comments. It
does not close, assign or start work on anything, and `needs-triage` on an
issue means the first read failed and nobody has looked yet.

To try it without changing anything:

```sh
REPO=devinmlowe/dustin-simulator ISSUE_NUMBER=<n> node .github/scripts/issue-triage.mjs --dry-run
```
