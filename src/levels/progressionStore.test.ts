import { beforeEach, describe, expect, it } from 'vitest'
import { LEVELS, getLevel } from './levelCatalog'
import { useProgressionStore } from './progressionStore'

beforeEach(() => useProgressionStore.getState().resetProgression())

describe('Level 1-20 progression', () => {
  it('defines 20 levels spanning easy (1-5), moderate (6-10), hard (11-15), and impossible (16-20)', () => {
    expect(LEVELS).toHaveLength(20)
    expect(LEVELS.slice(0, 5).every((l) => l.difficulty === 'easy')).toBe(true)
    expect(LEVELS.slice(5, 10).every((l) => l.difficulty === 'moderate')).toBe(true)
    expect(LEVELS.slice(10, 15).every((l) => l.difficulty === 'hard')).toBe(true)
    expect(LEVELS.slice(15, 20).every((l) => l.difficulty === 'impossible')).toBe(true)
    expect(getLevel(18).grocerLocked).toBe(true)
  })

  it('completes Level 1 when 3 customers are served and 60 gold is earned, then unlocks Level 2', () => {
    const store = useProgressionStore.getState()
    store.recordServe(80, 25)
    store.recordServe(75, 25)
    expect(useProgressionStore.getState().currentLevel).toBe(1)
    store.recordServe(85, 20)
    const after = useProgressionStore.getState()
    expect(after.currentLevel).toBe(2)
    expect(after.completedLevels).toContain(1)
    expect(after.justCompleted).toBe(1)
    expect(after.totalGoldEarned).toBe(70)
  })

  it('completes Level 2 after harvesting a garden bed and serving 4 customers for 120 gold', () => {
    useProgressionStore.setState({ currentLevel: 2, completedLevels: [1], progress: {} })
    const store = useProgressionStore.getState()
    store.recordHarvest()
    for (let i = 0; i < 4; i++) store.recordServe(70, 35)
    expect(useProgressionStore.getState().currentLevel).toBe(3)
    expect(useProgressionStore.getState().completedLevels).toEqual([1, 2])
  })

  it('prevents selecting locked levels and preserves monotonic totalGoldEarned', () => {
    const store = useProgressionStore.getState()
    store.selectLevel(10)
    expect(useProgressionStore.getState().currentLevel).toBe(1)
    store.recordServe(90, 45)
    store.recordGrocerPurchase(3)
    expect(useProgressionStore.getState().totalGoldEarned).toBe(45)
  })
})
