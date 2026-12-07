import { describe, expect, it } from 'vitest'
import { RECIPES } from './recipes'
import { composeDrink, finishedDrink } from './drink'

const byId = (id: string) => RECIPES.find(recipe => recipe.id === id)!

describe('drink composition', () => {
  it('shows each ingredient as it goes in', () => {
    const hot = byId('hot-matcha')
    expect(composeDrink(hot, 0, 1).powder).toBe(1)
    const halfPoured = composeDrink(hot, 1, 0.5)
    expect(halfPoured.fill).toBeGreaterThan(0)
    expect(halfPoured.fill).toBeLessThan(hot.steps[1].level!)
    expect(composeDrink(hot, 2).fill).toBeCloseTo(hot.steps[1].level!)
    expect(composeDrink(hot, 3).foam).toBeGreaterThan(0.5)
  })

  it('makes an overpour visibly overfill past the target line', () => {
    const hot = byId('hot-matcha')
    expect(composeDrink(hot, 1, 1.25).fill).toBeGreaterThan(hot.steps[1].level!)
  })

  it('layers iced strawberry matcha but not traditional hot matcha', () => {
    const strawberry = finishedDrink(byId('strawberry-iced-matcha'))
    const hot = finishedDrink(byId('hot-matcha'))
    expect(strawberry.ice).toBeGreaterThan(0)
    expect(strawberry.fruit[0].kind).toBe('strawberry')
    expect(strawberry.split).toBeLessThan(0.9)
    expect(strawberry.top).not.toBe(strawberry.bottom)
    expect(hot.ice).toBe(0)
    expect(hot.steam).toBe(1)
    expect(strawberry.steam).toBe(0)
  })

  it('gives every recipe a different finished look', () => {
    const looks = RECIPES.map(recipe => {
      const d = finishedDrink(recipe)
      return `${recipe.vessel}:${d.top}:${d.mid}:${d.bottom}:${Math.round(d.ice)}:${d.fruit.map(f => f.kind).join(',')}`
    })
    expect(new Set(looks).size).toBe(RECIPES.length)
  })

  it('preserves 3-band contrast on layered iced matcha drinks and steeps leaves on hot green tea', () => {
    const honeyIced = finishedDrink(byId('honey-iced-matcha'))
    expect(honeyIced.bottom).not.toBe(honeyIced.mid)
    expect(honeyIced.mid).not.toBe(honeyIced.top)
    expect(honeyIced.split).toBeLessThan(honeyIced.splitMid)
    expect(honeyIced.honey).toBeGreaterThan(0.5)

    const berryBanana = finishedDrink(byId('berry-banana-matcha'))
    expect(berryBanana.pulp).toBeGreaterThan(0.5)
    expect(berryBanana.bottom).not.toBe(berryBanana.mid)
    expect(berryBanana.mid).not.toBe(berryBanana.top)

    const greenTea = finishedDrink(byId('hot-green-tea'))
    expect(greenTea.steepLeaves).toBeGreaterThan(0.5)
    expect(greenTea.steam).toBe(1)
  })
})
