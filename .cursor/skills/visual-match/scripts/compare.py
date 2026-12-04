#!/usr/bin/env python3
"""
Visual Match 3x3 Regional Comparison Engine.
Captures deterministic Playwright screenshots of a running game route,
compares against a reference image across a 3x3 grid (R1C1..R3C3) using
structural similarity (SSIM), color delta, and luminance delta, generates
a visual diff composite, and logs iteration history + budget ledger.
"""
import argparse
import datetime
import json
import os
import sys
import numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

W, H = 1280, 720
CMP_W, CMP_H = 640, 360


def ssim_gray(a: np.ndarray, b: np.ndarray) -> float:
    """Fast numpy SSIM on [0, 1] luminance arrays."""
    c1 = 0.01 ** 2
    c2 = 0.03 ** 2
    mu_a = float(a.mean())
    mu_b = float(b.mean())
    var_a = float(a.var())
    var_b = float(b.var())
    cov = float(np.mean((a - mu_a) * (b - mu_b)))
    num = (2 * mu_a * mu_b + c1) * (2 * cov + c2)
    den = (mu_a ** 2 + mu_b ** 2 + c1) * (var_a + var_b + c2)
    return max(0.0, min(1.0, num / max(den, 1e-8)))


def to_luma(rgb: np.ndarray) -> np.ndarray:
    return 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]


def analyze_regions(live_rgb: np.ndarray, ref_rgb: np.ndarray):
    regions = []
    rh = CMP_H // 3
    rw = CMP_W // 3
    for r in range(3):
        for c in range(3):
            y0, y1 = r * rh, (r + 1) * rh
            x0, x1 = c * rw, (c + 1) * rw
            la = live_rgb[y0:y1, x0:x1]
            rb = ref_rgb[y0:y1, x0:x1]
            ssim = ssim_gray(to_luma(la), to_luma(rb))
            color_rmse = float(np.sqrt(np.mean((la - rb) ** 2)))
            luma_delta = float(to_luma(la).mean() - to_luma(rb).mean())
            rgb_delta = (la.mean(axis=(0, 1)) - rb.mean(axis=(0, 1))).tolist()
            # Combined 0..100 regional score (60% color accuracy + 40% structural similarity)
            score = max(0.0, min(100.0, (1.0 - color_rmse) * 60.0 + ssim * 40.0))
            regions.append({
                "id": f"R{r+1}C{c+1}",
                "score": round(score, 1),
                "ssim": round(ssim, 3),
                "color_rmse": round(color_rmse, 3),
                "luma_delta": round(luma_delta, 3),
                "rgb_delta": [round(x, 3) for x in rgb_delta],
            })
    regions_sorted = sorted(regions, key=lambda x: x["score"])
    overall = round(float(np.mean([x["score"] for x in regions])), 1)
    return overall, regions, regions_sorted


def save_composite(ref_img: Image.Image, live_img: Image.Image, regions: list, out_path: str):
    ref_r = ref_img.resize((CMP_W, CMP_H))
    live_r = live_img.resize((CMP_W, CMP_H))
    canvas = Image.new("RGB", (CMP_W * 2, CMP_H))
    canvas.paste(ref_r, (0, 0))
    canvas.paste(live_r, (CMP_W, 0))
    draw = ImageDraw.Draw(canvas)
    rw, rh = CMP_W // 3, CMP_H // 3
    for offset in (0, CMP_W):
        for i in (1, 2):
            draw.line([(offset + i * rw, 0), (offset + i * rw, CMP_H)], fill=(255, 255, 255), width=2)
            draw.line([(offset, i * rh), (offset + CMP_W, i * rh)], fill=(255, 255, 255), width=2)
    for idx, reg in enumerate(regions):
        r, c = divmod(idx, 3)
        x = CMP_W + c * rw + 8
        y = r * rh + 8
        color = (120, 235, 130) if reg["score"] >= 80 else (255, 210, 90) if reg["score"] >= 68 else (255, 110, 100)
        draw.rectangle([x - 4, y - 3, x + 115, y + 18], fill=(30, 24, 18))
        draw.text((x, y), f"{reg['id']} {reg['score']:.1f}%", fill=color)
    canvas.save(out_path)


def capture_live(url: str, out_path: str, settle_ms: int):
    errors = []
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=metal"])
        pg = b.new_page(viewport={"width": W, "height": H})
        pg.add_init_script(
            "localStorage.setItem('cozymatch-game', JSON.stringify({state:{onboarded:true,inGameMinutes:630},version:0}));"
            "localStorage.setItem('cozy-time-of-day', 'day');"
        )
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(url, wait_until="load")
        pg.wait_for_timeout(settle_ms)
        pg.screenshot(path=out_path)
        b.close()
    return errors


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:5173")
    ap.add_argument("--route", required=True)
    ap.add_argument("--ref", required=True)
    ap.add_argument("--out-dir", default="/tmp/visual-match")
    ap.add_argument("--settle-ms", type=int, default=4200)
    ap.add_argument("--budget", type=float, default=2.0)
    ap.add_argument("--spent", type=float, default=0.0)
    ap.add_argument("--note", default="")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    tag = args.route.strip("/").replace("/", "_") or "root"
    live_path = os.path.join(args.out_dir, f"{tag}-live.png")
    diff_path = os.path.join(args.out_dir, f"{tag}-diff-grid.png")
    history_path = os.path.join(args.out_dir, "history.json")

    sep = "&" if "?" in args.route else "?"
    url = f"{args.base}{args.route}{sep}noloader"
    errors = capture_live(url, live_path, args.settle_ms)

    ref_img = Image.open(args.ref).convert("RGB")
    live_img = Image.open(live_path).convert("RGB")
    ref_arr = np.array(ref_img.resize((CMP_W, CMP_H)), dtype=np.float32) / 255.0
    live_arr = np.array(live_img.resize((CMP_W, CMP_H)), dtype=np.float32) / 255.0

    overall, regions, ranked = analyze_regions(live_arr, ref_arr)
    save_composite(ref_img, live_img, regions, diff_path)

    entry = {
        "timestamp": datetime.datetime.now().isoformat(timespec="seconds"),
        "route": args.route,
        "ref": args.ref,
        "overall_score": overall,
        "console_errors": errors,
        "budget_total": args.budget,
        "budget_spent": args.spent,
        "budget_remaining": round(args.budget - args.spent, 2),
        "worst_regions": ranked[:3],
        "all_regions": regions,
        "diff_image": diff_path,
        "note": args.note,
    }

    history = []
    if os.path.exists(history_path):
        try:
            history = json.load(open(history_path))
        except Exception:
            history = []
    history.append(entry)
    with open(history_path, "w") as f:
        json.dump(history, f, indent=2)

    print(json.dumps({
        "route": args.route,
        "overall_score": overall,
        "console_errors": len(errors),
        "budget_remaining": entry["budget_remaining"],
        "worst_3_regions": ranked[:3],
        "diff_image": diff_path,
    }, indent=2))
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
