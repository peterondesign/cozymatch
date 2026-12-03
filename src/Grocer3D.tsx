import { useEffect } from 'react'

const shell = `
  <header class="shop-hud">
    <div class="coin-pill"><span class="coin"></span><b id="coins">500</b></div>
  </header>
  <section id="loading" role="status">Building the store from code…</section>
  <div id="toast" role="status"></div>
  <div id="fade"></div>
  <button id="night-toggle" class="dev-pill" hidden>☾ Night</button>
  <button id="leave-button" class="leave gold" hidden>
    <svg class="ico" viewBox="0 0 24 24"><path d="M5 20V5l8-2v17M13 20h6M10 12h.01" fill="none" stroke="#5b3d27" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    Leave Shop
  </button>
  <div id="confirm" class="modal" hidden>
    <div class="card" role="dialog" aria-labelledby="confirm-title">
      <h3 id="confirm-title">Confirm checkout</h3>
      <p id="confirm-text"></p>
      <div class="row">
        <button id="confirm-cancel" class="btn">Keep shopping</button>
        <button id="confirm-ok" class="btn gold">Pay now</button>
      </div>
    </div>
  </div>
  <div class="dpad" aria-label="Move">
    <button data-dir="fwd" aria-label="Forward">▲</button>
    <button data-dir="left" aria-label="Turn left">◀</button>
    <button data-dir="back" aria-label="Back">▼</button>
    <button data-dir="right" aria-label="Turn right">▶</button>
  </div>
  <footer class="shop-footer">
    <div class="cart-wrap">
      <ul id="cart-list" hidden></ul>
      <button id="cart-button" class="cart-pill" aria-expanded="false">
        <svg class="ico" viewBox="0 0 24 24"><path d="M2 3h3l2.4 11h11l2-8H6.2" fill="none" stroke="#5b3d27" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9" cy="19" r="1.6" fill="#5b3d27"/><circle cx="17" cy="19" r="1.6" fill="#5b3d27"/></svg>
        <span id="cart-label">Cart (0 / 13)</span>
        <span id="cart-total" class="cart-total"></span>
        <svg class="chev" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6" fill="none" stroke="#5b3d27" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
    <div class="prompts">
      <span class="prompt"><svg class="ico mouse" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="7" fill="#fff6df"/><path d="M12 2v8H5" fill="none" stroke="#7a5638" stroke-width="1.6"/></svg>Add to Cart</span>
      <button class="prompt checkout" id="checkout-button">Checkout</button>
    </div>
  </footer>
`

export function Grocer3D() {
  useEffect(() => {
    void import('./grocer3d/main').catch(error => {
      console.error('Unable to open the grocer:', error)
      window.dispatchEvent(new Event('cozy-scene-error'))
    })
  }, [])

  return <div id="app" dangerouslySetInnerHTML={{ __html: shell }} />
}
