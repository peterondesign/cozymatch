import { useEffect, useState } from 'react'
import { UiButton } from '../ui/Button'
import { GIRL_MAPS_AD, PREMIUM_OFFER, REWARDED_AD_SECONDS, type SponsoredAd } from './adCatalog'
import { isCrazyGamesAvailable, requestCrazyGamesRewardedAd } from '../../crazyGames'
import './ads.css'

/**
 * Unskippable 30-second rewarded ad display (used by the Garden boost and previewed in the visual
 * system). Cycles through live aesthetic map themes from Girl Maps, allows opening the App Store or
 * upgrading to Premium, and unlocks the reward CTA once the countdown completes.
 */
export function RewardedAdModal({
  open,
  ad = GIRL_MAPS_AD,
  durationSeconds = REWARDED_AD_SECONDS,
  rewardLabel = 'Claim +25% growth',
  onComplete,
  onPremiumClick,
}: {
  open: boolean
  ad?: SponsoredAd
  /** Defaults to 30 seconds (unskippable). Can be shortened only in previews/tests. */
  durationSeconds?: number
  rewardLabel?: string
  onComplete: () => void
  onPremiumClick?: () => void
}) {
  const [remaining, setRemaining] = useState(durationSeconds)
  const [themeIndex, setThemeIndex] = useState(0)
  const [portalAdState, setPortalAdState] = useState<'fallback' | 'requesting' | 'ready' | 'failed'>('fallback')

  // Reset countdown whenever the modal opens
  useEffect(() => {
    if (!open) return
    setRemaining(durationSeconds)
    setThemeIndex(0)
    if (isCrazyGamesAvailable()) {
      setPortalAdState('requesting')
      void requestCrazyGamesRewardedAd().then(result => {
        if (result.ok) setPortalAdState('ready')
        else if (result.reason === 'failed') setPortalAdState('failed')
        else setPortalAdState('fallback')
      })
    } else {
      setPortalAdState('fallback')
    }
  }, [open, durationSeconds])

  // Strict 1-second unskippable countdown while open (pauses if tab is hidden)
  useEffect(() => {
    if (!open || portalAdState !== 'fallback') return
    const id = window.setInterval(() => {
      if (document.hidden) return
      setRemaining(prev => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(id)
  }, [open, portalAdState])

  // Gently cycle through the map themes every 6 seconds so the ad feels alive
  useEffect(() => {
    if (!open || ad.themes.length <= 1) return
    const id = window.setInterval(() => {
      setThemeIndex(prev => (prev + 1) % ad.themes.length)
    }, 6000)
    return () => window.clearInterval(id)
  }, [open, ad.themes.length])

  // Block Escape and gameplay keys while the unskippable ad is running
  useEffect(() => {
    if (!open) return
    const blockKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.code === 'Space' || event.code.startsWith('Arrow')) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    }
    window.addEventListener('keydown', blockKeys, true)
    return () => window.removeEventListener('keydown', blockKeys, true)
  }, [open])

  if (!open) return null

  const theme = ad.themes[themeIndex % ad.themes.length]
  const done = portalAdState === 'ready' || (portalAdState === 'fallback' && remaining <= 0)
  const elapsed = Math.max(0, durationSeconds - remaining)
  const progress = portalAdState === 'ready'
    ? 1
    : durationSeconds > 0 ? Math.min(1, elapsed / durationSeconds) : 1

  return (
    <div
      className="vs-ad-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Sponsored ad: ${ad.name} — ${ad.subtitle}`}
    >
      <div className="vs-ad-card" style={{ '--ad-accent': theme.accent, '--ad-bg': theme.bg, '--ad-ink': theme.text } as React.CSSProperties}>
        {/* Top bar: Sponsored tag + unskippable countdown pill */}
        <header className="vs-ad-top">
          <span className="vs-ad-sponsor-pill">
            <i aria-hidden />
            Sponsored · {ad.badge}
          </span>
          <div className={`vs-ad-timer${done ? ' is-done' : ''}`} aria-live="polite">
            <svg viewBox="0 0 36 36" aria-hidden>
              <circle cx="18" cy="18" r="15" className="vs-ad-timer-track" />
              <circle
                cx="18"
                cy="18"
                r="15"
                className="vs-ad-timer-fill"
                pathLength={100}
                strokeDasharray={`${progress * 100} 100`}
              />
            </svg>
            <span>
              {portalAdState === 'requesting'
                ? 'Loading ad…'
                : portalAdState === 'failed'
                  ? 'Ad unavailable'
                  : done ? 'Reward ready!' : `Reward in ${remaining}s`}
            </span>
          </div>
        </header>

        {/* Main showcase: aesthetic map phone preview + copy */}
        <div className="vs-ad-body">
          <div className="vs-ad-phone" aria-hidden>
            <div className="vs-ad-phone-notch" />
            <svg className="vs-ad-map-svg" viewBox="0 0 220 260" preserveAspectRatio="xMidYMid slice">
              <rect width="220" height="260" fill={theme.bg} />
              {/* Soft river & park patches */}
              <path d="M-10 190 Q75 162 128 196 T240 170 L240 265 L-10 265 Z" fill={theme.water} />
              <ellipse cx="48" cy="78" rx="46" ry="34" fill={theme.park} />
              <ellipse cx="182" cy="110" rx="44" ry="36" fill={theme.park} />
              {/* Minor streets */}
              <g stroke={theme.roadMinor} strokeWidth="6" strokeLinecap="round" fill="none">
                <path d="M0 44 L220 62" />
                <path d="M26 0 L48 260" />
                <path d="M168 0 L150 260" />
                <path d="M0 144 L220 128" />
              </g>
              {/* Main avenues */}
              <g stroke={theme.road} strokeWidth="11" strokeLinecap="round" fill="none">
                <path d="M-10 105 Q100 94 230 116" />
                <path d="M92 -10 Q108 118 98 270" />
              </g>
              {/* Glowing aesthetic navigation route */}
              <path
                className="vs-ad-route"
                d="M98 232 L100 110 Q101 98 115 98 L168 104"
                stroke={theme.route}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              {/* Start dot */}
              <circle cx="98" cy="224" r="9" fill="#ffffff" stroke={theme.route} strokeWidth="4" />
              {/* Heart destination pin */}
              <g transform="translate(168, 92)">
                <circle r="15" fill={theme.route} opacity="0.22" />
                <path d="M0 10 C-12 0 -14 -12 -6 -15 C-2 -16 0 -12 0 -10 C0 -12 2 -16 6 -15 C14 -12 12 0 0 10 Z" fill={theme.route} />
                <circle cx="0" cy="-6" r="3" fill="#ffffff" />
              </g>
            </svg>
            <div className="vs-ad-phone-voice">
              <b>{theme.voice} voice</b>
              <span>{theme.quote}</span>
            </div>
          </div>

          <div className="vs-ad-copy">
            <div className="vs-ad-app-head">
              <span className="vs-ad-app-icon" style={{ background: theme.route }} aria-hidden>
                <svg viewBox="0 0 32 32" width="26" height="26">
                  <path d="M16 26 C8 19 6 11 11 8 C13.5 6.5 15.5 8.5 16 10 C16.5 8.5 18.5 6.5 21 8 C26 11 24 19 16 26 Z" fill="#fffaf3" />
                  <circle cx="16" cy="14" r="3.2" fill={theme.route} />
                </svg>
              </span>
              <div>
                <h2>{ad.name}</h2>
                <small>{ad.subtitle}</small>
              </div>
            </div>

            <p className="vs-ad-tagline">{ad.tagline}</p>
            <p className="vs-ad-desc">{ad.description}</p>

            {/* Interactive theme switcher inside the ad */}
            <div className="vs-ad-themes" role="group" aria-label="Preview map themes">
              {ad.themes.map((t, idx) => (
                <button
                  key={t.id}
                  type="button"
                  className={`vs-ad-theme-pill${idx === themeIndex ? ' is-active' : ''}`}
                  onClick={() => setThemeIndex(idx)}
                >
                  <i style={{ background: t.route }} aria-hidden />
                  <span>{t.name}</span>
                </button>
              ))}
            </div>

            <a
              className="vs-ad-store-link"
              href={ad.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{ad.ctaLabel}</span>
              <span aria-hidden>↗</span>
            </a>
          </div>
        </div>

        {/* Footer: Reward claim button (locked until 0s) + Premium no-ads link */}
        <footer className="vs-ad-foot">
          {onPremiumClick ? (
            <button type="button" className="vs-ad-noads" onClick={onPremiumClick}>
              ✦ Go Premium — No ads, forever
            </button>
          ) : (
            <a
              className="vs-ad-noads"
              href={PREMIUM_OFFER.checkoutUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              ✦ Go Premium — No ads, forever ↗
            </a>
          )}

          <UiButton
            variant={done ? 'primary' : 'tertiary'}
            className={`vs-ad-claim-btn${done ? ' is-ready' : ''}`}
            disabled={!done}
            onClick={onComplete}
          >
            {portalAdState === 'failed'
              ? 'Ad unavailable'
              : portalAdState === 'requesting'
                ? 'Watch ad to claim'
                : done ? `${rewardLabel} ✓` : `Wait ${remaining}s to claim`}
          </UiButton>
        </footer>
      </div>
    </div>
  )
}
