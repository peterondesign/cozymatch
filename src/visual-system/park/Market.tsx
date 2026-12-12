import { useMemo, useState } from 'react'
import { useGameStore } from '../../game/gameStore'
import { MARKET_STOCK, marketDay, marketOpen, marketPrice } from '../../game/riverside'
import { grocerCatalog } from '../../grocerCatalog'
import { useGrocerStore } from '../../store'
import { playSfx } from '../../sfx'
import { UiButton } from '../ui/Button'
import { inventoryArt } from '../ui/inventoryArt'
import { MARKET_STALLS, type MarketStall } from './park-geometry'

/**
 * Grocer-style Farmer's Market stall counter & wicker basket checkout.
 * Pick fresh half-off produce straight off each stall's wooden crates into your basket,
 * hop between all 4 Market Square stalls, and check out at the counter.
 */
export function Market({ stall: initialStall, close }: { stall: MarketStall; close: () => void }) {
  const [activeStall, setActiveStall] = useState<MarketStall>(initialStall)
  const [basket, setBasket] = useState<Record<string, number>>({})
  const [notice, setNotice] = useState('')
  const open = useGameStore(s => marketOpen(s.inGameMinutes))
  const day = useGameStore(s => marketDay(s.totalGameMinutes))
  const world = useGameStore(s => s.riverside)
  const pro = useGameStore(s => s.isPro)
  const coins = useGrocerStore(s => s.coins)
  const pantry = useGrocerStore(s => s.pantry)

  const stallItems = useMemo(
    () => grocerCatalog.filter(item => activeStall.items.includes(item.id)),
    [activeStall],
  )

  const summary = useMemo(() => {
    let count = 0
    let total = 0
    let savings = 0
    for (const [id, qty] of Object.entries(basket)) {
      if (qty <= 0) continue
      const item = grocerCatalog.find(i => i.id === id)
      if (!item) continue
      const mp = marketPrice(item.price)
      count += qty
      total += mp * qty
      savings += Math.max(0, item.price - mp) * qty
    }
    return { count, total, savings }
  }, [basket])

  const remainingFor = (id: string) => {
    const soldToday = day === world.day ? world.sold[id] ?? 0 : 0
    return Math.max(0, MARKET_STOCK - soldToday)
  }

  const adjust = (id: string, delta: number) => {
    if (!open || !pro) return
    const item = grocerCatalog.find(i => i.id === id)
    if (!item) return
    const current = basket[id] ?? 0
    const left = remainingFor(id)
    const inPantry = pantry[id] ?? 0
    const maxAllowed = Math.max(0, Math.min(left, 100 - inPantry))
    const next = Math.max(0, Math.min(maxAllowed, current + delta))
    if (delta > 0 && next === current) {
      setNotice(inPantry + current >= 100 ? `${item.name} pantry is full (100 max).` : `Only ${left} ${item.name} on the stall today.`)
      return
    }
    playSfx(delta > 0 ? 'addToCart' : 'removeFromCart')
    setBasket(prev => {
      const copy = { ...prev }
      if (next <= 0) delete copy[id]
      else copy[id] = next
      return copy
    })
    setNotice(delta > 0 ? `Picked ${item.name} into your basket (${next})` : '')
  }

  const handleCheckout = () => {
    if (!summary.count) return
    const res = useGameStore.getState().checkoutMarketBasket(basket)
    setNotice(res.message)
    if (res.ok) {
      playSfx('checkout')
      setBasket({})
    }
  }

  const canAfford = coins >= summary.total

  return (
    <div className="river-screen">
      <section className="river-market-dialog" role="dialog" aria-label="Farmer’s Market" aria-modal="true">
        <header className="river-market-header">
          <button autoFocus className="cozy-park-return" onClick={close}>← Back to Park</button>
          <div className="river-market-wallet">
            <span className="river-market-pill">🧺 {summary.count} in basket</span>
            <b className="river-market-gold">✦ {coins} gold</b>
          </div>
        </header>

        <div className="river-market-banner" style={{ '--stall-accent': activeStall.stripe } as React.CSSProperties}>
          <span className="river-market-eyebrow">Riverside Farmer’s Market Square · 8 AM – 6 PM</span>
          <h2>{activeStall.name}</h2>
          <p>{open ? 'Pick crates straight into your basket — half off Grocer prices!' : 'Stalls restock fresh at 8:00 AM daily.'}</p>
        </div>

        <nav className="river-stall-tabs" aria-label="Market stalls">
          {MARKET_STALLS.map(other => {
            const pickedHere = other.items.reduce((acc, id) => acc + (basket[id] ?? 0), 0)
            return (
              <button
                key={other.name}
                type="button"
                className={other.name === activeStall.name ? 'is-active' : ''}
                style={{ '--stall-accent': other.stripe } as React.CSSProperties}
                onClick={() => {
                  playSfx('uiClick')
                  setActiveStall(other)
                }}
              >
                <span className="river-stall-dot" />
                <span>{other.name}</span>
                {pickedHere > 0 && <em>{pickedHere}</em>}
              </button>
            )
          })}
        </nav>

        {!pro && (
          <div className="river-market-pro-cta">
            <span>Browse all 4 stalls freely — unlock PRO to shop at half-off market prices!</span>
            <UiButton variant="primary" onClick={() => { close(); useGameStore.getState().openMenu('premium') }}>
              Unlock Market with PRO →
            </UiButton>
          </div>
        )}

        {notice && <p className="river-market-status" role="status">{notice}</p>}

        <div className="river-stock river-stock--grocer">
          {stallItems.map(item => {
            const left = remainingFor(item.id)
            const inBasket = basket[item.id] ?? 0
            const inPantry = pantry[item.id] ?? 0
            const price = marketPrice(item.price)
            const save = Math.max(0, item.price - price)
            const disabled = !open || !pro || left <= 0
            return (
              <article key={item.id} className={`river-crate${inBasket > 0 ? ' is-picked' : ''}${disabled ? ' is-disabled' : ''}`}>
                <button
                  type="button"
                  className="river-crate-pick"
                  disabled={disabled}
                  onClick={() => adjust(item.id, 1)}
                  aria-label={`Add ${item.name} to basket`}
                >
                  <div className="river-crate-top">
                    <span className="river-crate-pantry">Pantry {inPantry}/100</span>
                    {save > 0 && <span className="river-crate-save">−{save}g</span>}
                  </div>
                  <img src={inventoryArt(item.id)} width={56} height={56} alt="" />
                  <strong>{item.name}</strong>
                  <div className="river-crate-price">
                    <s>{item.price}g</s>
                    <b>{price} gold</b>
                  </div>
                  <small>{left > 0 ? `${left - inBasket} on crate · tap to pick` : 'Sold out today'}</small>
                </button>
                <div className="river-crate-stepper">
                  <button
                    type="button"
                    disabled={disabled || inBasket <= 0}
                    onClick={() => adjust(item.id, -1)}
                    aria-label={`Remove one ${item.name}`}
                  >
                    −
                  </button>
                  <span>{inBasket}</span>
                  <button
                    type="button"
                    disabled={disabled || inBasket >= left || inPantry + inBasket >= 100}
                    onClick={() => adjust(item.id, 1)}
                    aria-label={`Add one ${item.name}`}
                  >
                    +
                  </button>
                </div>
              </article>
            )
          })}
        </div>

        <footer className="river-basket-bar">
          <div className="river-basket-totals">
            <strong>
              {summary.count > 0
                ? `${summary.count} item${summary.count === 1 ? '' : 's'} · ${summary.total} gold`
                : 'Tap any crate above to fill your basket'}
            </strong>
            {summary.savings > 0 && (
              <small>Saving {summary.savings} gold vs. Cozy Grocer</small>
            )}
          </div>
          <div className="river-basket-actions">
            {summary.count > 0 && (
              <UiButton variant="secondary" onClick={() => setBasket({})}>
                Clear
              </UiButton>
            )}
            <UiButton
              variant="primary"
              disabled={!open || !pro || summary.count === 0 || !canAfford}
              onClick={handleCheckout}
            >
              {!canAfford && summary.count > 0 ? `Need ${summary.total - coins}g more` : `Checkout · ${summary.total}g`}
            </UiButton>
          </div>
        </footer>
      </section>
    </div>
  )
}
