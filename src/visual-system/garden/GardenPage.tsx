import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useState } from 'react'
import '../ui/styles.css'
import './garden.css'
import type { ParkLook } from '../park/park-look'
import { GARDEN_INGREDIENTS } from './garden-ingredients'
import { GardenScene } from './GardenScene'

const LOOKS: { id: ParkLook; label: string }[] = [
  { id: 'colour', label: 'Colour' },
  { id: 'clay', label: 'Clay' },
]

/** Design-system Garden showcase: handcrafted planter box, soil, small shovel & 13-ingredient 3-stage swiper. */
export function GardenPage() {
  const [look, setLook] = useState<ParkLook>('colour')
  const [index, setIndex] = useState(0)

  const current = GARDEN_INGREDIENTS[index]

  const prev = useCallback(() => {
    setIndex(i => (i - 1 + GARDEN_INGREDIENTS.length) % GARDEN_INGREDIENTS.length)
  }, [])

  const next = useCallback(() => {
    setIndex(i => (i + 1) % GARDEN_INGREDIENTS.length)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'ArrowRight') next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [prev, next])

  return (
    <div className={`vs-garden vs-garden--${look}`}>
      <header className="vs-garden-bar">
        <div>
          <h1 className="vs-garden-title">Garden</h1>
          <p className="vs-garden-sub">
            Wooden planter box, sculpted soil, small shovel &amp; 3-stage ingredient growth swiper
          </p>
        </div>

        <div className="vs-garden-toggle" role="group" aria-label="Surface look">
          {LOOKS.map(option => (
            <button
              key={option.id}
              type="button"
              aria-pressed={look === option.id}
              onClick={() => setLook(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>

      <div className="vs-garden-stage">
        <div className="vs-garden-stage-labels" aria-hidden="true">
          {current.stages.map((label, sIdx) => (
            <span key={label} className="vs-garden-stage-pill">
              Stage {sIdx + 1}: {label}
            </span>
          ))}
        </div>

        <Canvas
          shadows="soft"
          dpr={[1, 2]}
          camera={{ fov: 32, near: 0.2, far: 60, position: [0, 3.1, 6.2] }}
          gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
          role="img"
          aria-label={`Garden planter box showing 3 stages of ${current.name}`}
        >
          <GardenScene look={look} ingredientId={current.id} />
        </Canvas>
      </div>

      <footer className="vs-garden-swiper">
        <div className="vs-garden-swiper-nav">
          <button type="button" className="vs-garden-nav-btn" onClick={prev} aria-label="Previous ingredient">
            ◀ Prev
          </button>
          <div className="vs-garden-current-name">
            {index + 1} / {GARDEN_INGREDIENTS.length} · {current.name}
          </div>
          <button type="button" className="vs-garden-nav-btn" onClick={next} aria-label="Next ingredient">
            Next ▶
          </button>
        </div>

        <div className="vs-garden-pills" role="group" aria-label="Select ingredient">
          {GARDEN_INGREDIENTS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className="vs-garden-pill"
              aria-pressed={idx === index}
              onClick={() => setIndex(idx)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </footer>
    </div>
  )
}
