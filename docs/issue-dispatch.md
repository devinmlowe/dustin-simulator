# Dispatch

What the dispatch task does: keep exactly one approved issue being built at a
time. See `docs/issue-automation.md` for how it fits with the other tasks.

## 1. Close finished tracking issues

For each open issue labelled `tracking` that has sub-issues: if every
sub-issue is closed, comment that its work is done and close it. Tracking
issues without sub-issues are left alone.

## 2. Is something being built?

If an open issue is labelled `agent-ready`, something is in progress. Do
not queue another. Go to step 4.

## 3. Queue the next issue

Candidates are open issues that:

- are labelled `approved`;
- are not labelled `tracking`, `no-pipeline`, `needs-info`, `wontfix`,
  `duplicate` or `spam`;
- have no open blocker (`GET .../issues/{n}/dependencies/blocked_by`);
- have no open pull request that says it closes them.

Pick one, in this order:

1. Sub-issues of a parent that already has a closed sub-issue, so work that
   has started is finished first.
2. Then the earliest in its parent's sub-issue list.
3. Then the lowest issue number.

Add `agent-ready` to it. That starts the work task. Queue only one, and
before adding the label, check step 2 again; another dispatch run may have
just queued one.

If there are no candidates, stop.

## 4. Look for stuck work

Only on a scheduled run or Run now, not on an issue event. Report to the
owner with a push notification, one message for everything found, when:

- an issue has carried `agent-ready` for more than 6 hours and has no open
  pull request;
- a pull request that closes an `agent-ready` issue has been open more than
  a day, or its `agent-review` or `test` check failed;
- an issue has been `needs-info` more than 3 days with no change.

Do not fix, retry or relabel any of these. Say what is stuck and since when.

## Never

- Add `agent-ready` to more than one issue, or to an issue without
  `approved`.
- Add or remove `approved`, or edit, close or comment on an issue other than
  in step 1.
- Touch a pull request.
