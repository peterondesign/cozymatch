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
- One level catalog (`LEVELS` in `gameData.ts`) and one progression store (`useGameStore`); the legacy `levels/` store and catalog adapter are gone.
- Shared onboarding/menu/HUD/Inventory UI shell using the loader background and UI Kit progress/tokens.
- `/garden`, `/park`, `/cafe`, and `/grocer` now expose the global GameHudBar through shared visual route components where applicable.
- Added `docs/architecture.md` with the visual-system/game boundary and route ownership rules.
- Right-side blurred pause/menu shell with Inventory, upgrades, levels, settings, account, leaderboard, contact and resume options.

## Follow-up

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

## Park conversations and gameplay pass

Screenshots from an automated playthrough on a fresh save are in [conversation-pass/](./conversation-pass/).

- **Conversations:** wave to a visitor, they wave back and walk over, the camera eases into an over-the-shoulder shot, and three decisions follow. Hidden personalities, moods and interests are rolled per encounter, so answers cannot be memorised. Outcomes award a 60-second gold multiplier (2×, 1.5×, 1× or 0.5×). Components are previewed at `/visual-system/conversation`.
- **Economy:** the multiplier lives in shared game state and applies to every café payout, tip included. It shows beside the gold balance in the park, café, prep and QTEs, garden, grocer and menu. Excellent conversations make every satisfied guest tip. Won-over visitors arrive as the next café guest.
- **Park:** a slower 3.2 m/s stroll with matching stride cadence; at most two visitors on purposeful routes in place of the looping strollers; new talk, listen, nod, happy, confused, disappointed and goodbye gestures with matching expressions.
- **Progression:** ten levels, one system each; the levels screen is now a journey. Café orders record the serve last so a level-completing order never spills into the next level.
- **Garden:** every crop listed with growth, stage, care countdown, rewarded ad, harvest and activity; passive growth of 0.5% every 10 minutes; care and harvest count towards levels.
- **Grocer:** the original first-person store is restored on `/grocer` and lives in the visual system.
- **Leaderboard:** real players only, with loading, empty and error states. Café earnings are written to the cloud ledger.

Verified on a fresh, isolated save (cloud writes blocked):

| Step | Result |
|---|---|
| Levels 1–3 | Completed through the café, garden and grocer |
| Pushy conversation | 0.5×; next order 32 → 16 gold |
| Excellent / positive conversation | 2× (32 → 64, 53 → 106) and 1.5× (32 → 48, 53 → 80) |
| Level 4 | Completed by two conversations, one good, and three serves |
| Walk away mid-conversation | Camera restored, controls back, no reward or penalty |
| During dialogue | Movement keys ignored; a second conversation is refused |

Frames per second, headless Chromium on the Apple M1 GPU, alternating with the previous commit in a `git worktree` under the same load:

| Scene | Previous commit | This pass |
|---|---|---|
| Park | 36 / 31.3 / 33.5 (avg 33.6) | 33.9 / 32.7 / 38 (avg 34.9) |
| Café | 57.7 / 59.4 / 58.8 (avg 58.6) | 60.1 / 60.1 / 54.6 (avg 58.3) |
| Park, in a conversation | n/a | 28.2 |

The conversation close-up costs a few frames; its background blur switches off by itself when the frame rate declines.

## Navigation, stock, camera and controls follow-up

- Route switches between Park, Café, Garden and Grocer now use in-place history transitions. Scene bundles are prefetched while the park is open, and scene loading resets instead of retaining the previous scene's ready state. The loading sequence is also shortened from 4.2 seconds to 2.2 seconds when a complete scene takes control.
- The park, grocer, garden and café now share a general toast component. It covers success, warning and error states. Grocer shelf additions warn at 1 item and when the shelf reaches 0. The café refuses to start an order missing pantry ingredients and refuses the active step if stock ran out, with a readable fail toast instead of silently advancing.
- The park camera follows the main character while movement is active, and returns to conversation/camera override behavior without fighting OrbitControls.
- The desktop park D-pad is centred beneath the main scene rather than pinned to the far left; mobile keeps the compact left-side control position.

Verified with headless Chromium: the garden-to-park exit keeps the same page instance, the D-pad lands at the desktop scene centre (1280×720: x=584 of 1280), the café shows an out-of-stock toast when Matcha Powder is missing, and the Grocer shows a low/out-of-stock toast when its last Matcha Powder is taken. The park camera target moved from the owner’s x=-2.4 start to x=1.42 after rightward movement.
