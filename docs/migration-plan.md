# Migration Plan

## 1. Source of truth

- Gameplay behavior: `docs/gameplay-specification.md`.
- Visual assets and readiness: `docs/visual-system-inventory.md`.
- Existing legacy scenes are functional references until replacement slices pass tests and visual QA.

## 2. Architecture boundaries

### Keep and separate

- Keep pure gameplay logic independent of React/Three.
- Keep persistent state in Zustand or a single controller module.
- Move rendering components into controlled visual modules.
- Keep scene routes thin and use shared loading/HUD/menu shells.

### Rewrite or reconcile

- Reconcile duplicate progression systems.
- Reconcile duplicate park player/bridge logic.
- Reconcile visual-system Garden ingredient names with live pantry catalog IDs.
- Replace route-specific ad hoc state before adding scene connectivity.

### Promote

- Character geometry and rig/state components.
- Park terrain, bridge, water, 24h, palette, and Kiosk/Grocer architecture.
- Garden logic/store/catalog.
- Grocer catalog/store.
- Café recipes/outcome functions.
- Shared D-pad/HUD/pause/audio.

### Retire only after verification

- Legacy scene-specific 3D implementations.
- Duplicate UI organisms and icon systems.
- Obsolete placeholder scene pages.
- Visual assets with no manifest/readiness evidence.

## 3. Dependency order

1. Documentation and architecture.
2. Unified state/progression model.
3. Shared route/HUD/loading/audio/asset shell.
4. Café slice.
5. Park slice.
6. Garden slice.
7. Grocery slice.
8. Progression/management.
9. Full integration.
10. Legacy cleanup and full visual QA.

## 4. Unified state decisions

- One level catalog should replace the overlapping definitions.
- `useGameStore` should own profile, scene, clock, audio, upgrades, cloud sync, and high-level events.
- `useGrocerStore` should own coins/cart/pantry/stock.
- `useGardenStore` should own timers/growth/harvest.
- A facade module may aggregate reads/writes but not create alternate state.
- Scene components should read state and emit actions instead of mutating persisted state internally.

## 5. Visual promotion rules

- Clay screenshots before colour.
- No primitive-only silhouettes.
- Shared materials and palette tokens centralize visual values.
- Per-character, per-plant, per-ingredient stage models are keyed in manifests.
- Kiosk and Grocer remain separate from gameplay logic and take state via props.
- Missing GLBs use controlled fallbacks, never silent broken paths.

## 6. Scene slice acceptance

### Foundation

- Routes, onboarding, pause/menu, save/restore, clock, loading, and audio operate.
- Mobile layout and keyboard/pointer controls have no overlap.

### Café

- One complete recipe can be prepared and served.
- Pantry is consumed, coins are awarded, events update progression, and outcome UI appears.

### Park

- WASD, D-pad, click-to-walk, sit, wave, bridge, obstacles, NPC, and portals are verified.

### Garden

- Existing timer/maintenance/harvest logic remains unchanged.
- Ingredient stage models reconcile with harvested pantry IDs.

### Grocery

- Stock/cart/checkout updates persist and cannot exceed limits or funds.

### Management

- Levels, inventory, upgrades, settings, account, and cloud state use shared UI.

## 7. Git checkpoints

- Checkpoint before docs.
- Checkpoint before state consolidation.
- Checkpoint before replacing Café.
- Checkpoint before replacing Park.
- Checkpoint before replacing Garden.
- Checkpoint before replacing Grocer.
- Checkpoint before legacy cleanup.

