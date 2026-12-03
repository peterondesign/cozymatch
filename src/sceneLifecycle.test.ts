import { afterEach, beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('location', { search: '' })
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  })
  vi.stubGlobal('window', new EventTarget())
})

afterEach(() => vi.unstubAllGlobals())

it('shares a night selection with the next scene', async () => {
  const scene = await import('./sceneLifecycle')
  scene.saveNight(true)
  vi.resetModules()
  const nextScene = await import('./sceneLifecycle')
  expect(nextScene.isNight()).toBe(true)
})

it('allows switching to day after entering with the night preview query', async () => {
  vi.stubGlobal('location', { search: '?night' })
  const scene = await import('./sceneLifecycle')
  expect(scene.isNight()).toBe(true)
  let observedTheme: boolean | undefined
  window.addEventListener('cozy-theme-change', () => { observedTheme = scene.isNight() })
  scene.saveNight(false)
  expect(scene.isNight()).toBe(false)
  expect(observedTheme).toBe(false)
  expect(localStorage.getItem('cozy-time-of-day')).toBe('day')
})
