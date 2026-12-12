import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useGameStore } from '../../game/gameStore'
import { MARKET_STOCK, marketDay, marketOpen, marketPrice } from '../../game/riverside'
import { grocerCatalog } from '../../grocerCatalog'
import { useGrocerStore } from '../../store'
import { playSfx } from '../../sfx'
import { UiButton } from '../ui/Button'
import { inventoryArt } from '../ui/inventoryArt'
import { MARKET_STALLS, type MarketStall } from './park-geometry'
import { MarketShop3D, type MarketFlightEvent } from './MarketShop3D'

/**
 * Full first-person 3D Farmer's Market shopping experience matching the Cozy Grocer's
 * visual language and tactile flow: tap sculpted 3D produce crates to toss items on parabolic
 * arcs into your handheld wicker basket, tap items in your basket to return them, hop across
 * all 4 Market Square stalls, review your slide-out cart drawer, and confirm checkout.
 */
export function Market({ stall: initialStall, close }: { stall: MarketStall; close: () => void }) {
  const [activeStall, setActiveStall] = useState<MarketStall>(initialStall)
  const [basket, setBasket] = useState<Record<string, number>>({})
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [flightEvent, setFlightEvent] = useState<MarketFlightEvent | null>(null)
  const flightSeqRef = useRef(0)
  const toastTimerRef = useRef<number | null>(null)

  const open = useGameStore(s => marketOpen(s.inGameMinutes))
  const day = useGameStore(s => marketDay(s.totalGameMinutes))
  const world = useGameStore(s => s.riverside)
  const pro = useGameStore(s => s.isPro)
  const coins = useGrocerStore(s => s.coins)
  const pantry = useGrocerStore(s => s.pantry)

  const say = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2800)
  }, [])

  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
  }, [])

  // Escape closes confirmation modal -> drawer -> market view
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return
      if (confirmOpen) setConfirmOpen(false)
      else if (drawerOpen) setDrawerOpen(false)
      else close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close, confirmOpen, drawerOpen])

  const stallItems = useMemo(
    () => grocerCatalog.filter(item => activeStall.items.includes(item.id)),
    [activeStall],
  )

  const summary = useMemo(() => {
    let count = 0
    let total = 0
    let savings = 0
    const lines: { id: string; name: string; qty: number; unitPrice: number; grocerPrice: number }[] = []
    for (const [id, qty] of Object.entries(basket)) {
      if (qty <= 0) continue
      const item = grocerCatalog.find(i => i.id === id)
      if (!item) continue
      const mp = marketPrice(item.price)
      count += qty
      total += mp * qty
      savings += Math.max(0, item.price - mp) * qty
      lines.push({ id, name: item.name, qty, unitPrice: mp, grocerPrice: item.price })
    }
    return { count, total, savings, lines }
  }, [basket])

  const remainingFor = useCallback((id: string) => {
    const soldToday = day === world.day ? world.sold[id] ?? 0 : 0
    return Math.max(0, MARKET_STOCK - soldToday)
  }, [day, world.day, world.sold])

  const adjust = useCallback((id: string, delta: number) => {
    if (!open) {
      say('Market stalls restock fresh at 8:00 AM daily.')
      return
    }
    if (!pro) {
      say('Unlock PRO to shop half-off at the Farmer’s Market!')
      return
    }
    const item = grocerCatalog.find(i => i.id === id)
    if (!item) return
    const current = basket[id] ?? 0
    const left = remainingFor(id)
    const inPantry = pantry[id] ?? 0
    const maxAllowed = Math.max(0, Math.min(left, 100 - inPantry))
    const next = Math.max(0, Math.min(maxAllowed, current + delta))
    if (delta > 0 && next === current) {
      say(inPantry + current >= 100 ? `${item.name} pantry is full (100 max).` : `Only ${left} ${item.name} on the stall today.`)
      return
    }
    if (delta < 0 && next === current) return
    playSfx(delta > 0 ? 'addToCart' : 'removeFromCart')
    setBasket(prev => {
      const copy = { ...prev }
      if (next <= 0) delete copy[id]
      else copy[id] = next
      return copy
    })
    flightSeqRef.current += 1
    setFlightEvent({ seq: flightSeqRef.current, kind: delta > 0 ? 'pick' : 'return', itemId: id })
    say(delta > 0 ? `Tossed ${item.name} into your basket (${next})` : `Put ${item.name} back on the crate`)
  }, [basket, open, pantry, pro, remainingFor, say])

  const confirmCheckout = useCallback(() => {
    if (!summary.count) return
    const paidItems: string[] = []
    for (const line of summary.lines) {
      for (let i = 0; i < line.qty; i++) paidItems.push(line.id)
    }
    const res = useGameStore.getState().checkoutMarketBasket(basket)
    setConfirmOpen(false)
    if (res.ok) {
      playSfx('checkout')
      flightSeqRef.current += 1
      setFlightEvent({ seq: flightSeqRef.current, kind: 'checkout', items: paidItems })
      setBasket({})
      setDrawerOpen(false)
      say(`✦ ${res.message} (saved ${summary.savings}g vs. Grocer!)`)
    } else {
      say(res.message)
    }
  }, [basket, say, summary.count, summary.lines, summary.savings])

  const hoveredItem = useMemo(
    () => (hoveredId ? grocerCatalog.find(i => i.id === hoveredId) ?? null : null),
    [hoveredId],
  )
  const canAfford = coins >= summary.total

  return (
    <div className="river-screen river-screen--3d" role="dialog" aria-label="Farmer’s Market" aria-modal="true">
      {/* Full-screen First-Person 3D Farmer's Market Stall Stage */}
      <MarketShop3D
        stall={activeStall}
        basket={basket}
        open={open}
        pro={pro}
        remainingFor={remainingFor}
        onPickItem={id => adjust(id, 1)}
        onReturnItem={id => adjust(id, -1)}
        onHoverItem={setHoveredId}
        flightEvent={flightEvent}
      />

      {/* Top Grocer-Style HUD Bar */}
      <header className="river-3d-topbar">
        <button autoFocus type="button" className="cozy-park-return" onClick={close}>
          ← Back to Park
        </button>

        <nav className="river-stall-tabs" aria-label="Market stalls">
          {MARKET_STALLS.map(other => {
            const pickedHere = other.items.reduce((acc, id) => acc + (basket[id] ?? 0), 0)
            return (
              <button
                key={other.id}
                type="button"
                className={other.id === activeStall.id ? 'is-active' : ''}
                style={{ '--stall-accent': other.stripe } as React.CSSProperties}
                onClick={() => {
                  playSfx('uiClick')
                  setActiveStall(other)
                  setHoveredId(null)
                }}
              >
                <span className="river-stall-dot" />
                <span>{other.name}</span>
                {pickedHere > 0 && <em>{pickedHere}</em>}
              </button>
            )
          })}
        </nav>

        <div className="river-market-wallet">
          <b className="river-market-gold">✦ {coins}g</b>
          <button
            type="button"
            className={`river-basket-toggle${summary.count > 0 ? ' has-items' : ''}`}
            aria-expanded={drawerOpen}
            onClick={() => {
              playSfx('uiClick')
              setDrawerOpen(v => !v)
            }}
          >
            🧺 <span>{summary.count}</span>
            {summary.total > 0 && <small>· {summary.total}g</small>}
          </button>
        </div>
      </header>

      {/* Non-PRO browsing banner */}
      {!pro && (
        <div className="river-3d-pro-banner">
          <span>Browsing {activeStall.name} · Unlock PRO to pick half-off crates into your basket!</span>
          <UiButton variant="primary" onClick={() => { close(); useGameStore.getState().openMenu('premium') }}>
            Unlock PRO →
          </UiButton>
        </div>
      )}

      {/* Floating Grocer-style toast feedback */}
      {toast && (
        <div className="river-3d-toast" role="status">
          {toast}
        </div>
      )}

      {/* Slide-out Grocer-style Basket Drawer */}
      {drawerOpen && (
        <aside className="river-cart-drawer" aria-label="Market basket">
          <div className="river-cart-drawer-head">
            <h3>🧺 Market Basket</h3>
            <button type="button" className="river-cart-close" aria-label="Close basket" onClick={() => setDrawerOpen(false)}>×</button>
          </div>
          {summary.lines.length === 0 ? (
            <p className="river-cart-empty">Tap any 3D wooden crate on the counter to toss fresh produce into your basket.</p>
          ) : (
            <ul className="river-cart-list">
              {summary.lines.map(line => (
                <li key={line.id} className="river-cart-row">
                  <img src={inventoryArt(line.id)} width={36} height={36} alt="" />
                  <div className="river-cart-info">
                    <strong>{line.name}</strong>
                    <small><s>{line.grocerPrice}g</s> <b>{line.unitPrice}g</b> each</small>
                  </div>
                  <div className="river-cart-stepper">
                    <button type="button" aria-label={`Remove one ${line.name}`} onClick={() => adjust(line.id, -1)}>−</button>
                    <span>{line.qty}</span>
                    <button type="button" aria-label={`Add one ${line.name}`} onClick={() => adjust(line.id, 1)}>+</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="river-cart-drawer-foot">
            <div className="river-cart-totals">
              <strong>Total: ✦ {summary.total} gold</strong>
              {summary.savings > 0 && <small>Saving {summary.savings}g vs. Cozy Grocer!</small>}
            </div>
            <div className="river-cart-drawer-btns">
              {summary.count > 0 && (
                <UiButton variant="secondary" onClick={() => setBasket({})}>Clear</UiButton>
              )}
              <UiButton
                variant="primary"
                disabled={!open || !pro || summary.count === 0 || !canAfford}
                onClick={() => setConfirmOpen(true)}
              >
                {!canAfford && summary.count > 0 ? `Need ${summary.total - coins}g` : `Checkout · ${summary.total}g`}
              </UiButton>
            </div>
          </div>
        </aside>
      )}

      {/* Bottom Interactive Prompt + Quick-Pick Crate Strip + Pulsing Golden Checkout */}
      <footer className="river-3d-bottom">
        <div className="river-3d-prompt">
          {hoveredItem ? (
            <span>
              <strong>{hoveredItem.name}</strong> · <b>✦ {marketPrice(hoveredItem.price)}g</b>{' '}
              <s>{hoveredItem.price}g</s> · Pantry {pantry[hoveredItem.id] ?? 0}/100 · Tap crate to pick
            </span>
          ) : (
            <span>
              {open
                ? 'Tap any 3D produce crate to toss into your basket · Tap items in your basket to put back'
                : 'Stalls are closed right now — come back between 8:00 AM and 6:00 PM!'}
            </span>
          )}
        </div>

        <div className="river-3d-dock">
          <div className="river-quick-crates" role="group" aria-label={`${activeStall.name} crates`}>
            {stallItems.map(item => {
              const left = remainingFor(item.id)
              const inBasket = basket[item.id] ?? 0
              const avail = Math.max(0, left - inBasket)
              const price = marketPrice(item.price)
              const disabled = !open || !pro || avail <= 0 || (pantry[item.id] ?? 0) + inBasket >= 100
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`river-quick-chip${inBasket > 0 ? ' is-picked' : ''}${hoveredId === item.id ? ' is-hovered' : ''}`}
                  disabled={disabled}
                  onClick={() => adjust(item.id, 1)}
                  onMouseEnter={() => setHoveredId(item.id)}
                  onMouseLeave={() => setHoveredId(prev => (prev === item.id ? null : prev))}
                >
                  <img src={inventoryArt(item.id)} width={28} height={28} alt="" />
                  <span className="river-quick-name">{item.name}</span>
                  <b>{price}g</b>
                  {inBasket > 0 && <em>×{inBasket}</em>}
                </button>
              )
            })}
          </div>

          {summary.count > 0 && (
            <button
              type="button"
              className={`river-3d-checkout-btn${canAfford ? ' is-gold' : ''}`}
              disabled={!open || !pro || !canAfford}
              onClick={() => {
                playSfx('uiClick')
                setConfirmOpen(true)
              }}
            >
              {canAfford
                ? `✦ Checkout · ${summary.total}g`
                : `Need ${summary.total - coins}g more`}
            </button>
          )}
        </div>
      </footer>

      {/* Grocer-style Checkout Confirmation Modal */}
      {confirmOpen && (
        <div className="river-confirm-backdrop" role="dialog" aria-label="Confirm purchase" aria-modal="true">
          <div className="river-confirm-card">
            <h3>Check out at {activeStall.name}?</h3>
            <p>
              Buy <strong>{summary.count} fresh item{summary.count === 1 ? '' : 's'}</strong> for{' '}
              <b>✦ {summary.total} gold</b>
              {summary.savings > 0 && (
                <>
                  <br />
                  <small>You’re saving {summary.savings} gold vs. Cozy Grocer!</small>
                </>
              )}
            </p>
            <div className="river-confirm-actions">
              <UiButton variant="secondary" onClick={() => setConfirmOpen(false)}>Keep shopping</UiButton>
              <UiButton variant="primary" disabled={!canAfford} onClick={confirmCheckout}>
                ✦ Confirm &amp; Pay
              </UiButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
