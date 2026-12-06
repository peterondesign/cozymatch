import { useEffect, useState } from 'react'
import * as THREE from 'three'
import './conversation.css'

const projected = new THREE.Vector3()

/**
 * For drei's `<Html calculatePosition>`: follows the speaker but keeps the bubble on screen and
 * clear of the top HUD, however the camera frames them.
 */
export function clampedBubblePosition(margin: { top: number; side: number; bottom: number }) {
  return (el: THREE.Object3D, camera: THREE.Camera, size: { width: number; height: number }) => {
    projected.setFromMatrixPosition(el.matrixWorld).project(camera)
    const x = (projected.x * 0.5 + 0.5) * size.width
    const y = (-projected.y * 0.5 + 0.5) * size.height
    return [
      Math.min(size.width - margin.side, Math.max(margin.side, x)),
      Math.min(size.height - margin.bottom, Math.max(margin.top, y)),
    ]
  }
}

const CHARS_PER_SECOND = 38

/** A small rounded bubble that types a line out above whoever is speaking. */
export function NPCSpeechBubble({
  name,
  text,
  speaker = 'npc',
  typing = true,
  onTyped,
}: {
  name?: string
  text: string
  /** The player's own lines take the matcha tint and point the other way */
  speaker?: 'npc' | 'player'
  typing?: boolean
  onTyped?: () => void
}) {
  const [shown, setShown] = useState(typing ? 0 : text.length)

  useEffect(() => {
    if (!typing) {
      setShown(text.length)
      onTyped?.()
      return
    }
    setShown(0)
    const start = performance.now()
    let raf = 0
    const tick = () => {
      const count = Math.min(text.length, Math.floor(((performance.now() - start) / 1000) * CHARS_PER_SECOND))
      setShown(count)
      if (count < text.length) raf = requestAnimationFrame(tick)
      else onTyped?.()
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, typing])

  return (
    <div className={`vs-speech is-${speaker}`} role="status" aria-live="polite">
      {name && <span className="vs-speech-name">{name}</span>}
      <p className="vs-speech-text">
        <span aria-hidden>{text.slice(0, shown)}</span>
        <span className="vs-speech-ghost" aria-hidden>{text.slice(shown)}</span>
        <span className="vs-sr-only">{text}</span>
      </p>
    </div>
  )
}
