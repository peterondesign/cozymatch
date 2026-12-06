import type { GardenPlantDef } from './gardenCatalog'

export const HOUR_MS = 60 * 60 * 1000

/** Balancing knobs. Change here rather than in the UI. */
export const GARDEN_RULES = {
  growthStep: 0.5,
  maxGrowth: 100,
  maintenanceReward: 5,
  maintenanceIntervalMs: 2 * HOUR_MS,
  /** Time after a maintenance window opens before it counts as missed. */
  missGraceMs: 2 * HOUR_MS,
  /** Growth lost once per missed window. Missing maintenance reduces growth; it does not reset it or pause it. */
  missedPenalty: 2.5,
  adReward: 25,
  adsPerPlantPerDay: 3,
  historyLimit: 12,
  /**
   * Plants also grow on their own: +0.5% every 10 minutes. Left entirely alone a crop ripens in
   * about 33 hours, so the garden keeps going between sessions, while caring for it every window
   * (+5% each) and the daily ads bring a harvest within a day, which keeps tending worthwhile.
   */
  passiveGrowth: 0.5,
  passiveIntervalMs: 10 * 60 * 1000,
} as const

export type PlantStatus = 'due' | 'waiting' | 'missed' | 'ready' | 'harvested'

export type Activity = { text: string; tone: 'good' | 'bad' | 'neutral'; at: number }

export type PlantProgress = {
  growth: number
  /** When the next maintenance window opens. */
  dueAt: number
  /** The dueAt whose missed penalty has already been applied. */
  penalizedDueAt: number | null
  harvested: boolean
  adDay: string
  adsWatched: number
  history: Activity[]
  /** Up to when passive growth has been counted */
  grownAt?: number
}

export type ActionOutcome = { ok: boolean; plant: PlantProgress; reason?: string; quantity?: number }

const dayKey = (now: number) => new Date(now).toDateString()

export function roundGrowth(value: number) {
  const { growthStep, maxGrowth } = GARDEN_RULES
  return Math.min(maxGrowth, Math.max(0, Math.round(value / growthStep) * growthStep))
}

export function createPlantProgress(now: number): PlantProgress {
  return { growth: 0, dueAt: now, penalizedDueAt: null, harvested: false, adDay: dayKey(now), adsWatched: 0, history: [], grownAt: now }
}

export function getPlantStatus(plant: PlantProgress, now: number): PlantStatus {
  if (plant.harvested) return 'harvested'
  if (plant.growth >= GARDEN_RULES.maxGrowth) return 'ready'
  if (now < plant.dueAt) return 'waiting'
  if (now >= plant.dueAt + GARDEN_RULES.missGraceMs) return 'missed'
  return 'due'
}

const withActivity = (plant: PlantProgress, activity: Activity): PlantProgress =>
  ({ ...plant, history: [activity, ...plant.history].slice(0, GARDEN_RULES.historyLimit) })

const fail = (plant: PlantProgress, reason: string): ActionOutcome => ({ ok: false, plant, reason })

/** Growth that accrued on its own since it was last counted; nothing accrues once ripe or picked */
function applyPassiveGrowth(plant: PlantProgress, now: number): PlantProgress {
  if (plant.grownAt === undefined) return { ...plant, grownAt: now }
  if (plant.harvested || plant.growth >= GARDEN_RULES.maxGrowth) return plant
  const { passiveGrowth, passiveIntervalMs } = GARDEN_RULES
  const steps = Math.floor((now - plant.grownAt) / passiveIntervalMs)
  if (steps <= 0) return plant
  return { ...plant, growth: roundGrowth(plant.growth + steps * passiveGrowth), grownAt: plant.grownAt + steps * passiveIntervalMs }
}

/** Applies passive growth, the new-day ad reset and the one-time missed penalty. Call before every read or action. */
export function syncPlant(def: GardenPlantDef, plant: PlantProgress, now: number): PlantProgress {
  let next = applyPassiveGrowth(plant, now)
  next = next.adDay === dayKey(now) ? next : { ...next, adDay: dayKey(now), adsWatched: 0 }
  if (getPlantStatus(next, now) === 'missed' && next.penalizedDueAt !== next.dueAt) {
    const { missedPenalty } = GARDEN_RULES
    next = withActivity(
      { ...next, growth: roundGrowth(next.growth - missedPenalty), penalizedDueAt: next.dueAt },
      { text: `Missed ${def.missed}. -${missedPenalty}% growth.`, tone: 'bad', at: now },
    )
  }
  return next
}

export function performMaintenance(def: GardenPlantDef, plant: PlantProgress, actionId: string, now: number): ActionOutcome {
  const synced = syncPlant(def, plant, now)
  const status = getPlantStatus(synced, now)
  if (status !== 'due' && status !== 'missed') return fail(synced, 'Nothing needs tending right now.')
  const action = def.maintenance.find(entry => entry.id === actionId)
  if (!action) return fail(synced, 'Unknown maintenance action.')
  const { maintenanceReward, maintenanceIntervalMs } = GARDEN_RULES
  const next = withActivity(
    { ...synced, growth: roundGrowth(synced.growth + maintenanceReward), dueAt: now + maintenanceIntervalMs },
    { text: `${action.done}. +${maintenanceReward}% growth.`, tone: 'good', at: now },
  )
  return { ok: true, plant: next }
}

export function watchAd(def: GardenPlantDef, plant: PlantProgress, now: number): ActionOutcome {
  const synced = syncPlant(def, plant, now)
  const status = getPlantStatus(synced, now)
  if (status === 'ready' || status === 'harvested') return fail(synced, 'This plant is already fully grown.')
  if (synced.adsWatched >= GARDEN_RULES.adsPerPlantPerDay) return fail(synced, 'Garden ad limit reached for today.')
  const next = withActivity(
    { ...synced, growth: roundGrowth(synced.growth + GARDEN_RULES.adReward), adsWatched: synced.adsWatched + 1 },
    { text: `Growth boosted by +${GARDEN_RULES.adReward}%.`, tone: 'good', at: now },
  )
  return { ok: true, plant: next }
}

export function harvestPlant(def: GardenPlantDef, plant: PlantProgress, now: number): ActionOutcome {
  const synced = syncPlant(def, plant, now)
  if (getPlantStatus(synced, now) !== 'ready') return fail(synced, 'Not ready for harvesting yet.')
  const next = withActivity(
    { ...synced, harvested: true },
    { text: `Harvested +${def.harvestYield} ${def.rewardName}.`, tone: 'good', at: now },
  )
  return { ok: true, plant: next, quantity: def.harvestYield }
}

export function growAgain(def: GardenPlantDef, plant: PlantProgress, now: number): ActionOutcome {
  const synced = syncPlant(def, plant, now)
  if (getPlantStatus(synced, now) !== 'harvested') return fail(synced, 'Harvest the plant before growing it again.')
  const next = withActivity(
    { ...synced, growth: 0, harvested: false, dueAt: now, penalizedDueAt: null, grownAt: now },
    { text: 'Growing again. Maintenance restarted.', tone: 'neutral', at: now },
  )
  return { ok: true, plant: next }
}

export function formatGrowth(value: number) {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1)
}

/** HH:MM:SS for the primary button countdown. */
export function formatCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`
}

/** Human-readable remaining time for supporting copy, e.g. "1h 59m". */
export function formatRemaining(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60000))
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`
}
