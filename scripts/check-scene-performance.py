"""Check moving gameplay frame pacing using the same browser as the GIF exporter."""

import argparse
import json

from playwright.sync_api import sync_playwright


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("url", nargs="?", default="http://127.0.0.1:5190")
parser.add_argument("--duration", type=float, default=10)
parser.add_argument("--warmup", type=float, default=12)
parser.add_argument("--minimum-fps", type=float, default=58)
parser.add_argument("--maximum-p95", type=float, default=20)
parser.add_argument("--case", action="append", choices=[
    f"{scene}-{screen}-{theme}"
    for scene in ["grocer", "park"]
    for screen in ["desktop", "mobile"]
    for theme in ["day", "night"]
])
args = parser.parse_args()
results = []
failures = []

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        args=["--use-angle=metal", "--ignore-gpu-blocklist"]
    )
    try:
        for scene in ["grocer", "park"]:
            for viewport in [
                {"width": 1365, "height": 768},
                {"width": 390, "height": 844},
            ]:
                for night in [False, True]:
                    case = f"{scene}-{'mobile' if viewport['width'] < 700 else 'desktop'}-{'night' if night else 'day'}"
                    if args.case and case not in args.case:
                        continue
                    page = browser.new_page(viewport=viewport)
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    try:
                        page.goto(f"{args.url.rstrip('/')}/{scene}{'?night' if night else ''}")
                        page.wait_for_selector(".matcha-loader", state="detached", timeout=60000)
                        page.wait_for_timeout(args.warmup * 1000)
                        sample = page.evaluate(
                            """duration => new Promise(resolve => {
                              const samples = [];
                              const keys = [['KeyW', 'w'], ['KeyD', 'd'], ['KeyS', 's'], ['KeyA', 'a']];
                              let held = -1;
                              let previous = performance.now();
                              const start = previous;
                              const key = (type, index) => window.dispatchEvent(new KeyboardEvent(type, {
                                code: keys[index][0], key: keys[index][1], bubbles: true, cancelable: true,
                              }));
                              function frame(now) {
                                samples.push(now - previous);
                                previous = now;
                                const next = Math.floor((now - start) / 1200) % keys.length;
                                if (next !== held) {
                                  if (held >= 0) key('keyup', held);
                                  held = next;
                                  key('keydown', held);
                                }
                                if (now - start < duration) requestAnimationFrame(frame);
                                else {
                                  key('keyup', held);
                                  samples.sort((a, b) => a - b);
                                  resolve({
                                    fps: 1000 * samples.length / (now - start),
                                    p95: samples[Math.floor(samples.length * 0.95)],
                                    frames: samples.length,
                                    renderer: window.__cozyPerformance ?? null,
                                  });
                                }
                              }
                              requestAnimationFrame(frame);
                            })""",
                            args.duration * 1000,
                        )
                        result = {
                            "scene": scene,
                            "viewport": viewport,
                            "theme": "night" if night else "day",
                            **sample,
                            "errors": errors,
                        }
                        results.append(result)
                        print(json.dumps(result), flush=True)
                        if errors or sample["fps"] < args.minimum_fps or sample["p95"] > args.maximum_p95:
                            failures.append(f"{scene} {viewport['width']}px {result['theme']}")
                    finally:
                        page.close()
    finally:
        browser.close()

if failures:
    raise SystemExit("Frame pacing check failed: " + ", ".join(failures))
print(f"Passed all {len(results)} moving-gameplay frame pacing checks.")
