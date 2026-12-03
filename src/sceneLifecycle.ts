let ready = false
let currentNight: boolean | undefined

export function markSceneReady() {
  ready = true
  window.dispatchEvent(new Event('cozy-scene-ready'))
}

export function isSceneReady() { return ready }

export function isNight() {
  return currentNight ?? (new URLSearchParams(location.search).has('night') || localStorage.getItem('cozy-time-of-day') === 'night')
}

export function saveNight(night: boolean) {
  currentNight = night
  localStorage.setItem('cozy-time-of-day', night ? 'night' : 'day')
  window.dispatchEvent(new Event('cozy-theme-change'))
}
