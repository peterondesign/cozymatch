import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { LEVELS, getLevel, type LevelDef, type ObjectiveKind } from './levelCatalog'

type ProgressionState = {
  currentLevel: number
  completedLevels: number[]
  totalGoldEarned: number
  progress: Partial<Record<ObjectiveKind, number>>
  justCompleted: number | null
  selectLevel: (id: number) => void
  dismissCompleted: () => void
  recordServe: (quality: number, goldEarned: number) => void
  recordHarvest: () => void
  recordGrocerVisit: () => void
  recordGrocerPurchase: (itemCount: number) => void
  recordParkRecruit: () => void
  resetProgression: () => void
}

function isLevelComplete(level: LevelDef, progress: Partial<Record<ObjectiveKind, number>>): boolean {
  return level.objectives.every((obj) => (progress[obj.kind] ?? 0) >= obj.target)
}

function applyDelta(
  state: ProgressionState,
  deltas: Partial<Record<ObjectiveKind, number>>,
  goldDelta = 0,
): Partial<ProgressionState> {
  const level = getLevel(state.currentLevel)
  const nextProgress: Partial<Record<ObjectiveKind, number>> = { ...state.progress }
  for (const [k, v] of Object.entries(deltas) as [ObjectiveKind, number][]) {
    nextProgress[k] = (nextProgress[k] ?? 0) + v
  }
  const totalGoldEarned = state.totalGoldEarned + Math.max(0, Math.round(goldDelta))

  if (isLevelComplete(level, nextProgress)) {
    const completedLevels = state.completedLevels.includes(level.id)
      ? state.completedLevels
      : [...state.completedLevels, level.id].sort((a, b) => a - b)
    const nextLevel = Math.min(LEVELS.length, level.id + 1)
    return {
      totalGoldEarned,
      completedLevels,
      currentLevel: nextLevel,
      progress: nextLevel !== level.id ? {} : nextProgress,
      justCompleted: level.id,
    }
  }
  return { totalGoldEarned, progress: nextProgress }
}

export const useProgressionStore = create<ProgressionState>()(
  persist(
    (set) => ({
      currentLevel: 1,
      completedLevels: [],
      totalGoldEarned: 0,
      progress: {},
      justCompleted: null,

      selectLevel: (id) =>
        set((state) => {
          const clamped = Math.max(1, Math.min(LEVELS.length, id))
          const maxUnlocked = Math.min(LEVELS.length, (state.completedLevels[state.completedLevels.length - 1] ?? 0) + 1)
          if (clamped > maxUnlocked) return state
          return { currentLevel: clamped, progress: {}, justCompleted: null }
        }),

      dismissCompleted: () => set({ justCompleted: null }),

      recordServe: (quality, goldEarned) =>
        set((state) => {
          const level = getLevel(state.currentLevel)
          const deltas: Partial<Record<ObjectiveKind, number>> = { serve: 1, earnGold: Math.max(0, Math.round(goldEarned)) }
          if (quality >= level.minQuality) deltas.perfectServe = 1
          return applyDelta(state, deltas, goldEarned)
        }),

      recordHarvest: () => set((state) => applyDelta(state, { harvest: 1 })),

      recordGrocerVisit: () => set((state) => applyDelta(state, { visitGrocer: 1 })),

      recordGrocerPurchase: (itemCount) =>
        set((state) => applyDelta(state, { buyGrocer: Math.max(1, itemCount), visitGrocer: 1 })),

      recordParkRecruit: () => set((state) => applyDelta(state, { recruitPark: 1 })),

      resetProgression: () =>
        set({ currentLevel: 1, completedLevels: [], totalGoldEarned: 0, progress: {}, justCompleted: null }),
    }),
    {
      name: 'cozymatch-progression',
      partialize: ({ currentLevel, completedLevels, totalGoldEarned, progress }) => ({
        currentLevel,
        completedLevels,
        totalGoldEarned,
        progress,
      }),
    },
  ),
)
