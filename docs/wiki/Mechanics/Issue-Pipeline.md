[Home](../Home.md) › [Mechanics](Mechanics.md)

# Issue Pipeline

How an issue gets from opened to merged without a person doing the work, and the changes made to that pattern over time. Other repositories copy this pipeline from here, so a change to it is recorded below before they pick it up.

The guides in the repository are the source of truth: `docs/issue-automation.md` for the whole pipeline, and one `docs/issue-*.md` file for each task.

## The stages

| Stage | Runs | What it does |
| --- | --- | --- |
| First read | on every new issue (`.github/workflows/issue-triage.yml`) | A model adds kind and area labels, asks for what is missing, and points at a possible duplicate. It skips an issue opened with `no-pipeline`. |
| Deep triage | scheduled | Reads each new issue against the code and marks it `approved` or `needs-info`. |
| Dispatch | scheduled, and when an issue closes | Queues one approved issue at a time with `agent-ready`. |
| Work | when `agent-ready` is added | Builds the issue and opens a pull request that merges itself. Parks it with `needs-owner` if it cannot finish cleanly. |
| Retro | weekly | Counts wins and losses, reads the retro notes, and changes a guide where the record shows it caused a loss. |

`no-pipeline` keeps an issue out of every stage. Each session that has something to report files a **retro note**: an issue labelled `retro-note` and `no-pipeline`, read only by the weekly retro.

## Pattern changes

Newest first. Each entry says what changed, why, and what a repository copying the pipeline has to change to match.

### 2026-12-07: retro notes stop adding noise

Issue #253.

- **What changed:**
  - The first read stops before calling the model when an issue is opened with `no-pipeline`. Before this, every retro note got a model call and a kind label such as `spam`, `needs-info` or `bug`.
  - A quiet run files no retro note. A run is quiet when it ended as its guide intends, nothing was retried or failed, nobody else touched its pull request, and it has nothing to suggest. Before this, every run filed one. About half were `dispatch: queued #N` or `work on #N: done` notes with nothing in them, and the retro declined each of those it read.
- **Why:** the notes never reached the work queue, but they filled the issue list with issues labelled as spam. The quiet ones gave the retro nothing to weigh. The retro counts wins from GitHub's own record.
- **To copy it:**
  - In `issue-triage.mjs`, add the `no-pipeline` check after the bot check.
  - In `docs/issue-retro-notes.md`, add the "quiet run" paragraph under "When to write".
  - Repeat the matching lines in `docs/issue-automation.md`.
  - Nothing changes for deep triage, dispatch, work or the retro.

## See also

- [Build CI and Releases](Build-CI-and-Releases.md)
- [About This Wiki](../About-This-Wiki.md)

<!-- backlinks:start -->
## Linked from

- [Mechanics](Mechanics.md)
<!-- backlinks:end -->
