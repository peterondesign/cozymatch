import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type ReactElement } from 'react'
import * as THREE from 'three'
import { lathe, taperedTube } from '../stall/geometry'
import { Mat, type Role } from '../stall/look'
import { Ball, BlossomBranch, HangingLantern, LuckyCat, PremiumMat, Slab, SPHERE, type Vec3 } from '../stall/props'

/**
 * Every purchasable decoration, built from the same code-made geometry and materials as the stall.
 * Coordinates are stall space: the counter top is y = 0, guests stand at -z, the barista at +z.
 */

const GROUND = -1.06

/** A tiny seeded random so procedural plants look the same every visit. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

type LeafItem = { at: THREE.Vector3; quat: THREE.Quaternion; scale: Vec3 }

/** Leaves (or petals) as one instanced mesh, placed from a list of transforms. */
function Leaves({ items, role, castShadow = true }: { items: LeafItem[]; role: Role; castShadow?: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    if (!mesh.current) return
    const m = new THREE.Matrix4()
    items.forEach((item, i) => mesh.current!.setMatrixAt(i, m.compose(item.at, item.quat, new THREE.Vector3(...item.scale))))
    mesh.current.instanceMatrix.needsUpdate = true
  }, [items])
  return (
    <instancedMesh ref={mesh} args={[SPHERE, undefined, items.length]} castShadow={castShadow} receiveShadow>
      <Mat role={role} />
    </instancedMesh>
  )
}

/** Fern fronds: arching stems lined with leaflets that shrink towards the tip. */
function buildFronds(count: number, length: number, seed: number, spread = 1) {
  const random = seeded(seed)
  const stems: THREE.BufferGeometry[] = []
  const leaves: LeafItem[] = []
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < count; i++) {
    const heading = (i / count) * Math.PI * 2 + random() * 0.5
    const lift = 0.55 + random() * 0.6 * spread
    const len = length * (0.75 + random() * 0.35)
    const dir = new THREE.Vector3(Math.cos(heading), 0, Math.sin(heading))
    const points = [0, 0.33, 0.66, 1].map(t => {
      const out = dir.clone().multiplyScalar(t * len * (0.55 + 0.25 * spread))
      out.y = Math.sin(t * Math.PI * 0.8) * len * lift - t * t * len * 0.35
      return out
    })
    const { geometry, curve } = taperedTube(points, 0.018, 0.006, 16, 5)
    stems.push(geometry)
    const leafCount = 13
    for (let k = 1; k <= leafCount; k++) {
      const t = k / (leafCount + 1)
      const at = curve.getPointAt(t)
      const tangent = curve.getTangentAt(t)
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize()
      const size = 0.12 * (1 - t * 0.55) * (length / 0.9)
      for (const s of [-1, 1]) {
        // Leaflets angle forward along the frond, which reads as a fern rather than a spider plant
        const leafAt = at.clone().addScaledVector(side, s * size * 0.62).addScaledVector(tangent, size * 0.25)
        const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(at, leafAt, up))
        leaves.push({ at: leafAt, quat, scale: [size * 0.45, size * 0.07, size * 0.7] })
      }
    }
  }
  return { stems, leaves }
}

function Fronds({ fronds }: { fronds: ReturnType<typeof buildFronds> }) {
  return (
    <>
      {fronds.stems.map((geometry, i) => (
        <mesh key={i} geometry={geometry} castShadow>
          <Mat role="leaf" />
        </mesh>
      ))}
      <Leaves items={fronds.leaves} role="leaf" />
    </>
  )
}

// ── Interior: counter decorations ───────────────────────────────────────────

/** Terracotta pot of arching matcha-green fern fronds. */
export function PottedFern(props: { position?: Vec3; scale?: number }) {
  const pot = useMemo(() => lathe(p => {
    p.moveTo(0, 0)
    p.lineTo(0.24, 0)
    p.quadraticCurveTo(0.27, 0, 0.275, 0.04)
    p.lineTo(0.33, 0.42)
    p.lineTo(0.37, 0.43)
    p.quadraticCurveTo(0.385, 0.44, 0.385, 0.47)
    p.lineTo(0.385, 0.52)
    p.lineTo(0.34, 0.52)
    p.lineTo(0.31, 0.46)
    p.lineTo(0, 0.46)
  }, 40, 4), [])
  const fronds = useMemo(() => buildFronds(11, 0.9, 7), [])
  return (
    <group position={props.position} scale={props.scale}>
      <mesh geometry={pot} castShadow receiveShadow>
        <Mat role="terracotta" />
      </mesh>
      <mesh position={[0, 0.465, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.31, 24]} />
        <Mat role="soil" />
      </mesh>
      <group position={[0, 0.47, 0]}>
        <Fronds fronds={fronds} />
      </group>
    </group>
  )
}

/** A brass ring hung from the canopy beam, with amber glass lanterns that glow and sway. */
export function TeaChandelier(props: { position?: Vec3; scale?: number }) {
  const swing = useRef<THREE.Group>(null)
  const glass = useRef<THREE.MeshStandardMaterial[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (swing.current) swing.current.rotation.z = Math.sin(t * 0.8) * 0.03
    glass.current.forEach((m, i) => {
      if (m) m.emissiveIntensity = 1.4 + Math.sin(t * 2.3 + i * 1.7) * 0.15
    })
  })
  const arms = 6
  return (
    <group position={props.position} scale={props.scale}>
      <group ref={swing}>
        {[-1, 1].map(side => (
          <mesh key={side} position={[side * 0.22, -0.2, 0]} rotation={[0, 0, side * 0.5]} castShadow>
            <cylinderGeometry args={[0.008, 0.008, 0.46, 6]} />
            <Mat role="brass" />
          </mesh>
        ))}
        <group position={[0, -0.4, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.46, 0.028, 10, 48]} />
            <Mat role="brass" />
          </mesh>
          <Ball role="brass" scale={0.08} />
          {Array.from({ length: arms }, (_, i) => {
            const a = (i / arms) * Math.PI * 2
            return (
              <group key={i} position={[Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46]}>
                <mesh position={[0, -0.06, 0]}>
                  <cylinderGeometry args={[0.006, 0.006, 0.12, 6]} />
                  <Mat role="brass" />
                </mesh>
                <mesh position={[0, -0.2, 0]} scale={[1, 1.25, 1]} castShadow>
                  <sphereGeometry args={[0.095, 18, 14]} />
                  <Mat
                    ref={(el: THREE.MeshStandardMaterial | null) => { if (el) glass.current[i] = el }}
                    role="amber"
                    emissive="#ffb54d"
                    emissiveIntensity={1.4}
                    toneMapped={false}
                  />
                </mesh>
                <mesh position={[0, -0.09, 0]}>
                  <cylinderGeometry args={[0.04, 0.06, 0.04, 12]} />
                  <Mat role="brass" />
                </mesh>
              </group>
            )
          })}
        </group>
      </group>
    </group>
  )
}

/** A miniature cherry tree: a twisting trunk, layered blossom pads and a few fallen petals. */
export function SakuraBonsai(props: { position?: Vec3; scale?: number }) {
  const parts = useMemo(() => {
    const trunk = taperedTube([
      new THREE.Vector3(0, 0.16, 0),
      new THREE.Vector3(0.12, 0.42, 0.04),
      new THREE.Vector3(-0.08, 0.7, -0.02),
      new THREE.Vector3(0.06, 0.96, 0.05),
    ], 0.085, 0.035, 24, 10).geometry
    const branch = taperedTube([
      new THREE.Vector3(-0.06, 0.66, 0),
      new THREE.Vector3(-0.3, 0.78, 0.06),
      new THREE.Vector3(-0.46, 0.84, 0.02),
    ], 0.04, 0.018, 12, 8).geometry
    const random = seeded(21)
    const blossoms: LeafItem[] = []
    const pads: [number, number, number, number][] = [[0.06, 1.02, 0.04, 0.34], [-0.44, 0.9, 0.02, 0.24], [0.26, 0.82, -0.05, 0.22]]
    for (const [x, y, z, r] of pads) {
      for (let i = 0; i < 34; i++) {
        const a = random() * Math.PI * 2
        const d = Math.sqrt(random()) * r
        blossoms.push({
          at: new THREE.Vector3(x + Math.cos(a) * d, y + (random() - 0.3) * r * 0.45, z + Math.sin(a) * d * 0.8),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 3, random() * 3, 0)),
          scale: [0.06, 0.05, 0.06],
        })
      }
    }
    const fallen: LeafItem[] = Array.from({ length: 7 }, () => ({
      at: new THREE.Vector3((random() - 0.5) * 0.7, 0.17, (random() - 0.5) * 0.4),
      quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, random() * 3, 0)),
      scale: [0.03, 0.006, 0.025],
    }))
    return { trunk, branch, blossoms, fallen }
  }, [])
  return (
    <group position={props.position} scale={props.scale}>
      <Slab size={[0.78, 0.14, 0.46]} radius={0.05} role="ceramic" tex="glaze" position={[0, 0.07, 0]} />
      <mesh position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.58, 1]}>
        <circleGeometry args={[0.34, 24]} />
        <Mat role="leaf" />
      </mesh>
      <mesh geometry={parts.trunk} castShadow>
        <Mat role="branch" />
      </mesh>
      <mesh geometry={parts.branch} castShadow>
        <Mat role="branch" />
      </mesh>
      <Leaves items={parts.blossoms} role="petal" />
      <Leaves items={parts.fallen} role="petal" castShadow={false} />
    </group>
  )
}

// ── Exterior: canopy and frontage ───────────────────────────────────────────

const BEAM_FRONT = 0.3
const BEAM_BOTTOM = 3.76
const FAIRY_ANCHORS = [-4.15, -2.1, 0, 2.1, 4.15]

type FairyLightsProps = {
  /** x of each point the wire is pinned to */
  anchors?: number[]
  y?: number
  z?: number
  sag?: number
  count?: number
  /** Bulb and wire size; 1 is sized for the café stall */
  size?: number
}

/** Warm bulbs on a wire draped in swags; by default along the stall's canopy beam. */
export function FairyLights({ anchors = FAIRY_ANCHORS, y = BEAM_BOTTOM - 0.02, z = BEAM_FRONT, sag = 0.32, count = 34, size = 1 }: FairyLightsProps) {
  const bulbs = useRef<THREE.InstancedMesh>(null)
  const material = useRef<THREE.MeshStandardMaterial>(null)
  const key = anchors.join(',')
  const { wire, points } = useMemo(() => {
    const curvePoints: THREE.Vector3[] = []
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i]
      const b = anchors[i + 1]
      for (let k = 0; k < 8; k++) {
        const t = k / 8
        curvePoints.push(new THREE.Vector3(a + (b - a) * t, y - Math.sin(t * Math.PI) * sag, z))
      }
    }
    curvePoints.push(new THREE.Vector3(anchors[anchors.length - 1], y, z))
    const curve = new THREE.CatmullRomCurve3(curvePoints)
    return {
      wire: new THREE.TubeGeometry(curve, 160, 0.012 * size, 5, false),
      points: Array.from({ length: count }, (_, i) => curve.getPointAt((i + 0.5) / count)),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, y, z, sag, count, size])
  useLayoutEffect(() => {
    if (!bulbs.current) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3(0.05, 0.065, 0.05).multiplyScalar(size)
    points.forEach((p, i) => bulbs.current!.setMatrixAt(i, m.compose(p.clone().setY(p.y - 0.05 * size), q, s)))
    bulbs.current.instanceMatrix.needsUpdate = true
  }, [points, size])
  useFrame(({ clock }) => {
    if (material.current) material.current.emissiveIntensity = 2.1 + Math.sin(clock.elapsedTime * 1.6) * 0.25
  })
  return (
    <group>
      <mesh geometry={wire}>
        <Mat role="thread" />
      </mesh>
      <instancedMesh ref={bulbs} args={[SPHERE, undefined, points.length]}>
        <Mat ref={material} role="bulb" emissive="#ffc766" emissiveIntensity={2.1} toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

type HangingIvyProps = {
  /** [x, z] of each post the ivy climbs */
  posts?: [number, number][]
  /** Radius of the spiral around each post */
  postRadius?: number
  top?: number
  height?: number
  /** x of each short curtain hanging from the front edge */
  curtains?: number[]
  curtainZ?: number
  /** Leaf and stem size; 1 is sized for the café stall */
  size?: number
  /** Run a vine along the top of the beam too */
  beamVine?: boolean
}

/** Ivy spiralling down the posts and in short curtains from the front edge; by default on the stall. */
export function HangingIvy({
  posts = [[-3.53, -0.72], [3.53, -0.72]],
  postRadius = 0.36,
  top = BEAM_BOTTOM,
  height = 3.6,
  curtains = [-3.9, -3.2, -2.4, 2.4, 3.2, 3.9, -0.9, 0.9],
  curtainZ = BEAM_FRONT,
  size = 1,
  beamVine = true,
}: HangingIvyProps) {
  const key = `${posts.join(';')}|${curtains.join(',')}|${top}|${height}|${size}`
  const parts = useMemo(() => {
    const random = seeded(5)
    const vines: THREE.BufferGeometry[] = []
    const leaves: LeafItem[] = []
    const addVine = (points: THREE.Vector3[], density: number) => {
      const { geometry, curve } = taperedTube(points, 0.016 * size, 0.008 * size, 40, 5)
      vines.push(geometry)
      const n = Math.round((curve.getLength() / size) * density)
      for (let i = 0; i < n; i++) {
        const at = curve.getPointAt(i / n).add(new THREE.Vector3((random() - 0.5) * 0.08 * size, 0, (random() - 0.5) * 0.08 * size))
        const s = (0.07 + random() * 0.04) * size
        leaves.push({
          at,
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 1.2 - 0.3, random() * Math.PI * 2, random() * 1.2 - 0.6)),
          scale: [s, s * 0.22, s * 0.8],
        })
      }
    }
    posts.forEach(([x, z], index) => {
      const spiral: THREE.Vector3[] = []
      for (let k = 0; k <= 14; k++) {
        const t = k / 14
        const a = t * Math.PI * 3.2 + index
        spiral.push(new THREE.Vector3(x + Math.cos(a) * postRadius, top - t * height, z + Math.sin(a) * postRadius))
      }
      addVine(spiral, 26)
    })
    for (const x of curtains) {
      const drop = (0.5 + random() * 0.7) * size
      addVine([
        new THREE.Vector3(x, top + 0.05 * size, curtainZ - 0.02 * size),
        new THREE.Vector3(x + (random() - 0.5) * 0.2 * size, top - drop * 0.5, curtainZ + 0.06 * size),
        new THREE.Vector3(x + (random() - 0.5) * 0.3 * size, top - drop, curtainZ + 0.04 * size),
      ], 30)
    }
    if (beamVine) {
      addVine([
        new THREE.Vector3(-4.2, BEAM_BOTTOM + 0.44, BEAM_FRONT),
        new THREE.Vector3(0, BEAM_BOTTOM + 0.47, BEAM_FRONT + 0.03),
        new THREE.Vector3(4.2, BEAM_BOTTOM + 0.44, BEAM_FRONT),
      ], 22)
    }
    return { vines, leaves }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return (
    <group>
      {parts.vines.map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Mat role="branch" />
        </mesh>
      ))}
      <Leaves items={parts.leaves} role="leaf" />
    </group>
  )
}

/** A tall cedar planter of ferns standing on the ground outside the counter. */
export function FernPlanter(props: { position?: Vec3; scale?: number }) {
  const fronds = useMemo(() => buildFronds(14, 1.35, 13, 1.2), [])
  return (
    <group position={props.position} scale={props.scale}>
      <Slab size={[0.95, 1.1, 0.95]} radius={0.06} role="woodDark" tex="woodV" position={[0, 0.55, 0]} />
      <Slab size={[1.05, 0.1, 1.05]} radius={0.04} role="wood" tex="wood" position={[0, 1.1, 0]} />
      <mesh position={[0, 1.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.82, 0.82]} />
        <Mat role="soil" />
      </mesh>
      <group position={[0, 1.14, 0]}>
        <Fronds fronds={fronds} />
      </group>
    </group>
  )
}

/** A round oak table with two chairs and a cup waiting on it. */
export function OakTableSet(props: { position?: Vec3; rotationY?: number; scale?: number }) {
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]} scale={props.scale}>
      <mesh position={[0, 1.02, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.72, 0.72, 0.08, 40]} />
        <Mat role="oak" tex="wood" />
      </mesh>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 0.98, 14]} />
        <Mat role="woodDark" />
      </mesh>
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.36, 0.4, 0.06, 24]} />
        <Mat role="woodDark" />
      </mesh>
      <mesh position={[0.12, 1.12, 0.1]} castShadow>
        <cylinderGeometry args={[0.1, 0.075, 0.14, 18]} />
        <Mat role="ceramic" tex="glaze" />
      </mesh>
      {[-1, 1].map(side => (
        <group key={side} position={[side * 1.05, 0, 0]} rotation={[0, side * Math.PI / 2, 0]}>
          <Slab size={[0.62, 0.07, 0.58]} radius={0.03} role="oak" tex="wood" position={[0, 0.62, 0]} />
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
            <Slab key={`${sx}${sz}`} size={[0.06, 0.62, 0.06]} radius={0.02} role="woodDark" position={[sx * 0.25, 0.31, sz * 0.23]} />
          ))}
          <Slab size={[0.62, 0.66, 0.06]} radius={0.03} role="oak" tex="woodV" position={[0, 0.98, 0.27]} />
        </group>
      ))}
    </group>
  )
}

/** Two cushioned benches facing each other under a small blossoming tree. */
export function SakuraBooth(props: { position?: Vec3; rotationY?: number; scale?: number }) {
  const tree = useMemo(() => {
    const trunk = taperedTube([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.12, 1.2, 0.05),
      new THREE.Vector3(-0.1, 2.3, 0),
      new THREE.Vector3(0.05, 2.9, 0.04),
    ], 0.16, 0.06, 24, 10).geometry
    const random = seeded(77)
    const puffs: LeafItem[] = []
    for (let i = 0; i < 26; i++) {
      const a = random() * Math.PI * 2
      const d = Math.sqrt(random()) * 1.25
      const s = 0.3 + random() * 0.25
      puffs.push({
        at: new THREE.Vector3(Math.cos(a) * d, 2.85 + (random() - 0.4) * 0.6, Math.sin(a) * d),
        quat: new THREE.Quaternion(),
        scale: [s, s * 0.8, s],
      })
    }
    return { trunk, puffs }
  }, [])
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]} scale={props.scale}>
      <mesh geometry={tree.trunk} castShadow>
        <Mat role="branch" />
      </mesh>
      <Leaves items={tree.puffs} role="petal" />
      {[-1, 1].map(side => (
        <group key={side} position={[side * 0.95, 0, 0.9]} rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
          <Slab size={[1.5, 0.1, 0.55]} radius={0.04} role="woodDark" tex="wood" position={[0, 0.5, 0]} />
          <Slab size={[1.4, 0.12, 0.48]} radius={0.06} role="cushion" position={[0, 0.6, 0]} />
          <Slab size={[1.5, 0.6, 0.08]} radius={0.04} role="woodDark" tex="woodV" position={[0, 0.85, -0.26]} />
          <Slab size={[1.36, 0.42, 0.12]} radius={0.06} role="cushion" position={[0, 0.88, -0.18]} />
          {[-0.65, 0.65].map(x => (
            <Slab key={x} size={[0.08, 0.5, 0.45]} radius={0.03} role="woodDark" position={[x, 0.25, 0]} />
          ))}
        </group>
      ))}
      <mesh position={[0, 0.7, 0.9]} castShadow receiveShadow>
        <cylinderGeometry args={[0.36, 0.36, 0.06, 28]} />
        <Mat role="oak" tex="wood" />
      </mesh>
      <mesh position={[0, 0.35, 0.9]}>
        <cylinderGeometry args={[0.05, 0.07, 0.68, 10]} />
        <Mat role="woodDark" />
      </mesh>
    </group>
  )
}

// ── More counter pieces ─────────────────────────────────────────────────────

/** A cedar shelf fixed to a stall post, holding three little tea tins and a jar. */
export function PostShelf(props: { position?: Vec3; rotationY?: number; scale?: number }) {
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]} scale={props.scale}>
      <Slab size={[0.9, 0.06, 0.34]} radius={0.02} role="wood" tex="wood" position={[0, 0, 0]} />
      {[-1, 1].map(side => (
        <Slab key={side} size={[0.05, 0.22, 0.26]} radius={0.015} role="woodDark" position={[side * 0.34, -0.12, -0.03]} />
      ))}
      {([[-0.28, 'tin', 0.11, 0.2], [-0.04, 'tinLid', 0.09, 0.16], [0.18, 'terracotta', 0.08, 0.13]] as const).map(([x, role, r, h]) => (
        <group key={x} position={[x, 0.03, 0]}>
          <mesh position={[0, h / 2, 0]} castShadow>
            <cylinderGeometry args={[r, r, h, 24]} />
            <Mat role={role} />
          </mesh>
          <mesh position={[0, h + 0.012, 0]} castShadow>
            <cylinderGeometry args={[r * 1.04, r * 1.04, 0.03, 24]} />
            <Mat role={role === 'terracotta' ? 'wood' : 'tinLid'} />
          </mesh>
        </group>
      ))}
      <mesh position={[0.34, 0.1, 0.02]} castShadow>
        <sphereGeometry args={[0.07, 16, 12]} />
        <Mat role="amber" transparent opacity={0.85} />
      </mesh>
    </group>
  )
}

/** A rounded lacquer tray with three small cups and a little teapot. */
export function ServingTray(props: { position?: Vec3; rotationY?: number; scale?: number }) {
  const cup = useMemo(() => lathe(p => {
    p.moveTo(0, 0)
    p.lineTo(0.06, 0)
    p.quadraticCurveTo(0.075, 0.01, 0.08, 0.04)
    p.lineTo(0.09, 0.11)
    p.lineTo(0.08, 0.11)
    p.lineTo(0.07, 0.02)
    p.lineTo(0, 0.02)
  }, 28, 3), [])
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]} scale={props.scale}>
      <Slab size={[0.98, 0.05, 0.56]} radius={0.02} role="woodDark" position={[0, 0.025, 0]} />
      {[[0.49, 0], [-0.49, 0]].map(([x]) => (
        <Slab key={x} size={[0.04, 0.08, 0.56]} radius={0.015} role="woodDark" position={[x, 0.06, 0]} />
      ))}
      {[[0, 0.28], [0, -0.28]].map(([, z]) => (
        <Slab key={z} size={[0.98, 0.08, 0.04]} radius={0.015} role="woodDark" position={[0, 0.06, z]} />
      ))}
      {[-0.28, -0.06, 0.16].map((x, i) => (
        <mesh key={x} geometry={cup} position={[x, 0.05, i === 1 ? 0.1 : -0.06]} castShadow receiveShadow>
          <Mat role="ceramic" tex="glaze" />
        </mesh>
      ))}
      <group position={[0.33, 0.05, 0.04]}>
        <mesh position={[0, 0.09, 0]} scale={[1, 0.85, 1]} castShadow>
          <sphereGeometry args={[0.11, 22, 16]} />
          <Mat role="vase" tex="ceramic" />
        </mesh>
        <mesh position={[0.12, 0.1, 0]} rotation={[0, 0, -0.9]} castShadow>
          <cylinderGeometry args={[0.014, 0.024, 0.1, 10]} />
          <Mat role="vase" />
        </mesh>
        <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.08, 0.01, 8, 20, Math.PI]} />
          <Mat role="bamboo" />
        </mesh>
      </group>
    </group>
  )
}

/** A premium tea set: two stacked chawan on a stand, a bamboo scoop and a lidded caddy. */
export function ChawanSet(props: { position?: Vec3; rotationY?: number; scale?: number }) {
  const bowl = useMemo(() => lathe(p => {
    p.moveTo(0, 0)
    p.lineTo(0.09, 0)
    p.lineTo(0.1, 0.03)
    p.quadraticCurveTo(0.2, 0.06, 0.21, 0.18)
    p.lineTo(0.195, 0.18)
    p.quadraticCurveTo(0.18, 0.07, 0.08, 0.05)
    p.lineTo(0, 0.05)
  }, 40, 5), [])
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]} scale={props.scale}>
      <Slab size={[0.62, 0.05, 0.36]} radius={0.02} role="wood" tex="wood" position={[0, 0.025, 0]} />
      <mesh geometry={bowl} position={[-0.12, 0.05, 0]} castShadow receiveShadow>
        <Mat role="tinLid" />
      </mesh>
      <mesh geometry={bowl} position={[-0.12, 0.11, 0]} scale={0.92} castShadow receiveShadow>
        <Mat role="ceramic" tex="glaze" />
      </mesh>
      <mesh position={[0.17, 0.13, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.075, 0.16, 22]} />
        <Mat role="lanternFrame" />
      </mesh>
      <mesh position={[0.17, 0.22, 0]} castShadow>
        <sphereGeometry args={[0.07, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Mat role="lanternFrame" />
      </mesh>
      <mesh position={[0.05, 0.06, 0.13]} rotation={[0, 0.3, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[0.008, 0.24, 4, 8]} />
        <Mat role="bamboo" />
      </mesh>
    </group>
  )
}

/** A small andon: a paper lantern in a wooden frame that glows warmly on the counter. */
export function TableLantern(props: { position?: Vec3; scale?: number }) {
  const paper = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (paper.current) paper.current.emissiveIntensity = 0.7 + Math.sin(clock.elapsedTime * 2.2) * 0.08 + Math.sin(clock.elapsedTime * 5.1) * 0.04
  })
  return (
    <group position={props.position} scale={props.scale}>
      <Slab size={[0.34, 0.04, 0.34]} radius={0.015} role="woodDark" position={[0, 0.02, 0]} />
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[0.24, 0.4, 0.24]} />
        <Mat ref={paper} role="paper" emissive="#ffbf6b" emissiveIntensity={0.7} />
      </mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
        <Slab key={`${sx}${sz}`} size={[0.035, 0.46, 0.035]} radius={0.01} role="woodDark" position={[sx * 0.13, 0.25, sz * 0.13]} />
      ))}
      <Slab size={[0.3, 0.03, 0.3]} radius={0.01} role="woodDark" position={[0, 0.47, 0]} />
    </group>
  )
}

// ── More exterior pieces ────────────────────────────────────────────────────

/** A moss-lined hanging basket overflowing with flowers and trailing leaves. */
export function FlowerBasket(props: { position?: Vec3; scale?: number; seed?: number }) {
  const parts = useMemo(() => {
    const random = seeded(31 + (props.seed ?? 0))
    const flowers: LeafItem[] = []
    const leaves: LeafItem[] = []
    for (let i = 0; i < 26; i++) {
      const a = random() * Math.PI * 2
      const d = Math.sqrt(random()) * 0.24
      flowers.push({
        at: new THREE.Vector3(Math.cos(a) * d, 0.04 + random() * 0.08, Math.sin(a) * d),
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(random(), random() * 3, 0)),
        scale: [0.05, 0.035, 0.05],
      })
    }
    for (let i = 0; i < 40; i++) {
      const a = random() * Math.PI * 2
      const drop = random() * 0.35
      leaves.push({
        at: new THREE.Vector3(Math.cos(a) * (0.26 + drop * 0.1), -drop, Math.sin(a) * (0.26 + drop * 0.1)),
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 1.5, a, random())),
        scale: [0.05, 0.012, 0.04],
      })
    }
    return { flowers, leaves }
  }, [props.seed])
  return (
    <group position={props.position} scale={props.scale}>
      {/* Three cords from the rim meet at a hook above the basket */}
      {[0, 1, 2].map(i => {
        const a = (i / 3) * Math.PI * 2
        const rim = new THREE.Vector3(Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26)
        const hook = new THREE.Vector3(0, 0.56, 0)
        const dir = hook.clone().sub(rim)
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
        return (
          <mesh key={i} position={rim.clone().lerp(hook, 0.5)} quaternion={quat}>
            <cylinderGeometry args={[0.005, 0.005, dir.length(), 5]} />
            <Mat role="thread" />
          </mesh>
        )
      })}
      <mesh position={[0, -0.02, 0]} rotation={[Math.PI, 0, 0]} castShadow>
        <sphereGeometry args={[0.28, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Mat role="branch" />
      </mesh>
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.27, 24]} />
        <Mat role="leaf" />
      </mesh>
      <Leaves items={parts.flowers} role="petal" />
      <Leaves items={parts.leaves} role="leaf" />
    </group>
  )
}

/** A wooden sign with the café's leaf mark, hanging from two little chains. */
export function HangingSign(props: { position?: Vec3; rotationY?: number; scale?: number }) {
  const swing = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (swing.current) swing.current.rotation.x = Math.sin(clock.elapsedTime * 1.1) * 0.04
  })
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]} scale={props.scale}>
      <group ref={swing}>
        {[-0.32, 0.32].map(x => (
          <mesh key={x} position={[x, -0.15, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.3, 5]} />
            <Mat role="brass" />
          </mesh>
        ))}
        <Slab size={[0.9, 0.42, 0.06]} radius={0.05} role="oak" tex="wood" position={[0, -0.5, 0]} />
        <Slab size={[0.8, 0.32, 0.02]} radius={0.04} role="woodDark" position={[0, -0.5, 0.032]} />
        <Slab size={[0.8, 0.32, 0.02]} radius={0.04} role="woodDark" position={[0, -0.5, -0.032]} />
        {[1, -1].map(side => (
          <group key={side} position={[0, -0.5, side * 0.045]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
            <Ball role="leaf" position={[-0.07, 0.02, 0]} rotation={[0, 0, 0.7]} scale={[0.05, 0.11, 0.01]} />
            <Ball role="leaf" position={[0.07, 0.03, 0]} rotation={[0, 0, -0.6]} scale={[0.06, 0.13, 0.01]} />
          </group>
        ))}
      </group>
    </group>
  )
}

/** A wooden post with a glowing paper lantern hung from its crossarm. */
export function PostLantern(props: { position?: Vec3; rotationY?: number; scale?: number }) {
  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]} scale={props.scale}>
      <Slab size={[0.4, 0.12, 0.4]} radius={0.04} role="woodDark" position={[0, 0.06, 0]} />
      <Slab size={[0.16, 2.3, 0.16]} radius={0.04} role="woodDark" tex="woodV" position={[0, 1.2, 0]} />
      <Slab size={[0.6, 0.1, 0.12]} radius={0.03} role="woodDark" position={[0.22, 2.25, 0]} />
      <group position={[0.42, 1.98, 0]}>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.18, 5]} />
          <Mat role="thread" />
        </mesh>
        <mesh scale={[1, 1.25, 1]} castShadow>
          <sphereGeometry args={[0.17, 22, 16]} />
          <Mat role="paper" emissive="#ffb35a" emissiveIntensity={1.5} />
        </mesh>
        {[-0.18, 0.18].map(y => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.04, 16]} />
            <Mat role="lanternFrame" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

// ── Placement ───────────────────────────────────────────────────────────────

/** Mounted on the stall itself: drawn by the café scene. */
const STALL_ITEMS: Record<string, () => ReactElement> = {
  interior_toy: () => <LuckyCat position={[-2.56, 0, -0.34]} />,
  interior_lanterns: () => (
    <>
      <HangingLantern x={-2.63} phase={0} />
      <HangingLantern x={2.63} phase={2.4} />
    </>
  ),
  interior_flower: () => <BlossomBranch />,
  interior_fern: () => <PottedFern position={[3.55, 0, 0.45]} scale={0.95} />,
  exterior_chandelier: () => <TeaChandelier position={[0, BEAM_BOTTOM, 0.42]} scale={0.95} />,
  exterior_bonsai: () => <SakuraBonsai position={[3.25, 0, -0.55]} scale={1.05} />,
  exterior_fairy: () => <FairyLights />,
  exterior_ivy: () => <HangingIvy />,
  interior_shelf: () => <PostShelf position={[-3.53, 1.55, -0.32]} />,
  interior_tray: () => <ServingTray position={[0.62, 0, -0.82]} rotationY={0.08} />,
  interior_chawan_set: () => <ChawanSet position={[-0.82, 0, -0.78]} rotationY={-0.1} />,
  interior_table_lantern: () => <TableLantern position={[1.38, 0, -0.78]} />,
  // The premium mat and the rose awning restyle the stall itself, see StallProps
  exterior_baskets: () => (
    <>
      <FlowerBasket position={[-2.9, 3.05, 0.32]} />
      <FlowerBasket position={[2.9, 3.05, 0.32]} seed={4} />
    </>
  ),
  exterior_sign: () => <HangingSign position={[0, BEAM_BOTTOM - 0.02, -1.15]} />,
  interior_golden_whisk: () => <ChawanSet position={[-1.92, 0, -0.78]} rotationY={0.14} />,
  interior_scroll_alcove: () => <PostShelf position={[3.53, 1.55, -0.32]} />,
  interior_imperial_tea_chest: () => (
    <>
      <ServingTray position={[-0.18, 0, -0.86]} rotationY={-0.06} />
      <TableLantern position={[2.15, 0, -0.78]} />
    </>
  ),
}

/** Standing in the park around the café: drawn by the park, so they show from outside and through the window. */
const FORECOURT_ITEMS: Record<string, () => ReactElement> = {
  exterior_ferns: () => (
    <>
      <FernPlanter position={[-4.15, GROUND, -1.8]} />
      <FernPlanter position={[4.15, GROUND, -1.8]} />
    </>
  ),
  exterior_oak: () => <OakTableSet position={[5.6, GROUND, -3.9]} rotationY={0.35} />,
  exterior_sakura: () => <SakuraBooth position={[-6.4, GROUND, -5.4]} rotationY={-0.5} />,
  exterior_post_lanterns: () => (
    <>
      <PostLantern position={[-5.0, GROUND, -2.3]} rotationY={Math.PI} />
      <PostLantern position={[5.0, GROUND, -2.3]} />
    </>
  ),
  exterior_stone_lanterns: () => (
    <>
      <PostLantern position={[-3.2, GROUND, -4.6]} rotationY={Math.PI} />
      <PostLantern position={[3.2, GROUND, -4.6]} />
    </>
  ),
  exterior_koi_basin: () => (
    <>
      <FernPlanter position={[-5.9, GROUND, -3.2]} />
      <OakTableSet position={[-5.4, GROUND, -3.9]} rotationY={-0.35} />
    </>
  ),
  exterior_sakura_arch: () => <SakuraBooth position={[6.2, GROUND, -5.4]} rotationY={0.5} />,
}

function placed(items: Record<string, () => ReactElement>, decor: readonly string[]) {
  return decor.map(id => {
    const Item = items[id]
    return Item ? <Item key={id} /> : null
  })
}

/** Decorations mounted on the stall itself, seen from behind the counter. */
export function StallDecor({ decor }: { decor: readonly string[] }) {
  return <group>{placed(STALL_ITEMS, decor)}</group>
}

/** Decorations that stand in the park around the café, in stall coordinates. */
export function ForecourtDecor({ decor }: { decor: readonly string[] }) {
  return <group>{placed(FORECOURT_ITEMS, decor)}</group>
}

/** Close-ups for items whose in-scene placement is too spread out to read as a thumbnail. */
const PREVIEW_ITEMS: Record<string, () => ReactElement> = {
  exterior_ferns: () => <FernPlanter />,
  exterior_post_lanterns: () => <PostLantern />,
  exterior_baskets: () => <FlowerBasket />,
  exterior_sign: () => <HangingSign />,
  interior_shelf: () => <PostShelf />,
  interior_mat_premium: () => (
    <group rotation={[0.55, 0, 0]}>
      <PremiumMat />
    </group>
  ),
  exterior_awning_rose: () => <AwningSwatch />,
}

/** Preview of the rose awning: a short run of noren in the rose cloth. */
function AwningSwatch() {
  return (
    <group>
      {[-0.7, 0, 0.7].map(x => (
        <mesh key={x} position={[x, 0.5, 0]}>
          <boxGeometry args={[0.64, 1, 0.035]} />
          <Mat role="cloth" color="#c98a8f" />
        </mesh>
      ))}
      <mesh position={[0, 1.02, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.04, 2.1, 6, 12]} />
        <Mat role="woodDark" />
      </mesh>
    </group>
  )
}

/** One decoration on its own, for shop thumbnails rendered from the real component. */
export function DecorItem({ id }: { id: string }) {
  const Item = PREVIEW_ITEMS[id] ?? STALL_ITEMS[id] ?? FORECOURT_ITEMS[id]
  return Item ? <Item /> : null
}

/** Every decoration the shop sells has a 3D component here. */
export const DECOR_IDS = [...new Set([...Object.keys(STALL_ITEMS), ...Object.keys(FORECOURT_ITEMS), ...Object.keys(PREVIEW_ITEMS)])]
