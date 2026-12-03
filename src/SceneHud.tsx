import { memo, useRef, type ReactNode, type RefObject } from 'react'
import { DPad, emptyMovement, useAnimatedNumber, type Movement } from './Hud'
import './sceneHud.css'

type Props = {
  scene: 'grocer' | 'park'
  coins?: number
  movement?: RefObject<Movement>
  notice?: string | null
  children?: ReactNode
}

export const SceneHud = memo(function SceneHud({ scene, coins, movement, notice, children }: Props) {
  const localMovement = useRef(emptyMovement())
  const displayedCoins = useAnimatedNumber(coins ?? 500)
  const grocer = scene === 'grocer'
  // The imperative grocer owns the contents of its stable coin and receipt hosts.
  return <div className="scene-hud" data-scene={scene}>
    <header className="shop-hud">
      <div className="coin-pill"><span className="coin" aria-hidden="true" /><b id="coins" aria-label="Coins">{displayedCoins}</b></div>
    </header>
    {notice && <div className="notice" role="status">{notice}</div>}
    <DPad movement={movement ?? localMovement} horizontalVerb={grocer ? 'Turn' : 'Move'} diagonals={!grocer} />
    {grocer && <footer className="shop-footer">
      <div className="cart-wrap">
        <ul id="cart-list" hidden />
        <button id="cart-button" className="cart-pill" aria-expanded="false">
          <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h3l2.4 11h11l2-8H6.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="9" cy="19" r="1.6" /><circle cx="17" cy="19" r="1.6" /></svg>
          <span id="cart-label">Cart (0 / 13)</span><span id="cart-total" className="cart-total" />
          <svg className="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      <div className="prompts">
        <span className="prompt"><svg className="ico mouse" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="7" fill="#fff6df" /><path d="M12 2v8H5" fill="none" stroke="#7a5638" strokeWidth="1.6" /></svg>Add to Cart</span>
        <button className="prompt checkout" id="checkout-button">Checkout</button>
      </div>
    </footer>}
    {children}
  </div>
})
