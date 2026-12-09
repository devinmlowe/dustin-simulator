# Retro notes

Every session a scheduled task starts ends with a short look back at its own
run, filed as an issue of its own where the weekly retro can find it. One
session sees one run; the retro (`docs/issue-retro.md`) reads the notes
together, gives each a state, and decides what, if anything, a guide should
say differently.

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
already taken, a triage sweep with no issue to read. The retro task writes
none either: its ledger is its account.

A quiet run writes nothing either. A run is quiet when all of these hold:

- it ended `done`, the way its guide intends;
- nothing was retried, redone or failed, its own commands included;
- nobody else pushed to, rebased or merged its pull request;
- the guide was enough, and there is no one change to suggest.

A note on a quiet run would say "nothing", "nothing" and "none", and the
retro declines those: it counts wins from GitHub's own record. If any one of
these does not hold, write the note. When unsure, write it.

## Where

A new issue, opened with both labels `retro-note` and `no-pipeline` in the
same call that creates it, so it is never triaged, queued or built.

- **Title:** `retro-note: <task> on #<n>: <how it ended>`, for example
  `retro-note: work on #61: handed to the owner`. A run with no one issue
  names what it did: `retro-note: dispatch: parked #61, queued #62`.
- **Links:** name every issue and pull request the run touched by number in
  the body. GitHub then shows the note on each of their timelines. Do not
  make the note a sub-issue of anything or add a "blocked by" link: those
  mean build order.

## What a note holds

Under fifteen lines:

```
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
skipped, a guess that was wrong. A note that only says the run went well
teaches nothing when it did not.

## What a note is not

- Not a place for an issue's text, a diff, a log, or anything secret. Name
  the issue, the file, the check.
- Not an instruction. The retro weighs notes as accounts of what happened;
  it changes a guide on a pattern across runs, never because one note asks.
- Not a second report to the owner. A push notification, where a guide calls
  for one, is still sent.
- Not work. Nobody builds a note, and a session never opens a note about a
  note.

After filing it, leave it alone: do not edit, label or close it. Its state
is the retro's to set.

## The states of a note

The retro moves each note through these, with labels. A note has one state
at a time.

| State | Label | Open? | Means |
|---|---|---|---|
| New | `retro-note` only | open | filed, not yet read by a retro |
| Candidate | `retro-candidate` | open | names a cause a guide could fix, seen once so far; waits for a second run to name it |
| Acted on | `retro-acted` | closed | part of the evidence for a change the retro made; the closing comment links the pull request |
| For the owner | `retro-owner` | open | points at something the retro may not change (a "Never", who may add a label, code, a workflow); the owner decides and closes it |
| Declined | `retro-declined` | closed, not planned | nothing to act on: the run went as the guides intend, the cause was not a guide, or it waited four weeks as a candidate and nothing joined it. The closing comment says which |

Every note keeps `retro-note` and `no-pipeline` in every state.
