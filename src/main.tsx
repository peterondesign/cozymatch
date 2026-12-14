import { installWebGLGuards } from './webglGuard'
installWebGLGuards()

import { Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MatchaLoader } from './MatchaLoader'
import { SceneErrorBoundary } from './SceneErrorBoundary'
import { GameOverlay } from './game/GameOverlay'
import { MenuPage } from './visual-system/menu/MenuPage'
import { UiPage } from './visual-system/ui/UiPage'
import { ParkPage } from './visual-system/park/ParkPage'
import { CharactersPage } from './visual-system/characters/CharactersPage'
import { normalizeRoutePath, visualSystemSceneFromRoute } from './game/core/sceneRegistry'
import type { ParkPortalId } from './visual-system/park/park-sim'
import { navigateToScene, type CozyScenePath } from './navigation'
import { resetSceneReady } from './sceneLifecycle'
import { initIosLifecycle } from './native/iosBridge'
import { initCrazyGames } from './crazyGames'
import { captureInitialMarketingInfo } from './game/marketingInfo'
import { LanguageSwitcher } from './i18n'
import { ContactPage } from './contact/ContactPage'
import { syncMobileViewportInsets } from './mobilePerf'
import './styles.css'

captureInitialMarketingInfo()
initIosLifecycle()
void initCrazyGames()
const cleanupMobileViewportInsets = syncMobileViewportInsets()

window.addEventListener('pagehide', cleanupMobileViewportInsets, { once: true })

// WebGL pages: loaded on demand so heavy scene chunks stay out of the entry bundle
const CafePage = lazy(() => import('./visual-system/cafe/CafePage').then(m => ({ default: m.CafePage })))
const GrocerPage = lazy(() => import('./visual-system/grocer/GrocerPage').then(m => ({ default: m.GrocerPage })))
const GardenPage = lazy(() => import('./visual-system/garden/GardenPage').then(m => ({ default: m.GardenPage })))
const DecorPreviewPage = lazy(() => import('./visual-system/cafe/decor/DecorPreviewPage').then(m => ({ default: m.DecorPreviewPage })))
const ConversationPreviewPage = lazy(() => import('./visual-system/conversation/ConversationPreviewPage').then(m => ({ default: m.ConversationPreviewPage })))
const AdsPreviewPage = lazy(() => import('./visual-system/ads/AdsPreviewPage').then(m => ({ default: m.AdsPreviewPage })))

// Preload the three other playable bundles while the player is in the park. A route switch
// becomes an in-place React transition instead of a full document reload.
window.setTimeout(() => {
  void Promise.all([
    import('./visual-system/cafe/CafePage'),
    import('./visual-system/garden/GardenPage'),
    import('./visual-system/grocer/GrocerPage'),
  ])
}, 1200)

function App() {
  const [path, setPath] = useState(() => normalizeRoutePath(window.location.pathname))

  useEffect(() => {
    const onPop = () => setPath(normalizeRoutePath(window.location.pathname))
    const onLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const anchor = (event.target as HTMLElement).closest('a[href]')
      if (!anchor) return
      const href = anchor.getAttribute('href')
      if (!href || !['/park', '/cafe', '/garden', '/grocer'].includes(href)) return
      event.preventDefault()
      navigateToScene(href as CozyScenePath)
    }
    window.addEventListener('popstate', onPop)
    document.addEventListener('click', onLink)
    return () => {
      window.removeEventListener('popstate', onPop)
      document.removeEventListener('click', onLink)
    }
  }, [])

  useEffect(() => {
    resetSceneReady()
  }, [path])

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
                    : visualSystemScene === 'ads' ? <AdsPreviewPage />
                      : <CharactersPage />

  const playableScene = path === '/park'
    ? <ParkPage
        playable
        onEnterLocation={(portalId: ParkPortalId) => {
          navigateToScene((portalId === 'grocer' ? '/grocer'
            : portalId === 'garden' ? '/garden' : '/cafe') as CozyScenePath)
        }}
      />
    : (path === '/' || path === '/cafe' || path === '/counter') ? <CafePage playable />
      : path === '/garden' ? <GardenPage playable />
        : <GrocerPage playable />

  const isVisualSystem = visualScene !== null
  if (path === '/contact') {
    return <ContactPage />
  }

  const scene = visualScene ?? playableScene
  return isVisualSystem ? (
    <>
      <SceneErrorBoundary key={path} sceneName={path}>
        <Suspense fallback={null}>{scene}</Suspense>
      </SceneErrorBoundary>
      <LanguageSwitcher />
    </>
  ) : (
    <MatchaLoader>
      <SceneErrorBoundary key={path} sceneName={path}>
        <Suspense fallback={null}>{scene}</Suspense>
      </SceneErrorBoundary>
      <GameOverlay />
      <LanguageSwitcher />
    </MatchaLoader>
  )
}

createRoot(document.getElementById('root')!).render(
  <App />,
)
