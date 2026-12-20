# Work: Dustin Simulator overlay

Read after `.factory/guides/work.md`. Adds to it; never relaxes it.
`CLAUDE.md` holds how to build, run the smoke groups, title and merge.

## Read first

- For story work, the rules in #30 (the story bible) under "Rules for every
  one of them".
- `scripts/smoke.cjs` around the parts the issue touches, and the smoke
  pitfalls in `CLAUDE.md` ("What passes on a fast machine can fail on CI").

## Build

- A change to how the game behaves comes with a change to
  `scripts/smoke.cjs` that waits on game state, never on the clock.
- New save data goes under `save.story`. Nothing in the save changes shape.
- A player-visible feature gets its paragraph in the README in the same
  pull request.
- A new smoke section goes where `--section` can start it alone, when its
  group allows: first in an `async function` listed in `PARTS`, with
  `section('...')` at that function's top level, two spaces in.
  `sectionPlan` reads the order from the file's text and misses any other.
- `commands.test_affected`: run the group or groups of `scripts/smoke.cjs`
  the change touches when it reaches past the first few sections
  (`npm run smoke -- --only=house,ending`). The whole run is CI's: its five
  `smoke (...)` jobs are required checks.
- The title decides the release (`CLAUDE.md`, "A merge can also cut a
  release"): pick its type for what a player would notice.

## Never

- Change the shape of the save, or put new save data outside `save.story`.
