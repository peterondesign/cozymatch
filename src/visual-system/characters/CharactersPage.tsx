import { Canvas } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import leafPng from '../ui/assets/qte/png-atoms/step-leaf.png'
import '../ui/styles.css'
import './characters.css'
import type { CharacterLook } from './character-look'
import { CharacterScene } from './CharacterScene'

const LOOKS: { id: CharacterLook; label: string }[] = [
  { id: 'clay', label: 'Clay' },
  { id: 'colour', label: 'Colour' },
]

/** Procedurally generated characters with walk cycles, wave, and sit animations. */
export function CharactersPage() {
  const [look, setLook] = useState<CharacterLook>('clay')

  return (
    <div className={`vs-characters vs-characters--${look}`}>
      <header className="vs-characters-bar">
        <div>
          <h1 className="vs-characters-title">Characters</h1>
          <p className="vs-characters-sub">WebGL from code only: geometry, shaders and canvas-made textures</p>
        </div>
        <div className="vs-characters-toggle" role="group" aria-label="Character look">
          {LOOKS.map(option => (
            <button key={option.id} type="button" aria-pressed={look === option.id} onClick={() => setLook(option.id)}>
              {option.label}
            </button>
          ))}
        </div>
      </header>

      <div className="vs-characters-stage">
        <Canvas
          shadows="soft"
          dpr={[1, 1.75]}
          camera={{ fov: 45, near: 0.5, far: 90, position: [0, 0.9, 6.5] }}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
          role="img"
          aria-label="Procedurally generated characters with animations"
        >
          <CharacterScene look={look} />
        </Canvas>
      </div>
    </div>
  )
}
