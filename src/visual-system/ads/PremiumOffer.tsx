import { useState } from 'react'
import { UiButton } from '../ui/Button'
import { UiImage } from '../ui/Image'
import { PREMIUM_OFFER } from './adCatalog'
import { isIosNative, purchasePremiumIos, restorePurchasesIos } from '../../native/iosBridge'
import teaHouseImg from '../ui/assets/stands/tea-house.png'
import lanternImg from '../ui/assets/personalise/lantern.png'
import pinkFlowerImg from '../ui/assets/personalise/pink-flower.png'
import './ads.css'

/**
 * Tiny golden Premium pill that sits unobtrusively on the top HUD across all scenes.
 */
export function PremiumHudChip({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="vs-premium-hud-chip"
      aria-label="Cozy Matcha Premium — Unlock 30 decorations and no ads forever"
      onClick={onClick}
    >
      <span className="vs-premium-sparkle" aria-hidden>✦</span>
      <span>{PREMIUM_OFFER.badge}</span>
    </button>
  )
}

/**
 * Compact golden invitation banner displayed inside the main Pause Menu.
 */
export function PremiumMenuCard({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="vs-premium-menu-card" onClick={onClick}>
      <span className="vs-premium-menu-emblem" aria-hidden>✦</span>
      <span className="vs-premium-menu-copy">
        <strong>{PREMIUM_OFFER.title}</strong>
        <small>{PREMIUM_OFFER.headline}</small>
      </span>
      <span className="vs-premium-menu-cta" aria-hidden>Unlock →</span>
    </button>
  )
}

/**
 * Dedicated Premium showcase screen inside the menu (and previewed in `/visual-system/ads`).
 */
export function PremiumShowcase() {
  const [iapStatus, setIapStatus] = useState<string | null>(null)
  const iosNative = isIosNative()

  const handleIosPurchase = async () => {
    setIapStatus('Contacting App Store…')
    const res = await purchasePremiumIos()
    setIapStatus(res.ok ? 'Premium unlocked!' : res.message)
  }

  const handleIosRestore = async () => {
    setIapStatus('Restoring purchases…')
    const res = await restorePurchasesIos()
    setIapStatus(res.ok ? 'Purchases restored!' : res.message)
  }

  return (
    <section className="vs-premium-screen" aria-label={PREMIUM_OFFER.title}>
      <div className="vs-premium-hero">
        <div className="vs-premium-gallery" aria-hidden>
          <UiImage src={pinkFlowerImg} alt="" className="vs-premium-thumb is-left" />
          <UiImage src={teaHouseImg} alt="" className="vs-premium-thumb is-center" />
          <UiImage src={lanternImg} alt="" className="vs-premium-thumb is-right" />
        </div>
        <span className="vs-premium-kicker">✦ Cozy Matcha Club</span>
        <h2>{PREMIUM_OFFER.title}</h2>
        <p className="vs-premium-headline">{PREMIUM_OFFER.headline}</p>
      </div>

      <ul className="vs-premium-perks">
        {PREMIUM_OFFER.perks.map((perk, idx) => (
          <li key={perk.title}>
            <span className="vs-premium-perk-ico" aria-hidden>{idx === 0 ? '🏯' : idx === 1 ? '✨' : '🍵'}</span>
            <div>
              <strong>{perk.title}</strong>
              <small>{perk.detail}</small>
            </div>
          </li>
        ))}
      </ul>

      <div className="vs-premium-cta-wrap">
        {iosNative ? (
          <>
            <UiButton variant="primary" className="vs-premium-checkout-btn" onClick={handleIosPurchase}>
              ✦ {PREMIUM_OFFER.ctaLabel}
            </UiButton>
            <UiButton variant="tertiary" onClick={handleIosRestore}>
              Restore Purchases
            </UiButton>
            {iapStatus && <p className="vs-premium-footnote">{iapStatus}</p>}
          </>
        ) : (
          <>
            <a
              className="vs-premium-checkout-link"
              href={PREMIUM_OFFER.checkoutUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <UiButton variant="primary" className="vs-premium-checkout-btn" tabIndex={-1}>
                ✦ {PREMIUM_OFFER.ctaLabel} ↗
              </UiButton>
            </a>
            <p className="vs-premium-footnote">Secure checkout · Instant one-time unlock</p>
          </>
        )}
      </div>
    </section>
  )
}
