# Local learnings

Facts about this project that sessions kept having to learn, which the
project retro decided stay here rather than go to the factory. Every task
reads this file after its guide and overlay. The project retro adds to it
and cuts from it (`.factory/guides/retro-project.md`, step 5); the fleet
retro reads it to find rules two projects learned separately.

One line each, newest first, with the retro ledger that added it:

- Smoke in a cloud session (`2026-12-20.md`): `smoke:fast` takes about 10
  minutes there, not two, and `--only=house` about 15, so run them in the
  background with a limit of 30 minutes or more. `smoke:fast` fails #280's
  check ("and loaded again, the save is empty") some of the time, on `main`
  too, more often in the primary checkout than in a git worktree: run it
  once more, add the sighting to #280, and go by the run that passed.
