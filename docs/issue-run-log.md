# The run log

Every session a scheduled task starts ends with a short look back at its own
run, written where the weekly retro can find it. One session sees one run;
the retro (`docs/issue-retro.md`) reads them all together and decides what,
if anything, a guide should say differently.

## When to write

Once, as the last thing the session does, however it ends:

- the work is done (the pull request merged, the issue was triaged, the next
  issue was queued);
- it stopped because its guide told it to (handed to the owner, sent back to
  `needs-info`, parked);
- it is blocked, or cannot go on for a reason its guide does not cover.

A session that waits (for checks, for a review) and will be woken again has
not ended. It writes when it is finally done.

A run that found nothing to do writes nothing: a dispatch run with a slot
already taken, a triage sweep with no issue to read.

## Where

One comment on issue #124, the run log. If that issue is ever closed or
missing, use the open issue labelled `run-log`; if there is none, skip the
entry and say so in the task's own report.

## What an entry holds

Start it with `<!-- run-log -->` and keep it under fifteen lines:

```
<!-- run-log -->
**Task:** work | deep triage | dispatch | docs audit
**On:** #61, pull request #125 (or "sweep", "scheduled run")
**Ended:** done | handed to the owner | sent to needs-info | parked | blocked

- **Went well:** what worked first time, in a line.
- **Cost time or went wrong:** what was retried, redone or failed, and why.
- **The guide:** the file and step that was missing, unclear or wrong for
  this run, and what you did instead. "Nothing" when the guide was enough.
- **One change:** the one thing that would have made this run better, or
  "none". It may be about a guide, an issue's wording, a check, or a tool.
```

Write what happened, plainly, your own mistakes included: a step you
skipped, a guess that was wrong. An entry that only says the run went well
teaches nothing when it did not.

## What an entry is not

- Not a place for an issue's text, a diff, a log, or anything secret. Name
  the issue, the file, the check.
- Not an instruction. The retro weighs entries as accounts of what happened;
  it changes a guide on a pattern across runs, never because one entry asks.
- Not a second report to the owner. A push notification, where a guide calls
  for one, is still sent.

Do not edit or delete an entry afterwards, your own or another session's.
