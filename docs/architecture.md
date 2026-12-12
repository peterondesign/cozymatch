# Cozy Matcha Café Architecture

## Boundary

`src/visual-system/` owns presentation: scene composition, materials, lighting, animation presentation, UI primitives, screen layouts, and preview data. `src/game/`, the stores, and the rule modules own gameplay state, persistence, progression, inventory, economy, and interaction decisions.

Playable routes are composed from visual-system scenes and the shared game shell:

| Route | Visual component | Game responsibility |
|---|---|---|
| `/` | redirects / mounts `/cafe` | player starts at the café counter |
| `/park` | `visual-system/park/ParkPage.tsx` | movement, cycling, portals, 4-stall market, swing, bike delivery, time, sit/wave state |
| `/garden` | `visual-system/garden/GardenPage.tsx` | POV watering, growth timers, maintenance, PRO/rewarded boosts, harvest, pantry |
| `/cafe` | `visual-system/cafe/CafePage.tsx` | recipe/session progression, fruit slicing, liquid craft, customer handoff, 10-drink counter cleaning, delivery tickets, rewards |
| `/grocer` | `visual-system/grocer/GrocerPage.tsx` with playable grocer composition | cart, 6-unit shelf stock, checkout, 100-unit pantry |

`/visual-system/*` remains a playground and never mounts the global game overlay. Playable routes mount the loader and `GameOverlay`.

## Integration rules

1. Add new presentation to `src/visual-system/` first.
2. Pass game state and callbacks into that presentation; do not duplicate scene renderers in route files.
3. Keep demonstration controls such as Clay/Colour toggles and lighting scrubbers behind visual-system routes or an explicit preview mode.
4. Shared UI components are the production primitives. Game screens should use `UiButton`, `UiIconButton`, `HudChip`, `InventorySlot`, and `UiImage` instead of bespoke equivalents.
5. Asset manifests and controlled procedural fallbacks must prevent missing optional assets from blanking a scene.
6. A scene is not considered integrated until its playable route is checked in a browser and its visual-system route remains independently previewable.

## Current migration state

- Park, Garden, and Café playable routes now use their visual-system scene components with `playable` mode.
- Park's authored GLBs are optional; missing terrain/hero props use rounded procedural fallbacks so the playable route remains renderable.
- The Grocer playable composition is exposed through the visual-system Grocer route wrapper while its existing gameplay controller is being promoted into that scene module.
- Legacy renderers remain on disk only as migration references and should not be added back to route selection.
