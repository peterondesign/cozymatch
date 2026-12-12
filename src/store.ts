import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { grocerCatalog, type Ingredient } from './grocerCatalog'
import { STOCK_CAPACITY } from './game/gameData'

export type CartItem = Pick<Ingredient, 'id' | 'name' | 'price' | 'icon'>
type Result = { ok: true } | { ok: false; message: string }
/** Each grocery shelf maintains at least 5 units (6) independently of the player's pantry. */
export const SHELF_CAPACITY = 6
export const initialStock = () => Object.fromEntries(grocerCatalog.map(item => [item.id, SHELF_CAPACITY]))
/** Starter pantry so new players can prepare multiple drinks before their first supply run. */
export const initialPantry = (): Record<string, number> => ({
  matcha: 6,
  water: 8,
  milk: 6,
  ice: 6,
  tea: 6,
  honey: 5,
  strawberry: 5,
  sugar: 5,
  peach: 4,
  mango: 4,
  watermelon: 4,
  blueberry: 4,
  banana: 4,
})

type GrocerStore = {
  coins: number
  cart: CartItem[]
  pantry: Record<string, number>
  stock: Record<string, number>
  addToCart: (item: CartItem) => Result
  removeFromCart: (index: number) => void
  replaceCart: (items: CartItem[]) => void
  checkout: () => Result
  restockShelves: () => void
  addCoins: (amount: number) => void
  consumePantry: (ingredientId: string) => boolean
  addToPantry: (ingredientId: string, quantity: number, cost?: number) => Result
}

export const useGrocerStore = create<GrocerStore>()(persist((set, get) => ({
  coins: 500,
  cart: [],
  pantry: initialPantry(),
  stock: initialStock(),
  addToCart: (item) => {
    const { cart, coins, stock } = get()
    if (cart.length >= 13) return { ok: false, message: 'Your cart is full.' }
    if (!Object.hasOwn(stock, item.id) || stock[item.id] <= 0) return { ok: false, message: `${item.name} is sold out.` }
    if (cart.reduce((sum, entry) => sum + entry.price, 0) + item.price > coins) {
      return { ok: false, message: 'Not enough coins for your cart.' }
    }
    set({ cart: [...cart, item], stock: { ...stock, [item.id]: stock[item.id] - 1 } })
    return { ok: true }
  },
  removeFromCart: (index) => set((state) => {
    const item = state.cart[index]
    if (!item) return state
    return {
      cart: state.cart.filter((_, i) => i !== index),
      stock: { ...state.stock, [item.id]: Math.min(SHELF_CAPACITY, (state.stock[item.id] ?? 0) + 1) },
    }
  }),
  replaceCart: (items) => set({ cart: items.slice(0, 13) }),
  checkout: () => {
    const { cart, coins, pantry } = get()
    if (!cart.length) return { ok: false, message: 'Your cart is empty.' }
    const total = cart.reduce((sum, item) => sum + item.price, 0)
    if (total > coins) return { ok: false, message: 'Not enough coins to check out.' }
    const nextPantry = { ...pantry }
    for (const item of cart) {
      if ((nextPantry[item.id] ?? 0) >= STOCK_CAPACITY) return { ok: false, message: `Pantry full for ${item.name}. Remove some from the cart.` }
      nextPantry[item.id] = (nextPantry[item.id] ?? 0) + 1
    }
    set({ coins: coins - total, cart: [], pantry: nextPantry })
    return { ok: true }
  },
  restockShelves: () => set({ stock: initialStock() }),
  addCoins: (amount) => set((state) => ({ coins: Math.max(0, state.coins + Math.round(amount)) })),
  addToPantry: (ingredientId, quantity, cost = 0) => {
    const { pantry, coins } = get()
    if (!Number.isSafeInteger(cost) || cost < 0) return { ok: false, message: 'Invalid price.' }
    if (coins < cost) return { ok: false, message: 'Not enough gold.' }
    const next = (pantry[ingredientId] ?? 0) + quantity
    if (!Number.isInteger(quantity) || quantity <= 0 || next > STOCK_CAPACITY) {
      return { ok: false, message: `Make room in your pantry first (max ${STOCK_CAPACITY} each).` }
    }
    set({ coins: coins - cost, pantry: { ...pantry, [ingredientId]: next } })
    return { ok: true }
  },
  consumePantry: (ingredientId) => {
    const count = get().pantry[ingredientId] ?? 0
    if (count <= 0) return false
    set((state) => ({ pantry: { ...state.pantry, [ingredientId]: Math.max(0, (state.pantry[ingredientId] ?? 0) - 1) } }))
    return true
  },
}), {
  name: 'cozymatch-grocer',
  partialize: ({ coins, cart, pantry, stock }) => ({ coins, cart, pantry, stock }),
  merge: (persisted, current) => {
    const saved = persisted as Partial<GrocerStore> | undefined
    if (!saved) return current
    const stock = initialStock()
    if (saved.stock) {
      for (const item of grocerCatalog) {
        if (typeof saved.stock[item.id] === 'number') {
          stock[item.id] = Math.max(0, Math.min(SHELF_CAPACITY, saved.stock[item.id]))
        }
      }
    } else {
      for (const item of saved.cart ?? []) {
        if (Object.hasOwn(stock, item.id)) stock[item.id] = Math.max(0, stock[item.id] - 1)
      }
    }
    // Preserve saved pantry; if an untouched legacy save had an empty object and starting coins, seed starter stock
    const savedPantry = saved.pantry
    const hasAnyPantry = savedPantry && Object.keys(savedPantry).length > 0
    const pantry = hasAnyPantry ? savedPantry : (saved.coins === 500 && !(saved.cart?.length) ? initialPantry() : (savedPantry ?? {}))
    return { ...current, ...saved, pantry, stock }
  },
}))
