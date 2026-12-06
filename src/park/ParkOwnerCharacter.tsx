import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ParkCharacter3D, contactShadowTexture } from './ParkV2Figures'
import type { ParkActor } from './parkV2Sim'

let starGeometry: THREE.ExtrudeGeometry | null = null

function getStarGeometry() {
  if (!starGeometry) {
    const shape = new THREE.Shape()
    for (let index = 0; index < 10; index += 1) {
      const radius = index % 2 === 0 ? 0.2 : 0.09
      const angle = Math.PI / 2 + (index * Math.PI) / 5
      if (index === 0) shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
      else shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
    }
    shape.closePath()
    starGeometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 3,
    })
    starGeometry.center()
  }
  return starGeometry
}

let haloTexture: THREE.CanvasTexture | null = null

function getHaloTexture() {
  if (!haloTexture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const context = canvas.getContext('2d')!
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,214,110,0.75)')
    gradient.addColorStop(0.45, 'rgba(255,190,70,0.25)')
    gradient.addColorStop(1, 'rgba(255,190,70,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 64, 64)
    haloTexture = new THREE.CanvasTexture(canvas)
    haloTexture.colorSpace = THREE.SRGBColorSpace
  }
  return haloTexture
}

/** Uses the available animated visitor rig as a resilient owner fallback when the optional owner GLB is absent. */
export function ParkOwnerCharacter({ actor }: { actor: ParkActor }) {
  const shadowRef = useRef<THREE.Mesh>(null)
  const starRef = useRef<THREE.Group>(null)
  const starPosition = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ clock }) => {
    if (shadowRef.current) shadowRef.current.position.set(actor.x, actor.y + 0.012, actor.z)
    if (starRef.current) {
      starPosition.set(actor.x, actor.y + 1.92 + Math.sin(clock.elapsedTime * 2.4) * 0.05, actor.z)
      starRef.current.position.copy(starPosition)
      starRef.current.rotation.y = Math.sin(clock.elapsedTime * 1.3) * 0.6
    }
  })

  return (
    <>
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={contactShadowTexture()} transparent depthWrite={false} />
      </mesh>
      <ParkCharacter3D actor={actor} />
      <group ref={starRef}>
        <sprite scale={[0.85, 0.85, 0.85]}>
          <spriteMaterial map={getHaloTexture()} transparent depthWrite={false} toneMapped={false} fog={false} />
        </sprite>
        <mesh geometry={getStarGeometry()}>
          <meshStandardMaterial color="#ffc63a" emissive="#ffa600" emissiveIntensity={1.15} metalness={0.55} roughness={0.28} fog={false} />
        </mesh>
      </group>
    </>
  )
}
