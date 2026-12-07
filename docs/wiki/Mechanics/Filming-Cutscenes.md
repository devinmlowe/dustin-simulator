[Home](../Home.md) › [Mechanics](Mechanics.md)

# Filming Cutscenes

`scripts/film.cjs` (`npm run film`): a cutscene of the built game, filmed with the game's own sound.

```sh
npm run build
npm run film -- --scene=presentation                 # film/presentation-bit.mp4
npm run film -- --scene=presentation --end=landfill  # film/presentation-landfill.mp4
npm run film                                         # every scene, every ending
npm run film -- --fps=24                             # fewer frames, sooner (the default is 30)
```

It opens `dist/index.html` in headless Chromium with Playwright, as the [smoke run](Smoke-Tests.md) does, presses Start, starts the scene through its hook, picks the reply that `--end` names when the choice comes up (after a second and a half on screen), and stops a second after the scene is over. The film is 1280×720 H.264 with AAC sound, in `film/`, which git ignores. It needs `ffmpeg` on the PATH; without it, the script says so and stops, and nothing fails.

## The scenes

A small table, `SCENES`, at the top of the script. Each row says, as code run in the page with `G` the game's debug handle, how to start the scene, how to tell it is choosing and over, and which reply each ending picks.

| Scene | Started by | Endings |
| --- | --- | --- |
| `presentation` | `G.hooks.theory.present()` | `bit` (the default), `landfill` |
| `narrator` | `G.hooks.theory.narrator(end)`, with `theory.end` set to the ending | `bit` (the default), `landfill`: which ending he follows, and so his last line |

## How it keeps time

Headless Chromium draws the game in software, a few frames a second, and below 20 frames a second the game runs slower than the clock. Recorded as it plays, the film would be in slow motion and its sound would run ahead of it. So the page runs on a clock of the script's own: `performance.now()`, `Date.now()`, timers and `requestAnimationFrame` all keep it, and each frame of the film is one step of exactly 1/fps of a second of game time, however long it took to draw.

The sound keeps the same clock. The game's `AudioContext` is, in this page only, an `OfflineAudioContext` that renders up to the end of each step before the game's frame at that step runs, so the music, the effects and the voices' mumble come out of the game's own audio graph in step with the picture. Picture and sound are both cut from the same mark, the moment the scene starts, and `ffmpeg` puts them together.

None of this is in the game: it is all set up by the script, in the page it opens, and a player's copy has none of it.

## Voices

Headless Chromium has no speech voices, and the browser's text-to-speech is not part of the page's sound, so it could not be recorded anyway. The script turns speech off and the voices are the game's mumble, which is Web Audio and is recorded. Subtitles are in the picture, as they are in the game.

## See also

- [Smoke Tests](Smoke-Tests.md)
- [Audio and Voice](Audio-and-Voice.md)

<!-- backlinks:start -->
## Linked from

- [Mechanics](Mechanics.md)
- [Smoke Tests](Smoke-Tests.md)
- [The Cosmic Landfill](../Story/Storylines/The-Cosmic-Landfill.md)
<!-- backlinks:end -->
