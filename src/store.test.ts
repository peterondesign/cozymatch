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
    useGrocerStore.setState({ coins: 40, cart: [], stock: { matcha: 2 } })
    expect(store.addToCart(grocerCatalog[0]).ok).toBe(true)
    expect(store.addToCart(grocerCatalog[0]).ok).toBe(false)
  })

  it('charges once, merges quantities, and clears the cart on checkout', () => {
    const store = useGrocerStore.getState()
    store.addToCart(grocerCatalog[0])
    store.addToCart(grocerCatalog[0])
    useGrocerStore.setState({ pantry: { matcha: 2 } })
    expect(store.checkout().ok).toBe(true)
    expect(useGrocerStore.getState()).toMatchObject({ coins: 430, cart: [], pantry: { matcha: 4 } })
    expect(store.checkout().ok).toBe(false)
  })

  it('does not charge or alter inventory if funds are insufficient at checkout', () => {
    const store = useGrocerStore.getState()
    store.addToCart(grocerCatalog[0])
    useGrocerStore.setState({ coins: 1 })
    expect(store.checkout().ok).toBe(false)
    expect(useGrocerStore.getState()).toMatchObject({ coins: 1, pantry: {}, cart: [expect.objectContaining({ id: 'matcha' })] })
  })

  it('depletes two shelf layers, restores a returned item, and keeps purchases depleted', () => {
    const store = useGrocerStore.getState()
    expect(store.addToCart(grocerCatalog[0]).ok).toBe(true)
    expect(store.addToCart(grocerCatalog[0]).ok).toBe(true)
    expect(useGrocerStore.getState().stock.matcha).toBe(0)
    expect(store.addToCart(grocerCatalog[0])).toEqual({ ok: false, message: 'Matcha Powder is sold out.' })
    store.removeFromCart(0)
    expect(useGrocerStore.getState().stock.matcha).toBe(1)
    expect(store.checkout().ok).toBe(true)
    expect(useGrocerStore.getState().stock.matcha).toBe(1)
    expect(store.addToCart(grocerCatalog[0]).ok).toBe(true)
    expect(useGrocerStore.getState().stock.matcha).toBe(0)
  })

  it('restocks shelves without changing the saved cart, coins or pantry', () => {
    const store = useGrocerStore.getState()
    store.addToCart(grocerCatalog[0])
    store.checkout()
    store.addToCart(grocerCatalog[0])
    expect(useGrocerStore.getState().stock.matcha).toBe(0)
    store.restockShelves()
    expect(useGrocerStore.getState()).toMatchObject({
      coins: 465,
      pantry: { matcha: 1 },
      cart: [expect.objectContaining({ id: 'matcha' })],
      stock: { matcha: 2 },
    })
    store.removeFromCart(0)
    expect(useGrocerStore.getState().stock.matcha).toBe(SHELF_CAPACITY)
  })
})
