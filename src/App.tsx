import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { GrocerScene, type Movement, type ReturnedItem } from './GrocerScene'
import { grocerCatalog, type Ingredient } from './grocerCatalog'
import { useGrocerStore } from './store'

function playSound(kind: 'pop' | 'checkout') {
  try {
    const context = new AudioContext()
    const notes = kind === 'pop' ? [580] : [740, 988, 1318]
    notes.forEach((frequency, index) => {
      const start = context.currentTime + index * 0.09
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = kind === 'pop' ? 'sine' : 'triangle'
      oscillator.frequency.setValueAtTime(frequency, start)
      if (kind === 'pop') oscillator.frequency.exponentialRampToValueAtTime(260, start + 0.1)
      gain.gain.setValueAtTime(0.07, start)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.2)
      if (index === notes.length - 1) oscillator.onended = () => { void context.close() }
    })
  } catch (error) {
    console.warn('Unable to play grocer sound:', error)
  }
}

export function App() {
  const { cart, coins, addToCart, removeFromCart, checkout } = useGrocerStore()
  const [selected, setSelected] = useState<string | null>(null)
  const [drawer, setDrawer] = useState(false)
  const [message, setMessage] = useState('Choose something lovely for your pantry.')
  const [checkoutAnimation, setCheckoutAnimation] = useState(0)
  const [returnedItem, setReturnedItem] = useState<ReturnedItem | null>(null)
  const [nearExit, setNearExit] = useState(false)
  const [referenceShell, setReferenceShell] = useState(true)
  const returnSequence = useRef(0)
  const [displayCoins, setDisplayCoins] = useState(coins)
  const displayedCoins = useRef(coins)
  const [spent, setSpent] = useState(0)
  const movement = useRef<Movement>({ up: false, down: false, left: false, right: false })
  const total = cart.reduce((sum, item) => sum + item.price, 0)
  const add = useCallback((item: Ingredient) => {
    const result = addToCart(item)
    if (!result.ok) { setMessage(result.message); return false }
    setMessage(`${item.name} added to your cart.`)
    playSound('pop')
    return true
  }, [addToCart])
  const doCheckout = useCallback(() => {
    const result = checkout()
    if (!result.ok) { setMessage(result.message); return }
    setSpent(total)
    setCheckoutAnimation(value => value + 1)
    setMessage('Thank you! Your ingredients are safely in your pantry.')
    playSound('checkout')
  }, [checkout, total])
  useEffect(() => {
    const from = displayedCoins.current
    if (from === coins) return
    let frame = 0
    let start: number | null = null
    const animate = (now: number) => {
      start ??= now
      const progress = Math.min((now - start) / 800, 1)
      const value = Math.round(from + (coins - from) * progress)
      displayedCoins.current = value
      setDisplayCoins(value)
      if (progress < 1) frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [coins])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'e' && !event.repeat && !(event.target instanceof HTMLInputElement)) doCheckout()
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(event.key.toLowerCase())) {
        setReferenceShell(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [doCheckout])

  const selectedItem = grocerCatalog.find(item => item.id === selected)
  const moveStart = (direction: keyof Movement) => (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    movement.current[direction] = true
  }
  const moveEnd = (direction: keyof Movement) => () => { movement.current[direction] = false }
  const reachCounter = useCallback(() => {
    setDrawer(true)
    setMessage('You reached the counter. Review your cart when you’re ready.')
  }, [])
  const returnItem = (index: number) => {
    const item = cart[index]
    const ingredient = item && grocerCatalog.find(entry => entry.id === item.id)
    if (!ingredient) {
      setMessage('This item could not be returned to a shelf.')
      return
    }
    removeFromCart(index)
    setReturnedItem({ ingredient, index, sequence: returnSequence.current++ })
    setMessage(`${ingredient.name} returned to the shelf.`)
  }
  return <main className="app">
    <div className="scene">
      {referenceShell ? null : <GrocerScene onAdd={add} selected={selected} onSelect={setSelected} checkoutAnimation={checkoutAnimation} movement={movement} returnedItem={returnedItem} onReachCounter={reachCounter} onNearExit={setNearExit} onReturn={returnItem} />}
    </div>
    {referenceShell && <button className="reference-shell" aria-label="Enter the interactive 3D grocery shop" onClick={() => setReferenceShell(false)}>
      <img src="/assets/reference/grocer-shell.webp" alt="Cozy Matcha grocery store reference view" />
      <span>Enter 3D shop</span>
    </button>}
    <div className="topbar">
      <div className="title-pill"><span>🛒</span> Shop for Ingredients</div>
      <a className={`leave-button${nearExit ? ' leave-button-near' : ''}`} href="/park">← Leave shop</a>
      <div className="coin-pill"><span>✦</span> {displayCoins}{checkoutAnimation > 0 && <b key={checkoutAnimation} className="coin-spent">−{spent}</b>}</div>
    </div>
    {message !== 'Choose something lovely for your pantry.' && <div className="notice" role="status">{message}</div>}
    <div className="bottom-bar">
      <div className="cart-area">
        {drawer && <div className="cart-drawer">
          <div className="drawer-heading"><strong>Your basket</strong><span>✦ {total}</span></div>
          {cart.length === 0 ? <p>Your cart is waiting for something good.</p> : <ul>{cart.map((item, index) => <li key={`${item.id}-${index}`}><button className="cart-row" aria-label={`Return ${item.name} to shelf`} onClick={() => returnItem(index)}><span>{item.icon} {item.name}</span><span>✦ {item.price} <b aria-hidden="true">×</b></span></button></li>)}</ul>}
        </div>}
        <button className="cart-button" onClick={() => setDrawer(!drawer)} aria-expanded={drawer}>🛒 &nbsp; Cart ({cart.length} / 13) <span>{drawer ? '⌄' : '⌃'}</span></button>
      </div>
      <div className="controls">
        <button className="add-cart-button" onClick={() => selectedItem ? add(selectedItem) : setMessage('Choose an ingredient first.')} aria-label="Add selected ingredient to cart">
          <img className="desktop-add-icon" src="/assets/ui/add-to-cart.svg" alt="" />
          <img className="mobile-tap-icon" src="/assets/ui/tap-to-cart.svg" alt="" />
          <span className="desktop-add-label">Add to Cart</span>
          <span className="mobile-add-label">Tap to Add</span>
        </button>
        <button onClick={doCheckout}><kbd>E</kbd> Checkout</button>
      </div>
    </div>
    <div className="dpad" aria-label="Movement controls">
      {(['up', 'left', 'down', 'right'] as const).map(direction => <button key={direction} className={`dpad-${direction}`} aria-label={`${direction === 'left' || direction === 'right' ? 'Turn' : 'Move'} ${direction}`} onPointerDown={moveStart(direction)} onPointerUp={moveEnd(direction)} onPointerCancel={moveEnd(direction)} onLostPointerCapture={moveEnd(direction)}>{direction === 'up' ? '▲' : direction === 'down' ? '▼' : direction === 'left' ? '◀' : '▶'}</button>)}
    </div>
    <div className="movement-hint"><kbd>W</kbd> <kbd>S</kbd> move · <kbd>A</kbd> <kbd>D</kbd> turn · drag sideways to turn</div>
  </main>
}
