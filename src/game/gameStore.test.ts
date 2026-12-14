import { beforeEach, describe, expect, it } from 'vitest'
import { useGrocerStore } from '../store'
import { useGardenStore } from '../garden/gardenStore'
import { RECIPES } from '../cafe/recipes'
import {
  CAFE_UPGRADES,
  LEVELS,
  STOCK_CAPACITY,
  formatInGameTime,
  generateRecoveryCode,
  getStockInfo,
  hashRecoveryCode,
  isProDecor,
} from './gameData'
import {
  applySyncResponse,
  getEarnedInWindow,
  getLevelCompletion,
  normalizeEquipped,
  resolvePersistedRecoveryModalState,
  useGameStore,
} from './gameStore'
import {
  CLEAN_AFTER,
  DELIVERY_FEE,
  MARKET_STOCK,
  marketOpen,
  marketPrice,
  migrateJourney,
} from './riverside'
import {
  fetchCloudLeaderboard,
  getLiveOnlineCount,
  mergeLeaderboardRows,
  mergeSaveSnapshots,
  validateDisplayName,
} from './supabaseSync'

describe('gameData helpers', () => {
  it('classifies inventory stock separately from the 100-unit limit', () => {
    expect(getStockInfo(0)).toEqual({ level: 'empty', label: 'Out of stock', percent: 0 })
    expect(getStockInfo(1).level).toBe('low')
    expect(getStockInfo(5).level).toBe('low')
    expect(getStockInfo(6).level).toBe('moderate')
    expect(getStockInfo(29).level).toBe('moderate')
    expect(getStockInfo(30)).toEqual({ level: 'well', label: 'Well stocked', percent: 30 })
    expect(getStockInfo(105).percent).toBe(100)
  })

  it('generates whimsical high-entropy recovery codes and hashes them deterministically', async () => {
    const codeA = generateRecoveryCode()
    const codeB = generateRecoveryCode()
    expect(codeA).toMatch(/^[A-Z]+-[A-Z]+-[23456789A-Z]{4}-[23456789A-Z]{4}$/)
    expect(codeA).not.toBe(codeB)

    const h1 = await hashRecoveryCode(codeA)
    const h2 = await hashRecoveryCode(`  ${codeA.toLowerCase()}  `)
    expect(h1).toHaveLength(64)
    expect(h1).toBe(h2)
  })

  it('formats in-game clock time cleanly in 12-hour format', () => {
    expect(formatInGameTime(10 * 60 + 30)).toBe('10:30 AM')
    expect(formatInGameTime(0)).toBe('12:00 AM')
    expect(formatInGameTime(12 * 60 + 5)).toBe('12:05 PM')
    expect(formatInGameTime(19 * 60 + 45)).toBe('7:45 PM')
  })
})

describe('useGameStore', () => {
  beforeEach(() => {
    useGameStore.getState().resetAllGameData()
  })

  it('tracks level objectives and auto-advances on completion with bonus gold', () => {
    const store = useGameStore.getState()
    const startCoins = useGrocerStore.getState().coins

    // Level 1 teaches serving: events for other systems do not count towards it
    store.recordEvent('visit_grocer', 1)
    store.recordEvent('serve_customer', 2)
    expect(getLevelCompletion(1, useGameStore.getState().objectiveProgress).completedCount).toBe(1)

    store.recordEvent('earn_gold', 40)
    const after = useGameStore.getState()
    expect(after.completedLevels).toContain(1)
    expect(after.currentLevel).toBe(2)
    expect(after.recoveryCodeModalSeen).toBe(false)
    expect(after.recoveryCodeModalPending).toBe(true)
    after.markRecoveryCodeModalSeen()
    expect(useGameStore.getState().recoveryCodeModalSeen).toBe(true)
    expect(useGameStore.getState().recoveryCodeModalPending).toBe(false)
    expect(useGrocerStore.getState().coins).toBe(startCoins + 60)
  })

  it('does not show the recovery code popup for returning players who already cleared level 1', () => {
    // Returning save from before recoveryCodeModalSeen existed
    expect(resolvePersistedRecoveryModalState({
      currentLevel: 10,
      completedLevels: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    })).toEqual({ recoveryCodeModalSeen: true, recoveryCodeModalPending: false })

    // Returning save that already persisted recoveryCodeModalSeen: false without pending
    expect(resolvePersistedRecoveryModalState({
      currentLevel: 4,
      completedLevels: [1, 2, 3],
      recoveryCodeModalSeen: false,
    })).toEqual({ recoveryCodeModalSeen: true, recoveryCodeModalPending: false })

    // Fresh completion reload before dismissal still preserves the pending popup
    expect(resolvePersistedRecoveryModalState({
      currentLevel: 2,
      completedLevels: [1],
      recoveryCodeModalSeen: false,
      recoveryCodeModalPending: true,
    })).toEqual({ recoveryCodeModalSeen: false, recoveryCodeModalPending: true })

    // Restoring an existing cloud save past level 1 suppresses the popup
    const store = useGameStore.getState()
    const snapshot = store.exportSnapshot()
    snapshot.currentLevel = 10
    snapshot.completedLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    snapshot.recoveryCodeModalSeen = undefined
    store.applyRestoredSnapshot('MATCHA-OLD-2345-6789', snapshot)
    expect(useGameStore.getState().recoveryCodeModalSeen).toBe(true)
    expect(useGameStore.getState().recoveryCodeModalPending).toBe(false)
  })

  it('keeps the recovery code popup open across background cloud sync until dismissed', () => {
    const store = useGameStore.getState()
    store.recordEvent('serve_customer', 2)
    store.recordEvent('earn_gold', 40)
    expect(useGameStore.getState().recoveryCodeModalPending).toBe(true)

    const snapshot = useGameStore.getState().exportSnapshot()
    useGameStore.getState().applyRestoredSnapshot(useGameStore.getState().recoveryCode, snapshot)
    expect(useGameStore.getState().recoveryCodeModalPending).toBe(true)
    expect(useGameStore.getState().recoveryCodeModalSeen).toBe(false)
  })

  it('keeps leaderboard gold earned intact when spending gold on café upgrades', () => {
    const store = useGameStore.getState()
    store.recordGoldEarned(300, 'cafe_order')
    const earnedBefore = getEarnedInWindow(useGameStore.getState().earningsHistory, 24 * 60 * 60 * 1000)
    expect(earnedBefore).toBe(300)

    const coinsBefore = useGrocerStore.getState().coins
    const res = store.buyUpgrade('seating_stools')
    expect(res.ok).toBe(true)
    expect(useGrocerStore.getState().coins).toBe(coinsBefore - 60)
    expect(useGameStore.getState().equippedUpgrades.seating).toBe('seating_stools')

    const earnedAfter = getEarnedInWindow(useGameStore.getState().earningsHistory, 24 * 60 * 60 * 1000)
    expect(earnedAfter).toBe(300)
  })

  it('exports and restores full cross-device state including pantry, audio, and upgrades', () => {
    const startMatcha = useGrocerStore.getState().pantry.matcha ?? 0
    useGameStore.getState().completeOnboarding('Mochi', 'avatar-7', 'MATCHA-LEAF-2345-6789')
    useGameStore.getState().setAudio({ music: 40, sfx: 90, ambient: 25 })
    useGrocerStore.getState().addToPantry('matcha', 12)
    useGameStore.getState().buyUpgrade('greenery_fern')

    const snapshot = useGameStore.getState().exportSnapshot()
    useGameStore.getState().resetAllGameData()
    expect(useGameStore.getState().playerName).toBe('Little Whisk')
    expect(useGrocerStore.getState().pantry.matcha).toBe(startMatcha)

    useGameStore.getState().applyRestoredSnapshot('MATCHA-LEAF-2345-6789', snapshot)
    const restored = useGameStore.getState()
    expect(restored.playerName).toBe('Mochi')
    expect(restored.avatarId).toBe('avatar-7')
    expect(restored.audio).toEqual({ music: 40, sfx: 90, ambient: 25 })
    expect(restored.equippedUpgrades.greenery).toBe('greenery_fern')
    expect(useGrocerStore.getState().pantry.matcha).toBe(startMatcha + 12)
  })

  it('never lets a lagging device roll a shared recovery code back in level or objectives', () => {
    useGameStore.getState().resetAllGameData()
    const lagging = useGameStore.getState().exportSnapshot()
    lagging.currentLevel = 1
    lagging.completedLevels = []
    lagging.objectiveProgress = { L1_test: 1 }
    lagging.grocer.coins = 120
    lagging.ownedUpgrades = ['size_small']

    const advanced = useGameStore.getState().exportSnapshot()
    advanced.currentLevel = 4
    advanced.completedLevels = [1, 2, 3]
    advanced.objectiveProgress = { L1_test: 3, L4_test: 2 }
    advanced.grocer.coins = 900
    advanced.ownedUpgrades = ['size_small', 'greenery_fern']

    const merged = mergeSaveSnapshots(lagging, advanced)

    expect(merged.currentLevel).toBe(4)
    expect(merged.completedLevels).toEqual([1, 2, 3])
    expect(merged.objectiveProgress).toEqual({ L1_test: 3, L4_test: 2 })
    expect(merged.ownedUpgrades).toEqual(['size_small', 'greenery_fern'])
    expect(merged.grocer.coins).toBe(900)

    const rollback = mergeSaveSnapshots(advanced, lagging)
    expect(rollback.currentLevel).toBe(4)
    expect(rollback.completedLevels).toEqual([1, 2, 3])
  })
})

describe('café decorations', () => {
  beforeEach(() => {
    useGameStore.getState().resetAllGameData()
  })

  it('stacks decorations instead of replacing one per category', () => {
    useGrocerStore.setState({ coins: 5000 })
    const store = useGameStore.getState()
    store.buyUpgrade('interior_toy')
    store.buyUpgrade('interior_lanterns')
    store.buyUpgrade('exterior_oak')
    expect(useGameStore.getState().equippedUpgrades.decor).toEqual(['interior_toy', 'interior_lanterns', 'exterior_oak'])

    useGameStore.getState().equipUpgrade('interior_toy')
    expect(useGameStore.getState().equippedUpgrades.decor).toEqual(['interior_lanterns', 'exterior_oak'])
    useGameStore.getState().equipUpgrade('interior_toy')
    expect(useGameStore.getState().equippedUpgrades.decor).toContain('interior_toy')
  })

  it('carries one-per-category decorations from older saves into the list', () => {
    const migrated = normalizeEquipped(
      { size: 'size_small', interior: 'interior_flower', exterior: 'exterior_fairy', seating: null, lighting: null, greenery: null } as never,
      ['size_small', 'interior_flower', 'exterior_fairy'],
    )
    expect(migrated.decor).toEqual(['exterior_fairy', 'interior_flower'])
    // Anything not owned is dropped
    expect(normalizeEquipped({ decor: ['exterior_oak'] }, ['size_small']).decor).toEqual([])
  })
})

describe('live online demo data', () => {
  it('keeps the demo online count and leaderboard in the production social-proof range and ordered by gold', async () => {
    const count = getLiveOnlineCount()
    expect(count).toBeGreaterThanOrEqual(1)
    expect(count).toBeLessThanOrEqual(2)

    const demoRows = await fetchCloudLeaderboard(24)
    expect(demoRows.ok).toBe(true)
    expect(demoRows.data.length).toBeGreaterThanOrEqual(10)
    expect(demoRows.data[0].gold_earned).toBeGreaterThanOrEqual(demoRows.data.at(-1)!.gold_earned)
    expect(demoRows.data[0].display_name).toBeTruthy()

    const weekRows = await fetchCloudLeaderboard(168)
    expect(weekRows.ok).toBe(true)
    expect(weekRows.data).toHaveLength(10)

    const mergedRows = mergeLeaderboardRows([{
      player_id: 'real-player',
      display_name: 'Real Player',
      avatar_id: 'avatar-1',
      current_level: 5,
      gold_earned: 9999,
    }], 24, 123)
    expect(mergedRows.filter(row => row.player_id.startsWith('demo-'))).toHaveLength(10)
    expect(mergedRows.some(row => row.player_id === 'real-player')).toBe(true)
  })

  it('excludes players with less than 50 gold earned in 24h and 7d leaderboard windows', () => {
    const candidates = [
      { player_id: 'zero-gold', display_name: 'Zero Gold', avatar_id: 'avatar-1', current_level: 3, gold_earned: 0 },
      { player_id: 'under-min', display_name: 'Under Min', avatar_id: 'avatar-2', current_level: 4, gold_earned: 49 },
      { player_id: 'at-min', display_name: 'At Min', avatar_id: 'avatar-3', current_level: 2, gold_earned: 50 },
    ]
    for (const windowHours of [24, 168] as const) {
      const merged = mergeLeaderboardRows(candidates, windowHours, 123)
      expect(merged.some(row => row.player_id === 'zero-gold')).toBe(false)
      expect(merged.some(row => row.player_id === 'under-min')).toBe(false)
      expect(merged.some(row => row.player_id === 'at-min')).toBe(true)
      expect(merged.every(row => row.gold_earned >= 50)).toBe(true)
    }
  })

  it('persists and normalizes player email and marketing preference in profile and snapshots', () => {
    const store = useGameStore.getState()
    store.updateProfile({ playerEmail: '  Matcha.Fan@Example.COM ', marketingOptIn: false })
    expect(useGameStore.getState().playerEmail).toBe('matcha.fan@example.com')
    expect(useGameStore.getState().marketingOptIn).toBe(false)

    const snapshot = useGameStore.getState().exportSnapshot()
    expect(snapshot.playerEmail).toBe('matcha.fan@example.com')
    expect(snapshot.marketingOptIn).toBe(false)
  })

  it('rejects explicit or malicious display names before they reach the leaderboard', () => {
    expect(validateDisplayName('badwordsex')).toMatchObject({ valid: false })
    expect(validateDisplayName('https://like.this/boom')).toMatchObject({ valid: false })
    expect(validateDisplayName('matcha.bot.hack')).toMatchObject({ valid: false })
    expect(validateDisplayName('MochiMint')).toMatchObject({ valid: true })
  })
})

describe('park conversation rewards', () => {
  beforeEach(() => {
    useGameStore.getState().resetAllGameData()
  })

  it('starts a 60 second multiplier, which a neutral chat leaves alone and time removes', () => {
    const store = useGameStore.getState()
    store.applyConversationOutcome({ outcome: 'excellent', goodRead: true, headsToCafe: true }, 'woman-bun')
    const boost = useGameStore.getState().goldBoost!
    expect(boost.multiplier).toBe(2)
    expect(boost.expiresAt - boost.startedAt).toBe(60_000)
    expect(useGameStore.getState().invitedGuests).toEqual(['woman-bun'])

    store.applyConversationOutcome({ outcome: 'neutral', goodRead: true, headsToCafe: false }, 'man-beard')
    expect(useGameStore.getState().goldBoost).toEqual(boost)

    store.applyConversationOutcome({ outcome: 'poor', goodRead: false, headsToCafe: false }, 'man-beard')
    expect(useGameStore.getState().goldBoost!.multiplier).toBe(0.5)

    store.clearExpiredGoldBoost(Date.now() + 61_000)
    expect(useGameStore.getState().goldBoost).toBeNull()
  })

  it('counts conversations and good reads towards the conversation level', () => {
    useGameStore.setState({ currentLevel: 4 })
    const store = useGameStore.getState()
    store.applyConversationOutcome({ outcome: 'neutral', goodRead: true, headsToCafe: false }, 'man-beard')
    store.applyConversationOutcome({ outcome: 'poor', goodRead: false, headsToCafe: false }, 'woman-hoodie')
    const level = getLevelCompletion(4, useGameStore.getState().objectiveProgress)
    expect(level.items.find(item => item.eventType === 'converse')?.current).toBe(2)
    expect(level.items.find(item => item.eventType === 'good_conversation')?.current).toBe(1)
  })

  it('hands invited guests to the café one at a time', () => {
    const store = useGameStore.getState()
    store.applyConversationOutcome({ outcome: 'excellent', goodRead: true, headsToCafe: true }, 'woman-bun')
    store.applyConversationOutcome({ outcome: 'positive', goodRead: true, headsToCafe: true }, 'man-beard')
    expect(useGameStore.getState().takeInvitedGuest()).toBe('woman-bun')
    expect(useGameStore.getState().takeInvitedGuest()).toBe('man-beard')
    expect(useGameStore.getState().takeInvitedGuest()).toBeNull()
  })
})

describe('riverside expansion rules', () => {
  const classic = RECIPES[0]
  const fruity = RECIPES.find(r => r.steps.some(s => s.fruit))!

  beforeEach(() => {
    useGameStore.getState().resetAllGameData()
  })

  it('requires counter cleaning after every 10 served drinks, persists across restore, and resets cleanly', () => {
    const isDirty = () => {
      const w = useGameStore.getState().riverside
      return w.served - w.cleaned >= CLEAN_AFTER
    }
    for (let i = 0; i < CLEAN_AFTER - 1; i++) {
      useGameStore.getState().serveDrink(classic, [], true)
    }
    expect(isDirty()).toBe(false)

    // 10th served drink locks further serves until cleaned
    useGameStore.getState().serveDrink(classic, [], true)
    expect(isDirty()).toBe(true)
    expect(useGameStore.getState().riverside.served).toBe(CLEAN_AFTER)

    // Extra serve attempt while dirty is ignored
    useGameStore.getState().serveDrink(classic, [], true)
    expect(useGameStore.getState().riverside.served).toBe(CLEAN_AFTER)

    // Dirty counter survives snapshot export and restore
    const dirtySnap = useGameStore.getState().exportSnapshot()
    const code = useGameStore.getState().recoveryCode
    useGameStore.getState().resetAllGameData()
    useGameStore.getState().applyRestoredSnapshot(code, dirtySnap)
    expect(isDirty()).toBe(true)

    // Cleaning clears the gate and is idempotent on repeat calls
    useGameStore.getState().cleanCounter()
    expect(isDirty()).toBe(false)
    expect(useGameStore.getState().riverside.cleaned).toBe(CLEAN_AFTER)
    useGameStore.getState().cleanCounter()
    expect(useGameStore.getState().riverside.cleaned).toBe(CLEAN_AFTER)

    // Next 10 drinks trigger the second cleaning cycle
    for (let i = 0; i < CLEAN_AFTER; i++) {
      useGameStore.getState().serveDrink(classic, [], true)
    }
    expect(useGameStore.getState().riverside.served).toBe(CLEAN_AFTER * 2)
    expect(isDirty()).toBe(true)
  })

  it('enforces Farmer’s Market hours, half-off rounding, PRO gating, pantry cap, daily stock, and day reset', () => {
    expect(marketOpen(479)).toBe(false)
    expect(marketOpen(480)).toBe(true)
    expect(marketOpen(1079)).toBe(true)
    expect(marketOpen(1080)).toBe(false)
    expect(marketPrice(1)).toBe(1)
    expect(marketPrice(5)).toBe(3)
    expect(marketPrice(4)).toBe(2)

    // Non-PRO cannot buy
    useGameStore.setState({ isPro: false, inGameMinutes: 600, totalGameMinutes: 600 })
    expect(useGameStore.getState().buyMarketItem('matcha')).toMatch(/PRO/)

    // Closed hours rejected even for PRO
    useGameStore.setState({ isPro: true, inGameMinutes: 1080, totalGameMinutes: 1080 })
    expect(useGameStore.getState().buyMarketItem('matcha')).toMatch(/8 AM/)

    // Insufficient coins does not consume stock or pantry
    useGameStore.setState({ inGameMinutes: 600, totalGameMinutes: 600 })
    useGrocerStore.setState({ coins: 0 })
    const startQty = useGrocerStore.getState().pantry.matcha ?? 0
    expect(useGameStore.getState().buyMarketItem('matcha')).toMatch(/gold/i)
    expect(useGameStore.getState().riverside.sold.matcha ?? 0).toBe(0)
    expect(useGrocerStore.getState().pantry.matcha).toBe(startQty)

    // Full pantry (100 cap) does not charge coins or consume stock
    useGrocerStore.setState(s => ({ coins: 500, pantry: { ...s.pantry, matcha: STOCK_CAPACITY } }))
    expect(useGameStore.getState().buyMarketItem('matcha')).toMatch(/max 100/i)
    expect(useGrocerStore.getState().coins).toBe(500)
    expect(useGameStore.getState().riverside.sold.matcha ?? 0).toBe(0)

    // Daily limit of MARKET_STOCK (8), resetting on the next in-game day
    useGrocerStore.setState(s => ({ coins: 500, pantry: { ...s.pantry, matcha: 10 } }))
    for (let i = 0; i < MARKET_STOCK; i++) {
      expect(useGameStore.getState().buyMarketItem('matcha')).toMatch(/added/)
    }
    expect(useGameStore.getState().buyMarketItem('matcha')).toMatch(/Sold out/)

    useGameStore.setState({ inGameMinutes: 600, totalGameMinutes: 600 + 1440 })
    expect(useGameStore.getState().buyMarketItem('matcha')).toMatch(/added/)
    expect(useGameStore.getState().riverside.sold.matcha).toBe(1)
  })

  it('tracks PRO bike deliveries through pack, boosted single payout, cancel, and stale-merge protection', () => {
    // Non-PRO cannot accept
    useGameStore.getState().acceptDelivery(fruity.id)
    expect(useGameStore.getState().riverside.ticket).toBeNull()

    // PRO accepts; serving a different recipe leaves ticket accepted
    useGameStore.setState({ isPro: true, currentLevel: 5, completedLevels: [1, 2, 3, 4] })
    useGameStore.getState().acceptDelivery(fruity.id)
    expect(useGameStore.getState().riverside.ticket?.stage).toBe('accepted')
    useGameStore.getState().serveDrink(classic, [], true)
    expect(useGameStore.getState().riverside.ticket?.stage).toBe('accepted')

    // Serving the matching recipe packs the order
    useGameStore.getState().serveDrink(fruity, [90, 90, 90], true)
    expect(useGameStore.getState().riverside.ticket?.stage).toBe('packed')

    // Active 2x conversation boost multiplies delivery payout, paid exactly once
    useGameStore.getState().applyConversationOutcome({ outcome: 'excellent', goodRead: true, headsToCafe: false }, 'woman-bun')
    const coinsBefore = useGrocerStore.getState().coins
    const paid = useGameStore.getState().deliver()
    expect(paid).toBe(DELIVERY_FEE * 2)
    expect(useGrocerStore.getState().coins).toBe(coinsBefore + DELIVERY_FEE * 2)
    expect(useGameStore.getState().riverside.ticket?.stage).toBe('paid')
    expect(useGameStore.getState().deliver()).toBe(0)

    // Stale remote snapshot cannot roll back the paid delivery or coins
    const staleRemote = useGameStore.getState().exportSnapshot()
    staleRemote.riverside = { ...staleRemote.riverside!, ticket: { number: 1, recipe: fruity.id, stage: 'packed' } }
    staleRemote.grocer = { ...staleRemote.grocer, coins: coinsBefore }
    const merged = mergeSaveSnapshots(useGameStore.getState().exportSnapshot(), staleRemote, { preferRemote: true })
    expect(merged.riverside?.ticket?.stage).toBe('paid')
    expect(merged.grocer.coins).toBe(coinsBefore + DELIVERY_FEE * 2)

    // Cancelling a second delivery prevents payout
    useGameStore.getState().acceptDelivery(classic.id)
    const secondTicket = useGameStore.getState().riverside.ticket
    expect(secondTicket?.dest).toBeTruthy()
    expect(secondTicket?.customer).toBeTruthy()
    useGameStore.getState().serveDrink(classic, [], true)
    expect(useGameStore.getState().riverside.ticket?.stage).toBe('packed')
    useGameStore.getState().cancelDelivery()
    expect(useGameStore.getState().riverside.ticket?.stage).toBe('cancelled')
    expect(useGameStore.getState().deliver()).toBe(0)
  })

  it('checks out multi-item Farmer’s Market baskets atomically with half-off pricing', () => {
    useGameStore.setState({ isPro: true, inGameMinutes: 600, totalGameMinutes: 600 })
    useGrocerStore.setState(s => ({
      coins: 500,
      pantry: { ...s.pantry, strawberry: 5, honey: 5 },
    }))
    const res = useGameStore.getState().checkoutMarketBasket({ strawberry: 3, honey: 2 })
    expect(res.ok).toBe(true)
    expect(useGrocerStore.getState().pantry.strawberry).toBe(8)
    expect(useGrocerStore.getState().pantry.honey).toBe(7)
    expect(useGameStore.getState().riverside.sold.strawberry).toBe(3)
    expect(useGameStore.getState().riverside.sold.honey).toBe(2)

    // Exceeding daily stock rejects the whole basket without partial charges
    const coinsBefore = useGrocerStore.getState().coins
    const blocked = useGameStore.getState().checkoutMarketBasket({ strawberry: MARKET_STOCK })
    expect(blocked.ok).toBe(false)
    expect(useGrocerStore.getState().coins).toBe(coinsBefore)
  })

  it('provides 15 free levels and migrates legacy level 11–12 progress without duplicate rewards', () => {
    expect(LEVELS).toHaveLength(15)
    expect(LEVELS[10].level).toBe(11)
    expect(LEVELS[14].level).toBe(15)

    // Legacy completed levels 11 & 12 move cleanly to level 13 without re-paying rewards
    const migrated = migrateJourney(12, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], {})
    expect(migrated.currentLevel).toBe(13)

    // Legacy in-progress level 11 credits partial progress toward reworked L11_fruit
    const partial = migrateJourney(11, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], { L11_excellent_12: 4, L10_keep: 1 })
    expect(partial.currentLevel).toBe(11)
    expect(partial.objectiveProgress.L11_fruit).toBe(1)
    expect(partial.objectiveProgress.L10_keep).toBe(1)

    // Completing level 11 objectives unlocks level 12 for free (non-PRO)
    useGameStore.setState({ isPro: false, currentLevel: 11, completedLevels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], objectiveProgress: {} })
    for (const obj of LEVELS[10].objectives) {
      useGameStore.getState().recordEvent(obj.eventType, obj.target)
    }
    expect(useGameStore.getState().completedLevels).toContain(11)
    expect(useGameStore.getState().currentLevel).toBe(12)
  })

  it('includes PRO décor at zero gold for PRO players and preserves selections cleanly', () => {
    const proItem = CAFE_UPGRADES.find(u => isProDecor(u.id))!
    expect(proItem).toBeTruthy()

    // Non-PRO cannot buy PRO décor
    const blocked = useGameStore.getState().buyUpgrade(proItem.id)
    expect(blocked.ok).toBe(false)

    // PRO equips it without spending gold
    const coinsBefore = useGrocerStore.getState().coins
    useGameStore.setState({ isPro: true })
    const equipped = useGameStore.getState().buyUpgrade(proItem.id)
    expect(equipped.ok).toBe(true)
    expect(useGrocerStore.getState().coins).toBe(coinsBefore)
    expect(useGameStore.getState().equippedUpgrades.decor).toContain(proItem.id)

    // Saved PRO décor IDs survive normalizeEquipped even before entitlement resolves
    const restored = normalizeEquipped(useGameStore.getState().equippedUpgrades, ['size_small'])
    expect(restored.decor).toContain(proItem.id)
  })

  it('isolates account switches and rejects stale cloud sync responses after newer gameplay', () => {
    // Account A builds progress and gets PRO
    useGameStore.getState().completeOnboarding('Account A', 'avatar-3', 'MATCHA-AAAA-1111-2222')
    useGameStore.setState({ isPro: true, currentLevel: 6, completedLevels: [1, 2, 3, 4, 5] })
    useGrocerStore.setState({ coins: 1200 })
    useGameStore.getState().buyUpgrade('greenery_fern')

    // Build a clean Account B snapshot at level 1 with lower coins & an earlier garden dueAt
    const accountB = useGameStore.getState().exportSnapshot(true)
    accountB.playerName = 'Account B'
    accountB.currentLevel = 1
    accountB.completedLevels = []
    accountB.grocer.coins = 150
    accountB.garden.plants = {
      ...accountB.garden.plants,
      matcha: { ...accountB.garden.plants.matcha, dueAt: 12345 },
    }

    // Switching to Account B must not leak Account A's progress, coins, upgrades, isPro, or bump dueAt
    useGameStore.getState().applyRestoredSnapshot('MATCHA-BBBB-3333-4444', accountB)
    expect(useGameStore.getState().playerName).toBe('Account B')
    expect(useGameStore.getState().currentLevel).toBe(1)
    expect(useGameStore.getState().isPro).toBe(false)
    expect(useGameStore.getState().ownedUpgrades).toEqual(['size_small'])
    expect(useGrocerStore.getState().coins).toBe(150)
    expect(useGardenStore.getState().plants.matcha.dueAt).toBe(12345)

    // Stale sync reply after a newer local action is rejected; clock-only drift is accepted
    const codeB = useGameStore.getState().recoveryCode
    const sent = useGameStore.getState().exportSnapshot()
    const reply = { ...sent, grocer: { ...sent.grocer, coins: 150 } }
    useGameStore.getState().tickClock(5)
    expect(applySyncResponse(codeB, sent, reply)).toBe(true)

    const sent2 = useGameStore.getState().exportSnapshot()
    useGrocerStore.getState().addCoins(40)
    expect(applySyncResponse(codeB, sent2, sent2)).toBe(false)
    expect(useGrocerStore.getState().coins).toBe(190)

    // Reply for a different recovery code is rejected
    expect(applySyncResponse('MATCHA-AAAA-1111-2222', sent2, sent2)).toBe(false)
  })
})
