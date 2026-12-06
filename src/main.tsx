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
import { Park } from './Park'
import { GardenScreen } from './garden/GardenScreen'
import { normalizeRoutePath, visualSystemSceneFromRoute } from './game/core/sceneRegistry'
import './styles.css'

const Grocer3D = lazy(() => import('./Grocer3D').then(m => ({ default: m.Grocer3D })))
// WebGL page: loaded on demand so three.js stays out of the entry bundle
const CafePage = lazy(() => import('./visual-system/cafe/CafePage').then(m => ({ default: m.CafePage })))
const Cafe = lazy(() => import('./cafe/Cafe').then(m => ({ default: m.Cafe })))

const path = normalizeRoutePath(window.location.pathname)
const visualSystemScene = visualSystemSceneFromRoute(path)
const visualScene = visualSystemScene === null ? null
  : visualSystemScene === 'menu' ? <MenuPage />
    : visualSystemScene === 'ui' ? <UiPage />
      : visualSystemScene === 'park' ? <ParkPage />
        : visualSystemScene === 'grocer' ? <GrocerPage />
          : visualSystemScene === 'cafe' ? <CafePage />
            : visualSystemScene === 'garden' ? <GardenPage />
              : <CharactersPage />

// Playable routes intentionally live outside the visual-system registry.
const playableScene = path === '/park' ? <Park />
  : (path === '/cafe' || path === '/counter') ? <Cafe />
    : path === '/garden' ? <GardenScreen />
      : <Grocer3D />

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
