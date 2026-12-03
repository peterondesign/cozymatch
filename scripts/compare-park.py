"""Compare a live /park screenshot against the Park_v2 reference.

Usage: python3 scripts/compare-park.py /path/to/screenshot.png
Prints overall error, a 3x4 region error grid and per-zone colour means.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
REF = ROOT / "public" / "assets" / "reference" / "park.webp"
SIZE = (1600, 900)

shot = Image.open(sys.argv[1]).convert("RGB").resize(SIZE, Image.LANCZOS)
ref = Image.open(REF).convert("RGB").resize(SIZE, Image.LANCZOS)
a = np.asarray(shot, dtype=np.float32) / 255.0
b = np.asarray(ref, dtype=np.float32) / 255.0
H, W = a.shape[:2]

mae = float(np.abs(a - b).mean())
print(f"overall MAE (0..1, lower is better): {mae:.4f}")

# Structure: compare edge energy so flat/blurred output is penalised too
def edges(img):
    g = np.asarray(Image.fromarray((img * 255).astype(np.uint8)).convert("L").filter(ImageFilter.FIND_EDGES), dtype=np.float32)
    return float(g.mean() / 255.0)

print(f"edge energy  shot={edges(a):.4f}  ref={edges(b):.4f}")

rows, cols = 3, 4
print("\nregion MAE grid (rows top->bottom):")
for r in range(rows):
    line = []
    for c in range(cols):
        ys, ye = r * H // rows, (r + 1) * H // rows
        xs, xe = c * W // cols, (c + 1) * W // cols
        line.append(f"{float(np.abs(a[ys:ye, xs:xe] - b[ys:ye, xs:xe]).mean()):.3f}")
    print("  " + "  ".join(line))

zones = {
    "sky (top 14%)": (slice(0, int(H * 0.14)), slice(0, W)),
    "grocer (TL)": (slice(int(H * 0.15), int(H * 0.42)), slice(0, int(W * 0.34))),
    "kiosk (TR)": (slice(int(H * 0.22), int(H * 0.46)), slice(int(W * 0.72), W)),
    "river (lower-right)": (slice(int(H * 0.56), H), slice(int(W * 0.5), W)),
    "grass (lower-left)": (slice(int(H * 0.62), H), slice(0, int(W * 0.4))),
}
print("\nzone mean RGB  shot | ref   (dE-ish = colour distance *100)")
for name, (ys, xs) in zones.items():
    ma = a[ys, xs].reshape(-1, 3).mean(axis=0)
    mb = b[ys, xs].reshape(-1, 3).mean(axis=0)
    d = float(np.linalg.norm(ma - mb) * 100)
    fa = "(%.2f %.2f %.2f)" % tuple(ma)
    fb = "(%.2f %.2f %.2f)" % tuple(mb)
    print(f"  {name:22s} {fa} | {fb}  d={d:.1f}")
