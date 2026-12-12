import type { Recipe } from '../../../cafe/recipes'
import { Vector3 } from 'three'
import { composeDrink, type DrinkLook } from '../../../cafe/drink'

export type Mode = 'stall' | 'prep' | 'pickup' | 'clean'

/**
 * Mutable state shared by the QTE (writer) and the WebGL scene (reader).
 * It is read every frame, so updating it never re-renders React.
 */
export type PrepState = {
  recipe: Recipe
  /** Steps already completed */
  stepIndex: number
  /** Progress of the current step, 0..1 (pours may overshoot) */
  progress: number
  /** 0..1 while a stream, sieve or infuser is working */
  flow: number
  /** Clock time (s) of the last rhythm hit or drop, drives whisk, muddler and tongs */
  beat: number
  /** Clock time (s) of the last miss, drives splashes */
  miss: number
  missedCut: boolean
  pickup: number
  gripWidth: number
  handPosition: Vector3
  /** -1..1 offset of the tongs from the vessel while dropping ice or fruit */
  aim: number
}

export const createPrepState = (recipe: Recipe): PrepState => ({
  recipe, stepIndex: 0, progress: 0, flow: 0, beat: -10, miss: -10, missedCut: false, aim: 0,
  pickup: 0, gripWidth: 0, handPosition: new Vector3(),
})

export const resetPrep = (state: PrepState, recipe: Recipe) => Object.assign(state, createPrepState(recipe))

export const nowSeconds = () => performance.now() / 1000

let cacheKey = ''
let cached: DrinkLook | null = null

/** The drink for the current prep state, memoised so several scene parts can ask every frame. */
export function currentDrink(state: PrepState): DrinkLook {
  const key = `${state.recipe.id}:${state.stepIndex}:${state.progress.toFixed(3)}`
  if (key !== cacheKey || !cached) {
    cacheKey = key
    cached = composeDrink(state.recipe, state.stepIndex, state.progress)
  }
  return cached
}

/** The step being prepared, or null once every step is done. */
export const currentStep = (state: PrepState) => state.recipe.steps[state.stepIndex] ?? null
