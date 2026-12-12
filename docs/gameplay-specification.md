# Gameplay Specification

This document describes the authoritative behavior of the existing Cozy Matcha Café game independently of legacy visuals. It is derived from repository code and should be treated as a functional source of truth for migration work.

## 1. Core gameplay loop

1. The player starts in the Café (`/` routes directly to `/cafe`), completes onboarding, and chooses a player name/avatar.
2. The player navigates among Café, Park, Grocer, Garden, and management menus using the prominent top-left Back HUD button and park portals.
3. The player prepares matcha and fruit drinks to serve customers, wipes down the counter after every 10 served drinks, and earns coins.
4. The player spends coins in the Grocer (or the timed PRO Farmer’s Market) to restock pantry ingredients up to 100 units per item.
5. The player tends Garden plants with first-person watering and harvests ingredients into the pantry.
6. The player explores the riverside park on foot or by bicycle, completes 15 free level milestones, equips café décor, and can optionally unlock the one-time PRO upgrade.

The café counter is the central earnings activity. Park, Garden, and Grocer support preparation, restocking, and progression.

## 2. Scene functionality

### Park

The park is a 3D exploration scene with player movement and nearby NPCs.

- The player moves with WASD-style input or the scene D-pad at a relaxed 3.2 m/s on foot, or mounts a bicycle (`B` key, HUD button, or bike rack) to ride faster across paths and the bridge; park visitors also cycle along the loops. Cycling is free for all players.
- Movement supports the four cardinals and diagonals.
- Ground collision prevents walking through obstacles and sealed river zones.
- A full river with an upstream eastern waterfall runs across the entire park for all players, crossed by an elevated wooden bridge (`groundElevation`), with a scenic hillside viaduct and recurring steam train passing behind the village.
- Expanded riverside landmarks include a scenic windmill/farm on the west meadow, an interactive swing set on the east bank, four categorized Farmer’s Market stalls across the bridge (Berry Patch, Tea Garden, Sun Orchard, and Dairy & Ice), and unobstructed sightlines to the Matcha Café.
- The player can click walk to a destination or bench.
- A bench click seats the player and removes bench occupancy from other characters.
- Manual movement stands the player up from a bench.
- At most two visitors are in the park at once, each on a purposeful walk or bike ride: to the café, out of the grocer and over the bridge, a turn of the loop then into the grocer, or a rest on a bench. They arrive and leave at the park's edges and doorways, keep to the paths, step around the player and give a conversation a wide berth.
- Waving to someone within 5.2 m with a clear line between you starts a conversation (see Park conversations); otherwise it is just a friendly wave.
- Gold portal markers indicate Grocer, Matcha Café, and Garden entrances.
- Interactable context switches between portal, market stall, swing, bike rack, delivery handoff, sit, and stand actions.
- The in-game clock continues to drive day/night state and Farmer’s Market hours (8:00 AM–6:00 PM).

### Park conversations

1. A "Wave to <name>" button appears beside the action buttons when someone is close enough.
2. The visitor turns, waves back, then walks to a comfortable 1.35 m and both face each other.
3. The camera saves its position, target, zoom and orientation and eases into a three-quarter over-the-shoulder shot on whichever side is clear of scenery. The background softens where the frame rate allows.
4. Three decisions follow, each with three replies (tap, or press 1, 2, 3): find common ground, discover whether the café would be welcome, then act on it.
5. The visitor reacts, the outcome stamps in, and the multiplier starts.
6. The camera returns exactly to where it was; the visitor heads for the café if they were won over, otherwise for an exit. Movement comes back.

Rules (`src/game/conversation/`):

- Every encounter rolls a hidden persona from that character's tendencies: personality (friendly, reserved, busy, curious, sceptical, enthusiastic, indifferent, hostile), mood (bright, calm, rushed, weary, guarded), two interests (gardening, fashion, food, fitness, relaxation, tea, work, local businesses, healthy living) and whether a café is welcome today. None of it is shown; players read it from what is said.
- Options are written to all sound reasonable. Hidden rapport and pressure decide what lands: being too forward with someone guarded backfires, being too passive with someone keen wastes the chance.
- Stepping back from someone who wants to leave ends the conversation well. Pressing someone openly unreceptive ends it at once as a poor outcome.
- "Walk away" cancels at any point with no reward and no penalty.
- Only one conversation can run at a time, and someone already spoken to cannot be waved over again.

| Outcome | Multiplier |
|---|---|
| Excellent conversation and natural promotion | 2× |
| Positive social interaction | 1.5× |
| Neutral, or respectful disengagement | 1× (any running boost is kept) |
| Poor, insensitive or pushy | 0.5× |

- The multiplier lasts 60 seconds of real time from the moment it is awarded and is stored in `useGameStore.goldBoost`, so the countdown continues unchanged across every scene and the menus. A new non-neutral outcome replaces it.
- It multiplies the whole café payout (drink, tip, streak and pantry bonus); the result card shows the difference as "Park chat 2× +53" or "−16".
- After an excellent conversation every satisfied guest tips; otherwise a satisfied (non-excellent) guest tips 70% of the time.
- Visitors won over walk off towards the café and become the next guest at the counter ("met you in the park").
- Every finished conversation records `converse`; positive outcomes and respectful disengagement also record `good_conversation`.

### Grocer & Farmer’s Market

- 13 purchasable ingredient types exist in `grocerCatalog`.
- Each item has a price, visual shape, shelf position, and optional GLB asset.
- Grocer shelf stock has a capacity of 6 per item (`SHELF_CAPACITY = 6`), and pantry storage holds up to 100 units per ingredient (`STOCK_CAPACITY = 100`).
- The cart can hold at most 13 items.
- Adding an item is blocked when stock is sold out, pantry capacity would be exceeded, or the cart total would exceed coins.
- Removing a cart item restores one unit to shelf stock.
- Checkout rejects empty carts, pantry overflow, or insufficient coin totals.
- Checkout deducts coins and adds one pantry unit for each checked-out cart item.
- Shelves can be restocked to capacity.
- The four riverside Farmer’s Market stalls (Berry Patch, Tea Garden, Sun Orchard, and Dairy & Ice) partition all 13 ingredients, open from 8:00 AM to 6:00 PM (`inGameMinutes` in `[480, 1080)`), discount prices to `max(1, ceil(price / 2))`, and stock up to 8 units per ingredient per in-game day (`MARKET_STOCK = 8`). Browsing is open to everyone; purchasing requires PRO.

### Garden

- Six plant definitions exist: strawberry, matcha, honey, blueberry, peach, and tea.
- The garden lists every crop with its growth, stage, what it needs and when, a rewarded boost (ad-free for PRO), harvest, and a folded activity history; the planter shows the selected crop at its real stage.
- Tending a plant plays a first-person watering can POV animation pouring droplets onto the soil before applying maintenance.
- Every plant has growth from 0 to 100 in 0.5% increments.
- Plants also grow on their own: +0.5% every 10 minutes. Left alone a crop ripens in about 33 hours, so the garden moves between sessions, while caring for it every window and using the daily boosts brings a harvest within a day.
- Initial growth is zero and the first maintenance window opens immediately.
- Maintenance adds 5 growth.
- After maintenance, the next window opens after two in-game real-time hours.
- A missed window has a two-hour grace period.
- Missing the grace period adds a one-time growth penalty of 2.5%.
- Harvest yields five pantry units (clamped to the 100-unit pantry cap) and is only allowed at 100% growth.
- Growth can be restarted after harvest.
- Boosts add 25 growth and are limited to three uses per plant per day (30-second rewarded ad for free players; instant and ad-free for PRO players).
- Daily boost reset follows local calendar date.
- Activity history is retained for 12 recent entries.
- Caring for a plant records `maintain_garden` and `water_crop`; harvesting records `harvest_garden`, records the harvested ingredient for fresh-drink objectives, and adds the yield to the pantry.
- Garden timers and action availability use `Date.now()` plus an optional clock offset.

### Café

- The café stall stands where the Matcha Cart is in the park; the park seen past the counter is the real park, anchored and scaled to the stall (`stall/world.ts`).
- A guest walks up the kiosk path, stops at the centre of the counter, faces the barista and orders. The order bubble appears only once they arrive. On completion, the guest physically reaches out, takes the prepared vessel (bowl, cup, or glass) in both hands, and carries it away.
- Recipes contain vessel (bowl, cup or glass), hot/iced, colours, base pay, patience, and ordered preparation steps.
- Every step is one of ten reusable preparation actions (sift, pour, steep, honey, ice, fruit, muddle, whisk, foam, serve), including interactive swipe/drag fruit slicing with split halves, juice splash, and crisp liquid pour/ripple/meniscus shaders.
- The drink is composed from the completed steps (`cafe/drink.ts`), so every ingredient visibly changes the level, layers, colour, foam, ice, fruit and steam as it goes in.
- Every 10 served drinks (`CLEAN_AFTER = 10`), the counter becomes sticky and requires an interactive wiping-hand cleaning mini-game (`CounterClean.tsx`) before the next order starts.
- PRO players can accept a café bike delivery ticket, pack the matching drink, and pedal it to the east-bank swing recipient for +75 gold (`DELIVERY_FEE = 75`, multiplied by active park conversation boost).
- Each step grade contributes to overall quality.
- Ruined steps are tracked and can cause a low-quality or failed order.
- Patience decreases in timed play.
- Successful outcomes award base pay, quality/tip/stock/streak bonuses where available.
- Successful and excellent outcomes add coins and progression/leaderboard events. The serve is recorded last, so an order that completes a level never also counts towards the next one.
- The active park conversation multiplier applies to the payout (see Park conversations).
- Loss outcomes add no serve reward and reset streak.
- Pantry checks consume the relevant ingredient for completed steps.
- Stock warnings can reduce or adjust reward logic.

### Management & PRO

- The player can open a pause/game menu.
- The menu supports main navigation, levels, inventory, upgrades, PRO showcase, leaderboard, settings, and account/recovery.
- Fifteen free levels teach each system; the Levels screen is a journey of milestones with the current lesson, its objectives, the reward and a shortcut to the right scene.
- The leaderboard ranks real players only, by gold earned in the last 24 hours or 7 days from the cloud ledger. It shows loading, empty and error states and never invents rivals.
- Café upgrades are grouped into size, interior and exterior. Decorations stack: any number can be shown at once (`equippedUpgrades.decor`). Six exclusive riverside pieces are marked PRO and included at zero gold for PRO players.
- Every decoration has a 3D component in `visual-system/cafe/decor/`. Stall-mounted items appear behind the counter; forecourt items stand in the park, so they show from the park and through the café window. Shop thumbnails are renders of those components (`scripts/render-decor-thumbnails.mjs`).
- One-time PRO upgrade (`players.is_pro` in Supabase + StoreKit 2 `cozy_matcha_premium` on iOS 16+) unlocks exactly four benefits: Farmer’s Market shopping, bike deliveries, six exclusive riverside décor items, and ad-free play (instant garden boosts and no park noticeboard ad). Purchases remain gated on native iOS behind `VITE_IOS_PRO_ENABLED=true` and a live StoreKit product price until App Store Connect and server-side receipt fulfillment are enabled.
- Audio settings control music, SFX, and ambient levels.
- Profile name and avatar can be persisted.
- Progression and game state support local persistence and optional Supabase cloud save with monotonic transaction merge (`hasNewerTransactions`), stale-autosave rejection (`applySyncResponse`), and cross-account isolation on recovery-code restore.

## 3. Authoritative state

- `useGameStore` owns onboarding, profile, level, objective progress, in-game time, audio, upgrades, equipped upgrades, earnings, menu state, sync state, and cloud snapshot creation.
- `useGrocerStore` owns coins, cart, pantry, and shelf stock.
- `useGardenStore` owns garden clock offset and plant maintenance/growth state.
- `useGameStore.goldBoost` holds the conversation multiplier; `useGameStore.invitedGuests` queues visitors heading for the café.
- `useConversationStore` (not persisted) owns the one conversation that can be running in the park.
- `useGardenStore` and `useGrocerStore` persist to localStorage through Zustand.
- `useGameStore` snapshots all major state for Supabase recovery save/restore.
- Supabase RPC functions are used for save, restore, leaderboard, and coin earning.

## 4. Level objectives

`LEVELS` in `src/game/gameData.ts` is the single level catalog; events only count towards the current level.

1. First Whisk: serve 2, earn 40 gold.
2. Garden Sprouts: visit the garden, care for a plant, serve 2.
3. Supply Run: visit the grocer, buy 3 items, serve 3.
4. Hello, Neighbour: talk with 2 park visitors, have 1 good conversation, serve 3.
5. Cozy Glow: buy a decoration, 1 excellent drink, serve 4.
6. Harvest Festival: harvest, buy 5 items, serve 5.
7. Tea House Expansion: buy an upgrade, 2 excellent drinks, earn 250.
8. Matcha Connoisseur: 3 excellent drinks, care for plants 3 times, 2 good conversations.
9. Sakura Season: buy 8 items, earn 450, serve 10.
10. Grand Matcha Master: buy an upgrade, 5 excellent drinks, earn 700.
11. Fresh Cuts: serve 2 fruit drinks, serve 1 drink with clean cuts.
12. From the Garden: water a crop, harvest a crop, serve a drink with your harvest.
13. Along the River: cycle across the bridge, take a turn on the swing.
14. Closing Sparkle: serve 3 drinks, wipe down the counter.
15. Riverside Tea House: serve 1 excellent fruit drink, chat with a park visitor, use your harvest in a drink.

## 5. Existing recipes

Ten recipes, each a distinct sequence of preparation actions: Traditional Hot Matcha, Honey Iced Matcha Latte, Strawberry Iced Matcha, Hot Peach Tea, Iced Peach Tea, Iced Mango Tea, Iced Watermelon, Berry Banana Matcha, Warm Honey Matcha Latte and Hot Green Tea. Only the two matcha drinks served hot are whisked.

## 6. Unresolved or divergent rules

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
