/**
 * Mobile viewport & WebGL performance helpers.
 * Keeps mobile browsers (especially iOS Safari) within safe GPU memory and frame budgets.
 */
export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false
  return window.innerWidth <= 760 || window.matchMedia?.('(pointer: coarse)').matches === true
}

export function isPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false
  return window.innerHeight > window.innerWidth
}

export function getSceneDpr(playable: boolean): [number, number] {
  if (isMobileViewport()) return [1, 1.5]
  return playable ? [1, 1.25] : [1, 2]
}
