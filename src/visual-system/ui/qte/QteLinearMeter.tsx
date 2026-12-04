import { useState } from 'react'

type QteLinearMeterProps = {
  title?: string
  subtitle?: string
  targetPercent?: number
  onComplete?: (score: number) => void
}

export function QteLinearMeter({
  title = 'Sift Matcha',
  subtitle = 'Gently shake to sift a fine powder',
  targetPercent = 75,
  onComplete,
}: QteLinearMeterProps) {
  const [progress, setProgress] = useState(25)
  const [feedback, setFeedback] = useState<string | null>(null)

  const handleTap = () => {
    setProgress(prev => {
      const next = Math.min(100, prev + 14)
      if (next >= 100) {
        setFeedback('COMPLETE! ✨')
        onComplete?.(100)
        setTimeout(() => setFeedback(null), 1200)
      } else if (Math.abs(next - targetPercent) < 10) {
        setFeedback('GREAT CADENCE! 🌿')
        setTimeout(() => setFeedback(null), 800)
      }
      return next
    })
  }

  const handleReset = () => {
    setProgress(15)
  }

  return (
    <div className="cozy-qte-linear-slider-panel" aria-label={`Linear QTE Slider: ${title}`}>
      {/* Icon Slot */}
      <div className="cozy-qte-linear-icon-slot" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
          <path
            d="M16 28C16 28 8 20 8 13C8 6 16 3 24 4C26 12 23 20 16 28Z"
            fill="url(#linearLeafGrad)"
            stroke="#47691d"
            strokeWidth="1.5"
          />
          <defs>
            <linearGradient id="linearLeafGrad" x1="8" y1="4" x2="24" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9fc65f" />
              <stop offset="100%" stopColor="#678f2d" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Label & Instructions */}
      <div className="cozy-qte-linear-text">
        <h4 className="cozy-qte-linear-title">{title}</h4>
        <p className="cozy-qte-linear-subtitle">{subtitle}</p>
      </div>

      {/* Recessed Sliding Track */}
      <div className="cozy-qte-linear-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <div
          className="cozy-qte-linear-fill"
          style={{ width: `${progress}%` }}
        >
          {/* Sliding Leaf Indicator Puck */}
          <span className="cozy-qte-linear-puck" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" fill="#ffffff" filter="drop-shadow(0 2px 3px rgba(60,40,15,0.25))" />
              <path d="M8 16C8 16 7 12 10 9C13 6 17 7 17 7C17 11 14 15 8 16Z" fill="#759c38" />
            </svg>
          </span>
        </div>
      </div>

      {/* Tap Action Button */}
      <button
        type="button"
        className="cozy-qte-linear-tap-btn"
        onClick={handleTap}
      >
        <span>Shake / Sift</span>
      </button>

      {/* Reset button */}
      {progress >= 100 && (
        <button
          type="button"
          className="cozy-qte-linear-reset-btn"
          onClick={handleReset}
          title="Try again"
        >
          ↺
        </button>
      )}

      {/* Feedback floating pill */}
      {feedback && (
        <div className="cozy-qte-feedback-pill" aria-live="polite">
          {feedback}
        </div>
      )}
    </div>
  )
}
