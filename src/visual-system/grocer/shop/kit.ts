import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

export function xf(
  position: [number, number, number] = [0, 0, 0],
  rotation: [number, number, number] = [0, 0, 0],
  scale: number | [number, number, number] = 1,
) {
  const s = typeof scale === 'number' ? [scale, scale, scale] as const : scale
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation, 'YXZ')),
    new THREE.Vector3(...s),
  )
}

/** Collects geometry per material and bakes it into one mesh per material (few draw calls). */
export class Merger {
  private groups = new Map<THREE.Material, THREE.BufferGeometry[]>()

  add(geometry: THREE.BufferGeometry, material: THREE.Material, matrix?: THREE.Matrix4, tint?: THREE.ColorRepresentation) {
    let g = geometry.clone()
    if (g.index) g = g.toNonIndexed()
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') g.deleteAttribute(name)
    }
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    if (matrix) g.applyMatrix4(matrix)
    const wantsColor = (material as THREE.MeshStandardMaterial).vertexColors
    if (wantsColor && !g.attributes.color) {
      const c = new THREE.Color(tint ?? '#ffffff')
      const arr = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
    } else if (wantsColor && tint !== undefined) {
      const c = new THREE.Color(tint)
      const col = g.attributes.color as THREE.BufferAttribute
      for (let i = 0; i < col.count; i += 1) col.setXYZ(i, col.getX(i) * c.r, col.getY(i) * c.g, col.getZ(i) * c.b)
    } else if (!wantsColor && g.attributes.color) {
      g.deleteAttribute('color')
    }
    if (material.userData.worldUV) worldUV(g, material.userData.worldUV as number)
    const list = this.groups.get(material) ?? []
    list.push(g)
    this.groups.set(material, list)
  }

  build(name: string, cast = true, receive = true) {
    const group = new THREE.Group()
    group.name = name
    for (const [material, geos] of this.groups) {
      const merged = mergeGeometries(geos, false)
      if (!merged) continue
      const mesh = new THREE.Mesh(merged, material)
      mesh.castShadow = cast && !material.transparent
      mesh.receiveShadow = receive
      group.add(mesh)
    }
    return group
  }
}

/** Box-projected UVs so wood grain keeps one world scale on every merged part. */
function worldUV(g: THREE.BufferGeometry, scale: number) {
  const p = g.attributes.position
  const n = g.attributes.normal
  const uv = g.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < p.count; i += 1) {
    const ax = Math.abs(n.getX(i)); const ay = Math.abs(n.getY(i)); const az = Math.abs(n.getZ(i))
    if (ax >= ay && ax >= az) uv.setXY(i, p.getZ(i) * scale, p.getY(i) * scale)
    else if (ay >= az) uv.setXY(i, p.getX(i) * scale, p.getZ(i) * scale)
    else uv.setXY(i, p.getX(i) * scale, p.getY(i) * scale)
  }
}

export function rbox(w: number, h: number, d: number, r = 0.04, seg = 1) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))
}

export const sphereGeo = (seg = 12, rings = 9) => new THREE.SphereGeometry(1, seg, rings)

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  return { c, ctx }
}

export function tex(c: HTMLCanvasElement, srgb = true, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
export { rrect }

/* ---------- textures ---------- */

export function woodTexture(base = '#c98a4c', seed = 1) {
  const rand = mulberry(seed)
  const { c, ctx } = canvas(512, 512)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 512, 512)
  const planks = 4
  for (let p = 0; p < planks; p += 1) {
    const x0 = p * 128
    const shade = rand() * 0.16 - 0.08
    ctx.fillStyle = shade > 0 ? `rgba(255,214,160,${shade})` : `rgba(80,38,10,${-shade})`
    ctx.fillRect(x0, 0, 128, 512)
    for (let i = 0; i < 34; i += 1) {
      const gx = x0 + rand() * 128
      ctx.strokeStyle = `rgba(92,48,18,${0.05 + rand() * 0.12})`
      ctx.lineWidth = 0.6 + rand() * 1.8
      ctx.beginPath()
      const wob = rand() * 5
      ctx.moveTo(gx, 0)
      for (let y = 0; y <= 512; y += 32) ctx.lineTo(gx + Math.sin(y * 0.02 + gx) * wob, y)
      ctx.stroke()
    }
    if (rand() > 0.35) {
      const kx = x0 + 30 + rand() * 68; const ky = 60 + rand() * 390
      for (let r = 14; r > 2; r -= 3) {
        ctx.strokeStyle = `rgba(92,46,16,${0.18 - r * 0.007})`
        ctx.lineWidth = 1.4
        ctx.beginPath(); ctx.ellipse(kx, ky, r * 0.7, r * 1.7, 0, 0, Math.PI * 2); ctx.stroke()
      }
    }
    ctx.fillStyle = 'rgba(70,32,10,0.45)'
    ctx.fillRect(x0, 0, 2.5, 512)
    ctx.fillStyle = 'rgba(255,224,176,0.25)'
    ctx.fillRect(x0 + 2.5, 0, 2, 512)
  }
  return tex(c, true, [1, 1])
}

export function floorTexture() {
  const rand = mulberry(7)
  const { c, ctx } = canvas(1024, 1024)
  const n = 8
  const s = 1024 / n
  ctx.fillStyle = '#dca088'
  ctx.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const g = ctx.createLinearGradient(i * s, j * s, (i + 1) * s, (j + 1) * s)
      const k = rand() * 0.05
      g.addColorStop(0, `rgb(${252 - k * 70},${222 - k * 80},${200 - k * 90})`)
      g.addColorStop(1, `rgb(${244 - k * 70},${204 - k * 80},${184 - k * 90})`)
      ctx.fillStyle = g
      rrect(ctx, i * s + 3, j * s + 3, s - 6, s - 6, 6)
      ctx.fill()
    }
  }
  return tex(c, true, [1, 1])
}

export function noiseTexture(seed = 3, size = 128) {
  const rand = mulberry(seed)
  const { c, ctx } = canvas(size, size)
  const img = ctx.createImageData(size, size)
  for (let i = 0; i < size * size; i += 1) {
    const v = 90 + rand() * 150
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const t = tex(c, false, [3, 3])
  return t
}

export function glowSprite(color: string, size = 256) {
  const { c, ctx } = canvas(size, size)
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, color)
  g.addColorStop(0.35, color.replace(/[\d.]+\)$/u, '0.35)'))
  g.addColorStop(1, color.replace(/[\d.]+\)$/u, '0)'))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return tex(c)
}

export function contactShadow(w: number, d: number, strength = 0.38) {
  const { c, ctx } = canvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64)
  g.addColorStop(0, `rgba(86,44,18,${strength})`)
  g.addColorStop(0.65, `rgba(86,44,18,${strength * 0.45})`)
  g.addColorStop(1, 'rgba(86,44,18,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false, fog: true }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.012
  mesh.renderOrder = 1
  return mesh
}

/* ---------- vector icons used on plaques and packaging ---------- */

export type IconId = 'matcha' | 'tea' | 'sugar' | 'strawberry' | 'blueberry' | 'banana' | 'mango' | 'peach' | 'watermelon' | 'milk' | 'water' | 'ice' | 'honey' | 'leaf'

export function drawIcon(ctx: CanvasRenderingContext2D, id: IconId, cx: number, cy: number, r: number) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(r, r)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const fill = (color: string) => { ctx.fillStyle = color; ctx.fill() }
  const leaf = (x: number, y: number, a: number, s: number, color = '#5aa63a') => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s)
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(0.7, -0.2, 0, -1); ctx.quadraticCurveTo(-0.7, -0.2, 0, 0); fill(color)
    ctx.restore()
  }
  switch (id) {
    case 'leaf':
    case 'matcha':
    case 'tea':
      leaf(-0.15, 0.6, 0.4, 1.5, '#6dac3d')
      ctx.strokeStyle = '#e8f6c9'; ctx.lineWidth = 0.1
      ctx.beginPath(); ctx.moveTo(-0.15, 0.6); ctx.quadraticCurveTo(0.05, 0, 0.35, -0.7); ctx.stroke()
      break
    case 'sugar':
      ctx.beginPath(); ctx.moveTo(0, -0.9); ctx.bezierCurveTo(0.9, 0.1, 0.8, 0.9, 0, 0.9); ctx.bezierCurveTo(-0.8, 0.9, -0.9, 0.1, 0, -0.9); fill('#f0a63a')
      ctx.beginPath(); ctx.ellipse(-0.25, 0.3, 0.14, 0.26, 0.4, 0, 6.3); fill('#ffe2a3')
      break
    case 'strawberry':
      ctx.beginPath(); ctx.moveTo(-0.85, -0.45); ctx.bezierCurveTo(-0.9, 0.35, -0.3, 0.95, 0, 0.95); ctx.bezierCurveTo(0.3, 0.95, 0.9, 0.35, 0.85, -0.45); ctx.bezierCurveTo(0.5, -0.7, -0.5, -0.7, -0.85, -0.45); fill('#e0422f')
      ctx.fillStyle = '#ffd37a'
      for (const [x, y] of [[-0.35, 0], [0.3, -0.05], [0, 0.3], [-0.2, 0.55], [0.25, 0.5], [0, -0.3]]) { ctx.beginPath(); ctx.ellipse(x, y, 0.06, 0.09, 0, 0, 6.3); ctx.fill() }
      leaf(0, -0.55, -1.0, 0.7); leaf(0, -0.55, 1.0, 0.7); leaf(0, -0.55, 0, 0.7)
      break
    case 'blueberry':
      ctx.beginPath(); ctx.arc(0, 0.1, 0.85, 0, 6.3); fill('#4a64b6')
      ctx.beginPath(); ctx.arc(-0.3, -0.2, 0.2, 0, 6.3); fill('rgba(255,255,255,0.25)')
      ctx.fillStyle = '#2b3d86'
      ctx.beginPath(); for (let i = 0; i < 5; i += 1) { const a = i * 1.2566 - 1.57; ctx.lineTo(Math.cos(a) * 0.3, 0.1 + Math.sin(a) * 0.3); ctx.lineTo(Math.cos(a + 0.63) * 0.14, 0.1 + Math.sin(a + 0.63) * 0.14) } ctx.fill()
      break
    case 'banana':
      ctx.beginPath(); ctx.moveTo(-0.9, -0.2); ctx.quadraticCurveTo(-0.3, 1.0, 0.9, -0.4); ctx.quadraticCurveTo(0.2, 0.35, -0.9, -0.2); fill('#f3cb3a')
      ctx.strokeStyle = '#a77a2a'; ctx.lineWidth = 0.12
      ctx.beginPath(); ctx.moveTo(0.9, -0.4); ctx.lineTo(0.95, -0.55); ctx.stroke()
      break
    case 'mango':
      ctx.beginPath(); ctx.ellipse(0, 0.15, 0.78, 0.7, -0.4, 0, 6.3); fill('#f5b231')
      ctx.beginPath(); ctx.ellipse(0.25, 0.4, 0.45, 0.35, -0.4, 0, 6.3); fill('#f0803a')
      leaf(0.1, -0.35, 0.6, 0.8)
      break
    case 'peach':
      ctx.beginPath(); ctx.arc(0, 0.15, 0.8, 0, 6.3); fill('#f2a47a')
      ctx.beginPath(); ctx.ellipse(0.2, 0.3, 0.5, 0.45, 0, 0, 6.3); fill('#ef7f6a')
      ctx.strokeStyle = '#d97862'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(0, -0.5); ctx.quadraticCurveTo(-0.15, 0, 0, 0.7); ctx.stroke()
      leaf(0.05, -0.55, 0.7, 0.7)
      break
    case 'watermelon':
      ctx.beginPath(); ctx.moveTo(-0.95, -0.35); ctx.arc(0, -0.35, 0.95, Math.PI, 0, true); ctx.closePath(); ctx.save(); ctx.scale(1, -1); ctx.restore()
      ctx.beginPath(); ctx.moveTo(-0.95, -0.4); ctx.lineTo(0.95, -0.4); ctx.arc(0, -0.4, 0.95, 0, Math.PI); ctx.closePath(); fill('#4d9f3e')
      ctx.beginPath(); ctx.moveTo(-0.8, -0.4); ctx.lineTo(0.8, -0.4); ctx.arc(0, -0.4, 0.8, 0, Math.PI); ctx.closePath(); fill('#fff2d0')
      ctx.beginPath(); ctx.moveTo(-0.7, -0.4); ctx.lineTo(0.7, -0.4); ctx.arc(0, -0.4, 0.7, 0, Math.PI); ctx.closePath(); fill('#ec4b45')
      ctx.fillStyle = '#3a2a22'
      for (const [x, y] of [[-0.35, 0.05], [0.0, 0.25], [0.35, 0.05]]) { ctx.beginPath(); ctx.ellipse(x, y, 0.06, 0.1, 0, 0, 6.3); ctx.fill() }
      break
    case 'milk':
      ctx.beginPath(); ctx.ellipse(0, 0, 0.85, 0.75, 0, 0, 6.3); fill('#fff6e6')
      ctx.fillStyle = '#2c2c2c'
      ctx.beginPath(); ctx.ellipse(-0.35, -0.2, 0.28, 0.25, 0.3, 0, 6.3); ctx.fill()
      ctx.beginPath(); ctx.ellipse(0.4, 0.05, 0.2, 0.28, 0, 0, 6.3); ctx.fill()
      ctx.beginPath(); ctx.ellipse(0, 0.45, 0.4, 0.25, 0, 0, 6.3); fill('#f4a8a0')
      break
    case 'water':
      ctx.beginPath(); ctx.moveTo(0, -0.95); ctx.bezierCurveTo(0.95, 0.15, 0.7, 0.95, 0, 0.95); ctx.bezierCurveTo(-0.7, 0.95, -0.95, 0.15, 0, -0.95); fill('#4faee0')
      ctx.beginPath(); ctx.ellipse(-0.28, 0.3, 0.12, 0.28, 0.4, 0, 6.3); fill('rgba(255,255,255,0.55)')
      break
    case 'ice':
      ctx.beginPath(); ctx.moveTo(0, -0.95); ctx.lineTo(0.85, -0.45); ctx.lineTo(0.85, 0.5); ctx.lineTo(0, 0.95); ctx.lineTo(-0.85, 0.5); ctx.lineTo(-0.85, -0.45); ctx.closePath(); fill('#bfe3f2')
      ctx.beginPath(); ctx.moveTo(0, -0.95); ctx.lineTo(0.85, -0.45); ctx.lineTo(0, 0); ctx.lineTo(-0.85, -0.45); ctx.closePath(); fill('#e4f5fb')
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0.85, -0.45); ctx.lineTo(0.85, 0.5); ctx.lineTo(0, 0.95); ctx.closePath(); fill('#93c7df')
      break
    case 'honey':
      ctx.fillStyle = '#f59d2a'
      for (let i = 0; i < 6; i += 1) { ctx.beginPath(); ctx.arc(Math.cos(i * 1.047) * 0.52, Math.sin(i * 1.047) * 0.52, 0.38, 0, 6.3); ctx.fill() }
      ctx.beginPath(); ctx.arc(0, 0, 0.3, 0, 6.3); fill('#fff0b8')
      break
  }
  ctx.restore()
}

export const PLAQUE: Record<IconId, string> = {
  matcha: 'Matcha Powder', tea: 'Green Tea Leaves', sugar: 'Sugar Cubes', strawberry: 'Strawberries', blueberry: 'Blueberries',
  banana: 'Bananas', mango: 'Mangoes', peach: 'Peaches', watermelon: 'Watermelons', milk: 'Milk Bottles', water: 'Water Bottles', ice: 'Ice Bowl', honey: 'Honey Jars', leaf: 'Leaf',
}

export function plaqueTexture(id: IconId, stacked = false) {
  const { c, ctx } = canvas(512, 160)
  ctx.clearRect(0, 0, 512, 160)
  rrect(ctx, 4, 4, 504, 152, 40)
  const g = ctx.createLinearGradient(0, 0, 0, 160)
  g.addColorStop(0, '#fff6dc'); g.addColorStop(1, '#f9e2b1')
  ctx.fillStyle = g; ctx.fill()
  ctx.lineWidth = 7; ctx.strokeStyle = '#ecd29e'; ctx.stroke()
  drawIcon(ctx, id, 84, 82, 40)
  ctx.fillStyle = '#5b3d27'
  ctx.textBaseline = 'middle'
  const words = PLAQUE[id].split(' ')
  ctx.font = '800 56px "Nunito","Trebuchet MS",system-ui,sans-serif'
  if (stacked && words.length > 1) {
    ctx.font = '800 46px "Nunito","Trebuchet MS",system-ui,sans-serif'
    ctx.fillText(words[0], 148, 56)
    ctx.fillText(words.slice(1).join(' '), 148, 108)
  } else {
    let size = 56
    while (ctx.measureText(PLAQUE[id]).width > 330 && size > 30) { size -= 3; ctx.font = `800 ${size}px "Nunito","Trebuchet MS",system-ui,sans-serif` }
    ctx.fillText(PLAQUE[id], 148, 84)
  }
  return tex(c)
}

export function plaque(id: IconId, width = 1.5, stacked = false) {
  const group = new THREE.Group()
  const h = width * (160 / 512)
  const mat = new THREE.MeshStandardMaterial({ map: plaqueTexture(id, stacked), transparent: true, alphaTest: 0.5, roughness: 0.8 })
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, h), mat)
  face.position.z = 0.018
  const back = new THREE.Mesh(rbox(width * 0.99, h * 0.96, 0.034, 0.016), new THREE.MeshStandardMaterial({ color: '#f1d9a3', roughness: 0.8 }))
  back.castShadow = true
  group.add(back, face)
  group.userData.plaque = id
  return group
}

export function decalTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w = 256, h = 256) {
  const { c, ctx } = canvas(w, h)
  draw(ctx, w, h)
  return tex(c)
}

export function curvedDecal(map: THREE.Texture, radius: number, height: number, arc: number) {
  const geo = new THREE.CylinderGeometry(radius, radius, height, 24, 1, true, -arc / 2, arc)
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, roughness: 0.7, side: THREE.FrontSide })
  return { geo, mat }
}

export const mats = (() => {
  const wood = new THREE.MeshPhysicalMaterial({ map: woodTexture('#b8692f', 3), color: '#ffffff', roughness: 0.55, clearcoat: 0.22, clearcoatRoughness: 0.45 })
  wood.userData.worldUV = 0.42
  const woodWarm = new THREE.MeshPhysicalMaterial({ map: woodTexture('#c97b3a', 5), color: '#ffffff', roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 })
  woodWarm.userData.worldUV = 0.42
  const woodDark = new THREE.MeshPhysicalMaterial({ map: woodTexture('#8f5428', 9), color: '#ffffff', roughness: 0.6, clearcoat: 0.15 })
  woodDark.userData.worldUV = 0.42
  const counterTop = new THREE.MeshPhysicalMaterial({ map: woodTexture('#efc888', 11), color: '#ffffff', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 })
  counterTop.userData.worldUV = 0.35
  const std = (color: string, roughness = 0.8, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra })
  return { wood, woodWarm, woodDark, counterTop, std }
})()
