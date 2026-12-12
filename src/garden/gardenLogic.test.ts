import { describe, expect, it } from 'vitest'
import { GARDEN_INGREDIENTS } from '../visual-system/garden/garden-ingredients'
import { resolveCareTool } from '../visual-system/garden/GardenScene'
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

  // Passive growth accrued over a span, for tests that look at other rules
  const passive = (ms: number) => Math.floor(ms / GARDEN_RULES.passiveIntervalMs) * GARDEN_RULES.passiveGrowth

  it('applies the missed penalty once, only after the grace period', () => {
    const plant = { ...grownTo(20), dueAt: start }
    const graceEnd = start + GARDEN_RULES.missGraceMs
    const duringGrace = syncPlant(strawberry, plant, graceEnd - 1)
    expect(duringGrace.growth).toBe(20 + passive(GARDEN_RULES.missGraceMs - 1))
    const missed = syncPlant(strawberry, plant, graceEnd)
    expect(getPlantStatus(missed, graceEnd)).toBe('missed')
    expect(missed.growth).toBe(20 + passive(GARDEN_RULES.missGraceMs) - GARDEN_RULES.missedPenalty)
    // Later syncs only add passive growth: the penalty is not applied twice
    expect(syncPlant(strawberry, missed, start + 5 * HOUR).growth).toBe(missed.growth + passive(5 * HOUR - GARDEN_RULES.missGraceMs))
  })

  it('grows a little on its own, but never once ripe or picked', () => {
    expect(syncPlant(strawberry, grownTo(10), start + HOUR).growth).toBe(10 + 6 * GARDEN_RULES.passiveGrowth)
    // Partial intervals carry over rather than being lost
    const partial = syncPlant(strawberry, grownTo(10), start + 15 * 60 * 1000)
    expect(syncPlant(strawberry, partial, start + 20 * 60 * 1000).growth).toBe(11)
    const picked = { ...grownTo(100), harvested: true }
    expect(syncPlant(strawberry, picked, start + 10 * HOUR).growth).toBe(100)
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

  it('caps activity history to the last 5 entries', () => {
    let plant = grownTo(0)
    for (let i = 0; i < 8; i++) {
      plant = performMaintenance(strawberry, plant, 'water', start + i * 3 * HOUR).plant
    }
    expect(plant.history).toHaveLength(5)
  })

  it('provides 5 distinct visual stages for every crop and realistic POV tools for every care action', () => {
    expect(GARDEN_INGREDIENTS).toHaveLength(13)
    for (const ing of GARDEN_INGREDIENTS) {
      expect(ing.stages).toHaveLength(5)
    }
    expect(resolveCareTool('matcha', 'water')).toBe('water')
    expect(resolveCareTool('matcha', 'prune')).toBe('prune')
    expect(resolveCareTool('strawberry', 'weeds')).toBe('weeds')
    expect(resolveCareTool('strawberry', 'fertilise')).toBe('fertilise')
    expect(resolveCareTool('honey', 'inspect')).toBe('smoker')
    expect(resolveCareTool('honey', 'maintain')).toBe('smoker')
    expect(resolveCareTool('water', 'water')).toBe('ladle')
    expect(resolveCareTool('water', 'clean')).toBe('brush')
    expect(resolveCareTool('ice', 'water')).toBe('ladle')
    expect(resolveCareTool('ice', 'chill')).toBe('chill')
  })
})
