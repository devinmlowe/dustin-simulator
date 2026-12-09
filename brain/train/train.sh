#!/usr/bin/env bash
# The whole run, from training data to a pack ready to upload. On a Mac with Apple silicon.
#
#   brain/train/train.sh            train, fuse, export, pack, and try the pack in the game
#   ITERS=300 brain/train/train.sh  a shorter run, to see that it all works
#
# Expects brain/out/data/ (node brain/generate.mjs, then node brain/build-dataset.mjs).
# Two Python environments, because mlx-lm and the ONNX exporter want different transformers:
#   brain/.venv-train  (requirements-train.txt)   brain/.venv-export  (requirements-export.txt)
# They are made on the first run. Everything it writes is under brain/out/, which git ignores.
set -euo pipefail
cd "$(dirname "$0")/../.."

[ -f brain/out/data/train.jsonl ] || { echo "No brain/out/data/train.jsonl: run node brain/generate.mjs and node brain/build-dataset.mjs first."; exit 1; }

venv() { # name requirements
  if [ ! -x "brain/$1/bin/python" ]; then
    python3 -m venv "brain/$1"
    "brain/$1/bin/pip" install -q --upgrade pip
    "brain/$1/bin/pip" install -q -r "brain/train/$2"
  fi
}
venv .venv-train requirements-train.txt
venv .venv-export requirements-export.txt

echo "== 1. LoRA on the base model (brain/train/lora.yaml)"
brain/.venv-train/bin/mlx_lm.lora -c brain/train/lora.yaml ${ITERS:+--iters "$ITERS"}

echo "== 2. Fuse the adapter into the base"
BASE=$(sed -n 's/^model: *//p' brain/train/lora.yaml)
rm -rf brain/out/fused
brain/.venv-train/bin/mlx_lm.fuse --model "$BASE" --adapter-path brain/out/adapter --save-path brain/out/fused

echo "== 3. Export to ONNX and quantize"
PATH="$PWD/brain/.venv-export/bin:$PATH" brain/.venv-export/bin/python brain/train/export.py brain/out/fused brain/out/onnx

echo "== 4. Pack"
node brain/pack.mjs brain/out/onnx --out=brain/out/pack

echo "== 5. Try it in the game"
node brain/try-pack.mjs brain/out/pack --webgpu || node brain/try-pack.mjs brain/out/pack
echo "Done. Upload brain/out/pack/ to the bucket: docs/wiki/Mechanics/NPC-Brain.md, 'Hosting'."
