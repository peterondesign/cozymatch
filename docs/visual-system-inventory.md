# Visual System Inventory

## 1. Scope

This inventory covers production-style and experimental assets under `src/visual-system/`, legacy 3D scenes under `src/cafe`, `src/park`, `src/garden`, and `src/grocer3d`, plus shared UI in `src/Hud.tsx`, `src/game/`, and `src/levels/`.

## 2. UI and navigation

| Item | Location | Purpose | Readiness | Notes |
|---|---|---|---|---|
| Menu | `src/visual-system/menu/MenuPage.tsx` | Visual-system menu | Demo-ready | Reuse navigation patterns, not necessarily copy layout |
| Atomic UI page | `src/visual-system/ui/` | Buttons/cards/icons/HUD/QTE showcase | Partial | Strong reusable atoms; some demonstrations are experimental |
| Button atoms | `src/visual-system/ui/atoms.tsx` | General controls | Partial | Needs production state variants |
| Molecules | `src/visual-system/ui/molecules/` | Controls and button groups | Partial | Consolidate duplicate controls |
| Organisms | `src/visual-system/ui/organisms/` | UI overview compositions | Experimental | Good reference, not production authority |
| HUD | `src/Hud.tsx` | Coins, leave button, notice, D-pad | Production-capable | 8-way D-pad and shared movement ref should be promoted |
| Game HUD | `src/game/GameHudBar.tsx` | In-game level/menu HUD | Production-capable | Merge visual language with visual-system HUD |
| Pause/menu | `src/game/PauseMenu.tsx`, `OnboardingModal.tsx` | Global overlay | Production-ready | Reuse behavior and reskin through shared UI |
| Legacy scene HUD | `src/SceneHud.tsx` | Legacy scene controls | Legacy | Remove after migrated |

## 3. Characters

| Item | Location | Purpose | Readiness | Notes |
|---|---|---|---|---|
| Character profiles | `src/visual-system/characters/character-profiles.ts` | Ten-person cast as data: hair, top, accessories, age, palette | High | New characters are combinations of shared parts |
| Character hair | `src/visual-system/characters/character-hair.ts` | Parametric hair shell (crop, coily, high-top, side part, long, receding) and the hood | High | Shells are cached and shared |
| Character props | `src/visual-system/characters/character-props.tsx` | Lineup rendering, pose, clothing | High | Reusable for NPCs and owner |
| Character animation | `src/visual-system/characters/character-animations.ts` | Idle/walk/wave/sit state data | High | 8 directions and transitions |
| Character scene | `src/visual-system/characters/CharacterScene.tsx` | Turnaround and lineup | Demo-ready | Useful visual QA but separate from gameplay |
| Owner character | `src/visual-system/park/MatchaOwnerCharacter.tsx` | Playable Matcha Owner | High | Shared `Character` with the `matcha-owner` profile, plus the gold star |
| Legacy Park owner GLB | `src/park/ParkOwnerCharacter.tsx` | Game owner animation rig | Partial/asset-dependent | Verify GLB availability before promotion |

## 4. Park

| Item | Location | Purpose | Readiness | Notes |
|---|---|---|---|---|
| Park visual page | `src/visual-system/park/ParkPage.tsx` | Living 24h park showcase | High | 24h controls, sound, D-pad integration |
| Park scene | `src/visual-system/park/ParkScene.tsx` | Rendering, visitor, paths, portal, river composition | High | Promote gameplay-neutral environment pieces |
| Architecture | `src/visual-system/park/park-architecture.tsx` | Grocer, kiosk, bridge, furniture | Partial/needs final QA | Kiosk wears the player's exterior decor and a cast barista |
| Trees and bushes | `src/visual-system/park/park-trees.tsx` | Forked trunks with clustered floret canopies | High | One instanced draw call per canopy; three variants, seeded |
| Park geometry | `src/visual-system/park/park-geometry.ts` | Terrain, river spline, bridge layout | High | Authoritative for wide world and terrain |
| Park water | `src/visual-system/park/park-water.tsx` | Animated reflective shader | High | Use shared with final park |
| Park materials/textures | `src/visual-system/park/park-look.tsx` | Clay/colour palettes and canvas textures | High | Promote but centralize in visual tokens |
| Park time | `src/visual-system/park/park-time.ts` | 24h presets and interpolation | High | Integrate with authoritative game clock |
| Park gameplay sim | `src/visual-system/park/park-sim.ts` | Movement/click/bench/portal logic | High | Must reconcile with legacy `src/park/parkV2Sim.ts` |
| Legacy park sim | `src/park/parkV2Sim.ts` | Rules, NPCs, bridge, benches | High gameplay | Preserve behavior; separate rendering |
| Legacy park scene | `src/park/ParkV2Scene.tsx` | Legacy 3D presentation | Legacy | Replace after migration |
| Legacy park assets | `src/park/ParkV2Props.tsx`, `public/assets/park-v2/` | Building/foliage/rocks/models | Mixed | Many hero assets deleted/missing; re-evaluate CDN strategy |

## 5. Garden

| Item | Location | Purpose | Readiness | Notes |
|---|---|---|---|---|
| Garden visual page | `src/visual-system/garden/GardenPage.tsx` | Ingredient 3-stage swiper | High design demo | Use for visual language, not growth timing |
| Garden scene | `src/visual-system/garden/GardenScene.tsx` | Planter, shovel, soil, stage layout | High | Production candidate |
| Ingredient models | `src/visual-system/garden/garden-ingredients.tsx` | 13 ingredients × 3 stages | High prototype | Needs stage model coverage review for every edge |
| Garden logic | `src/garden/gardenLogic.ts` | Growth, missed penalty, maintenance, harvest | Production authority | Must remain independent of Three.js |
| Garden catalog | `src/garden/gardenCatalog.ts` | Six growable plants/stages | Production authority | Missing visual-stage assets for some plants |
| Garden store | `src/garden/gardenStore.ts` | Timer and persistence | Production authority | Integrate with unified save snapshot |
| Legacy Garden scene | `src/garden/Garden3DScene.tsx` | Old 3D presentation | Legacy | Replace after verified integration |
| Legacy Garden UI | `src/garden/GardenScreen.tsx` | Old controls/history/actions | Hybrid | Preserve rules, replace visual components |

## 6. Café

| Item | Location | Purpose | Readiness | Notes |
|---|---|---|---|---|
| Café page | `src/visual-system/cafe/CafePage.tsx` | Order loop: guest, order bubble, prep, result | Production | Same component for `/cafe` and the visual-system preview |
| Stall scene | `src/visual-system/cafe/stall/StallScene.tsx` | Stall, camera rig, lights, park window | Production | Park anchored at real scale via `stall/world.ts` |
| Prep station | `src/visual-system/cafe/stall/prep.tsx`, `whisking.tsx` | Vessels, layered drink, tools and effects per action | Production | Reads `PrepState` every frame; no React re-renders |
| Café customer | `src/visual-system/cafe/stall/customer.tsx` | Walk up, face, react, leave | Production | Uses the shared park characters |
| Prep QTE | `src/visual-system/cafe/PrepQte.tsx` | Five short interactions for ten actions | Production | Scoring in `src/cafe/qte.ts` |
| Decorations | `src/visual-system/cafe/decor/` | Every purchasable decoration in 3D, plus thumbnail preview page | Production | `/visual-system/decor?item=<id>`; re-render thumbnails with `node scripts/render-decor-thumbnails.mjs http://localhost:<port>` |
| QTE showcase | `src/visual-system/ui/qte/` | Meters, arcs, timing, showcase | Reference | Earlier explorations |
| Recipes | `src/cafe/recipes.ts` | Recipe catalog/rules | Production authority | Steps are composed from `PrepActionKind` |
| Drink model | `src/cafe/drink.ts` | What the drink looks like after each step | Production authority | Pure; tested |
| Audio | `src/cafe/audio.ts` | Café audio | Production-capable | Centralize volume/audio settings |

## 7. Grocer

| Item | Location | Purpose | Readiness | Notes |
|---|---|---|---|---|
| Grocer visual page | `src/visual-system/grocer/GrocerPage.tsx` | Placeholder visual-system page | Low | Replace with promoted grocer visual |
| Legacy Grocer 3D | `src/Grocer3D.tsx`, `src/GrocerScene.tsx` | Functional shopping world | Hybrid | Preserve cart/collision and rework visuals |
| Grocer catalog/store | `src/grocerCatalog.ts`, `src/store.ts` | Products, stock, cart, checkout | Production authority | One of highest reuse priorities |
| Grocer 3D kit | `src/grocer3d/` | Shelves, furniture, produce, carts | Partial | Use reused material/geometry patterns |

## 8. Shared rendering and assets

| Item | Location | Purpose | Readiness | Notes |
|---|---|---|---|---|
| Scene lighting | `src/sceneLighting.ts` | Lighting settings | Partial | Centralize visual lighting presets |
| Scene lifecycle | `src/sceneLifecycle.ts` | Night/load lifecycle | Production-capable | Promote into core scene lifecycle |
| Asset loader | `src/assetLoader.ts` | CDN/local fallback | Partial | Needs manifest-based validation |
| Supabase sync | `src/game/supabaseSync.ts` | Save/restore/leaderboard | Production-capable | Keep backend integration |
| SFX/ambient | `src/sfx.ts`, `src/game/ambientAudio.ts` | Audio | Production-capable | Shared volume system |
| Icons | `src/visual-system/ui/icons.tsx`, `src/cafe/CafeIcons.tsx` | UI and game icons | Partial | Consolidate duplicates |

## 9. Recommended reuse

Promote first:

- Park `park-sim.ts` gameplay logic where behavior matches `parkV2Sim.ts`.
- Character geometry, pose, and animation modules.
- Garden rule/store/catalog logic.
- Grocer catalog/store logic.
- Café recipe/data/rule logic.
- Zustand game-store/cloud snapshot logic.
- Shared HUD, D-pad, pause, onboarding, and progress components.
- Park terrain, bridge, water, lighting, palette, and 24h system.
- Kiosk and Grocer hero geometry with procedural textures.

Defer or replace:

- Legacy 3D scenes as presentation shells.
- Duplicate level/progression implementations.
- Placeholder visual-system Grocer page.
- Experimental UI showcase pages not used by gameplay.

## 10. Known migration gaps

- `public/assets/grocer/` currently contains no published GLB files.
- `grocerCatalog.ts` references 13 generated ingredient models that are not present on disk.
- `wooden-rack.glb`, `shopping-cart.glb`, and `clerk.glb` are also missing.
- The Grocer scene must use a manifest-aware fallback until these assets are generated or replaced.
- Missing assets should be reported by tests/build tooling as migration gaps, not silently replaced with generic primitives in the final game.

