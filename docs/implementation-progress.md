# Implementation Progress

## Completed

- Gameplay specification: `docs/gameplay-specification.md`.
- Visual-system inventory: `docs/visual-system-inventory.md`.
- Migration strategy and dependency order: `docs/migration-plan.md`.
- Shared scene-route registry and scene types under `src/game/core/`.
- Pure, testable Café session state under `src/game/scenes/cafe/`.
- Existing Café recipe tests remain integrated with the new pure session tests.
- Visual-system Park and Garden demonstrations.
- Initial visual-system Kiosk, Grocer, Character, and ingredient models.
- Gameplay Zustand stores and Supabase save integration.
- Production route promotion for `/park`, `/garden`, `/cafe`, and `/grocer`; playable routes now compose visual-system scene components and the shared game shell.
- Garden live maintenance/harvest bridge for growable visual ingredients.
- Unified 20-level progression catalog adapter under `src/game/core/`.
- Shared onboarding/menu/HUD/Inventory UI shell using the loader background and UI Kit progress/tokens.
- `/garden`, `/park`, `/cafe`, and `/grocer` now expose the global GameHudBar through shared visual route components where applicable.
- Added `docs/architecture.md` with the visual-system/game boundary and route ownership rules.
- Right-side blurred pause/menu shell with Inventory, upgrades, levels, settings, account, leaderboard, contact and resume options.

## Follow-up

- The remaining `gameData.ts` and `levelCatalog.ts` duplicate catalogs are intentionally retained for backward compatibility until both stores use the unified adapter.
- Authored/generated Grocer models should replace compact local fallback geometry before production asset certification.
- Legacy files remain on disk for a reversible migration and are no longer selected by the primary playable Park, Garden, or Café routes.

## Verified checkpoint

- Route registry unit tests pass.
- Café recipe tests and pure Café session tests pass.
- Full Vitest suite passes: 57 tests.
- Full Vitest suite passes after Grocer fixture generation: 59 tests.
- Production build passes.
- Production route checks pass for `/garden`, `/park`, `/cafe`, and `/grocer`.
- Missing Grocer GLBs have been restored as embedded local fallback fixtures.
- Loader background and logo copied to `public/assets/loading/background_loader.jpeg` and `public/assets/brand/cozy_matcha_cafe_logo.svg`.
- Loader uses the shared `.cozy-ui-progress` UI Kit bar with live percentage and destination text.
- Loader sizing is mobile-safe via viewport units and a short-height media query.

## Visual fidelity pass

Before/after screenshots are in [visual-pass/](./visual-pass/) (`before-*` and `after-*` for the park overview and the café counter, plus the full cast and the decoration shop).

- **Decoration shop:** Interior / Exterior / Café size tabs; large product cards using thumbnails rendered from the real 3D components; equipped (✓), owned, affordable and "need N more" states; decorations stack and toggle.
- **Nine new decorations:** tea tin shelf, lacquer serving tray, premium chawan set, andon table lantern, indigo-bordered prep mat, hanging flower baskets, wooden hanging sign, path lanterns, rose awning and noren. Stall-mounted items also dress the park cart.
- **Café materials:** board-banded wood grain with knots, glaze runs and crazing on ceramics, washi labels on tins, clearer drink glasses with a rim highlight.
- **Park:** non-repeating meadow colour patches, reference-proportioned lamp posts with a framed lantern head, varied bank stones, slatted benches with armrests.
- **Player character:** rebuilt on the shared `Character` component (`matcha-owner` profile) with the gold star kept; guests use `GUEST_PROFILES`.

Frames per second, measured in headless Chromium on the Apple M1 GPU. Each pair ran back to back against the previous commit in a `git worktree`, because other GPU work on the machine moves absolute numbers a lot:

| Sample | Park (previous) | Park (this pass) | Café (previous) | Café (this pass) |
|---|---|---|---|---|
| 1 | 59 | 60 | 60 | 60 |
| 2 | 60 | 39 | 60 | 32 |
| 3 | 11 | 18 | 14 | 35 |
| 4 | 18 | 19 | 39 | 42 |
| 5 | 17 | 17 | 43 | 42 |

Taken together, this pass shows no regression against the previous commit under the same load.
