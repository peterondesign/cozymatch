import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getInGameNowMs } from '../game/gameClock'
import { GARDEN_PLANTS, type GardenPlantDef, type GardenPlantId } from './gardenCatalog'
import {
  createPlantProgress, growAgain, harvestPlant, performMaintenance, syncPlant, watchAd,
  GARDEN_RULES, type ActionOutcome, type PlantProgress,
} from './gardenLogic'

export type GardenProgress = Record<GardenPlantId, PlantProgress>
export type GardenResult = { ok: boolean; reason?: string; quantity?: number }

type GardenStore = {
  clockOffsetMs: number
  plants: GardenProgress
  now: () => number
  /** Applies pending penalties and daily resets. Safe to call on every tick. */
  sync: () => void
  maintain: (id: GardenPlantId, actionId: string) => GardenResult
  watchAd: (id: GardenPlantId) => GardenResult
  harvest: (id: GardenPlantId) => GardenResult
  growAgain: (id: GardenPlantId) => GardenResult
  advanceClock: (ms: number) => void
  /** Dev simulation: opens the current window long enough ago that it counts as missed. */
  missWindow: (id: GardenPlantId) => void
  reset: () => void
}

const definitionOf = (id: GardenPlantId): GardenPlantDef => GARDEN_PLANTS.find(plant => plant.id === id)!

const freshPlants = (now: number): GardenProgress =>
  Object.fromEntries(GARDEN_PLANTS.map(plant => [plant.id, createPlantProgress(now)])) as GardenProgress

const toResult = (outcome: ActionOutcome): GardenResult => ({ ok: outcome.ok, reason: outcome.reason, quantity: outcome.quantity })

/** Migrates plants whose timestamps came from real Date.now() instead of the in-game clock. */
function normalizeLegacyPlant(plant: PlantProgress, now: number): PlantProgress {
  const MAX_DRIFT = 14 * 24 * 60 * 60 * 1000
  const history = plant.history.slice(0, GARDEN_RULES.historyLimit)
  const needsClockReset = Math.abs(plant.dueAt - now) > MAX_DRIFT
    || (plant.grownAt !== undefined && Math.abs(plant.grownAt - now) > MAX_DRIFT)
  if (!needsClockReset && history.length === plant.history.length) return plant
  if (!needsClockReset) return { ...plant, history }
  return {
    ...plant,
    dueAt: now,
    penalizedDueAt: null,
    grownAt: now,
    history,
  }
}

export const useGardenStore = create<GardenStore>()(persist((set, get) => {
  const clock = () => getInGameNowMs() + get().clockOffsetMs
  const run = (id: GardenPlantId, step: (now: number) => ActionOutcome): GardenResult => {
    const outcome = step(clock())
    set(state => ({ plants: { ...state.plants, [id]: outcome.plant } }))
    return toResult(outcome)
  }
  return {
    clockOffsetMs: 0,
    plants: freshPlants(getInGameNowMs()),
    now: clock,
    sync: () => {
      const { plants } = get()
      const now = clock()
      let changed = false
      const next = Object.fromEntries(GARDEN_PLANTS.map(def => {
        const normalized = normalizeLegacyPlant(plants[def.id], now)
        const plant = syncPlant(def, normalized, now)
        if (plant !== plants[def.id]) changed = true
        return [def.id, plant]
      })) as GardenProgress
      if (changed) set({ plants: next })
    },
    maintain: (id, actionId) => run(id, now => performMaintenance(definitionOf(id), normalizeLegacyPlant(get().plants[id], now), actionId, now)),
    watchAd: (id) => run(id, now => watchAd(definitionOf(id), normalizeLegacyPlant(get().plants[id], now), now)),
    harvest: (id) => run(id, now => harvestPlant(definitionOf(id), normalizeLegacyPlant(get().plants[id], now), now)),
    growAgain: (id) => run(id, now => growAgain(definitionOf(id), normalizeLegacyPlant(get().plants[id], now), now)),
    advanceClock: (ms) => set(state => ({ clockOffsetMs: state.clockOffsetMs + ms })),
    missWindow: (id) => set(state => ({
      plants: {
        ...state.plants,
        [id]: { ...state.plants[id], dueAt: clock() - GARDEN_RULES.missGraceMs - 1, penalizedDueAt: null },
      },
    })),
    reset: () => set({ clockOffsetMs: 0, plants: freshPlants(getInGameNowMs()) }),
  }
}, {
  name: 'cozymatch-garden',
  partialize: ({ clockOffsetMs, plants }) => ({ clockOffsetMs, plants }),
  merge: (persisted, current) => {
    const saved = persisted as Partial<GardenStore> | undefined
    if (!saved) return current
    const now = getInGameNowMs() + (saved.clockOffsetMs ?? 0)
    const mergedPlants = { ...current.plants, ...saved.plants }
    const normalized = Object.fromEntries(
      GARDEN_PLANTS.map(def => [def.id, normalizeLegacyPlant(mergedPlants[def.id] ?? createPlantProgress(now), now)]),
    ) as GardenProgress
    return { ...current, ...saved, plants: normalized }
  },
}))
