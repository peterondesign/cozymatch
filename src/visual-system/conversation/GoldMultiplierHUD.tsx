import { useEffect, useState } from 'react'
import { formatBoostCountdown, formatMultiplier } from '../../game/goldBoost'
import { CoinIcon } from '../ui/icons'
import './conversation.css'

/**
 * A compact "2× Gold · 00:59" chip that sits beside the gold balance. It counts down from wall-clock
 * times, so it keeps its place through scene changes, and drains a small ring as time runs out.
 */
export function GoldMultiplierHUD({
  multiplier,
  startedAt,
  expiresAt,
  now: frozenNow,
  onExpire,
}: {
  multiplier: number
  startedAt: number
  expiresAt: number
  /** Pin the clock (previews and screenshots); otherwise it ticks in real time */
  now?: number
  onExpire?: () => void
}) {
  const [now, setNow] = useState(() => frozenNow ?? Date.now())
  useEffect(() => {
    if (frozenNow !== undefined) return
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [frozenNow])

  const time = frozenNow ?? now
  const left = expiresAt - time
  const expired = left <= 0
  useEffect(() => {
    if (expired) onExpire?.()
  }, [expired, onExpire])
  if (expired) return null

  const fraction = Math.max(0, Math.min(1, left / Math.max(1, expiresAt - startedAt)))
  const positive = multiplier >= 1
  const label = `${formatMultiplier(multiplier)} Gold`
  return (
    <div
      key={startedAt}
      className={`vs-gold-boost is-${positive ? 'up' : 'down'}${left < 10_000 ? ' is-ending' : ''}`}
      role="status"
      aria-label={`${label}, ${Math.ceil(left / 1000)} seconds left`}
    >
      <span className="vs-gold-boost-ring" aria-hidden>
        <svg viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="15.5" className="vs-gold-boost-track" />
          <circle cx="18" cy="18" r="15.5" className="vs-gold-boost-fill" pathLength={100} strokeDasharray={`${fraction * 100} 100`} />
        </svg>
        <CoinIcon size={20} />
      </span>
      <b>{label}</b>
      <span className="vs-gold-boost-sep" aria-hidden>·</span>
      <time>{formatBoostCountdown(left)}</time>
    </div>
  )
}
