import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { AnimationState } from '../characters/character-animations'
import { Character } from '../characters/character-props'
import { Bicycle } from './Bicycle'
import { CHARACTER_PROFILES } from '../characters/character-profiles'

/**
 * The playable Matcha Owner: the shared character body (the `matcha-owner` profile: chestnut side
 * bun, cream shirt, olive apron) driven by the park simulation, with the floating gold star.
 */

export interface PlayableOwnerState {
  x: number
  y: number
  z: number
  yaw: number
  animationState: AnimationState
  walkSpeed: number
}

const OWNER = CHARACTER_PROFILES.find(profile => profile.id === 'matcha-owner')!

function makeGoldStarGeom(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.22 : 0.098
    const a = Math.PI / 2 + (i * Math.PI) / 5
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 3,
  })
  g.center()
  g.computeVertexNormals()
  return g
}
function makeHaloTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,218,118,0.85)')
  grad.addColorStop(0.45, 'rgba(255,192,72,0.30)')
  grad.addColorStop(1, 'rgba(255,192,72,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
function makeContactShadowTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30)
  grad.addColorStop(0, 'rgba(35, 32, 24, 0.34)')
  grad.addColorStop(0.65, 'rgba(35, 32, 24, 0.14)')
  grad.addColorStop(1, 'rgba(35, 32, 24, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
let shared: { star: THREE.BufferGeometry; halo: THREE.CanvasTexture; shadow: THREE.CanvasTexture } | null = null
const sharedAssets = () => (shared ??= { star: makeGoldStarGeom(), halo: makeHaloTex(), shadow: makeContactShadowTex() })

export function MatchaOwnerCharacter({
  actorRef,
  scale = 0.96,
  hideStar = false,
  carryingDelivery = false,
}: {
  actorRef: React.RefObject<PlayableOwnerState>
  scale?: number
  /** Close-ups (conversations) put the star away so it never fills the frame */
  hideStar?: boolean
  carryingDelivery?: boolean
}) {
  const assets = useMemo(sharedAssets, [])
  const rootRef = useRef<THREE.Group>(null)
  const starRef = useRef<THREE.Group>(null)
  const [animation, setAnimation] = useState<AnimationState>('idle')
  // Stride cadence follows the actual walking speed, so feet keep up with the ground
  const [pace, setPace] = useState(1)

  useFrame(({ clock }) => {
    const actor = actorRef.current
    if (!actor) return
    if (actor.animationState !== animation) setAnimation(actor.animationState)
    const nextPace = actor.walkSpeed > 0 ? Math.round((actor.walkSpeed / 1.05) * 4) / 4 : actor.animationState === 'cycle' ? 0 : 1
    if (nextPace !== pace) setPace(nextPace)
    if (rootRef.current) {
      rootRef.current.position.set(actor.x, actor.y, actor.z)
      rootRef.current.rotation.y = actor.yaw
    }
    if (starRef.current) {
      const t = clock.elapsedTime
      const sitDrop = actor.animationState === 'sit' ? -0.26 : 0
      starRef.current.position.set(actor.x, actor.y + (1.76 + sitDrop) * scale + Math.sin(t * 2.5) * 0.06, actor.z)
      starRef.current.rotation.y = Math.sin(t * 1.4) * 0.65
    }
  })

  return (
    <>
      <group ref={rootRef}>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={scale}>
          <planeGeometry args={[1.05, 1.05]} />
          <meshBasicMaterial map={assets.shadow} transparent depthWrite={false} />
        </mesh>
        <Character profile={OWNER} animationState={animation} scale={scale} pace={pace} />
        {animation === 'cycle' && <Bicycle speed={pace} carryingDelivery={carryingDelivery} />}
      </group>
      <group ref={starRef} visible={!hideStar} scale={0.85}>
        <sprite scale={[1.15, 1.15, 1.15]}>
          <spriteMaterial map={assets.halo} transparent depthWrite={false} toneMapped={false} fog={false} />
        </sprite>
        <mesh geometry={assets.star} scale={1.15}>
          <meshStandardMaterial color="#ffc83d" emissive="#ffa600" emissiveIntensity={1.2} metalness={0.55} roughness={0.26} fog={false} />
        </mesh>
      </group>
    </>
  )
}
