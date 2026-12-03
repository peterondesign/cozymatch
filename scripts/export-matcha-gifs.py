"""Export the same code-drawn canvas used by MatchaLoader as two looping GIFs.

Run against the Vite dev server: python3 scripts/export-matcha-gifs.py [base_url].
Requires Pillow and Python Playwright with Chromium installed.
"""
import base64
import io
from pathlib import Path
import sys

from PIL import Image
from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parent.parent
output = root / "public" / "assets" / "ui"
output.mkdir(parents=True, exist_ok=True)
base_url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5190"
count = 72

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(reduced_motion="reduce")
    page.goto(base_url, wait_until="domcontentloaded")
    for theme in ("day", "night"):
        encoded = page.evaluate(
            """async ({night, count}) => {
              const {drawMatcha, MATCHA_DURATION} = await import('/src/matchaAnimation.ts');
              const canvas = document.createElement('canvas');
              canvas.width = 480; canvas.height = 360;
              const ctx = canvas.getContext('2d');
              const images = [];
              for (let i = 0; i < count; i++) {
                drawMatcha(ctx, i * MATCHA_DURATION / count, night);
                images.push(canvas.toDataURL('image/png').split(',')[1]);
              }
              return images;
            }""",
            {"night": theme == "night", "count": count},
        )
        frames = [Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB") for data in encoded]
        palette_sheet = Image.new("RGB", (12 * 120, 6 * 90))
        for i, frame in enumerate(frames):
            palette_sheet.paste(frame.resize((120, 90)), ((i % 12) * 120, (i // 12) * 90))
        palette = palette_sheet.quantize(colors=256)
        indexed = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in frames]
        destination = output / f"matcha-loader-{theme}.gif"
        indexed[0].save(
            destination,
            save_all=True,
            append_images=indexed[1:],
            duration=[70, 60, 70] * 24,
            loop=0,
            disposal=2,
            optimize=False,
        )
        with Image.open(destination) as gif:
            duration = 0
            for i in range(gif.n_frames):
                gif.seek(i)
                duration += gif.info["duration"]
            assert gif.n_frames == count and duration == 4800
        print(f"{destination.relative_to(root)}: {count} frames, {duration}ms, {destination.stat().st_size // 1024}KB")
    browser.close()
