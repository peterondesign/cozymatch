/**
 * Mobile viewport & WebGL performance helpers.
 * Keeps mobile browsers (especially iOS Safari) within safe GPU memory and frame budgets.
 */
export function isNativeIos(): boolean {
  if (typeof window === 'undefined') return false
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor
  return Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'ios')
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false
  return isNativeIos() || window.innerWidth <= 760 || window.matchMedia?.('(pointer: coarse)').matches === true
}

export function isPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false
  return window.innerHeight > window.innerWidth
}

export function getSceneDpr(playable: boolean): [number, number] {
  if (isMobileViewport()) return [1, 1.5]
  return playable ? [1, 1.25] : [1, 2]
}

export function syncMobileViewportInsets(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}

  const update = () => {
    const viewport = window.visualViewport
    const viewportWidth = viewport?.width ?? window.innerWidth
    const viewportHeight = viewport?.height ?? window.innerHeight
    const viewportLeft = viewport?.offsetLeft ?? 0
    const viewportTop = viewport?.offsetTop ?? 0
    const left = Math.max(0, viewportLeft)
    const top = Math.max(0, viewportTop)
    const right = Math.max(0, window.innerWidth - viewportLeft - viewportWidth)
    const bottom = Math.max(0, window.innerHeight - viewportTop - viewportHeight)
    const style = document.documentElement.style
    style.setProperty('--cozy-vv-left', `${left}px`)
    style.setProperty('--cozy-vv-top', `${top}px`)
    style.setProperty('--cozy-vv-right', `${right}px`)
    style.setProperty('--cozy-vv-bottom', `${bottom}px`)
  }

  update()
  window.addEventListener('resize', update)
  window.addEventListener('orientationchange', update)
  window.visualViewport?.addEventListener('resize', update)
  window.visualViewport?.addEventListener('scroll', update)

  return () => {
    window.removeEventListener('resize', update)
    window.removeEventListener('orientationchange', update)
    window.visualViewport?.removeEventListener('resize', update)
    window.visualViewport?.removeEventListener('scroll', update)
  }
}
