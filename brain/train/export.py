"""Turn the fused model into what transformers.js loads in the browser.

    python brain/train/export.py <fused model dir> <out dir>

Writes <out dir>/config.json, the tokenizer, and onnx/ with two builds:
  model_q4f16.onnx    4-bit weights, 16-bit maths: what WebGPU runs (about 117 MB for SmolLM2-135M)
  model_quantized.onnx 8-bit: for browsers without WebGPU (?brain=wasm), and for trying a pack anywhere

The quantizers are ONNX Runtime's own, the same ones transformers.js's conversion uses.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

import onnx
import numpy as np
import onnxruntime as ort
from onnxruntime.transformers.float16 import convert_float_to_float16
from onnxruntime.quantization import QuantType, quantize_dynamic
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer


def main(src: str, out: str) -> None:
    src_dir, out_dir = Path(src), Path(out)
    tmp = out_dir / "_fp32"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    subprocess.run(
        ["optimum-cli", "export", "onnx", "--model", str(src_dir), "--task", "text-generation-with-past", str(tmp)],
        check=True,
    )
    (out_dir / "onnx").mkdir(parents=True)
    for f in tmp.iterdir():
        if f.suffix != ".onnx" and not f.name.endswith(".onnx_data"):
            shutil.copy(f, out_dir / f.name)
    fp32 = tmp / "model.onnx"

    # The exporter writes the tokenizer only if its transformers can read it, and mlx-lm saves it in a newer
    # format: so take the tokenizer files from the fused model as they are.
    for name in ("tokenizer.json", "tokenizer_config.json", "special_tokens_map.json", "chat_template.jinja", "vocab.json", "merges.txt"):
        if (src_dir / name).exists() and not (out_dir / name).exists():
            shutil.copy(src_dir / name, out_dir / name)

    # transformers.js reads the chat template from tokenizer_config.json; newer exporters put it in a file of its own
    tpl = out_dir / "chat_template.jinja"
    if tpl.exists():
        cfg_path = out_dir / "tokenizer_config.json"
        cfg = json.loads(cfg_path.read_text())
        cfg.setdefault("chat_template", tpl.read_text())
        cfg_path.write_text(json.dumps(cfg, indent=2, ensure_ascii=False))

    # 8-bit, for WebAssembly
    quantize_dynamic(str(fp32), str(out_dir / "onnx" / "model_quantized.onnx"), weight_type=QuantType.QUInt8)

    # 16-bit, then 4-bit weights on every MatMul, for WebGPU
    # ONNX Runtime's own float16 converter: onnxconverter-common's leaves a float Cast inside every RMSNorm,
    # and the model then fails to load ("Type parameter (T) of Optype (Add) bound to different types").
    m16 = convert_float_to_float16(onnx.load(str(fp32)), keep_io_types=False)
    q = MatMulNBitsQuantizer(m16, block_size=32, is_symmetric=True, bits=4)
    q.process()
    onnx.save(q.model.model, str(out_dir / "onnx" / "model_q4f16.onnx"))

    # Every build must load, and agree with the full-precision model on the next token of a short prompt.
    ref = next_token_logits(fp32)
    for f in sorted((out_dir / "onnx").iterdir()):
        got = next_token_logits(f)
        cos = float(np.dot(ref, got) / np.linalg.norm(ref) / np.linalg.norm(got))
        print(f"{f.name}: {f.stat().st_size / 1e6:.1f} MB, agrees with fp32 at cos {cos:.3f}, same next token: {ref.argmax() == got.argmax()}")
        if cos < 0.9:
            sys.exit(f"{f.name} has drifted too far from the full-precision model")
    shutil.rmtree(tmp)


def next_token_logits(path) -> np.ndarray:
    s = ort.InferenceSession(str(path))
    feeds = {}
    for i in s.get_inputs():
        if i.name == "input_ids":
            feeds[i.name] = np.array([[1, 504, 3458, 314]], dtype=np.int64)
        elif i.name == "attention_mask":
            feeds[i.name] = np.ones((1, 4), dtype=np.int64)
        elif i.name == "position_ids":
            feeds[i.name] = np.arange(4, dtype=np.int64)[None]
        else:  # an empty cache: past_key_values.N.key / .value, [batch, heads, 0, head size]
            dt = np.float16 if "float16" in i.type else np.float32
            heads = i.shape[1] if isinstance(i.shape[1], int) else 1
            size = i.shape[3] if isinstance(i.shape[3], int) else 64
            feeds[i.name] = np.zeros((1, heads, 0, size), dtype=dt)
    return s.run(None, feeds)[0][0, -1].astype(np.float32)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
