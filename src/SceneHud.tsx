import { memo, useRef, type ReactNode, type RefObject } from 'react'
import { DPad, emptyMovement, type Movement } from './Hud'
import { GameHudBar } from './game/GameHudBar'
import { UiButton } from './visual-system/ui/Button'
import './sceneHud.css'

type Props = {
  scene: 'grocer' | 'park'
  coins?: number
  movement?: RefObject<Movement>
  notice?: string | null
  children?: ReactNode
}

export const SceneHud = memo(function SceneHud({ scene, movement, notice, children }: Props) {
  const localMovement = useRef(emptyMovement())
  const grocer = scene === 'grocer'
  // The imperative grocer owns the contents of its stable coin and receipt hosts.
  return <div className="scene-hud" data-scene={scene}>
    <header className="shop-hud">
      <GameHudBar grocerManaged={grocer} showExitToPark={grocer} />
    </header>
    {notice && <div className="notice" role="status">{notice}</div>}
    <DPad movement={movement ?? localMovement} horizontalVerb={grocer ? 'Turn' : 'Move'} diagonals={!grocer} />
    {grocer && <footer className="shop-footer">
      <div className="cart-wrap">
        <ul id="cart-list" hidden />
        <UiButton id="cart-button" variant="tertiary" className="cart-pill" aria-expanded="false">
          <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h3l2.4 11h11l2-8H6.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="9" cy="19" r="1.6" /><circle cx="17" cy="19" r="1.6" /></svg>
          <span id="cart-label">Cart (0 / 13)</span><span id="cart-total" className="cart-total" />
          <svg className="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </UiButton>
      </div>
      <div className="prompts">
        <span className="prompt"><svg className="ico mouse" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="7" fill="#fff6df" /><path d="M12 2v8H5" fill="none" stroke="#7a5638" strokeWidth="1.6" /></svg>Add to Cart</span>
        <UiButton variant="primary" className="prompt checkout" id="checkout-button">Checkout</UiButton>
      </div>
    </footer>}
    {children}
  </div>
})
