import { describe, expect, it } from 'vitest'
import { RECIPES } from '../../../cafe/recipes'
import {
  cafeSessionReducer,
  createCafeSession,
  getCafeSessionQuality,
  getCafeSessionRuinedSteps,
  hasExceededRuinedLimit,
} from './cafeSession'

describe('cafeSession pure state slice', () => {
  const recipe = RECIPES[0]

  it('moves through customer-ready and start-recipe', () => {
    let state = createCafeSession(recipe)
    state = cafeSessionReducer(state, { type: 'customer-ready' })
    expect(state.phase).toBe('ready')
    state = cafeSessionReducer(state, { type: 'start-recipe' })
    expect(state.phase).toBe('playing')
    expect(state.stepIndex).toBe(0)
  })

  it('grades every step and advances through the last recipe step', () => {
    let state = cafeSessionReducer(createCafeSession(recipe), { type: 'customer-ready' })
    state = cafeSessionReducer(state, { type: 'start-recipe' })
    for (let i = 0; i < recipe.steps.length; i++) {
      state = cafeSessionReducer(state, { type: 'complete-step', score: i === 0 ? 95 : 92 })
    }
    expect(state.stepScores).toHaveLength(recipe.steps.length)
    expect(state.phase).toBe('serving')
    expect(getCafeSessionQuality(state)).toBeGreaterThanOrEqual(90)
  })

  it('serves an excellent outcome and advances streak/served count', () => {
    let state = cafeSessionReducer(createCafeSession(recipe), { type: 'customer-ready' })
    state = cafeSessionReducer(state, { type: 'start-recipe' })
    for (let i = 0; i < recipe.steps.length; i++) {
      state = cafeSessionReducer(state, { type: 'complete-step', score: 96 })
    }
    state = cafeSessionReducer(state, { type: 'serve' })
    expect(state.phase).toBe('leaving')
    expect(state.outcome?.kind).toBe('excellent')
    expect(state.streak).toBe(1)
    expect(state.servedCount).toBe(1)
  })

  it('detects patience depletion and two ruined steps', () => {
    let state = cafeSessionReducer(createCafeSession(recipe), { type: 'customer-ready' })
    state = cafeSessionReducer(state, { type: 'start-recipe' })
    state = cafeSessionReducer(state, { type: 'tick-patience', seconds: recipe.patienceSec })
    expect(state.patience).toBe(0)
    state = cafeSessionReducer(state, { type: 'complete-step', score: 20 })
    state = cafeSessionReducer(state, { type: 'complete-step', score: 25 })
    expect(getCafeSessionRuinedSteps(state)).toBe(2)
    expect(hasExceededRuinedLimit(state)).toBe(true)
  })

  it('resets step data when a new recipe begins', () => {
    const nextRecipe = RECIPES[1]
    const state = cafeSessionReducer(
      { ...createCafeSession(recipe), stepScores: [20, 20], stepIndex: 2 },
      { type: 'next-order', recipe: nextRecipe },
    )
    expect(state.recipe).toBe(nextRecipe)
    expect(state.stepIndex).toBe(0)
    expect(state.stepScores).toEqual([])
  })
})
