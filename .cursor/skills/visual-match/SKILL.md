---
name: visual-match
description: Closed-loop autonomous visual engineering skill for 3D games and UIs. Captures deterministic Playwright screenshots, runs 3x3 regional SSIM & color comparison against a reference image, enforces a hard asset budget, tracks iteration history, and rolls back regressions.
---

# Visual Match Skill (`/visual-match`)

## Invocation
```
/visual-match references/park.webp
Route: /park
Asset budget: $2
Maximum iterations: 8
Preserve existing gameplay.
```

## Closed-Loop Workflow
1. **Match State Deterministically:** Always capture at the same viewport (`1280×720`), forced golden-hour daylight (`inGameMinutes: 630`, `cozy-time-of-day: day`, `onboarded: true`), and `?noloader` so reference and live lighting are comparable.
2. **Capture & Analyze (3×3 Grid):** Run:
   ```bash
   python3 .cursor/skills/visual-match/scripts/compare.py \
     --route /park \
     --ref references/park.webp \
     --budget 2.0
   ```
3. **Read the Ranked Regional Report (`R1C1`–`R3C3`):** Inspect the top 3 lowest-scoring regions by combined SSIM + Delta-E color error.
4. **Apply Changes in Strict Budget Priority Order:**
   1. `$0` — Lighting, tone mapping, fog, shadows, shaders, and materials.
   2. `$0` — Reuse existing repository assets (`public/assets/*`).
   3. `$0` — Procedural geometry, bevels, and layout calibration.
   4. `$0` — Appropriately licensed free assets.
   5. `Variable` — 2D textures / sprites (`fal-ai/flux/schnell`).
   6. `Variable` — Custom 3D meshes (`openai/gpt-image-2.6/sunburst/edit` + `tripo3d/tripo/v2.5/image-to-3d`).
   *Never spend paid budget unless explicitly authorized; reserve 20% of budget for retries.*
5. **Re-Capture & Verify:** Re-run `compare.py`. Confirm overall score increased and **0 console/page errors** occurred. If the score drops for 2 consecutive iterations, roll back via `git checkout -- <files>`.
6. **Stopping Conditions:** Target score reached (`>= 90/100`), max iterations (`8`) reached, 2 consecutive non-improving iterations, or asset budget exhausted.

## Weighted Visual Rubric (100 Points)
- **Composition & Proportions:** 25%
- **Lighting & Color:** 25%
- **Geometry & Materials:** 25%
- **UI Cohesion:** 15%
- **Minimalism:** 10%
