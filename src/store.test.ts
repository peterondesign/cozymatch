import { beforeEach, describe, expect, it } from 'vitest'
import { CART_WIDTH, RACK_CENTER, RACK_SIDE_OFFSET, RACK_SIDE_THICKNESS, cartItemPosition, grocerCatalog } from './grocerCatalog'
import { SHELF_CAPACITY, useGrocerStore } from './store'

beforeEach(() => useGrocerStore.setState({
  coins: 500, cart: [], pantry: {},
  stock: Object.fromEntries(grocerCatalog.map(item => [item.id, SHELF_CAPACITY])),
}))

describe('grocer cart', () => {
  it('gives each of the 13 cart items a distinct basket position', () => {
    const positions = Array.from({ length: 13 }, (_, index) => cartItemPosition(index).join(','))
    expect(new Set(positions).size).toBe(13)
  })

  it('keeps at least one and a half cart widths between the rack rails', () => {
    const gap = 2 * (RACK_CENTER - RACK_SIDE_OFFSET - RACK_SIDE_THICKNESS / 2)
    expect(gap).toBeGreaterThanOrEqual(CART_WIDTH * 1.5)
  })
  it('limits the cart to 13 items and checks the whole cart against the budget', () => {
    const store = useGrocerStore.getState()
    for (const item of grocerCatalog) expect(store.addToCart(item).ok).toBe(true)
    expect(store.addToCart(grocerCatalog[0]).ok).toBe(false)
    useGrocerStore.setState({ coins: grocerCatalog[0].price * 2 - 1, cart: [], stock: { matcha: SHELF_CAPACITY } })
    expect(store.addToCart(grocerCatalog[0]).ok).toBe(true)
    expect(store.addToCart(grocerCatalog[0]).ok).toBe(false)
  })

  it('charges once, merges quantities, and clears the cart on checkout', () => {
    const store = useGrocerStore.getState()
    store.addToCart(grocerCatalog[0])
    store.addToCart(grocerCatalog[0])
    useGrocerStore.setState({ pantry: { matcha: 2 } })
    expect(store.checkout().ok).toBe(true)
    expect(useGrocerStore.getState()).toMatchObject({ coins: 500 - grocerCatalog[0].price * 2, cart: [], pantry: { matcha: 4 } })
    expect(store.checkout().ok).toBe(false)
  })

  it('synchronizes the visible scene cart before checkout', () => {
    const store = useGrocerStore.getState()
    store.replaceCart([grocerCatalog[0], grocerCatalog[2]])
    expect(store.checkout().ok).toBe(true)
    const state = useGrocerStore.getState()
    expect(state).toMatchObject({
      coins: 500 - grocerCatalog[0].price - grocerCatalog[2].price,
      cart: [],
    })
    expect(state.pantry[grocerCatalog[0].id]).toBe(1)
    expect(state.pantry[grocerCatalog[2].id]).toBe(1)
  })

  it('does not charge or alter inventory if funds are insufficient at checkout', () => {
    const store = useGrocerStore.getState()
    store.addToCart(grocerCatalog[0])
    useGrocerStore.setState({ coins: 1 })
    expect(store.checkout().ok).toBe(false)
    expect(useGrocerStore.getState()).toMatchObject({ coins: 1, pantry: {}, cart: [expect.objectContaining({ id: 'matcha' })] })
  })

  it('maintains at least 5 shelf units independently of pantry, removes 1 per pick, and restores returned items', () => {
    expect(SHELF_CAPACITY).toBeGreaterThanOrEqual(5)
    const store = useGrocerStore.getState()
    useGrocerStore.setState({ pantry: { matcha: 99 } })
    expect(useGrocerStore.getState().stock.matcha).toBe(SHELF_CAPACITY)
    expect(store.addToCart(grocerCatalog[0]).ok).toBe(true)
    expect(useGrocerStore.getState().stock.matcha).toBe(SHELF_CAPACITY - 1)
    expect(useGrocerStore.getState().pantry.matcha).toBe(99)
    for (let i = 1; i < SHELF_CAPACITY; i++) expect(store.addToCart(grocerCatalog[0]).ok).toBe(true)
    expect(useGrocerStore.getState().stock.matcha).toBe(0)
    expect(store.addToCart(grocerCatalog[0])).toEqual({ ok: false, message: 'Matcha Powder is sold out.' })
    store.removeFromCart(0)
    expect(useGrocerStore.getState().stock.matcha).toBe(1)
    const coins = useGrocerStore.getState().coins
    expect(store.checkout().ok).toBe(false)
    expect(useGrocerStore.getState()).toMatchObject({ coins, pantry: { matcha: 99 } })
    while (useGrocerStore.getState().cart.length > 1) store.removeFromCart(0)
    expect(store.checkout().ok).toBe(true)
    expect(useGrocerStore.getState().stock.matcha).toBe(SHELF_CAPACITY - 1)
    expect(useGrocerStore.getState().pantry.matcha).toBe(100)
    expect(store.addToPantry('matcha', 1).ok).toBe(false)
  })

  it('restocks shelves on re-entry without changing the saved cart, coins or pantry', () => {
    const store = useGrocerStore.getState()
    store.addToCart(grocerCatalog[0])
    store.checkout()
    store.addToCart(grocerCatalog[0])
    expect(useGrocerStore.getState().stock.matcha).toBe(SHELF_CAPACITY - 2)
    store.restockShelves()
    expect(useGrocerStore.getState()).toMatchObject({
      coins: 500 - grocerCatalog[0].price,
      pantry: { matcha: 1 },
      cart: [expect.objectContaining({ id: 'matcha' })],
      stock: { matcha: SHELF_CAPACITY },
    })
    store.removeFromCart(0)
    expect(useGrocerStore.getState().stock.matcha).toBe(SHELF_CAPACITY)
  })
})
