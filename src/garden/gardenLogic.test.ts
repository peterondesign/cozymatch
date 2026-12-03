import { describe, expect, it } from 'vitest'
import { GARDEN_PLANTS } from './gardenCatalog'
import {
  GARDEN_RULES, createPlantProgress, formatCountdown, getPlantStatus, growAgain, harvestPlant,
  performMaintenance, roundGrowth, syncPlant, watchAd, type PlantProgress,
} from './gardenLogic'

const strawberry = GARDEN_PLANTS[0]
const HOUR = 60 * 60 * 1000
const start = new Date(2026, 11, 3, 9).getTime()

const grownTo = (growth: number, now = start): PlantProgress => ({ ...createPlantProgress(now), growth })

describe('garden growth rules', () => {
  it('rounds growth to half-point steps within 0 and 100', () => {
    expect(roundGrowth(10.2)).toBe(10)
    expect(roundGrowth(10.3)).toBe(10.5)
    expect(roundGrowth(-4)).toBe(0)
    expect(roundGrowth(120)).toBe(100)
  })

  it('applies the missed penalty once, only after the grace period', () => {
    const plant = { ...grownTo(20), dueAt: start }
    const duringGrace = syncPlant(strawberry, plant, start + GARDEN_RULES.missGraceMs - 1)
    expect(duringGrace.growth).toBe(20)
    const missed = syncPlant(strawberry, plant, start + GARDEN_RULES.missGraceMs)
    expect(getPlantStatus(missed, start + GARDEN_RULES.missGraceMs)).toBe('missed')
    expect(missed.growth).toBe(20 - GARDEN_RULES.missedPenalty)
    expect(syncPlant(strawberry, missed, start + 5 * HOUR).growth).toBe(missed.growth)
  })

  it('moves maintenance to a two-hour countdown and adds reward growth', () => {
    const outcome = performMaintenance(strawberry, grownTo(10), 'water', start)
    expect(outcome.ok).toBe(true)
    expect(outcome.plant.growth).toBe(10 + GARDEN_RULES.maintenanceReward)
    expect(getPlantStatus(outcome.plant, start + HOUR)).toBe('waiting')
    expect(formatCountdown(outcome.plant.dueAt - start)).toBe('02:00:00')
  })

  it('caps rewarded ads per plant per day', () => {
    let plant = grownTo(0)
    for (let i = 0; i < GARDEN_RULES.adsPerPlantPerDay; i++) plant = watchAd(strawberry, plant, start).plant
    expect(watchAd(strawberry, plant, start).ok).toBe(false)
    expect(plant.growth).toBe(GARDEN_RULES.adsPerPlantPerDay * GARDEN_RULES.adReward)
  })

  it('harvests only at 100% and then restarts growth on grow again', () => {
    expect(harvestPlant(strawberry, grownTo(95), start).ok).toBe(false)
    const ready = watchAd(strawberry, grownTo(75), start).plant
    expect(getPlantStatus(ready, start)).toBe('ready')
    const harvested = harvestPlant(strawberry, ready, start)
    expect(harvested.quantity).toBe(strawberry.harvestYield)
    expect(getPlantStatus(harvested.plant, start)).toBe('harvested')
    const regrown = growAgain(strawberry, harvested.plant, start).plant
    expect(regrown.growth).toBe(0)
    expect(getPlantStatus(regrown, start)).toBe('due')
  })
})
