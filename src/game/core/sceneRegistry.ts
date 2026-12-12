import type { SceneId, VisualSystemSceneId } from './gameTypes'

export const PLAYABLE_SCENE_PATHS: Record<SceneId, string> = {
  park: '/park',
  grocer: '/grocer',
  cafe: '/cafe',
  garden: '/garden',
}

export const VISUAL_SYSTEM_PATHS: Record<VisualSystemSceneId, string> = {
  menu: '/visual-system/menu',
  ui: '/visual-system/ui',
  park: '/visual-system/park',
  grocer: '/visual-system/grocer',
  cafe: '/visual-system/cafe',
  garden: '/visual-system/garden',
  characters: '/visual-system/characters',
  decor: '/visual-system/decor',
  conversation: '/visual-system/conversation',
  ads: '/visual-system/ads',
}

export function normalizeRoutePath(pathname: string): string {
  return pathname.replace(/\/+$/, '').toLowerCase() || '/'
}

export function sceneFromRoute(pathname: string): SceneId {
  const path = normalizeRoutePath(pathname)
  if (path === '/park') return 'park'
  if (path === '/' || path === '/cafe' || path === '/counter') return 'cafe'
  if (path === '/garden') return 'garden'
  return 'grocer'
}

export function visualSystemSceneFromRoute(pathname: string): VisualSystemSceneId | null {
  const path = normalizeRoutePath(pathname)
  if (!path.startsWith('/visual-system')) return null
  const scene = path.replace(/^\/visual-system/, '') || '/'
  if (scene === '/' || scene === '/menu') return 'menu'
  if (scene === '/ui') return 'ui'
  if (scene === '/park') return 'park'
  if (scene === '/grocer') return 'grocer'
  if (scene === '/cafe') return 'cafe'
  if (scene === '/garden') return 'garden'
  if (scene === '/characters') return 'characters'
  if (scene === '/decor') return 'decor'
  if (scene === '/conversation') return 'conversation'
  if (scene === '/ads') return 'ads'
  return null
}

export function playableScenePath(scene: SceneId): string {
  return PLAYABLE_SCENE_PATHS[scene]
}
