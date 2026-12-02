import { describe, expect, it } from 'vitest'
import { canPlaceCart, COUNTER_STOP_Z, ENTRANCE_STOP_Z, nearCheckout, nearExit, PLAYER_MAX_X } from './grocerNavigation'

describe('shop navigation', () => {
  it('keeps the counter and rear wall outside the cart path', () => {
    expect(canPlaceCart(0, COUNTER_STOP_Z, 0)).toBe(true)
    expect(canPlaceCart(0, -1.4, 0)).toBe(true)
    expect(canPlaceCart(0, COUNTER_STOP_Z - 0.01, 0)).toBe(false)
    expect(canPlaceCart(0, ENTRANCE_STOP_Z + 0.01, 0)).toBe(false)
    expect(nearCheckout(0, COUNTER_STOP_Z)).toBe(true)
    expect(nearCheckout(6, COUNTER_STOP_Z)).toBe(false)
  })

  it('allows the center aisle but prevents the cart entering racks', () => {
    expect(canPlaceCart(0, 3, 0)).toBe(true)
    expect(canPlaceCart(0.8, 3, 0)).toBe(true)
    expect(canPlaceCart(0.8, 0, 0)).toBe(true)
    expect(canPlaceCart(PLAYER_MAX_X + 0.01, 0, 0)).toBe(false)
    expect(canPlaceCart(2.5, 3, 0)).toBe(false)
    expect(canPlaceCart(0, 3, Math.PI / 2)).toBe(false)
    expect(canPlaceCart(0, 3.7, 0)).toBe(true)
    expect(canPlaceCart(0, 3.9, 0)).toBe(false)
  })

  it('highlights the exit only near the rear door', () => {
    expect(nearExit(0, 3.6)).toBe(true)
    expect(nearExit(3, 3.6)).toBe(false)
    expect(nearExit(0, 2.9)).toBe(false)
  })
})
