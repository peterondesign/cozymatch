import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { playSfx } from '../../../sfx'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { Merger, canvas, contactShadow, drawIcon, floorTexture, glowSprite, mats, mulberry, PLAQUE, rbox, tex, xf } from './kit'
import { createProduce, type ProduceId } from './produce'
import {
  buildAwning, buildBackShelf, buildClerk, buildCounter, buildLeafLogoSign, buildPlant, buildRack, buildWallLantern, buildWindow,
  fm, getPaneMaterial, outlineMaterial,
} from './furniture'
import { buildCart, CART_FLOOR_OFFSET } from './cart'
import { grocerCatalog } from '../../../grocerCatalog'
import { SHELF_CAPACITY, useGrocerStore } from '../../../store'
import { useGameStore } from '../../../game/gameStore'
import { isNight, markSceneReady, saveNight } from '../../../sceneLifecycle'
import { frameReporter, ResolutionBudget } from '../../../renderPerformance'
import { useSceneLighting } from '../../../sceneLighting'
import { navigateToScene } from '../../../navigation'
import { useToastStore } from '../../../game/toastStore'
import './style.css'

export function mountGrocerShop(): () => void {
let disposed = false
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)
const app = $('#app'); const coinsEl = $('#coins'); const cartButton = $<HTMLButtonElement>('#cart-button')
const cartLabel = $('#cart-label'); const cartTotal = $('#cart-total'); const cartList = $('#cart-list'); const checkoutButton = $<HTMLButtonElement>('#checkout-button')
const toast = $('#toast'); const confirmEl = $('#confirm'); const confirmText = $('#confirm-text'); const confirmOk = $<HTMLButtonElement>('#confirm-ok')
const confirmCancel = $<HTMLButtonElement>('#confirm-cancel'); const leaveButton = $<HTMLButtonElement>('#leave-button')
const fade = $('#fade')
if (!app || !coinsEl || !cartButton || !cartLabel || !cartTotal || !cartList || !checkoutButton || !toast || !confirmEl || !confirmText || !confirmOk || !confirmCancel || !leaveButton || !fade) throw new Error('Grocer shell is missing')

// Fresh shelves on every visit to the grocery store (independent of the player's pantry)
useGrocerStore.getState().restockShelves()

const params = new URLSearchParams(location.search)
const DEV = import.meta.env.DEV || params.has('dev')

const isMobile = window.innerWidth <= 760 || window.matchMedia?.('(pointer: coarse)').matches === true
const resolution = new ResolutionBudget(isMobile ? Math.min(1.5, devicePixelRatio || 1) : Math.min(2, devicePixelRatio || 1))
const renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: isMobile ? 'default' : 'high-performance' })
renderer.domElement.addEventListener('webglcontextlost', event => {
  event.preventDefault()
  console.warn('[Grocer] WebGL context lost')
})
renderer.setPixelRatio(resolution.ratio)
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 0.92
app.prepend(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color('#e9c48c')
scene.fog = new THREE.Fog('#f1cf9c', 34, 72)

const ROOM = { halfW: 11, back: -14, front: 14, height: 8.5 }
const LEN = ROOM.front - ROOM.back
const CZ = (ROOM.front + ROOM.back) / 2
const COUNTER_Z = ROOM.back + 2.8

/* ---------- player rig: body (yaw + position) carries the cart; the camera is just the eyes ---------- */
const EYE = 3.0
const player = new THREE.Group()
player.name = 'Player body'
scene.add(player)
const grocerFov = (aspect: number) => (aspect < 1 ? Math.min(84, Math.round(62 / Math.pow(Math.max(0.4, aspect), 0.32))) : 62)
const camera = new THREE.PerspectiveCamera(grocerFov(innerWidth / innerHeight), innerWidth / innerHeight, 0.1, 90)
camera.position.set(0, EYE, 0)
player.add(camera)

const START = { x: 0, z: 9.6 }
const me = { x: START.x, z: START.z, yaw: 0, vel: 0, turn: 0, head: 0, pitch: -0.3, dist: 0 }
const startParam = params.get('pos')
if (startParam) {
  const v = startParam.split(',').map(Number)
  me.x = v[0]; me.z = v[1]; me.yaw = THREE.MathUtils.degToRad(v[2] ?? 0); me.pitch = THREE.MathUtils.degToRad(v[3] ?? -17)
}

/* ---------- warm interior environment ---------- */
function warmEnvironment() {
  const env = new THREE.Scene()
  env.add(new THREE.Mesh(new THREE.BoxGeometry(30, 14, 30), new THREE.MeshBasicMaterial({ color: '#b97f4c', side: THREE.BackSide })))
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0c8').multiplyScalar(5), side: THREE.DoubleSide })
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), glowMat)
    p.position.set(sx * 14.5, 5, -1); p.rotation.y = -sx * Math.PI / 2
    env.add(p)
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2ae').multiplyScalar(2.4), side: THREE.DoubleSide }))
  top.position.set(0, 6.9, 0); top.rotation.x = Math.PI / 2
  env.add(top)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const t = pmrem.fromScene(env, 0.04).texture
  pmrem.dispose()
  return t
}
scene.environment = warmEnvironment()
scene.environmentIntensity = 0.55

/* ---------- lighting (day / night presets) ---------- */
const hemi = new THREE.HemisphereLight('#fff0d8', '#c48a55', 0.8)
scene.add(hemi)
const key = new THREE.DirectionalLight('#ffe0b0', 2.1)
key.position.set(-10, 20, 12)
key.target.position.set(0, 0, -1)
key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
Object.assign(key.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 60 })
key.shadow.bias = -0.0005
key.shadow.normalBias = 0.04
key.shadow.radius = 4
scene.add(key, key.target)
const bounce = new THREE.DirectionalLight('#ffd6a0', 0.5)
bounce.position.set(7, 6, -4)
scene.add(bounce)

const root = new THREE.Group()
root.name = 'Cozy Matcha Grocer — code-only'
scene.add(root)

const lamps: THREE.PointLight[] = []
let reflectionRevision = 0
RectAreaLightUniformsLib.init()
const overheadLights: THREE.RectAreaLight[] = []
const diffuser = new THREE.MeshStandardMaterial({ color: '#fff5dd', emissive: '#fff0cc', emissiveIntensity: 0.12, roughness: 0.55 })
for (const x of [-5, 5]) for (const z of [-8, -2, 4, 10]) {
  const fixture = new THREE.Group()
  fixture.name = 'Overhead grocery light'
  fixture.position.set(x, 6.7, z)
  const housing = new THREE.Mesh(rbox(2.4, 0.15, 0.72, 0.08), wireFixtureMaterial())
  fixture.add(housing)
  const panel = new THREE.Mesh(rbox(2.15, 0.055, 0.54, 0.04), diffuser)
  panel.position.y = -0.1
  fixture.add(panel)
  for (const sx of [-0.85, 0.85]) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.65, 6), mats.woodDark)
    cable.position.set(sx, 0.85, 0)
    fixture.add(cable)
  }
  if (z === 4) {
    const area = new THREE.RectAreaLight('#fff1d2', 0.12, 2.15, 22)
    area.position.set(0, -0.14, -3)
    area.rotation.x = -Math.PI / 2
    overheadLights.push(area)
    fixture.add(area)
  }
  root.add(fixture)
}

function wireFixtureMaterial() {
  return new THREE.MeshStandardMaterial({ color: '#637265', metalness: 0.35, roughness: 0.5 })
}
for (const x of [-5, 5]) {
  const l = new THREE.PointLight('#ffcb7a', 28, 30, 2)
  l.position.set(x, 6.2, 1)
  root.add(l)
  lamps.push(l)
}

const PRESETS = {
  day: { bg: '#e9c48c', fog: '#f1cf9c', sky: '#fff0d8', ground: '#c48a55', hemi: 0.8, key: '#ffe0b0', keyI: 2.1, bounce: 0.5, env: 0.55, exposure: 0.92, lamp: 14, lampColor: '#ffcb7a', pane: '#ffe9bb', lantern: 2.2, window: 1, lampGlow: 1 },
  night: { bg: '#0e1430', fog: '#141a3a', sky: '#7d8fd0', ground: '#3d2f48', hemi: 0.3, key: '#7f97f0', keyI: 0.32, bounce: 0.08, env: 0.08, exposure: 0.95, lamp: 34, lampColor: '#ffb45e', pane: '#32447f', lantern: 4.5, window: 0.25, lampGlow: 1.5 },
}
let night = false
function setNight(on: boolean) {
  night = on
  const p = on ? PRESETS.night : PRESETS.day
  const settings = useSceneLighting.getState().profiles.grocer[on ? 'night' : 'day']
  ;(scene.background as THREE.Color).set(p.bg)
  ;(scene.fog as THREE.Fog).color.set(settings.fogColor)
  hemi.color.set(settings.ambientColor); hemi.groundColor.set(p.ground); hemi.intensity = p.hemi * settings.ambient
  key.color.set(settings.sunColor); key.intensity = p.keyI * settings.sun
  bounce.intensity = p.bounce * settings.ambient
  scene.environmentIntensity = p.env * settings.environment
  renderer.toneMappingExposure = p.exposure * settings.exposure
  renderer.domElement.style.filter = `saturate(${settings.saturation}) contrast(${settings.contrast})`
  for (const l of lamps) { l.intensity = p.lamp * 2 * settings.lamps; l.color.set(p.lampColor) }
  for (const light of overheadLights) light.intensity = (on ? 1.8 : 0.12) * settings.lamps
  diffuser.emissiveIntensity = (on ? 3.2 : 0.12) * settings.lamps
  getPaneMaterial().color.set(p.pane)
  fm.lanternGlass.emissiveIntensity = p.lantern * settings.lamps
  root.traverse(o => {
    const kind = o.userData.glowKind as string | undefined
    if (!kind) return
    const m = (o as THREE.Sprite).material as THREE.Material & { opacity: number }
    m.opacity = Math.min(1, (o.userData.glowBase as number) * (kind === 'window' ? p.window : p.lampGlow * settings.lamps))
  })
  reflectionRevision++
}

/* ---------- shell: floor, walls, ceiling, door ---------- */
function buildShell() {
  const ft = floorTexture()
  ft.repeat.set(ROOM.halfW * 2 / 9, LEN / 9)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM.halfW * 2, LEN),
    new THREE.MeshPhysicalMaterial({ map: ft, color: '#ffe4d6', roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.16, envMapIntensity: 1.5 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, CZ)
  floor.receiveShadow = true
  floor.name = 'Glossy tiled floor'
  root.add(floor)

  if (!params.has('noreflect')) {
    const shader = {
      name: 'SoftFloorReflector',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, strength: { value: 0.3 } },
      vertexShader: (Reflector as unknown as { ReflectorShader: { vertexShader: string } }).ReflectorShader.vertexShader,
      fragmentShader: `
        uniform vec3 color; uniform sampler2D tDiffuse; uniform float strength; varying vec4 vUv;
        void main() {
          vec2 uv = vUv.xy / vUv.w;
          vec3 acc = vec3(0.0);
          for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) acc += texture2D(tDiffuse, uv + vec2(float(i), float(j)) * 0.008).rgb;
          gl_FragColor = vec4(acc / 9.0 * color, strength);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }
    const mirror = new Reflector(new THREE.PlaneGeometry(ROOM.halfW * 2, LEN), { textureWidth: 320, textureHeight: 240, color: new THREE.Color('#ffe6cc'), clipBias: 0.003, shader })
    mirror.rotation.x = -Math.PI / 2
    mirror.position.set(0, 0.006, CZ)
    const material = mirror.material as THREE.ShaderMaterial
    material.transparent = true; material.depthWrite = false
    const renderReflection = mirror.onBeforeRender.bind(mirror)
    let updated = -Infinity
    let revision = -1
    const lastView = new THREE.Matrix4()
    const hidden: THREE.Object3D[] = []
    mirror.onBeforeRender = (r, s, c, g, mat, grp) => {
      const now = performance.now()
      if (revision === reflectionRevision && (lastView.equals(c.matrixWorld) || now - updated < 150)) return
      lastView.copy(c.matrixWorld)
      updated = now
      revision = reflectionRevision
      hidden.length = 0
      if (cart.visible) hidden.push(cart)
      if (animated.clerk?.visible) hidden.push(animated.clerk)
      for (const flight of flights) if (flight.obj.visible) hidden.push(flight.obj)
      for (const object of hidden) object.visible = false
      try { renderReflection(r, s, c, g, mat, grp) }
      finally { for (const object of hidden) object.visible = true }
    }
    mirror.name = 'Soft floor reflection'
    root.add(mirror)
  }

  for (const sx of [-1, 1]) {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.5, LEN * 0.85), new THREE.MeshBasicMaterial({ map: glowSprite('rgba(255,205,130,1)'), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }))
    pool.rotation.x = -Math.PI / 2; pool.position.set(sx * 7.5, 0.02, CZ)
    pool.userData.glowKind = 'window'; pool.userData.glowBase = 0.22
    root.add(pool)
  }
  const aisle = new THREE.Mesh(new THREE.PlaneGeometry(11, LEN * 0.8), new THREE.MeshBasicMaterial({ map: glowSprite('rgba(255,224,170,1)'), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }))
  aisle.rotation.x = -Math.PI / 2; aisle.position.set(0, 0.021, CZ)
  aisle.userData.glowKind = 'window'; aisle.userData.glowBase = 0.16
  root.add(aisle)

  const H = ROOM.height
  const m = new Merger()
  // back wall with a green feature panel
  m.add(rbox(ROOM.halfW * 2 + 0.6, H, 0.4, 0.02, 1), fm.plaster, xf([0, H / 2, ROOM.back - 0.2]))
  m.add(rbox(ROOM.halfW * 2, 1.5, 0.3, 0.04), mats.woodDark, xf([0, 0.75, ROOM.back + 0.05]))
  m.add(rbox(ROOM.halfW * 2, 0.16, 0.34, 0.04), mats.woodWarm, xf([0, 1.55, ROOM.back + 0.06]))
  m.add(rbox(15, H - 1.55, 0.2, 0.02, 1), fm.greenWall, xf([0, (H + 1.55) / 2, ROOM.back + 0.1]))
  m.add(rbox(15.3, 0.14, 0.26, 0.04), mats.woodDark, xf([0, H - 0.5, ROOM.back + 0.14]))
  // front wall (exit side)
  m.add(rbox(ROOM.halfW * 2 + 0.6, H, 0.4, 0.02, 1), fm.plaster, xf([0, H / 2, ROOM.front + 0.2]))
  m.add(rbox(ROOM.halfW * 2, 1.5, 0.3, 0.04), mats.woodDark, xf([0, 0.75, ROOM.front - 0.05]))
  m.add(rbox(ROOM.halfW * 2, 0.16, 0.34, 0.04), mats.woodWarm, xf([0, 1.55, ROOM.front - 0.06]))
  // side walls
  for (const sx of [-1, 1]) {
    m.add(rbox(0.4, H, LEN + 0.6, 0.02, 1), fm.plaster, xf([sx * (ROOM.halfW + 0.2), H / 2, CZ]))
    m.add(rbox(0.3, 1.5, LEN, 0.04), mats.woodDark, xf([sx * (ROOM.halfW - 0.05), 0.75, CZ]))
    m.add(rbox(0.34, 0.16, LEN, 0.04), mats.woodWarm, xf([sx * (ROOM.halfW - 0.06), 1.55, CZ]))
  }
  root.add(m.build('Shell'))

  // roof: never casts shadows so the key light still reaches the shop
  const roof = new Merger()
  roof.add(rbox(ROOM.halfW * 2 + 1, 0.3, LEN + 1, 0.04), mats.woodDark, xf([0, H + 0.15, CZ]))
  roof.add(rbox(ROOM.halfW * 2, 0.2, LEN, 0.02), fm.plasterLight, xf([0, H - 0.05, CZ]))
  for (let z = ROOM.back + 3; z < ROOM.front; z += 4.5) roof.add(rbox(ROOM.halfW * 2, 0.36, 0.36, 0.04), mats.woodDark, xf([0, H - 0.3, z]))
  for (const x of [-ROOM.halfW + 0.4, 0, ROOM.halfW - 0.4]) roof.add(rbox(0.36, 0.36, LEN, 0.04), mats.woodDark, xf([x, H - 0.3, CZ]))
  root.add(roof.build('Roof and beams', false, true))
}

function buildDoor() {
  const g = new THREE.Group()
  g.name = 'Exit door'
  const m = new Merger()
  m.add(rbox(3.6, 5.6, 0.3, 0.05), mats.woodDark, xf([0, 2.8, 0]))
  for (const sx of [-1, 1]) m.add(rbox(1.5, 5.0, 0.16, 0.05), mats.woodWarm, xf([sx * 0.78, 2.5, 0.12]))
  for (const sx of [-1, 1]) for (const y of [0.9, 4.2]) m.add(rbox(1.2, 0.9, 0.04, 0.03), mats.wood, xf([sx * 0.78, y, 0.22]))
  m.add(rbox(2.9, 0.1, 1.2, 0.03), fm.greenDeep, xf([0, 0.05, 1.1]))
  g.add(m.build('Door wood'))
  const glass = new THREE.MeshBasicMaterial({ color: '#ffd88a', side: THREE.DoubleSide })
  const bars = new Merger()
  for (const sx of [-1, 1]) {
    bars.add(rbox(0.06, 1.7, 0.05, 0.015), mats.woodDark, xf([sx * 0.78, 2.9, 0.24]))
    for (const dy of [-0.28, 0.28]) bars.add(rbox(1.1, 0.06, 0.05, 0.015), mats.woodDark, xf([sx * 0.78, 2.9 + dy, 0.24]))
  }
  g.add(bars.build('Door glazing bars', false, false))
  for (const sx of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.7), glass)
    pane.position.set(sx * 0.78, 2.9, 0.215)
    g.add(pane)
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), fm.gold)
    knob.position.set(sx * 0.2, 2.4, 0.3)
    g.add(knob)
  }
  const { c, ctx } = canvas(512, 160)
  ctx.fillStyle = '#6f9a3d'
  ctx.beginPath(); ctx.roundRect(4, 4, 504, 152, 40); ctx.fill()
  ctx.strokeStyle = '#fff2cc'; ctx.lineWidth = 8; ctx.stroke()
  drawIcon(ctx, 'leaf', 92, 82, 48)
  ctx.fillStyle = '#fff6df'; ctx.font = '800 70px "Nunito","Trebuchet MS",sans-serif'; ctx.textBaseline = 'middle'
  ctx.fillText('Leave Shop', 150, 86)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.875), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true }))
  sign.position.set(0, 6.25, 0.2)
  g.add(sign)
  g.rotation.y = Math.PI
  g.position.set(0, 0, ROOM.front - 0.02)
  root.add(g)
}

function buildWindowsAndAwnings() {
  const wallX = ROOM.halfW - 0.18
  for (const sx of [-1, 1]) {
    for (const z of [-8, 0, 8]) {
      const w = buildWindow(2.7, 3.0)
      w.position.set(sx * wallX, 3.6, z)
      w.rotation.y = -sx * Math.PI / 2
      root.add(w)
    }
    const pivot = new THREE.Group()
    pivot.position.set(sx * (ROOM.halfW - 0.1), 6.4, sx < 0 ? (LEN - 1) / 2 + CZ : -(LEN - 1) / 2 + CZ)
    pivot.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2
    const awning = buildAwning(LEN - 1, 1.1)
    awning.rotation.x = -0.95
    pivot.add(awning)
    root.add(pivot)
  }
  for (const sx of [-1, 1]) {
    const w = buildWindow(2.7, 3.0)
    w.position.set(sx * 6.5, 3.6, ROOM.front - 0.18)
    w.rotation.y = Math.PI
    root.add(w)
  }
}

function hangingLantern(x: number, z: number) {
  const g = new THREE.Group()
  g.name = 'Hanging lantern'
  const m = new Merger()
  m.add(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 5), mats.woodDark, xf([0, 7.85, 0]))
  m.add(rbox(0.6, 0.08, 0.6, 0.02), mats.woodDark, xf([0, 7.15, 0]))
  m.add(rbox(0.6, 0.08, 0.6, 0.02), mats.woodDark, xf([0, 6.45, 0]))
  m.add(new THREE.ConeGeometry(0.46, 0.25, 4), mats.woodDark, xf([0, 7.3, 0], [0, Math.PI / 4, 0]))
  g.add(m.build('Lantern frame'))
  const glass = new THREE.Mesh(rbox(0.46, 0.62, 0.46, 0.06), fm.lanternGlass)
  glass.position.y = 6.8
  g.add(glass)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(255,196,96,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 }))
  glow.scale.setScalar(2.4); glow.position.y = 6.8
  glow.userData.glowKind = 'lamp'; glow.userData.glowBase = 0.7
  g.add(glow)
  g.position.set(x, 0, z)
  root.add(g)
}

/* ---------- store content ---------- */
type Bin = THREE.Group
const bins: Bin[] = []
const PRICE: Record<ProduceId, number> = Object.fromEntries(grocerCatalog.map(item => [item.id, item.price])) as Record<ProduceId, number>
const STOCK = SHELF_CAPACITY
const stock = new Map<ProduceId, number>()
const obstacles: { x0: number; x1: number; z0: number; z1: number }[] = []
const obstacle = (cx: number, cz: number, hx: number, hz: number) => obstacles.push({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz })

function placeRack(spec: Parameters<typeof buildRack>[0], x: number, z: number, rotY = 0) {
  const rack = buildRack(spec)
  rack.group.position.set(x, 0, z)
  rack.group.rotation.y = rotY
  root.add(rack.group)
  bins.push(...rack.bins)
  const sideways = Math.abs(Math.sin(rotY)) > 0.5
  const hx = (sideways ? rack.depth : spec.width) / 2; const hz = (sideways ? spec.width : rack.depth) / 2
  obstacle(x, z, hx, hz)
  const shadow = contactShadow(sideways ? rack.depth + 1.2 : spec.width + 1.2, sideways ? spec.width + 1.2 : rack.depth + 1.2, 0.34)
  shadow.position.set(x, 0.012, z)
  root.add(shadow)
  return rack
}

const FRONT_Z = 0.2
function aisleRack(spec: Parameters<typeof buildRack>[0], x: number) {
  const depth = spec.tiers.length * (spec.tierDepth ?? 1.75)
  return placeRack(spec, x, FRONT_Z - depth / 2)
}

const animated: { clerk?: THREE.Object3D } = {}
const CLERK_BASE_Y = 0.2

function buildStore() {
  const base = { width: 3.1, lantern: true, itemScale: 1.42, step: 0.74 }
  aisleRack({ ...base, name: 'Rack · berries & bananas', tiers: ['banana', 'blueberry', 'strawberry'] }, -7.9)
  aisleRack({ ...base, name: 'Rack · melon peach mango', tiers: ['watermelon', 'peach', 'mango'] }, -4.2)
  aisleRack({ ...base, name: 'Rack · dairy water ice', tiers: ['ice', 'water', 'milk'] }, 4.2)
  aisleRack({ ...base, name: 'Rack · tea & matcha', tiers: ['tea', 'matcha'], tierDepth: 1.75 }, 7.9)
  // sugar and honey share a wall unit in the open front half of the store
  placeRack({ name: 'Wall unit · sugar & honey', tiers: ['sugar', 'honey'], width: 3.6, tierDepth: 1.5, step: 0.62, itemScale: 1.2 }, ROOM.halfW - 1.0, 7.4, -Math.PI / 2)

  const counter = buildCounter()
  counter.position.set(0, 0, COUNTER_Z)
  root.add(counter)
  counter.userData.mats.position.set(0, 0, COUNTER_Z)
  root.add(counter.userData.mats)
  obstacle(0, COUNTER_Z, 3.9, 1.05)

  const clerk = buildClerk()
  clerk.position.set(0, CLERK_BASE_Y, COUNTER_Z - 0.9)
  clerk.scale.setScalar(1.3)
  root.add(clerk)
  animated.clerk = clerk

  // Swap in the FAL NPC-4 (dapper burgundy-vest shopkeeper) from his animated rig so arms rest naturally down
  new GLTFLoader().load('/assets/park-v2/npcs/npc-4-walk.glb', (gltf) => {
    const npc = gltf.scene
    npc.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        const mesh = n as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
        mesh.frustumCulled = false
      }
    })
    const holder = new THREE.Group()
    holder.name = 'Shopkeeper (NPC-4)'
    npc.scale.setScalar(3.55 / 1.7)
    // Sample a natural arms-down frame from the walk animation so he never T-poses
    if (gltf.animations[0]) {
      const mixer = new THREE.AnimationMixer(npc)
      const action = mixer.clipAction(gltf.animations[0])
      action.play()
      mixer.setTime(0.18)
      mixer.update(0)
    }
    const rightArm = npc.getObjectByName('RightArm')
    if (rightArm) {
      holder.userData.rightArmBone = rightArm
      holder.userData.rightArmRest = rightArm.rotation.clone()
    }
    holder.add(npc)
    holder.position.set(0, CLERK_BASE_Y, COUNTER_Z - 0.9)
    root.remove(clerk)
    root.add(holder)
    animated.clerk = holder
    renderer.shadowMap.needsUpdate = true
  })

  for (const sx of [-1, 1]) {
    const shelf = buildBackShelf(sx > 0 ? 4 : 9)
    shelf.position.set(sx * 4.6, 0.5, ROOM.back + 0.55)
    root.add(shelf)
    const lantern = buildWallLantern()
    lantern.position.set(sx * 8.6, 4.9, ROOM.back + 0.25)
    root.add(lantern)
  }
  const sign = buildLeafLogoSign()
  sign.position.set(0, 5.7, ROOM.back + 0.24)
  root.add(sign)
  const signGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(210,255,150,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }))
  signGlow.scale.set(5.2, 4.2, 1); signGlow.position.set(0, 5.7, ROOM.back + 0.4)
  signGlow.userData.glowKind = 'lamp'; signGlow.userData.glowBase = 0.55
  root.add(signGlow)

  const plants: [number, number, number, number][] = [
    [-9.7, 11.4, 1.1, 1], [9.7, 12, 1.1, 2], [-9.7, -12.4, 0.9, 3], [9.7, -12.4, 0.9, 4], [-3.8, 12.5, 1.0, 5], [3.8, 12.5, 1.0, 6], [-9.8, 7.4, 1.1, 7], [-9.8, 1.2, 0.9, 8],
  ]
  for (const [x, z, s, seed] of plants) {
    const p = buildPlant(s, seed, s > 1 ? 18 : 12)
    p.position.set(x, 0, z)
    p.rotation.y = seed
    p.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })
    root.add(p)
    const sh = contactShadow(1.8 * s, 1.8 * s, 0.4); sh.position.set(x, 0.012, z); root.add(sh)
    obstacle(x, z, 0.65 * s, 0.65 * s)
  }
  const cs = contactShadow(8, 3.2, 0.4); cs.position.set(0, 0.012, COUNTER_Z); root.add(cs)
  for (const z of [-5, 2, 8.5]) hangingLantern(0, z)
  hangingLantern(-5.5, COUNTER_Z + 3); hangingLantern(5.5, COUNTER_Z + 3)
}

buildShell()
buildWindowsAndAwnings()
buildDoor()
buildStore()
root.updateMatrixWorld(true)
const binBounds = bins.map(bin => ({ bin, bounds: new THREE.Box3().setFromObject(bin) }))
for (const b of bins) {
  const id = b.userData.ingredientId as ProduceId
  stock.set(id, useGrocerStore.getState().stock[id] ?? STOCK)
}

/* ---------- cart: bolted to the body (yaw only), wheels on the floor, never tilts with the eyes ---------- */
const CART_SCALE = 0.8
const cart = buildCart()
cart.scale.setScalar(CART_SCALE)
cart.position.set(0, CART_FLOOR_OFFSET * CART_SCALE, -2.0)
player.add(cart)
const cartShadow = contactShadow(2.4, 2.4, 0.4)
cartShadow.position.set(0, 0.015, -2.5)
cartShadow.rotation.z = 0
player.add(cartShadow)
const basket = cart.userData.basket as THREE.Group

/* ---------- state + HUD ---------- */
let coins = useGrocerStore.getState().coins
coinsEl.textContent = String(coins)
const MAX_CART = 13
interface Entry { id: ProduceId; mesh: THREE.Group; slot: number }
const inCart: Entry[] = []
const usedSlots = new Set<number>()
const rand = mulberry(9)

function slotPosition(slot: number) {
  const col = slot % 4; const row = Math.floor(slot / 4) % 4; const level = slot >= 8 ? 1 : 0
  return new THREE.Vector3(-0.62 + col * 0.42 + (row % 2) * 0.08, 0.08 + level * 0.34, -0.4 - row * 0.32)
}

let toastTimer = 0
function say(text: string) {
  toast!.textContent = text
  toast!.classList.add('show')
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => toast!.classList.remove('show'), 1800)
}

let audio: AudioContext | null = null
function blip(freq: number, dur = 0.09, type: OscillatorType = 'sine', gain = 0.07) {
  audio ??= new AudioContext()
  const o = audio.createOscillator(); const g = audio.createGain()
  o.type = type; o.frequency.value = freq
  g.gain.setValueAtTime(gain, audio.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur)
  o.connect(g).connect(audio.destination)
  o.start(); o.stop(audio.currentTime + dur)
}

const cartSum = () => inCart.reduce((s, e) => s + PRICE[e.id], 0)

function refreshHud() {
  const total = cartSum()
  cartLabel!.textContent = `Cart (${inCart.length} / ${MAX_CART})`
  cartTotal!.textContent = total ? `${total}` : ''
  const counts = new Map<ProduceId, number>()
  for (const e of inCart) counts.set(e.id, (counts.get(e.id) ?? 0) + 1)
  const rows: HTMLElement[] = []
  const heading = document.createElement('li')
  heading.className = 'receipt-title'
  heading.textContent = 'COZY MATCHA'
  rows.push(heading)
  if (!counts.size) {
    const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'Your cart is empty'; rows.push(li)
  } else {
    const columns = document.createElement('li')
    columns.className = 'receipt-columns'
    columns.innerHTML = '<span>ITEM</span><span>QTY</span><span>PRICE</span><span>AMOUNT</span>'
    rows.push(columns)
    for (const [id, n] of counts) {
      const li = document.createElement('li')
      li.className = 'receipt-item'
      li.innerHTML = `<span>${PLAQUE[id]}</span><span>${n}</span><span>${PRICE[id]}</span><span>${PRICE[id] * n}</span>`
      rows.push(li)
    }
    const t = document.createElement('li'); t.className = 'total'
    t.innerHTML = `<span>TOTAL</span><span class="price"><i class="mini-coin" aria-label="coins"></i><b>${total}</b></span>`
    rows.push(t)
  }
  cartList!.replaceChildren(...rows)
}

function setDrawer(open: boolean) {
  cartList!.hidden = !open
  cartButton!.setAttribute('aria-expanded', String(open))
}
cartButton.addEventListener('click', () => setDrawer(cartList.hidden))
setDrawer(false)

/* ---------- animation helpers ---------- */
interface Flight { obj: THREE.Object3D; from: THREE.Vector3; to: () => THREE.Vector3; t: number; dur: number; arc: number; done: () => void; scaleTo?: number; scaleFrom: number }
const flights: Flight[] = []
function fly(f: Omit<Flight, 't'>) { flights.push({ ...f, t: 0 }) }
function stopShadowCasting(o: THREE.Object3D) { o.traverse(c => { (c as THREE.Mesh).castShadow = false }) }
const binOf = (id: ProduceId) => bins.find(b => b.userData.ingredientId === id)!

const pileFactor = (id: ProduceId) => { const left = stock.get(id) ?? 0; return left <= 0 ? 0.0001 : 0.5 + 0.5 * (left / STOCK) }
function applyPile(id: ProduceId, bounce = 1) {
  const pile = binOf(id).userData.pile as THREE.Object3D
  const base = pile.userData.baseScale as number
  pile.scale.set(base * bounce, base * pileFactor(id) * bounce, base * bounce)
}
function updatePileScale(id: ProduceId) { applyPile(id); renderer.shadowMap.needsUpdate = true; reflectionRevision++ }

function addToCart(id: ProduceId, reserve = true) {
  if (inCart.length >= MAX_CART) { say('Your cart is full'); blip(180, 0.15, 'square', 0.04); return }
  const item = grocerCatalog.find(entry => entry.id === id)
  if (!item) throw new Error(`Missing grocer catalog item: ${id}`)
  if (reserve) {
    const result = useGrocerStore.getState().addToCart(item)
    if (!result.ok) { say(result.message); blip(200, 0.12, 'square', 0.04); return }
    stock.set(id, useGrocerStore.getState().stock[id] ?? 0)
    const left = stock.get(id) ?? 0
    if (left === 1) {
      useToastStore.getState().push({
        tone: 'warning',
        title: `${item.name} is running low`,
        detail: 'Only 1 remains on this shelf.',
        duration: 3600,
      })
    } else if (left === 0) {
      useToastStore.getState().push({
        tone: 'error',
        title: `${item.name} is out of stock`,
        detail: 'The shelf needs restocking.',
        duration: 4200,
      })
    }
  }
  updatePileScale(id)
  let slot = 0
  while (usedSlots.has(slot)) slot += 1
  usedSlots.add(slot)
  const mesh = createProduce(id)
  mesh.scale.setScalar(0.42)
  stopShadowCasting(mesh)
  mesh.userData.cartItem = true
  const entry: Entry = { id, mesh, slot }
  inCart.push(entry)
  const start = new THREE.Vector3()
  binOf(id).localToWorld(start.set(0, 1.4, 0.2))
  mesh.position.copy(start)
  scene.add(mesh)
  blip(520, 0.07); window.setTimeout(() => blip(780, 0.09), 60)
  fly({
    obj: mesh, from: start, to: () => basket.localToWorld(slotPosition(slot)), dur: 0.7, arc: 2.2, scaleFrom: 0.42,
    done: () => { basket.attach(mesh); mesh.position.copy(slotPosition(slot)); mesh.rotation.set(0, rand() * 6, 0) },
  })
  refreshHud()
}

function returnToShelf(entry: Entry) {
  const i = inCart.indexOf(entry)
  if (i < 0) return
  useGrocerStore.getState().removeFromCart(i)
  inCart.splice(i, 1)
  usedSlots.delete(entry.slot)
  const world = new THREE.Vector3(); entry.mesh.getWorldPosition(world)
  scene.attach(entry.mesh)
  const b = binOf(entry.id)
  blip(420, 0.07); window.setTimeout(() => blip(330, 0.09), 60)
  fly({
    obj: entry.mesh, from: world, to: () => b.localToWorld(new THREE.Vector3(0, 0.9, 0.2)), dur: 0.6, arc: 1.8, scaleFrom: entry.mesh.scale.x,
    done: () => { scene.remove(entry.mesh); stock.set(entry.id, (stock.get(entry.id) ?? 0) + 1); updatePileScale(entry.id) },
  })
  refreshHud()
}

for (const item of useGrocerStore.getState().cart) addToCart(item.id as ProduceId, false)

function restockAll() {
  for (const id of stock.keys()) { stock.set(id, STOCK); applyPile(id) }
  renderer.shadowMap.needsUpdate = true
}

/* ---------- checkout: walk to the counter, confirm, pay ---------- */
let coinAnim = 0
function pay() {
  playSfx('checkout')
  if (inCart.length > 0) {
    useGameStore.getState().recordEvent('purchase_items', inCart.length)
  }
  const total = cartSum()
  const result = useGrocerStore.getState().checkout()
  if (!result.ok) { say(result.message); return }
  const start = coins
  const end = useGrocerStore.getState().coins
  const items = [...inCart]
  inCart.length = 0; usedSlots.clear()
  items.forEach((e, i) => {
    const world = new THREE.Vector3(); e.mesh.getWorldPosition(world)
    scene.attach(e.mesh)
    window.setTimeout(() => {
      fly({ obj: e.mesh, from: world.clone(), to: () => new THREE.Vector3(-0.6, 2.4, COUNTER_Z + 0.5), dur: 0.55, arc: 1.4, scaleFrom: e.mesh.scale.x, scaleTo: 0.01, done: () => scene.remove(e.mesh) })
      blip(600 + i * 30, 0.06, 'triangle', 0.05)
    }, i * 70)
  })
  const t0 = performance.now()
  window.clearInterval(coinAnim)
  const pill = $('.coin-pill')
  pill?.classList.remove('drain'); void pill?.offsetWidth; pill?.classList.add('drain')
  let lastTick = 0
  coinAnim = window.setInterval(() => {
    const p = Math.min(1, (performance.now() - t0) / 1100)
    coins = Math.round(start + (end - start) * (1 - Math.pow(1 - p, 3)))
    coinsEl!.textContent = String(coins)
    if (performance.now() - lastTick > 70) { blip(1250 - 300 * p, 0.05, 'square', 0.035); lastTick = performance.now() }
    if (p >= 1) { window.clearInterval(coinAnim); blip(1568, 0.25, 'sine', 0.08) }
  }, 33)
  say(`Paid ${total} coins — thank you!`)
  refreshHud()
}

let confirming = false
function openConfirm() {
  const total = cartSum()
  confirmText!.innerHTML = `Pay <b>${total}</b> coins for <b>${inCart.length}</b> item${inCart.length === 1 ? '' : 's'}?<br><small>You will have ${coins - total} coins left.</small>`
  confirmEl!.hidden = false
  confirming = true
  if (window.innerWidth > 760) confirmOk!.focus({ preventScroll: true })
}
function closeConfirm() { confirmEl!.hidden = true; confirming = false }
confirmCancel.addEventListener('click', closeConfirm)
confirmOk.addEventListener('click', () => { closeConfirm(); pay() })

const auto = { active: false, t: 0, from: { x: 0, z: 0, yaw: 0 }, to: { x: 0, z: -6.6, yaw: 0 } }
const atCounter = () => me.z < -5.8 && Math.abs(me.x) < 4.6
function requestCheckout() {
  if (confirming) return
  if (!inCart.length) { say('Add something to your cart first'); return }
  if (atCounter()) { openConfirm(); return }
  say('Rolling to the counter…')
  auto.active = true; auto.t = 0
  auto.from = { x: me.x, z: me.z, yaw: me.yaw }
  auto.to = { x: THREE.MathUtils.clamp(me.x, -2.5, 2.5), z: -6.6, yaw: 0 }
}
checkoutButton.addEventListener('click', requestCheckout)

/* ---------- leaving the shop ---------- */
function leaveShop() {
  fade!.classList.add('on')
  window.setTimeout(() => navigateToScene('/park'), 600)
}
leaveButton.addEventListener('click', leaveShop)

/* ---------- input: keys, d-pad, drag-to-look, pick, hover ---------- */
const keys = new Set<string>()
const virt = { fwd: false, back: false, left: false, right: false }
const onKeyDown = (e: KeyboardEvent) => {
  const gs = useGameStore.getState()
  if (gs.menuOpen || !gs.onboarded) {
    keys.clear()
    return
  }
  if (e.code === 'Escape' && confirming) { closeConfirm(); return }
  if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea, button, summary, [contenteditable="true"], .scene-dev') || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.code === 'KeyE' && !e.repeat) { requestCheckout(); return }
  if (e.code === 'KeyC' && !e.repeat) { playSfx('uiClick'); document.getElementById('cart-toggle')?.click(); return }
  if (e.code === 'KeyL' && !e.repeat) { playSfx('portalEnter'); navigateToScene('/park'); return }
  if (e.code === 'Enter' && confirming) { closeConfirm(); pay(); return }
  if (e.code === 'KeyN' && DEV && !e.repeat) { saveNight(!night); return }
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
  keys.add(e.code)
}
const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.code) }
const onBlur = () => {
  keys.clear()
  virt.fwd = virt.back = virt.left = virt.right = false
}
window.addEventListener('keydown', onKeyDown)
window.addEventListener('keyup', onKeyUp)
window.addEventListener('blur', onBlur)
for (const btn of document.querySelectorAll<HTMLElement>('[data-dir]')) {
  const dir = btn.dataset.dir as keyof typeof virt
  const set = (v: boolean) => (e: Event) => { e.preventDefault(); virt[dir] = v }
  btn.addEventListener('pointerdown', set(true))
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, set(false))
}

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
const lastPointer = { x: 0, y: 0, inside: false }
let hoverDirty = true
function aim(x: number, y: number) {
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.set((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1)
  camera.updateWorldMatrix(true, false)
  raycaster.setFromCamera(pointer, camera)
}
const binHitPoint = new THREE.Vector3()
function pickBin() {
  let nearest: Bin | null = null
  let distance = Infinity
  for (const { bin, bounds } of binBounds) {
    if (!raycaster.ray.intersectBox(bounds, binHitPoint)) continue
    const d = raycaster.ray.origin.distanceTo(binHitPoint)
    if (d < distance) { nearest = bin; distance = d }
  }
  return { bin: nearest, distance }
}
const ancestor = (o: THREE.Object3D | null, k: string) => { while (o) { if (o.userData[k] !== undefined) return o; o = o.parent } return null }

let hovered: THREE.Group | null = null
const bounces = new Map<THREE.Group, number>()
function updateHover() {
  if (!hoverDirty && !moving) return
  hoverDirty = false
  let bin: THREE.Group | null = null
  if (lastPointer.inside && !dragging && !confirming) {
    aim(lastPointer.x, lastPointer.y)
    const hit = pickBin()
    bin = hit.distance < 12 ? hit.bin : null
  }
  if (bin === hovered) return
  if (hovered) (hovered.userData.outline as THREE.Object3D).visible = false
  hovered = bin
  renderer.domElement.style.cursor = bin ? 'pointer' : 'grab'
  if (bin) { (bin.userData.outline as THREE.Object3D).visible = true; bounces.set(bin, 0) }
}

let dragging = false
const down = { x: 0, y: 0, moved: false }
renderer.domElement.style.cursor = 'grab'
renderer.domElement.addEventListener('pointerdown', e => {
  hoverDirty = true
  down.x = e.clientX; down.y = e.clientY; down.moved = false
  dragging = true
  renderer.domElement.setPointerCapture(e.pointerId)
})
renderer.domElement.addEventListener('pointermove', e => {
  hoverDirty = true
  lastPointer.x = e.clientX; lastPointer.y = e.clientY; lastPointer.inside = true
  if (!dragging) return
  const dx = e.clientX - down.x; const dy = e.clientY - down.y
  if (!down.moved && Math.hypot(dx, dy) > 6) down.moved = true
  if (down.moved) {
    // eyes only: the head turns, the body and cart stay put
    me.head = THREE.MathUtils.clamp(me.head + e.movementX * 0.0045, -2.4, 2.4)
    me.pitch = THREE.MathUtils.clamp(me.pitch + e.movementY * 0.0035, -1.0, 0.75)
  }
})
renderer.domElement.addEventListener('pointerleave', () => { lastPointer.inside = false; hoverDirty = true })
renderer.domElement.addEventListener('pointerup', e => {
  hoverDirty = true
  dragging = false
  if (down.moved || confirming) return
  aim(e.clientX, e.clientY)
  const cartHit = raycaster.intersectObject(basket, true)[0]
  if (cartHit) {
    const item = ancestor(cartHit.object, 'cartItem')
    const entry = inCart.find(en => en.mesh === item)
    if (entry) { returnToShelf(entry); return }
  }
  const { bin, distance } = pickBin()
  if (!bin) return
  if (distance > 12) { say('Walk a little closer'); return }
  addToCart(bin.userData.ingredientId as ProduceId)
})

/* ---------- movement + collision ---------- */
const cartPoints: [number, number][] = []
for (const lx of [-0.75, 0, 0.75]) for (const lz of [-3.25, -2.5, -1.85]) cartPoints.push([lx, lz])
function blocked(x: number, z: number, yaw: number) {
  const s = Math.sin(yaw); const c = Math.cos(yaw)
  const inside = (px: number, pz: number, margin: number) => {
    if (px < -ROOM.halfW + 0.5 || px > ROOM.halfW - 0.5 || pz < ROOM.back + 0.5 || pz > ROOM.front - 0.5) return true
    for (const o of obstacles) if (px > o.x0 - margin && px < o.x1 + margin && pz > o.z0 - margin && pz < o.z1 + margin) return true
    return false
  }
  if (inside(x, z, 0.55)) return true
  for (const [lx, lz] of cartPoints) if (inside(x + lx * c + lz * s, z - lx * s + lz * c, 0.08)) return true
  return false
}

let moving = false
let nearCounter = false
let nearDoor = false
const clock = new THREE.Clock()
const tmp = new THREE.Vector3()

function updatePlayer(dt: number) {
  const k = (c: string) => keys.has(c)
  const fwd = ((k('KeyW') || k('ArrowUp') || virt.fwd) ? 1 : 0) - ((k('KeyS') || k('ArrowDown') || virt.back) ? 1 : 0)
  const turn = ((k('KeyA') || k('ArrowLeft') || virt.left) ? 1 : 0) - ((k('KeyD') || k('ArrowRight') || virt.right) ? 1 : 0)
  const run = k('ShiftLeft') || k('ShiftRight')

  if (auto.active) {
    auto.t = Math.min(1, auto.t + dt / 1.6)
    const e = auto.t < 0.5 ? 2 * auto.t * auto.t : 1 - Math.pow(-2 * auto.t + 2, 2) / 2
    me.x = THREE.MathUtils.lerp(auto.from.x, auto.to.x, e)
    me.z = THREE.MathUtils.lerp(auto.from.z, auto.to.z, e)
    let dyaw = auto.to.yaw - auto.from.yaw
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw))
    me.yaw = auto.from.yaw + dyaw * e
    moving = true
    if (auto.t >= 1) { auto.active = false; openConfirm() }
    return
  }

  me.turn += ((turn * 1.9) - me.turn) * Math.min(1, dt * 9)
  const nextYaw = me.yaw + me.turn * dt
  if (!blocked(me.x, me.z, nextYaw)) me.yaw = nextYaw
  const target = fwd * (fwd > 0 ? (run ? 7 : 4.4) : 2.6)
  me.vel += (target - me.vel) * Math.min(1, dt * 7)
  moving = Math.abs(me.vel) > 0.05 || Math.abs(me.turn) > 0.05
  const dx = -Math.sin(me.yaw) * me.vel * dt; const dz = -Math.cos(me.yaw) * me.vel * dt
  if (!blocked(me.x + dx, me.z, me.yaw)) me.x += dx
  if (!blocked(me.x, me.z + dz, me.yaw)) me.z += dz
  me.dist += Math.abs(me.vel) * dt
  if (fwd !== 0 || turn !== 0) me.head -= me.head * Math.min(1, dt * 1.6)
}

function updateZones() {
  const near = atCounter() && !auto.active
  if (near !== nearCounter) {
    nearCounter = near
    checkoutButton!.classList.toggle('gold', near)
    if (near) { setDrawer(true); say('At the counter — press E to check out') }
  }
  const door = me.z > ROOM.front - 4 && Math.abs(me.x) < 3
  if (door !== nearDoor) { nearDoor = door; leaveButton!.hidden = !door }
}

/* ---------- loop ---------- */
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05)
  const t = clock.elapsedTime
  updatePlayer(dt)
  updateZones()

  player.position.set(me.x, 0, me.z)
  player.rotation.y = me.yaw
  const bob = Math.sin(me.dist * 2.6) * 0.035 * Math.min(1, Math.abs(me.vel) / 3)
  camera.position.y = EYE + bob
  camera.rotation.set(me.pitch, me.head, 0, 'YXZ')
  // cart lags into turns like a real one, but stays on the floor
  cart.rotation.set(0, -me.turn * 0.07, me.turn * 0.025)
  cart.position.y = CART_FLOOR_OFFSET * CART_SCALE + Math.abs(bob) * 0.15

  for (let i = flights.length - 1; i >= 0; i -= 1) {
    const f = flights[i]
    f.t += dt / f.dur
    const p = Math.min(1, f.t)
    const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
    tmp.lerpVectors(f.from, f.to(), e)
    tmp.y += Math.sin(Math.PI * e) * f.arc
    f.obj.position.copy(tmp)
    f.obj.rotation.y += dt * 6
    f.obj.scale.setScalar(THREE.MathUtils.lerp(f.scaleFrom, f.scaleTo ?? f.scaleFrom, e))
    if (p >= 1) { flights.splice(i, 1); f.done() }
  }

  for (const [bin, v] of bounces) {
    const n = v + dt / 0.28
    applyPile(bin.userData.ingredientId as ProduceId, 1 + 0.05 * Math.sin(Math.min(1, n) * Math.PI))
    if (n >= 1) bounces.delete(bin); else bounces.set(bin, n)
  }

  hoverClock += dt
  if (hoverClock > 0.1) { hoverClock = 0; updateHover() }
  if (hovered) outlineMaterial.opacity = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 7))

  const clerk = animated.clerk
  if (clerk) {
    // gaze detection: staring at the clerk for ~2.2s triggers a wave, then wait for the player to look away
    camera.getWorldDirection(gazeDir)
    clerk.getWorldPosition(gazeTo); gazeTo.y += 2.6 * 1.3 * 0.9
    camera.getWorldPosition(gazeFrom)
    gazeTo.sub(gazeFrom)
    const dist = gazeTo.length()
    const looking = dist < 22 && gazeDir.dot(gazeTo.normalize()) > 0.985
    if (looking) { if (wave.state === 'idle') { wave.stare += dt; if (wave.stare > 2.2) { wave.state = 'waving'; wave.t = 0; wave.stare = 0 } } }
    else { wave.stare = Math.max(0, wave.stare - dt * 2); if (wave.state === 'done' && wave.stare === 0) wave.state = 'idle' }
    const arm = clerk.userData.arm as THREE.Object3D | undefined
    let raise = 0; let wag = 0
    if (wave.state === 'waving') {
      wave.t += dt
      const k = Math.min(wave.t / 0.4, 1, (2.6 - wave.t) / 0.4)
      raise = Math.max(0, k)
      wag = Math.sin(wave.t * 11) * 0.35 * raise
      if (wave.t > 2.6) wave.state = 'done'
    }
    if (arm) arm.rotation.set(THREE.MathUtils.lerp(0.9, 0.05, raise), 0, THREE.MathUtils.lerp(-0.35, -2.55, raise) + wag)
    const rightArmBone = clerk.userData.rightArmBone as THREE.Object3D | undefined
    const rightArmRest = clerk.userData.rightArmRest as THREE.Euler | undefined
    if (rightArmBone && rightArmRest) {
      rightArmBone.rotation.set(
        THREE.MathUtils.lerp(rightArmRest.x, rightArmRest.x - 1.8, raise),
        rightArmRest.y,
        THREE.MathUtils.lerp(rightArmRest.z, rightArmRest.z - 0.6, raise) + wag,
      )
    }
    clerk.position.y = CLERK_BASE_Y + Math.sin(t * 1.7) * 0.012
    clerk.rotation.z = Math.sin(t * 0.9) * 0.012
    clerk.rotation.y = Math.sin(t * 0.6) * 0.04 + (raise ? Math.sin(wave.t * 3) * 0.04 : 0)
  }
  renderer.render(scene, camera)
}
let hoverClock = 0
const gazeDir = new THREE.Vector3(); const gazeTo = new THREE.Vector3(); const gazeFrom = new THREE.Vector3()
const wave = { state: 'idle' as 'idle' | 'waving' | 'done', stare: 0, t: 0 }

let fpsEl: HTMLElement | null = null
if (params.has('fps')) {
  fpsEl = document.createElement('div')
  fpsEl.style.cssText = 'position:absolute;z-index:9;left:50%;top:8px;transform:translateX(-50%);background:#000a;color:#fff;font:12px monospace;padding:4px 8px;border-radius:6px'
  app.append(fpsEl)
}
const reportFrame = frameReporter('grocer', renderer)
let previousFrame = performance.now()
let fpsFrames = 0; let fpsT = performance.now()
let startupReadyReported = false
let startupReadyTimer = 0
const reportGrocerReady = () => {
  if (disposed || startupReadyReported) return
  startupReadyReported = true
  window.clearTimeout(startupReadyTimer)
  renderer.shadowMap.needsUpdate = true
  requestAnimationFrame(markSceneReady)
}
renderer.setAnimationLoop(() => {
  if (document.hidden || useGameStore.getState().menuOpen) return
  const now = performance.now()
  const milliseconds = now - previousFrame
  previousFrame = now
  frame()
  reportGrocerReady()
  if (resolution.sample(milliseconds)) renderer.setPixelRatio(resolution.ratio)
  reportFrame(milliseconds)
  if (fpsEl && ++fpsFrames === 30) { const now = performance.now(); fpsEl.textContent = `${(30000 / (now - fpsT)).toFixed(0)} fps · ${renderer.info.render.calls} calls · ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris`; fpsT = now; fpsFrames = 0 }
})

const onResize = () => {
  const aspect = innerWidth / Math.max(1, innerHeight)
  camera.aspect = aspect
  camera.fov = grocerFov(aspect)
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(resolution.ratio)
  renderer.setSize(innerWidth, innerHeight)
}
window.addEventListener('resize', onResize)

// sculpt runtime contract: named assemblies and actions for downstream animation
const named = new Map<string, THREE.Object3D>()
root.traverse(o => { if (o.name) named.set(o.name, o) })
root.userData.sculptRuntime = { parts: [...named.keys()], actions: ['walk', 'look', 'add-to-cart', 'return-to-shelf', 'checkout', 'leave-shop'], cart }

if (DEV) (window as unknown as { __grocer: unknown }).__grocer = { me, inCart, stock, hoveredId: () => hovered?.userData.ingredientId, outlineVisible: () => !!hovered && (hovered.userData.outline as THREE.Object3D).visible, pileScale: (id: ProduceId) => (binOf(id).userData.pile as THREE.Object3D).scale.toArray(), nearCounter: () => nearCounter, coins: () => coins, wave, clerk: () => animated.clerk }
const onThemeChange = () => setNight(isNight())
window.addEventListener('cozy-theme-change', onThemeChange)
const unsubLighting = useSceneLighting.subscribe((state, previous) => {
  const theme = night ? 'night' : 'day'
  if (state.profiles.grocer[theme] !== previous.profiles.grocer[theme]) setNight(night)
})
saveNight(isNight())
const demo = params.get('demo')
const demoTimers: number[] = []
if (demo) demo.split(',').forEach((id, i) => demoTimers.push(window.setTimeout(() => { if (!disposed) addToCart(id as ProduceId) }, 700 + i * 160)))

renderer.shadowMap.needsUpdate = true
refreshHud()
const startupTextures = new Set<THREE.Texture>()
scene.traverse(object => {
  if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Sprite)) return
  for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) startupTextures.add(value)
  }
})
for (const texture of startupTextures) renderer.initTexture(texture)
startupReadyTimer = window.setTimeout(reportGrocerReady, 2400)

return () => {
  disposed = true
  window.clearInterval(coinAnim)
  window.clearTimeout(toastTimer)
  window.clearTimeout(startupReadyTimer)
  demoTimers.forEach(id => window.clearTimeout(id))
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', onBlur)
  window.removeEventListener('resize', onResize)
  window.removeEventListener('cozy-theme-change', onThemeChange)
  unsubLighting()
  renderer.setAnimationLoop(null)
  renderer.forceContextLoss()
  renderer.dispose()
  renderer.domElement.remove()
  fpsEl?.remove()
}
}
