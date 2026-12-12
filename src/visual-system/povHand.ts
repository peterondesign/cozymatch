import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type PovHandPose = 'claw' | 'knife' | 'tool' | 'cloth' | 'basket'

export interface PovHandRigGeometries {
  skin: THREE.BufferGeometry
  sleeve: THREE.BufferGeometry
  cuff: THREE.BufferGeometry
  nails: THREE.BufferGeometry
}

/**
 * Build a smoothly tapered tube along a 3D curve with hemispherical end-caps so fingers,
 * thumbs, and wrists never appear severed or disconnected.
 */
function buildTaperedLimb(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusStart: number,
  radiusEnd: number,
  capStart = true,
  capEnd = true,
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = []
  const tube = new THREE.TubeGeometry(curve, tubularSegments, 1, radialSegments, false)
  const pos = tube.attributes.position
  const centre = new THREE.Vector3()
  const pt = new THREE.Vector3()

  for (let ring = 0; ring <= tubularSegments; ring++) {
    const t = ring / tubularSegments
    curve.getPointAt(t, centre)
    // Subtle anatomical joint swell near the proximal/middle joint, gently tapering to the tip
    const r = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.85))
    for (let s = 0; s <= radialSegments; s++) {
      const idx = ring * (radialSegments + 1) + s
      pt.fromBufferAttribute(pos, idx).sub(centre).multiplyScalar(r).add(centre)
      pos.setXYZ(idx, pt.x, pt.y, pt.z)
    }
  }
  tube.computeVertexNormals()
  parts.push(tube)

  if (capStart) {
    const startCap = new THREE.SphereGeometry(radiusStart * 0.99, radialSegments, 8)
    const p0 = curve.getPointAt(0)
    startCap.translate(p0.x, p0.y, p0.z)
    parts.push(startCap)
  }
  if (capEnd) {
    const endCap = new THREE.SphereGeometry(radiusEnd * 0.99, radialSegments, 8)
    const p1 = curve.getPointAt(1)
    endCap.translate(p1.x, p1.y, p1.z)
    parts.push(endCap)
  }
  return parts
}

function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone()
  if (!g.attributes.normal) g.computeVertexNormals()
  // Strip UVs so mixed primitives (RoundedBox, Sphere, Tube, Cylinder) merge cleanly
  if (g.attributes.uv) g.deleteAttribute('uv')
  return g
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map(normalizeForMerge)
  const merged = mergeGeometries(normalized, false)
  parts.forEach(p => p.dispose())
  normalized.forEach(p => p.dispose())
  if (!merged) return new THREE.BufferGeometry()
  merged.computeVertexNormals()
  return merged
}

/**
 * Create a seamless, anatomically connected 3D POV forearm + cuff + wrist + sculpted palm +
 * knuckle domes + 4 tapered articulated fingers + opposable thumb with thenar pad.
 *
 * Local coordinate system:
 * - Origin `(0, 0, 0)` = centre of the palm
 * - `-Z` = finger direction (forward)
 * - `+Z` = wrist & forearm back toward the character's shoulder
 * - `+Y` = dorsum (back of hand)
 * - `side = 1` (right hand, thumb on `-X`) or `side = -1` (left hand, thumb on `+X`)
 */
export function createPovHandRigGeometries(
  side: -1 | 1,
  pose: PovHandPose,
  sleeveLength = 1.05,
): PovHandRigGeometries {
  const skinParts: THREE.BufferGeometry[] = []
  const nailParts: THREE.BufferGeometry[] = []

  // 1. Sculpted metacarpal palm (wider across knuckles, gently arched dorsum, softly beveled)
  const palm = new RoundedBoxGeometry(0.142, 0.056, 0.142, 4, 0.026)
  // Subtly taper wrist end of the palm slightly narrower than the knuckle line
  const palmPos = palm.attributes.position
  for (let i = 0; i < palmPos.count; i++) {
    const x = palmPos.getX(i)
    const y = palmPos.getY(i)
    const z = palmPos.getZ(i)
    const wristT = THREE.MathUtils.clamp((z + 0.071) / 0.142, 0, 1)
    const xScale = THREE.MathUtils.lerp(1.04, 0.84, wristT)
    // Gentle anatomical dorsal arch across the hand
    const archY = (1 - Math.min(1, (x / 0.075) * (x / 0.075))) * 0.008
    palmPos.setXYZ(i, x * xScale, y + archY, z)
  }
  palm.computeVertexNormals()
  skinParts.push(palm)

  // 2. Continuous wrist-to-palm skin bridge extending well inside the sleeve cuff (zero gap!)
  const wristCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.002, 0.03),
    new THREE.Vector3(side * 0.005, -0.004, 0.095),
    new THREE.Vector3(side * 0.012, -0.008, 0.175),
  ])
  skinParts.push(...buildTaperedLimb(wristCurve, 10, 14, 0.048, 0.052, true, true))

  // 3. Four individually proportioned, seamlessly connected fingers (index → middle → ring → pinky)
  // Order along X depends on hand side: for right hand (side=1), index is at -X, pinky at +X
  const fingerProfiles = [
    { name: 'index', offset: -1.48, len: 0.98, rad: 0.0175 },
    { name: 'middle', offset: -0.48, len: 1.08, rad: 0.018 },
    { name: 'ring', offset: 0.52, len: 0.99, rad: 0.017 },
    { name: 'pinky', offset: 1.46, len: 0.80, rad: 0.0148 },
  ]

  for (const fp of fingerProfiles) {
    const baseX = side * fp.offset * 0.0235
    const splayX = side * fp.offset * (pose === 'cloth' ? 0.027 : pose === 'claw' ? 0.025 : 0.022)
    const L = fp.len

    // Overlapping knuckle dome rooting the finger seamlessly inside the palm edge
    const knuckle = new THREE.SphereGeometry(fp.rad * 1.18, 12, 10)
    knuckle.scale(1.05, 0.95, 1.05)
    knuckle.translate(baseX, 0.007, -0.058)
    skinParts.push(knuckle)

    let pts: THREE.Vector3[]
    if (pose === 'claw') {
      pts = [
        new THREE.Vector3(baseX, 0.006, -0.044),
        new THREE.Vector3(splayX, 0.018, -0.094 * L),
        new THREE.Vector3(splayX * 0.98, -0.018, -0.132 * L),
        new THREE.Vector3(splayX * 0.94, -0.062, -0.122 * L),
      ]
    } else if (pose === 'knife') {
      pts = [
        new THREE.Vector3(baseX, 0.005, -0.044),
        new THREE.Vector3(splayX, 0.004, -0.092 * L),
        new THREE.Vector3(splayX * 0.98, -0.036, -0.118 * L),
        new THREE.Vector3(splayX * 0.94, -0.068, -0.088 * L),
      ]
    } else if (pose === 'tool') {
      pts = [
        new THREE.Vector3(baseX, 0.005, -0.044),
        new THREE.Vector3(splayX, 0.002, -0.094 * L),
        new THREE.Vector3(splayX * 0.97, -0.044, -0.112 * L),
        new THREE.Vector3(splayX * 0.94, -0.072, -0.072 * L),
      ]
    } else if (pose === 'cloth') {
      // Gently arched palm pressing a folded microfiber cloth flat onto the counter
      pts = [
        new THREE.Vector3(baseX, 0.005, -0.044),
        new THREE.Vector3(splayX, 0.012, -0.098 * L),
        new THREE.Vector3(splayX * 1.03, -0.004, -0.146 * L),
        new THREE.Vector3(splayX * 1.04, -0.022, -0.184 * L),
      ]
    } else {
      // 'basket' rim grip
      pts = [
        new THREE.Vector3(baseX, 0.006, -0.044),
        new THREE.Vector3(splayX, 0.014, -0.096 * L),
        new THREE.Vector3(splayX * 0.98, -0.028, -0.128 * L),
        new THREE.Vector3(splayX * 0.96, -0.066, -0.104 * L),
      ]
    }

    const fingerCurve = new THREE.CatmullRomCurve3(pts)
    skinParts.push(...buildTaperedLimb(fingerCurve, 14, 10, fp.rad, fp.rad * 0.72, false, true))

    // Subtle soft oval fingernail seated flush on the dorsal fingertip
    const tipPos = fingerCurve.getPointAt(0.91)
    const tipTan = fingerCurve.getTangentAt(0.91).normalize()
    const nail = new THREE.SphereGeometry(fp.rad * 0.56, 8, 6)
    nail.scale(0.88, 0.28, 1.18)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), tipTan)
    const normalOffset = new THREE.Vector3(0, fp.rad * 0.62, 0).applyQuaternion(q)
    const mat4 = new THREE.Matrix4().compose(tipPos.clone().add(normalOffset), q, new THREE.Vector3(1, 1, 1))
    nail.applyMatrix4(mat4)
    nailParts.push(nail)
  }

  // 4. Anatomical thenar eminence pad + continuous 2-segment opposable thumb
  const thumbSide = -side
  const thenar = new THREE.SphereGeometry(0.036, 12, 10)
  thenar.scale(1.15, 0.82, 1.38)
  thenar.translate(thumbSide * 0.048, -0.012, 0.016)
  skinParts.push(thenar)

  let thumbPts: THREE.Vector3[]
  if (pose === 'cloth') {
    thumbPts = [
      new THREE.Vector3(thumbSide * 0.046, -0.008, 0.014),
      new THREE.Vector3(thumbSide * 0.088, -0.010, -0.028),
      new THREE.Vector3(thumbSide * 0.106, -0.020, -0.078),
    ]
  } else if (pose === 'claw') {
    thumbPts = [
      new THREE.Vector3(thumbSide * 0.046, -0.008, 0.014),
      new THREE.Vector3(thumbSide * 0.084, -0.018, -0.024),
      new THREE.Vector3(thumbSide * 0.074, -0.042, -0.068),
    ]
  } else {
    // Firm opposable grip for knife, garden tools, and basket rim
    thumbPts = [
      new THREE.Vector3(thumbSide * 0.046, -0.008, 0.014),
      new THREE.Vector3(thumbSide * 0.086, -0.016, -0.026),
      new THREE.Vector3(thumbSide * 0.064, -0.048, -0.076),
    ]
  }
  const thumbCurve = new THREE.CatmullRomCurve3(thumbPts)
  skinParts.push(...buildTaperedLimb(thumbCurve, 12, 10, 0.0215, 0.0155, true, true))

  // 5. Continuous tapered forearm sleeve curving naturally back toward the body
  const sleeveCurve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(side * 0.012, -0.008, 0.145),
    new THREE.Vector3(side * 0.075, -0.028, 0.145 + sleeveLength * 0.28),
    new THREE.Vector3(side * 0.18, -0.11, 0.145 + sleeveLength * 0.65),
    new THREE.Vector3(side * 0.30, -0.22, 0.145 + sleeveLength),
  )
  const sleeveParts = buildTaperedLimb(sleeveCurve, 20, 16, 0.068, 0.122, false, true)

  // 6. Rolled linen cuff collar aligned to the exact wrist tangent of the sleeve curve
  const cuffParts: THREE.BufferGeometry[] = []
  const cuffPos = sleeveCurve.getPointAt(0)
  const cuffTan = sleeveCurve.getTangentAt(0).normalize()
  const cuffQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), cuffTan)
  const cuffCyl = new THREE.CylinderGeometry(0.073, 0.068, 0.065, 18)
  cuffCyl.applyMatrix4(new THREE.Matrix4().compose(cuffPos, cuffQuat, new THREE.Vector3(1, 1, 1)))
  cuffParts.push(cuffCyl)
  const cuffLip = new THREE.TorusGeometry(0.067, 0.012, 8, 20)
  const lipQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), cuffTan)
  const lipPos = cuffPos.clone().addScaledVector(cuffTan, -0.032)
  cuffLip.applyMatrix4(new THREE.Matrix4().compose(lipPos, lipQuat, new THREE.Vector3(1, 1, 1)))
  cuffParts.push(cuffLip)

  return {
    skin: mergeParts(skinParts),
    sleeve: mergeParts(sleeveParts),
    cuff: mergeParts(cuffParts),
    nails: mergeParts(nailParts),
  }
}

export function createPovHandMaterials(clay = false) {
  return {
    skin: new THREE.MeshPhysicalMaterial({
      color: clay ? '#d4d4d4' : '#f7be95',
      roughness: 0.56,
      sheen: clay ? 0 : 0.45,
      sheenColor: new THREE.Color('#ffe0c9'),
      sheenRoughness: 0.65,
    }),
    nail: new THREE.MeshStandardMaterial({
      color: clay ? '#dedede' : '#fce3d2',
      roughness: 0.32,
    }),
    sleeve: new THREE.MeshStandardMaterial({
      color: clay ? '#c6c6c6' : '#fbf4e4',
      roughness: 0.84,
    }),
    cuff: new THREE.MeshStandardMaterial({
      color: clay ? '#b0b0b0' : '#5f8b4a',
      roughness: 0.78,
    }),
  }
}
