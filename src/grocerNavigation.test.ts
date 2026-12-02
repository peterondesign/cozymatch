import { describe, expect, it } from 'vitest'
import { canPlaceCart, COUNTER_STOP_Z, ENTRANCE_STOP_Z, nearCheckout, nearExit } from './grocerNavigation'

describe('shop navigation', () => {
  it('keeps the counter and rear wall outside the cart path', () => {
    expect(canPlaceCart(0, COUNTER_STOP_Z, 0)).toBe(true)
    expect(canPlaceCart(0, -3.6, 0)).toBe(true)
    expect(canPlaceCart(0, -4.1, 0)).toBe(false)
    expect(canPlaceCart(0, COUNTER_STOP_Z - 0.01, 0)).toBe(false)
    expect(canPlaceCart(0, ENTRANCE_STOP_Z + 0.01, 0)).toBe(false)
    expect(nearCheckout(0, COUNTER_STOP_Z)).toBe(true)
    expect(nearCheckout(6, COUNTER_STOP_Z)).toBe(false)
  })

  it('allows the center aisle but prevents the cart entering racks', () => {
    expect(canPlaceCart(0, 3, 0)).toBe(true)
    expect(canPlaceCart(0.8, 3, 0)).toBe(true)
    expect(canPlaceCart(5, 0, 0)).toBe(true)
    expect(canPlaceCart(2.5, 3, 0)).toBe(false)
    expect(canPlaceCart(0, 3, Math.PI / 2)).toBe(false)
    expect(canPlaceCart(8, 9, 0)).toBe(false)
    expect(canPlaceCart(8.7, 7, 0)).toBe(false)
  })

  it('highlights the exit only near the rear door', () => {
    expect(nearExit(0, 11)).toBe(true)
    expect(nearExit(3, 11)).toBe(false)
    expect(nearExit(0, 9)).toBe(false)
  })
})
