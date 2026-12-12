let ready = false
let currentNight: boolean | undefined

export function markSceneReady() {
  ready = true
  window.dispatchEvent(new Event('cozy-scene-ready'))
}

export function resetSceneReady() {
  ready = false
  loaderDone = false
  window.dispatchEvent(new Event('cozy-scene-loading'))
}

export function isSceneReady() { return ready }

let loaderDone = false

/** Called once the loading overlay has gone and the scene is interactive. */
export function markLoaderDone() {
  if (loaderDone) return
  loaderDone = true
  window.dispatchEvent(new Event('cozy-loader-done'))
}

export function isLoaderDone() { return loaderDone }

export function isNight() {
  return currentNight ?? (new URLSearchParams(location.search).has('night') || localStorage.getItem('cozy-time-of-day') === 'night')
}

export function saveNight(night: boolean) {
  currentNight = night
  localStorage.setItem('cozy-time-of-day', night ? 'night' : 'day')
  window.dispatchEvent(new Event('cozy-theme-change'))
}
