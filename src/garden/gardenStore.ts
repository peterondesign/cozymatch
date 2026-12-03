import { create } from 'zustand'
import { persist } from 'zustand/middleware'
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

export const useGardenStore = create<GardenStore>()(persist((set, get) => {
  const clock = () => Date.now() + get().clockOffsetMs
  const run = (id: GardenPlantId, step: (now: number) => ActionOutcome): GardenResult => {
    const outcome = step(clock())
    set(state => ({ plants: { ...state.plants, [id]: outcome.plant } }))
    return toResult(outcome)
  }
  return {
    clockOffsetMs: 0,
    plants: freshPlants(Date.now()),
    now: clock,
    sync: () => {
      const { plants } = get()
      const now = clock()
      let changed = false
      const next = Object.fromEntries(GARDEN_PLANTS.map(def => {
        const plant = syncPlant(def, plants[def.id], now)
        if (plant !== plants[def.id]) changed = true
        return [def.id, plant]
      })) as GardenProgress
      if (changed) set({ plants: next })
    },
    maintain: (id, actionId) => run(id, now => performMaintenance(definitionOf(id), get().plants[id], actionId, now)),
    watchAd: (id) => run(id, now => watchAd(definitionOf(id), get().plants[id], now)),
    harvest: (id) => run(id, now => harvestPlant(definitionOf(id), get().plants[id], now)),
    growAgain: (id) => run(id, now => growAgain(definitionOf(id), get().plants[id], now)),
    advanceClock: (ms) => set(state => ({ clockOffsetMs: state.clockOffsetMs + ms })),
    missWindow: (id) => set(state => ({
      plants: {
        ...state.plants,
        [id]: { ...state.plants[id], dueAt: clock() - GARDEN_RULES.missGraceMs - 1, penalizedDueAt: null },
      },
    })),
    reset: () => set({ clockOffsetMs: 0, plants: freshPlants(Date.now()) }),
  }
}, {
  name: 'cozymatch-garden',
  partialize: ({ clockOffsetMs, plants }) => ({ clockOffsetMs, plants }),
  merge: (persisted, current) => {
    const saved = persisted as Partial<GardenStore> | undefined
    if (!saved) return current
    return { ...current, ...saved, plants: { ...current.plants, ...saved.plants } }
  },
}))
