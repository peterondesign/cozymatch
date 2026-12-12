import { useState } from 'react'
import { useGameStore } from '../../game/gameStore'
import { MARKET_STOCK, marketDay, marketOpen, marketPrice } from '../../game/riverside'
import { grocerCatalog } from '../../grocerCatalog'
import { useGrocerStore } from '../../store'
import { UiButton } from '../ui/Button'
import { inventoryArt } from '../ui/inventoryArt'
import { MARKET_STALLS, type MarketStall } from './park-geometry'

export function Market({ stall, close }: { stall: MarketStall; close: () => void }) {
  const [notice, setNotice] = useState('')
  const open = useGameStore(s => marketOpen(s.inGameMinutes))
  const day = useGameStore(s => marketDay(s.totalGameMinutes))
  const world = useGameStore(s => s.riverside)
  const pro = useGameStore(s => s.isPro)
  const coins = useGrocerStore(s => s.coins)
  return <div className="river-screen">
    <section role="dialog" aria-label="Farmer’s Market" aria-modal="true">
      <header>
        <button autoFocus className="cozy-park-return" onClick={close}>← Back to Park</button>
        <b>✦ {coins} gold</b>
      </header>
      <h2>{stall.name}</h2>
      <strong>Farmer’s Market</strong>
      <p>{open ? 'Open now' : 'Closed'} · 8 AM – 6 PM daily · Fresh stock every morning</p>
      {!pro && <UiButton variant="primary" onClick={() => { close(); useGameStore.getState().openMenu('premium') }}>Shop here with PRO →</UiButton>}
      <p role="status">{notice || 'Compare prices with the Grocer'}</p>
      <div className="river-stock">
        {grocerCatalog.filter(item => stall.items.includes(item.id)).map(item => {
          const left = MARKET_STOCK - (day === world.day ? world.sold[item.id] ?? 0 : 0)
          return <button key={item.id} disabled={!open || !pro || !left} onClick={() => setNotice(useGameStore.getState().buyMarketItem(item.id))}>
            <img src={inventoryArt(item.id)} width={42} height={42} alt="" />
            <strong>{item.name}</strong>
            <small>Grocer {item.price} · {left} left</small>
            <b>{marketPrice(item.price)} gold{item.price > marketPrice(item.price) && ` · Save ${item.price - marketPrice(item.price)}`}</b>
          </button>
        })}
      </div>
      <p>Also by the river: {MARKET_STALLS.filter(other => other !== stall).map(other => other.name).join(' · ')}</p>
    </section>
  </div>
}
