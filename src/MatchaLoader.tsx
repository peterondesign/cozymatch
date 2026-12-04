import { useEffect, useRef, useState, type ReactNode } from 'react'
import { drawMatcha, MATCHA_DURATION, matchaSteps } from './matchaAnimation'
import { isNight, isSceneReady } from './sceneLifecycle'
import './matchaLoader.css'

export function MatchaLoader({ children }: { children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pathname = location.pathname.toLowerCase()
  const [visible, setVisible] = useState(() => !new URLSearchParams(location.search).has('noloader') && !pathname.startsWith('/visual-system'))
  const [fading, setFading] = useState(false)
  const [night, setNight] = useState(isNight)
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const destination = pathname.startsWith('/park') ? 'park'
    : pathname.startsWith('/cafe') ? 'cafe'
      : pathname.startsWith('/garden') ? 'garden'
        : pathname.startsWith('/visual-system') ? 'visual-system'
          : 'grocer'

  useEffect(() => {
    const theme = () => setNight(isNight())
    const fail = () => setError('We could not open this scene. Please reload to try again.')
    window.addEventListener('cozy-theme-change', theme)
    window.addEventListener('cozy-scene-error', fail)
    return () => {
      window.removeEventListener('cozy-theme-change', theme)
      window.removeEventListener('cozy-scene-error', fail)
    }
  }, [])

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
    const context = canvas.current?.getContext('2d')
    if (!context) { setError('Your browser could not draw the loader. Please reload.'); return }
    const start = performance.now()
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let shown = -1
    const render = (now: number) => {
      const elapsed = now - start
      const next = reducedMotion ? 5 : Math.min(5, Math.floor((elapsed % MATCHA_DURATION) / MATCHA_DURATION * 6))
      drawMatcha(context, reducedMotion ? MATCHA_DURATION - 1 : elapsed, night)
      if (next !== shown) { shown = next; setStep(next) }
      if (isSceneReady() && elapsed >= 280) {
        setFading(true)
        window.setTimeout(() => {
          setVisible(false)
          window.dispatchEvent(new Event('cozy-loader-done'))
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
        <div className="matcha-loader-art"><canvas ref={canvas} width={480} height={360} aria-label="Animated matcha preparation: gathering, sifting, whisking, pouring milk and latte art" /></div>
        <div className="matcha-loader-copy">
          <span className="matcha-loader-eyebrow">{night ? 'A little evening ritual' : 'A little moment of calm'}</span>
          <h1>Preparing your matcha…</h1>
          <p>{error ?? matchaSteps[step]}</p>
          <div className="matcha-loader-steps" aria-hidden="true">{matchaSteps.map((label, index) => <span key={label} className={index <= step ? 'active' : ''} />)}</div>
          <span className="matcha-loader-destination">Next stop · {destination === 'cafe' ? 'Café' : destination === 'park' ? 'Cozy Park' : destination === 'garden' ? 'Garden' : destination === 'visual-system' ? 'Visual system' : 'Grocer'}</span>
          {error && <button onClick={() => location.reload()}>Reload scene</button>}
        </div>
      </div>
    </section>}
  </>
}
