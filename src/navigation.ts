export type CozyScenePath = '/park' | '/cafe' | '/garden' | '/grocer'

export function navigateToScene(path: CozyScenePath) {
  if (window.location.pathname === path) return
  window.sessionStorage.setItem('cozy-spa-transition', '1')
  window.history.pushState({ cozyScene: true }, '', path)
  window.dispatchEvent(new PopStateEvent('popstate', { state: { cozyScene: true } }))
}

