import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import * as THREE from 'three'
import { Character } from '../../characters/character-props'
import { CharacterLookContext } from '../../characters/character-look'
import { CHARACTER_PROFILES } from '../../characters/character-geometry'
import type { AnimationState } from '../../characters/character-animations'
import { ARRIVAL_PATH, CUSTOMER_SCALE } from './world'

export type CustomerReaction = 'none' | 'happy' | 'sad'

/** Matches the walk cycle's stride at the customer's size */
const WALK_SPEED = 1.95 * CUSTOMER_SCALE
const scratch = new THREE.Vector3()

/**
 * A guest who walks up the park path to the counter, turns to face the barista, waits,
 * reacts to the drink and walks back into the park. Uses the same characters as the park.
 */
export function CafeCustomer({
  present,
  profileIndex,
  reaction,
  onArrive,
}: {
  present: boolean
  profileIndex: number
  reaction: CustomerReaction
  onArrive?: () => void
}) {
  const root = useRef<THREE.Group>(null)
  const sim = useRef({ distance: 0, yaw: Math.PI, arrived: false, wasPresent: false, reactedAt: -1 })
  const arriveRef = useRef(onArrive)
  arriveRef.current = onArrive
  const [animation, setAnimation] = useState<AnimationState>('walk')
  const [shown, setShown] = useState(false)

  const legs = ARRIVAL_PATH.slice(1).map((point, i) => point.distanceTo(ARRIVAL_PATH[i]))
  const total = legs.reduce((a, b) => a + b, 0)

  useFrame((state, rawDt) => {
    const g = root.current
    if (!g) return
    const dt = Math.min(rawDt, 0.05)
    const s = sim.current
    const t = state.clock.elapsedTime

    if (present && !s.wasPresent) {
      s.distance = 0
      s.arrived = false
      s.reactedAt = -1
      setShown(true)
    }
    s.wasPresent = present

    // Walk along the path: forwards to arrive, backwards to leave
    const goal = present ? total : 0
    const moving = Math.abs(goal - s.distance) > 0.02
    if (moving) s.distance = THREE.MathUtils.clamp(s.distance + Math.sign(goal - s.distance) * WALK_SPEED * dt, 0, total)

    let along = s.distance
    let leg = 0
    while (leg < legs.length - 1 && along > legs[leg]) {
      along -= legs[leg]
      leg += 1
    }
    const from = ARRIVAL_PATH[leg]
    const to = ARRIVAL_PATH[leg + 1]
    g.position.lerpVectors(from, to, Math.min(1, along / legs[leg]))

    let yawGoal = 0
    if (moving) {
      scratch.subVectors(to, from)
      if (!present) scratch.negate()
      yawGoal = Math.atan2(scratch.x, scratch.z)
    } else if (reaction === 'sad') {
      // A small disappointed head shake
      yawGoal = Math.sin(t * 7) * 0.22 * Math.max(0, 1 - (t - s.reactedAt) / 1.6)
    }
    let delta = yawGoal - s.yaw
    delta = Math.atan2(Math.sin(delta), Math.cos(delta))
    s.yaw += delta * (1 - Math.exp(-8 * dt))
    g.rotation.y = s.yaw

    if (present && !moving && !s.arrived) {
      s.arrived = true
      arriveRef.current?.()
    }
    if (reaction !== 'none' && s.reactedAt < 0) s.reactedAt = t
    if (reaction === 'none') s.reactedAt = -1

    const next: AnimationState = moving ? 'walk' : reaction === 'happy' && t - s.reactedAt < 2.4 ? 'wave' : 'idle'
    if (next !== animation) setAnimation(next)
    if (!present && !moving && shown) setShown(false)
  })

  return (
    <group ref={root} visible={shown} scale={CUSTOMER_SCALE} position={ARRIVAL_PATH[0]}>
      <CharacterLookContext.Provider value="colour">
        <Character profile={CHARACTER_PROFILES[profileIndex % CHARACTER_PROFILES.length]} animationState={animation} />
      </CharacterLookContext.Provider>
    </group>
  )
}
