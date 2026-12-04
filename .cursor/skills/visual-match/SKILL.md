---
name: visual-match
description: Rebuild and refine a game's visual presentation in code to closely match supplied reference screenshots while preserving gameplay and functionality. Use for screenshot-driven visual matching across React, CSS, Three.js, menus, HUDs, and game scenes.
---

# Reference-Guided Visual Matching

## Goal and constraints

Match the existing game to the supplied visual references as closely as practical. This is a visual implementation task, not permission to redesign the product or change gameplay.

- Preserve game mechanics, progression, controls, state, and route behavior. Change presentation code freely when needed to match the reference.
- Match the reference composition, framing, proportions, palette, materials, lighting, typography, UI hierarchy, and decorative density. Do not stop at superficial color polish if layout, camera, or scene geometry is materially different.
- Build the presentation primarily in the app's code: React, CSS, and Three.js. Prefer procedural meshes, shared geometry/material helpers, shaders, and code-generated textures; reuse suitable project assets next.
- Keep all routes and overlays cohesive: park, café/counter, grocer, garden, menus, level journey, inventory, upgrades, dialogue, and shared HUD should read as one game.
- Do not generate full-screen UI or scene screenshots and use them as app backgrounds. Use image generation only for a specific missing art asset when procedural geometry and existing assets cannot reproduce an important reference element.
- Do not reveal, print, or send API credentials. Never spend on FAL, Replicate, or other paid APIs unless the user has authorized a specific budget. The comparison script's `--budget` argument records a budget value; it does not enforce API spending.
- Respect existing user changes. Never use destructive rollback commands such as `git checkout --` to undo visual iterations. Revert only your own clearly identified changes, preserving unrelated work.

## Reference folder and art direction

Inspect every image in `/Users/peteriyitor/Downloads/Cozy Matcha Cafe/visual language/` on every new visual-matching task. Enumerate the files, open each image at full resolution, and inspect all panels within each board. Do not infer the full design from one screenshot or from thumbnails.

The boards are composite references. Identify and map each relevant panel to its actual route, component, and game state before comparing. The six boards cover:

1. Brand/loading presentation, park, and an overall style guide.
2. Café counter and multiple drink-making states.
3. Grocer, main menu, level journey, and shared UI elements.
4. Park day/time variants and garden overview/details.
5. Café upgrades, exterior, personalization, and inventory.
6. Park character interaction, dialogue, and seated/social states.

Use the consistent visual vocabulary visible across the boards: warm cedar and wood grain, parchment/cream surfaces, matcha and sage greens, honey-gold accents, sakura pink, soft warm lantern light, rounded handcrafted forms, and friendly illustrated/icon details. Treat this as a cohesive style system, not a license to replace the game's established compositions.

If that folder is unavailable, say so and use relevant files in the repository's `references/` directory as supplemental references. Do not silently substitute those files for the six requested boards.

## Model recommendation

Use GitHub Copilot's strongest available multimodal coding model in agent mode so one model can inspect screenshots, trace the relevant React/CSS/Three.js code, make edits, and run checks. Prefer GPT-5.6 when it is available with screenshot input in Copilot; otherwise use the strongest current vision-capable coding model there. Keep image-generation models secondary: FAL or Replicate may create an individual asset only when code and existing assets are inadequate and spending is authorized.

## Screenshot-driven workflow

1. **Inventory the references.** List and inspect every image in the reference folder. Record which panel corresponds to each game route/state and note its viewport, camera angle, lighting/time, HUD visibility, and important composition landmarks.
2. **Choose a comparable target.** Do not compare a full composite board to one live route. Select the corresponding panel and, when needed, crop it to a temporary file under `/tmp/visual-match/`. Match the live screenshot's aspect ratio and crop. Preserve the originals.
3. **Capture a deterministic baseline.** Start or reuse the app's development server and capture the relevant route/state with Playwright or the repository comparison script. Use the same viewport for reference and live images (default `1280×720` for 16:9 gameplay), `?noloader`, stable player state, and matching time of day/camera where possible. Capture menus, dialogue, garden interactions, and QTE states separately when their reference panels show those states.
4. **Compare the whole presentation.** Inspect the reference and live screenshot side by side, then assess:
   - composition, camera framing, scale, and silhouette;
   - scene layout, geometry, environment density, and asset placement;
   - lighting, contrast, color, materials, and depth;
   - typography, spacing, component proportions, iconography, and UI hierarchy;
   - cohesion between the scene, HUD, menus, and interaction overlays.
5. **Prioritize meaningful mismatches.** Fix the largest structural differences first (composition/layout/camera), then geometry and materials, lighting/color, and finally smaller UI details. Use the worst-scoring comparison regions as clues, not as a substitute for visual inspection.
6. **Implement code-first.** Prefer shared design tokens and reusable CSS/React components for UI. Prefer procedural Three.js geometry/materials and existing assets for scenes. Make focused changes that move the implementation toward the reference; rebuild a presentation layer from code if needed, but leave game rules and interaction behavior intact.
7. **Re-capture after each coherent change.** Compare against the same target panel and viewport. Keep a short iteration note with the mismatch, change, and whether the screenshot improved. Use `.cursor/skills/visual-match/scripts/compare.py` when useful:
   ```bash
   python3 .cursor/skills/visual-match/scripts/compare.py \
     --route /park \
     --ref /tmp/visual-match/park-panel.webp \
     --budget 0
   ```
   The script reports 3×3 regional SSIM and RGB color-RMSE diagnostics and saves a diff/history under `/tmp/visual-match/`. Its numeric score is a trend signal, not proof of a one-to-one match; it downsamples images and does not compute Delta-E.
8. **Verify functionality and cohesion.** Check browser console/page errors, responsive layouts, and the relevant user flow after visual changes. Run the production build and focused tests, then the broader suite when shared styles or cross-scene components changed. Ensure visually distinct states still work and the changes did not alter gameplay.

## Completion criteria

- Every image in the reference folder has been inspected, and relevant panels have been mapped to live routes/states.
- Screenshots have been compared at matched viewport/aspect ratio; the largest visual mismatches were addressed through code.
- The game remains playable: routes, controls, menus, progression, and relevant scene interactions still work.
- Shared components and scenes feel like one cohesive game rather than independently styled screens.
- No new browser errors, build failures, or test regressions remain. Report any pre-existing warnings separately.
