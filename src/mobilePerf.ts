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
  if (isMobileViewport()) return [1, 1.25]
  return playable ? [1, 1.25] : [1, 2]
}
