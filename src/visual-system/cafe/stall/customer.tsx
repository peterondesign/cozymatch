import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import * as THREE from 'three'
import { Character } from '../../characters/character-props'
import { CharacterLookContext } from '../../characters/character-look'
import { GUEST_PROFILES } from '../../characters/character-profiles'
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
  drinkColor,
  drinkVessel,
  onArrive,
  onDeparted,
}: {
  present: boolean
  profileIndex: number
  reaction: CustomerReaction
  drinkColor?: string
  drinkVessel?: 'bowl' | 'glass' | 'cup'
  onArrive?: () => void
  onDeparted?: () => void
}) {
  const root = useRef<THREE.Group>(null)
  const sim = useRef({ distance: 0, yaw: Math.PI, arrived: false, wasPresent: false, reactedAt: -1, departing: false })
  const arriveRef = useRef(onArrive)
  arriveRef.current = onArrive
  const departRef = useRef(onDeparted)
  departRef.current = onDeparted
  const [animation, setAnimation] = useState<AnimationState>('walk')
  const [shown, setShown] = useState(false)
  const [holdingDrink, setHoldingDrink] = useState(false)
  const [lockedProfile, setLockedProfile] = useState(profileIndex)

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
      s.departing = false
      s.reactedAt = -1
      setLockedProfile(profileIndex)
      setHoldingDrink(false)
      setShown(true)
    }
    if (!present && s.wasPresent) {
      s.departing = true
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
    if (reaction !== 'none' && s.reactedAt < 0) {
      s.reactedAt = t
      if (reaction === 'happy') setHoldingDrink(true)
    }
    if (reaction === 'none' && !s.departing) s.reactedAt = -1

    const next: AnimationState = moving ? 'walk' : reaction === 'happy' && t - s.reactedAt < 2.4 ? 'wave' : 'idle'
    if (next !== animation) setAnimation(next)
    if (!present && !moving && shown) {
      setShown(false)
      setHoldingDrink(false)
      if (s.departing) {
        s.departing = false
        departRef.current?.()
      }
    }
  })

  return (
    <group ref={root} visible={shown} scale={CUSTOMER_SCALE} position={ARRIVAL_PATH[0]}>
      <CharacterLookContext.Provider value="colour">
        <Character profile={GUEST_PROFILES[lockedProfile % GUEST_PROFILES.length]} animationState={animation} />
      </CharacterLookContext.Provider>
      {/* Customer physically takes and holds the finished drink in their hand as they react and walk away */}
      {holdingDrink && (
        <group position={[-0.22, 0.94, 0.24]} rotation={[0.08, 0, -0.06]}>
          {drinkVessel === 'bowl' ? (
            <>
              <mesh castShadow>
                <cylinderGeometry args={[0.11, 0.065, 0.11, 20]} />
                <meshStandardMaterial color="#f0e6d2" roughness={0.65} />
              </mesh>
              <mesh position={[0, 0.045, 0]}>
                <cylinderGeometry args={[0.095, 0.095, 0.02, 18]} />
                <meshStandardMaterial color={drinkColor ?? '#7fa83a'} roughness={0.3} />
              </mesh>
            </>
          ) : (
            <>
              <mesh castShadow>
                <cylinderGeometry args={[0.082, 0.068, drinkVessel === 'cup' ? 0.14 : 0.22, 20]} />
                <meshPhysicalMaterial
                  color={drinkVessel === 'cup' ? '#f6efe2' : '#f4fbff'}
                  transparent={drinkVessel !== 'cup'}
                  opacity={drinkVessel === 'cup' ? 1 : 0.42}
                  roughness={drinkVessel === 'cup' ? 0.45 : 0.06}
                  clearcoat={1}
                />
              </mesh>
              <mesh position={[0, -0.01, 0]}>
                <cylinderGeometry args={[0.072, 0.06, drinkVessel === 'cup' ? 0.11 : 0.18, 18]} />
                <meshStandardMaterial color={drinkColor ?? '#7fa83a'} roughness={0.22} />
              </mesh>
            </>
          )}
        </group>
      )}
    </group>
  )
}
