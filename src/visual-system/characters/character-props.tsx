import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import {
  createBox,
  createCapsule,
  createCone,
  createCylinder,
  createSphere,
  createTorus,
  type CharacterProfile,
} from './character-geometry'
import { eyesTexture, glassesTexture, Mat, useCharacterLook } from './character-look'
import {
  initializeCharacterAnimator,
  transitionToState,
  updateAnimator,
  type AnimationState,
  type CharacterAnimator,
} from './character-animations'

interface CharacterProps {
  profile: CharacterProfile
  position?: [number, number, number]
  animationState?: AnimationState
  scale?: number
}

export function Character({ profile, position = [0, 0, 0], animationState = 'idle', scale = 1 }: CharacterProps) {
  const look = useCharacterLook()
  const groupRef = useRef<THREE.Group>(null)
  const animatorRef = useRef<CharacterAnimator | null>(null)
  const leftArmRef = useRef<THREE.Mesh>(null)
  const rightArmRef = useRef<THREE.Mesh>(null)

  useEffect(() => {
    if (groupRef.current) {
      const animator = initializeCharacterAnimator(groupRef.current)
      animatorRef.current = animator
      return () => {
        animator.mixer.stopAllAction()
      }
    }
  }, [])

  useFrame(({ clock }, dt) => {
    if (animatorRef.current) {
      transitionToState(animatorRef.current, animationState)
      updateAnimator(animatorRef.current, dt)
    }

    // Add walk cycle arm swinging and wave animation via additional frame logic
    if (leftArmRef.current && rightArmRef.current) {
      const time = clock.elapsedTime
      
      if (animationState.startsWith('walk')) {
        // Swing arms opposite to legs during walk
        const swing = Math.sin(time * Math.PI * 2 / 1.2) * 0.4
        leftArmRef.current.rotation.z = -swing * 0.5
        rightArmRef.current.rotation.z = swing * 0.5
      } else if (animationState === 'wave') {
        // Wave animation - raise and move right arm
        rightArmRef.current.rotation.z = Math.cos(time * Math.PI * 2 / 1.2) * 0.6
        rightArmRef.current.rotation.x = 0.5 + Math.sin(time * Math.PI * 2 / 1.2) * 0.3
      } else {
        // Reset to default pose
        leftArmRef.current.rotation.set(0, 0, 0.3)
        rightArmRef.current.rotation.set(0, 0, -0.3)
      }
    }
  })

  const headScale = profile.headScale * scale
  const bodyScale = profile.bodyScale * scale

  return (
    <group ref={groupRef} position={position}>
      {/* Body */}
      <mesh position={[0, bodyScale * 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.3 * bodyScale, 0.35 * bodyScale, 1 * bodyScale, 12, 8]} />
        <Mat role="body" />
      </mesh>

      {/* Head */}
      <mesh position={[0, bodyScale * 0.9 + headScale * 0.6, 0]} castShadow receiveShadow>
        <sphereGeometry args={[headScale * 0.5, 16, 12]} />
        <Mat role="head" />

        {/* Eyes */}
        <mesh position={[headScale * -0.15, headScale * 0.1, headScale * 0.4]} scale={headScale * 0.6}>
          <planeGeometry args={[0.6, 0.4]} />
          <Mat role="head" map={eyesTexture(look)} />
        </mesh>

        {/* Hair */}
        {renderHair(profile, headScale, look)}

        {/* Accessories */}
        {renderAccessories(profile, headScale, look)}
      </mesh>

      {/* Left Arm */}
      <mesh ref={leftArmRef} position={[bodyScale * -0.4, bodyScale * 0.6, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.12 * bodyScale, 0.8 * bodyScale, 8, 6]} />
        <Mat role="arms" />
      </mesh>

      {/* Right Arm */}
      <mesh ref={rightArmRef} position={[bodyScale * 0.4, bodyScale * 0.6, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.12 * bodyScale, 0.8 * bodyScale, 8, 6]} />
        <Mat role="arms" />
      </mesh>

      {/* Left Leg */}
      <mesh position={[bodyScale * -0.15, bodyScale * -0.4, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.1 * bodyScale, 0.9 * bodyScale, 8, 6]} />
        <Mat role="legs" />
      </mesh>

      {/* Right Leg */}
      <mesh position={[bodyScale * 0.15, bodyScale * -0.4, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.1 * bodyScale, 0.9 * bodyScale, 8, 6]} />
        <Mat role="legs" />
      </mesh>

      {/* Shoes */}
      <mesh position={[bodyScale * -0.15, bodyScale * -1.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.25 * bodyScale, 0.15 * bodyScale, 0.3 * bodyScale]} />
        <Mat role="shoes" />
      </mesh>
      <mesh position={[bodyScale * 0.15, bodyScale * -1.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.25 * bodyScale, 0.15 * bodyScale, 0.3 * bodyScale]} />
        <Mat role="shoes" />
      </mesh>
    </group>
  )
}

function renderHair(profile: CharacterProfile, headScale: number, look: any) {
  const hairY = headScale * 0.3

  switch (profile.hairType) {
    case 'long':
      return (
        <>
          <mesh position={[0, hairY, headScale * 0.1]} castShadow>
            <coneGeometry args={[headScale * 0.45, headScale * 0.6, 12, 4]} />
            <Mat role="hair" />
          </mesh>
          <mesh position={[0, hairY * 0.3, headScale * -0.3]} castShadow>
            <capsuleGeometry args={[headScale * 0.25, headScale * 0.8, 8, 6]} />
            <Mat role="hair" />
          </mesh>
        </>
      )

    case 'bun':
      return (
        <>
          <mesh position={[0, hairY, 0]} castShadow>
            <sphereGeometry args={[headScale * 0.4, 16, 12]} />
            <Mat role="hair" />
          </mesh>
          <mesh position={[0, hairY * -0.5, headScale * -0.2]} castShadow>
            <sphereGeometry args={[headScale * 0.25, 16, 12]} />
            <Mat role="hair" />
          </mesh>
        </>
      )

    case 'short':
      return (
        <mesh position={[0, hairY * 0.3, headScale * 0.1]} castShadow>
          <sphereGeometry args={[headScale * 0.52, 16, 12]} />
          <Mat role="hair" />
        </mesh>
      )

    case 'curly':
      return (
        <mesh position={[0, hairY * 0.2, 0]} castShadow>
          <sphereGeometry args={[headScale * 0.55, 16, 12]} />
          <Mat role="hair" />
        </mesh>
      )

    default:
      return null
  }
}

function renderAccessories(profile: CharacterProfile, headScale: number, look: any) {
  switch (profile.accessories) {
    case 'glasses':
      return (
        <>
          <mesh position={[headScale * -0.15, 0, headScale * 0.45]} castShadow>
            <torusGeometry args={[headScale * 0.18, headScale * 0.08, 12, 8]} />
            <Mat role="accessories" map={glassesTexture(look)} />
          </mesh>
          <mesh position={[headScale * 0.15, 0, headScale * 0.45]} castShadow>
            <torusGeometry args={[headScale * 0.18, headScale * 0.08, 12, 8]} />
            <Mat role="accessories" map={glassesTexture(look)} />
          </mesh>
          <mesh position={[0, 0, headScale * 0.45]} castShadow>
            <capsuleGeometry args={[headScale * 0.08, headScale * 0.08, 4, 4]} />
            <Mat role="accessories" />
          </mesh>
        </>
      )

    case 'hat':
      return (
        <mesh position={[0, headScale * 0.4, 0]} castShadow>
          <coneGeometry args={[headScale * 0.6, headScale * 0.4, 16, 4]} />
          <Mat role="accessories" />
        </mesh>
      )

    case 'earrings':
      return (
        <>
          <mesh position={[headScale * -0.45, headScale * 0.1, 0]} castShadow>
            <sphereGeometry args={[headScale * 0.1, 16, 12]} />
            <Mat role="accessories" />
          </mesh>
          <mesh position={[headScale * 0.45, headScale * 0.1, 0]} castShadow>
            <sphereGeometry args={[headScale * 0.1, 16, 12]} />
            <Mat role="accessories" />
          </mesh>
        </>
      )

    default:
      return null
  }
}
