import { useEffect, useRef, useState } from 'react'
import puckPng from '../assets/qte/png-atoms/pointer-puck.png'
import leafPng from '../assets/qte/png-atoms/step-leaf.png'

type QteArcMeterProps = {
  mode?: 'timing' | 'hold' | 'spin'
  /** When set, the puck follows this 0..1 value and the built-in animation and buttons are switched off. */
  value?: number
  /** Message for the feedback pill when the meter is driven by `value`. */
  feedback?: string | null
  onSuccess?: () => void
  onScore?: (score: number) => void
}

export function QteArcMeter({ mode = 'timing', value, feedback: drivenFeedback, onSuccess, onScore }: QteArcMeterProps) {
  const driven = value !== undefined
  const [orbPos, setOrbPos] = useState(0.2) // 0 to 1 along the arc
  const [isHolding, setIsHolding] = useState(false)
  const [charge, setCharge] = useState(0) // 0 to 1 for hold mode
  const [feedback, setFeedback] = useState<string | null>(null)
  const animRef = useRef<number | null>(null)

  // Target sweet spot zone along the arc (e.g. 0.45 to 0.65)
  const targetStart = 0.45
  const targetEnd = 0.65

  // Animate indicator oscillating or spinning in timing mode
  useEffect(() => {
    if (driven) return
    if (mode === 'hold' && !isHolding) {
      setCharge(c => Math.max(0, c - 0.05))
      return
    }

    let start = performance.now()
    const loop = (time: number) => {
      const elapsed = (time - start) / 1000
      if (mode === 'timing') {
        // Oscillate back and forth
        const pos = (Math.sin(elapsed * 2.8) + 1) / 2
        setOrbPos(pos)
      } else if (mode === 'hold' && isHolding) {
        setCharge(c => {
          const next = c + 0.016
          if (next >= 1) return 1
          return next
        })
      }
      animRef.current = requestAnimationFrame(loop)
    }

    animRef.current = requestAnimationFrame(loop)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
  }, [mode, isHolding, driven])

  const handleAction = () => {
    const current = mode === 'hold' ? charge : orbPos
    const inZone = current >= targetStart && current <= targetEnd
    const dist = Math.abs(current - (targetStart + targetEnd) / 2)
    const score = inZone ? Math.round(100 - dist * 100) : 30

    if (inZone) {
      setFeedback('PERFECT! ✨')
      onSuccess?.()
    } else {
      setFeedback('GOOD! 🌿')
    }

    onScore?.(score)
    setTimeout(() => setFeedback(null), 1200)
  }

  // Arc path math (radius 180, angle -140 deg to -40 deg)
  const currentVal = driven ? Math.max(0, Math.min(1, value)) : mode === 'hold' ? charge : orbPos
  const shownFeedback = driven ? drivenFeedback ?? null : feedback
  // Angle maps from -145° (left) to -35° (right)
  const angleDeg = -145 + currentVal * 110
  const angleRad = (angleDeg * Math.PI) / 180
  const r = 160
  const cx = 200
  // Centre of the circle the track is drawn on, so the puck rides the middle of the track
  const cy = 202
  const orbX = cx + r * Math.cos(angleRad)
  const orbY = cy + r * Math.sin(angleRad)

  return (
    <div className="cozy-qte-arc-widget" role="group" aria-label="Arc Rhythm Meter">
      {/* Curved SVG Gauge */}
      <div className="cozy-qte-arc-svg-container">
        <svg viewBox="0 0 400 170" width="100%" height="100%" className="cozy-qte-arc-svg" aria-hidden="true">
          <defs>
            {/* Background Arc Gradient */}
            <linearGradient id="arcBaseGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7ba53e" />
              <stop offset="50%" stopColor="#9fc75e" />
              <stop offset="100%" stopColor="#7ba53e" />
            </linearGradient>

            {/* Target Sweet Spot Glow */}
            <linearGradient id="arcSweetGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#c5e67e" />
              <stop offset="50%" stopColor="#e2f89c" />
              <stop offset="100%" stopColor="#c5e67e" />
            </linearGradient>

            {/* Filter for glowing sparks */}
            <filter id="sparkGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Radiating Spark Rays above the Sweet Spot */}
          <g filter="url(#sparkGlow)" opacity="0.9">
            <line x1="175" y1="28" x2="165" y2="14" stroke="#ffe58d" strokeWidth="3" strokeLinecap="round" />
            <line x1="200" y1="22" x2="200" y2="6" stroke="#ffe58d" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="225" y1="28" x2="235" y2="14" stroke="#ffe58d" strokeWidth="3" strokeLinecap="round" />
          </g>

          {/* Base Arc Track */}
          <path
            d="M 68 112 A 160 160 0 0 1 332 112"
            fill="none"
            stroke="url(#arcBaseGrad)"
            strokeWidth="24"
            strokeLinecap="round"
          />

          {/* White Outer Stroke Border */}
          <path
            d="M 68 112 A 160 160 0 0 1 332 112"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.8"
          />

          {/* Sweet Spot Target Segment */}
          <path
            d="M 152 46 A 160 160 0 0 1 248 46"
            fill="none"
            stroke="url(#arcSweetGrad)"
            strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray="4 2"
          />

          {/* Moving Leaf Indicator Puck */}
        </svg>
        <img
          src={puckPng}
          alt=""
          className="cozy-qte-arc-puck"
          style={{ left: `${(orbX / 400) * 100}%`, top: `${(orbY / 170) * 100}%` }}
          draggable={false}
        />
        {mode === 'timing' && (
          <img src={leafPng} alt="" className="cozy-qte-arc-leaf" draggable={false} />
        )}
      </div>

      {/* Floating Feedback Popup */}
      {shownFeedback && (
        <div className="cozy-qte-feedback-pill" aria-live="polite">
          {shownFeedback}
        </div>
      )}

      {/* Interactive Trigger Button */}
      {!driven && <div className="cozy-qte-arc-controls">
        {mode === 'timing' && (
          <button
            type="button"
            className="cozy-qte-trigger-btn"
            onClick={handleAction}
          >
            <span>Tap on Beat!</span>
          </button>
        )}

        {mode === 'hold' && (
          <button
            type="button"
            className={`cozy-qte-trigger-btn ${isHolding ? 'is-holding' : ''}`}
            onMouseDown={() => setIsHolding(true)}
            onMouseUp={() => {
              setIsHolding(false)
              handleAction()
            }}
            onTouchStart={() => setIsHolding(true)}
            onTouchEnd={() => {
              setIsHolding(false)
              handleAction()
            }}
          >
            <span>{isHolding ? 'Release in Green!' : 'Hold to Whisk'}</span>
          </button>
        )}
      </div>}
    </div>
  )
}
