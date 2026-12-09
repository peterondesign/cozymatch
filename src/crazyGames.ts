import { isIosNative } from './native/iosBridge'

type CrazyGamesAdCallback = {
  adStarted?: () => void
  adFinished?: () => void
  adError?: (error?: unknown) => void
}

type CrazyGamesSdk = {
  environment?: 'local' | 'crazygames' | 'disabled'
  init: () => Promise<void>
  game: {
    loadingStart: () => void
    loadingStop: () => void
    gameplayStart: () => void
    gameplayStop: () => void
    happytime: () => void
  }
  ad: {
    requestAd: (
      type: 'midgame' | 'rewarded',
      callbacks: CrazyGamesAdCallback,
    ) => void
  }
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSdk
    }
  }
}

let initPromise: Promise<boolean> | null = null
let loadingStopped = false

function getSdk(): CrazyGamesSdk | null {
  if (isIosNative()) return null
  return window.CrazyGames?.SDK ?? null
}

export function isCrazyGamesAvailable(): boolean {
  const sdk = getSdk()
  return Boolean(sdk && sdk.environment !== 'disabled')
}

export function initCrazyGames(): Promise<boolean> {
  if (initPromise) return initPromise

  initPromise = (async () => {
    if (isIosNative()) return false
    const sdk = getSdk()
    if (!sdk) return false

    try {
      await sdk.init()
      if (sdk.environment === 'disabled') return false
      loadingStopped = false
      sdk.game.loadingStart()

      const stopLoading = () => {
        if (loadingStopped) return
        loadingStopped = true
        sdk.game.loadingStop()
      }
      const startLoading = () => {
        loadingStopped = false
        sdk.game.loadingStart()
      }

      window.addEventListener('cozy-scene-ready', stopLoading)
      window.addEventListener('cozy-loader-done', stopLoading)
      window.addEventListener('cozy-scene-loading', startLoading)
      return true
    } catch (error) {
      console.warn('[CrazyGames] SDK initialization failed', error)
      return false
    }
  })()

  return initPromise
}

export function setCrazyGamesGameplay(active: boolean): void {
  const sdk = getSdk()
  if (!sdk || !isCrazyGamesAvailable()) return
  try {
    if (active) sdk.game.gameplayStart()
    else sdk.game.gameplayStop()
  } catch (error) {
    console.warn('[CrazyGames] Gameplay lifecycle call failed', error)
  }
}

export function notifyCrazyGamesHappyTime(): void {
  const sdk = getSdk()
  if (!sdk || !isCrazyGamesAvailable()) return
  try {
    sdk.game.happytime()
  } catch (error) {
    console.warn('[CrazyGames] Happy time call failed', error)
  }
}

export async function requestCrazyGamesRewardedAd(): Promise<
  | { ok: true }
  | { ok: false; reason: 'unsupported' | 'failed' }
> {
  if (isIosNative()) return { ok: false, reason: 'unsupported' }

  const ready = await initCrazyGames()
  if (!ready) return { ok: false, reason: 'unsupported' }
  const sdk = getSdk()
  if (!sdk) return { ok: false, reason: 'unsupported' }

  return new Promise(resolve => {
    let settled = false
    const finish = (result: { ok: true } | { ok: false; reason: 'failed' }) => {
      if (settled) return
      settled = true
      resolve(result)
    }

    try {
      sdk.ad.requestAd('rewarded', {
        adFinished: () => finish({ ok: true }),
        adError: () => finish({ ok: false, reason: 'failed' }),
      })
    } catch {
      finish({ ok: false, reason: 'failed' })
    }
  })
}
