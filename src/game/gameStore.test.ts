import { beforeEach, describe, expect, it } from 'vitest'
import { useGrocerStore } from '../store'
import {
  formatInGameTime,
  generateRecoveryCode,
  getStockInfo,
  hashRecoveryCode,
} from './gameData'
import {
  getEarnedInWindow,
  getLevelCompletion,
  normalizeEquipped,
  resolvePersistedRecoveryModalState,
  useGameStore,
} from './gameStore'
import {
  fetchCloudLeaderboard,
  getLiveOnlineCount,
  mergeLeaderboardRows,
  mergeSaveSnapshots,
  validateDisplayName,
} from './supabaseSync'

describe('gameData helpers', () => {
  it('classifies inventory stock thresholds and caps progress bar at 20 units', () => {
    expect(getStockInfo(0)).toEqual({ level: 'empty', label: 'Out of stock', percent: 0 })
    expect(getStockInfo(1).level).toBe('low')
    expect(getStockInfo(5).level).toBe('low')
    expect(getStockInfo(6).level).toBe('moderate')
    expect(getStockInfo(29).level).toBe('moderate')
    expect(getStockInfo(30)).toEqual({ level: 'well', label: 'Well stocked', percent: 100 })
    expect(getStockInfo(45)).toEqual({ level: 'well', label: 'Well stocked', percent: 100 })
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
    expect(useGrocerStore.getState().coins).toBe(coinsBefore - 120)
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
