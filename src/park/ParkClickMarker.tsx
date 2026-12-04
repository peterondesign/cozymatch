import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { ParkV2Sim } from './parkV2Sim'

/** Latest ground click, written by the scene's click handler and animated by ParkClickMarker. */
export type GroundClick = {
  seq: number
  point: THREE.Vector3
  normal: THREE.Vector3
  /** The sim's clickTarget created by this click, or null when the spot was not walkable. */
  target: ParkV2Sim['clickTarget']
}

export function createGroundClick(): GroundClick {
  return { seq: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0), target: null }
}

export function recordGroundClick(click: GroundClick, point: THREE.Vector3, normal: THREE.Vector3, target: GroundClick['target']) {
  click.seq += 1
  click.point.copy(point)
  click.normal.copy(normal).normalize()
  click.target = target
}

const GOLD = new THREE.Color('#ffcf55').multiplyScalar(1.5)
const REJECTED = new THREE.Color('#f08f72')
const RIPPLE_SECONDS = 0.65
const SURFACE_OFFSET = 0.04
const PLANE_NORMAL = new THREE.Vector3(0, 0, 1)

let ringTexture: THREE.CanvasTexture | null = null

/** White anti-aliased ring with a faint inner fill; tinted by each material's colour. */
function getRingTexture() {
  if (!ringTexture) {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const g = canvas.getContext('2d')!
    const c = size / 2
    const fill = g.createRadialGradient(c, c, 0, c, c, c * 0.8)
    fill.addColorStop(0, 'rgba(255,255,255,0.28)')
    fill.addColorStop(1, 'rgba(255,255,255,0.08)')
    g.fillStyle = fill
    g.beginPath()
    g.arc(c, c, c * 0.8, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = 'rgba(255,255,255,1)'
    g.lineWidth = size * 0.09
    g.beginPath()
    g.arc(c, c, c * 0.82, 0, Math.PI * 2)
    g.stroke()
    ringTexture = new THREE.CanvasTexture(canvas)
  }
  return ringTexture
}

function makeMarkerMaterial() {
  return new THREE.MeshBasicMaterial({
    map: getRingTexture(),
    color: GOLD.clone(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  })
}

/** Gold ground feedback for click-to-walk: a ripple on every click and a pulsing ring at the walk target. */
export function ParkClickMarker({ click, sim }: { click: GroundClick; sim: ParkV2Sim }) {
  const groupRef = useRef<THREE.Group>(null)
  const rippleRef = useRef<THREE.Mesh>(null)
  const targetRef = useRef<THREE.Mesh>(null)
  const rippleMaterial = useMemo(makeMarkerMaterial, [])
  const targetMaterial = useMemo(makeMarkerMaterial, [])
  const state = useRef({ seq: 0, startedAt: -Infinity, targetAlpha: 0 })

  useFrame(({ clock }, dt) => {
    const group = groupRef.current
    const ripple = rippleRef.current
    const target = targetRef.current
    if (!group || !ripple || !target) return
    const t = clock.getElapsedTime()
    const s = state.current

    if (click.seq !== s.seq) {
      s.seq = click.seq
      s.startedAt = t
      group.position.copy(click.point).addScaledVector(click.normal, SURFACE_OFFSET)
      group.quaternion.setFromUnitVectors(PLANE_NORMAL, click.normal)
      rippleMaterial.color.copy(click.target ? GOLD : REJECTED)
    }

    const age = t - s.startedAt
    const k = Math.min(1, age / RIPPLE_SECONDS)
    const eased = 1 - (1 - k) * (1 - k)
    ripple.scale.setScalar(0.4 + 1.3 * eased)
    rippleMaterial.opacity = age < RIPPLE_SECONDS ? (1 - k) * 0.95 : 0

    // The target ring stays while the player is still walking to this click's target
    const active = click.target !== null && sim.clickTarget === click.target
    s.targetAlpha += ((active ? 1 : 0) - s.targetAlpha) * Math.min(1, dt * (active ? 14 : 6))
    const pop = Math.min(1, age / 0.18)
    target.scale.setScalar((0.6 + 0.4 * pop) * (1 + 0.06 * Math.sin(t * 6.5)))
    targetMaterial.opacity = s.targetAlpha * 0.9
    group.visible = rippleMaterial.opacity > 0.001 || targetMaterial.opacity > 0.001
  })

  return (
    <group ref={groupRef} visible={false}>
      <mesh ref={rippleRef} material={rippleMaterial} renderOrder={5}>
        <planeGeometry args={[1.1, 1.1]} />
      </mesh>
      <mesh ref={targetRef} material={targetMaterial} renderOrder={6}>
        <planeGeometry args={[0.9, 0.9]} />
      </mesh>
    </group>
  )
}
