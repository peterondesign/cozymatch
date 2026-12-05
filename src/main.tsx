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
import './styles.css'

const Grocer3D = lazy(() => import('./Grocer3D').then(m => ({ default: m.Grocer3D })))
const Park = lazy(() => import('./Park').then(m => ({ default: m.Park })))
const Cafe = lazy(() => import('./cafe/Cafe').then(m => ({ default: m.Cafe })))
const GardenScreen = lazy(() => import('./garden/GardenScreen').then(m => ({ default: m.GardenScreen })))
// WebGL page: loaded on demand so three.js stays out of the entry bundle
const CafePage = lazy(() => import('./visual-system/cafe/CafePage').then(m => ({ default: m.CafePage })))

const path = window.location.pathname.replace(/\/+$/, '').toLowerCase()

const visualSystemPath = path.startsWith('/visual-system') ? path.replace(/^\/visual-system/, '') || '/' : null
const scene = visualSystemPath === '/menu' ? <MenuPage />
  : visualSystemPath === '/ui' ? <UiPage />
    : visualSystemPath === '/park' ? <ParkPage />
      : visualSystemPath === '/grocer' ? <GrocerPage />
        : visualSystemPath === '/cafe' ? <CafePage />
          : visualSystemPath === '/garden' ? <GardenPage />
            : visualSystemPath === '/characters' ? <CharactersPage />
              : path === '/park' ? <Park />
                : (path === '/cafe' || path === '/counter') ? <Cafe />
                  : path === '/garden' ? <GardenScreen />
                    : <Grocer3D />
const isVisualSystem = visualSystemPath !== null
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
