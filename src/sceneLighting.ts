import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type LightingScene = 'grocer' | 'park'
export type LightingTheme = 'day' | 'night'
export const lightingRanges = {
  exposure: [0.3, 2], sun: [0, 3], ambient: [0, 3], environment: [0, 3],
  lamps: [0, 3], saturation: [0, 2], contrast: [0.5, 1.5],
  playerSpeed: [1, 10], npcSpeed: [0.5, 5],
} as const
export type LightingSettings = Record<keyof typeof lightingRanges, number> & {
  sunColor: string; ambientColor: string; fogColor: string
}
type Profiles = Record<LightingScene, Record<LightingTheme, LightingSettings>>
const base = { exposure: 1, sun: 1, ambient: 1, environment: 1, lamps: 1, saturation: 1, contrast: 1, playerSpeed: 4.6, npcSpeed: 1.6 }
export function defaultLighting(scene: LightingScene, theme: LightingTheme): LightingSettings {
  const night = theme === 'night'
  return {
    ...base,
    saturation: scene === 'grocer' ? 1.05 : 1,
    contrast: scene === 'grocer' ? 1.03 : 1,
    sunColor: scene === 'grocer' ? night ? '#7f97f0' : '#ffe0b0' : night ? '#7d8fd8' : '#ffe9c4',
    ambientColor: scene === 'grocer' ? night ? '#7d8fd0' : '#fff0d8' : night ? '#5a6aa8' : '#fff3d8',
    fogColor: scene === 'grocer' ? night ? '#141a3a' : '#f1cf9c' : night ? '#2a3566' : '#f6e6c8',
  }
}
const defaults = (): Profiles => ({
  grocer: { day: defaultLighting('grocer', 'day'), night: defaultLighting('grocer', 'night') },
  park: { day: defaultLighting('park', 'day'), night: defaultLighting('park', 'night') },
})
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

function validateProfile(value: unknown, fallback: LightingSettings): LightingSettings {
  if (!isRecord(value)) throw new Error('Lighting profile must be an object')
  const result = { ...fallback }
  for (const key of Object.keys(lightingRanges) as (keyof typeof lightingRanges)[]) {
    if (!(key in value)) continue
    const number = value[key]
    if (typeof number !== 'number' || !Number.isFinite(number)) throw new Error(`Invalid lighting value: ${key}`)
    const [min, max] = lightingRanges[key]
    result[key] = Math.min(max, Math.max(min, number))
  }
  for (const key of ['sunColor', 'ambientColor', 'fogColor'] as const) {
    if (!(key in value)) continue
    const color = value[key]
    if (typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color)) throw new Error(`Invalid lighting color: ${key}`)
    result[key] = color
  }
  return result
}

type LightingStore = {
  profiles: Profiles
  update: (scene: LightingScene, theme: LightingTheme, patch: Partial<LightingSettings>) => void
  reset: (scene: LightingScene, theme: LightingTheme) => void
}
export const useSceneLighting = create<LightingStore>()(persist((set) => ({
  profiles: defaults(),
  update: (scene, theme, patch) => set(state => ({
    profiles: { ...state.profiles, [scene]: { ...state.profiles[scene], [theme]: validateProfile(patch, state.profiles[scene][theme]) } },
  })),
  reset: (scene, theme) => set(state => ({
    profiles: { ...state.profiles, [scene]: { ...state.profiles[scene], [theme]: defaultLighting(scene, theme) } },
  })),
}), {
  name: 'cozymatch-scene-lighting',
  partialize: ({ profiles }) => ({ profiles }),
  merge: (saved, current) => {
    if (saved === undefined) return current
    if (!isRecord(saved) || !isRecord(saved.profiles)) {
      console.warn('Saved scene lighting is invalid; restoring defaults.')
      return current
    }
    const profiles = defaults()
    for (const scene of ['grocer', 'park'] as const) {
      const sceneProfiles = saved.profiles[scene]
      if (!isRecord(sceneProfiles)) continue
      for (const theme of ['day', 'night'] as const) {
        if (!(theme in sceneProfiles)) continue
        try { profiles[scene][theme] = validateProfile(sceneProfiles[theme], profiles[scene][theme]) }
        catch (error) { console.warn(`Unable to restore ${scene} ${theme} lighting; using defaults.`, error) }
      }
    }
    return { ...current, profiles }
  },
}))
