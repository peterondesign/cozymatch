import * as THREE from 'three'
import { Merger, canvas, contactShadow, drawIcon, glowSprite, mats, mulberry, plaque, rbox, rrect, sphereGeo, tex, xf, type IconId } from './kit'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createProduce, type ProduceId } from './produce'

export const fm = {
  green: new THREE.MeshStandardMaterial({ color: '#86b24c', roughness: 0.88 }),
  greenDeep: new THREE.MeshStandardMaterial({ color: '#5e8a35', roughness: 0.9 }),
  greenWall: new THREE.MeshStandardMaterial({ color: '#7fa646', roughness: 0.95 }),
  cream: new THREE.MeshStandardMaterial({ color: '#fbefd0', roughness: 0.75 }),
  creamWarm: new THREE.MeshStandardMaterial({ color: '#f2d9a4', roughness: 0.8 }),
  plaster: new THREE.MeshStandardMaterial({ color: '#e7bd84', roughness: 0.95 }),
  plasterLight: new THREE.MeshStandardMaterial({ color: '#f0cf9a', roughness: 0.95 }),
  skin: new THREE.MeshPhysicalMaterial({ color: '#fbc9a2', roughness: 0.62, sheen: 0.3, sheenColor: new THREE.Color('#ffd9c0') }),
  hair: new THREE.MeshStandardMaterial({ color: '#3a271c', roughness: 0.7 }),
  hairBrown: new THREE.MeshStandardMaterial({ color: '#7a4a2c', roughness: 0.6 }),
  skirt: new THREE.MeshStandardMaterial({ color: '#6b5a42', roughness: 0.9 }),
  cap: new THREE.MeshStandardMaterial({ color: '#c9a56a', roughness: 0.92 }),
  capDark: new THREE.MeshStandardMaterial({ color: '#a98748', roughness: 0.92 }),
  apron: new THREE.MeshStandardMaterial({ color: '#4f8a3c', roughness: 0.85 }),
  shirt: new THREE.MeshStandardMaterial({ color: '#fbf6ea', roughness: 0.85 }),
  eye: new THREE.MeshStandardMaterial({ color: '#241812', roughness: 0.25 }),
  white: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  blush: new THREE.MeshBasicMaterial({ color: '#f29a86', transparent: true, opacity: 0.55, depthWrite: false }),
  mouth: new THREE.MeshStandardMaterial({ color: '#8d2f2a', roughness: 0.5 }),
  terracotta: new THREE.MeshStandardMaterial({ color: '#c97a45', roughness: 0.85 }),
  soil: new THREE.MeshStandardMaterial({ color: '#5a3a24', roughness: 1 }),
  leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }),
  stem: new THREE.MeshStandardMaterial({ color: '#4c8a30', roughness: 0.7 }),
  lanternGlass: new THREE.MeshStandardMaterial({ color: '#ffeab0', emissive: '#ffb94d', emissiveIntensity: 2.2, roughness: 0.4 }),
  metal: new THREE.MeshStandardMaterial({ color: '#4a4036', roughness: 0.45, metalness: 0.5 }),
  screen: new THREE.MeshStandardMaterial({ color: '#34393a', roughness: 0.35 }),
  gold: new THREE.MeshStandardMaterial({ color: '#e9b542', roughness: 0.3, metalness: 0.6 }),
  paperBag: new THREE.MeshStandardMaterial({ color: '#f1dba8', roughness: 0.9 }),
  rope: new THREE.MeshStandardMaterial({ color: '#c79b5f', roughness: 0.9 }),
  glassJar: new THREE.MeshPhysicalMaterial({ color: '#e9efe0', roughness: 0.18, transparent: true, opacity: 0.6, clearcoat: 0.7, depthWrite: false }),
  carton: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
}

const BOX = new THREE.BoxGeometry(1, 1, 1)

/* ---------- stepped display rack (the hero furniture) ---------- */

export interface RackSpec {
  name: string
  tiers: (ProduceId | null)[] // index 0 = lowest, nearest the aisle
  width: number
  itemScale?: number
  lantern?: boolean
  tierDepth?: number
  step?: number
  stackedPlaques?: boolean
}

export const TIER_DEPTH = 1.75
const RIM = 0.52

export function buildRack(spec: RackSpec) {
  const n = spec.tiers.length
  const W = spec.width
  const D = spec.tierDepth ?? TIER_DEPTH
  const STEP = spec.step ?? 0.8
  const FLOOR_Y = (i: number) => 0.42 + i * STEP
  const wood = new Merger()
  const root = new THREE.Group()
  root.name = spec.name
  const zf = (n * D) / 2
  const zc = (i: number) => zf - D / 2 - i * D

  // stepped side panels
  const profile = new THREE.Shape()
  profile.moveTo(zf, 0)
  for (let i = 0; i < n; i += 1) {
    const top = FLOOR_Y(i) + RIM + 0.06
    profile.lineTo(zf - i * D, top)
    profile.lineTo(zf - (i + 1) * D + 0.0, top)
  }
  profile.lineTo(-zf, 0)
  profile.closePath()
  const side = new THREE.ExtrudeGeometry(profile, { depth: 0.16, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2 })
  side.rotateY(-Math.PI / 2)
  for (const sx of [-1, 1]) wood.add(side, mats.woodWarm, xf([sx * (W / 2 - 0.02) + (sx < 0 ? 0.16 : 0.0), 0, 0]))

  wood.add(rbox(W, 0.16, n * D, 0.05), mats.woodDark, xf([0, 0.08, 0]))
  for (let i = 0; i < n; i += 1) {
    wood.add(rbox(W - 0.24, 0.12, D - 0.04, 0.03), mats.wood, xf([0, FLOOR_Y(i) - 0.06, zc(i)]))
    const bottom = i === 0 ? 0.1 : FLOOR_Y(i - 1)
    const top = FLOOR_Y(i) + RIM
    wood.add(rbox(W - 0.26, top - bottom, 0.12, 0.04), mats.woodWarm, xf([0, (top + bottom) / 2, zc(i) + D / 2 - 0.06], [-0.06, 0, 0]))
    // cap rail along the lip
    wood.add(rbox(W - 0.1, 0.09, 0.2, 0.04), mats.woodWarm, xf([0, top + 0.02, zc(i) + D / 2 - 0.06]))
  }
  const backTop = FLOOR_Y(n - 1) + RIM + 0.55
  wood.add(rbox(W - 0.26, backTop - 0.1, 0.12, 0.04), mats.wood, xf([0, backTop / 2 + 0.05, -zf + 0.08]))
  root.add(wood.build(`${spec.name} wood`))

  const bins: THREE.Group[] = []
  spec.tiers.forEach((id, i) => {
    if (!id) return
    const bin = new THREE.Group()
    bin.name = `Bin · ${id}`
    bin.userData.ingredientId = id
    const pile = createProduce(id)
    pile.scale.setScalar((spec.itemScale ?? 1.28) * (id === 'water' || id === 'milk' ? 0.8 : id === 'banana' ? 0.9 : 1))
    pile.position.set(0, FLOOR_Y(i), zc(i) + (D > 1.5 ? -0.18 : 0.04))
    bin.add(pile)
    // global fit: no pile may overflow its tier, whatever the item or rack size
    pile.updateMatrixWorld(true)
    const pb = new THREE.Box3().setFromObject(pile)
    const ps = pb.getSize(new THREE.Vector3())
    const fit = Math.min(1, (D - 0.42) / Math.max(ps.z, 1e-3), (W - 0.55) / Math.max(ps.x, 1e-3))
    pile.scale.multiplyScalar(fit)
    const label = plaque(id as IconId, spec.stackedPlaques ? 1.75 : 2.1, spec.stackedPlaques)
    label.position.set(0, FLOOR_Y(i) + 0.26, zc(i) + D / 2 + 0.03)
    label.rotation.x = -0.28
    bin.add(label)
    bin.userData.pile = pile
    bin.userData.home = pile.position.clone()
    // fixed reference scale so hover bounce and stock depletion can never compound
    pile.userData.baseScale = pile.scale.x
    root.add(bin)
    bin.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(pile).union(new THREE.Box3().setFromObject(label)).expandByScalar(0.1)
    const outline = makeOutline(bounds)
    bin.add(outline)
    bin.userData.outline = outline
    bins.push(bin)
  })

  if (spec.lantern) {
    const lamp = buildPostLantern()
    lamp.position.set(0, backTop + 0.04, -zf + 0.1)
    root.add(lamp)
  }
  return { group: root, bins, depth: n * D, height: backTop }
}

export const outlineMaterial = new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, depthTest: false, depthWrite: false, fog: false })

function makeOutline(box: THREE.Box3) {
  const size = box.getSize(new THREE.Vector3())
  const c = box.getCenter(new THREE.Vector3())
  const t = 0.05
  const parts: THREE.BufferGeometry[] = []
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    parts.push(new THREE.BoxGeometry(size.x + t, t, t).translate(c.x, c.y + a * size.y / 2, c.z + b * size.z / 2))
    parts.push(new THREE.BoxGeometry(t, size.y + t, t).translate(c.x + a * size.x / 2, c.y, c.z + b * size.z / 2))
    parts.push(new THREE.BoxGeometry(t, t, size.z + t).translate(c.x + a * size.x / 2, c.y + b * size.y / 2, c.z))
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, outlineMaterial)
  mesh.name = 'Hover outline'
  mesh.visible = false
  mesh.renderOrder = 20
  mesh.raycast = () => {}
  return mesh
}

export function buildPostLantern() {
  const g = new THREE.Group()
  g.name = 'Post lantern'
  const m = new Merger()
  m.add(rbox(0.34, 0.08, 0.34, 0.03), mats.woodDark, xf([0, 0.04, 0]))
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.add(rbox(0.045, 0.5, 0.045, 0.015), mats.woodDark, xf([x * 0.14, 0.33, z * 0.14]))
  m.add(rbox(0.4, 0.06, 0.4, 0.02), mats.woodDark, xf([0, 0.6, 0]))
  m.add(new THREE.ConeGeometry(0.3, 0.2, 4), mats.woodDark, xf([0, 0.73, 0], [0, Math.PI / 4, 0]))
  m.add(sphereGeo(8, 6), mats.woodDark, xf([0, 0.86, 0], [0, 0, 0], 0.04))
  g.add(m.build('Lantern frame'))
  const glass = new THREE.Mesh(rbox(0.25, 0.46, 0.25, 0.04), fm.lanternGlass)
  glass.position.y = 0.33
  g.add(glass)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(255,196,96,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 }))
  glow.scale.setScalar(1.7); glow.position.y = 0.35
  glow.userData.glowKind = 'lamp'; glow.userData.glowBase = 0.7
  g.add(glow)
  return g
}

export function buildWallLantern() {
  const g = new THREE.Group()
  g.name = 'Wall lantern with banner'
  const m = new Merger()
  // green banner
  const banner = new THREE.Shape()
  banner.moveTo(-0.38, 0); banner.lineTo(0.38, 0); banner.lineTo(0.38, -1.5); banner.lineTo(0, -1.2); banner.lineTo(-0.38, -1.5); banner.closePath()
  m.add(new THREE.ExtrudeGeometry(banner, { depth: 0.04, bevelEnabled: false }), fm.greenDeep, xf([0, 0.1, 0]))
  m.add(rbox(0.5, 0.06, 0.1, 0.02), mats.woodDark, xf([0, 0.12, 0.05]))
  m.add(rbox(0.12, 0.08, 0.5, 0.02), mats.woodDark, xf([0, 0.5, 0.25]))
  m.add(rbox(0.46, 0.06, 0.46, 0.02), mats.woodDark, xf([0, 0.2, 0.52]))
  m.add(rbox(0.46, 0.06, 0.46, 0.02), mats.woodDark, xf([0, 0.78, 0.52]))
  m.add(new THREE.ConeGeometry(0.36, 0.22, 4), mats.woodDark, xf([0, 0.92, 0.52], [0, Math.PI / 4, 0]))
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.add(rbox(0.04, 0.58, 0.04, 0.01), mats.woodDark, xf([x * 0.2, 0.49, 0.52 + z * 0.2]))
  g.add(m.build('Wall lantern frame'))
  const glass = new THREE.Mesh(rbox(0.32, 0.5, 0.32, 0.05), fm.lanternGlass)
  glass.position.set(0, 0.49, 0.52)
  g.add(glass)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(255,200,110,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }))
  glow.scale.setScalar(2.4); glow.position.set(0, 0.5, 0.7)
  glow.userData.glowKind = 'lamp'; glow.userData.glowBase = 0.85
  g.add(glow)
  // banner leaf mark
  const { c, ctx } = canvas(128, 128)
  ctx.clearRect(0, 0, 128, 128)
  drawIcon(ctx, 'leaf', 64, 64, 44)
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true }))
  mark.position.set(0, -0.55, 0.055)
  g.add(mark)
  return g
}

/* ---------- plants ---------- */

function plantLeaf(length: number, width: number, droop: number, hue: number) {
  const geo = new THREE.PlaneGeometry(1, 1, 4, 10)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const c = new THREE.Color()
  for (let i = 0; i < pos.count; i += 1) {
    const u = pos.getX(i)
    const v = pos.getY(i) + 0.5
    const w = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.8)), 0.8) * (1 - v * 0.1)
    const x = u * w * width
    const y = v * length
    const z = -Math.abs(x) * 0.35 - droop * v * v * length * 0.55
    pos.setXYZ(i, x, y, z)
    c.setHSL(hue + v * 0.03 - Math.abs(u) * 0.01, 0.55, 0.3 + v * 0.1 + (Math.abs(u) < 0.08 ? 0.07 : 0))
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

export function buildPlant(scale = 1, seed = 1, leavesCount = 15) {
  const rand = mulberry(seed)
  const g = new THREE.Group()
  g.name = 'Potted leafy plant'
  const m = new Merger()
  const pot = new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.45, 0.7], [0.5, 0.74], [0.5, 0.86], [0.44, 0.88], [0.42, 0.78], [0, 0.78]].map(([r, y]) => new THREE.Vector2(r, y)), 22)
  m.add(pot, fm.terracotta)
  m.add(new THREE.CylinderGeometry(0.41, 0.41, 0.05, 20), fm.soil, xf([0, 0.8, 0]))
  for (let i = 0; i < leavesCount; i += 1) {
    const a = i * 2.4 + rand()
    const tier = i / leavesCount
    const tilt = 0.25 + tier * 0.9 + rand() * 0.2
    const len = 0.9 + rand() * 0.55 + (1 - tier) * 0.3
    const stemLen = 0.35 + rand() * 0.45 + tier * 0.15
    const leafGeom = plantLeaf(len, len * 0.55, 0.5, 0.27 + rand() * 0.035)
    const sx = Math.cos(a) * 0.12; const sz = Math.sin(a) * 0.12
    const dirOut = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
    const stemTop = new THREE.Vector3(sx, 0.85 + stemLen, sz).addScaledVector(dirOut, tilt * stemLen * 0.7)
    const stemGeo = new THREE.CylinderGeometry(0.014, 0.022, stemLen, 5)
    const mid = new THREE.Vector3(sx, 0.85, sz).lerp(stemTop, 0.5)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), stemTop.clone().sub(new THREE.Vector3(sx, 0.85, sz)).normalize())
    m.add(stemGeo, fm.stem, new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1.05, 1)))
    const lq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.2 + tilt * 0.3, -a + Math.PI / 2, 0, 'YXZ'))
    m.add(leafGeom, fm.leaf, new THREE.Matrix4().compose(stemTop, lq, new THREE.Vector3(1, 1, 1)))
  }
  g.add(m.build('Plant'))
  g.scale.setScalar(scale)
  return g
}

/* ---------- clerk ---------- */

export function buildClerk() {
  const g = new THREE.Group()
  g.name = 'Shopkeeper'
  const S = sphereGeo(20, 14)
  const body = new Merger()
  const hairMat = fm.hairBrown
  // lower body hidden by the counter, but present so nothing floats
  body.add(new THREE.CylinderGeometry(0.42, 0.5, 1.1, 16), fm.skirt, xf([0, 0.55, 0]))
  // white collared shirt torso
  body.add(S, fm.shirt, xf([0, 1.5, 0], [0, 0, 0], [0.56, 0.72, 0.4]))
  body.add(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 14), fm.skin, xf([0, 1.98, 0.02]))
  // collar
  for (const sx of [-1, 1]) body.add(rbox(0.22, 0.2, 0.05, 0.03), fm.shirt, xf([sx * 0.13, 1.98, 0.3], [0.25, sx * 0.5, sx * 0.3]))
  // green apron: bib + straps + waist tie
  body.add(rbox(0.66, 0.92, 0.07, 0.12, 3), fm.greenDeep, xf([0, 1.42, 0.37], [-0.08, 0, 0]))
  for (const sx of [-1, 1]) body.add(rbox(0.07, 0.62, 0.05, 0.02), fm.greenDeep, xf([sx * 0.24, 1.88, 0.3], [-0.2, 0, sx * -0.18]))
  body.add(rbox(0.7, 0.07, 0.42, 0.03), fm.greenDeep, xf([0, 1.08, 0.2]))
  body.add(S, fm.greenDeep, xf([0.2, 1.06, 0.45], [0, 0, 0], [0.1, 0.06, 0.06]))
  // head
  body.add(S, fm.skin, xf([0, 2.5, 0.03], [0, 0, 0], [0.5, 0.5, 0.46]))
  for (const sx of [-1, 1]) body.add(S, fm.skin, xf([sx * 0.5, 2.46, 0.0], [0, 0, 0], [0.07, 0.1, 0.05]))
  // hair: cap of brown, side locks, fringe, and a top bun like the brand portrait
  body.add(new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat, xf([0, 2.56, -0.04], [0.12, 0, 0], [0.54, 0.54, 0.5]))
  body.add(S, hairMat, xf([0, 2.5, -0.26], [0, 0, 0], [0.5, 0.52, 0.2]))
  for (const sx of [-1, 1]) {
    body.add(S, hairMat, xf([sx * 0.47, 2.34, 0.04], [0, 0, sx * 0.08], [0.1, 0.34, 0.24]))
    body.add(S, hairMat, xf([sx * 0.2, 2.86, 0.38], [0, 0, sx * -0.9], [0.24, 0.1, 0.1]))
    body.add(S, hairMat, xf([sx * 0.42, 2.7, 0.26], [0, 0, sx * -0.4], [0.14, 0.2, 0.12]))
  }
  body.add(S, hairMat, xf([0, 2.9, 0.4], [0, 0, 0.25], [0.2, 0.09, 0.09]))
  body.add(S, hairMat, xf([0, 3.1, -0.14], [0, 0, 0], [0.26, 0.24, 0.24]))
  body.add(S, hairMat, xf([0.1, 3.22, -0.12], [0, 0, 0], [0.12, 0.1, 0.1]))
  body.add(new THREE.TorusGeometry(0.2, 0.03, 6, 14), fm.greenDeep, xf([0, 2.96, -0.12], [Math.PI / 2, 0, 0]))
  // left arm: rolled sleeve down to a hand resting on the counter top
  const armGeo = new THREE.CapsuleGeometry(0.12, 0.42, 6, 12)
  body.add(armGeo, fm.shirt, xf([-0.6, 1.47, 0.36], [1.1, 0, 0.18]))
  body.add(new THREE.CylinderGeometry(0.135, 0.135, 0.07, 14), fm.shirt, xf([-0.66, 1.3, 0.62], [1.1, 0, 0.18]))
  body.add(new THREE.CapsuleGeometry(0.09, 0.14, 5, 10), fm.skin, xf([-0.66, 1.28, 0.74], [1.1, 0, 0.18]))
  body.add(S, fm.skin, xf([-0.68, 1.26, 0.88], [0, 0, 0], [0.12, 0.06, 0.15]))
  g.add(body.build('Clerk body'))

  // right arm on a shoulder pivot so it can wave
  const arm = new THREE.Group()
  arm.name = 'Clerk right arm'
  arm.position.set(0.6, 1.78, 0.1)
  const am = new Merger()
  am.add(armGeo, fm.shirt, xf([0, -0.3, 0], [0, 0, 0]))
  am.add(new THREE.CylinderGeometry(0.135, 0.135, 0.07, 14), fm.shirt, xf([0, -0.6, 0]))
  am.add(new THREE.CapsuleGeometry(0.085, 0.1, 5, 10), fm.skin, xf([0, -0.72, 0]))
  am.add(S, fm.skin, xf([0, -0.86, 0], [0, 0, 0], [0.12, 0.13, 0.06]))
  am.add(S, fm.skin, xf([-0.1, -0.78, 0.0], [0, 0, 0.7], [0.04, 0.08, 0.04]))
  arm.add(am.build('Clerk arm mesh'))
  arm.rotation.set(0.9, 0, -0.35)
  g.add(arm)
  g.userData.arm = arm
  g.userData.head = body

  // face
  const face = new THREE.Group()
  face.name = 'Clerk face'
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(sphereGeo(14, 10), fm.eye); eye.scale.set(0.07, 0.1, 0.035); eye.position.set(sx * 0.19, 2.52, 0.46)
    const hl = new THREE.Mesh(sphereGeo(8, 6), fm.white); hl.scale.setScalar(0.026); hl.position.set(sx * 0.19 - 0.022, 2.56, 0.49)
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.09, 3, 6), fm.hairBrown); brow.rotation.z = Math.PI / 2 + sx * -0.12; brow.position.set(sx * 0.19, 2.68, 0.45)
    const cheek = new THREE.Mesh(sphereGeo(10, 6), fm.blush); cheek.scale.set(0.1, 0.06, 0.02); cheek.position.set(sx * 0.31, 2.37, 0.43); cheek.rotation.y = sx * 0.5
    face.add(eye, hl, brow, cheek)
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 6, 16, Math.PI), fm.mouth)
  mouth.rotation.z = Math.PI; mouth.position.set(0, 2.34, 0.47)
  face.add(mouth)
  g.add(face)
  g.userData.face = face

  // brand leaf on the apron
  const { c, ctx } = canvas(128, 128)
  drawIcon(ctx, 'leaf', 64, 64, 40)
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true }))
  mark.position.set(0, 1.5, 0.415); mark.rotation.x = -0.08
  g.add(mark)
  return g
}

/* ---------- counter + register ---------- */

export function buildCounter() {
  const g = new THREE.Group()
  g.name = 'Checkout counter'
  const m = new Merger()
  m.add(rbox(6.8, 1.5, 1.5, 0.08, 3), mats.wood, xf([0, 0.85, 0]))
  m.add(rbox(7.2, 0.18, 1.85, 0.08, 3), mats.counterTop, xf([0, 1.68, 0.05]))
  m.add(rbox(6.9, 0.16, 1.6, 0.05, 3), mats.woodDark, xf([0, 0.08, 0.02]))
  for (const sx of [-1, 1]) m.add(rbox(0.22, 1.5, 1.6, 0.05, 3), mats.woodWarm, xf([sx * 3.4, 0.85, 0.02]))
  for (let i = -3; i <= 3; i += 1) m.add(rbox(0.03, 1.3, 0.04, 0.012), mats.woodDark, xf([i * 0.88, 0.85, 0.78]))
  m.add(rbox(6.4, 0.12, 0.06, 0.02), mats.woodWarm, xf([0, 1.5, 0.78]))
  g.add(m.build('Counter wood'))
  const gm = new Merger()
  for (const x of [-2.2, 2.2]) gm.add(rbox(1.6, 0.04, 1.0, 0.02), fm.greenDeep, xf([x, 0.02, 1.7]))
  g.userData.mats = gm.build('Floor mats')

  const dev = new Merger()
  // monitor
  dev.add(rbox(0.9, 0.12, 0.7, 0.05), fm.metal, xf([-2.0, 1.83, 0.0]))
  dev.add(rbox(0.26, 0.28, 0.2, 0.04), fm.metal, xf([-2.0, 1.97, -0.1]))
  dev.add(rbox(1.0, 0.74, 0.12, 0.06), fm.metal, xf([-2.0, 2.45, -0.14], [-0.1, 0, 0]))
  dev.add(rbox(0.86, 0.6, 0.02, 0.03), fm.screen, xf([-2.0, 2.45, -0.07], [-0.1, 0, 0]))
  // bell
  dev.add(new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), fm.gold, xf([-3.0, 1.78, 0.2]))
  dev.add(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 14), fm.gold, xf([-3.0, 1.775, 0.2]))
  dev.add(sphereGeo(8, 6), fm.gold, xf([-3.0, 2.02, 0.2], [0, 0, 0], 0.045))
  // small scale
  dev.add(rbox(0.62, 0.1, 0.46, 0.04), fm.metal, xf([2.1, 1.82, 0.25]))
  dev.add(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 14), fm.metal, xf([2.1, 1.9, 0.25]))
  // writing mat
  dev.add(rbox(1.2, 0.03, 0.62, 0.015), fm.greenDeep, xf([0, 1.79, 0.2]))
  g.add(dev.build('Register devices'))

  // tote bag
  const bag = new THREE.Group()
  bag.add(new THREE.Mesh(rbox(0.9, 1.1, 0.4, 0.06), fm.paperBag))
  const { c, ctx } = canvas(128, 128)
  drawIcon(ctx, 'leaf', 64, 64, 42)
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true }))
  mark.position.set(0, -0.05, 0.205)
  bag.add(mark)
  for (const s of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 16, Math.PI), fm.rope)
    handle.position.set(0, 0.55, s * 0.11); handle.rotation.x = 0
    bag.add(handle)
  }
  bag.position.set(2.7, 2.35, 0.05); bag.rotation.y = -0.12
  bag.children.forEach(ch => { ch.castShadow = true })
  g.add(bag)
  return g
}

/* ---------- back shelves with jars and cartons ---------- */

export function buildBackShelf(seed = 1) {
  const rand = mulberry(seed)
  const g = new THREE.Group()
  g.name = 'Back shelf unit'
  const w = new Merger()
  const items = new Merger()
  const W = 2.6; const H = 4.8
  w.add(rbox(W, H, 0.12, 0.03), mats.woodDark, xf([0, H / 2, -0.28]))
  for (const sx of [-1, 1]) w.add(rbox(0.14, H, 0.74, 0.04), mats.woodWarm, xf([sx * (W / 2 - 0.02), H / 2, 0.05]))
  w.add(rbox(W + 0.14, 0.14, 0.78, 0.04), mats.woodWarm, xf([0, H, 0.05]))
  const ys = [0.75, 1.75, 2.75, 3.75]
  const jarGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.36, 12)
  const lidGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.07, 12)
  const lidColors = ['#e9c88f', '#9fbf5b', '#d98a50']
  for (const y of ys) {
    w.add(rbox(W - 0.2, 0.1, 0.72, 0.03), mats.woodWarm, xf([0, y - 0.05, 0.05]))
    let x = -W / 2 + 0.4
    while (x < W / 2 - 0.3) {
      const kind = Math.floor(rand() * 3)
      if (kind === 0) {
        const h = 0.4 + rand() * 0.16
        const tint = new THREE.Color().setHSL(0.1 + rand() * 0.25, 0.32, 0.72)
        items.add(rbox(0.4, h, 0.3, 0.04), fm.carton, xf([x, y + h / 2, 0.1]), tint)
        items.add(rbox(0.28, 0.12, 0.02, 0.01), fm.carton, xf([x, y + h * 0.55, 0.26]), '#fff6dc')
        x += 0.5
      } else if (kind === 1) {
        items.add(jarGeo, fm.glassJar, xf([x, y + 0.18, 0.12]))
        items.add(lidGeo, fm.carton, xf([x, y + 0.4, 0.12]), lidColors[Math.floor(rand() * 3)])
        items.add(rbox(0.24, 0.16, 0.02, 0.01), fm.carton, xf([x, y + 0.18, 0.28]), ['#8fbf5d', '#f6e1b0', '#e48a4a'][Math.floor(rand() * 3)])
        x += 0.38
      } else {
        items.add(rbox(0.34, 0.3, 0.3, 0.06), fm.carton, xf([x, y + 0.15, 0.1]), '#e9e2cb')
        items.add(rbox(0.26, 0.1, 0.02, 0.01), fm.carton, xf([x, y + 0.2, 0.26]), '#6aa04a')
        x += 0.42
      }
    }
  }
  g.add(w.build('Back shelf wood'))
  g.add(items.build('Shelf stock'))
  return g
}

/* ---------- windows, awnings ---------- */

function windowTexture() {
  const { c, ctx } = canvas(256, 384)
  const g = ctx.createLinearGradient(0, 0, 0, 384)
  g.addColorStop(0, '#fffbe8'); g.addColorStop(0.55, '#fff0c8'); g.addColorStop(1, '#ffe2a0')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 384)
  const rand = mulberry(4)
  for (let i = 0; i < 40; i += 1) {
    ctx.fillStyle = `rgba(150,190,90,${0.05 + rand() * 0.1})`
    ctx.beginPath(); ctx.ellipse(rand() * 256, 220 + rand() * 170, 30 + rand() * 40, 14 + rand() * 20, 0, 0, 6.3); ctx.fill()
  }
  return tex(c)
}

let paneMaterial: THREE.MeshBasicMaterial | null = null
export function getPaneMaterial() {
  paneMaterial ??= new THREE.MeshBasicMaterial({ map: windowTexture(), color: '#ffe9bb' })
  return paneMaterial
}

export function buildWindow(width = 3.0, height = 3.6) {
  const g = new THREE.Group()
  g.name = 'Shoji window'
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), getPaneMaterial())
  g.add(pane)
  const m = new Merger()
  const frame = new THREE.MeshStandardMaterial({ color: '#fbf3df', roughness: 0.6 })
  const t = 0.12
  m.add(rbox(width + 0.3, t, 0.16, 0.03), frame, xf([0, height / 2 + 0.06, 0.05]))
  m.add(rbox(width + 0.3, t, 0.16, 0.03), frame, xf([0, -height / 2 - 0.06, 0.05]))
  for (const sx of [-1, 1]) m.add(rbox(t, height + 0.24, 0.16, 0.03), frame, xf([sx * (width / 2 + 0.09), 0, 0.05]))
  for (let i = 1; i < 3; i += 1) m.add(rbox(0.07, height, 0.1, 0.02), frame, xf([-width / 2 + (i * width) / 3, 0, 0.05]))
  for (let i = 1; i < 4; i += 1) m.add(rbox(width, 0.07, 0.1, 0.02), frame, xf([0, -height / 2 + (i * height) / 4, 0.05]))
  m.add(rbox(width + 0.6, 0.1, 0.4, 0.03), mats.woodWarm, xf([0, -height / 2 - 0.2, 0.18]))
  g.add(m.build('Window frame', true, false))
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(255,222,150,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.3 }))
  glow.scale.set(width * 2.1, height * 1.7, 1); glow.position.z = 0.5
  glow.userData.glowKind = 'window'; glow.userData.glowBase = 0.3
  g.add(glow)
  return g
}

function awningTexture() {
  const { c, ctx } = canvas(128, 128)
  ctx.fillStyle = '#86b44a'; ctx.fillRect(0, 0, 128, 128)
  ctx.fillStyle = 'rgba(255,255,255,0.1)'
  for (let i = 0; i < 4; i += 1) ctx.fillRect(i * 32 + 8, 0, 16, 128)
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, 'rgba(40,70,20,0.25)'); g.addColorStop(0.7, 'rgba(0,0,0,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128)
  return tex(c, true, [1, 1])
}

export function buildAwning(length: number, depth = 2.2) {
  const g = new THREE.Group()
  g.name = 'Green scalloped awning'
  const n = Math.round(length / 0.85)
  const sw = length / n
  const shape = new THREE.Shape()
  shape.moveTo(0, 0); shape.lineTo(length, 0); shape.lineTo(length, -depth)
  for (let i = n - 1; i >= 0; i -= 1) shape.absarc(i * sw + sw / 2, -depth, sw / 2, 0, Math.PI, true)
  shape.lineTo(0, 0)
  const map = awningTexture()
  map.repeat.set(1 / (sw * 1.0), 0.6)
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide })
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 })
  const mesh = new THREE.Mesh(geo, material)
  mesh.castShadow = true
  g.add(mesh)
  const rail = new THREE.Mesh(rbox(length + 0.1, 0.12, 0.14, 0.04), mats.woodDark)
  rail.position.set(length / 2, 0.02, 0.0)
  g.add(rail)
  return g
}

export function buildLeafLogoSign() {
  const { c, ctx } = canvas(768, 512)
  ctx.clearRect(0, 0, 768, 512)
  ctx.save(); ctx.translate(384, 270)
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  const leafPath = (len: number, wid: number) => {
    ctx.beginPath(); ctx.moveTo(0, 0)
    ctx.bezierCurveTo(wid, -len * 0.2, wid * 0.9, -len * 0.8, 0, -len)
    ctx.bezierCurveTo(-wid * 0.9, -len * 0.8, -wid, -len * 0.2, 0, 0)
  }
  const draw = (rot: number, len: number, wid: number, ox: number, oy: number) => {
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(rot)
    leafPath(len, wid)
    const g = ctx.createLinearGradient(0, 0, 0, -len)
    g.addColorStop(0, 'rgba(235,255,200,0.35)'); g.addColorStop(1, 'rgba(255,255,235,0.1)')
    ctx.fillStyle = g; ctx.fill()
    ctx.shadowColor = 'rgba(235,255,190,1)'; ctx.shadowBlur = 40
    ctx.strokeStyle = '#fbfff0'; ctx.lineWidth = 15; ctx.stroke()
    ctx.shadowBlur = 14; ctx.lineWidth = 9
    ctx.beginPath(); ctx.moveTo(0, -len * 0.05); ctx.lineTo(0, -len * 0.92); ctx.stroke()
    for (let i = 1; i <= 4; i += 1) {
      const y = -len * (0.15 + i * 0.17)
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(wid * 0.5, y - len * 0.14); ctx.moveTo(0, y); ctx.lineTo(-wid * 0.5, y - len * 0.14); ctx.stroke()
    }
    ctx.restore()
  }
  draw(-0.55, 330, 130, -60, 70)
  draw(0.62, 250, 100, 60, 90)
  ctx.shadowColor = 'rgba(235,255,190,1)'; ctx.shadowBlur = 30
  ctx.strokeStyle = '#fbfff0'; ctx.lineWidth = 14
  ctx.beginPath(); ctx.moveTo(-110, 150); ctx.quadraticCurveTo(-40, 130, 10, 80); ctx.stroke()
  ctx.restore()
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.2), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false }))
  sign.name = 'Leaf logo sign'
  return sign
}

export { contactShadow, rrect }
