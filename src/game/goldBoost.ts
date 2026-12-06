/**
 * Conversation outcomes turn into a short-lived gold multiplier. It is stored as wall-clock times in
 * the shared game store, so its countdown carries on unchanged through every scene.
 */

export type ConversationOutcomeKind = 'excellent' | 'positive' | 'neutral' | 'poor'

export const GOLD_BOOST_DURATION_MS = 60_000

export const OUTCOME_MULTIPLIER: Record<ConversationOutcomeKind, number> = {
  excellent: 2,
  positive: 1.5,
  neutral: 1,
  poor: 0.5,
}

/** How likely a satisfied (non-excellent) guest is to leave a tip */
export const BASE_TIP_CHANCE = 0.7
/** Excellent conversations leave guests in a generous mood for the boost's duration */
export const EXCELLENT_TIP_CHANCE = 1

export interface GoldBoost {
  multiplier: number
  outcome: ConversationOutcomeKind
  startedAt: number
  expiresAt: number
}

export function createGoldBoost(outcome: ConversationOutcomeKind, now = Date.now()): GoldBoost | null {
  const multiplier = OUTCOME_MULTIPLIER[outcome]
  if (multiplier === 1) return null
  return { multiplier, outcome, startedAt: now, expiresAt: now + GOLD_BOOST_DURATION_MS }
}

export function activeGoldBoost(boost: GoldBoost | null | undefined, now = Date.now()): GoldBoost | null {
  return boost && boost.expiresAt > now ? boost : null
}

export function goldMultiplierAt(boost: GoldBoost | null | undefined, now = Date.now()): number {
  return activeGoldBoost(boost, now)?.multiplier ?? 1
}

export function tipChanceAt(boost: GoldBoost | null | undefined, now = Date.now()): number {
  return activeGoldBoost(boost, now)?.outcome === 'excellent' ? EXCELLENT_TIP_CHANCE : BASE_TIP_CHANCE
}

/** Applies the active multiplier to an eligible reward; `delta` is what the boost added or removed. */
export function applyGoldMultiplier(amount: number, multiplier: number): { total: number; delta: number } {
  const total = Math.max(0, Math.round(amount * multiplier))
  return { total, delta: total - amount }
}

export function formatBoostCountdown(msLeft: number): string {
  const seconds = Math.max(0, Math.ceil(msLeft / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function formatMultiplier(multiplier: number): string {
  return `${Number.isInteger(multiplier) ? multiplier : multiplier.toFixed(1)}×`
}
