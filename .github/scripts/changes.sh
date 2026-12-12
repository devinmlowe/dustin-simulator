#!/usr/bin/env bash
# Synced from cloud-factory (ci/scripts/changes.sh) by tools/sync.mjs. Edit it in the factory, not here.
# Says whether this run needs the whole build and test run: full=true or
# full=false, as a step output (also written as game=..., the name Dustin
# Simulator's ci.yml reads).
#
# full=false only when every changed file is documentation: it matches
# ci.docs_paths in .github/factory.json (an extended regex, written by
# tools/sync.mjs from factory.config.yml), or by default anything under docs/
# or a Markdown file anywhere. Anything else, and anything this script cannot
# work out, is full=true: the pattern names what is safe to skip, so a path
# nobody thought of still gets the whole run.
#
# The jobs that read it are required checks, matched by name, so they always
# run and always report. What this output turns off is their slow steps.
#
# Needs a checkout with fetch-depth: 2. On a pull request the checkout is the
# merge commit, whose first parent is the base branch. On a push, BEFORE is
# the commit the branch pointed at before it.
#
# Shared by every project through cloud-factory (ci/scripts/changes.sh).
set -u

docs='^docs/|\.md$'
here=$(dirname "$0")
if [ -f "$here/../factory.json" ] && command -v jq >/dev/null 2>&1; then
  configured=$(jq -r '.ci.docs_paths // empty' "$here/../factory.json" 2>/dev/null || true)
  [ -n "$configured" ] && docs=$configured
fi

if [ "${EVENT:-}" = "pull_request" ]; then base='HEAD^1'; else base="${BEFORE:-}"; fi

full=true
if [ -n "$base" ] && files=$(git diff --name-only "$base" HEAD 2>/dev/null) && [ -n "$files" ]; then
  if ! printf '%s\n' "$files" | grep -qvE "$docs"; then full=false; fi
fi

if [ "$full" = false ]; then
  echo "Only documentation changed: the build and the slow tests are skipped."
else
  echo "Code, its tests or its machinery changed, or the change could not be read: the whole run."
fi
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  echo "full=$full" >> "$GITHUB_OUTPUT"
  echo "game=$full" >> "$GITHUB_OUTPUT"
fi
exit 0
