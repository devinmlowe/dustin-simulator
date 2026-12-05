# Dispatch

What the dispatch task does: keep exactly one approved issue being built at a
time, and keep that one slot from being held by work nobody is doing. See `docs/issue-automation.md` for how it fits with the other tasks.

## 1. Close finished tracking issues

For each open issue labelled `tracking` that has sub-issues: if every
sub-issue is closed, comment that its work is done and close it. Tracking
issues without sub-issues are left alone.

## 2. Free a slot that is held but not worked

`agent-ready` means a session is working the issue now. A work session that
hands its pull request to the owner gives the label up itself
(`docs/issue-agent.md`, "Handing it to the owner"). This step catches the
ones that did not: a session that never started, or one that ended without
saying so.

For each open issue labelled `agent-ready`, take the first that applies:

- **No open pull request says it closes the issue, and the label was added
  more than 6 hours ago** (the issue's timeline has the time). If no comment
  on the issue starts with `<!-- dispatch-retry -->`, start it once more:
  remove `agent-ready`, add it again, and comment
  `<!-- dispatch-retry -->` with a line saying the work session was started
  again. That issue is still being built: go to step 5. If such a comment is
  already there, the second start failed too: park the issue.
- **An open pull request closes it, and for 6 hours that pull request has
  had no new commit and no new comment, with no check still running.** Park
  the issue.

To **park** an issue: remove `agent-ready`, add `needs-owner`, keep
`approved`, and comment on the issue with what was found and since when.
Leave its pull request as it is. A parked issue is the owner's: it comes back
when its pull request merges, or when the owner removes `needs-owner`.

## 3. Is something being built?

If an open issue is still labelled `agent-ready`, something is in progress.
Do not queue another. Go to step 5.

## 4. Queue the next issue

Candidates are open issues that:

- are labelled `approved`;
- are not labelled `tracking`, `no-pipeline`, `needs-info`, `needs-owner`,
  `wontfix`, `duplicate` or `spam`;
- have no open blocker (`GET .../issues/{n}/dependencies/blocked_by`);
- have no open pull request that says it closes them.

A parked issue holds back only the issues its "blocked by" links name. Its
later siblings in a parent's list are still candidates.

Pick one, in this order:

1. Sub-issues of a parent that already has a closed sub-issue, so work that
   has started is finished first.
2. Then the earliest in its parent's sub-issue list.
3. Then the lowest issue number.

Add `agent-ready` to it. That starts the work task. Queue only one, and
before adding the label, check step 3 again; another dispatch run may have
just queued one.

If there are no candidates, stop.

## 5. Report

Only on a scheduled run or Run now, not on an issue event. Send the owner one
push notification, one message for everything, when this run:

- parked an issue, or started a work session again (step 2);
- found a pull request that closes an `agent-ready` issue with a failed
  `agent-review`, `test` or `smoke (...)` check;
- found an issue that has been `needs-owner` or `needs-info` more than 3 days
  with no change.

Say what happened or what is waiting, and since when. Beyond step 2, do not
fix, retry or relabel anything.

## Never

- Add `agent-ready` to more than one issue, or to an issue without
  `approved`.
- Add or remove `approved`, or edit or close an issue other than in step 1.
- Comment on an issue other than in steps 1 and 2, or remove `agent-ready`
  other than in step 2.
- Remove `needs-owner`. Only the owner does.
- Touch a pull request.
