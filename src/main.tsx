import { Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { MatchaLoader } from './MatchaLoader'
import { GameOverlay } from './game/GameOverlay'
import { MenuPage } from './visual-system/menu/MenuPage'
import { UiPage } from './visual-system/ui/UiPage'
import { ParkPage } from './visual-system/park/ParkPage'
import { GrocerPage } from './visual-system/grocer/GrocerPage'
import { GardenPage } from './visual-system/garden/GardenPage'
import { CharactersPage } from './visual-system/characters/CharactersPage'
import { normalizeRoutePath, visualSystemSceneFromRoute } from './game/core/sceneRegistry'
import type { ParkPortalId } from './visual-system/park/park-sim'
import './styles.css'

// WebGL page: loaded on demand so three.js stays out of the entry bundle
const CafePage = lazy(() => import('./visual-system/cafe/CafePage').then(m => ({ default: m.CafePage })))
const DecorPreviewPage = lazy(() => import('./visual-system/cafe/decor/DecorPreviewPage').then(m => ({ default: m.DecorPreviewPage })))
const ConversationPreviewPage = lazy(() => import('./visual-system/conversation/ConversationPreviewPage').then(m => ({ default: m.ConversationPreviewPage })))

const path = normalizeRoutePath(window.location.pathname)
const visualSystemScene = visualSystemSceneFromRoute(path)
const visualScene = visualSystemScene === null ? null
  : visualSystemScene === 'menu' ? <MenuPage />
    : visualSystemScene === 'ui' ? <UiPage />
      : visualSystemScene === 'park' ? <ParkPage />
        : visualSystemScene === 'grocer' ? <GrocerPage />
          : visualSystemScene === 'cafe' ? <CafePage />
            : visualSystemScene === 'garden' ? <GardenPage />
              : visualSystemScene === 'decor' ? <DecorPreviewPage />
              : visualSystemScene === 'conversation' ? <ConversationPreviewPage />
              : <CharactersPage />

// Playable routes intentionally live outside the visual-system registry.
const playableScene = path === '/park'
  ? <ParkPage
      playable
      onEnterLocation={(portalId: ParkPortalId) => {
        window.location.assign(portalId === 'grocer' ? '/grocer' : portalId === 'garden' ? '/garden' : '/cafe')
      }}
    />
  : (path === '/cafe' || path === '/counter') ? <CafePage playable />
    : path === '/garden' ? <GardenPage playable />
      : <GrocerPage playable />

const isVisualSystem = visualScene !== null
const scene = visualScene ?? playableScene
createRoot(document.getElementById('root')!).render(
  isVisualSystem ? (
    <Suspense fallback={null}>{scene}</Suspense>
  ) : (
    <MatchaLoader>
      <Suspense fallback={null}>{scene}</Suspense>
      <GameOverlay />
    </MatchaLoader>
  ),
)
