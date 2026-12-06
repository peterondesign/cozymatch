import * as THREE from 'three'

// ═══════════════════════════════════════════════════════════════════════════════
// Parametric & Procedural Geometry Builders for Cozy Stylized Characters
// ═══════════════════════════════════════════════════════════════════════════════

export { CHARACTER_PROFILES, type CharacterProfile } from './character-profiles'

// ── Shared helpers ───────────────────────────────────────────────────────────

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/**
 * Evaluate a smooth 1D piecewise-cubic (Catmull-Rom) profile from control points [t, val].
 */
function sampleProfile(keys: [number, number][], t: number): number {
  if (t <= keys[0][0]) return keys[0][1]
  const last = keys.length - 1
  if (t >= keys[last][0]) return keys[last][1]
  let i = 0
  while (i < last - 1 && t > keys[i + 1][0]) i++
  const p0 = keys[Math.max(0, i - 1)][1]
  const p1 = keys[i][1]
  const p2 = keys[i + 1][1]
  const p3 = keys[Math.min(last, i + 2)][1]
  const u = (t - keys[i][0]) / Math.max(1e-6, keys[i + 1][0] - keys[i][0])
  const u2 = u * u
  const u3 = u2 * u
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * u +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * u3
  )
}

/**
 * Build a closed or open lofted parametric surface from ring slices along v in [0, 1].
 * Each slice function returns a 3D point for (u in [0, 1], v in [0, 1]).
 */
export function buildParametricLoft(
  uSegs: number,
  vSegs: number,
  pointFn: (u: number, v: number, target: THREE.Vector3) => void,
  capBottom = true,
  capTop = true,
): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const p = new THREE.Vector3()

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs
      pointFn(u, v, p)
      positions.push(p.x, p.y, p.z)
      uvs.push(u, v)
    }
  }

  const stride = uSegs + 1
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, d, a, d, b)
    }
  }

  if (capBottom) {
    const centerIdx = positions.length / 3
    let cx = 0, cy = 0, cz = 0
    for (let iu = 0; iu < uSegs; iu++) {
      cx += positions[iu * 3]
      cy += positions[iu * 3 + 1]
      cz += positions[iu * 3 + 2]
    }
    positions.push(cx / uSegs, cy / uSegs, cz / uSegs)
    uvs.push(0.5, 0)
    for (let iu = 0; iu < uSegs; iu++) {
      indices.push(centerIdx, iu, iu + 1)
    }
  }

  if (capTop) {
    const topStart = vSegs * stride
    const centerIdx = positions.length / 3
    let cx = 0, cy = 0, cz = 0
    for (let iu = 0; iu < uSegs; iu++) {
      const idx = (topStart + iu) * 3
      cx += positions[idx]
      cy += positions[idx + 1]
      cz += positions[idx + 2]
    }
    positions.push(cx / uSegs, cy / uSegs, cz / uSegs)
    uvs.push(0.5, 1)
    for (let iu = 0; iu < uSegs; iu++) {
      indices.push(centerIdx, topStart + iu + 1, topStart + iu)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

/**
 * Create a smooth lathe geometry from a 2D Path builder (counter-clockwise from bottom center).
 */
export function buildLathe(build: (path: THREE.Path) => void, radialSegments = 40, curveDivisions = 14): THREE.LatheGeometry {
  const path = new THREE.Path()
  build(path)
  const geom = new THREE.LatheGeometry(path.getPoints(curveDivisions), radialSegments)
  geom.computeVertexNormals()
  return geom
}

/**
 * Sweep an elliptical cross-section with variable (rx, rz) along a 3D Catmull-Rom curve.
 */
export function buildVariableTube(
  points: THREE.Vector3[],
  radiusFn: (t: number) => [number, number],
  tubularSegments = 28,
  radialSegments = 18,
  capEnds = true,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points)
  const frames = curve.computeFrenetFrames(tubularSegments, false)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const center = new THREE.Vector3()
  const vtx = new THREE.Vector3()

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments
    curve.getPointAt(t, center)
    const [rx, rz] = radiusFn(t)
    const N = frames.normals[i]
    const B = frames.binormals[i]
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments
      const theta = u * Math.PI * 2
      const sin = Math.sin(theta)
      const cos = Math.cos(theta)
      vtx.copy(center)
        .addScaledVector(N, cos * rx)
        .addScaledVector(B, sin * rz)
      positions.push(vtx.x, vtx.y, vtx.z)
      uvs.push(u, t)
    }
  }

  const stride = radialSegments + 1
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, d, a, d, b)
    }
  }

  if (capEnds) {
    curve.getPointAt(0, center)
    const bIdx = positions.length / 3
    positions.push(center.x, center.y, center.z)
    uvs.push(0.5, 0)
    for (let j = 0; j < radialSegments; j++) {
      indices.push(bIdx, j, j + 1)
    }
    curve.getPointAt(1, center)
    const tStart = tubularSegments * stride
    const tIdx = positions.length / 3
    positions.push(center.x, center.y, center.z)
    uvs.push(0.5, 1)
    for (let j = 0; j < radialSegments; j++) {
      indices.push(tIdx, tStart + j + 1, tStart + j)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

// ═══════════════════════════════════════════════════════════════════════════════
// Sculpted Head & Facial Geometry (Parametric Subdivided Surface)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Sculpted stylized head centered at (0, 0, 0), height ~0.38, width ~0.34, depth ~0.35.
 */
export function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1, 48, 36)
  const pos = geom.attributes.position
  const v = new THREE.Vector3()

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const nx = v.x
    const ny = v.y
    const nz = v.z

    // Cozy slightly larger rounded head matching reference proportions
    let x = nx * 0.184
    let y = ny * 0.186
    let z = nz * 0.178

    // Soft fuller lower cheeks
    const cheekBand = Math.exp(-Math.pow((ny + 0.22) / 0.34, 2))
    const frontMask = smoothstep(-0.15, 0.55, nz)
    const sideMask = smoothstep(0.15, 0.85, Math.abs(nx))
    x += Math.sign(nx) * cheekBand * sideMask * 0.013
    z += cheekBand * frontMask * (1 - sideMask * 0.3) * 0.011

    // Soft rounded chin/jawline
    const chinZone = smoothstep(-0.45, -0.95, ny)
    x *= 1 - chinZone * 0.13
    z *= 1 - chinZone * 0.05
    const chinFront = Math.exp(-Math.pow((ny + 0.74) / 0.24, 2)) * smoothstep(0.2, 0.9, nz)
    z += chinFront * 0.006

    // Slightly narrower gentle forehead crown
    const crownTaper = smoothstep(0.30, 0.95, ny)
    x *= 1 - crownTaper * 0.06

    pos.setXYZ(i, x, y, z)
  }

  pos.needsUpdate = true
  geom.computeVertexNormals()
  return geom
}

export function createNoseGeometry(): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1, 20, 16)
  const pos = geom.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const topTaper = 1 - smoothstep(0.0, 1.0, v.y) * 0.38
    const x = v.x * 0.022 * topTaper
    const y = v.y * 0.024
    const z = v.z * 0.022 * (1 - smoothstep(0.2, 1.0, v.y) * 0.25)
    pos.setXYZ(i, x, y, z)
  }
  pos.needsUpdate = true
  geom.computeVertexNormals()
  return geom
}

export function createEarGeometry(side: -1 | 1): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1, 20, 16)
  const pos = geom.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    let x = v.x * 0.022
    const y = v.y * 0.044
    const z = v.z * 0.032
    const bowl = Math.exp(-Math.pow(v.y / 0.55, 2)) * Math.exp(-Math.pow((v.z - 0.1) / 0.55, 2))
    if (v.x * side > 0.2) {
      x -= side * bowl * 0.006
    }
    pos.setXYZ(i, x, y, z)
  }
  pos.needsUpdate = true
  geom.computeVertexNormals()
  return geom
}

export function createSmileGeometry(width = 0.048, depth = 0.012): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(-width * 0.5, 0.006, -depth * 0.4),
    new THREE.Vector3(-width * 0.22, -0.002, depth * 0.15),
    new THREE.Vector3(0, -0.005, depth * 0.3),
    new THREE.Vector3(width * 0.22, -0.002, depth * 0.15),
    new THREE.Vector3(width * 0.5, 0.006, -depth * 0.4),
  ]
  return buildVariableTube(pts, t => {
    const taper = Math.sin(t * Math.PI)
    const r = 0.0032 + 0.0022 * taper
    return [r, r * 0.85]
  }, 16, 8, true)
}

export function createEyebrowGeometry(side: -1 | 1): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(side * 0.036, 0.002, 0.004),
    new THREE.Vector3(side * 0.062, 0.010, 0.007),
    new THREE.Vector3(side * 0.088, 0.003, -0.004),
  ]
  return buildVariableTube(pts, t => {
    const mid = Math.sin(t * Math.PI)
    const r = 0.004 + 0.0025 * mid
    return [r, r * 0.7]
  }, 12, 8, true)
}

// ═══════════════════════════════════════════════════════════════════════════════
// Neck, Torso & Clothing Geometry
// ═══════════════════════════════════════════════════════════════════════════════

export function createNeckGeometry(height = 0.15): THREE.BufferGeometry {
  return buildLathe(p => {
    p.moveTo(0, 0)
    p.lineTo(0.088, 0)
    p.bezierCurveTo(0.085, height * 0.25, 0.064, height * 0.55, 0.064, height * 0.85)
    p.quadraticCurveTo(0.064, height, 0.045, height)
    p.lineTo(0, height)
  }, 32, 12)
}

const SWEATER_DEFAULTS = {
  height: 0.525,
  waistRx: 0.196,
  chestRx: 0.198,
  shoulderRx: 0.212,
  depthScale: 0.80,
}

export function evaluateSweaterSurface(
  v: number,
  theta: number,
  options?: { height?: number; waistRx?: number; chestRx?: number; shoulderRx?: number; depthScale?: number },
  outOffset = 0,
): THREE.Vector3 {
  const H = options?.height ?? SWEATER_DEFAULTS.height
  const waistRx = options?.waistRx ?? SWEATER_DEFAULTS.waistRx
  const chestRx = options?.chestRx ?? SWEATER_DEFAULTS.chestRx
  const shoulderRx = options?.shoulderRx ?? SWEATER_DEFAULTS.shoulderRx
  const depthScale = options?.depthScale ?? SWEATER_DEFAULTS.depthScale

  const rxProfile: [number, number][] = [
    [0.00, waistRx * 0.94],
    [0.05, waistRx * 1.01],
    [0.14, waistRx * 1.02],
    [0.36, chestRx * 0.99],
    [0.60, chestRx * 1.02],
    [0.74, shoulderRx * 0.99],
    [0.86, shoulderRx * 0.8],
    [0.95, 0.118],
    [1.00, 0.084],
  ]

  const rzProfile: [number, number][] = [
    [0.00, waistRx * depthScale * 0.90],
    [0.05, waistRx * depthScale * 1.00],
    [0.16, waistRx * depthScale * 1.04],
    [0.42, chestRx * depthScale * 1.05],
    [0.68, chestRx * depthScale * 1.01],
    [0.85, chestRx * depthScale * 0.88],
    [0.94, 0.112],
    [1.00, 0.082],
  ]

  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const y = v * H
  const rx = sampleProfile(rxProfile, v) + outOffset
  const rz = sampleProfile(rzProfile, v) + outOffset

  const sq = 0.035 * Math.sin(v * Math.PI)
  const superFactor = 1 + sq * Math.pow(Math.sin(2 * theta), 2)

  let zOffset = 0
  if (sin > 0) {
    zOffset += Math.exp(-Math.pow((v - 0.56) / 0.25, 2)) * sin * 0.011
  } else {
    zOffset += Math.exp(-Math.pow((v - 0.36) / 0.22, 2)) * (-sin) * 0.007
  }

  return new THREE.Vector3(cos * rx * superFactor, y, sin * rz * superFactor + zOffset)
}

export function createSweaterTorsoGeometry(options?: {
  height?: number
  waistRx?: number
  chestRx?: number
  shoulderRx?: number
  depthScale?: number
}): THREE.BufferGeometry {
  return buildParametricLoft(44, 34, (u, v, target) => {
    const p = evaluateSweaterSurface(v, u * Math.PI * 2, options, 0)
    target.copy(p)
  }, true, true)
}

export function createCollarGeometry(radius = 0.088, tube = 0.014): THREE.BufferGeometry {
  const geom = new THREE.TorusGeometry(radius, tube, 16, 36)
  geom.rotateX(Math.PI / 2)
  const pos = geom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const frontDip = smoothstep(-0.02, 0.10, z) * 0.014
    pos.setXYZ(i, x * 1.06, y * 0.95 - frontDip, z * 0.96)
  }
  pos.needsUpdate = true
  geom.computeVertexNormals()
  return geom
}

export function createPelvisGeometry(hipRx = 0.188, hipRz = 0.118, height = 0.155): THREE.BufferGeometry {
  // Smooth pelvis saddle whose front/back depth tapers seamlessly into the two trouser legs (zero horizontal ridge)
  return buildParametricLoft(44, 24, (u, v, target) => {
    const theta = u * Math.PI * 2
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    const y = -height * (1 - v)

    // At bottom (v=0), gently curve inward to nest inside the thigh caps
    const botTaper = v < 0.25 ? (0.78 + 0.22 * (v / 0.25)) : 1.0
    const rx = THREE.MathUtils.lerp(hipRx * 0.96, hipRx * 0.99, v) * (0.90 + 0.10 * botTaper)
    const rz = THREE.MathUtils.lerp(hipRz * 0.80, hipRz * 1.00, v) * botTaper

    const centerFactor = Math.exp(-Math.pow(cos / 0.28, 2))
    const bottomFactor = smoothstep(0.45, 0.0, v)
    const crotchLiftY = centerFactor * bottomFactor * 0.022

    target.set(
      cos * rx,
      y + crotchLiftY,
      sin * rz,
    )
  }, true, true)
}

export function createTrouserSegmentGeometry(
  topRx: number,
  topRz: number,
  botRx: number,
  botRz: number,
  length: number,
  options?: { isUpper?: boolean; hasCuff?: boolean },
): THREE.BufferGeometry {
  const isUpper = options?.isUpper ?? false
  const hasCuff = options?.hasCuff ?? false

  // Cylinder body spans y in [0, -length] at FULL radius, with hemispherical caps extending
  // smoothly BEYOND the joint pivot so overlapping joints have ZERO V-groove or AO seam!
  const topCapFrac = 0.18
  const botCapFrac = isUpper ? 0.18 : 0.0
  const bodyStart = botCapFrac
  const bodyEnd = 1 - topCapFrac

  return buildParametricLoft(32, 28, (u, v, target) => {
    const theta = u * Math.PI * 2
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)

    let y: number
    let rx: number
    let rz: number

    if (v > bodyEnd) {
      // Hemispherical cap ABOVE y = 0 (centered at y = 0)
      const k = (v - bodyEnd) / topCapFrac
      const angle = k * Math.PI * 0.5
      rx = topRx * Math.cos(angle)
      rz = topRz * Math.cos(angle)
      y = Math.sin(angle) * topRx * 0.85
    } else if (isUpper && v < bodyStart) {
      // Hemispherical cap BELOW y = -length (centered at y = -length)
      const k = (bodyStart - v) / botCapFrac
      const angle = k * Math.PI * 0.5
      rx = botRx * Math.cos(angle)
      rz = botRz * Math.cos(angle)
      y = -length - Math.sin(angle) * botRx * 0.85
    } else {
      const t = (v - bodyStart) / (bodyEnd - bodyStart)
      y = -length * (1 - t)
      rx = THREE.MathUtils.lerp(botRx, topRx, t)
      rz = THREE.MathUtils.lerp(botRz, topRz, t)
      if (hasCuff && t < 0.08) {
        const roll = (1 - t / 0.08) * 0.005
        rx -= roll
        rz -= roll
      }
    }

    target.set(cos * rx, y, sin * rz)
  }, true, true)
}

export function createSleeveSegmentGeometry(
  topR: number,
  botR: number,
  length: number,
  options?: { shoulderDome?: boolean; elbowBottomDome?: boolean; wristCuff?: boolean },
): THREE.BufferGeometry {
  const shoulderDome = options?.shoulderDome ?? false
  const elbowBottomDome = options?.elbowBottomDome ?? false
  const wristCuff = options?.wristCuff ?? false

  // Full-radius cylinder between joints + hemispherical caps extending beyond pivots = ZERO seam!
  const topCapFrac = 0.20
  const botCapFrac = elbowBottomDome ? 0.20 : 0.0
  const bodyStart = botCapFrac
  const bodyEnd = 1 - topCapFrac

  return buildParametricLoft(28, 26, (u, v, target) => {
    const theta = u * Math.PI * 2
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)

    let y: number
    let r: number

    if (v > bodyEnd) {
      const k = (v - bodyEnd) / topCapFrac
      const angle = k * Math.PI * 0.5
      r = topR * Math.cos(angle)
      y = Math.sin(angle) * topR * (shoulderDome ? 1.05 : 0.88)
    } else if (elbowBottomDome && v < bodyStart) {
      const k = (bodyStart - v) / botCapFrac
      const angle = k * Math.PI * 0.5
      r = botR * Math.cos(angle)
      y = -length - Math.sin(angle) * botR * 0.88
    } else {
      const t = (v - bodyStart) / (bodyEnd - bodyStart)
      y = -length * (1 - t)
      r = THREE.MathUtils.lerp(botR, topR, t)
      if (wristCuff) {
        const puff = Math.exp(-Math.pow((t - 0.16) / 0.12, 2)) * 0.006
        const cuffTuck = smoothstep(0.11, 0.0, t) * 0.011
        r += puff - cuffTuck
      }
    }

    target.set(cos * r, y, sin * r * 0.96)
  }, true, true)
}

// ═══════════════════════════════════════════════════════════════════════════════
// Connected Stylized Hands & Chunky Rounded Sneakers
// ═══════════════════════════════════════════════════════════════════════════════

export function createHandGeometry(side: -1 | 1): {
  palm: THREE.BufferGeometry
  thumb: THREE.BufferGeometry
} {
  const palm = buildParametricLoft(24, 20, (u, v, target) => {
    const theta = u * Math.PI * 2
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    const y = -0.102 * (1 - v)

    const rxKeys: [number, number][] = [
      [0.00, 0.008],
      [0.10, 0.030],
      [0.35, 0.041],
      [0.68, 0.042],
      [0.90, 0.034],
      [1.00, 0.030],
    ]
    const rzKeys: [number, number][] = [
      [0.00, 0.007],
      [0.10, 0.022],
      [0.40, 0.030],
      [0.72, 0.031],
      [0.92, 0.029],
      [1.00, 0.028],
    ]

    const rx = sampleProfile(rxKeys, v)
    const rz = sampleProfile(rzKeys, v)

    const curlX = -side * smoothstep(0.65, 0.0, v) * 0.014
    const curlZ = smoothstep(0.65, 0.0, v) * 0.008

    target.set(cos * rx + curlX, y, sin * rz + curlZ)
  }, true, true)

  const thumbPts = [
    new THREE.Vector3(-side * 0.018, -0.028, 0.012),
    new THREE.Vector3(-side * 0.036, -0.046, 0.024),
    new THREE.Vector3(-side * 0.042, -0.068, 0.030),
  ]
  const thumb = buildVariableTube(thumbPts, t => {
    const r = THREE.MathUtils.lerp(0.017, 0.013, t) * (t > 0.85 ? (1 - (t - 0.85) * 2.5) : 1)
    return [Math.max(0.005, r), Math.max(0.005, r * 0.92)]
  }, 12, 12, true)

  return { palm, thumb }
}

export function createSneakerGeometries(): {
  sole: THREE.BufferGeometry
  upper: THREE.BufferGeometry
  collar: THREE.BufferGeometry
  laces: THREE.BufferGeometry
} {
  const soleShape = new THREE.Shape()
  const w = 0.070
  const heelZ = -0.085
  const toeZ = 0.145
  soleShape.moveTo(0, heelZ)
  soleShape.bezierCurveTo(w * 0.92, heelZ, w * 0.96, heelZ + 0.04, w * 0.96, 0.01)
  soleShape.bezierCurveTo(w * 1.04, 0.07, w * 1.00, toeZ - 0.01, 0, toeZ)
  soleShape.bezierCurveTo(-w * 1.00, toeZ - 0.01, -w * 1.04, 0.07, -w * 0.96, 0.01)
  soleShape.bezierCurveTo(-w * 0.96, heelZ + 0.04, -w * 0.92, heelZ, 0, heelZ)

  const sole = new THREE.ExtrudeGeometry(soleShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 5,
    curveSegments: 20,
  })
  sole.rotateX(Math.PI / 2)
  sole.translate(0, 0.032, 0)
  sole.computeVertexNormals()

  const upper = buildParametricLoft(32, 18, (u, v, target) => {
    const theta = u * Math.PI * 2
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)

    const dome = Math.pow(1 - v, 0.52)
    const rx = (0.050 + 0.023 * dome) * (sin > 0 ? 1.05 : 0.94)
    const zFront = THREE.MathUtils.lerp(0.152, 0.052, Math.pow(v, 0.82))
    const zBack = THREE.MathUtils.lerp(-0.086, -0.062, Math.pow(v, 0.7))

    const z = sin >= 0 ? sin * zFront : sin * (-zBack)
    const toeSlope = smoothstep(-0.2, 0.95, sin)
    const maxH = THREE.MathUtils.lerp(0.118, 0.076, toeSlope)
    const y = 0.028 + v * maxH

    target.set(cos * rx, y, z)
  }, true, true)

  const collar = new THREE.TorusGeometry(0.056, 0.014, 12, 24)
  collar.rotateX(Math.PI / 2)
  collar.scale(0.95, 1.1, 1.08)
  collar.translate(0, 0.112, -0.008)
  collar.computeVertexNormals()

  const lacePts = [
    new THREE.Vector3(-0.032, 0.095, 0.048),
    new THREE.Vector3(0, 0.102, 0.056),
    new THREE.Vector3(0.032, 0.095, 0.048),
  ]
  const laces = buildVariableTube(lacePts, () => [0.006, 0.005], 10, 8, true)

  return { sole, upper, collar, laces }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Character 1 Hair: Lush Wavy Shoulder-Length Bob
// ═══════════════════════════════════════════════════════════════════════════════

export function createWavyBobHairGeometry(): THREE.BufferGeometry {
  // Smooth arched curtain-part forehead hairline sweeping cleanly behind the ears + plush rounded S-wavy bob
  return buildParametricLoft(72, 48, (u, v, target) => {
    const theta = u * Math.PI * 2
    const sinT = Math.sin(theta)
    const cosT = Math.cos(theta)

    // Wide smooth face-and-ear opening so front hair sweeps cleanly past temples and BEHIND the ears
    const frontPos = clamp((cosT + 0.14) / 1.14, 0, 1)
    const foreheadArch = Math.pow(frontPos, 1.9)
    const sideFactor = Math.exp(-Math.pow((cosT + 0.16) / 0.46, 2))
    const backFactor = smoothstep(-0.10, -0.75, cosT)

    // Natural gentle off-center part notch on forehead
    const partNotch = Math.exp(-Math.pow((sinT - 0.08) / 0.22, 2)) * Math.pow(Math.max(0, cosT), 2.0) * 0.026
    // Center forehead sits high (+0.132), sweeps behind ears, sides & back drape smoothly to jaw/neck (-0.162)
    const hemY = THREE.MathUtils.lerp(-0.162, 0.130, foreheadArch) + partNotch

    const outerV = Math.min(1, v / 0.84)
    const underT = clamp((v - 0.84) / 0.16, 0, 1)

    // Soft egg-rounded crown
    const crownY = 0.236
    const domeAngle = Math.min(1, outerV / 0.46) * Math.PI * 0.5
    let y: number
    if (outerV < 0.46) {
      y = crownY - (1 - Math.cos(domeAngle)) * 0.140
    } else {
      const k = (outerV - 0.46) / 0.54
      const yMid = crownY - 0.140
      y = THREE.MathUtils.lerp(yMid, hemY, k)
    }

    const crownExpand = Math.sin(domeAngle)
    const rBase = 0.198 * crownExpand

    // Soft organic S-wave profile on sides & back (smooth, rounded — no sharp corner!)
    const nonFront = 1 - foreheadArch
    const earWaist = Math.exp(-Math.pow((outerV - 0.50) / 0.16, 2)) * 0.010 * nonFront
    const jawCurl = Math.exp(-Math.pow((outerV - 0.80) / 0.20, 2)) * 0.044 * nonFront
    const sideLobe = Math.exp(-Math.pow((outerV - 0.80) / 0.18, 2)) * 0.020 * sideFactor
    const backS = backFactor * (Math.exp(-Math.pow((outerV - 0.80) / 0.22, 2)) * 0.024 - Math.exp(-Math.pow((outerV - 0.48) / 0.16, 2)) * 0.008)
    const hemTaper = smoothstep(0.84, 1.0, outerV) * 0.020 * nonFront

    const fluteAmp = smoothstep(0.36, 0.86, outerV) * nonFront
    const flutes = Math.sin(theta * 6) * 0.0065 * fluteAmp + Math.cos(theta * 9) * 0.003 * fluteAmp

    // Softly hug forehead along the curved curtain bangs
    const frontHug = foreheadArch * smoothstep(0.38, 1.0, outerV) * 0.018

    const partGroove = Math.exp(-Math.pow((sinT - 0.08) / 0.10, 2)) * smoothstep(0.0, 0.9, cosT) * smoothstep(0.55, 0.08, outerV) * 0.010

    let r = Math.max(0.001, rBase - earWaist + jawCurl + sideLobe + backS - hemTaper + flutes - frontHug)

    // Smooth thick rounded bottom edge tucking back into neck/skull
    if (underT > 0) {
      const curlAngle = underT * Math.PI * 0.9
      r = THREE.MathUtils.lerp(r, Math.min(r * 0.48, 0.110), 1 - Math.cos(curlAngle * 0.65))
      y += Math.sin(curlAngle) * 0.022 * nonFront + underT * 0.010 * foreheadArch
    }

    const crownNarrow = 1 - smoothstep(0.45, 0.05, outerV) * 0.07
    const x = sinT * r * crownNarrow
    const z = cosT * (r * 0.98)

    target.set(x, y - partGroove, z)
  }, false, false)
}

export function createCrossbodyBagGeometries(): {
  body: THREE.BufferGeometry
  flap: THREE.BufferGeometry
} {
  // Soft rounded pouch satchel matching reference
  const shape = new THREE.Shape()
  const wTop = 0.068
  const wBot = 0.080
  const h = 0.165
  const r = 0.030
  shape.moveTo(-wBot + r, 0)
  shape.lineTo(wBot - r, 0)
  shape.quadraticCurveTo(wBot, 0, wBot, r)
  shape.lineTo(wTop, h - r)
  shape.quadraticCurveTo(wTop, h, wTop - r, h)
  shape.lineTo(-wTop + r, h)
  shape.quadraticCurveTo(-wTop, h, -wTop, h - r)
  shape.lineTo(-wBot, r)
  shape.quadraticCurveTo(-wBot, 0, -wBot + r, 0)

  const body = new THREE.ExtrudeGeometry(shape, {
    depth: 0.054,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 6,
    curveSegments: 16,
  })
  body.center()
  body.computeVertexNormals()

  const flapShape = new THREE.Shape()
  const fw = 0.068
  const fh = 0.064
  flapShape.moveTo(-fw, fh)
  flapShape.lineTo(fw, fh)
  flapShape.lineTo(fw, 0.022)
  flapShape.quadraticCurveTo(fw, 0, fw - 0.024, 0)
  flapShape.lineTo(-fw + 0.024, 0)
  flapShape.quadraticCurveTo(-fw, 0, -fw, 0.022)
  flapShape.closePath()

  const flap = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 4,
    curveSegments: 12,
  })
  flap.center()
  flap.translate(0, 0.044, 0.038)
  flap.computeVertexNormals()

  return { body, flap }
}

export function createCrossbodyStrapGeometry(): THREE.BufferGeometry {
  // Analytically projected onto the exact sweater surface (+0.014m clearance) — ZERO clipping, ZERO floating gap!
  const pts: THREE.Vector3[] = []
  const offset = 0.014
  const frontSteps = 8
  for (let i = 0; i <= frontSteps; i++) {
    const t = i / frontSteps
    const theta = THREE.MathUtils.lerp(2.75, 0.35, t)
    const v = THREE.MathUtils.lerp(0.22, 0.90, t)
    pts.push(evaluateSweaterSurface(v, theta, undefined, offset))
  }
  pts.push(new THREE.Vector3(0.124, 0.498, 0.002))
  const backSteps = 8
  for (let i = 0; i <= backSteps; i++) {
    const t = i / backSteps
    const theta = THREE.MathUtils.lerp(-0.35, -2.75, t)
    const v = THREE.MathUtils.lerp(0.90, 0.22, t)
    pts.push(evaluateSweaterSurface(v, theta, undefined, offset))
  }
  return buildVariableTube(pts, () => [0.017, 0.009], 56, 12, true)
}

// ═══════════════════════════════════════════════════════════════════════════════
// Character 2: Short Tousled Hair, Round Glasses & Cozy Backpack
// ═══════════════════════════════════════════════════════════════════════════════

export function createShortTousledHairGeometry(isFuller = false): THREE.BufferGeometry {
  return buildParametricLoft(64, 38, (u, v, target) => {
    const theta = u * Math.PI * 2
    const sinT = Math.sin(theta)
    const cosT = Math.cos(theta)

    const frontPos = clamp((cosT + 0.12) / 1.12, 0, 1)
    const frontArch = Math.pow(frontPos, 1.45)
    // Short clean hairline: higher at front brow, neatly tapered above ears, cozy short nape in back
    const swoop = Math.exp(-Math.pow((sinT + 0.22) / 0.40, 2)) * Math.pow(Math.max(0, cosT), 1.6) * (isFuller ? 0.022 : 0.032)
    const hemY = THREE.MathUtils.lerp(-0.075, 0.095, frontArch) - swoop

    const outerV = Math.min(1, v / 0.86)
    const underT = clamp((v - 0.86) / 0.14, 0, 1)

    const crownY = isFuller ? 0.232 : 0.240
    const domeAngle = Math.min(1, outerV / 0.54) * Math.PI * 0.5
    let y: number
    if (outerV < 0.54) {
      y = crownY - (1 - Math.cos(domeAngle)) * 0.132
    } else {
      const k = (outerV - 0.54) / 0.46
      y = THREE.MathUtils.lerp(crownY - 0.132, hemY, k)
    }

    const crownExpand = Math.sin(domeAngle)
    let r = 0.200 * crownExpand

    // Soft sculpted hair waves / tousled volume on crown & front quiff
    const crownPuff = Math.sin(outerV * Math.PI) * (isFuller ? 0.012 : 0.018)
    const frontQuiff = Math.pow(Math.max(0, cosT), 2.0) * Math.exp(-Math.pow((outerV - 0.62) / 0.26, 2)) * (isFuller ? 0.012 : 0.022)
    const tousle = (Math.sin(theta * 5 + 0.6) * 0.006 + Math.cos(theta * 8) * 0.003) * smoothstep(0.25, 0.85, outerV)
    const earClear = Math.exp(-Math.pow((y + 0.015) / 0.052, 2)) * Math.exp(-Math.pow((cosT - 0.05) / 0.30, 2)) * 0.018

    r = Math.max(0.001, r + crownPuff + frontQuiff + tousle - earClear)

    if (underT > 0) {
      r = THREE.MathUtils.lerp(r, 0.142, underT)
      y += underT * 0.012
    }

    target.set(sinT * r * 0.99, y, cosT * r * 0.99)
  }, false, false)
}

export function createGlassesGeometries(tintedLenses = false): {
  frames: THREE.BufferGeometry[]
  lenses: THREE.BufferGeometry[]
} {
  const rimL = new THREE.TorusGeometry(0.044, 0.0065, 12, 28)
  rimL.translate(0.056, -0.002, 0.184)

  const rimR = new THREE.TorusGeometry(0.044, 0.0065, 12, 28)
  rimR.translate(-0.056, -0.002, 0.184)

  const bridge = buildVariableTube([
    new THREE.Vector3(-0.016, 0.002, 0.186),
    new THREE.Vector3(0, 0.008, 0.190),
    new THREE.Vector3(0.016, 0.002, 0.186),
  ], () => [0.0055, 0.0055], 8, 8, true)

  const armL = buildVariableTube([
    new THREE.Vector3(0.098, 0.002, 0.180),
    new THREE.Vector3(0.158, 0.002, 0.120),
    new THREE.Vector3(0.178, -0.002, 0.025),
    new THREE.Vector3(0.176, -0.022, -0.028),
  ], () => [0.005, 0.005], 14, 8, true)

  const armR = buildVariableTube([
    new THREE.Vector3(-0.098, 0.002, 0.180),
    new THREE.Vector3(-0.158, 0.002, 0.120),
    new THREE.Vector3(-0.178, -0.002, 0.025),
    new THREE.Vector3(-0.176, -0.022, -0.028),
  ], () => [0.005, 0.005], 14, 8, true)

  const lenses: THREE.BufferGeometry[] = []
  if (tintedLenses) {
    const lensL = new THREE.CylinderGeometry(0.041, 0.041, 0.006, 24)
    lensL.rotateX(Math.PI / 2)
    lensL.translate(0.056, -0.002, 0.183)
    const lensR = new THREE.CylinderGeometry(0.041, 0.041, 0.006, 24)
    lensR.rotateX(Math.PI / 2)
    lensR.translate(-0.056, -0.002, 0.183)
    lenses.push(lensL, lensR)
  }

  return { frames: [rimL, rimR, bridge, armL, armR], lenses }
}

export function createBackpackGeometries(): {
  body: THREE.BufferGeometry
  pocket: THREE.BufferGeometry
  straps: THREE.BufferGeometry[]
} {
  // Rounded cozy daypack silhouette
  const shape = new THREE.Shape()
  const w = 0.125
  const h = 0.275
  const r = 0.048
  shape.moveTo(-w + r, 0)
  shape.lineTo(w - r, 0)
  shape.quadraticCurveTo(w, 0, w, r)
  shape.lineTo(w * 0.92, h - r * 1.15)
  shape.quadraticCurveTo(w * 0.88, h, 0, h)
  shape.quadraticCurveTo(-w * 0.88, h, -w * 0.92, h - r * 1.15)
  shape.lineTo(-w, r)
  shape.quadraticCurveTo(-w, 0, -w + r, 0)

  const body = new THREE.ExtrudeGeometry(shape, {
    depth: 0.078,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.018,
    bevelSegments: 6,
    curveSegments: 18,
  })
  body.center()
  body.computeVertexNormals()

  // Front rounded pocket
  const pShape = new THREE.Shape()
  const pw = 0.090
  const ph = 0.105
  const pr = 0.026
  pShape.moveTo(-pw + pr, 0)
  pShape.lineTo(pw - pr, 0)
  pShape.quadraticCurveTo(pw, 0, pw, pr)
  pShape.lineTo(pw, ph - pr)
  pShape.quadraticCurveTo(pw, ph, pw - pr, ph)
  pShape.lineTo(-pw + pr, ph)
  pShape.quadraticCurveTo(-pw, ph, -pw, ph - pr)
  pShape.lineTo(-pw, pr)
  pShape.quadraticCurveTo(-pw, 0, -pw + pr, 0)

  const pocket = new THREE.ExtrudeGeometry(pShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 14,
  })
  pocket.center()
  pocket.translate(0, -0.055, -0.060)
  pocket.computeVertexNormals()

  // Two shoulder straps hugging the sweater front & over shoulders to backpack
  const makeStrap = (side: -1 | 1) => {
    const pts: THREE.Vector3[] = [
      new THREE.Vector3(side * 0.115, 0.18, -0.155),
      new THREE.Vector3(side * 0.185, 0.22, -0.045),
      new THREE.Vector3(side * 0.155, 0.27, 0.132),
      new THREE.Vector3(side * 0.128, 0.39, 0.132),
      new THREE.Vector3(side * 0.115, 0.488, 0.012),
      new THREE.Vector3(side * 0.105, 0.425, -0.148),
    ]
    return buildVariableTube(pts, () => [0.018, 0.008], 36, 10, true)
  }

  return { body, pocket, straps: [makeStrap(1), makeStrap(-1)] }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Character 3: Cozy Hood-Up Hoodie, Bangs, Kangaroo Pocket & Drawstrings
// ═══════════════════════════════════════════════════════════════════════════════

export function createHoodieHoodGeometry(): THREE.BufferGeometry {
  // Thick, soft rounded hood framing the entire head & merging cleanly into the collar/shoulders
  return buildParametricLoft(64, 42, (u, v, target) => {
    const theta = u * Math.PI * 2
    const sinT = Math.sin(theta)
    const cosT = Math.cos(theta)

    // Face opening in front (+Z)
    const frontOpen = clamp((cosT - 0.12) / 0.88, 0, 1)
    const outerV = Math.min(1, v / 0.84)
    const rimT = clamp((v - 0.84) / 0.16, 0, 1)

    const crownY = 0.246
    const hemY = THREE.MathUtils.lerp(-0.225, 0.140, Math.pow(frontOpen, 1.35))
    const domeAngle = Math.min(1, outerV / 0.48) * Math.PI * 0.5

    let y: number
    if (outerV < 0.48) {
      y = crownY - (1 - Math.cos(domeAngle)) * 0.145
    } else {
      const k = (outerV - 0.48) / 0.52
      y = THREE.MathUtils.lerp(crownY - 0.145, hemY, k)
    }

    const crownExpand = Math.sin(domeAngle)
    let r = 0.226 * crownExpand
    // Extra cozy hood drape depth at back
    const backDrape = smoothstep(0.1, -0.75, cosT) * smoothstep(0.2, 0.9, outerV) * 0.036
    // Soft flare at base where hood meets shoulders
    const shoulderFlare = smoothstep(0.75, 1.0, outerV) * (1 - frontOpen) * 0.024
    r = Math.max(0.001, r + backDrape + shoulderFlare)

    // Thick rolled hood rim curling inward cleanly around the face opening
    if (rimT > 0) {
      const curl = rimT * Math.PI * 0.85
      r = THREE.MathUtils.lerp(r, r * 0.78, 1 - Math.cos(curl * 0.6))
      y -= Math.sin(curl) * 0.012 * frontOpen
    }

    target.set(sinT * r * 1.01, y, cosT * r * 1.02 - 0.012)
  }, false, false)
}

export function createHoodieBangsGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(-0.135, 0.068, 0.132),
    new THREE.Vector3(-0.075, 0.128, 0.162),
    new THREE.Vector3(0.0, 0.142, 0.170),
    new THREE.Vector3(0.075, 0.128, 0.162),
    new THREE.Vector3(0.135, 0.068, 0.132),
  ]
  return buildVariableTube(pts, t => {
    const mid = Math.sin(t * Math.PI)
    return [0.026 + mid * 0.012, 0.024 + mid * 0.008]
  }, 24, 12, true)
}

export function createHoodieDetailsGeometries(): {
  pocket: THREE.BufferGeometry
  stringL: THREE.BufferGeometry
  stringR: THREE.BufferGeometry
} {
  // Soft rounded kangaroo pocket hugging lower front torso
  const pShape = new THREE.Shape()
  const wTop = 0.088
  const wBot = 0.118
  const h = 0.115
  const r = 0.022
  pShape.moveTo(-wBot + r, 0)
  pShape.lineTo(wBot - r, 0)
  pShape.quadraticCurveTo(wBot, 0, wBot, r)
  pShape.lineTo(wTop, h - r)
  pShape.quadraticCurveTo(wTop, h, wTop - r, h)
  pShape.lineTo(-wTop + r, h)
  pShape.quadraticCurveTo(-wTop, h, -wTop, h - r)
  pShape.lineTo(-wBot, r)
  pShape.quadraticCurveTo(-wBot, 0, -wBot + r, 0)

  const pocket = new THREE.ExtrudeGeometry(pShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 12,
  })
  pocket.center()
  // Gently curve pocket around front belly
  const pos = pocket.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setZ(i, z - x * x * 1.45)
  }
  pos.needsUpdate = true
  pocket.computeVertexNormals()

  const makeString = (side: -1 | 1) =>
    buildVariableTube([
      new THREE.Vector3(side * 0.032, 0.485, 0.120),
      new THREE.Vector3(side * 0.036, 0.415, 0.156),
      new THREE.Vector3(side * 0.033, 0.340, 0.165),
    ], () => [0.0065, 0.0065], 12, 8, true)

  return { pocket, stringL: makeString(1), stringR: makeString(-1) }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Character 4: Sculpted Full Beard & Open Jacket Lapels
// ═══════════════════════════════════════════════════════════════════════════════

export function createSculptedBeardGeometry(): {
  chinBeard: THREE.BufferGeometry
  mustache: THREE.BufferGeometry
  sideburnL: THREE.BufferGeometry
  sideburnR: THREE.BufferGeometry
} {
  // Plush, rounded sculpted full beard wrapping the lower jawline & chin cleanly below the mouth
  const chinPts = [
    new THREE.Vector3(-0.148, -0.038, 0.052),
    new THREE.Vector3(-0.128, -0.105, 0.118),
    new THREE.Vector3(-0.068, -0.155, 0.162),
    new THREE.Vector3(0.0, -0.172, 0.176),
    new THREE.Vector3(0.068, -0.155, 0.162),
    new THREE.Vector3(0.128, -0.105, 0.118),
    new THREE.Vector3(0.148, -0.038, 0.052),
  ]
  const chinBeard = buildVariableTube(chinPts, t => {
    const mid = Math.sin(t * Math.PI)
    const rMain = 0.028 + 0.044 * Math.pow(mid, 0.75)
    const rDepth = 0.024 + 0.036 * Math.pow(mid, 0.75)
    return [rMain, rDepth]
  }, 36, 18, true)

  // Soft curved sculpted mustache framing the upper lip and joining the beard sides
  const mustPts = [
    new THREE.Vector3(-0.072, -0.078, 0.156),
    new THREE.Vector3(-0.036, -0.048, 0.178),
    new THREE.Vector3(0.0, -0.042, 0.184),
    new THREE.Vector3(0.036, -0.048, 0.178),
    new THREE.Vector3(0.072, -0.078, 0.156),
  ]
  const mustache = buildVariableTube(mustPts, t => {
    const mid = Math.sin(t * Math.PI)
    const r = 0.011 + 0.008 * mid
    return [r, r * 0.85]
  }, 20, 12, true)

  const makeSideburn = (side: -1 | 1) =>
    buildVariableTube([
      new THREE.Vector3(side * 0.162, 0.028, 0.038),
      new THREE.Vector3(side * 0.158, -0.012, 0.050),
      new THREE.Vector3(side * 0.145, -0.052, 0.068),
    ], t => {
      const r = THREE.MathUtils.lerp(0.018, 0.024, t)
      return [r, r * 0.82]
    }, 12, 10, true)

  return {
    chinBeard,
    mustache,
    sideburnL: makeSideburn(1),
    sideburnR: makeSideburn(-1),
  }
}

export function createOpenJacketPanelGeometry(side: -1 | 1): THREE.BufferGeometry {
  // Sculpted open jacket front lapel wrapping cleanly from collar down to hem on left/right chest
  const pts: THREE.Vector3[] = []
  const steps = 8
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const v = THREE.MathUtils.lerp(0.06, 0.90, t)
    const theta = side > 0
      ? THREE.MathUtils.lerp(1.22, 1.05, t)
      : THREE.MathUtils.lerp(Math.PI - 1.22, Math.PI - 1.05, t)
    pts.push(evaluateSweaterSurface(v, theta, undefined, 0.010))
  }
  return buildVariableTube(pts, () => [0.022, 0.014], 24, 10, true)
}

// ═══════════════════════════════════════════════════════════════════════════════
// Character 5: Swept-Up Hair + High Rounded Bun & Cozy Apron with Back Bow
// ═══════════════════════════════════════════════════════════════════════════════

export function createBunHairGeometries(): {
  cap: THREE.BufferGeometry
  bun: THREE.BufferGeometry
  tie: THREE.BufferGeometry
} {
  // Sleek swept-up hair cap framing forehead with gentle center part
  const cap = buildParametricLoft(64, 36, (u, v, target) => {
    const theta = u * Math.PI * 2
    const sinT = Math.sin(theta)
    const cosT = Math.cos(theta)

    const frontPos = clamp((cosT + 0.14) / 1.14, 0, 1)
    const frontArch = Math.pow(frontPos, 1.75)
    const partNotch = Math.exp(-Math.pow(sinT / 0.22, 2)) * Math.pow(Math.max(0, cosT), 2.0) * 0.024
    const hemY = THREE.MathUtils.lerp(-0.088, 0.125, frontArch) + partNotch

    const outerV = Math.min(1, v / 0.88)
    const underT = clamp((v - 0.88) / 0.12, 0, 1)

    const crownY = 0.222
    const domeAngle = Math.min(1, outerV / 0.52) * Math.PI * 0.5
    let y: number
    if (outerV < 0.52) {
      y = crownY - (1 - Math.cos(domeAngle)) * 0.130
    } else {
      const k = (outerV - 0.52) / 0.48
      y = THREE.MathUtils.lerp(crownY - 0.130, hemY, k)
    }

    let r = 0.194 * Math.sin(domeAngle) + Math.sin(outerV * Math.PI) * 0.008
    if (underT > 0) {
      r = THREE.MathUtils.lerp(r, 0.140, underT)
      y += underT * 0.010
    }

    target.set(sinT * r * 0.99, y, cosT * r * 0.98)
  }, false, false)

  // Lush high rounded bun sitting on upper back-crown
  const bun = new THREE.SphereGeometry(0.088, 28, 22)
  bun.scale(1.06, 0.92, 1.02)
  bun.translate(0, 0.258, -0.055)
  bun.computeVertexNormals()

  // Soft sculpted hair tie wrapping base of bun
  const tie = new THREE.TorusGeometry(0.068, 0.012, 10, 24)
  tie.rotateX(Math.PI / 2 - 0.28)
  tie.translate(0, 0.205, -0.040)
  tie.computeVertexNormals()

  return { cap, bun, tie }
}

export function createApronGeometries(): {
  bibAndSkirt: THREE.BufferGeometry
  waistBand: THREE.BufferGeometry
  neckLoop: THREE.BufferGeometry
  bowLoops: THREE.BufferGeometry[]
} {
  // Curved front apron bib + lower apron panel hugging torso & hips cleanly
  // The bib follows the sweater surface itself, so it never clips; below the waist it flares over the hips
  const bibAndSkirt = buildParametricLoft(24, 28, (u, v, target) => {
    const y = THREE.MathUtils.lerp(-0.15, 0.39, v)
    const halfArc = v < 0.5 ? 1.12 : THREE.MathUtils.lerp(1.12, 0.6, (v - 0.5) / 0.5)
    const theta = Math.PI * 0.5 + (u - 0.5) * 2 * halfArc
    if (y >= 0.02) {
      target.copy(evaluateSweaterSurface(y / SWEATER_DEFAULTS.height, theta, undefined, 0.012))
    } else {
      const k = smoothstep(0.02, -0.15, y)
      const waist = evaluateSweaterSurface(0.04, theta, undefined, 0.012)
      target.set(waist.x * (1 + k * 0.1), y, waist.z * (1 + k * 0.14))
    }
  }, false, false)

  // Waist tie wrapping completely around waist
  const waistPts: THREE.Vector3[] = []
  for (let i = 0; i <= 24; i++) {
    const theta = (i / 24) * Math.PI * 2
    waistPts.push(evaluateSweaterSurface(0.24, theta, undefined, 0.012))
  }
  const waistBand = buildVariableTube(waistPts, () => [0.013, 0.008], 40, 8, false)

  // Neck loop strap
  const neckLoop = buildVariableTube([
    new THREE.Vector3(-0.088, 0.385, 0.155),
    new THREE.Vector3(-0.095, 0.470, 0.090),
    new THREE.Vector3(-0.075, 0.505, -0.045),
    new THREE.Vector3(0, 0.502, -0.095),
    new THREE.Vector3(0.075, 0.505, -0.045),
    new THREE.Vector3(0.095, 0.470, 0.090),
    new THREE.Vector3(0.088, 0.385, 0.155),
  ], () => [0.010, 0.006], 32, 8, true)

  // Cute sculpted bow tied at lower back
  const bowL = new THREE.TorusGeometry(0.030, 0.010, 10, 18)
  bowL.scale(1.3, 0.85, 0.65)
  bowL.translate(0.036, 0.125, -0.172)
  const bowR = new THREE.TorusGeometry(0.030, 0.010, 10, 18)
  bowR.scale(1.3, 0.85, 0.65)
  bowR.translate(-0.036, 0.125, -0.172)
  const knot = new THREE.SphereGeometry(0.018, 12, 10)
  knot.translate(0, 0.125, -0.174)

  return { bibAndSkirt, waistBand, neckLoop, bowLoops: [bowL, bowR, knot] }
}


/** Ribbed hem band around the bottom of a sweater or hoodie. */
export function createHemBandGeometry(): THREE.BufferGeometry {
  const points: THREE.Vector3[] = []
  for (let i = 0; i <= 32; i++) points.push(evaluateSweaterSurface(0.035, (i / 32) * Math.PI * 2, undefined, 0.004))
  return buildVariableTube(points, () => [0.022, 0.012], 64, 10, false)
}

/** A soft leather shoulder bag: a rounded body and a strap over the left shoulder. */
export function createToteGeometries(): { body: THREE.BufferGeometry; strap: THREE.BufferGeometry } {
  const body = new THREE.SphereGeometry(1, 28, 20)
  const pos = body.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    // A squarish pillow: flatten the faces and keep the edges round
    const sx = Math.sign(x) * Math.pow(Math.abs(x), 0.6)
    const sy = Math.sign(y) * Math.pow(Math.abs(y), 0.7)
    pos.setXYZ(i, sx * 0.1, sy * 0.085 + (y < 0 ? 0 : -y * 0.01), z * 0.04)
  }
  pos.needsUpdate = true
  body.computeVertexNormals()
  const strap = buildVariableTube([
    new THREE.Vector3(0.205, 0.1, 0.05),
    new THREE.Vector3(0.2, 0.3, 0.06),
    new THREE.Vector3(0.15, 0.49, 0.02),
    new THREE.Vector3(0.12, 0.5, -0.04),
    new THREE.Vector3(0.18, 0.36, -0.1),
    new THREE.Vector3(0.215, 0.1, -0.05),
  ], () => [0.012, 0.006], 40, 8, false)
  return { body, strap }
}

/** Cardigan buttons down the edge of the left front panel. */
export function createCardiganButtonPositions(): THREE.Vector3[] {
  return [0.18, 0.34, 0.5, 0.66].map(v => evaluateSweaterSurface(v, 1.2, undefined, 0.03))
}
