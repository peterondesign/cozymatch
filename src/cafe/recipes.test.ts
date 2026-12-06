import { describe, expect, it } from 'vitest'
import { RECIPES, evaluateOrderOutcome, gradeStep } from './recipes'

describe('cafe recipes and order outcomes', () => {
  const hotMatcha = RECIPES[0]

  it('offers the ten café recipes, each ending with serve', () => {
    expect(RECIPES.map(recipe => recipe.name)).toEqual([
      'Traditional Hot Matcha',
      'Honey Iced Matcha Latte',
      'Strawberry Iced Matcha',
      'Hot Peach Tea',
      'Iced Peach Tea',
      'Iced Mango Tea',
      'Iced Watermelon',
      'Berry Banana Matcha',
      'Warm Honey Matcha Latte',
      'Hot Green Tea',
    ])
    for (const recipe of RECIPES) {
      expect(recipe.steps.at(-1)?.action).toBe('serve')
    }
  })

  it('composes every recipe from a distinct sequence of actions, not just whisking', () => {
    const sequences = RECIPES.map(recipe => recipe.steps.map(step => step.action).join('>'))
    expect(new Set(sequences).size).toBe(RECIPES.length)
    expect(RECIPES.filter(recipe => recipe.steps.some(step => step.action === 'whisk')).length).toBeLessThanOrEqual(2)
  })

  it('awards Excellent Win (3 stars + tip + bonuses) at >= 90% with no ruined steps', () => {
    const outcome = evaluateOrderOutcome({
      recipe: hotMatcha,
      stepScores: [95, 92, 98, 90, 96, 94],
      streak: 2,
      pantryMatches: 2,
    })
    expect(outcome.kind).toBe('excellent')
    expect(outcome.stars).toBe(3)
    expect(outcome.quality).toBeGreaterThanOrEqual(90)
    expect(outcome.tipCoins).toBe(Math.round(hotMatcha.basePay * 0.6))
    expect(outcome.pantryBonus).toBe(8)
    expect(outcome.streakBonus).toBe(10)
    expect(outcome.totalCoins).toBe(hotMatcha.basePay + outcome.tipCoins + 18)
  })

  it('applies the park conversation multiplier to the whole payout, tip included', () => {
    const base = evaluateOrderOutcome({ recipe: hotMatcha, stepScores: [95, 92, 98, 90, 96, 94], streak: 2, pantryMatches: 2 })
    const boosted = evaluateOrderOutcome({ recipe: hotMatcha, stepScores: [95, 92, 98, 90, 96, 94], streak: 2, pantryMatches: 2, goldMultiplier: 2 })
    expect(boosted.totalCoins).toBe(base.totalCoins * 2)
    expect(boosted.boostCoins).toBe(base.totalCoins)
    const penalised = evaluateOrderOutcome({ recipe: hotMatcha, stepScores: [75, 80, 70, 82, 78, 72], streak: 0, pantryMatches: 0, goldMultiplier: 0.5 })
    expect(penalised.boostCoins).toBeLessThan(0)
    expect(penalised.totalCoins).toBe(Math.round((hotMatcha.basePay + penalised.tipCoins) * 0.5))
  })

  it('only tips a satisfied guest when the tip roll succeeds', () => {
    const scores = [75, 80, 70, 82, 78, 72]
    expect(evaluateOrderOutcome({ recipe: hotMatcha, stepScores: scores, streak: 0, pantryMatches: 0, tipChance: 0.7, tipRoll: 0.9 }).tipCoins).toBe(0)
    expect(evaluateOrderOutcome({ recipe: hotMatcha, stepScores: scores, streak: 0, pantryMatches: 0, tipChance: 1, tipRoll: 0.9 }).tipCoins).toBeGreaterThan(0)
  })

  it('awards standard Win (2 stars) between 60% and 89%', () => {
    const outcome = evaluateOrderOutcome({
      recipe: hotMatcha,
      stepScores: [75, 80, 70, 82, 78, 72],
      streak: 1,
      pantryMatches: 0,
    })
    expect(outcome.kind).toBe('win')
    expect(outcome.stars).toBe(2)
    expect(outcome.totalCoins).toBeGreaterThan(hotMatcha.basePay)
  })

  it('triggers Loss when overall quality is below 60%', () => {
    const outcome = evaluateOrderOutcome({
      recipe: hotMatcha,
      stepScores: [50, 55, 52, 48, 58, 54],
      streak: 3,
      pantryMatches: 1,
    })
    expect(outcome.kind).toBe('loss')
    expect(outcome.stars).toBe(0)
    expect(outcome.totalCoins).toBe(0)
    expect(outcome.reason).toBe('low-quality')
  })

  it('triggers Loss when 2 or more steps are ruined even if average is >= 60%', () => {
    const outcome = evaluateOrderOutcome({
      recipe: hotMatcha,
      stepScores: [20, 25, 95, 95, 95, 95],
      streak: 2,
      pantryMatches: 0,
    })
    expect(outcome.kind).toBe('loss')
    expect(outcome.stars).toBe(0)
    expect(outcome.totalCoins).toBe(0)
    expect(outcome.reason).toBe('ruined-steps')
  })

  it('triggers Loss when guest patience runs out', () => {
    const outcome = evaluateOrderOutcome({
      recipe: hotMatcha,
      stepScores: [95, 95],
      streak: 4,
      pantryMatches: 1,
      patienceDepleted: true,
    })
    expect(outcome.kind).toBe('loss')
    expect(outcome.totalCoins).toBe(0)
    expect(outcome.reason).toBe('patience')
  })

  it('grades individual steps accurately', () => {
    expect(gradeStep(94)).toBe('excellent')
    expect(gradeStep(74)).toBe('good')
    expect(gradeStep(50)).toBe('okay')
    expect(gradeStep(20)).toBe('messy')
  })
})
