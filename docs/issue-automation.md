# Issue automation

Three Claude Code scheduled tasks take an issue from opened to merged, and a
fourth keeps the documentation in step with the code. Each is a cloud
session started by a GitHub event or a schedule, and each follows one file
in this folder, read from `main`.

| Task | Started by | Follows | Moves the issue to |
|---|---|---|---|
| Deep triage | issue opened; sweep every 6 hours | `docs/issue-triage-deep.md` | `approved`, or `needs-info` |
| Dispatch | issue closed; every 6 hours | `docs/issue-dispatch.md` | `agent-ready` (one at a time); `needs-owner` for work gone quiet |
| Work | `agent-ready` added | `docs/issue-agent.md` | a pull request that auto-merges, which closes the issue; or `needs-owner` |
| Docs audit | weekly | `docs/docs-audit.md` | a `docs:` pull request fixing what drifted; `docs-audit` issues for what it cannot settle |

The first read by `.github/workflows/issue-triage.yml` (kind and area labels)
still runs on every new issue, before deep triage looks at it.

## Labels

- `approved`: cleared for autonomous work. Deep triage adds it to the owner's
  own issues when it finds no open questions; the owner adds it by hand to
  anyone else's. Nothing without it is ever built.
- `agent-ready`: the one issue a session is building now. Only the
  dispatcher adds it (or the owner, by hand, to jump the queue). The work
  session gives it up when it hands its pull request to the owner, and the
  dispatcher takes it off work that has gone quiet, so the label never holds
  the queue for work nobody is doing.
- `needs-owner`: parked. A work session could not finish it cleanly (the
  reviewer blocked on something it thinks is wrong, a check fails for a
  reason outside the change), or the dispatcher found it quiet for 6 hours.
  Its pull request stays open for the owner, and the queue moves on to the
  next issue. It comes back when that pull request merges, or when the owner
  removes the label. Only the owner removes it.
- `needs-info`: a question is open. It takes the issue out of the queue until
  the owner edits the issue and deep triage reads it again.
- `review-followup`: filed by a work session from an `agent-review` note
  that was real but outside its issue. Deep triage reads it but never
  approves it; the owner adds `approved` to the ones worth building.
- `docs-audit`: on the weekly docs pull request, and on issues the audit
  files when a page and the code disagree and it cannot tell which is right.
  Deep triage never approves those issues; the owner decides.
- `from-game`: sent from the feedback form in the game (README, "Feedback
  from inside the game"). Its body starts with `<!-- from-game -->`, which
  counts the same as the label. Deep triage reads it but never approves it,
  whoever opened it; the owner adds `approved` to the ones worth building.
- `tracking`: collects sub-issues; never built. The dispatcher closes it when
  every sub-issue is closed.
- `no-pipeline`: the owner handles it by hand, usually because the change is
  under `.github/`, which work sessions never touch. Deep triage, dispatch
  and the work task all leave it alone. The owner adds it.

Order lives in GitHub's sub-issues: a parent's sub-issue list is the build
order, and "blocked by" links say what must close first.

## Setting up the tasks

All four, at claude.ai/code/routines: repository
`devinmlowe/dustin-simulator`, cloud environment `dustin-sim`, no
connectors. The instructions for each are one line:

> Read `docs/<file>` on `main` in devinmlowe/dustin-simulator and follow it.

| Task | Triggers |
|---|---|
| Deep triage | GitHub event: Issues, `opened`; Schedule: cron `CRON_TZ=America/Chicago 53 */6 * * *` |
| Dispatch | GitHub event: Issues, `closed`; Schedule: cron `23 */6 * * *` |
| Work | GitHub event: Issues, `labeled`, label filter `agent-ready` |
| Docs audit | Schedule: cron `CRON_TZ=America/Chicago 37 21 * * 0` (Sundays, 9:37 PM) |

A task takes one GitHub event trigger, plus a schedule. So:

- A reopened issue is read by the next sweep, not at once.
- An issue filed by a Claude session (through the Claude GitHub App) did
  not start deep triage when it was opened (#90), though a label added the
  same way does start the work task. The sweep every 6 hours picks such
  issues up; most issues here are filed that way, from design sessions.
- An issue approved while nothing is being built waits for the next
  dispatch run, at most 6 hours. When something is being built, the merge
  that closes it starts dispatch straight away.
- When a work session parks its issue (`needs-owner`), nothing closes, so
  the next issue is queued by the next dispatch run, at most 6 hours later.
- A work session that never starts, or ends without a word, is noticed by a
  dispatch run once the label is 6 hours old. Dispatch starts it once more;
  if that fails too, it parks the issue and queues the next.

**Run now** on deep triage sweeps every open issue; on dispatch it queues the
next issue if nothing is being built.

## The owner's side

- Write issues as before. An issue of yours with its design settled is
  approved and queued without anything more from you.
- To answer a `needs-info` question: edit the issue body, then remove
  `needs-info`. The next deep-triage sweep reads it again, or press **Run
  now** on deep triage to have it read straight away.
- To stop everything: disable the dispatch task. Work in progress finishes;
  nothing new starts.
- To put an issue first: add `agent-ready` to it yourself while nothing else
  carries it.
- A `needs-owner` issue is waiting for you: its pull request says what is
  unresolved. Merge it, or fix and merge it, and the issue closes. To have a
  session build it again from the start instead, close the pull request and
  remove `needs-owner`.

## What this cannot enforce

Every session acts on GitHub as the owner, so a label cannot prove whether
the owner or a session added it. The rules on labels hold because these
files say so. The hard limits are elsewhere: the required checks, the agent
reviewer, and `.github/` changes waiting for the owner to merge by hand.

A merge is a release, and approved work reaches Pages with only the agent
reviewer having read it.
