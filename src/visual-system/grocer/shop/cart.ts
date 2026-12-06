import * as THREE from 'three'
import { Merger, canvas, drawIcon, mats, rbox, sphereGeo, tex, xf } from './kit'
import { fm } from './furniture'

const wire = new THREE.MeshPhysicalMaterial({ color: '#b9c8d4', roughness: 0.32, metalness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 })
const wireDark = new THREE.MeshStandardMaterial({ color: '#8d9fad', roughness: 0.4, metalness: 0.4 })
const sleeve = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.88 })
const cuff = new THREE.MeshStandardMaterial({ color: '#eee6d6', roughness: 0.85 })
const apron = new THREE.MeshStandardMaterial({ color: '#548c43', roughness: 0.9 })
const hand = new THREE.MeshPhysicalMaterial({ color: '#fbc29a', roughness: 0.58, sheen: 0.5, sheenColor: new THREE.Color('#ffd9c0'), sheenRoughness: 0.6 })

const rubber = new THREE.MeshStandardMaterial({ color: '#3b3f3d', roughness: 0.8 })
export const CART_FLOOR_OFFSET = 0.62

const rod = new THREE.CylinderGeometry(1, 1, 1, 6)

function bar(m: Merger, a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material) {
  const dir = b.clone().sub(a)
  const len = dir.length()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  m.add(rod, material, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r)))
}

export function buildCart() {
  const g = new THREE.Group()
  g.name = 'First-person wire cart'
  const m = new Merger()
  const bw = 0.82; const tw = 1.0 // half widths bottom/top
  const nearZ = 0.2; const farZ = -1.5
  const by = -0.1; const ty = 0.62

  const corner = (sx: number, near: boolean, top: boolean) => new THREE.Vector3(sx * (top ? tw : bw), top ? ty : by, near ? nearZ : farZ)
  // frame rails
  for (const top of [true, false]) {
    const r = top ? 0.04 : 0.03
    for (const [a, b] of [
      [corner(-1, true, top), corner(1, true, top)],
      [corner(-1, false, top), corner(1, false, top)],
      [corner(-1, true, top), corner(-1, false, top)],
      [corner(1, true, top), corner(1, false, top)],
    ]) bar(m, a, b, r, top ? wire : wireDark)
  }
  for (const sx of [-1, 1]) for (const near of [true, false]) bar(m, corner(sx, near, false), corner(sx, near, true), 0.032, wire)

  // wire grid on the walls
  for (let i = 1; i < 6; i += 1) {
    const t = i / 6
    const x = THREE.MathUtils.lerp(-tw, tw, t); const xb = THREE.MathUtils.lerp(-bw, bw, t)
    for (const near of [true, false]) bar(m, new THREE.Vector3(xb, by, near ? nearZ : farZ), new THREE.Vector3(x, ty, near ? nearZ : farZ), 0.016, wire)
    const z = THREE.MathUtils.lerp(nearZ, farZ, t)
    for (const sx of [-1, 1]) bar(m, new THREE.Vector3(sx * bw, by, z), new THREE.Vector3(sx * tw, ty, z), 0.016, wire)
  }
  for (const h of [0.25, 0.58]) {
    const y = by + (ty - by) * h; const w = THREE.MathUtils.lerp(bw, tw, h)
    for (const near of [true, false]) bar(m, new THREE.Vector3(-w, y, near ? nearZ : farZ), new THREE.Vector3(w, y, near ? nearZ : farZ), 0.014, wire)
    for (const sx of [-1, 1]) bar(m, new THREE.Vector3(sx * w, y, nearZ), new THREE.Vector3(sx * w, y, farZ), 0.014, wire)
  }
  // floor tray grid
  for (let i = 0; i <= 8; i += 1) {
    const x = THREE.MathUtils.lerp(-bw, bw, i / 8)
    bar(m, new THREE.Vector3(x, by, nearZ), new THREE.Vector3(x, by, farZ), 0.014, wireDark)
  }
  for (let i = 0; i <= 6; i += 1) {
    const z = THREE.MathUtils.lerp(nearZ, farZ, i / 6)
    bar(m, new THREE.Vector3(-bw, by, z), new THREE.Vector3(bw, by, z), 0.014, wireDark)
  }
  m.add(rbox(bw * 2, 0.04, nearZ - farZ, 0.015), wireDark, xf([0, by - 0.015, (nearZ + farZ) / 2]))
  g.add(m.build('Cart wire frame', false, false))

  // legs and wheels so the cart rests on the floor
  const wheels = new Merger()
  const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14)
  wheelGeo.rotateZ(Math.PI / 2)
  for (const sx of [-1, 1]) for (const near of [true, false]) {
    const top = corner(sx, near, false)
    const wy = by - 0.38
    bar(wheels, top, new THREE.Vector3(top.x, wy, top.z), 0.03, wireDark)
    wheels.add(wheelGeo, rubber, xf([top.x, wy, top.z]))
  }
  g.add(wheels.build('Cart wheels'))

  // handle bar and posts
  const handleY = ty + 0.2
  const hm = new Merger()
  hm.add(new THREE.CylinderGeometry(0.095, 0.095, 2.35, 18), mats.woodWarm, xf([0, handleY, nearZ + 0.06], [0, 0, Math.PI / 2]))
  for (const sx of [-1, 1]) {
    hm.add(rbox(0.1, 0.12, 0.12, 0.03), wire, xf([sx * 1.18, handleY, nearZ + 0.06]))
    bar(hm, new THREE.Vector3(sx * 1.0, ty, nearZ), new THREE.Vector3(sx * 1.1, handleY, nearZ + 0.06), 0.035, wire)
  }
  g.add(hm.build('Cart handle'))

  // green leaf plate under the handle
  const { c, ctx } = canvas(256, 192)
  ctx.fillStyle = '#8bb84e'; ctx.fillRect(0, 0, 256, 192)
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 4
  ctx.strokeRect(8, 8, 240, 176)
  drawIcon(ctx, 'leaf', 128, 100, 66)
  ctx.globalCompositeOperation = 'source-over'
  const plate = new THREE.Mesh(rbox(1.2, 0.72, 0.05, 0.06), new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.7 }))
  plate.position.set(0, ty - 0.22, nearZ + 0.045)
  plate.rotation.x = 0.03
  g.add(plate)

  // Follow one continuous curve from the grip through the wrist to the elbow.
  const arms = new Merger()
  const S = sphereGeo(18, 12)
  const hy = handleY
  for (const sx of [-1, 1]) {
    const palm = new THREE.Vector3(sx * 0.62, hy + 0.11, nearZ + 0.15)
    arms.add(S, hand, xf([palm.x, palm.y, palm.z], [0, sx * -0.08, 0], [0.185, 0.105, 0.2]))
    for (let i = 0; i < 4; i += 1) {
      const fx = palm.x + (i - 1.5) * 0.082
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(fx, hy + 0.15, nearZ + 0.17),
        new THREE.Vector3(fx, hy + 0.16, nearZ + 0.06),
        new THREE.Vector3(fx, hy + 0.08, nearZ - 0.055),
        new THREE.Vector3(fx, hy - 0.015, nearZ - 0.03),
      ])
      arms.add(new THREE.TubeGeometry(curve, 14, 0.039, 10, false), hand, xf([0, 0, 0]))
      arms.add(S, hand, xf(curve.getPoint(1).toArray(), [0, 0, 0], 0.039))
    }
    arms.add(new THREE.CapsuleGeometry(0.05, 0.105, 6, 12), hand, xf([palm.x - sx * 0.17, hy + 0.04, nearZ + 0.15], [0.5, sx * 0.2, sx * 0.65]))
    const wrist = new THREE.Vector3(sx * 0.65, hy + 0.09, nearZ + 0.43)
    const elbow = new THREE.Vector3(sx * 1.12, hy - 0.48, nearZ + 1.9)
    const forearm = new THREE.CubicBezierCurve3(
      wrist, new THREE.Vector3(sx * 0.69, hy + 0.07, nearZ + 0.8),
      new THREE.Vector3(sx * 0.98, hy - 0.3, nearZ + 1.4), elbow,
    )
    const geometry = new THREE.TubeGeometry(forearm, 24, 1, 20, false)
    const positions = geometry.attributes.position
    for (let ring = 0; ring <= 24; ring++) {
      const centre = forearm.getPointAt(ring / 24)
      const radius = THREE.MathUtils.lerp(0.135, 0.24, ring / 24)
      for (let side = 0; side <= 20; side++) {
        const index = ring * 21 + side
        const point = new THREE.Vector3().fromBufferAttribute(positions, index).sub(centre).multiplyScalar(radius).add(centre)
        positions.setXYZ(index, point.x, point.y, point.z)
      }
    }
    geometry.computeVertexNormals()
    arms.add(geometry, sleeve, xf([0, 0, 0]))
    const tangent = forearm.getTangentAt(0)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent)
    arms.add(new THREE.CylinderGeometry(0.14, 0.135, 0.09, 20), cuff, new THREE.Matrix4().compose(wrist, q, new THREE.Vector3(1, 1, 1)))
    const skinCurve = new THREE.LineCurve3(palm, wrist)
    arms.add(new THREE.TubeGeometry(skinCurve, 8, 0.105, 16, false), hand, xf([0, 0, 0]))
  }
  arms.add(rbox(1.85, 1.85, 0.68, 0.28), sleeve, xf([0, 0.8, nearZ + 2.12]))
  arms.add(rbox(1.45, 1.68, 0.08, 0.12), apron, xf([0, 0.86, nearZ + 1.74]))
  arms.add(rbox(1.32, 0.06, 0.62, 0.025), apron, xf([0, 1.74, nearZ + 2.03]))
  arms.add(rbox(0.65, 0.4, 0.035, 0.06), apron, xf([0, 0.3, nearZ + 1.68]))
  for (const sx of [-1, 1]) arms.add(rbox(0.14, 0.06, 0.45, 0.025), apron, xf([sx * 0.53, 1.74, nearZ + 2.45]))
  g.add(arms.build('Arms and hands', false, false))

  const basket = new THREE.Group()
  basket.name = 'Cart basket contents'
  basket.position.set(0, by + 0.02, (nearZ + farZ) / 2)
  g.add(basket)
  g.userData.basket = basket
  g.userData.bounds = { halfW: bw - 0.12, halfD: (nearZ - farZ) / 2 - 0.12 }
  void fm
  return g
}
