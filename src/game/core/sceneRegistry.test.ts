import { describe, expect, it } from 'vitest'
import {
  normalizeRoutePath,
  sceneFromRoute,
  visualSystemSceneFromRoute,
  playableScenePath,
} from './sceneRegistry'

describe('sceneRegistry', () => {
  it('normalizes trailing slashes and case', () => {
    expect(normalizeRoutePath('/Park///')).toBe('/park')
  })

  it('maps playable routes to scenes', () => {
    expect(sceneFromRoute('/')).toBe('cafe')
    expect(sceneFromRoute('/park')).toBe('park')
    expect(sceneFromRoute('/counter')).toBe('cafe')
    expect(sceneFromRoute('/garden')).toBe('garden')
    expect(sceneFromRoute('/unknown')).toBe('grocer')
  })

  it('maps visual-system routes and unknown routes', () => {
    expect(visualSystemSceneFromRoute('/visual-system/park')).toBe('park')
    expect(visualSystemSceneFromRoute('/visual-system/characters')).toBe('characters')
    expect(visualSystemSceneFromRoute('/visual-system/conversation')).toBe('conversation')
    expect(visualSystemSceneFromRoute('/visual-system/ads')).toBe('ads')
    expect(visualSystemSceneFromRoute('/park')).toBeNull()
  })

  it('provides canonical playable scene paths', () => {
    expect(playableScenePath('grocer')).toBe('/grocer')
    expect(playableScenePath('cafe')).toBe('/cafe')
  })
})
