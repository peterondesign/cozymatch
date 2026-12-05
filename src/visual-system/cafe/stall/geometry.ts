import * as THREE from 'three'

/**
 * Lathe a 2D profile around Y. Draw the profile anticlockwise starting at the
 * bottom centre so faces point outwards; carrying on down the inside makes a hollow vessel.
 */
export function lathe(build: (path: THREE.Path) => void, radial = 56, curveDivisions = 10) {
  const path = new THREE.Path()
  build(path)
  return new THREE.LatheGeometry(path.getPoints(curveDivisions), radial)
}

export function roundedCylinder(radius: number, height: number, bevel = 0.03, radial = 56) {
  return lathe(p => {
    p.moveTo(0, 0)
    p.lineTo(radius - bevel, 0)
    p.quadraticCurveTo(radius, 0, radius, bevel)
    p.lineTo(radius, height - bevel)
    p.quadraticCurveTo(radius, height, radius - bevel, height)
    p.lineTo(0, height)
  }, radial)
}

/** A tube along a smooth curve whose radius runs from r0 to r1. */
export function taperedTube(points: THREE.Vector3[], r0: number, r1: number, tubular = 24, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(points)
  const geometry = new THREE.TubeGeometry(curve, tubular, 1, radial, false)
  const position = geometry.attributes.position
  const centre = new THREE.Vector3()
  const vertex = new THREE.Vector3()
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular
    curve.getPointAt(t, centre)
    const r = THREE.MathUtils.lerp(r0, r1, t)
    for (let j = 0; j <= radial; j++) {
      const index = i * (radial + 1) + j
      vertex.fromBufferAttribute(position, index).sub(centre).multiplyScalar(r).add(centre)
      position.setXYZ(index, vertex.x, vertex.y, vertex.z)
    }
  }
  position.needsUpdate = true
  return { geometry, curve }
}

/** Studio backdrop: a floor that curves up into a back wall, so there is no horizon line. */
export function coveGeometry(floorY: number, width = 110, front = 30, back = -10, radius = 6, wallHeight = 34) {
  const profile: [number, number][] = [[front, floorY]]
  const steps = 20
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2)
    profile.push([back + radius - Math.sin(a) * radius, floorY + radius - Math.cos(a) * radius])
  }
  profile.push([back, floorY + wallHeight])

  const positions: number[] = []
  const indices: number[] = []
  profile.forEach(([z, y], k) => {
    positions.push(-width / 2, y, z, width / 2, y, z)
    if (k < profile.length - 1) {
      const a = k * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
