import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import * as THREE from 'three'

/**
 * Moves the scene's own camera into a three-quarter, over-the-shoulder view of two characters and,
 * when the conversation ends, back to exactly where it was. The orbit controls are paused in
 * between, so nothing else can fight over the camera.
 */

export interface ConversationFocus {
  player: THREE.Vector3
  npc: THREE.Vector3
}

interface CameraSnapshot {
  position: THREE.Vector3
  quaternion: THREE.Quaternion
  target: THREE.Vector3
  zoom: number
  fov: number
}

type OrbitLike = { target: THREE.Vector3; enabled: boolean; update: () => void }

const EYE_HEIGHT = 1.12
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const DISTANCE = 4.2
const HEIGHT = 1.85
/** The preferred three-quarter angle away from straight behind the player */
const THREE_QUARTER = 0.5

export interface ShotChoice {
  angle: number
  distance: number
}

/**
 * Picks the shot: a three-quarter view over the player's shoulder, orbiting round the pair until it
 * finds a spot on open ground with a clear line of sight, looking at a point between the two that
 * leans towards the person being spoken to. Once chosen, `locked` keeps the camera there.
 */
export function composeConversationShot(
  focus: ConversationFocus,
  isClear: (x: number, z: number, y: number, sightline?: boolean) => boolean,
  position: THREE.Vector3,
  target: THREE.Vector3,
  locked?: ShotChoice | null,
): ShotChoice {
  const { player, npc } = focus
  const dx = npc.x - player.x
  const dz = npc.z - player.z
  const len = Math.hypot(dx, dz) || 1
  // "Behind the player" and its perpendicular
  const bx = -dx / len
  const bz = -dz / len
  const baseY = Math.max(player.y, npc.y)
  const y = baseY + HEIGHT
  const midX = player.x + dx * 0.55
  const midZ = player.z + dz * 0.55
  const place = ({ angle, distance }: ShotChoice) => [
    midX + (bx * Math.cos(angle) + bz * Math.sin(angle)) * distance,
    midZ + (bz * Math.cos(angle) - bx * Math.sin(angle)) * distance,
  ]

  let choice = locked ?? null
  if (!choice) {
    let best = -Infinity
    // Three-quarter first, then wider; side-on two-shots are the fallback when scenery crowds the back
    for (const angle of [THREE_QUARTER, -THREE_QUARTER, 0.75, -0.75, 0.25, -0.25, 1.05, -1.05, 1.4, -1.4, 1.7, -1.7]) {
      for (const distance of [DISTANCE, DISTANCE * 0.85, DISTANCE * 0.7]) {
        const [x, z] = place({ angle, distance })
        let sight = 0
        for (let i = 1; i <= 5; i++) {
          const t = i / 6
          if (isClear(x + (midX - x) * t, z + (midZ - z) * t, y + (baseY + 1 - y) * t, true)) sight++
        }
        // Clear ground and sightline first, then the classic three-quarter, a longer lens and the park's usual side
        const score = (isClear(x, z, y) ? 12 : 0) + sight * 2 - Math.abs(Math.abs(angle) - THREE_QUARTER) * 3
          + distance * 0.6 + (z - midZ) * 0.15
        if (score > best) {
          best = score
          choice = { angle, distance }
        }
      }
    }
  }
  const [x, z] = place(choice!)
  position.set(x, y, z)
  target.set(midX, baseY + EYE_HEIGHT * 0.96, midZ)
  return choice!
}

export function ConversationCamera({
  active,
  focusRef,
  isClear = () => true,
  fov = 30,
  onSettled,
}: {
  active: boolean
  focusRef: RefObject<ConversationFocus | null>
  isClear?: (x: number, z: number, y: number, sightline?: boolean) => boolean
  fov?: number
  onSettled?: (state: 'framed' | 'restored') => void
}) {
  const camera = useThree(state => state.camera) as THREE.PerspectiveCamera
  const controls = useThree(state => state.controls) as unknown as OrbitLike | null
  const saved = useRef<CameraSnapshot | null>(null)
  const motion = useRef<{ mode: 'idle' | 'in' | 'hold' | 'out'; t: number; fromPos: THREE.Vector3; fromTarget: THREE.Vector3; fromFov: number }>({
    mode: 'idle',
    t: 0,
    fromPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    fromFov: 30,
  })
  const lookAt = useRef(new THREE.Vector3())
  const shotPos = useRef(new THREE.Vector3())
  const shotTarget = useRef(new THREE.Vector3())
  const side = useRef<ShotChoice | null>(null)
  const settledRef = useRef(onSettled)
  settledRef.current = onSettled

  useEffect(() => {
    const m = motion.current
    if (active && (m.mode === 'idle' || m.mode === 'out')) {
      if (m.mode === 'idle') {
        saved.current = {
          position: camera.position.clone(),
          quaternion: camera.quaternion.clone(),
          target: controls ? controls.target.clone() : new THREE.Vector3(),
          zoom: camera.zoom,
          fov: camera.fov,
        }
        lookAt.current.copy(saved.current.target)
      }
      if (controls) controls.enabled = false
      m.fromPos.copy(camera.position)
      m.fromTarget.copy(lookAt.current)
      m.fromFov = camera.fov
      m.mode = 'in'
      m.t = 0
      side.current = null
    } else if (!active && (m.mode === 'in' || m.mode === 'hold')) {
      m.fromPos.copy(camera.position)
      m.fromTarget.copy(lookAt.current)
      m.fromFov = camera.fov
      m.mode = 'out'
      m.t = 0
    }
  }, [active, camera, controls])

  // Never leave the orbit controls switched off
  useEffect(() => () => {
    if (controls) controls.enabled = true
  }, [controls])

  useFrame((_, dt) => {
    const m = motion.current
    if (m.mode === 'idle') return
    const step = Math.min(dt, 0.05)

    if (m.mode === 'out') {
      const snap = saved.current
      if (!snap) {
        m.mode = 'idle'
        return
      }
      m.t = Math.min(1, m.t + step / 1.35)
      const e = ease(m.t)
      camera.position.lerpVectors(m.fromPos, snap.position, e)
      lookAt.current.lerpVectors(m.fromTarget, snap.target, e)
      camera.fov = THREE.MathUtils.lerp(m.fromFov, snap.fov, e)
      camera.lookAt(lookAt.current)
      camera.updateProjectionMatrix()
      if (m.t >= 1) {
        camera.position.copy(snap.position)
        camera.quaternion.copy(snap.quaternion)
        camera.zoom = snap.zoom
        camera.fov = snap.fov
        camera.updateProjectionMatrix()
        if (controls) {
          controls.target.copy(snap.target)
          controls.enabled = true
          controls.update()
        }
        saved.current = null
        m.mode = 'idle'
        settledRef.current?.('restored')
      }
      return
    }

    const focus = focusRef.current
    if (!focus) return
    side.current = composeConversationShot(focus, isClear, shotPos.current, shotTarget.current, side.current)

    if (m.mode === 'in') {
      m.t = Math.min(1, m.t + step / 1.5)
      const e = ease(m.t)
      camera.position.lerpVectors(m.fromPos, shotPos.current, e)
      lookAt.current.lerpVectors(m.fromTarget, shotTarget.current, e)
      camera.fov = THREE.MathUtils.lerp(m.fromFov, fov, e)
      if (m.t >= 1) {
        m.mode = 'hold'
        settledRef.current?.('framed')
      }
    } else {
      // Hold the frame, drifting gently if the characters shift their weight
      const k = 1 - Math.exp(-step * 3)
      camera.position.lerp(shotPos.current, k)
      lookAt.current.lerp(shotTarget.current, k)
    }
    camera.lookAt(lookAt.current)
    camera.updateProjectionMatrix()
  })

  return null
}
