import { GoldMultiplierHUD } from '../visual-system/conversation/GoldMultiplierHUD'
import { useGameStore } from './gameStore'

/** The running conversation multiplier from shared game state, wherever the player is */
export function ActiveGoldBoost() {
  const boost = useGameStore(state => state.goldBoost)
  const clearExpired = useGameStore(state => state.clearExpiredGoldBoost)
  if (!boost) return null
  return (
    <GoldMultiplierHUD
      multiplier={boost.multiplier}
      startedAt={boost.startedAt}
      expiresAt={boost.expiresAt}
      onExpire={() => clearExpired()}
    />
  )
}
