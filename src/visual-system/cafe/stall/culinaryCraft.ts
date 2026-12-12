import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { FruitKind } from '../../../cafe/recipes'

const col = (hex: string) => new THREE.Color(hex)
const mix = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, Math.min(1, Math.max(0, t)))

function colorize(geo: THREE.BufferGeometry, fn: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color) {
  const pos = geo.attributes.position
  if (!geo.attributes.normal) geo.computeVertexNormals()
  const nor = geo.attributes.normal
  const arr = new Float32Array(pos.count * 3)
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i)
    n.fromBufferAttribute(nor, i)
    const c = fn(p, n)
    arr[i * 3] = c.r
    arr[i * 3 + 1] = c.g
    arr[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return geo
}

/**
 * Hand-cracked, organically irregular crystal ice cube (subtle asymmetry so drinks
 * never look like sterile CAD primitives).
 */
export function createOrganicIceGeometry(): THREE.BufferGeometry {
  const geo = new RoundedBoxGeometry(0.19, 0.185, 0.195, 3, 0.048)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const ripple =
      Math.sin(x * 26 + y * 19) * 0.008 +
      Math.cos(z * 23 - x * 17) * 0.007 +
      Math.sin(y * 31 + z * 21) * 0.006
    pos.setXYZ(i, x * (1 + ripple * 4.5), y * (1 - ripple * 3.5), z * (1 + ripple * 4.0))
  }
  geo.computeVertexNormals()
  return geo
}

/**
 * Organically undulating fine-powder matcha mound that visibly fills vessel capacity
 * as matcha is sieved into the chawan or cup.
 */
export function createSiftedPowderConeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    // Conical peak with soft velvety powder ripples
    const peak = Math.pow(Math.max(0, 1 - r), 1.35) * 0.65 + y * 0.45
    const grain = (Math.sin(x * 16 + z * 13) * 0.03 + Math.cos(x * 23 - z * 19) * 0.025) * (1 - r * 0.5)
    pos.setXYZ(i, x, Math.max(0, peak + grain), z)
  }
  geo.computeVertexNormals()
  return geo
}

/**
 * Sculpted, vertex-colored realistic fruit geometries consistent with `grocer/shop/produce.ts`:
 * every fruit has authentic silhouette, cleft/curvature, skin-to-flesh color gradient, and organic irregularity.
 */
export function createFruitGeometry(kind: FruitKind, variant: 'whole' | 'slice'): THREE.BufferGeometry {
  switch (kind) {
    case 'peach': {
      // Matches produce.ts peach: warm apricot-gold to rosy-blush with signature suture cleft
      if (variant === 'whole') {
        const g = new THREE.SphereGeometry(0.145, 22, 16)
        const pos = g.attributes.position
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i)
          let y = pos.getY(i)
          let z = pos.getZ(i)
          // Signature peach cleft along +Z seam and slightly heart-tapered tip
          const seam = Math.exp(-Math.pow(x / 0.038, 2)) * Math.max(0, z / 0.145)
          z -= seam * 0.024
          const tip = y < 0 ? 1 - Math.abs(y / 0.145) * 0.16 : 1
          x *= 1.06 * tip
          pos.setXYZ(i, x, y * 1.02, z * 0.98)
        }
        g.computeVertexNormals()
        return colorize(g, (p, n) => {
          const blush = Math.max(0, n.x * 0.55 + n.y * 0.3 + n.z * 0.35)
          return mix(col('#f9b47c'), col('#ea6a5c'), blush * 1.15 + Math.sin(p.y * 18) * 0.04)
        })
      }
      // Rosy-rimmed golden-apricot peach crescent wedge
      const shape = new THREE.Shape()
      shape.absarc(0, 0, 0.135, -0.45, Math.PI + 0.45, false)
      shape.absarc(0, 0.045, 0.075, Math.PI + 0.35, -0.35, true)
      shape.closePath()
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.038, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3 })
      g.center()
      g.computeVertexNormals()
      return colorize(g, p => {
        const edge = Math.hypot(p.x, p.y) / 0.135
        return mix(col('#ffce82'), col('#eb6a58'), Math.pow(Math.min(1, edge), 2.1))
      })
    }

    case 'strawberry': {
      // Tapered berry heart lathe matching produce.ts
      const pts: [number, number][] = [
        [0, -0.14], [0.036, -0.13], [0.078, -0.105], [0.112, -0.055],
        [0.132, 0.0], [0.138, 0.05], [0.12, 0.1], [0.08, 0.13], [0, 0.132],
      ]
      const curve = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y)))
      const g = new THREE.LatheGeometry(curve.getPoints(64), 88)
      if (variant === 'slice') {
        g.scale(1.0, 0.92, 0.36)
        g.computeVertexNormals()
        return colorize(g, p => {
          const core = Math.hypot(p.x * 1.1, p.y * 0.85) / 0.13
          const seed = Math.sin(p.x * 118) * Math.sin(p.y * 88) > 0.87 && core > 0.8
          if (seed) return col('#ffd970')
          const fibre = 0.06 * Math.sin(Math.atan2(p.y, p.x) * 23 + core * 4)
          return mix(col('#ffd9d6'), col('#b20d20'), Math.pow(core, 0.72) + fibre)
        })
      }
      g.computeVertexNormals()
      return colorize(g, p => {
        const seed = Math.sin(Math.atan2(p.z, p.x + 1e-4) * 9 + p.y * 45) * Math.cos(p.y * 70) > 0.79
        if (seed) return col('#ffda75')
        return mix(col('#b8101b'), col('#e32d33'), (p.y + 0.14) / 0.28)
      })
    }

    case 'mango': {
      if (variant === 'whole') {
        const g = new THREE.SphereGeometry(0.14, 20, 14)
        const pos = g.attributes.position
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i)
          const y = pos.getY(i)
          const z = pos.getZ(i)
          // Curved mango silhouette matching produce.ts
          pos.setXYZ(i, x * 1.24 + 0.35 * y * y - 0.01, y * 0.92, z * 0.92)
        }
        g.computeVertexNormals()
        const blush = new THREE.Vector3(0.5, 0.4, 0.7).normalize()
        return colorize(g, (_p, n) => mix(col('#f6b51e'), col('#eb6720'), Math.max(0, n.dot(blush)) * 1.1 - 0.08))
      }
      // Organic juicy saffron-gold mango chunk
      const g = new RoundedBoxGeometry(0.11, 0.085, 0.105, 2, 0.025)
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
        pos.setXYZ(i, x + Math.sin(y * 35) * 0.008, y, z + Math.cos(x * 30) * 0.007)
      }
      g.computeVertexNormals()
      return colorize(g, p => mix(col('#f5a51b'), col('#ffd248'), (p.y + 0.05) * 8))
    }

    case 'watermelon': {
      // Crisp triangular watermelon wedge with dark green rind, cream pith & crimson flesh with dark seeds
      const shape = new THREE.Shape()
      shape.moveTo(0, 0.13)
      shape.lineTo(-0.13, -0.09)
      shape.quadraticCurveTo(0, -0.145, 0.13, -0.09)
      shape.closePath()
      const depth = variant === 'whole' ? 0.085 : 0.042
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 })
      g.center()
      g.computeVertexNormals()
      return colorize(g, p => {
        if (p.y < -0.082) return col('#3b7a38')
        if (p.y < -0.062) return col('#e6f2cf')
        const seed = Math.sin(p.x * 78 + p.y * 42) * Math.cos(p.y * 68 - p.x * 24) > 0.84 && p.y > -0.04 && p.y < 0.06
        if (seed) return col('#2a1d18')
        return mix(col('#df384a'), col('#f55f6e'), (p.y + 0.08) * 4.5)
      })
    }

    case 'blueberry': {
      const g = new THREE.SphereGeometry(variant === 'whole' ? 0.085 : 0.065, 16, 12)
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
        // Crown dimple on top of berry
        const top = y > 0.04 ? Math.exp(-Math.hypot(x, z) * 28) * 0.018 : 0
        pos.setXYZ(i, x * 1.06, y * 0.92 - top, z * 1.06)
      }
      g.computeVertexNormals()
      return colorize(g, (p, n) => {
        if (p.y > 0.055 && Math.hypot(p.x, p.z) < 0.03) return col('#232e66')
        return mix(col('#2d4696'), col('#6e7fc9'), Math.max(0, n.y) * 0.45)
      })
    }

    case 'banana': {
      if (variant === 'whole') {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.18, -0.02, 0.02),
          new THREE.Vector3(-0.06, 0.03, 0.04),
          new THREE.Vector3(0.08, 0.04, 0.02),
          new THREE.Vector3(0.19, -0.01, -0.02),
        ])
        const g = new THREE.TubeGeometry(curve, 16, 0.052, 8, false)
        g.computeVertexNormals()
        return colorize(g, p => {
          if (Math.abs(p.x) > 0.165) return col('#765a28')
          return mix(col('#f0ba18'), col('#ffe052'), (p.y + 0.06) * 8)
        })
      }
      // Creamy banana coin round with soft golden peel edge and subtle center
      const g = new THREE.CylinderGeometry(0.088, 0.086, 0.036, 18)
      g.computeVertexNormals()
      return colorize(g, p => {
        const r = Math.hypot(p.x, p.z) / 0.088
        if (r > 0.88) return col('#f2c849')
        if (r < 0.22) return col('#e8cf8a')
        return col('#faf0c8')
      })
    }
  }
}

/**
 * Sculpted 3D barista finger curves for a lifelike cozy hand (matching the grocer cart hands).
 */
export function createCurvedFingerGeometries(grip: 'claw' | 'knife'): THREE.BufferGeometry[] {
  const fingers: THREE.BufferGeometry[] = []
  for (let i = 0; i < 4; i++) {
    const spread = (i - 1.5) * 0.034
    const lenScale = i === 1 || i === 2 ? 1.06 : i === 0 ? 0.94 : 0.82
    const pts = grip === 'claw'
      ? [
          new THREE.Vector3(spread, 0.012, -0.055),
          new THREE.Vector3(spread * 1.08, 0.022, -0.105 * lenScale),
          new THREE.Vector3(spread * 1.05, -0.028, -0.142 * lenScale),
          new THREE.Vector3(spread * 0.98, -0.072, -0.13 * lenScale),
        ]
      : [
          new THREE.Vector3(spread, 0.01, -0.048),
          new THREE.Vector3(spread * 1.04, 0.008, -0.098 * lenScale),
          new THREE.Vector3(spread * 1.0, -0.042, -0.125 * lenScale),
          new THREE.Vector3(spread * 0.95, -0.078, -0.092 * lenScale),
        ]
    fingers.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.016, 8, false))
  }
  return fingers
}

/**
 * Curved tapered forearm sleeve geometry connecting a hand seamlessly back toward the barista's body.
 */
export function createBaristaSleeveGeometry(side: -1 | 1): THREE.BufferGeometry {
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, 0, 0.08),
    new THREE.Vector3(side * 0.06, -0.02, 0.34),
    new THREE.Vector3(side * 0.16, -0.12, 0.68),
    new THREE.Vector3(side * 0.28, -0.24, 1.08),
  )
  const geo = new THREE.TubeGeometry(curve, 18, 1, 14, false)
  const pos = geo.attributes.position
  for (let ring = 0; ring <= 18; ring++) {
    const centre = curve.getPointAt(ring / 18)
    const radius = THREE.MathUtils.lerp(0.068, 0.118, ring / 18)
    for (let s = 0; s <= 14; s++) {
      const idx = ring * 15 + s
      const pt = new THREE.Vector3().fromBufferAttribute(pos, idx).sub(centre).multiplyScalar(radius).add(centre)
      pos.setXYZ(idx, pt.x, pt.y, pt.z)
    }
  }
  geo.computeVertexNormals()
  return geo
}
