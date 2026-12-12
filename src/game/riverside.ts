import type { Recipe } from '../cafe/recipes'

export const CLEAN_AFTER = 10
export const MARKET_STOCK = 8
export const DELIVERY_FEE = 75
export const marketPrice = (price: number) => Math.max(1, Math.ceil(price / 2))
export const marketOpen = (minutes: number) => minutes >= 480 && minutes < 1080
export const marketDay = (total: number) => Math.floor(total / 1440)

export type DeliveryDest = 'swings' | 'market' | 'windmill' | 'waterfall'

const DELIVERY_ROTATION: readonly { dest: DeliveryDest; customer: string }[] = [
  { dest: 'market', customer: 'Hana' },
  { dest: 'swings', customer: 'Sora' },
  { dest: 'windmill', customer: 'Ren' },
  { dest: 'waterfall', customer: 'Yuki' },
]

export function pickDeliveryStop(ticketNumber: number): { dest: DeliveryDest; customer: string } {
  return DELIVERY_ROTATION[(Math.max(1, ticketNumber) - 1) % DELIVERY_ROTATION.length]
}

export type Riverside = {
  served: number
  cleaned: number
  harvest: string | null
  day: number
  sold: Record<string, number>
  ticket: {
    number: number
    recipe: string
    stage: 'accepted' | 'packed' | 'paid' | 'cancelled'
    dest?: DeliveryDest
    customer?: string
  } | null
}

export function newRiverside(): Riverside {
  return { served: 0, cleaned: 0, harvest: null, day: 0, sold: {}, ticket: null }
}

export function hasNewerTransactions(world: Riverside | undefined, other: Riverside | undefined) {
  if (!world) return false
  const previous = other ?? newRiverside()
  return world.served > previous.served ||
    (world.ticket?.stage === 'paid' && world.ticket.number >= (previous.ticket?.number ?? 0) &&
      (previous.ticket?.stage !== 'paid' || world.ticket.number > previous.ticket.number)) ||
    world.day > previous.day ||
    (world.day === previous.day && Object.entries(world.sold).some(([id, count]) => count > (previous.sold[id] ?? 0)))
}

export function mergeRiverside(base: Riverside | undefined, other: Riverside | undefined): Riverside {
  if (!base || !other) return base ?? other ?? newRiverside()
  const a = base.ticket
  const b = other.ticket
  const stage = { accepted: 0, packed: 1, cancelled: 2, paid: 3 }
  const ticket = !a || (b && (b.number > a.number ||
    (b.number === a.number && stage[b.stage] > stage[a.stage]))) ? b : a
  const latest = base.day >= other.day ? base : other
  const sold = { ...latest.sold }
  if (base.day === other.day) {
    for (const [id, count] of Object.entries(other.sold)) sold[id] = Math.max(sold[id] ?? 0, count)
  }
  return {
    ...base, ticket, day: latest.day, sold,
    served: Math.max(base.served, other.served),
    cleaned: Math.max(base.cleaned, other.cleaned),
  }
}

export function nextRecipe(recipes: Recipe[], index: number, level: number, world: Riverside, pro: boolean) {
  const ticket = world.ticket
  if (pro && ticket?.stage === 'accepted') {
    const delivery = recipes.find(r => r.id === ticket.recipe)
    if (delivery) return delivery
  }
  const harvest = world.harvest
  const garden = (level === 12 || level === 15) && harvest
    ? recipes.filter(r => r.steps.some(step => step.ingredientId === harvest)) : []
  const choices = garden.length ? garden : level === 11 || level === 15
    ? recipes.filter(r => r.steps.some(step => step.fruit)) : recipes
  return choices[index % choices.length]
}

// Migrate the former final two levels without replaying rewards for completed milestones.
export function migrateJourney(level: number, completed: number[], progress: Record<string, number>) {
  const objectiveProgress = { ...progress }
  if (completed.includes(11)) {
    objectiveProgress.L11_fruit = 2
    objectiveProgress.L11_slice = 1
  } else if (progress.L11_excellent_12 || progress.L11_upgrade_4 || progress.L11_earn_3500) {
    objectiveProgress.L11_fruit = Math.max(1, progress.L11_fruit ?? 0)
  }
  if (completed.includes(12)) {
    objectiveProgress.L12_water = objectiveProgress.L12_grow = objectiveProgress.L12_fresh = 1
  } else if (progress.L12_excellent_25 || progress.L12_upgrade_5 || progress.L12_earn_12000) {
    objectiveProgress.L12_water = 1
  }
  return { currentLevel: Math.max(level, completed.includes(12) ? 13 : completed.includes(11) ? 12 : 1), objectiveProgress }
}
