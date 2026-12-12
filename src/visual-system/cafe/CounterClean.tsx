import { useEffect } from 'react'
import { COUNTER_MESSES, type CounterCleanProgress } from './stall/CounterClean3D'

/**
 * Lightweight, non-intrusive HUD bar layered cleanly beneath the live 3D wooden café counter
 * while the player scrubs real 3D spills directly on the counter surface.
 */
export function CounterClean({
  progress,
  onWipeNext,
}: {
  progress: CounterCleanProgress
  onWipeNext: () => void
}) {
  const total = progress.total || COUNTER_MESSES.length
  const pct = Math.round(Math.min(100, Math.max(0, (progress.cleaned / total) * 100)))

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return
      if ((event.target as HTMLElement)?.tagName === 'BUTTON') return
      event.preventDefault()
      onWipeNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onWipeNext])

  return (
    <section className={`counter-clean-hud${progress.done ? ' is-clean' : ''}`} aria-label="Clean café counter">
      <div className="counter-clean-pill">
        <div className="counter-clean-row">
          <h2 aria-live="polite">
            {progress.done ? '✦ Sparkling clean!' : `🧽 Wipe the counter · ${progress.cleaned}/${total}`}
          </h2>
          {!progress.done && (
            <button type="button" className="counter-clean-assist" onClick={onWipeNext}>
              Wipe spot
            </button>
          )}
        </div>
        <div className="counter-clean-meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <small>
          {progress.done
            ? 'The oak counter gleams like new!'
            : 'Swipe across the wooden counter with your cloth to scrub spills shiny'}
        </small>
      </div>
    </section>
  )
}
