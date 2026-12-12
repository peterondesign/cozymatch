import { useEffect, useState } from 'react'
import { UiButton } from '../ui/Button'
import { UiImage } from '../ui/Image'
import { PREMIUM_OFFER } from './adCatalog'
import { isIosNative, proStore } from '../../native/iosBridge'
import { useGameStore } from '../../game/gameStore'
import { navigateToScene } from '../../navigation'
import { marketOpen } from '../../game/riverside'
import marketImg from '../ui/assets/pro/market-stalls.png'
import deliveryImg from '../ui/assets/pro/bike-delivery.png'
import boothImg from '../ui/assets/decor/exterior_sakura_arch.png'
import './ads.css'

export const PRO_CHECKOUT_URL = 'https://checkout.bachs.io/pay/pl_23c5507ee271'

/**
 * Tiny golden Premium pill that sits unobtrusively on the top HUD across all scenes.
 */
export function PremiumHudChip({ onClick }: { onClick: () => void }) {
  const pro = useGameStore(s => s.isPro)
  return (
    <button
      type="button"
      className="vs-premium-hud-chip"
      aria-label="PRO · Farmer’s Market, bike deliveries, décor and ad-free play"
      onClick={onClick}
    >
      <span className="vs-premium-sparkle" aria-hidden>✦</span>
      <span>{pro ? 'PRO ✓' : PREMIUM_OFFER.badge}</span>
    </button>
  )
}

/**
 * Compact golden invitation banner displayed inside the main Pause Menu.
 */
export function PremiumMenuCard({ onClick }: { onClick: () => void }) {
  const pro = useGameStore(s => s.isPro)
  const open = useGameStore(s => marketOpen(s.inGameMinutes))
  return (
    <button type="button" className="vs-premium-menu-card" onClick={onClick}>
      <span className="vs-premium-menu-emblem" aria-hidden>✦</span>
      <span className="vs-premium-menu-copy">
        <strong>{pro ? 'Your PRO world' : PREMIUM_OFFER.title}</strong>
        <small>{pro ? `Market ${open ? 'open' : 'opens at 8 AM'} · Pick up deliveries at the café` : PREMIUM_OFFER.headline}</small>
      </span>
      <span className="vs-premium-menu-cta" aria-hidden>Explore →</span>
    </button>
  )
}

/**
 * Dedicated Premium showcase screen inside the menu (and previewed in `/visual-system/ads`).
 */
export function PremiumShowcase({ preview = false }: { preview?: boolean }) {
  const [iapStatus, setIapStatus] = useState<string | null>(null)
  const [price, setPrice] = useState('')
  const [busy, setBusy] = useState(false)
  const pro = useGameStore(s => s.isPro)
  const iosNative = isIosNative()
  const enabled = iosNative && !preview && import.meta.env.VITE_IOS_PRO_ENABLED === 'true'
  useEffect(() => {
    if (!enabled || pro) return
    void proStore.product().then(product => setPrice(product.price), error => setIapStatus(error.message))
  }, [enabled, pro])

  const transact = async (restore: boolean) => {
    if (busy || !iosNative || preview || (!restore && (!enabled || !price))) return
    setBusy(true)
    setIapStatus('Contacting the App Store…')
    try {
      const result = await (restore ? proStore.restore() : proStore.purchase())
      if (result.owned === true) useGameStore.setState({ isPro: true })
      setIapStatus(result.owned ? 'PRO unlocked!' : 'No active PRO purchase found.')
    } catch (error) {
      setIapStatus(error instanceof Error ? error.message : 'Unable to confirm purchase. Try restoring purchases.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="vs-premium-screen" aria-label={PREMIUM_OFFER.title}>
      <div className="vs-premium-hero">
        <div className="vs-premium-gallery" aria-hidden>
          <UiImage src={marketImg} alt="" className="vs-premium-thumb is-left" />
          <UiImage src={deliveryImg} alt="" className="vs-premium-thumb is-center" />
          <UiImage src={boothImg} alt="" className="vs-premium-thumb is-right" />
        </div>
        <span className="vs-premium-kicker">{pro ? '✦ PRO active' : 'One-time upgrade · No subscription'}</span>
        <h2>{pro ? 'Your riverside adventures' : PREMIUM_OFFER.title}</h2>
        <p className="vs-premium-headline">{PREMIUM_OFFER.headline}</p>
      </div>

      <ul className="vs-premium-perks">
        {PREMIUM_OFFER.perks.map(perk => (
          <li key={perk.title}>
            <span className="vs-premium-perk-ico" aria-hidden>{perk.icon}</span>
            <div>
              <strong>{perk.title}</strong>
              <small>{perk.detail}</small>
            </div>
          </li>
        ))}
      </ul>

      <div className="vs-premium-cta-wrap">
        {pro && !preview ? (
          <>
            <UiButton variant="primary" onClick={() => { useGameStore.getState().closeMenu(); navigateToScene('/park') }}>Explore the park</UiButton>
            <UiButton variant="secondary" onClick={() => useGameStore.getState().setActiveMenuScreen('upgrades')}>Choose décor</UiButton>
          </>
        ) : (
          <>
            {enabled ? (
              <>
                {price && (
                  <UiButton variant="primary" disabled={busy} onClick={() => transact(false)}>
                    ✦ {PREMIUM_OFFER.ctaLabel} · {price}
                  </UiButton>
                )}
                {!preview && (
                  <UiButton variant="tertiary" disabled={busy} onClick={() => transact(true)}>
                    Restore purchases
                  </UiButton>
                )}
                <p role="status" className="vs-premium-footnote">
                  {iapStatus ?? (price ? 'One purchase. Yours to keep.' : 'Checking App Store…')}
                </p>
              </>
            ) : (
              <>
                <UiButton
                  variant="primary"
                  onClick={() => window.open(PRO_CHECKOUT_URL, '_blank', 'noopener,noreferrer')}
                >
                  ✦ {PREMIUM_OFFER.ctaLabel} →
                </UiButton>
                <p role="status" className="vs-premium-footnote">
                  One-time upgrade. Instant access to the full riverside world.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
