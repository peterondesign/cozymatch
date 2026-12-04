#!/usr/bin/env python3
"""
Visual verification & reference-comparison harness for Cozy Matcha.
Captures live Playwright screenshots of /park and /cafe, checks invariants
(river visibility, bottom cutoff, counter wood paneling, console errors),
and scores similarity against Park_v2.webp and Counter_v2.webp.
"""
import os
import re
import sys
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

OUT_DIR = "/tmp/cozymatch-verify"
os.makedirs(OUT_DIR, exist_ok=True)

REFS = {
    "park": "/Users/peteriyitor/Downloads/Cozy Matcha Cafe/Park_v2.webp",
    "cafe": "/Users/peteriyitor/Downloads/Cozy Matcha Cafe/Counter_v2.webp",
}
MENU_BOARD = "/Users/peteriyitor/Downloads/Cozy Matcha Cafe/visual language/visual language 3.webp"

def similarity_score(live_path: str, ref_path: str) -> float:
    if not os.path.exists(ref_path):
        return -1.0
    a = np.array(Image.open(live_path).convert("RGB").resize((320, 180)), dtype=np.float32) / 255.0
    b = np.array(Image.open(ref_path).convert("RGB").resize((320, 180)), dtype=np.float32) / 255.0
    mse = float(np.mean((a - b) ** 2))
    return max(0.0, (1.0 - np.sqrt(mse)) * 100.0)

def main():
    base = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173"
    failed = False
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-gl=angle", "--use-angle=metal"])
        menu_page = browser.new_page(viewport={"width": 1024, "height": 768})
        menu_errors = []
        menu_page.add_init_script("localStorage.setItem('cozymatch-game', JSON.stringify({state:{onboarded:true,inGameMinutes:630},version:0}));")
        menu_page.on("console", lambda m: menu_errors.append(m.text) if m.type == "error" else None)
        menu_page.on("pageerror", lambda e: menu_errors.append(str(e)))
        menu_page.goto(base + "/park?noloader", wait_until="load")
        menu_page.wait_for_timeout(1800)
        menu_page.get_by_role("button", name=re.compile("Open pause menu")).click()
        menu_page.wait_for_timeout(300)
        menu_shot = os.path.join(OUT_DIR, "menu.png")
        menu_page.screenshot(path=menu_shot)
        menu_ref = None
        if os.path.exists(MENU_BOARD):
            menu_ref = os.path.join(OUT_DIR, "menu-reference.webp")
            Image.open(MENU_BOARD).crop((768, 0, 1536, 576)).save(menu_ref)
        menu_sim = similarity_score(menu_shot, menu_ref) if menu_ref else -1.0
        print(f"[MENU] similarity={menu_sim:.1f}% | console_errors={len(menu_errors)}")
        if menu_errors:
            print("  ERRORS:", menu_errors)
            failed = True
        menu_page.close()

        for route, name in [("/park?noloader", "park"), ("/cafe?noloader", "cafe"), ("/garden?noloader", "garden")]:
            errors = []
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            page.add_init_script("localStorage.setItem('cozymatch-game', JSON.stringify({state:{onboarded:true,inGameMinutes:630},version:0}));")
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(base + route, wait_until="load")
            page.wait_for_timeout(4000)
            shot = os.path.join(OUT_DIR, f"{name}.png")
            page.screenshot(path=shot)
            page.close()

            img = np.array(Image.open(shot).convert("RGB"))
            sim = similarity_score(shot, REFS[name]) if name in REFS else -1.0
            print(f"[{name.upper()}] similarity={sim:.1f}% | console_errors={len(errors)}")
            if errors:
                print("  ERRORS:", errors)
                failed = True

            if name == "park":
                # Check river region (lower-right quadrant) for blue water pixels (B > R + 12)
                roi = img[360:680, 520:1240]
                blue_px = int(np.sum((roi[:, :, 2].astype(int) - roi[:, :, 0].astype(int)) > 12))
                bottom_mean = img[-30:, :, :].mean(axis=(0, 1))
                print(f"  river_blue_pixels={blue_px} | bottom_rgb={[round(float(x),1) for x in bottom_mean]}")
                if blue_px < 1500:
                    print("  FAIL: River water not visible!")
                    failed = True
                if bottom_mean.mean() > 235:
                    print("  FAIL: White cutoff detected at bottom of park!")
                    failed = True

            if name == "cafe":
                bottom_mean = img[-40:, :, :].mean(axis=(0, 1))
                print(f"  counter_apron_rgb={[round(float(x),1) for x in bottom_mean]}")
                if bottom_mean[1] > bottom_mean[0] + 15:
                    print("  FAIL: Green grass peeking through counter apron!")
                    failed = True

        browser.close()
    sys.exit(1 if failed else 0)

if __name__ == "__main__":
    main()
