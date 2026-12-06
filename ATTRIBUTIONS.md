# Attributions

Dustin Simulator builds into one file, `dist/index.html`, and two pieces of
other people's software are bundled inside it. Their license texts are copied
into that file at build time (as a comment at the top), so they travel with
every copy: the GitHub Pages site and each release download. The end credits
of the game name them too.

| Software | Version | License | Copyright | Source |
| --- | --- | --- | --- | --- |
| three.js | 0.187 | MIT | 2010-2026 three.js authors | https://github.com/mrdoob/three.js |
| Rapier (`@dimforge/rapier3d-compat`) | 0.21 | Apache-2.0 | 2020 Dimforge EURL | https://github.com/dimforge/rapier |

The full license texts are in `node_modules/three/LICENSE` and
`node_modules/@dimforge/rapier3d-compat/LICENSE` after `npm ci`, and at the top
of the built `dist/index.html`.

## Tools that do not ship

These build or test the game and are not part of what players download, so
nothing of theirs is redistributed: Vite (MIT), vite-plugin-singlefile (MIT),
Playwright (Apache-2.0), git-cliff (MIT or Apache-2.0).

## Everything else is made here

- **Sound and music** are synthesized at runtime with WebAudio
  (`src/engine/audio.js`). There are no audio files.
- **Models and textures** are built in code (`src/world`, `src/game/models.js`).
  There are no model or image files from elsewhere.
- **Fonts** are ones already on the player's device (Impact, Trebuchet MS and
  their fallbacks). No font files are bundled.
- **AI lines** (optional) come at runtime from a model on OpenRouter, through
  the project's own relay. Nothing from it is bundled.
- **Visit counts** on the published site come from Cloudflare Web Analytics, whose
  beacon script is loaded from Cloudflare at runtime and is not bundled. See "Visit
  counts" in the README for what it records.

## Not affiliated

Dustin Simulator is a parody. Its publisher, whose name is spelled
differently every time the game loads, is a joke on a knife company's name.
The game is not affiliated with, sponsored by or endorsed by that company or
any other.

## Keeping this current

A new runtime dependency, or any asset from outside this project (a model, a
sound, a font, an image), needs a row here and its license text in the build.
Add a package to `BUNDLED` in `vite.config.js` and its `LICENSE` is copied
into the built file.
