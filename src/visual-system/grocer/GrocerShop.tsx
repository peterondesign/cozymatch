import { useEffect } from 'react'
import { SceneHud } from '../../SceneHud'
import { UiButton } from '../ui/Button'

/**
 * The first-person grocery store: push the cart between the produce crates, add ingredients and
 * check out at the counter. The scene itself is built imperatively in `./shop`.
 */
export function GrocerShop() {
  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined
    void import('./shop/main')
      .then(({ mountGrocerShop }) => {
        if (!cancelled) cleanup = mountGrocerShop()
      })
      .catch(error => {
        console.error('Unable to open the grocer:', error)
        window.dispatchEvent(new Event('cozy-scene-error'))
      })
    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [])

  return <div id="app">
    <section id="loading" role="status">Building the store from code…</section>
    <div id="toast" role="status" />
    <div id="fade" />
    <UiButton id="leave-button" variant="secondary" className="leave gold" hidden>
      <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V5l8-2v17M13 20h6M10 12h.01" fill="none" stroke="#5b3d27" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      Leave Shop
    </UiButton>
    <div id="confirm" className="modal" hidden>
      <div className="card" role="dialog" aria-labelledby="confirm-title">
        <h3 id="confirm-title">Confirm checkout</h3>
        <p id="confirm-text" />
        <div className="row">
          <UiButton id="confirm-cancel" variant="secondary" className="btn">Keep shopping</UiButton>
          <UiButton id="confirm-ok" variant="primary" className="btn gold">Pay now</UiButton>
        </div>
      </div>
    </div>
    <SceneHud scene="grocer" />
    <div className="movement-hint"><kbd>WASD</kbd> Move · <kbd>E</kbd> Checkout · <kbd>C</kbd> Cart · <kbd>L</kbd> Leave</div>
  </div>
}
