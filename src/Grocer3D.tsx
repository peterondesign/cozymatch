import { useEffect } from 'react'
import { SceneHud } from './SceneHud'
import { SceneDevPanel } from './SceneDevPanel'
import { useProgressionStore } from './levels/progressionStore'

const shell = `
  <section id="loading" role="status">Building the store from code…</section>
  <div id="toast" role="status"></div>
  <div id="fade"></div>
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
`

export function Grocer3D() {
  useEffect(() => {
    useProgressionStore.getState().recordGrocerVisit()
    void import('./grocer3d/main').catch(error => {
      console.error('Unable to open the grocer:', error)
      window.dispatchEvent(new Event('cozy-scene-error'))
    })
  }, [])

  return <div id="app">
    <div dangerouslySetInnerHTML={{ __html: shell }} />
    <SceneHud scene="grocer" />
    <div className="movement-hint"><kbd>WASD</kbd> Move · <kbd>E</kbd> Checkout · <kbd>C</kbd> Cart · <kbd>L</kbd> Leave</div>
    <SceneDevPanel scene="grocer" />
  </div>
}
