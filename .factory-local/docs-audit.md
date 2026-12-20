# Docs audit: Dustin Simulator overlay

Read after `.factory/guides/docs-audit.md`. Adds to it; never relaxes it.

## In scope

| In scope | Checked against |
|---|---|
| `docs/wiki/` built pages (How to Play, Mechanics, Story) | the code on `main`: the files a page cites, and what the game does |
| `docs/wiki/Mechanics/Design-Notes/` | the GitHub issues each page names (the issue wins), and the code once an issue is built |
| `docs/issue-*.md`, `docs/docs-audit.md` | labels, paths, commands and API routes in the repository |

## Rotation

The wiki pages under `docs/wiki/`.

## Out of scope

- `docs/setup-bot-prompt.md`: a record of the first setup, not a
  description of now.
- `docs/retro/`: each ledger is a record of its week.
- `docs/screens/`: pictures; retaking them is its own work.

## Conventions

- Keep the wiki's conventions (`docs/wiki/About-This-Wiki.md`): breadcrumbs,
  spoiler blocks, cited source files. Run `npm run wiki:links` after any wiki
  change, commit what it rewrites, then `npm run wiki:check`.

## Not findings

- A story page's **Planned / ideas** section.
- Design Notes for issues still open.
- What an open `approved` issue already asks for: it is the work queue's.
  Name the issue in the pull request's body, and leave the fix to it.

## Never

- Edit `docs/setup-bot-prompt.md`.
