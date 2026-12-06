#!/usr/bin/env bash
# Says whether this run needs the game built and played: game=true or
# game=false, as a step output.
#
# game=false only when every changed file is documentation (anything under
# docs/, or a Markdown file anywhere). Anything else, and anything this script
# cannot work out, is game=true: the list below names what is safe to skip, so
# a path nobody thought of still gets the whole run.
#
# The jobs in ci.yml are required checks, matched by name, so they always run
# and always report. What this output turns off is their slow steps.
#
# Needs a checkout with fetch-depth: 2. On a pull request the checkout is the
# merge commit, whose first parent is the base branch. On a push, BEFORE is
# the commit the branch pointed at before it.
set -u

if [ "${EVENT:-}" = "pull_request" ]; then base='HEAD^1'; else base="${BEFORE:-}"; fi

game=true
if [ -n "$base" ] && files=$(git diff --name-only "$base" HEAD 2>/dev/null) && [ -n "$files" ]; then
  if ! printf '%s\n' "$files" | grep -qvE '^docs/|\.md$'; then game=false; fi
fi

if [ "$game" = false ]; then
  echo "Only documentation changed: the build and the smoke run are skipped."
else
  echo "The game, its tests or its machinery changed, or the change could not be read: the whole run."
fi
[ -n "${GITHUB_OUTPUT:-}" ] && echo "game=$game" >> "$GITHUB_OUTPUT"
exit 0
