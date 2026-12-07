export type SceneId = 'park' | 'grocer' | 'cafe' | 'garden'

export type VisualSystemSceneId = 'menu' | 'ui' | 'park' | 'grocer' | 'cafe' | 'garden' | 'characters' | 'decor' | 'conversation' | 'ads'

export type PersistenceStatus = 'idle' | 'syncing' | 'synced' | 'error'

export type MovementInput = {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
}
