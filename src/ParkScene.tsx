import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { memo, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { BackSide, BufferAttribute, CanvasTexture, Color, DirectionalLight, FogExp2, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, PCFSoftShadowMap, Plane, Points, PointsMaterial, Raycaster, ShaderMaterial, SRGBColorSpace, BufferGeometry, Vector2, Vector3, type Group, type PerspectiveCamera } from 'three'
import type { Movement } from './Hud'
import { Chibi, CHAR_SCALE } from './ParkCharacter'
import { ParkProps, nightRef } from './ParkProps'
import { VIEW_FOV, VIEW_POSITION, VIEW_TARGET, PATH_HALF_WIDTH, REF_W, groundHeight, pathCenterlines, portals, toWorld, type Px } from './parkLayout'
import { ParkSim, type Context } from './parkSim'
import { markSceneReady } from './sceneLifecycle'
import { frameReporter, ResolutionBudget } from './renderPerformance'
import { useSceneLighting } from './sceneLighting'
import { lampBrightness } from './parkShared'

export type ParkControls = { interact: () => void; wave: () => void }

type Props = {
  movement: RefObject<Movement>
  night: boolean
  controls: RefObject<ParkControls | null>
  onContext: (context: Context) => void
  onPortal: (id: 'grocer' | 'tea' | 'garden') => void
}

const GROUND = { minX: -36, maxX: 36, minZ: -10.8, maxZ: 22, ppu: 26 }

function makeGroundTexture() {
  const w = (GROUND.maxX - GROUND.minX) * GROUND.ppu
  const h = (GROUND.maxZ - GROUND.minZ) * GROUND.ppu
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const map = (x: number, z: number): [number, number] => [(x - GROUND.minX) * GROUND.ppu, (z - GROUND.minZ) * GROUND.ppu]
  const mapPx = (p: Px) => { const q = toWorld(p); return map(q.x, q.z) }
  ctx.fillStyle = '#9ea957'
  ctx.fillRect(0, 0, w, h)
  // soft, deterministic grass mottling: golden-hour olive-sage drifts
  for (let i = 0; i < 220; i++) {
    const x = ((i * 9301 + 49297) % 233280) / 233280 * w
    const y = ((i * 7919 + 1237) % 104729) / 104729 * h
    const r = (90 + (i % 7) * 26) * (GROUND.ppu / 26)
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    const c = i % 3 === 0 ? '176,184,102' : i % 3 === 1 ? '132,148,74' : '192,196,112'
    g.addColorStop(0, `rgba(${c},0.34)`)
    g.addColorStop(1, `rgba(${c},0)`)
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // fine blade-like speckle
  for (let i = 0; i < 9000; i++) {
    const x = ((i * 15485863) % 7919) / 7919 * w
    const y = ((i * 32452843) % 6007) / 6007 * h
    ctx.fillStyle = i % 2 ? 'rgba(92,108,46,0.12)' : 'rgba(218,214,142,0.14)'
    ctx.fillRect(x, y, 1, 3)
  }
  const ellipse = (px: Px, rx: number, ry: number, fill: string) => {
    const [cx, cy] = mapPx(px)
    ctx.fillStyle = fill
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * GROUND.ppu, ry * GROUND.ppu, 0, 0, Math.PI * 2); ctx.fill()
  }
  // central island rim + lawn
  ellipse([800, 345], 7.6, 4.6, '#8f9d52')
  ellipse([800, 340], 7.2, 4.3, '#a8b262')
  const stroke = (width: number, color: string | CanvasPattern) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width * GROUND.ppu
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const line of pathCenterlines) {
      const pts = line.map(mapPx)
      ctx.beginPath()
      ctx.moveTo(...pts[0])
      for (let i = 1; i < pts.length - 1; i++) {
        const mid = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], mid[0], mid[1])
      }
      ctx.lineTo(...pts[pts.length - 1])
      ctx.stroke()
    }
  }
  ctx.save()
  ctx.shadowColor = 'rgba(105,112,52,0.55)'
  ctx.shadowBlur = 24
  stroke(PATH_HALF_WIDTH * 2 + 0.3, '#d7b390')
  ctx.restore()
  stroke(PATH_HALF_WIDTH * 2 + 0.14, '#e7c5a2')
  const grain = document.createElement('canvas')
  grain.width = grain.height = 96
  const gc = grain.getContext('2d')!
  gc.fillStyle = '#ebd0b0'
  gc.fillRect(0, 0, 96, 96)
  for (let i = 0; i < 260; i++) {
    gc.fillStyle = i % 3 === 0 ? 'rgba(255,242,222,0.65)' : i % 3 === 1 ? 'rgba(216,178,142,0.5)' : 'rgba(186,150,118,0.4)'
    gc.beginPath(); gc.arc(((i * 37) % 96), ((i * 59) % 96), 0.8 + (i % 3) * 0.5, 0, Math.PI * 2); gc.fill()
  }
  stroke(PATH_HALF_WIDTH * 2, ctx.createPattern(grain, 'repeat')!)
  ellipse([445, 108], 3.05, 2.45, '#e2c09d')
  ellipse([445, 108], 2.9, 2.3, '#edd0b0')
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function Ground() {
  const texture = useMemo(makeGroundTexture, [])
  useEffect(() => () => texture.dispose(), [texture])
  const w = GROUND.maxX - GROUND.minX
  const h = GROUND.maxZ - GROUND.minZ
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(GROUND.minX + GROUND.maxX) / 2, 0, (GROUND.minZ + GROUND.maxZ) / 2]} receiveShadow>
    <planeGeometry args={[w, h]} />
    <meshStandardMaterial map={texture} roughness={1} />
  </mesh>
}

function Hills() {
  // Layered rolling golden-hour hills matching Park_final.webp
  const hills: [number, number, number, number, number, number, string][] = [
    // Foreground soft olive-sage hills
    [-12, -1.6, -12.2, 9.5, 2.6, 4.5, '#99a85d'],
    [2, -1.7, -13.5, 13.5, 3.2, 5.2, '#96a65e'],
    [15, -1.5, -12.6, 10.5, 2.9, 4.8, '#95a55b'],
    // Mid-ground sage ridges
    [-18, -1.2, -18.5, 12.0, 3.8, 5.0, '#8ba072'],
    [0, -1.3, -19.5, 15.0, 4.2, 5.5, '#8c9f78'],
    [19, -1.1, -18.8, 12.5, 4.0, 5.0, '#899e75'],
    // Distant misty blue-green horizon ridges
    [-22, -0.8, -26.5, 14.0, 4.8, 5.5, '#92a5a4'],
    [-3, -0.9, -28.0, 16.5, 5.2, 6.0, '#99abac'],
    [16, -0.7, -27.2, 15.0, 5.0, 5.5, '#93a6a6'],
  ]
  return <>{hills.map(([x, y, z, rx, ry, rz, color], i) => <mesh key={i} position={[x, y, z]} scale={[rx, ry, rz]}><sphereGeometry args={[1, 28, 16]} /><meshStandardMaterial color={color} roughness={1} /></mesh>)}</>
}

const dayFog = new Color('#f6e6c8')
const tmpColor = new Color()

function Lighting({ night }: { night: boolean }) {
  const sun = useRef<DirectionalLight>(null)
  const rim = useRef<DirectionalLight>(null)
  const hemi = useRef<HemisphereLight>(null)
  const { scene, gl } = useThree()
  const profiles = useSceneLighting(state => state.profiles.park)
  const colors = useMemo(() => ({
    daySun: new Color(profiles.day.sunColor), nightSun: new Color(profiles.night.sunColor),
    dayHemi: new Color(profiles.day.ambientColor), nightHemi: new Color(profiles.night.ambientColor),
    dayFog: new Color(profiles.day.fogColor), nightFog: new Color(profiles.night.fogColor),
  }), [profiles])
  useEffect(() => {
    const settings = profiles[night ? 'night' : 'day']
    gl.domElement.style.filter = `saturate(${settings.saturation}) contrast(${settings.contrast})`
  }, [gl, profiles, night])
  useEffect(() => {
    scene.fog = new FogExp2(dayFog.getHex(), 0.011)
    return () => { scene.fog = null }
  }, [scene])
  useFrame((_, dt) => {
    nightRef.current += ((night ? 1 : 0) - nightRef.current) * Math.min(1, dt * 2.5)
    const n = nightRef.current
    const { day, night: dark } = profiles
    gl.toneMappingExposure = MathUtils.lerp(day.exposure, dark.exposure, n)
    scene.environmentIntensity = 0.55 * MathUtils.lerp(day.environment, dark.environment, n)
    lampBrightness.current = MathUtils.lerp(day.lamps, dark.lamps, n)
    if (sun.current) { sun.current.intensity = (2.1 - 1.5 * n) * MathUtils.lerp(day.sun, dark.sun, n); sun.current.color.lerpColors(colors.daySun, colors.nightSun, n) }
    if (rim.current) rim.current.intensity = (0.45 - 0.25 * n) * MathUtils.lerp(day.ambient, dark.ambient, n)
    if (hemi.current) { hemi.current.intensity = (1.0 - 0.55 * n) * MathUtils.lerp(day.ambient, dark.ambient, n); hemi.current.color.lerpColors(colors.dayHemi, colors.nightHemi, n); hemi.current.groundColor.set('#b9c878').lerp(tmpColor.set('#2a3558'), n) }
    if (scene.fog) (scene.fog as FogExp2).color.lerpColors(colors.dayFog, colors.nightFog, n)
  })
  return <>
    <hemisphereLight ref={hemi} args={['#fff3d8', '#b9c878', 1.0]} />
    <directionalLight ref={sun} position={[12, 15, 6]} intensity={2.1} color="#ffdcb8" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0003} shadow-normalBias={0.04} shadow-radius={6} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={55} />
    <directionalLight ref={rim} position={[-10, 6, -8]} intensity={0.45} color="#cfe0ff" />
    <Environment resolution={64} frames={1} environmentIntensity={0.55}>
      <Lightformer form="rect" intensity={2.4} color="#fff0d0" position={[6, 8, 4]} scale={[14, 8, 1]} rotation-x={-Math.PI / 3} />
      <Lightformer form="rect" intensity={1.2} color="#d8ecff" position={[-8, 5, -4]} scale={[10, 6, 1]} rotation-y={Math.PI / 3} />
      <Lightformer form="circle" intensity={1.4} color="#ffd9a0" position={[0, 2, 9]} scale={8} />
    </Environment>
  </>
}

const skyMaterial = () => new ShaderMaterial({
  side: BackSide,
  depthWrite: false,
  fog: false,
  uniforms: { top: { value: new Color('#6dbdf0') }, mid: { value: new Color('#bfe3f5') }, low: { value: new Color('#fdeccb') } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'varying vec3 vDir; uniform vec3 top; uniform vec3 mid; uniform vec3 low; void main(){ float h = clamp(vDir.y, 0.0, 1.0); vec3 c = mix(low, mid, smoothstep(0.0, 0.05, h)); c = mix(c, top, smoothstep(0.03, 0.2, h)); gl_FragColor = vec4(c, 1.0); }',
})
const skyDay = { top: new Color('#b4b6d8'), mid: new Color('#e5c7d0'), low: new Color('#fae1c4') }
const skyNight = { top: new Color('#0d1638'), mid: new Color('#27386f'), low: new Color('#4b5a96') }

function Sky() {
  const material = useMemo(skyMaterial, [])
  const stars = useRef<Points>(null)
  const dome = useRef<Group>(null)
  const starGeometry = useMemo(() => {
    const positions = new Float32Array(260 * 3)
    for (let i = 0; i < 260; i++) {
      const a = (i * 2.399) % (Math.PI * 2)
      const y = 0.12 + ((i * 7919) % 1000) / 1000 * 0.85
      const r = Math.sqrt(1 - y * y)
      positions.set([Math.cos(a) * r * 95, y * 95, Math.sin(a) * r * 95 - 20], i * 3)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(positions, 3))
    return g
  }, [])
  const starMaterial = useMemo(() => new PointsMaterial({ color: '#fff6d0', size: 0.9, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }), [])
  useFrame(({ camera }) => {
    dome.current?.position.copy(camera.position)
    const n = nightRef.current
    for (const key of ['top', 'mid', 'low'] as const) material.uniforms[key].value.lerpColors(skyDay[key], skyNight[key], n)
    starMaterial.opacity = MathUtils.clamp((n - 0.4) * 1.6, 0, 1)
  })
  return <>
    <group ref={dome}>
      <mesh material={material} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[100, 24, 16]} /></mesh>
      <points ref={stars} geometry={starGeometry} material={starMaterial} renderOrder={-9} frustumCulled={false} />
    </group>
  </>
}

function Clouds() {
  const group = useRef<Group>(null)
  const material = useMemo(() => new MeshBasicMaterial({ color: '#ffece0', transparent: true, opacity: 0.92, fog: false, depthWrite: false }), [])
  const clouds = useMemo(() => [[-26, 20, -42, 1.2], [6, 24, -48, 1.5], [30, 18, -40, 1.0], [-6, 15, -38, 0.8], [46, 26, -50, 1.3]] as const, [])
  useFrame(({ clock }, dt) => {
    material.opacity = 0.92 * (1 - nightRef.current * 0.75)
    group.current?.children.forEach((c, i) => { c.position.x += dt * (0.25 + i * 0.05); if (c.position.x > 60) c.position.x = -60 })
    void clock
  })
  return <group ref={group}>
    {clouds.map(([x, y, z, s], i) => <group key={i} position={[x, y, z]} scale={s * 2.2}>
      {[[0, 0, 0, 2.2], [-2, -0.3, 0.2, 1.5], [2.1, -0.25, 0, 1.7], [0.6, 0.7, 0, 1.4], [-0.9, 0.4, 0, 1.2]].map(([cx, cy, cz, r], k) => <mesh key={k} position={[cx, cy, cz]} scale={[1, 0.62, 0.7]} material={material}><sphereGeometry args={[r, 16, 10]} /></mesh>)}
    </group>)}
  </group>
}

/** Wide screens frame the whole park; narrow ones zoom in and follow the player. */
function CameraRig({ sim }: { sim: ParkSim }) {
  const { camera, size } = useThree()
  const target = useRef(new Vector3(...VIEW_TARGET))
  const goal = useMemo(() => new Vector3(), [])
  const first = useRef(true)
  const framing = useMemo(() => {
    const aspect = size.width / size.height
    const dist = new Vector3(...VIEW_POSITION).distanceTo(new Vector3(...VIEW_TARGET))
    const baseTan = Math.tan((VIEW_FOV * Math.PI) / 360)
    const wideWidth = 2 * baseTan * Math.max(aspect, REF_W / 768) * dist
    // share of the park width that stays visible: 1 on desktop, ~0.42 on a phone
    const share = aspect >= REF_W / 768 ? 1 : MathUtils.lerp(0.34, 1, MathUtils.smoothstep(aspect, 0.45, 1.6))
    const width = (aspect >= REF_W / 768 ? 2 * baseTan * aspect * dist : wideWidth) * share
    const tanHalf = width / (2 * aspect * dist)
    const follow = Math.max(0.22, 1 - MathUtils.smoothstep(share, 0.85, 1))
    const halfW = width / 2
    const maxX = Math.max(0, 14.2 - halfW)
    return { fov: (Math.atan(tanHalf) * 360) / Math.PI, follow, maxX }
  }, [size.width, size.height])
  useEffect(() => {
    const cam = camera as PerspectiveCamera
    cam.fov = framing.fov
    cam.updateProjectionMatrix()
  }, [camera, framing.fov])
  useFrame((_, dt) => {
    const cam = camera as PerspectiveCamera
    const { follow, maxX } = framing
    const p = sim.player
    goal.set(
      MathUtils.lerp(VIEW_TARGET[0], MathUtils.clamp(p.x + 0.4, -maxX, maxX), follow),
      VIEW_TARGET[1],
      MathUtils.lerp(VIEW_TARGET[2], MathUtils.clamp(p.z - 2.4, -4.2, 3.2), follow),
    )
    if (first.current) { target.current.copy(goal); first.current = false } else target.current.lerp(goal, 1 - Math.exp(-dt * 4))
    cam.position.set(target.current.x + (VIEW_POSITION[0] - VIEW_TARGET[0]), VIEW_POSITION[1], target.current.z + (VIEW_POSITION[2] - VIEW_TARGET[2]))
    cam.lookAt(target.current)
  })
  return null
}

const goldMaterial = (opacity: number) => new MeshBasicMaterial({ color: '#ffcf4a', transparent: true, opacity, depthWrite: false, toneMapped: false })

/** Concentric golden rings that pulse outwards, as in the reference video. */
function PulseRings({ position, radius, rings = 3, speed = 0.55 }: { position: [number, number, number]; radius: number; rings?: number; speed?: number }) {
  const meshes = useRef<(Mesh | null)[]>([])
  const materials = useMemo(() => Array.from({ length: rings }, () => goldMaterial(0.8)), [rings])
  useFrame(({ clock }) => {
    meshes.current.forEach((mesh, i) => {
      if (!mesh) return
      const t = (clock.elapsedTime * speed + i / rings) % 1
      mesh.scale.setScalar(0.35 + t * 0.65)
      materials[i].opacity = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.85
    })
  })
  return <group position={position} rotation={[-Math.PI / 2, 0, 0]}>
    {materials.map((material, i) => <mesh key={i} ref={el => { meshes.current[i] = el }} material={material}><ringGeometry args={[radius * 0.96, radius, 64]} /></mesh>)}
  </group>
}

function ClickMarker({ sim }: { sim: ParkSim }) {
  const group = useRef<Group>(null)
  const ring = useRef<Mesh>(null)
  const disc = useRef<Mesh>(null)
  const discMaterial = useMemo(() => goldMaterial(0.3), [])
  const ringMaterial = useMemo(() => goldMaterial(0.95), [])
  useFrame(({ clock }) => {
    const g = group.current
    if (!g) return
    const d = sim.destination
    g.visible = d !== null
    if (!d) return
    g.position.set(d.x, groundHeight(d.x, d.z) + 0.04, d.z)
    const pulse = (Math.sin(clock.elapsedTime * 5) + 1) / 2
    ring.current?.scale.setScalar(0.85 + pulse * 0.3)
    discMaterial.opacity = 0.2 + pulse * 0.25
    ringMaterial.opacity = 0.65 + pulse * 0.3
    disc.current?.scale.setScalar(0.9 + pulse * 0.15)
  })
  return <group ref={group} rotation={[-Math.PI / 2, 0, 0]} visible={false} position={[0, 0.04, 0]}>
    <group>
      <mesh ref={disc} material={discMaterial}><circleGeometry args={[0.55, 32]} /></mesh>
      <mesh ref={ring} material={ringMaterial}><ringGeometry args={[0.5, 0.62, 40]} /></mesh>
    </group>
  </group>
}

function PlayerBadge({ sim }: { sim: ParkSim }) {
  const group = useRef<Group>(null)
  const material = useMemo(() => new MeshBasicMaterial({ color: '#ffc93c', toneMapped: false }), [])
  useFrame(({ clock }) => {
    const g = group.current
    if (!g) return
    const p = sim.player
    g.position.set(p.x, p.y + 2.55 * (CHAR_SCALE / 1.12) * 0.82 - sim.player.sit * 0.46 + Math.sin(clock.elapsedTime * 2.4) * 0.1, p.z)
    g.rotation.y = clock.elapsedTime * 1.6
  })
  return <group ref={group}>
    <mesh scale={[0.75, 1.15, 0.75]} material={material}><octahedronGeometry args={[0.2, 0]} /></mesh>
    <mesh scale={[0.75, 1.15, 0.75]}><octahedronGeometry args={[0.28, 0]} /><meshBasicMaterial color="#ffe28a" transparent opacity={0.25} depthWrite={false} toneMapped={false} /></mesh>
  </group>
}

const BOOK_POSITION = new Vector3()

function Reader({ sim }: { sim: ParkSim }) {
  const book = useRef<Mesh>(null)
  const reader = sim.npcs.find(n => n.actor.id === 'reader')!.actor
  useFrame(() => {
    if (!book.current) return
    book.current.visible = reader.visible && reader.sit > 0.7
    BOOK_POSITION.set(Math.sin(reader.yaw) * 0.3 + reader.x, reader.y + 0.76, Math.cos(reader.yaw) * 0.3 + reader.z)
    book.current.position.copy(BOOK_POSITION)
    book.current.rotation.y = reader.yaw
  })
  return <mesh ref={book} rotation={[0.5, 0, 0]}><boxGeometry args={[0.32, 0.04, 0.24]} /><meshStandardMaterial color="#f6efe0" /></mesh>
}

function World({ movement, night, controls, onContext, onPortal }: Props) {
  const sim = useMemo(() => new ParkSim(), [])
  const { camera, gl } = useThree()
  const callbacks = useRef({ onContext, onPortal })
  callbacks.current = { onContext, onPortal }
  const lastContext = useRef('')
  const actors = sim.actors

  useEffect(() => {
    sim.onPortal = id => callbacks.current.onPortal(id)
    controls.current = { interact: () => sim.interact(), wave: () => sim.wave() }
    if (import.meta.env.DEV) Object.assign(window, { __park: sim })
    return () => { controls.current = null; if (import.meta.env.DEV) Reflect.deleteProperty(window, '__park') }
  }, [sim, controls])

  useEffect(() => {
    const raycaster = new Raycaster()
    const plane = new Plane(new Vector3(0, 1, 0), 0)
    const hit = new Vector3()
    const pointer = new Vector2()
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return
      const rect = gl.domElement.getBoundingClientRect()
      camera.updateMatrixWorld()
      raycaster.setFromCamera(pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1), camera)
      plane.constant = 0
      if (raycaster.ray.intersectPlane(plane, hit)) {
        for (let i = 0; i < 3; i++) {
          plane.constant = -groundHeight(hit.x, hit.z)
          if (!raycaster.ray.intersectPlane(plane, hit)) break
        }
        sim.clickGround(hit.x, hit.z)
      }
    }
    gl.domElement.addEventListener('pointerdown', down)
    return () => gl.domElement.removeEventListener('pointerdown', down)
  }, [camera, gl, sim])

  useFrame((_, dt) => {
    sim.update(dt, movement.current)
    const context = sim.context()
    const key = `${context.action}|${context.portal}|${context.canWave}`
    if (key !== lastContext.current) { lastContext.current = key; callbacks.current.onContext(context) }
  })

  return <>
    <CameraRig sim={sim} />
    <Lighting night={night} />
    <Sky />
    <Clouds />
    <Hills />
    <Ground />
    <ParkProps />
    {portals.filter(p => p.id !== 'garden').map(p => { const c = toWorld([p.u, p.v]); return <PulseRings key={p.id} position={[c.x, 0.05, c.z]} radius={p.radius} /> })}
    <ClickMarker sim={sim} />
    {actors.map(actor => <Chibi key={actor.id} actor={actor} />)}
    <PlayerBadge sim={sim} />
    <Reader sim={sim} />
  </>
}

export const ParkScene = memo(function ParkScene(props: Props) {
  const [ambientOcclusion, setAmbientOcclusion] = useState(true)
  return <Canvas shadows={{ type: PCFSoftShadowMap }} camera={{ position: VIEW_POSITION, fov: VIEW_FOV, near: 1, far: 220 }} dpr={[0.6, 1.25]} gl={{ antialias: false, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.outputColorSpace = SRGBColorSpace; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; gl.info.autoReset = false }}>
    <World {...props} />
    <SceneReady />
    <RenderBudget onAmbientOcclusion={setAmbientOcclusion} />
    <EffectComposer multisampling={0}>
      {ambientOcclusion && <N8AO halfRes aoRadius={0.7} distanceFalloff={1.2} intensity={2.2} quality="low" color="#3d2a14" />}
      <Bloom mipmapBlur luminanceThreshold={1.0} luminanceSmoothing={0.3} intensity={0.35} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <Vignette offset={0.25} darkness={0.35} />
    </EffectComposer>
  </Canvas>
})

function RenderBudget({ onAmbientOcclusion }: { onAmbientOcclusion: (enabled: boolean) => void }) {
  const { gl, setDpr } = useThree()
  const budget = useMemo(() => new ResolutionBudget(devicePixelRatio), [])
  const report = useMemo(() => frameReporter('park', gl), [gl])
  useFrame((_, dt) => {
    if (document.hidden) return
    if (budget.sample(dt * 1000)) {
      setDpr(budget.ratio)
      onAmbientOcclusion(budget.ratio >= 0.95)
    }
    report(dt * 1000)
    gl.info.reset()
  })
  return null
}

function SceneReady() {
  const frames = useRef(0)
  useFrame(() => { if (++frames.current === 2) markSceneReady() })
  return null
}
