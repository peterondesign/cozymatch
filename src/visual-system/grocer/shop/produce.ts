import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Merger, canvas, tex, curvedDecal, decalTexture, drawIcon, mulberry, noiseTexture, sphereGeo, xf, type IconId } from './kit'

export type ProduceId = Exclude<IconId, 'leaf'>

const noise = noiseTexture(5)

function melonTexture() {
  const rand = mulberry(12)
  const { c, ctx } = canvas(512, 256)
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#6fb352'); g.addColorStop(0.5, '#8fcf6a'); g.addColorStop(1, '#6fb352')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 14; i += 1) {
    const x = (i / 14) * 512 + rand() * 12
    const w = 14 + rand() * 12
    ctx.fillStyle = 'rgba(38,112,48,0.9)'
    ctx.beginPath(); ctx.moveTo(x, 0)
    for (let y = 0; y <= 256; y += 16) ctx.lineTo(x + Math.sin(y * 0.07 + i) * 9 + (y < 128 ? y : 256 - y) * 0.06, y)
    for (let y = 256; y >= 0; y -= 16) ctx.lineTo(x + w + Math.sin(y * 0.08 + i * 2) * 11, y)
    ctx.closePath(); ctx.fill()
  }
  ctx.strokeStyle = 'rgba(30,90,40,0.25)'
  for (let i = 0; i < 120; i += 1) { ctx.lineWidth = 1; ctx.beginPath(); const x = rand() * 512; ctx.moveTo(x, rand() * 256); ctx.lineTo(x + rand() * 8, rand() * 256); ctx.stroke() }
  const t = tex(c, true); t.wrapS = THREE.RepeatWrapping
  return t
}
const melonMat = new THREE.MeshPhysicalMaterial({ map: melonTexture(), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color('#d8f5b0') })

export const pm = {
  fruit: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffe0c8'), clearcoat: 0.18, clearcoatRoughness: 0.45 }),
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
  leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }),
  powder: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, bumpMap: noise, bumpScale: 1.4 }),
  glassCream: new THREE.MeshPhysicalMaterial({ color: '#fbf3e2', roughness: 0.28, clearcoat: 0.55, clearcoatRoughness: 0.25 }),
  waterGlass: new THREE.MeshPhysicalMaterial({ color: '#cfeaf5', roughness: 0.12, transparent: true, opacity: 0.58, clearcoat: 0.8, clearcoatRoughness: 0.1, depthWrite: false }),
  waterFill: new THREE.MeshStandardMaterial({ color: '#9fd5ea', roughness: 0.2, transparent: true, opacity: 0.5, depthWrite: false }),
  amber: new THREE.MeshPhysicalMaterial({ color: '#f2a82a', roughness: 0.16, transparent: true, opacity: 0.88, clearcoat: 0.9, clearcoatRoughness: 0.08, emissive: '#e98a12', emissiveIntensity: 0.28 }),
  gold: new THREE.MeshStandardMaterial({ color: '#e8b43b', roughness: 0.38, metalness: 0.45 }),
  capWhite: new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.55 }),
  capBlue: new THREE.MeshStandardMaterial({ color: '#6ab9e6', roughness: 0.45 }),
  ice: new THREE.MeshPhysicalMaterial({ color: '#a9d6ee', roughness: 0.14, transparent: true, opacity: 0.8, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#7db6d6', emissiveIntensity: 0.1, depthWrite: false }),
  sugar: new THREE.MeshPhysicalMaterial({ color: '#fffdf6', roughness: 0.62, sheen: 0.6, sheenColor: new THREE.Color('#cfe4ff'), bumpMap: noise, bumpScale: 0.6 }),
  ceramicGreen: new THREE.MeshPhysicalMaterial({ color: '#b2c35e', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
  ceramicCream: new THREE.MeshPhysicalMaterial({ color: '#f5e8c4', roughness: 0.4, clearcoat: 0.45 }),
  bowlWood: new THREE.MeshPhysicalMaterial({ color: '#b87a3f', roughness: 0.55, clearcoat: 0.22, side: THREE.DoubleSide }),
  black: new THREE.MeshStandardMaterial({ color: '#2d211c', roughness: 0.4 }),
  seed: new THREE.MeshStandardMaterial({ color: '#ffd66e', roughness: 0.8 }),
  rindDark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
}

const SPH = sphereGeo(12, 9)
const SPH_LO = sphereGeo(5, 4)
const SPH_HI = sphereGeo(22, 16)

function lathe(points: [number, number][], seg = 18) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg)
}

function colorize(geo: THREE.BufferGeometry, fn: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color) {
  const pos = geo.attributes.position
  if (!geo.attributes.normal) geo.computeVertexNormals()
  const nor = geo.attributes.normal
  const arr = new Float32Array(pos.count * 3)
  const p = new THREE.Vector3(); const n = new THREE.Vector3()
  for (let i = 0; i < pos.count; i += 1) {
    p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i)
    const c = fn(p, n)
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return geo
}

const col = (hex: string) => new THREE.Color(hex)
const mix = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, Math.min(1, Math.max(0, t)))

function leafGeo(length: number, width: number, curl = 0.35, base = '#4d9433', tip = '#8dc43f') {
  const geo = new THREE.PlaneGeometry(1, 1, 4, 8)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    const u = pos.getX(i)
    const v = pos.getY(i) + 0.5
    const w = Math.sin(Math.PI * Math.pow(v, 0.72)) * (1 - 0.15 * v)
    const x = u * w * width
    const y = v * length
    const z = -Math.abs(x) * 0.28 - curl * v * v * length * 0.6
    pos.setXYZ(i, x, y, z)
  }
  geo.computeVertexNormals()
  return colorize(geo, p => mix(col(base), col(tip), p.y / length + Math.abs(p.x) * 0.2))
}

function crown(m: Merger, at: THREE.Vector3, up: THREE.Vector3, size: number, leaves = 5) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up)
  for (let i = 0; i < leaves; i += 1) {
    const a = (i / leaves) * Math.PI * 2
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(1.0, a, 0, 'YXZ')),
      new THREE.Vector3(1, 1, 1),
    )
    const world = new THREE.Matrix4().compose(at, q, new THREE.Vector3(size, size, size)).multiply(local)
    m.add(leafGeo(0.5, 0.34, 0.25, '#3f8a2c', '#79b83a'), pm.leaf, world)
  }
}

function dome(rand: () => number, count: number, rx: number, rz: number, h: number, jitter = 0.3) {
  const out: THREE.Vector3[] = []
  for (let i = 0; i < count; i += 1) {
    const t = Math.sqrt((i + 0.5) / count)
    const a = i * 2.39996
    const x = Math.cos(a) * t * rx + (rand() - 0.5) * jitter * 0.3
    const z = Math.sin(a) * t * rz + (rand() - 0.5) * jitter * 0.3
    out.push(new THREE.Vector3(x, h * (1 - t * t * 0.85) + (rand() - 0.5) * 0.06, z))
  }
  return out
}

/* ---------- strawberries ---------- */
const strawberryGeo = (() => {
  const g = lathe([[0, -0.5], [0.12, -0.47], [0.26, -0.38], [0.38, -0.22], [0.46, -0.02], [0.49, 0.16], [0.44, 0.34], [0.3, 0.45], [0.08, 0.48], [0, 0.46]], 14)
  return colorize(g, p => mix(col('#b8101b'), col('#df2a2a'), (p.y + 0.5) * 0.9))
})()

/** Single-piece layout: one item at the origin instead of a packed bin. */
const solo = (pts: THREE.Vector3[], single: boolean) => (single ? [new THREE.Vector3(0, 0.12, 0)] : pts)

function strawberries(m: Merger, single = false) {
  const rand = mulberry(21)
  const seedGeo = SPH_LO
  for (const [i, p] of solo(dome(rand, 22, 1.0, 0.45, 0.46), single).entries()) {
    const s = 0.33 + rand() * 0.07
    const tilt = new THREE.Euler((rand() - 0.5) * 1.8 + (p.z > 0 ? 0.6 : -0.1), rand() * 6.28, (rand() - 0.5) * 1.8, 'YXZ')
    const q = new THREE.Quaternion().setFromEuler(tilt)
    const matrix = new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s * 1.05, s))
    m.add(strawberryGeo, pm.fruit, matrix, mix(col('#ffffff'), col('#ffc0c0'), rand() * 0.2))
    for (let k = 0; k < 9; k += 1) {
      const a = k * 2.4; const y = -0.32 + ((k * 0.19) % 1) * 0.66
      const r = 0.47 * Math.sqrt(Math.max(0, 1 - Math.pow(y / 0.5, 2))) + 0.01
      const sp = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).applyMatrix4(matrix)
      m.add(seedGeo, pm.seed, xf([sp.x, sp.y, sp.z], [0, 0, 0], [0.011, 0.015, 0.011]))
    }
    const top = new THREE.Vector3(0, 0.47, 0).applyMatrix4(matrix)
    crown(m, top, new THREE.Vector3(0, 1, 0).applyQuaternion(q), s * 0.62)
    void i
  }
}

/* ---------- blueberries ---------- */
function blueberries(m: Merger, single = false) {
  const rand = mulberry(33)
  const crownGeo = new THREE.CircleGeometry(1, 5)
  for (const p of solo(dome(rand, 44, 1.05, 0.5, 0.36), single)) {
    const r = 0.12 + rand() * 0.025
    const base = mix(col('#26418f'), col('#4560ad'), rand() * 0.6)
    const geo = colorize(SPH.clone(), (pos, n) => mix(base, col('#8ea2d6'), Math.max(0, n.y) * 0.15))
    m.add(geo, pm.fruit, xf([p.x, p.y + 0.06, p.z], [0, 0, 0], r))
    const a = rand() * 6.28
    const normal = new THREE.Vector3(Math.cos(a) * 0.45, 0.85, Math.sin(a) * 0.45).normalize()
    const cq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
    const cm = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y + 0.06, p.z).addScaledVector(normal, r * 0.96), cq, new THREE.Vector3(r * 0.33, r * 0.33, r * 0.33))
    m.add(colorize(crownGeo.clone(), () => col('#243479')), pm.matte, cm)
  }
}

/* ---------- bananas ---------- */
function bananaGeo(len: number, bend: number) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(len * 0.33, 0.03 * bend, 0.1 * bend), new THREE.Vector3(len * 0.66, 0.1 * bend, 0.12 * bend), new THREE.Vector3(len * 0.95, 0.24 * bend, 0.03 * bend),
  ])
  const steps = 16; const radial = 5
  const frames = curve.computeFrenetFrames(steps, false)
  const pos: number[] = []; const colors: number[] = []; const idx: number[] = []
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const c = curve.getPoint(t)
    const r = 0.1 * Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * t)), 0.55) + 0.014
    const color = t < 0.06 ? col('#8f7a35') : t > 0.965 ? col('#5d3f1f') : mix(col('#f2b90f'), col('#ffd52a'), Math.sin(t * Math.PI))
    for (let j = 0; j < radial; j += 1) {
      const a = (j / radial) * Math.PI * 2
      const n = frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a))
      const edge = 1 + 0.16 * Math.cos(a * radial)
      pos.push(c.x + n.x * r * edge, c.y + n.y * r * edge, c.z + n.z * r * edge)
      colors.push(color.r, color.g, color.b)
    }
  }
  for (let i = 0; i < steps; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const a = i * radial + j; const b = i * radial + (j + 1) % radial
      idx.push(a, b, a + radial, b, b + radial, a + radial)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function bananas(m: Merger, single = false) {
  const rand = mulberry(44)
  const bunch = (cx: number, cz: number, rot: number, lift: number) => {
    for (let i = 0; i < (single ? 1 : 6); i += 1) {
      const g = bananaGeo(0.9 + rand() * 0.15, 1.2 + rand() * 0.6)
      const fan = (i - 2.5) * 0.16
      m.add(g, pm.fruit, xf([cx, 0.12 + lift * 0.5 + (i % 2) * 0.06, cz + (i - 2.5) * 0.045], [0, rot + fan, 0.05 + (i % 3) * 0.07], 1))
    }
    m.add(SPH, pm.matte, xf([cx, 0.2 + lift, cz], [0, 0, 0], [0.075, 0.075, 0.075]), '#6d5527')
  }
  if (single) {
    bunch(0, 0, 0, 0)
    return
  }
  bunch(-1.0, 0.2, 0.05, 0)
  bunch(-0.9, -0.15, -0.1, 0.12)
  bunch(-0.5, 0.35, 0.12, 0.05)
  bunch(-0.4, -0.2, -0.05, 0.2)
}

/* ---------- mangoes ---------- */
function mangoes(m: Merger, single = false) {
  const rand = mulberry(55)
  const blush = new THREE.Vector3(0.5, 0.4, 0.7).normalize()
  for (const p of solo(dome(rand, 7, 0.95, 0.4, 0.38), single)) {
    const geo = colorize(SPH_HI.clone(), (pos, n) => {
      const blushAmount = single
        ? Math.max(0, n.dot(blush)) * 1.45
        : Math.max(0, n.dot(blush)) * 1.1 - 0.1
      return mix(col(single ? '#f7c21b' : '#f6b01c'), col(single ? '#df5922' : '#ec6a20'), blushAmount)
    })
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i += 1) pos.setX(i, pos.getX(i) + 0.14 * pos.getY(i) * pos.getY(i) - 0.04)
    geo.computeVertexNormals()
    const s = 0.27 + rand() * 0.05
    const e = new THREE.Euler(rand() * 0.9, rand() * 6.28, (rand() - 0.5) * 1.1, 'YXZ')
    m.add(geo, pm.fruit, new THREE.Matrix4().compose(p.clone().setY(p.y + 0.1), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s * 1.15, s * 0.95, s * 0.95)))
  }
  if (single) return
  m.add(leafGeo(0.55, 0.22, 0.3), pm.leaf, xf([0.1, 0.58, 0.05], [0.9, 0.6, 0], 1))
  m.add(leafGeo(0.5, 0.2, 0.3), pm.leaf, xf([0.18, 0.5, 0.08], [0.8, -0.8, 0.3], 1))
}

/* ---------- peaches ---------- */
function peaches(m: Merger, single = false) {
  const rand = mulberry(66)
  for (const p of solo(dome(rand, 8, 0.95, 0.42, 0.36), single)) {
    const geo = colorize(SPH_HI.clone(), (pos, n) => {
      const t = Math.max(0, n.x * 0.6 + n.y * 0.25 + n.z * 0.35)
      return mix(col(single ? '#ffc98a' : '#f9b47c'), col(single ? '#df5b4e' : '#ea6a5c'), t * (single ? 1.45 : 1.2) + Math.sin(pos.y * 3) * 0.05)
    })
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i); const y = pos.getY(i)
      const cleft = Math.exp(-(x * x) / 0.02) * Math.max(0, y + 0.1) * 0.13
      pos.setZ(i, pos.getZ(i) * (1 - cleft))
    }
    geo.computeVertexNormals()
    const s = 0.28 + rand() * 0.04
    const e = new THREE.Euler(rand() * 0.8, rand() * 6.28, (rand() - 0.5) * 0.9, 'YXZ')
    const matrix = new THREE.Matrix4().compose(p.clone().setY(p.y + 0.1), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s, s * 0.93, s))
    m.add(geo, pm.fruit, matrix)
  }
  if (single) return
  m.add(leafGeo(0.45, 0.2, 0.3), pm.leaf, xf([0.4, 0.5, 0.15], [0.9, 0.4, 0], 1))
  m.add(leafGeo(0.4, 0.18, 0.3), pm.leaf, xf([-0.3, 0.46, 0.1], [0.8, -1.2, 0], 1))
}

/* ---------- watermelon ---------- */
function watermelons(m: Merger, single = false) {
  if (single) {
    const whole = new THREE.SphereGeometry(1, 28, 20)
    m.add(whole, melonMat, xf([0, 0.12, 0], [0.1, 0.5, 0.1], [0.32, 0.29, 0.32]))
    return
  }
  const whole = new THREE.SphereGeometry(1, 28, 20)
  m.add(whole, melonMat, xf([0.62, 0.42, -0.1], [0.1, 0.5, 0.1], [0.46, 0.42, 0.42]))
  m.add(whole, melonMat, xf([-0.5, 0.28, -0.4], [0, 1.2, 0], [0.3, 0.26, 0.26]))
  // cut half, flat face tilted up toward the viewer
  const half = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)
  half.rotateX(Math.PI)
  const baseM = xf([-0.66, 0.36, 0.3], [0.55, -0.3, 0.05], 0.4)
  m.add(half, melonMat, baseM)
  const disc = (r: number, color: string, y: number) => {
    const g = new THREE.CircleGeometry(r, 32); g.rotateX(-Math.PI / 2)
    m.add(g, pm.rindDark, baseM.clone().multiply(xf([0, y, 0])), color)
  }
  disc(1.0, '#5aa24b', 0.002); disc(0.93, '#f4f0cf', 0.006); disc(0.84, '#ee4a48', 0.01)
  for (let i = 0; i < 14; i += 1) {
    const a = i * 0.9; const r = 0.2 + (i % 3) * 0.2
    m.add(SPH_LO, pm.black, baseM.clone().multiply(xf([Math.cos(a) * r, 0.016, Math.sin(a) * r], [0, -a, 0], [0.04, 0.012, 0.065])))
  }
  // wedge slice standing on its rind
  const half2 = (r: number) => { const s = new THREE.Shape(); s.moveTo(-r, 0); s.absarc(0, 0, r, Math.PI, Math.PI * 2, false); s.closePath(); return s }
  const wm = xf([0.12, 0.34, 0.52], [-0.45, 0.2, 0.05], 0.95)
  const layer = (r: number, depth: number, color: string, z: number) => {
    const geo = new THREE.ExtrudeGeometry(half2(r), { depth, bevelEnabled: false, curveSegments: 16 })
    geo.translate(0, 0, -depth / 2 + z)
    m.add(geo, pm.rindDark, wm, color)
  }
  layer(0.5, 0.13, '#4ea24a', 0)
  layer(0.46, 0.14, '#f4f0cf', 0)
  layer(0.41, 0.15, '#ee4a48', 0)
  for (let i = 0; i < 5; i += 1) m.add(SPH_LO, pm.black, wm.clone().multiply(xf([-0.24 + i * 0.12, -0.1 - (i % 2) * 0.08, 0.08], [0, 0, 0.2], [0.025, 0.045, 0.012])))
}

/* ---------- bottles ---------- */
function cowDecal() {
  return decalTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#fffaf0'
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 100, 90, 0, 0, 6.3); ctx.fill()
    ctx.fillStyle = '#35302d'
    ctx.beginPath(); ctx.ellipse(w / 2 - 55, h / 2 - 40, 38, 32, 0.4, 0, 6.3); ctx.fill()
    ctx.beginPath(); ctx.ellipse(w / 2 + 62, h / 2 - 30, 30, 36, -0.2, 0, 6.3); ctx.fill()
    ctx.fillStyle = '#f6a9a0'
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2 + 40, 52, 34, 0, 0, 6.3); ctx.fill()
    ctx.fillStyle = '#35302d'
    ctx.beginPath(); ctx.ellipse(w / 2 - 20, h / 2 + 40, 8, 11, 0, 0, 6.3); ctx.ellipse(w / 2 + 20, h / 2 + 40, 8, 11, 0, 0, 6.3); ctx.fill()
    ctx.beginPath(); ctx.arc(w / 2 - 28, h / 2 - 5, 9, 0, 6.3); ctx.arc(w / 2 + 28, h / 2 - 5, 9, 0, 6.3); ctx.fill()
  })
}

function milk(m: Merger, group: THREE.Group) {
  const body = lathe([[0, 0], [0.19, 0], [0.205, 0.04], [0.205, 0.6], [0.19, 0.7], [0.12, 0.8], [0.085, 0.9], [0.088, 1.0], [0.1, 1.03], [0.07, 1.03], [0, 1.03]], 20)
  const capGeo = new THREE.CylinderGeometry(0.098, 0.098, 0.1, 16)
  const decal = curvedDecal(cowDecal(), 0.208, 0.3, 1.1)
  for (const [i, x] of [-0.5, 0, 0.5].entries()) {
    const z = i === 1 ? 0.12 : 0
    const tilt: [number, number, number] = [0, 0, (i - 1) * 0.035]
    m.add(body, pm.glassCream, xf([x, 0, z], tilt, 1))
    m.add(capGeo, pm.capWhite, xf([x, 1.06, z], tilt, 1))
    const d = new THREE.Mesh(decal.geo, decal.mat)
    d.position.set(x, 0.3, z); d.rotation.z = tilt[2]
    group.add(d)
  }
}

function water(m: Merger) {
  const prof: [number, number][] = [[0, 0], [0.12, 0], [0.16, 0.05]]
  for (let i = 0; i < 4; i += 1) { prof.push([0.172, 0.1 + i * 0.05], [0.152, 0.125 + i * 0.05]) }
  prof.push([0.172, 0.3], [0.172, 0.62], [0.15, 0.74], [0.095, 0.82], [0.08, 0.9], [0.08, 0.93], [0, 0.93])
  const body = lathe(prof, 18)
  const fill = lathe([[0, 0.02], [0.145, 0.02], [0.16, 0.3], [0.16, 0.5], [0, 0.5]], 14)
  const cap = new THREE.CylinderGeometry(0.088, 0.088, 0.1, 14)
  const ring = new THREE.TorusGeometry(0.082, 0.012, 6, 14); ring.rotateX(Math.PI / 2)
  const band = new THREE.CylinderGeometry(0.176, 0.176, 0.2, 18, 1, true)
  const positions: [number, number, number][] = [[-0.62, 0, 0.18], [-0.2, 0, 0.18], [0.22, 0, 0.18], [0.64, 0, 0.18], [-0.4, 0.04, -0.2], [0, 0.04, -0.22], [0.42, 0.04, -0.2]]
  for (const p of positions) {
    m.add(body, pm.waterGlass, xf(p, [0, 0, 0], 1))
    m.add(fill, pm.waterFill, xf(p, [0, 0, 0], 1))
    m.add(cap, pm.capBlue, xf([p[0], p[1] + 0.98, p[2]], [0, 0, 0], 1))
    m.add(ring, pm.capBlue, xf([p[0], p[1] + 0.92, p[2]], [0, 0, 0], 1))
    m.add(band, pm.capWhite, xf([p[0], p[1] + 0.42, p[2]], [0, 0, 0], 1))
  }
}

function honeyDecal() {
  return decalTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#fff1c4'
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 108, 108, 0, 0, 6.3); ctx.fill()
    ctx.strokeStyle = '#e6a63a'; ctx.lineWidth = 6; ctx.stroke()
    drawIcon(ctx, 'honey', w / 2, h / 2, 64)
  })
}

function honey(m: Merger, group: THREE.Group) {
  const jar = lathe([[0, 0], [0.26, 0], [0.31, 0.06], [0.32, 0.2], [0.31, 0.46], [0.27, 0.54], [0.24, 0.58], [0.24, 0.62], [0, 0.62]], 22)
  const core = lathe([[0, 0.03], [0.255, 0.03], [0.295, 0.08], [0.305, 0.2], [0.295, 0.45], [0.24, 0.55], [0, 0.55]], 18)
  const lid = new THREE.CylinderGeometry(0.265, 0.27, 0.12, 22)
  const rim = new THREE.TorusGeometry(0.265, 0.018, 6, 22); rim.rotateX(Math.PI / 2)
  const decal = curvedDecal(honeyDecal(), 0.322, 0.34, 1.35)
  for (const [i, p] of ([[-0.62, 0, 0.0], [0.05, 0, 0.18], [0.72, 0, 0.0]] as [number, number, number][]).entries()) {
    m.add(jar, pm.amber, xf(p, [0, 0, (i - 1) * 0.03], 1))
    m.add(lid, pm.gold, xf([p[0], 0.67, p[2]], [0, 0, (i - 1) * 0.03], 1))
    m.add(rim, pm.gold, xf([p[0], 0.61, p[2]], [0, 0, 0], 1))
    const d = new THREE.Mesh(decal.geo, decal.mat)
    d.position.set(p[0], 0.31, p[2])
    group.add(d)
  }
}

/* ---------- bowls ---------- */
function woodBowl(m: Merger, r: number, h: number, mat: THREE.Material) {
  const profile: [number, number][] = [[0, 0.01], [r * 0.42, 0], [r * 0.8, h * 0.28], [r * 0.97, h * 0.75], [r, h], [r * 0.92, h], [r * 0.88, h * 0.78], [r * 0.7, h * 0.3], [0, h * 0.12]]
  m.add(lathe(profile, 26), mat, undefined)
}

function matcha(m: Merger) {
  for (const [i, p] of ([[-0.78, 0, 0.12], [0, 0, -0.1], [0.78, 0, 0.16]] as [number, number, number][]).entries()) {
    const r = 0.46
    const bowl = lathe([[0, 0], [r * 0.45, 0], [r * 0.85, 0.12], [r, 0.3], [r * 0.93, 0.31], [r * 0.82, 0.2], [0, 0.12]], 24)
    m.add(colorize(bowl, (pos, n) => (pos.y > 0.28 ? col('#f3e7bd') : mix(col('#a9c25a'), col('#c7d57d'), pos.y * 2.4))), pm.fruit, xf(p, [0, 0, 0], 1))
    const mound = lathe([[0, 0.12], [0.43, 0.12], [0.42, 0.16], [0.34, 0.24], [0.2, 0.36], [0.05, 0.47], [0, 0.5]], 22)
    m.add(colorize(mound, (pos, n) => mix(col('#6fae2e'), col('#8cc43d'), pos.y * 1.2 + (Math.sin(pos.x * 40 + pos.z * 31) * 0.05))), pm.powder, xf([p[0], p[1] + 0.02, p[2]], [0, i, 0], [1, 1.05, 1]))
  }
}

function tea(m: Merger) {
  const rand = mulberry(77)
  const tray = lathe([[0, 0], [0.9, 0], [1.0, 0.02], [1.02, 0.16], [0.94, 0.17], [0.9, 0.08], [0, 0.06]], 26)
  m.add(tray, pm.bowlWood, xf([0, 0, 0], [0, 0, 0], [1.0, 1, 0.58]))
  const leafPiece = SPH_LO
  for (let i = 0; i < 360; i += 1) {
    const t = Math.sqrt(rand()); const a = rand() * 6.28
    const x = Math.cos(a) * t * 0.95; const z = Math.sin(a) * t * 0.5
    const y = 0.1 + (1 - t * t) * 0.24 + rand() * 0.05
    const tone = rand()
    m.add(leafPiece, pm.powder, xf([x, y, z], [rand() * 3.1, rand() * 3.1, rand() * 3.1], [0.1 + rand() * 0.06, 0.014, 0.035]), tone > 0.5 ? '#5b8a2a' : tone > 0.2 ? '#40702a' : '#78a334')
  }
}

function cubes(m: Merger, count: number, rx: number, rz: number, h: number, size: number, mat: THREE.Material, seed: number) {
  const rand = mulberry(seed)
  const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.14)
  for (const p of dome(rand, count, rx, rz, h, 0.5)) {
    const s = size * (0.8 + rand() * 0.4)
    m.add(cube, mat, xf([p.x, p.y, p.z], [rand() * 3, rand() * 3, rand() * 3], s))
  }
}

function sugar(m: Merger) {
  woodBowl(m, 0.62, 0.34, pm.bowlWood)
  cubes(m, 24, 0.5, 0.5, 0.5, 0.2, pm.sugar, 88)
}

function ice(m: Merger) {
  woodBowl(m, 0.7, 0.38, pm.bowlWood)
  cubes(m, 24, 0.56, 0.56, 0.54, 0.22, pm.ice, 99)
  cubes(m, 8, 0.32, 0.32, 0.46, 0.17, pm.sugar, 100)
}

/** `single` builds one piece of fruit (for hero props) instead of the packed bin shown in the grocer. */
export function createProduce(id: ProduceId, single = false): THREE.Group {
  const m = new Merger()
  const extras = new THREE.Group()
  switch (id) {
    case 'strawberry': strawberries(m, single); break
    case 'blueberry': blueberries(m, single); break
    case 'banana': bananas(m, single); break
    case 'mango': mangoes(m, single); break
    case 'peach': peaches(m, single); break
    case 'watermelon': watermelons(m, single); break
    case 'milk': milk(m, extras); break
    case 'water': water(m); break
    case 'honey': honey(m, extras); break
    case 'matcha': matcha(m); break
    case 'tea': tea(m); break
    case 'sugar': sugar(m); break
    case 'ice': ice(m); break
  }
  const g = m.build(`Produce · ${id}`)
  for (const child of [...extras.children]) g.add(child)
  g.userData.produceId = id
  return g
}

export const PRODUCE_ORDER: ProduceId[] = ['matcha', 'tea', 'sugar', 'strawberry', 'blueberry', 'banana', 'mango', 'peach', 'watermelon', 'milk', 'water', 'ice', 'honey']
