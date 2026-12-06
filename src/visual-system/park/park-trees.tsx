import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createFoliagePuff, createOrganicTrunk } from './park-geometry'
import { parkColor, ParkMat, useParkLook, type ParkRole } from './park-look'

/**
 * Trees and bushes built the way the reference sculpts them: a forked, tapered trunk whose
 * branches reach into a few rounded clusters, each made of many small lumpy florets. Every canopy
 * is one instanced draw call, with per-floret colour variation and top-light baked into the colours.
 */

export type TreeVariant = 'main' | 'light' | 'blossom'

function seeded(seed: number) {
  let s = Math.floor(seed * 9973) % 2147483647 || 1
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

type Floret = { at: THREE.Vector3; scale: THREE.Vector3; shade: number; tint: number }
type Cluster = { centre: THREE.Vector3; radius: number }

/** Florets covering the upper three quarters of each cluster, plus a filler core so no gaps show. */
function florets(clusters: Cluster[], canopyTop: number, canopyBottom: number, random: () => number, size = 0.36): Floret[] {
  const out: Floret[] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (const { centre, radius } of clusters) {
    const count = Math.round(10 + radius * 10)
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 1.55
      const ring = Math.sqrt(Math.max(0, 1 - y * y))
      const a = i * golden + random() * 0.4
      const dir = new THREE.Vector3(Math.cos(a) * ring, y, Math.sin(a) * ring)
      const s = radius * size * (0.85 + random() * 0.35)
      const at = centre.clone().addScaledVector(dir, radius * 0.72)
      const height = (at.y - canopyBottom) / Math.max(0.01, canopyTop - canopyBottom)
      out.push({
        at,
        scale: new THREE.Vector3(s, s * 0.88, s),
        // Lighter on top and on the outside, darker underneath: soft clay shading without extra lights
        shade: 0.72 + 0.2 * height + 0.12 * Math.max(0, dir.y),
        tint: random(),
      })
    }
    out.push({ at: centre.clone(), scale: new THREE.Vector3(radius * 0.86, radius * 0.78, radius * 0.86), shade: 0.68, tint: 0.5 })
  }
  return out
}

const FLORET = createFoliagePuff(1, 1.7)
const scratch = { matrix: new THREE.Matrix4(), quat: new THREE.Quaternion(), color: new THREE.Color(), euler: new THREE.Euler() }

function Canopy({ items, roles }: { items: Floret[]; roles: [ParkRole, ParkRole, ParkRole?] }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const look = useParkLook()
  useLayoutEffect(() => {
    const m = mesh.current
    if (!m) return
    const [a, b, accent] = roles.map(role => role && new THREE.Color(parkColor(look, role)))
    items.forEach((item, i) => {
      scratch.euler.set(item.tint * 2, item.tint * 5, 0)
      scratch.quat.setFromEuler(scratch.euler)
      m.setMatrixAt(i, scratch.matrix.compose(item.at, scratch.quat, item.scale))
      scratch.color.copy(a!).lerp(b!, item.tint)
      // A few florets in the accent colour (pale blossom, sunlit leaves) break up the mass
      if (accent && item.tint > 0.82) scratch.color.lerp(accent, 0.35)
      m.setColorAt(i, scratch.color.multiplyScalar(item.shade))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [items, roles, look])
  return (
    <instancedMesh ref={mesh} args={[FLORET, undefined, items.length]} castShadow receiveShadow>
      <meshStandardMaterial color="#ffffff" roughness={0.86} />
    </instancedMesh>
  )
}

const TREE_SHAPES: Record<TreeVariant, { clusters: number; spread: number; height: number; radius: number; rise: number; floret: number }> = {
  main: { clusters: 6, spread: 0.9, height: 1.85, radius: 0.74, rise: 0.45, floret: 0.36 },
  light: { clusters: 5, spread: 0.66, height: 2.0, radius: 0.64, rise: 0.7, floret: 0.36 },
  blossom: { clusters: 7, spread: 0.98, height: 1.8, radius: 0.7, rise: 0.36, floret: 0.3 },
}

const TREE_ROLES: Record<TreeVariant, [ParkRole, ParkRole, ParkRole?]> = {
  main: ['foliageMain', 'foliageLight', 'bush'],
  light: ['foliageLight', 'foliageMain'],
  blossom: ['foliageBlossom', 'foliageBlossom', 'flowerPetal'],
}

function buildTree(variant: TreeVariant, seed: number) {
  const random = seeded(seed + 1)
  const shape = TREE_SHAPES[variant]
  const trunkTop = new THREE.Vector3((random() - 0.5) * 0.16, 1.3, (random() - 0.5) * 0.12)
  const clusters: Cluster[] = [{ centre: new THREE.Vector3(trunkTop.x, shape.height + shape.rise, trunkTop.z), radius: shape.radius * 1.05 }]
  for (let i = 0; i < shape.clusters - 1; i++) {
    const a = (i / (shape.clusters - 1)) * Math.PI * 2 + random() * 0.7
    const d = shape.spread * (0.8 + random() * 0.35)
    clusters.push({
      centre: new THREE.Vector3(trunkTop.x + Math.cos(a) * d, shape.height + (random() - 0.4) * shape.rise, trunkTop.z + Math.sin(a) * d),
      radius: shape.radius * (0.78 + random() * 0.3),
    })
  }
  const top = Math.max(...clusters.map(c => c.centre.y + c.radius))
  const bottom = Math.min(...clusters.map(c => c.centre.y - c.radius))
  const items = florets(clusters, top, bottom, random, shape.floret)

  // Branches fork from the top of the trunk into each cluster, so the structure reads under the canopy
  const branches = clusters.map(({ centre }, i) => {
    const start = trunkTop.clone().add(new THREE.Vector3(0, -0.15 * (i % 2), 0))
    const mid = start.clone().lerp(centre, 0.5).add(new THREE.Vector3(0, 0.12, 0))
    const end = start.clone().lerp(centre, 0.85)
    const curve = new THREE.CatmullRomCurve3([start, mid, end])
    const tube = new THREE.TubeGeometry(curve, 10, 1, 8, false)
    const position = tube.attributes.position
    const centreAt = new THREE.Vector3()
    const vertex = new THREE.Vector3()
    for (let k = 0; k < position.count; k++) {
      const t = Math.floor(k / 9) / 10
      curve.getPointAt(Math.min(1, t), centreAt)
      vertex.fromBufferAttribute(position, k).sub(centreAt).normalize()
      vertex.multiplyScalar(THREE.MathUtils.lerp(0.13, 0.04, t)).add(centreAt)
      position.setXYZ(k, vertex.x, vertex.y, vertex.z)
    }
    tube.computeVertexNormals()
    return tube
  })
  const trunk = createOrganicTrunk(1.4, 0.34, 0.16, trunkTop.x, trunkTop.z)
  // Keep only positions and normals so the trunk and branch tubes merge into one draw call
  const parts = [trunk, ...branches].map(g => {
    const flat = g.index ? g.toNonIndexed() : g
    const clean = new THREE.BufferGeometry()
    clean.setAttribute('position', flat.attributes.position)
    clean.setAttribute('normal', flat.attributes.normal)
    return clean
  })
  const wood = mergeGeometries(parts)!
  return { items, wood }
}

const treeCache = new Map<string, ReturnType<typeof buildTree>>()

/** A sculpted clay tree. A few variants and seeds cover the park without dozens of unique assets. */
const DEBUG = new URLSearchParams(location.search)
export function StylizedTree({
  position,
  scale = 1,
  variant = 'main',
  phase = 0,
}: {
  position: [number, number, number]
  scale?: number
  variant?: TreeVariant
  phase?: number
}) {
  const crown = useRef<THREE.Group>(null)
  const key = `${variant}:${phase.toFixed(2)}`
  const tree = useMemo(() => {
    let built = treeCache.get(key)
    if (!built) {
      built = buildTree(variant, phase)
      treeCache.set(key, built)
    }
    return built
  }, [key, variant, phase])

  useFrame(({ clock }) => {
    if (!crown.current) return
    const t = clock.elapsedTime + phase
    crown.current.rotation.z = Math.sin(t * 1.1) * 0.018
    crown.current.rotation.x = Math.cos(t * 0.85) * 0.012
  })

  if (DEBUG.has('notrees')) return null
  return (
    <group position={position} scale={scale} rotation={[0, phase * 1.3, 0]}>
      <mesh geometry={tree.wood} castShadow receiveShadow>
        <ParkMat role="trunk" />
      </mesh>
      {/* The crown sways from the top of the trunk */}
      <group position={[0, 1.3, 0]}>
        <group ref={crown}>
          <group position={[0, -1.3, 0]}>
            <Canopy items={tree.items} roles={TREE_ROLES[variant]} />
          </group>
        </group>
      </group>
    </group>
  )
}

const bushCache = new Map<number, Floret[]>()

/** A low cluster of the same florets as the trees. */
export function MossBush({ position, scale = 1, seed = 0 }: { position: [number, number, number]; scale?: number; seed?: number }) {
  const items = useMemo(() => {
    let built = bushCache.get(seed)
    if (!built) {
      const random = seeded(seed + 7)
      const clusters: Cluster[] = [
        { centre: new THREE.Vector3(0, 0.36, 0), radius: 0.46 },
        { centre: new THREE.Vector3(0.36, 0.26, 0.12), radius: 0.32 },
        { centre: new THREE.Vector3(-0.34, 0.27, -0.1), radius: 0.34 },
      ]
      built = florets(clusters, 0.82, 0, random, 0.42)
      bushCache.set(seed, built)
    }
    return built
  }, [seed])
  return (
    <group position={position} scale={scale}>
      <Canopy items={items} roles={['bush', 'foliageMain', 'foliageLight']} />
    </group>
  )
}
