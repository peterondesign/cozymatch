export type CozyScenePath = '/park' | '/cafe' | '/garden' | '/grocer'

export function navigateToScene(path: CozyScenePath) {
  const from = window.location.pathname
  if (from === path) return
  if (path === '/park') {
    const normalized = from.toLowerCase()
    if (normalized.startsWith('/grocer')) window.sessionStorage.setItem('cozy-park-entry-from', 'grocer')
    else if (normalized === '/' || normalized.startsWith('/cafe') || normalized.startsWith('/counter')) window.sessionStorage.setItem('cozy-park-entry-from', 'tea')
    else if (normalized.startsWith('/garden')) window.sessionStorage.setItem('cozy-park-entry-from', 'garden')
  }
  window.sessionStorage.setItem('cozy-spa-transition', '1')
  window.history.pushState({ cozyScene: true }, '', path)
  window.dispatchEvent(new PopStateEvent('popstate', { state: { cozyScene: true } }))
}

