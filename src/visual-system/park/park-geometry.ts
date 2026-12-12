import * as THREE from 'three'

// ═══════════════════════════════════════════════════════════════════════════════
// Handcrafted Clay-Miniature Geometry Library (Zero Flat Shading, Zero Sharp Primitives)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Create a smoothly beveled rounded box (all 12 edges + 8 corners softly rounded).
 * Centered at (0, 0, 0). Use for all walls, counters, planks, frames, and roofs.
 */
export function createRoundedBox(
  w: number,
  h: number,
  d: number,
  radius = 0.06,
  curveSegments = 6,
): THREE.BufferGeometry {
  const r = Math.min(radius, w * 0.42, h * 0.42, d * 0.42)
  const hw = w * 0.5 - r
  const hh = h * 0.5 - r
  const shape = new THREE.Shape()
  shape.moveTo(-hw, -hh - r)
  shape.lineTo(hw, -hh - r)
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh)
  shape.lineTo(hw + r, hh)
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r)
  shape.lineTo(-hw, hh + r)
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh)
  shape.lineTo(-hw - r, -hh)
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r)

  const extrudeDepth = Math.max(0.004, d - 2 * r)
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: curveSegments,
    curveSegments,
  })
  geom.center()
  geom.computeVertexNormals()
  return geom
}

/**
 * Create a smooth, organically asymmetric rounded river stone / pebble / boulder.
 * High subdivision with smooth vertex normals — zero angular facets!
 */
export function createOrganicRock(
  rx: number,
  ry: number,
  rz: number,
  seed = 1,
  flattenBottom = 0.35,
): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1, 24, 18)
  const pos = geom.attributes.position
  const v = new THREE.Vector3()
  const p1 = seed * 1.73
  const p2 = seed * 3.11
  const p3 = seed * 5.27

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const nx = v.x
    const ny = v.y
    const nz = v.z

    // Gentle low-frequency organic asymmetry (clay pebble softness)
    const d1 = Math.sin(nx * 2.1 + p1) * Math.cos(nz * 1.9 + p2) * 0.11
    const d2 = Math.cos(ny * 2.4 + nx * 1.6 + p3) * 0.08
    const d3 = Math.sin((nx - nz) * 3.0 + p2) * 0.045
    const s = 1 + d1 + d2 + d3

    let x = nx * rx * s
    let y = ny * ry * s
    let z = nz * rz * s

    // Gently flatten underside so stone nestles naturally into soil/riverbank
    if (y < 0) {
      y *= 1 - flattenBottom
    }
    pos.setXYZ(i, x, y, z)
  }

  pos.needsUpdate = true
  geom.computeVertexNormals()
  return geom
}

/**
 * Smooth organic foliage puff (subdivided spheroid with soft organic undulation).
 * Never faceted; combine 6-9 overlapping puffs to form a handcrafted clay tree crown.
 */
export function createFoliagePuff(radius = 1, seed = 1): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(radius, 24, 18)
  const pos = geom.attributes.position
  const v = new THREE.Vector3()
  const p1 = seed * 2.31
  const p2 = seed * 4.17

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const len = v.length() || 1
    const nx = v.x / len
    const ny = v.y / len
    const nz = v.z / len
    const lump =
      1 +
      0.075 * Math.sin(nx * 2.8 + p1) * Math.cos(nz * 2.5 + p2) +
      0.055 * Math.cos(ny * 2.4 - nx * 2.1 + p2)
    // Gently plump bottom, soft dome top
    const yScale = ny < 0 ? 0.86 : 1.02
    pos.setXYZ(i, v.x * lump, v.y * lump * yScale, v.z * lump)
  }

  pos.needsUpdate = true
  geom.computeVertexNormals()
  return geom
}

/**
 * Smooth curved, organically tapered tree trunk with flared root base.
 */
export function createOrganicTrunk(
  height = 1.6,
  baseR = 0.34,
  topR = 0.19,
  bendX = 0.08,
  bendZ = 0.05,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.08, 0),
    new THREE.Vector3(bendX * 0.35, height * 0.35, bendZ * 0.35),
    new THREE.Vector3(bendX * 0.85, height * 0.72, bendZ * 0.85),
    new THREE.Vector3(bendX, height, bendZ),
  ])
  const tubular = 20
  const radial = 18
  const frames = curve.computeFrenetFrames(tubular, false)
  const positions: number[] = []
  const indices: number[] = []
  const center = new THREE.Vector3()
  const vtx = new THREE.Vector3()

  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular
    curve.getPointAt(t, center)
    // Flared root skirt at bottom (t < 0.25) tapering smoothly into upper trunk
    const rootFlare = Math.pow(Math.max(0, 1 - t * 3.8), 2) * baseR * 0.42
    const r = THREE.MathUtils.lerp(baseR, topR, Math.pow(t, 0.72)) + rootFlare
    const N = frames.normals[i]
    const B = frames.binormals[i]
    for (let j = 0; j <= radial; j++) {
      const theta = (j / radial) * Math.PI * 2
      const rootFlute = 1 + Math.sin(theta * 5) * 0.06 * Math.max(0, 1 - t * 3.2)
      vtx.copy(center)
        .addScaledVector(N, Math.cos(theta) * r * rootFlute)
        .addScaledVector(B, Math.sin(theta) * r * rootFlute)
      positions.push(vtx.x, vtx.y, vtx.z)
    }
  }

  const stride = radial + 1
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, d, a, d, b)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2x Wider Organic River Spline, Exact Bridge Geometry & Rolling Park Terrain
// ═══════════════════════════════════════════════════════════════════════════════

export const PARK_RIVER_POINTS = [
  new THREE.Vector3(64, 0, -6),
  new THREE.Vector3(38, 0, -4.5),
  new THREE.Vector3(26.0, 0, -2.4),
  new THREE.Vector3(17.5, 0, -1.0),
  new THREE.Vector3(10.5, 0, 0.2),
  new THREE.Vector3(4.2, 0, 1.85),  // Bridge crossing — gentle 3/4 angle so arch silhouette shines!
  new THREE.Vector3(0.4, 0, 3.85),
  new THREE.Vector3(-2.0, 0, 6.8),
  new THREE.Vector3(-4.4, 0, 11.8),
  new THREE.Vector3(-6.8, 0, 20),
  new THREE.Vector3(-6.2, 0, 32),
  new THREE.Vector3(-7.0, 0, 52),
]

export const BRIDGE_RIVER_T = 0.491
export const FALLS_X = 24
export const FALLS_HEIGHT = 3.6
export const riverRise = (x: number, z: number) => FALLS_HEIGHT *
  THREE.MathUtils.smoothstep(x, FALLS_X, FALLS_X + 1.4) *
  (1 - THREE.MathUtils.smoothstep(Math.abs(z + 3), 7, 15))
export const CAFE_SITE = { x: 14.8, z: -8.5, yaw: -0.36 }
export const GROCER_SITE = { x: -14, z: -10.6 }
export const GARDEN_SITE = { x: -15, z: 3.3 }
export const MILL_SITE = { x: -24.5, z: 1.8 }
/** Sunlit east-riverside overlook facing directly across the river, arched lantern bridge, waterfall, and Matcha Café. */
export const SWING_SITE = { x: 9.2, z: 10.6 }
export const SWING_YAW = 0.08
export const MARKET_CENTER = { x: 17.0, z: 22.8 }
export const MARKET_STALLS = [
  { id: 'berry', name: 'Berry Patch', x: 9.2, z: 20.6, yaw: 0.16, stripe: '#d95152', colors: ['#dc4446','#59558d','#cf6380'], items: ['strawberry','blueberry','peach'] },
  { id: 'tea', name: 'Tea Garden', x: 14.4, z: 19.6, yaw: 0.05, stripe: '#558953', colors: ['#91b847','#5f9338','#f4b34f'], items: ['matcha','tea','honey','sugar'] },
  { id: 'orchard', name: 'Sun Orchard', x: 19.6, z: 19.6, yaw: -0.05, stripe: '#ed963b', colors: ['#fac33d','#f9963f','#72ab55'], items: ['banana','mango','watermelon'] },
  { id: 'dairy', name: 'Dairy & Ice', x: 24.8, z: 20.6, yaw: -0.16, stripe: '#5596ae', colors: ['#f9f1dd','#b7e6f6','#73cddd'], items: ['milk','ice','water'] },
]
export type MarketStall = typeof MARKET_STALLS[number]

export type DeliveryDestId = 'swings' | 'market' | 'windmill' | 'waterfall'
export interface DeliveryDestination {
  id: DeliveryDestId
  name: string
  x: number
  z: number
  yaw: number
}
export const DELIVERY_DESTINATIONS: readonly DeliveryDestination[] = [
  { id: 'swings', name: 'Riverside Swings', x: 8.1, z: 11.8, yaw: 0.4 },
  { id: 'market', name: 'Market Square', x: 17.0, z: 24.2, yaw: -0.1 },
  { id: 'windmill', name: 'Windmill Farmstead', x: -21.8, z: 5.0, yaw: 1.0 },
  { id: 'waterfall', name: 'Waterfall Overlook', x: 23.4, z: 4.8, yaw: -1.35 },
]
export function deliveryDestinationFor(id?: string | null): DeliveryDestination {
  return DELIVERY_DESTINATIONS.find(d => d.id === id) ?? DELIVERY_DESTINATIONS[0]
}

export function parkRiverHalfWidth(t: number): number {
  const bridgePinch = Math.exp(-Math.pow((t - BRIDGE_RIVER_T) / 0.045, 2)) * 0.35
  const pondWiden = THREE.MathUtils.smoothstep(t, 0.51, 0.63) * 1.55
  return 1.85 - bridgePinch + pondWiden
}

let cachedRiverCurve: THREE.CatmullRomCurve3 | null = null
let cachedRiverSamples: { x: number; z: number; hw: number; t: number }[] | null = null

export function getParkRiverCurve(): THREE.CatmullRomCurve3 {
  if (!cachedRiverCurve) {
    cachedRiverCurve = new THREE.CatmullRomCurve3(PARK_RIVER_POINTS)
  }
  return cachedRiverCurve
}

function getRiverSamples() {
  if (!cachedRiverSamples) {
    const curve = getParkRiverCurve()
    const pt = new THREE.Vector3()
    cachedRiverSamples = []
    const N = 240
    for (let i = 0; i <= N; i++) {
      const t = i / N
      curve.getPointAt(t, pt)
      cachedRiverSamples.push({ x: pt.x, z: pt.z, hw: parkRiverHalfWidth(t), t })
    }
  }
  return cachedRiverSamples
}

/** Exact bridge transform derived analytically from the river spline so BOTH ends meet the banks & paths flush! */
export function getBridgeLayout(): {
  center: THREE.Vector3
  crossDir: THREE.Vector3
  rotationY: number
  span: number
  westEnd: THREE.Vector3
  eastEnd: THREE.Vector3
} {
  const curve = getParkRiverCurve()
  const center = curve.getPointAt(BRIDGE_RIVER_T)
  const tan = curve.getTangentAt(BRIDGE_RIVER_T).normalize()
  // Cross direction points from west/north-west bank (-side) toward east/south-east bank (+side)
  const up = new THREE.Vector3(0, 1, 0)
  const crossDir = new THREE.Vector3().crossVectors(tan, up).normalize()
  // Ensure crossDir points generally toward +Z/+X (from central loop to south-east meadow)
  if (crossDir.z < 0) crossDir.negate()

  const hw = parkRiverHalfWidth(BRIDGE_RIVER_T)
  const span = hw * 2 + 1.45
  const rotationY = Math.atan2(crossDir.x, crossDir.z)
  const westEnd = center.clone().addScaledVector(crossDir, -span * 0.5)
  const eastEnd = center.clone().addScaledVector(crossDir, span * 0.5)

  return { center, crossDir, rotationY, span, westEnd, eastEnd }
}

/**
 * Continuous rolling terrain elevation heightfield across the 2x wider world.
 * Smoothly carves the organic river basin and rolls gently into soft outer park hills.
 */
export function sampleParkTerrainY(x: number, z: number): number {
  const samples = getRiverSamples()
  let minD = 999
  let nearHw = 1.85
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]
    const d = Math.hypot(x - s.x, z - s.z)
    if (d < minD) {
      minD = d
      nearHw = s.hw
    }
  }

  // Smoothly carved river channel depression (deepest inside river, rising softly over banks)
  const bankRatio = minD / (nearHw + 1.05)
  const riverCarve = bankRatio < 1.0 ? -0.64 * Math.pow(Math.cos(bankRatio * Math.PI * 0.5), 1.5) : 0
  // Keep outer hills cleanly away from the river valley so water flows unobstructed to the far right edge!
  const riverClearance = THREE.MathUtils.smoothstep(bankRatio, 0.90, 1.85)

  // Gentle organic meadow undulation + soft rolling distant hills (matching Park_v2.webp horizon)
  const radialDist = Math.hypot(x * 0.65, z * 0.85)
  const outerHillMask = THREE.MathUtils.smoothstep(radialDist, 14.0, 29.0)
  const backHillMask = THREE.MathUtils.smoothstep(-z, 9.5, 25.0)

  const gentleRoll =
    Math.sin(x * 0.13 + 0.6) * Math.cos(z * 0.15 - 0.3) * 0.12 +
    Math.sin(x * 0.07 - z * 0.10) * 0.08

  // Flatten smoothly around Grocer, Matcha Cart, Central Meadow, and Garden Bed
  const padFlatten =
    Math.exp(-Math.pow(Math.hypot(x - GROCER_SITE.x, z - GROCER_SITE.z) / 5.5, 2)) +
    Math.exp(-Math.pow(Math.hypot(x - CAFE_SITE.x, z - CAFE_SITE.z) / 4.4, 2)) +
    Math.exp(-Math.pow(Math.hypot(x + 0.6, z + 1.0) / 6.8, 2)) +
    Math.exp(-Math.pow(Math.hypot(x - GARDEN_SITE.x, z - GARDEN_SITE.z) / 3.8, 2))
  const flatFactor = Math.max(0, 1 - Math.min(1, padFlatten))

  const outerHills = (outerHillMask * 1.15 + backHillMask * 1.05) * (0.65 + 0.35 * Math.sin(x * 0.16 + 1.1))
  // Recess the coarse riverbed behind the lip so its triangles cannot cut through the cascade.
  const bedX = x - (1 - THREE.MathUtils.smoothstep(bankRatio, 0.72, 1.05))
  return riverCarve + (gentleRoll + outerHills * riverClearance) * flatFactor + riverRise(bedX, z)
}

/**
 * Build a high-resolution smoothly shaded rolling park terrain mesh.
 */
export function createRollingParkTerrainGeometry(width = 112, depth = 92, segsX = 128, segsZ = 108): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(width, depth, segsX, segsZ)
  geom.rotateX(-Math.PI / 2)
  const pos = geom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, sampleParkTerrainY(x, z))
  }
  pos.needsUpdate = true
  geom.computeVertexNormals()
  return geom
}

/**
 * Build a terrain-conforming curved stone walkway ribbon with softly beveled edges.
 */
export function buildTerrainPathRibbon(
  points: THREE.Vector3[],
  width = 1.65,
  closed = false,
  segs = 88,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, closed)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const pt = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const side = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  const hw = width * 0.5

  // 5 cross-section samples: soft beveled edges tucked gently into the lawn!
  const crossOffsets = [-1.0, -0.84, 0.0, 0.84, 1.0]
  const crossHeights = [-0.015, 0.045, 0.055, 0.045, -0.015]
  const cols = crossOffsets.length

  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    curve.getPointAt(t, pt)
    curve.getTangentAt(t, tan).normalize()
    side.crossVectors(up, tan).normalize()

    for (let j = 0; j < cols; j++) {
      const px = pt.x + side.x * hw * crossOffsets[j]
      const pz = pt.z + side.z * hw * crossOffsets[j]
      const py = sampleParkTerrainY(px, pz) + crossHeights[j]
      positions.push(px, py, pz)
      uvs.push(j / (cols - 1), t * 10)
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j
      const b = a + 1
      const c = a + cols
      const d = c + 1
      indices.push(a, c, d, a, d, b)
    }
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
