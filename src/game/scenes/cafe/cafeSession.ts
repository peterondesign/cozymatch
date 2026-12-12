import type {
  OutcomeKind,
  OrderOutcome,
  Recipe,
  StepGrade,
} from '../../../cafe/recipes'
import {
  MAX_RUINED_STEPS,
  averageQuality,
  evaluateOrderOutcome,
  gradeStep,
} from '../../../cafe/recipes'

export type CafeSessionPhase =
  | 'entering'
  | 'ready'
  | 'playing'
  | 'serving'
  | 'leaving'
  | 'result'

export type CafeSessionState = {
  phase: CafeSessionPhase
  recipe: Recipe
  orderIndex: number
  stepIndex: number
  stepScores: number[]
  stepGrades: StepGrade[]
  patience: number
  streak: number
  servedCount: number
  pantryMatches: number
  outcome: OrderOutcome | null
}

export type CafeSessionAction =
  | { type: 'customer-ready' }
  | { type: 'queue-delivery'; recipe: Recipe }
  | { type: 'start-recipe' }
  | { type: 'complete-step'; score: number; pantryMatch?: boolean }
  | { type: 'tick-patience'; seconds: number }
  | { type: 'serve'; patienceDepleted?: boolean }
  | { type: 'next-order'; recipe: Recipe }
  | { type: 'close-result' }

export function createCafeSession(recipe: Recipe, orderIndex = 0): CafeSessionState {
  return {
    phase: 'entering',
    recipe,
    orderIndex,
    stepIndex: 0,
    stepScores: [],
    stepGrades: [],
    patience: 1,
    streak: 0,
    servedCount: 0,
    pantryMatches: 0,
    outcome: null,
  }
}

export function cafeSessionReducer(
  state: CafeSessionState,
  action: CafeSessionAction,
): CafeSessionState {
  switch (action.type) {
    case 'queue-delivery':
      if (state.phase !== 'entering' && state.phase !== 'ready') return state
      return { ...state, recipe: action.recipe }
    case 'customer-ready':
      if (state.phase !== 'entering') return state
      return { ...state, phase: 'ready' }

    case 'start-recipe':
      if (state.phase !== 'ready') return state
      return {
        ...state,
        phase: 'playing',
        stepIndex: 0,
        stepScores: [],
        stepGrades: [],
        patience: 1,
        outcome: null,
      }

    case 'tick-patience': {
      if (state.phase !== 'playing') return state
      const patience = Math.max(0, state.patience - action.seconds / state.recipe.patienceSec)
      return { ...state, patience }
    }

    case 'complete-step': {
      if (state.phase !== 'playing') return state
      const score = Math.max(0, Math.min(100, action.score))
      const stepScores = [...state.stepScores, score]
      const stepGrades = [...state.stepGrades, gradeStep(score)]
      const stepIndex = state.stepIndex + 1
      const pantryMatches = state.pantryMatches + (action.pantryMatch ? 1 : 0)
      if (stepIndex < state.recipe.steps.length) {
        return { ...state, stepIndex, stepScores, stepGrades, pantryMatches }
      }
      return {
        ...state,
        stepIndex,
        stepScores,
        stepGrades,
        pantryMatches,
        phase: 'serving',
      }
    }

    case 'serve': {
      if (state.phase !== 'playing' && state.phase !== 'serving') return state
      const patienceDepleted = action.patienceDepleted ?? state.patience <= 0
      const outcome = evaluateOrderOutcome({
        recipe: state.recipe,
        stepScores: state.stepScores,
        streak: state.streak,
        pantryMatches: state.pantryMatches,
        patienceDepleted,
      })
      const succeeds = outcome.kind === 'excellent' || outcome.kind === 'win'
      return {
        ...state,
        phase: 'leaving',
        outcome,
        streak: succeeds ? state.streak + 1 : 0,
        servedCount: succeeds ? state.servedCount + 1 : state.servedCount,
      }
    }

    case 'next-order':
      return {
        ...state,
        phase: 'entering',
        recipe: action.recipe,
        orderIndex: state.orderIndex + 1,
        stepIndex: 0,
        stepScores: [],
        stepGrades: [],
        patience: 1,
        pantryMatches: 0,
        outcome: null,
      }

    case 'close-result':
      if (state.phase !== 'result') return state
      return { ...state, phase: 'ready' }

    default:
      return state
  }
}

export function canServeStep(state: CafeSessionState): boolean {
  return state.phase === 'playing' && state.stepIndex < state.recipe.steps.length
}

export function getCafeSessionQuality(state: CafeSessionState): number {
  return averageQuality(state.stepScores)
}

export function getCafeSessionRuinedSteps(state: CafeSessionState): number {
  return state.stepScores.filter(score => score < 35).length
}

export function canOpenResult(state: CafeSessionState): boolean {
  return state.outcome !== null && state.phase === 'result'
}

export function getCafeOutcomeKind(state: CafeSessionState): OutcomeKind | null {
  return state.outcome?.kind ?? null
}

export function hasExceededRuinedLimit(state: CafeSessionState): boolean {
  return getCafeSessionRuinedSteps(state) >= MAX_RUINED_STEPS
}
