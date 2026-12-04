import { Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { MatchaLoader } from './MatchaLoader'
import { GameOverlay } from './game/GameOverlay'
import './styles.css'

const Grocer3D = lazy(() => import('./Grocer3D').then(m => ({ default: m.Grocer3D })))
const Park = lazy(() => import('./Park').then(m => ({ default: m.Park })))
const Cafe = lazy(() => import('./cafe/Cafe').then(m => ({ default: m.Cafe })))
const GardenScreen = lazy(() => import('./garden/GardenScreen').then(m => ({ default: m.GardenScreen })))

const path = window.location.pathname.replace(/\/+$/, '').toLowerCase()
const scene = path === '/park' ? <Park />
  : (path === '/cafe' || path === '/counter') ? <Cafe />
    : path === '/garden' ? <GardenScreen />
      : <Grocer3D />
createRoot(document.getElementById('root')!).render(
  <MatchaLoader>
    <Suspense fallback={null}>{scene}</Suspense>
    <GameOverlay />
  </MatchaLoader>,
)
