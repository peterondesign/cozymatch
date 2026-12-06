import { LEVELS, getLevel, type LevelDef, type ObjectiveDef, type ObjectiveKind } from '../../levels/levelCatalog'

export type UnifiedProgressionEvent =
  | 'serve_customer'
  | 'excellent_order'
  | 'earn_gold'
  | 'visit_garden'
  | 'maintain_garden'
  | 'harvest_garden'
  | 'visit_grocer'
  | 'purchase_items'
  | 'recruit_park'

export type UnifiedLevel = LevelDef
export type UnifiedObjective = ObjectiveDef
export type UnifiedObjectiveKind = ObjectiveKind

export const UNIFIED_LEVELS: readonly UnifiedLevel[] = LEVELS

export function getUnifiedLevel(levelId: number): UnifiedLevel {
  return getLevel(levelId)
}

export function mapLegacyEventToUnifiedKinds(event: UnifiedProgressionEvent): UnifiedObjectiveKind[] {
  switch (event) {
    case 'serve_customer': return ['serve']
    case 'excellent_order': return ['perfectServe']
    case 'earn_gold': return ['earnGold']
    case 'harvest_garden': return ['harvest']
    case 'visit_garden': return []
    case 'maintain_garden': return []
    case 'visit_grocer': return ['visitGrocer']
    case 'purchase_items': return ['buyGrocer']
    case 'recruit_park': return ['recruitPark']
  }
}
