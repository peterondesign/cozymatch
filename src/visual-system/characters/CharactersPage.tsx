import { Canvas } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import '../ui/styles.css'
import './characters.css'
import type { CharacterLook } from './character-look'
import type { AnimationState, Direction8 } from './character-animations'
import { CHARACTER_PROFILES } from './character-geometry'
import { CharacterScene, type CharacterViewMode } from './CharacterScene'

const LOOKS: { id: CharacterLook; label: string }[] = [
  { id: 'clay', label: 'Clay' },
  { id: 'colour', label: 'Colour' },
]

const VIEW_MODES: { id: CharacterViewMode; label: string }[] = [
  { id: 'lineup', label: 'Lineup' },
  { id: 'turnaround', label: 'Turnaround (Ortho)' },
]

const ANIMATIONS: { id: AnimationState; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'wave', label: 'Wave' },
  { id: 'sit', label: 'Sit' },
]

const COMPASS_GRID: (Direction8 | null)[] = [
  'nw', 'n', 'ne',
  'w', null, 'e',
  'sw', 's', 'se',
]

function getInitialParams() {
  if (typeof window === 'undefined') {
    return { look: 'clay' as CharacterLook, viewMode: 'lineup' as CharacterViewMode, charIndex: 0 }
  }
  const sp = new URLSearchParams(window.location.search)
  const look: CharacterLook = sp.get('look') === 'colour' ? 'colour' : 'clay'
  const viewMode: CharacterViewMode = sp.get('mode') === 'turnaround' ? 'turnaround' : 'lineup'
  const rawChar = Number(sp.get('char') ?? '0')
  const charIndex = Number.isFinite(rawChar) ? Math.max(0, Math.min(CHARACTER_PROFILES.length - 1, rawChar)) : 0
  return { look, viewMode, charIndex }
}

/** Procedurally generated characters with orthographic turnaround, walk cycles, 8-way movement, wave, and sit animations. */
export function CharactersPage() {
  const initial = useMemo(() => getInitialParams(), [])
  const [look, setLook] = useState<CharacterLook>(initial.look)
  const [viewMode, setViewMode] = useState<CharacterViewMode>(initial.viewMode)
  const [selectedIndex, setSelectedIndex] = useState<number>(initial.charIndex)
  const [animationState, setAnimationState] = useState<AnimationState>('idle')
  const [direction, setDirection] = useState<Direction8>('s')

  const handleDirectionClick = (dir: Direction8) => {
    setDirection(dir)
    setAnimationState(`walk-${dir}`)
  }

  const activeBaseAnim: AnimationState = animationState.startsWith('walk') ? 'walk' : animationState

  return (
    <div className={`vs-characters vs-characters--${look} vs-characters--${viewMode}`}>
      <header className="vs-characters-bar">
        <div>
          <h1 className="vs-characters-title">Characters</h1>
          <p className="vs-characters-sub">
            Parametric WebGL geometry, orthographic turnaround &amp; articulated animations
          </p>
        </div>

        <div className="vs-characters-controls">
          <div className="vs-characters-toggle" role="group" aria-label="View mode">
            {VIEW_MODES.map(option => (
              <button
                key={option.id}
                type="button"
                aria-pressed={viewMode === option.id}
                onClick={() => setViewMode(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="vs-characters-toggle" role="group" aria-label="Character look">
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
        </div>
      </header>

      {viewMode === 'turnaround' && (
        <div className="vs-turnaround-headers" aria-hidden="true">
          <span>Front (0°)</span>
          <span>Three-Quarter (45°)</span>
          <span>Side (90°)</span>
          <span>Back (180°)</span>
        </div>
      )}

      <div className="vs-characters-stage">
        <Canvas
          key={viewMode}
          shadows="soft"
          dpr={[1, 2]}
          orthographic={viewMode === 'turnaround'}
          camera={
            viewMode === 'turnaround'
              ? { zoom: 180, near: 0.1, far: 50, position: [0, 0.80, 10] }
              : { fov: 36, near: 0.2, far: 90, position: [0, 1.35, 5.8] }
          }
          gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
          role="img"
          aria-label="Procedurally generated characters with animations"
        >
          <CharacterScene
            look={look}
            viewMode={viewMode}
            selectedIndex={selectedIndex}
            animationState={animationState}
            direction={direction}
          />
        </Canvas>
      </div>

      <footer className="vs-characters-dock">
        {viewMode === 'turnaround' ? (
          <div className="vs-dock-panel">
            <span className="vs-dock-label">Character</span>
            <div className="vs-characters-toggle" role="group" aria-label="Select character">
              {CHARACTER_PROFILES.map((profile, idx) => (
                <button
                  key={profile.id}
                  type="button"
                  aria-pressed={selectedIndex === idx}
                  onClick={() => setSelectedIndex(idx)}
                >
                  {profile.name}: {profile.description}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="vs-dock-panel">
              <span className="vs-dock-label">Animation</span>
              <div className="vs-characters-toggle" role="group" aria-label="Animation state">
                {ANIMATIONS.map(anim => (
                  <button
                    key={anim.id}
                    type="button"
                    aria-pressed={activeBaseAnim === anim.id}
                    onClick={() => setAnimationState(anim.id === 'walk' ? `walk-${direction}` : anim.id)}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="vs-dock-panel">
              <span className="vs-dock-label">8-Way Direction</span>
              <div className="vs-compass-grid" role="group" aria-label="8-directional movement">
                {COMPASS_GRID.map((dir, i) =>
                  dir ? (
                    <button
                      key={dir}
                      type="button"
                      className="vs-compass-btn"
                      aria-pressed={direction === dir && animationState.startsWith('walk')}
                      onClick={() => handleDirectionClick(dir)}
                    >
                      {dir.toUpperCase()}
                    </button>
                  ) : (
                    <button
                      key={`center-${i}`}
                      type="button"
                      className="vs-compass-btn vs-compass-center"
                      aria-pressed={animationState === 'idle'}
                      onClick={() => setAnimationState('idle')}
                      title="Stop / Idle"
                    >
                      •
                    </button>
                  ),
                )}
              </div>
            </div>
          </>
        )}
      </footer>
    </div>
  )
}
