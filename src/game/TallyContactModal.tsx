import { useEffect, useState } from 'react'
import { TALLY_OPEN_EVENT } from './gameData'

export function TallyContactModal() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const openModal = () => setOpen(true)
    window.addEventListener(TALLY_OPEN_EVENT, openModal)
    return () => window.removeEventListener(TALLY_OPEN_EVENT, openModal)
  }, [])

  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape, true)
    return () => window.removeEventListener('keydown', closeOnEscape, true)
  }, [open])

  if (!open) return null

  return (
    <div
      className="cozy-tally-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Contact Cozy Matcha Café"
      onMouseDown={event => {
        if (event.target === event.currentTarget) setOpen(false)
      }}
    >
      <section className="cozy-tally-modal">
        <header className="cozy-tally-header">
          <div>
            <span className="cozy-tally-kicker">COZY MATCHA CAFÉ</span>
            <strong>Contact us</strong>
          </div>
          <button
            type="button"
            className="cozy-tally-close"
            aria-label="Close contact form"
            autoFocus
            onClick={() => setOpen(false)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <span>Close</span>
          </button>
        </header>
        <iframe
          className="cozy-tally-frame"
          src="https://tally.so/r/810XRA?hideTitle=1&hideCover=1&transparentBackground=1&alignLeft=1"
          title="Contact Cozy Matcha Café"
          allow="camera *; microphone *"
        />
      </section>
    </div>
  )
}
