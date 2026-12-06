import { Canvas } from '@react-three/fiber'
import { useMemo, useReducer, useState } from 'react'
import leafPng from '../ui/assets/qte/png-atoms/step-leaf.png'
import '../ui/styles.css'
import './cafe.css'
import type { Look } from './stall/look'
import { StallScene } from './stall/StallScene'
import { createWhiskState, resetWhisk, type Mode } from './stall/whiskState'
import { WhiskHud } from './WhiskHud'
import { RECIPES } from '../../cafe/recipes'
import { cafeSessionReducer, createCafeSession } from '../../game/scenes/cafe/cafeSession'

const LOOKS: { id: Look; label: string }[] = [
  { id: 'clay', label: 'Clay' },
  { id: 'colour', label: 'Colour' },
]

/** The café stall as a WebGL scene made only of code: geometry, shaders and canvas-drawn textures. */
export function CafePage() {
  const [look, setLook] = useState<Look>('clay')
  const [mode, setMode] = useState<Mode>('stall')
  const whisk = useMemo(createWhiskState, [])
  const [session, dispatchSession] = useReducer(
    cafeSessionReducer,
    RECIPES[0],
    recipe => createCafeSession(recipe),
  )
  const currentSessionRecipe = session.recipe
  const sessionProgress = `${session.stepIndex + 1} / ${currentSessionRecipe.steps.length}`

  const restart = () => resetWhisk(whisk)
  const startWhisking = () => {
    restart()
    dispatchSession({ type: 'customer-ready' })
    dispatchSession({ type: 'start-recipe' })
    setMode('whisk')
  }

  const closeWhisking = () => {
    const nextRecipe = RECIPES[(session.orderIndex + 1) % RECIPES.length]
    dispatchSession({ type: 'next-order', recipe: nextRecipe })
    setMode('stall')
  }

  return (
    <div className={`vs-cafe vs-cafe--${look}`}>
      <header className="vs-cafe-bar">
        <div>
          <h1 className="vs-cafe-title">Café stall</h1>
          <p className="vs-cafe-sub">
            {currentSessionRecipe.name} · Step {sessionProgress}
          </p>
        </div>
        <div className="vs-cafe-header-right">
          <div className="vs-cafe-toggle" role="group" aria-label="Surface look">
          {LOOKS.map(option => (
            <button key={option.id} type="button" aria-pressed={look === option.id} onClick={() => setLook(option.id)}>
              {option.label}
            </button>
          ))}
          </div>
        </div>
      </header>

      <div className={`vs-cafe-stage ${mode === 'whisk' ? 'is-whisking' : ''}`}>
        <Canvas
          shadows="soft"
          dpr={[1, 1.75]}
          camera={{ fov: 15, near: 0.5, far: 90, position: [0, 6.5, 21.4] }}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
          role="img"
          aria-label="Matcha café stall with a bowl, whisk, tins, lucky cat and lanterns"
        >
          <StallScene look={look} mode={mode} whisk={whisk} />
        </Canvas>

        {mode === 'stall' ? (
          <div className="cozy-qte-center-action">
            <button type="button" className="cozy-qte-primary-action-btn" onClick={startWhisking}>
              <img src={leafPng} alt="" width={26} height={26} draggable={false} />
              <span>Whisk</span>
            </button>
          </div>
        ) : (
          <WhiskHud whisk={whisk} onClose={closeWhisking} onAgain={restart} />
        )}
      </div>
    </div>
  )
}
