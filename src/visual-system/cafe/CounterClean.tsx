import { useEffect, useState, type PointerEvent } from 'react'
import { playSfx } from '../../sfx'

const stains = [[16, 26], [48, 34], [80, 25], [32, 70], [69, 72]]

export function CounterClean({ onComplete }: { onComplete: () => void }) {
  const [clean, setClean] = useState<number[]>([])
  const [hand, setHand] = useState([50, 85])
  const done = clean.length === stains.length
  useEffect(() => {
    if (!done) return
    playSfx('levelUp')
    const timer = window.setTimeout(onComplete, 900)
    return () => window.clearTimeout(timer)
  }, [done, onComplete])
  function wipe(x: number, y: number) {
    setHand([x, y])
    setClean(prev => [...new Set([...prev, ...stains.flatMap(([sx, sy], i) =>
      Math.hypot(sx - x, (sy - y) * 0.7) < 16 ? [i] : [])])])
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    wipe((e.clientX - box.left) / box.width * 100, (e.clientY - box.top) / box.height * 100)
  }
  return <section className="counter-clean">
    <h2 aria-live="polite">{done ? 'Sparkling clean!' : `Wipe the counter · ${clean.length}/${stains.length}`}</h2>
    <button className={done ? 'is-clean' : ''} aria-label="Drag the cloth, tap a spill, or press Space to wipe"
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e) }}
      onClick={e => {
        const next = stains.find((_, i) => !clean.includes(i))
        if (e.detail === 0 && next) wipe(next[0], next[1])
      }}>
      {stains.map(([x, y], i) => <i key={i} className={clean.includes(i) ? 'sparkle' : 'spill'}
        style={{ left: `${x}%`, top: `${y}%` }}>{clean.includes(i) && '✦'}</i>)}
      <span className="wipe-cloth" style={{ left: `${hand[0]}%`, top: `${hand[1]}%` }} aria-hidden>
        <svg viewBox="0 0 112 154" fill="none">
          <defs>
            <linearGradient id="wipe-skin" x2=".9" y2=".45">
              <stop stopColor="#ba7246"/><stop offset=".43" stopColor="#fac695"/><stop offset="1" stopColor="#da8954"/>
            </linearGradient>
          </defs>
          <path fill="url(#wipe-skin)" stroke="#ab6139" strokeWidth="2" d="M39 103Q36 86 24 76L8 57C2 48 11 42 18 48L30 58 23 23C21 13 34 11 37 21L43 44 41 12C40 1 55 1 56 12L58 42 60 15C61 5 74 6 74 17L73 46 78 27C80 19 92 21 91 31L88 65Q87 82 83 91L86 107Z"/>
          <path stroke="#ffe0bb" strokeWidth="4" strokeLinecap="round" d="M30 22L32 30M48 12L49 21M67 16L67 23M85 29L84 34"/>
          <path fill="#487859" d="M32 102L91 97 105 154H28Z"/>
          <rect x="29" y="94" width="64" height="19" rx="8" fill="#ffedbe" transform="rotate(-5 29 94)"/>
        </svg>
      </span>
    </button>
    <small>Drag the cloth or tap each spill</small>
  </section>
}
