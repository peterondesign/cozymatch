import { useEffect, useRef } from 'react'
import { formatMultiplier, type ConversationOutcomeKind } from '../../game/goldBoost'
import { CoinIcon } from '../ui/icons'
import './conversation.css'

const TITLES: Record<ConversationOutcomeKind, string> = {
  excellent: 'Wonderful chat',
  positive: 'Lovely chat',
  neutral: 'Fair enough',
  poor: "That didn't land",
}

/**
 * The moment after a conversation: the multiplier stamps in, one line of reflection, then the stamp
 * lifts away towards the gold balance where it lives on as the compact HUD chip.
 */
export function ConversationOutcome({
  outcome,
  multiplier,
  insight,
  onDone,
  duration = 3400,
}: {
  outcome: ConversationOutcomeKind
  multiplier: number
  insight: string
  onDone?: () => void
  duration?: number
}) {
  // Fires once per stamp, however often the parent re-renders meanwhile
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const timer = window.setTimeout(() => done.current?.(), duration)
    return () => window.clearTimeout(timer)
  }, [duration])

  const tone = multiplier > 1 ? 'up' : multiplier < 1 ? 'down' : 'even'
  return (
    <div className={`vs-outcome is-${tone}`} role="status" aria-live="assertive" style={{ animationDuration: `${duration}ms` }}>
      <span className="vs-outcome-title">{TITLES[outcome]}</span>
      <strong className="vs-outcome-stamp">
        <CoinIcon size={30} />
        {formatMultiplier(multiplier)} Gold
        {multiplier !== 1 && <small>for 60s</small>}
      </strong>
      <p className="vs-outcome-insight">{insight}</p>
    </div>
  )
}
