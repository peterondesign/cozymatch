import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isNight, isSceneReady, markLoaderDone, resetSceneReady } from './sceneLifecycle'
import { ProgressBar } from './visual-system/ui/HudChip'
import './visual-system/ui/styles.css'
import './matchaLoader.css'

const LOADING_DURATION_MS = 2200
const LOADER_DELAY_MS = 450

const loadingVariants = [
  'Gathering ingredients',
  'Sifting matcha',
  'Whisking gently',
  'Pouring the first pour',
  'Finishing the details',
  'Opening the next scene',
] as const

export function MatchaLoader({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState(() => location.pathname.toLowerCase())
  const previousPlayablePath = useRef(location.pathname.toLowerCase())
  const loaderDelayTimer = useRef<number | null>(null)
  const loaderWasShown = useRef(false)
  const [visible, setVisible] = useState(false)
  const [fading, setFading] = useState(false)
  const [night, setNight] = useState(isNight)
  const [percentage, setPercentage] = useState(0)
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const destination = pathname.startsWith('/park') ? 'park'
    : pathname === '/' || pathname.startsWith('/cafe') ? 'cafe'
      : pathname.startsWith('/garden') ? 'garden'
        : pathname.startsWith('/visual-system') ? 'visual-system'
          : 'grocer'

  const scheduleLoaderFallback = () => {
    if (new URLSearchParams(location.search).has('noloader')) return
    if (location.pathname.toLowerCase().startsWith('/visual-system')) return
    if (loaderDelayTimer.current !== null) window.clearTimeout(loaderDelayTimer.current)
    loaderDelayTimer.current = window.setTimeout(() => {
      loaderDelayTimer.current = null
      if (!isSceneReady()) {
        loaderWasShown.current = true
        setFading(false)
        setPercentage(15)
        setStep(0)
        setVisible(true)
      }
    }, LOADER_DELAY_MS)
  }

  // Initial playable loads also use the 450ms fallback-only threshold.
  useEffect(() => {
    const ready = () => {
      if (!loaderWasShown.current) markLoaderDone()
    }
    window.addEventListener('cozy-scene-ready', ready)
    if (isSceneReady()) ready()
    scheduleLoaderFallback()
    return () => {
      window.removeEventListener('cozy-scene-ready', ready)
      if (loaderDelayTimer.current !== null) {
        window.clearTimeout(loaderDelayTimer.current)
        loaderDelayTimer.current = null
      }
    }
  }, [])

  // Show the loading screen on SPA scene transitions so WebGL setup never flashes blank
  useEffect(() => {
    const onPop = () => {
      const next = location.pathname.toLowerCase()
      const previous = previousPlayablePath.current
      previousPlayablePath.current = next
      if (next === previous) return
      setPathname(next)
      if (!next.startsWith('/visual-system')) {
        resetSceneReady()
        loaderWasShown.current = false
        setVisible(false)
        setFading(false)
        setError(null)
        scheduleLoaderFallback()
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    const theme = () => setNight(isNight())
    const fail = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail
      const showDetail = import.meta.env.DEV || window.location.hostname.includes('preview') || new URLSearchParams(location.search).has('debug')
      setError(
        showDetail && detail?.message
          ? `We could not open this scene: ${detail.message}`
          : 'We could not open this scene. Please reload to try again.',
      )
    }
    window.addEventListener('cozy-theme-change', theme)
    window.addEventListener('cozy-scene-error', fail)
    return () => {
      window.removeEventListener('cozy-theme-change', theme)
      window.removeEventListener('cozy-scene-error', fail)
    }
  }, [])

  useEffect(() => {
    if (!visible && loaderWasShown.current) {
      markLoaderDone()
      loaderWasShown.current = false
    }
    if (sessionStorage.getItem('cozy-spa-transition')) {
      sessionStorage.removeItem('cozy-spa-transition')
    }
  }, [visible])

  useEffect(() => {
    if (!visible) return
    const blockGameplay = (event: KeyboardEvent) => {
      if (event.code.startsWith('Arrow') || /^(Key[WASDEFN]|Space|ShiftLeft|ShiftRight)$/.test(event.code)) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    }
    window.addEventListener('keydown', blockGameplay, true)
    return () => window.removeEventListener('keydown', blockGameplay, true)
  }, [visible])

  useEffect(() => {
    if (!visible) return
    const start = performance.now()
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const render = (now: number) => {
      const elapsed = now - start
      const duration = reducedMotion ? 2400 : LOADING_DURATION_MS
      const rawProgress = Math.min(100, (elapsed / duration) * 100)
      const sceneReady = isSceneReady()
      const cappedProgress = sceneReady ? Math.max(rawProgress, 96) : rawProgress
      const nextStep = sceneReady
        ? loadingVariants.length - 1
        : Math.min(loadingVariants.length - 2, Math.floor((rawProgress / 100) * loadingVariants.length))
      setPercentage(sceneReady ? Math.max(96, Math.round(cappedProgress)) : Math.round(rawProgress))
      setStep(nextStep)

      if (sceneReady && elapsed >= 280) {
        setPercentage(100)
        setStep(loadingVariants.length - 1)
        setFading(true)
        window.setTimeout(() => {
          setVisible(false)
        }, 380)
        return
      }

      // Some visual-system and future routes may not call markSceneReady().
      // Keep the loader honest by completing the fallback animation after 4.2 seconds.
      if (!sceneReady && elapsed >= duration) {
        setPercentage(100)
        setStep(loadingVariants.length - 1)
        setFading(true)
        window.setTimeout(() => {
          setVisible(false)
        }, 380)
        return
      }
      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    const timeout = window.setTimeout(() => {
      if (!isSceneReady()) setError('This scene is taking longer than expected. Please reload to try again.')
    }, 30000)
    return () => { cancelAnimationFrame(frame); clearTimeout(timeout) }
  }, [night, visible])

  return <>
    <div className="game-scene-content" inert={visible} aria-hidden={visible ? true : undefined}>{children}</div>
    {visible && <section className={`matcha-loader${night ? ' matcha-loader-night' : ''}${fading ? ' matcha-loader-fade' : ''}`} role="status" aria-label={`Preparing matcha before entering the ${destination}`} aria-busy={!error}>
      <div className="matcha-loader-card">
        <div className="matcha-loader-brand" aria-label="Cozy Matcha Café">
          <img src="/assets/brand/cozy_matcha_cafe_logo.svg" alt="Cozy Matcha Café" />
        </div>
        <div className="matcha-loader-copy">
          <p className={error ? 'is-error' : ''}>{error ?? loadingVariants[step]}</p>
          <div className="matcha-loader-progress">
            <ProgressBar value={percentage} />
          </div>
          <span className="matcha-loader-destination">
            Next stop · {destination === 'cafe' ? 'Café' : destination === 'park' ? 'Cozy Park' : destination === 'garden' ? 'Garden' : destination === 'visual-system' ? 'Visual system' : 'Grocer'}
          </span>
          {error && <button onClick={() => location.reload()}>Reload scene</button>}
        </div>
      </div>
    </section>}
  </>
}
