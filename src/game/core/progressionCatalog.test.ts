import { describe, expect, it } from 'vitest'
import { UNIFIED_LEVELS, getUnifiedLevel, mapLegacyEventToUnifiedKinds } from './progressionCatalog'

describe('unified progression catalog', () => {
  it('uses the 20-level authority catalog', () => {
    expect(UNIFIED_LEVELS).toHaveLength(20)
    expect(getUnifiedLevel(1).title).toBe('First Whisk')
    expect(getUnifiedLevel(18).grocerLocked).toBe(true)
  })

  it('maps legacy events into unified objective kinds', () => {
    expect(mapLegacyEventToUnifiedKinds('serve_customer')).toEqual(['serve'])
    expect(mapLegacyEventToUnifiedKinds('excellent_order')).toEqual(['perfectServe'])
    expect(mapLegacyEventToUnifiedKinds('purchase_items')).toEqual(['buyGrocer'])
  })
})
