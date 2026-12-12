# Review guidelines

Read by the agent reviewer (`.github/scripts/agent-review.mjs`) on every pull
request. Keep it short: it is sent with every review.

## The project

Dustin Simulator is a first-person browser game. Three.js for drawing, Rapier
for physics, plain ES modules, no framework and no TypeScript. Vite builds the
whole game into one `dist/index.html`, which GitHub Pages serves from `main`.
A merge to `main` is a release.

- `src/engine/` drawing, input, physics, audio. `src/game/` the rules, people,
  dogs and minigames. `src/world/` the map and how it is built.
  `src/data/cast.js` every character and line.
- `scripts/smoke.cjs` drives the built page in headless Chromium and is the
  only test suite.
- `proxy/` is a Cloudflare Worker that relays in-game chat to OpenRouter and
  holds that key. It is deployed by hand, not by a merge.

## Blockers

The agent reviewer's script is shared with other projects, so these, which
it used to say for this game alone, are stated here:

- Merging it would break the game for players: it no longer boots, a
  section can no longer be finished, or a control stops working.
- It would lose or corrupt a player's save.
- It would break the build or the smoke run.

A merge to `main` is a release to the public site.

## What to hold a change to

- The game must still boot and play with the AI switched off and with no
  relay configured.
- No secret, key or token in the repository or in anything the page loads.
  The page may only talk to the relay, never to a model provider directly.
- Text from a model or from the relay is untrusted: it must not reach
  `innerHTML`, a URL or `eval`.
- In `proxy/worker.js`, the fixed model, the reply-length cap, the message
  limits and the origin check only ever get stricter.
- A change to how the game behaves should come with a change to
  `scripts/smoke.cjs`, unless the diff is only data, text or looks.
- A check in `scripts/smoke.cjs` waits on game state, never on the clock.

## What not to raise

- Taste in the jokes, names or lines in `src/data/cast.js`.
- Long lines, dense one-liners and missing comments: that is the house style.
- Requests for TypeScript, a framework, a linter or unit tests.
