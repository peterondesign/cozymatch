import * as THREE from 'three'
import { buildParametricLoft, buildVariableTube } from './character-geometry'

/**
 * Sculpted hair as a single shell around the head, shaped by a few parameters. Where the shell
 * should not cover (the face, the ears, a receding hairline) it sinks just inside the skull,
 * which leaves the soft, rolled hairline of a clay figurine instead of a hard cut edge.
 *
 * Directions are on the unit sphere around the head centre: +y up, +z towards the face.
 */
export type HairShellSpec = {
  /** Height (unit sphere y) of the hairline at the centre of the forehead; higher shows more forehead */
  front: number
  /** Where the hair ends at the temples and sides; lower covers the ears */
  side: number
  /** Where the hair ends at the nape */
  back: number
  /** Thickness everywhere */
  thickness: number
  /** Extra height on the crown */
  crown?: number
  /** Extra width over the ears and temples */
  sides?: number
  /** Extra height at the front: a quiff or high-top */
  lift?: number
  /** Tilts the fringe to one side (+x): a side sweep */
  sweep?: number
  /** x position and depth of a parting line */
  part?: { at: number; depth: number }
  /** Clear a gap around the ears */
  earGap?: boolean
  /** Coil or curl bumps: amplitude and frequency */
  coil?: { amp: number; freq: number }
  /** Sculpted strand grooves running down from the crown */
  grooves?: number
  /** Thinner on top for a receding or thinning crown, 0..1 */
  thinTop?: number
  /** Flattens the very top into a level plateau, for a high-top; the y of the plateau above the head */
  flatTop?: number
  /** Fabric that hangs off the back of the head: a hood's drape and peak */
  drape?: number
  /** Rolled lip along the uncovered edge, as on a hood opening */
  rim?: number
}

const HEAD = new THREE.Vector3(0.186, 0.19, 0.181)
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Hairline threshold (on unit y) for a direction, blending front → side → back. */
function hairline(spec: HairShellSpec, n: THREE.Vector3) {
  const az = Math.abs(Math.atan2(n.x, n.z))
  const sweep = (spec.sweep ?? 0) * n.x
  const front = spec.front - sweep
  const toSide = smooth(0.5, 1.2, az)
  const toBack = smooth(1.7, 2.7, az)
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(front, spec.side, toSide), spec.back, toBack)
}

export function createHairShellGeometry(spec: HairShellSpec): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 72, 54)
  const position = geometry.attributes.position
  const n = new THREE.Vector3()
  const coil = spec.coil

  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(position, i).normalize()
    // Point on a slightly enlarged head ellipsoid in this direction
    const base = 1 / Math.sqrt((n.x / HEAD.x) ** 2 + (n.y / HEAD.y) ** 2 + (n.z / HEAD.z) ** 2)

    let cover = smooth(-0.02, 0.09, n.y - hairline(spec, n))
    if (spec.earGap) {
      const ear = smooth(0.62, 0.9, Math.abs(n.x)) * smooth(0.36, 0.12, Math.abs(n.y + 0.05)) * smooth(0.55, 0.15, Math.abs(n.z + 0.02))
      cover *= 1 - ear
    }

    const top = Math.max(0, n.y)
    let thickness = spec.thickness
    thickness += (spec.crown ?? 0) * smooth(0.1, 0.95, n.y)
    thickness += (spec.sides ?? 0) * smooth(0.45, 0.95, Math.abs(n.x)) * smooth(-0.7, 0.2, n.y)
    thickness += (spec.lift ?? 0) * smooth(0.25, 0.85, n.y) * smooth(-0.3, 0.8, n.z)
    thickness *= 1 - (spec.thinTop ?? 0) * smooth(0.55, 0.95, top)
    if (spec.drape) {
      // Fuller at the back and lower back, with a soft peak behind the crown
      thickness += spec.drape * smooth(0.3, -0.9, n.z) * (0.6 + 0.4 * smooth(0.6, -0.5, n.y))
      thickness += spec.drape * 0.6 * Math.exp(-(((n.y - 0.55) / 0.3) ** 2) - (((n.z + 0.6) / 0.35) ** 2))
    }
    if (spec.rim) {
      const edge = n.y - hairline(spec, n)
      thickness += spec.rim * Math.exp(-(((edge - 0.1) / 0.07) ** 2))
    }
    if (spec.part) {
      const d = n.x - spec.part.at
      thickness -= spec.part.depth * Math.exp(-((d / 0.06) ** 2)) * smooth(0.2, 0.7, n.y) * smooth(-0.4, 0.4, n.z)
    }
    if (spec.grooves) {
      const az = Math.atan2(n.x, n.z)
      thickness -= spec.grooves * (0.5 + 0.5 * Math.sin(az * 11 + n.y * 2.5)) * smooth(0.95, 0.2, n.y)
    }
    if (coil) {
      const f = coil.freq
      const bump = Math.sin(n.x * f) * Math.sin(n.y * f * 1.1 + 1.3) * Math.sin(n.z * f * 0.9 + 2.1)
      thickness += coil.amp * (0.5 + 0.5 * bump)
    }

    // Uncovered hair sinks just inside the skull, rolling smoothly into the hairline
    let r = base * THREE.MathUtils.lerp(0.955, 1, cover) + Math.max(0, thickness) * cover
    if (spec.flatTop !== undefined && n.y > 0) {
      // Clamp height to the plateau, softly, so the top is level but the edges stay round
      const y = n.y * r
      const capped = spec.flatTop - Math.log(1 + Math.exp((spec.flatTop - y) * -40)) / 40
      r *= Math.min(1, capped / Math.max(y, 1e-4))
    }
    position.setXYZ(i, n.x * r, n.y * r, n.z * r)
  }
  position.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}

/** Long hair falling down the back, from the nape to `length` below it. */
export function createHairFallGeometry(length: number, width = 0.17): THREE.BufferGeometry {
  return buildParametricLoft(40, 24, (u, v, target) => {
    const theta = u * Math.PI * 2
    const y = -0.04 - (1 - v) * length
    // Wider at the shoulders, softly tapering and curling inward at the ends
    const flare = Math.sin(Math.min(1, (1 - v) * 1.6) * Math.PI * 0.5)
    const end = smooth(0, 0.18, v)
    const rx = width * (0.8 + 0.25 * flare) * (0.55 + 0.45 * end)
    const rz = 0.075 * (0.7 + 0.3 * end)
    const strands = 0.006 * Math.sin(theta * 9) * (1 - v)
    target.set(Math.cos(theta) * (rx + strands), y, -0.075 + Math.sin(theta) * rz - (1 - v) * 0.05)
  }, true, true)
}

/** A lock of long hair falling in front of one shoulder. */
export function createFrontLockGeometry(side: -1 | 1, length: number): THREE.BufferGeometry {
  return buildVariableTube([
    new THREE.Vector3(side * 0.15, 0.04, 0.05),
    new THREE.Vector3(side * 0.17, -0.12, 0.09),
    new THREE.Vector3(side * 0.16, -0.12 - length * 0.5, 0.12),
    new THREE.Vector3(side * 0.14, -0.12 - length, 0.12),
  ], t => {
    const r = 0.042 * (1 - t * 0.45)
    return [r, r * 0.6]
  }, 24, 14, true)
}

/** Every head of hair in the cast. Shells are cached and shared between characters. */
export const HAIR_SHELLS = {
  'wavy-bob': { front: 0.5, side: -0.72, back: -0.82, thickness: 0.018, crown: 0.012, sides: 0.032, sweep: 0.18, part: { at: 0.12, depth: 0.008 }, grooves: 0.007 },
  'short-tousled': { front: 0.42, side: -0.12, back: -0.62, thickness: 0.016, crown: 0.02, lift: 0.018, sweep: 0.2, earGap: true, grooves: 0.006 },
  'short-full': { front: 0.4, side: -0.2, back: -0.62, thickness: 0.02, crown: 0.016, earGap: true, grooves: 0.005 },
  'swept-up': { front: 0.48, side: -0.15, back: -0.62, thickness: 0.012, crown: 0.008, part: { at: 0, depth: 0.006 }, earGap: true, grooves: 0.004 },
  'side-part': { front: 0.4, side: -0.1, back: -0.6, thickness: 0.014, crown: 0.02, lift: 0.024, sweep: 0.3, part: { at: -0.32, depth: 0.012 }, earGap: true, grooves: 0.005 },
  'coily-crop': { front: 0.4, side: -0.2, back: -0.62, thickness: 0.022, crown: 0.022, sides: 0.012, earGap: true, coil: { amp: 0.024, freq: 24 } },
  'high-top': { front: 0.3, side: -0.1, back: -0.56, thickness: 0.006, crown: 0.13, sides: -0.004, earGap: true, flatTop: 0.3, coil: { amp: 0.016, freq: 30 } },
  'long-straight': { front: 0.5, side: -0.85, back: -0.95, thickness: 0.014, crown: 0.01, sides: 0.012, part: { at: 0, depth: 0.01 }, grooves: 0.006 },
  receding: { front: 0.66, side: -0.18, back: -0.6, thickness: 0.012, sides: 0.008, sweep: 0.12, thinTop: 0.85, earGap: true, grooves: 0.004 },
} satisfies Record<string, HairShellSpec>

export type HairStyle = keyof typeof HAIR_SHELLS

const cache = new Map<string, THREE.BufferGeometry>()
export function hairShell(style: HairStyle) {
  let geometry = cache.get(style)
  if (!geometry) {
    geometry = createHairShellGeometry(HAIR_SHELLS[style])
    cache.set(style, geometry)
  }
  return geometry
}
