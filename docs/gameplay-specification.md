# Gameplay Specification

This document describes the authoritative behavior of the existing Cozy Matcha Café game independently of legacy visuals. It is derived from repository code and should be treated as a functional source of truth for migration work.

## 1. Core gameplay loop

1. The player completes onboarding and chooses a player name/avatar.
2. The player navigates among Park, Grocer, Garden, Café, and management menus.
3. The player prepares matcha drinks to serve customers and earns coins.
4. The player spends coins in the Grocer to restock pantry ingredients.
5. The player tends Garden plants and harvests ingredients.
6. The player completes level objectives, unlocks levels/upgrades, and progresses the café.

The café counter is the central earnings activity. Park, Garden, and Grocer support preparation, restocking, and progression.

## 2. Scene functionality

### Park

The park is a 3D exploration scene with player movement and nearby NPCs.

- The player moves with WASD-style input or the scene D-pad.
- Movement supports the four cardinals and diagonals.
- Ground collision prevents walking through obstacles and sealed river zones.
- The bridge provides a walkable crossing elevated by `groundElevation`.
- The player can click walk to a destination or bench.
- A bench click seats the player and removes bench occupancy from other characters.
- Manual movement stands the player up from a bench.
- Waving targets the nearest visible NPC within range.
- NPCs follow generated routes, may sit, enter/leave buildings, and fade in/out.
- Gold portal markers indicate Grocer, Matcha Café, and Garden entrances.
- Interactable context should switch between portal, sit, and stand actions.
- The in-game clock continues to drive day/night state.

### Grocer

- 13 purchasable ingredient types exist in `grocerCatalog`.
- Each item has a price, visual shape, shelf position, and optional GLB asset.
- Shelf stock has a capacity of two per item.
- The cart can hold at most 13 items.
- Adding an item is blocked when stock is sold out or the cart total would exceed coins.
- Removing a cart item restores one unit to shelf stock.
- Checkout rejects empty carts or insufficient coin totals.
- Checkout deducts coins and adds one pantry unit for each checked-out cart item.
- Shelves can be restocked to capacity.

### Garden

- Six plant definitions exist: strawberry, matcha, honey, blueberry, peach, and tea.
- Every plant has growth from 0 to 100 in 0.5% increments.
- Initial growth is zero and the first maintenance window opens immediately.
- Maintenance adds 5 growth.
- After maintenance, the next window opens after two in-game real-time hours.
- A missed window has a two-hour grace period.
- Missing the grace period adds a one-time growth penalty of 2.5%.
- Harvest yields five pantry units and is only allowed at 100% growth.
- Growth can be restarted after harvest.
- Ads add 25 growth and are limited to three watches per plant per day.
- Daily ad reset follows local calendar date.
- Activity history is retained for 12 recent entries.
- Garden timers and action availability use `Date.now()` plus an optional clock offset.

### Café

- The café stall stands where the Matcha Cart is in the park; the park seen past the counter is the real park, anchored and scaled to the stall (`stall/world.ts`).
- A guest walks up the kiosk path, stops at the centre of the counter, faces the barista and orders. The order bubble appears only once they arrive.
- Recipes contain vessel (bowl, cup or glass), hot/iced, colours, base pay, patience, and ordered preparation steps.
- Every step is one of ten reusable preparation actions (sift, pour, steep, honey, ice, fruit, muddle, whisk, foam, serve), each with a short interaction of about four seconds or less: tap in the arc, hold and release on the line, tap to drop on target, tap on four beats, or tap as the ring closes.
- The drink is composed from the completed steps (`cafe/drink.ts`), so every ingredient visibly changes the level, layers, colour, foam, ice, fruit and steam as it goes in.
- Each step grade contributes to overall quality.
- Ruined steps are tracked and can cause a low-quality or failed order.
- Patience decreases in timed play.
- Successful outcomes award base pay, quality/tip/stock/streak bonuses where available.
- Successful and excellent outcomes add coins and progression/leaderboard events.
- Loss outcomes add no serve reward and reset streak.
- Pantry checks consume the relevant ingredient for completed steps.
- Stock warnings can reduce or adjust reward logic.

### Management

- The player can open a pause/game menu.
- The menu supports main navigation, levels, inventory, upgrades, leaderboard, settings, and account/recovery.
- Nine progression levels exist.
- Café upgrades are grouped into size, interior and exterior. Decorations stack: any number can be shown at once (`equippedUpgrades.decor`).
- Every decoration has a 3D component in `visual-system/cafe/decor/`. Stall-mounted items appear behind the counter; forecourt items stand in the park, so they show from the park and through the café window. Shop thumbnails are renders of those components (`scripts/render-decor-thumbnails.mjs`).
- Audio settings control music, SFX, and ambient levels.
- Profile name and avatar can be persisted.
- Progression and game state support local persistence and optional Supabase cloud save.

## 3. Authoritative state

- `useGameStore` owns onboarding, profile, level, objective progress, in-game time, audio, upgrades, equipped upgrades, earnings, menu state, sync state, and cloud snapshot creation.
- `useGrocerStore` owns coins, cart, pantry, and shelf stock.
- `useGardenStore` owns garden clock offset and plant maintenance/growth state.
- `useProgressionStore` owns a second local progression model used by some legacy/scene code.
- `useGardenStore` and `useGrocerStore` persist to localStorage through Zustand.
- `useGameStore` snapshots all major state for Supabase recovery save/restore.
- Supabase RPC functions are used for save, restore, leaderboard, and coin earning.

## 4. Level objectives

Level definitions in `gameData.ts` and `levelCatalog.ts` contain overlapping but not identical progression implementations. The migration must establish one authoritative level catalog before integration.

Known level themes:

1. First Whisk
2. Garden Sprouts
3. Morning Rush
4. Cozy Glow
5. Harvest Festival
6. Tea House Expansion
7. Matcha Connoisseur
8. Sakura Season
9. Grand Matcha Master

## 5. Existing recipes

Ten recipes, each a distinct sequence of preparation actions: Traditional Hot Matcha, Honey Iced Matcha Latte, Strawberry Iced Matcha, Hot Peach Tea, Iced Peach Tea, Iced Mango Tea, Iced Watermelon, Berry Banana Matcha, Warm Honey Matcha Latte and Hot Green Tea. Only the two matcha drinks served hot are whisked.

## 6. Unresolved or divergent rules

- `gameData.ts` and `levelCatalog.ts` represent overlapping progression systems with different objective schemas and reward behavior.
- `gameStore.ts` and `progressionStore.ts` may double-count or disagree on level/serve/harvest event totals.
- The exact customer patience loss formula and stock penalty formula require tests/trace validation before migration.
- Cloud save conflict resolution is not defined for simultaneous devices.
- Public route naming and legacy `/park`, `/cafe`, `/garden`, `/grocer` paths need an explicit new route strategy.
- Existing visual demonstrations must not become authoritative gameplay state.
- Whether garden harvest units are exact fixed yields or variable quantities is not established beyond `harvestYield: 5`.

## 7. Technical constraints

- React + R3F + Three.js.
- Zustand persistence.
- Supabase REST RPC cloud sync.
- 50x in-game clock drives day/night.
- Vite route/screenshot environment is path-based.
- Mobile and desktop need pointer, keyboard, and D-pad support.
- The visual system currently mixes production-ready components and demonstrations.
