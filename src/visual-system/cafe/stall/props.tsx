import { RoundedBox } from '@react-three/drei'
import { useFrame, type ThreeElements } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { lathe, roundedCylinder, taperedTube } from './geometry'
import { leafMarkTexture, Mat, paperTexture, RIG, useLook, type Role, type TexName } from './look'

type GroupProps = ThreeElements['group']
type MeshProps = Omit<ThreeElements['mesh'], 'args' | 'ref'>
type Vec3 = [number, number, number]

const SPHERE = new THREE.SphereGeometry(1, 28, 18)
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const v2 = (x: number, y: number) => new THREE.Vector2(x, y)

function Slab({ size, radius = 0.05, role, tex, ...rest }: { size: Vec3; radius?: number; role: Role; tex?: TexName } & MeshProps) {
  const safeRadius = Math.min(radius, Math.min(...size) / 2 - 0.002)
  return (
    <RoundedBox args={size} radius={safeRadius} smoothness={4} castShadow receiveShadow {...rest}>
      <Mat role={role} tex={tex} />
    </RoundedBox>
  )
}

function Ball({ role, ...rest }: { role: Role } & MeshProps) {
  return (
    <mesh geometry={SPHERE} castShadow receiveShadow {...rest}>
      <Mat role={role} />
    </mesh>
  )
}

// ── Frame and counter ───────────────────────────────────────────────────────

function StallFrame() {
  return (
    <group>
      <Slab size={[9, 0.5, 2.4]} radius={0.07} role="wood" tex="wood" position={[0, -0.25, 0]} />
      <Slab size={[8.5, 0.56, 2]} radius={0.06} role="woodDark" tex="wood" position={[0, -0.78, -0.06]} />
      {[-1, 1].map(side => (
        <Slab key={side} size={[0.66, 3.78, 0.66]} radius={0.06} role="woodDark" tex="woodV" position={[side * 3.53, 1.87, -0.72]} />
      ))}
      <Slab size={[8.4, 0.44, 1.5]} radius={0.07} role="wood" tex="wood" position={[0, 3.97, -0.5]} />
    </group>
  )
}

// ── Noren ───────────────────────────────────────────────────────────────────

const ROD_Y = 3.47
const ROD_Z = -0.28
const CLIPS = [-2.63, -1.97, -0.64, 0.64, 1.94, 2.63]
const BANNERS = [
  { x: -1.39, width: 1.36, mark: false },
  { x: -0.01, width: 1.23, mark: true },
  { x: 1.36, width: 1.35, mark: false },
]
const BANNER_HEIGHT = 1.06

/** A cloth panel hung from its top edge; the lower it hangs, the more it sways. */
function Banner({ x, width, mark, phase }: { x: number; width: number; mark: boolean; phase: number }) {
  const look = useLook()
  const { geometry, rest } = useMemo(() => {
    const box = new THREE.BoxGeometry(width, BANNER_HEIGHT, 0.035, 8, 12, 1)
    box.translate(0, -BANNER_HEIGHT / 2, 0)
    return { geometry: box, rest: Float32Array.from(box.attributes.position.array) }
  }, [width])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const position = geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      const drop = -rest[i * 3 + 1] / BANNER_HEIGHT
      const ripple = Math.sin(t * 1.25 + phase + drop * 2.4 + rest[i * 3] * 1.3) * 0.045
      const swing = Math.sin(t * 0.63 + phase * 2.1) * 0.03
      position.setZ(i, rest[i * 3 + 2] + (ripple + swing) * drop * drop)
    }
    position.needsUpdate = true
    geometry.computeVertexNormals()
  })

  return (
    <mesh geometry={geometry} position={[x, ROD_Y - 0.02, ROD_Z]} castShadow receiveShadow>
      {mark ? <Mat role="cloth" color="#ffffff" map={leafMarkTexture(look)} /> : <Mat role="cloth" />}
    </mesh>
  )
}

function Noren() {
  return (
    <group>
      <mesh position={[0, ROD_Y, ROD_Z]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[0.045, 5.7, 6, 16]} />
        <Mat role="woodDark" />
      </mesh>
      {CLIPS.map(x => (
        <Slab key={x} size={[0.13, 0.36, 0.11]} radius={0.03} role="woodDark" position={[x, ROD_Y + 0.12, ROD_Z]} />
      ))}
      {BANNERS.map((banner, i) => (
        <Banner key={banner.x} {...banner} phase={i * 1.7} />
      ))}
    </group>
  )
}

// ── Lanterns ────────────────────────────────────────────────────────────────

const CORNERS: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]]

/** Paper box in a wooden frame, centred on its own origin. The paper and its light flicker together. */
function LanternShell({ width, height, phase = 0 }: { width: number; height: number; phase?: number }) {
  const look = useLook()
  const rig = RIG[look]
  const paper = useRef<THREE.MeshStandardMaterial>(null)
  const light = useRef<THREE.PointLight>(null)
  const texture = paperTexture(look)
  const post = width * 0.11

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase
    const flicker = 0.86 + 0.09 * Math.sin(t * 2.1) + 0.05 * Math.sin(t * 5.3 + 1.3)
    if (paper.current) paper.current.emissiveIntensity = rig.paneGlow * flicker
    if (light.current) light.current.intensity = rig.lantern * flicker
  })

  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[width * 0.8, height * 0.86, width * 0.8]} />
        <Mat ref={paper} role="paper" map={texture} emissiveMap={texture} emissive={rig.paneEmissive} />
      </mesh>
      {CORNERS.map(([sx, sz]) => (
        <Slab key={`${sx}${sz}`} size={[post, height * 0.9, post]} radius={0.02} role="lanternFrame"
          position={[sx * (width / 2 - post / 2), 0, sz * (width / 2 - post / 2)]} />
      ))}
      {[-1, 1].map(end => (
        <Slab key={end} size={[width, height * 0.1, width]} radius={0.025} role="lanternFrame" position={[0, end * height * 0.47, 0]} />
      ))}
      <pointLight ref={light} color={rig.lanternColor} distance={5} decay={2} />
    </group>
  )
}

function HangingLantern({ x, phase }: { x: number; phase: number }) {
  const swing = useRef<THREE.Group>(null)
  const width = 0.7
  const height = 0.74

  useFrame(({ clock }) => {
    if (!swing.current) return
    const t = clock.elapsedTime
    swing.current.rotation.z = Math.sin(t * 0.9 + phase) * 0.05
    swing.current.rotation.x = Math.sin(t * 0.7 + phase * 1.7) * 0.03
  })

  return (
    <group position={[x, ROD_Y - 0.03, ROD_Z]}>
      <group ref={swing}>
        <mesh position={[0, -0.09, 0]} castShadow>
          <torusGeometry args={[0.065, 0.02, 8, 20]} />
          <Mat role="lanternFrame" />
        </mesh>
        <Slab size={[width * 0.4, 0.09, width * 0.4]} radius={0.02} role="lanternFrame" position={[0, -0.2, 0]} />
        <Slab size={[width * 0.72, 0.09, width * 0.72]} radius={0.02} role="lanternFrame" position={[0, -0.28, 0]} />
        <group position={[0, -0.325 - height * 0.52, 0]}>
          <LanternShell width={width} height={height} phase={phase} />
        </group>
      </group>
    </group>
  )
}

function FloorLantern(props: GroupProps) {
  const width = 0.98
  const height = 0.9
  const top = 0.06 + height * 1.04
  return (
    <group {...props}>
      {CORNERS.map(([sx, sz]) => (
        <Slab key={`${sx}${sz}`} size={[0.12, 0.08, 0.12]} radius={0.02} role="lanternFrame" position={[sx * 0.4, 0.04, sz * 0.4]} />
      ))}
      <group position={[0, 0.06 + height * 0.52, 0]}>
        <LanternShell width={width} height={height} phase={4.2} />
      </group>
      <mesh position={[0, top - 0.02, 0]} scale={[1, 1.15, 1]} castShadow>
        <torusGeometry args={[0.27, 0.028, 8, 28, Math.PI]} />
        <Mat role="lanternFrame" />
      </mesh>
    </group>
  )
}

// ── Blossom branch ──────────────────────────────────────────────────────────

const FLOWERS: { at: Vec3; spin: number }[] = [
  { at: [-3.78, 2.98, 0.52], spin: 0.2 },
  { at: [-3.31, 2.6, 0.42], spin: 1.1 },
  { at: [-4.23, 2.3, 0.66], spin: 0.6 },
  { at: [-3.71, 2.08, 0.6], spin: 2 },
]

function Flower({ at, spin }: { at: Vec3; spin: number }) {
  return (
    <group position={at} rotation={[0.12, -0.1, spin]}>
      {[0, 1, 2, 3, 4].map(i => {
        const angle = (i / 5) * Math.PI * 2
        return <Ball key={i} role="petal" position={[Math.cos(angle) * 0.165, Math.sin(angle) * 0.165, 0]} scale={[0.155, 0.155, 0.05]} />
      })}
      <Ball role="petalCore" position={[0, 0, 0.045]} scale={0.058} />
    </group>
  )
}

function BlossomBranch() {
  const limbs = useMemo(() => [
    taperedTube([v3(-5.9, -0.1, 0.8), v3(-4.8, 0.95, 0.72), v3(-4.15, 1.72, 0.56), v3(-3.6, 2.42, 0.38), v3(-3.08, 2.9, 0.2)], 0.17, 0.05, 40, 12).geometry,
    taperedTube([v3(-3.52, 2.5, 0.36), v3(-3.66, 2.76, 0.44), v3(-3.78, 2.96, 0.5)], 0.05, 0.03, 10, 8).geometry,
    taperedTube([v3(-4.02, 1.86, 0.54), v3(-4.14, 2.08, 0.6), v3(-4.23, 2.28, 0.64)], 0.055, 0.03, 10, 8).geometry,
  ], [])
  return (
    <group>
      {limbs.map((geometry, i) => (
        <mesh key={i} geometry={geometry} castShadow receiveShadow>
          <Mat role="branch" />
        </mesh>
      ))}
      <Ball role="branch" position={[-3.08, 2.9, 0.2]} scale={0.05} />
      {FLOWERS.map(flower => <Flower key={flower.spin} {...flower} />)}
    </group>
  )
}

// ── Lucky cat ───────────────────────────────────────────────────────────────

function LuckyCat(props: GroupProps) {
  const paw = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    if (!paw.current) return
    const beat = Math.sin(clock.elapsedTime * 2.4)
    paw.current.rotation.z = -0.3 + beat * 0.22
    paw.current.rotation.x = Math.max(0, beat) * 0.3
  })

  return (
    <group {...props}>
      <Ball role="cat" position={[0, 0.36, 0]} scale={[0.5, 0.4, 0.43]} />
      <Ball role="cat" position={[0, 0.9, 0.02]} scale={[0.39, 0.3, 0.36]} />
      {[-1, 1].map(side => (
        <group key={side} position={[side * 0.23, 1.25, 0.02]} rotation={[0, 0, -side * 0.3]}>
          <mesh castShadow>
            <coneGeometry args={[0.15, 0.3, 24]} />
            <Mat role="cat" />
          </mesh>
          <mesh position={[0, -0.03, 0.07]} scale={[1, 1, 0.5]}>
            <coneGeometry args={[0.085, 0.17, 20]} />
            <Mat role="catAccent" />
          </mesh>
        </group>
      ))}

      {/* resting arm and feet */}
      <mesh position={[-0.36, 0.36, 0.26]} rotation={[0.55, 0, 0.18]} castShadow>
        <capsuleGeometry args={[0.1, 0.18, 6, 14]} />
        <Mat role="cat" />
      </mesh>
      <Ball role="cat" position={[-0.32, 0.2, 0.36]} scale={0.115} />
      {[-1, 1].map(side => (
        <Ball key={side} role="cat" position={[side * 0.2, 0.08, 0.34]} scale={[0.15, 0.09, 0.18]} />
      ))}

      {/* raised paw, pivoting at the shoulder */}
      <group ref={paw} position={[0.33, 0.5, 0.12]}>
        <mesh position={[0, 0.17, 0]} castShadow>
          <capsuleGeometry args={[0.1, 0.18, 6, 14]} />
          <Mat role="cat" />
        </mesh>
        <Ball role="cat" position={[0, 0.37, 0.03]} scale={[0.14, 0.13, 0.125]} />
      </group>

      {/* collar and bell */}
      <mesh position={[0, 0.69, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.94, 1]} castShadow>
        <torusGeometry args={[0.3, 0.045, 10, 36]} />
        <Mat role="catAccent" />
      </mesh>
      <Ball role="bell" position={[0, 0.61, 0.37]} scale={0.07} />

      {/* face: closed smiling eyes, nose, mouth */}
      {[-1, 1].map(side => (
        <mesh key={side} position={[side * 0.14, 0.925, 0.362]} rotation={[-0.1, side * 0.32, 0]}>
          <torusGeometry args={[0.06, 0.012, 8, 18, Math.PI]} />
          <Mat role="catInk" />
        </mesh>
      ))}
      <Ball role="catInk" position={[0, 0.872, 0.384]} scale={[0.024, 0.018, 0.016]} castShadow={false} />
      {[-1, 1].map(side => (
        <mesh key={side} position={[side * 0.034, 0.856, 0.378]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.034, 0.009, 6, 14, Math.PI]} />
          <Mat role="catInk" />
        </mesh>
      ))}
    </group>
  )
}

// ── Counter-top pieces ──────────────────────────────────────────────────────

function Tin({ radius, body, lid, ...props }: { radius: number; body: number; lid: number } & GroupProps) {
  const bodyGeometry = useMemo(() => roundedCylinder(radius, body, 0.035), [radius, body])
  const lidGeometry = useMemo(() => roundedCylinder(radius + 0.014, lid, 0.04), [radius, lid])
  return (
    <group {...props}>
      <mesh geometry={bodyGeometry} castShadow receiveShadow>
        <Mat role="tin" />
      </mesh>
      <mesh geometry={lidGeometry} position={[0, body + 0.012, 0]} castShadow receiveShadow>
        <Mat role="tinLid" />
      </mesh>
    </group>
  )
}

function PowderTray(props: GroupProps) {
  const mound = useMemo(() => lathe(p => {
    p.moveTo(0.33, 0)
    p.quadraticCurveTo(0.2, 0.05, 0.08, 0.27)
    p.quadraticCurveTo(0.035, 0.345, 0, 0.35)
  }, 40), [])
  return (
    <group {...props}>
      <Slab size={[1.52, 0.06, 0.94]} radius={0.028} role="tray" tex="wood" position={[0, 0.03, 0]} />
      {[-1, 1].map(side => (
        <Slab key={`z${side}`} size={[1.52, 0.12, 0.075]} radius={0.03} role="tray" position={[0, 0.06, side * 0.4325]} />
      ))}
      {[-1, 1].map(side => (
        <Slab key={`x${side}`} size={[0.075, 0.12, 0.94]} radius={0.03} role="tray" position={[side * 0.7225, 0.06, 0]} />
      ))}
      <mesh geometry={mound} position={[0.06, 0.06, -0.04]} scale={[1.1, 1, 0.95]} castShadow receiveShadow>
        <Mat role="powder" />
      </mesh>
    </group>
  )
}

function Cup(props: MeshProps) {
  const geometry = useMemo(() => lathe(p => {
    p.moveTo(0, 0)
    p.lineTo(0.25, 0)
    p.quadraticCurveTo(0.29, 0, 0.3, 0.05)
    p.lineTo(0.365, 0.7)
    p.quadraticCurveTo(0.368, 0.74, 0.34, 0.74)
    p.quadraticCurveTo(0.318, 0.74, 0.315, 0.7)
    p.lineTo(0.255, 0.1)
    p.quadraticCurveTo(0.25, 0.065, 0.2, 0.065)
    p.lineTo(0, 0.065)
  }), [])
  return (
    <mesh geometry={geometry} castShadow receiveShadow {...props}>
      <Mat role="ceramic" tex="ceramic" />
    </mesh>
  )
}

const STEMS: Vec3[][] = [
  [[0, 1.2, 0], [-0.1, 1.55, 0.03], [-0.3, 1.95, 0.06]],
  [[0, 1.2, 0], [0.06, 1.65, 0], [0.1, 2.1, -0.02]],
  [[0, 1.2, 0], [0.16, 1.5, 0.02], [0.42, 1.82, 0.04]],
]

function Vase(props: GroupProps) {
  const body = useMemo(() => lathe(p => {
    p.moveTo(0, 0)
    p.lineTo(0.3, 0)
    p.splineThru([v2(0.47, 0.14), v2(0.57, 0.46), v2(0.5, 0.82), v2(0.3, 1.08), v2(0.2, 1.2), v2(0.2, 1.29)])
    p.quadraticCurveTo(0.215, 1.36, 0.25, 1.37)
    p.quadraticCurveTo(0.262, 1.385, 0.24, 1.39)
    p.lineTo(0.18, 1.33)
    p.lineTo(0.16, 1.2)
    p.lineTo(0, 1.18)
  }, 56, 6), [])

  // Stems rise from the neck; leaves alternate left and right, with one at each tip
  const sprig = useMemo(() => {
    const leaves: { at: Vec3; turn: number }[] = []
    const stems = STEMS.map(points => {
      const { geometry, curve } = taperedTube(points.map(p => v3(...p)), 0.022, 0.012, 14, 6)
      const stops: [number, number][] = [[0.42, -1], [0.58, 1], [0.76, -1], [1, 0]]
      for (const [t, side] of stops) {
        const point = curve.getPointAt(t)
        const tangent = curve.getTangentAt(t)
        const heading = Math.atan2(tangent.x, tangent.y) + side * 0.9
        leaves.push({
          at: [point.x + Math.sin(heading) * 0.12, point.y + Math.cos(heading) * 0.12, point.z],
          turn: -heading,
        })
      }
      return geometry
    })
    return { stems, leaves }
  }, [])

  return (
    <group {...props}>
      <mesh geometry={body} castShadow receiveShadow>
        <Mat role="vase" tex="ceramic" />
      </mesh>
      {sprig.stems.map((geometry, i) => (
        <mesh key={i} geometry={geometry} castShadow>
          <Mat role="leaf" />
        </mesh>
      ))}
      {sprig.leaves.map((leaf, i) => (
        <Ball key={i} role="leaf" position={leaf.at} rotation={[0, 0, leaf.turn]} scale={[0.058, 0.135, 0.024]} />
      ))}
    </group>
  )
}

/** Everything on the stall that is not part of the whisking station. */
export function StallProps({ equipped }: { equipped?: { interior?: string | null } }) {
  const interior = equipped?.interior ?? null
  return (
    <group>
      <StallFrame />
      <Noren />
      {interior === 'interior-lanterns' && <>
        <HangingLantern x={-2.63} phase={0} />
        <HangingLantern x={2.63} phase={2.4} />
      </>}
      {interior === 'interior-flower' && <BlossomBranch />}
      <FloorLantern position={[-3.69, 0, 0.42]} />
      {interior === 'interior-toy' && <LuckyCat position={[-2.56, 0, -0.34]} />}
      <Tin radius={0.39} body={0.44} lid={0.2} position={[-1.48, 0, -0.28]} />
      <PowderTray position={[-1.97, 0, 0.68]} />
      <Slab size={[2.62, 0.05, 1.16]} radius={0.02} role="mat" tex="woven" position={[0.28, 0.025, 0.32]} />
      <Tin radius={0.4} body={0.9} lid={0.23} position={[2, 0, -0.22]} />
      <Cup position={[2.62, 0, 0.8]} />
      {interior === 'interior-fern' && <Vase position={[3.4, 0, 0.22]} />}
    </group>
  )
}
