import { beforeEach, describe, expect, it } from 'vitest'
import { useGrocerStore } from '../store'
import {
  formatInGameTime,
  generateRecoveryCode,
  getStockInfo,
  hashRecoveryCode,
} from './gameData'
import { getEarnedInWindow, getLevelCompletion, normalizeEquipped, useGameStore } from './gameStore'

describe('gameData helpers', () => {
  it('classifies inventory stock thresholds and caps progress bar at 20 units', () => {
    expect(getStockInfo(0)).toEqual({ level: 'empty', label: 'Out of stock', percent: 0 })
    expect(getStockInfo(1).level).toBe('low')
    expect(getStockInfo(3).level).toBe('low')
    expect(getStockInfo(4).level).toBe('moderate')
    expect(getStockInfo(19).level).toBe('moderate')
    expect(getStockInfo(20)).toEqual({ level: 'well', label: 'Well stocked', percent: 100 })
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

    store.recordEvent('visit_grocer', 1)
    store.recordEvent('purchase_items', 1)
    expect(getLevelCompletion(1, useGameStore.getState().objectiveProgress).completedCount).toBe(2)

    store.recordEvent('serve_customer', 2)
    const after = useGameStore.getState()
    expect(after.completedLevels).toContain(1)
    expect(after.currentLevel).toBe(2)
    expect(useGrocerStore.getState().coins).toBe(startCoins + 100)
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
    useGameStore.getState().completeOnboarding('Mochi', 'avatar-7', 'MATCHA-LEAF-2345-6789')
    useGameStore.getState().setAudio({ music: 40, sfx: 90, ambient: 25 })
    useGrocerStore.getState().addToPantry('matcha', 12)
    useGameStore.getState().buyUpgrade('greenery_fern')

    const snapshot = useGameStore.getState().exportSnapshot()
    useGameStore.getState().resetAllGameData()
    expect(useGameStore.getState().playerName).toBe('Little Whisk')
    expect(useGrocerStore.getState().pantry.matcha ?? 0).toBe(0)

    useGameStore.getState().applyRestoredSnapshot('MATCHA-LEAF-2345-6789', snapshot)
    const restored = useGameStore.getState()
    expect(restored.playerName).toBe('Mochi')
    expect(restored.avatarId).toBe('avatar-7')
    expect(restored.audio).toEqual({ music: 40, sfx: 90, ambient: 25 })
    expect(restored.equippedUpgrades.greenery).toBe('greenery_fern')
    expect(useGrocerStore.getState().pantry.matcha).toBe(12)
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
