import { afterEach, beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  const saved = new Map<string, string>()
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  }
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('window', { localStorage: storage })
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('bounds live changes without affecting another scene or time of day', async () => {
  const { useSceneLighting } = await import('./sceneLighting')
  const before = useSceneLighting.getState().profiles
  useSceneLighting.getState().update('park', 'day', { exposure: 100, sun: -1, sunColor: '#123456' })
  const after = useSceneLighting.getState().profiles
  expect(after.park.day).toMatchObject({ exposure: 3.5, sun: 0, sunColor: '#123456', ambientColor: before.park.day.ambientColor })
  expect(after.park.night).toBe(before.park.night)
  expect(after.grocer).toBe(before.grocer)
})

it('rejects invalid numbers and colors without changing the current profile', async () => {
  const { useSceneLighting } = await import('./sceneLighting')
  const { profiles, update } = useSceneLighting.getState()
  expect(() => update('grocer', 'day', { exposure: NaN })).toThrow('Invalid lighting value')
  expect(() => update('grocer', 'day', { sunColor: 'red' })).toThrow('Invalid lighting color')
  expect(useSceneLighting.getState().profiles).toBe(profiles)
})

it('persists edits across reloads and resets only the active profile', async () => {
  let lighting = await import('./sceneLighting')
  lighting.useSceneLighting.getState().update('grocer', 'day', { sun: 0.4 })
  lighting.useSceneLighting.getState().update('grocer', 'night', { lamps: 2 })
  lighting.useSceneLighting.getState().update('park', 'day', { fogColor: '#112233' })
  vi.resetModules()
  lighting = await import('./sceneLighting')
  expect(lighting.useSceneLighting.getState().profiles.grocer.day.sun).toBe(0.4)
  lighting.useSceneLighting.getState().reset('grocer', 'day')
  const { profiles } = lighting.useSceneLighting.getState()
  expect(profiles.grocer.day).toEqual(lighting.defaultLighting('grocer', 'day'))
  expect(profiles.grocer.night.lamps).toBe(2)
  expect(profiles.park.day.fogColor).toBe('#112233')
})

it('reports a malformed saved profile and preserves other valid edits', async () => {
  localStorage.setItem('cozymatch-scene-lighting-v2', JSON.stringify({
    state: { profiles: { park: { day: { exposure: 'invalid' }, night: { lamps: 1.8 } } } }, version: 0,
  }))
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { useSceneLighting, defaultLighting } = await import('./sceneLighting')
  expect(warning).toHaveBeenCalledWith('Unable to restore park day lighting; using defaults.', expect.any(Error))
  expect(useSceneLighting.getState().profiles.park.day).toEqual(defaultLighting('park', 'day'))
  expect(useSceneLighting.getState().profiles.park.night.lamps).toBe(1.8)
})
