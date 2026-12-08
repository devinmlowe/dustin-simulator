# brain/

Tools for the NPC brain: a small model that runs in the player's browser and improvises NPC lines.
None of this is part of the game build. The design, the steps and the open questions are in
[docs/wiki/Mechanics/NPC-Brain.md](../docs/wiki/Mechanics/NPC-Brain.md).

```sh
node brain/generate.mjs --canon-only        # canon; brain/data/teacher.jsonl has 3,000 teacher lines already
                                             # (with OPENROUTER_API_KEY set, --n=4000 writes a fresh set to brain/out/)
node brain/build-dataset.mjs
brain/train/train.sh                         # on a Mac with Apple silicon
node brain/try-pack.mjs brain/out/pack       # any pack, in the real game, before it is uploaded
```

Everything generated goes to `brain/out/`, which git ignores.
