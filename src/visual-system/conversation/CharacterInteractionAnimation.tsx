import { useFrame } from '@react-three/fiber'
import { useRef, useState, type ReactNode, type RefObject } from 'react'
import type * as THREE from 'three'
import { lerpAngle, type AnimationState } from '../characters/character-animations'
import { Character } from '../characters/character-props'
import { Bicycle } from '../park/Bicycle'
import type { CharacterProfile } from '../characters/character-profiles'

/** Where a character is and what it is doing, written by a simulation every frame. */
export interface InteractionActor {
  x: number
  y: number
  z: number
  /** Facing the character turns towards; it never snaps */
  yaw: number
  animationState: AnimationState
  /** Walk cadence relative to a stroll, so feet keep up with the ground */
  pace: number
  visible: boolean
}

export function createInteractionActor(x = 0, y = 0, z = 0, yaw = 0): InteractionActor {
  return { x, y, z, yaw, animationState: 'idle', pace: 1, visible: true }
}

/**
 * A shared-cast character driven by an actor ref: it eases round to face where it is told to, and
 * blends between walk, wave and the conversation gestures through the shared animation set.
 * Children (speech bubbles) ride along above its head.
 */
export function InteractingCharacter({
  actorRef,
  profile,
  scale = 0.92,
  turnRate = 6,
  children,
}: {
  actorRef: RefObject<InteractionActor | null>
  profile: CharacterProfile
  scale?: number
  turnRate?: number
  children?: ReactNode
}) {
  const groupRef = useRef<THREE.Group>(null)
  const [animation, setAnimation] = useState<AnimationState>('idle')
  const [pace, setPace] = useState(1)

  useFrame((_, dt) => {
    const actor = actorRef.current
    const group = groupRef.current
    if (!actor || !group) return
    group.visible = actor.visible
    group.position.set(actor.x, actor.y, actor.z)
    group.rotation.y = lerpAngle(group.rotation.y, actor.yaw, 1 - Math.exp(-Math.min(dt, 0.05) * turnRate))
    if (actor.animationState !== animation) setAnimation(actor.animationState)
    const roundedPace = Math.round(actor.pace * 10) / 10
    if (roundedPace !== pace) setPace(roundedPace)
  })

  return (
    <group ref={groupRef}>
      <Character profile={profile} animationState={animation} scale={scale} pace={pace} />
      {animation === 'cycle' && <Bicycle speed={pace} />}
      {children}
    </group>
  )
}
