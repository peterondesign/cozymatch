import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import type { CafeRenderState } from './sceneRenderer'

// Preload forma-3d generated tableware & Replicate Disney-style hero GLBs
const FORMA_GLBS = [
  '/assets/cafe/chawan.glb',
  '/assets/cafe/matcha-tin.glb',
  '/assets/cafe/wooden-tray.glb',
  '/assets/cafe/iced-glass.glb',
  '/assets/cafe/cup-rack.glb',
  '/assets/cafe/tea-cup.glb',
  '/assets/cafe/milk-pitcher.glb',
  '/assets/cafe/open-sign.glb',
  '/assets/cafe/maneki-neko.glb',
  '/assets/cafe/blossom-vase.glb',
  '/assets/cafe/customer-kenji.glb',
  '/assets/cafe/customer-aya.glb',
]
FORMA_GLBS.forEach(p => useGLTF.preload(p))

function makeWoodTexture(baseHex: string, streakHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = baseHex
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 64; i++) {
    g.strokeStyle = i % 2 === 0 ? streakHex : 'rgba(255,244,210,0.09)'
    g.lineWidth = 1.5 + (i % 3)
    const y = (i / 64) * 512
    g.beginPath()
    g.moveTo(0, y)
    g.bezierCurveTo(170, y + Math.sin(i) * 8, 340, y - Math.cos(i) * 8, 512, y)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeOpenTextTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#7b4d28'
  g.fillRect(0, 0, 512, 256)
  g.strokeStyle = '#d9ae74'
  g.lineWidth = 8
  g.strokeRect(18, 18, 476, 220)
  g.fillStyle = '#fff5dc'
  g.font = 'italic 700 132px Georgia, serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('Open', 256, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeTowelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#f3e9d3'
  g.fillRect(0, 0, 256, 256)
  g.fillStyle = '#b4c28e'
  g.fillRect(0, 200, 256, 20)
  g.fillStyle = '#9db073'
  g.beginPath()
  g.moveTo(128, 155)
  g.bezierCurveTo(88, 115, 92, 68, 128, 55)
  g.bezierCurveTo(164, 68, 168, 115, 128, 155)
  g.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Helper that clones a loaded GLB scene and enables soft shadows. */
function GlbModel({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  glass = false,
}: {
  url: string
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number | [number, number, number]
  glass?: boolean
}) {
  const { scene } = useGLTF(url)
  const cloned = useMemo(() => {
    const root = scene.clone(true)
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        mesh.castShadow = !glass
        mesh.receiveShadow = true
        if (glass) {
          mesh.material = new THREE.MeshPhysicalMaterial({
            color: '#eef9ff',
            roughness: 0.08,
            metalness: 0,
            transmission: 0.72,
            transparent: true,
            opacity: 0.52,
            thickness: 0.25,
          })
        }
      }
    })
    return root
  }, [scene, glass])
  return <primitive object={cloned} position={position} rotation={rotation} scale={scale} />
}

/** Loads a GLB, grounds its bottom at y=0, centers X/Z, and scales to targetHeight. */
function NormalizedGlb({
  url,
  targetHeight,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: {
  url: string
  targetHeight: number
  position?: [number, number, number]
  rotation?: [number, number, number]
}) {
  const { scene } = useGLTF(url)
  const normalized = useMemo(() => {
    const root = new THREE.Group()
    const cloned = scene.clone(true)
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
    const box = new THREE.Box3().setFromObject(cloned)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)
    const scale = size.y > 0.0001 ? targetHeight / size.y : 1
    cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale)
    cloned.scale.setScalar(scale)
    root.add(cloned)
    return root
  }, [scene, targetHeight])
  return <primitive object={normalized} position={position} rotation={rotation} />
}

/** Painterly Disney/Ghibli park backdrop visible through the 3D window. */
function ParkBackdrop({ night }: { night: boolean }) {
  const [dayTex, nightTex] = useTexture(['/assets/cafe/park-day.webp', '/assets/cafe/park-night.webp'])
  useMemo(() => {
    dayTex.colorSpace = THREE.SRGBColorSpace
    nightTex.colorSpace = THREE.SRGBColorSpace
  }, [dayTex, nightTex])

  return (
    <mesh position={[0, 1.55, -5.2]}>
      <planeGeometry args={[14.2, 8.0]} />
      <meshBasicMaterial map={night ? nightTex : dayTex} toneMapped={false} />
    </mesh>
  )
}

/** Drifting 3D sakura petals outside the window. */
function SakuraPetals() {
  const groupRef = useRef<THREE.Group>(null)
  const seeds = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({
      x: (Math.sin(i * 12.7) * 0.5) * 7.5,
      y: 0.8 + (i % 7) * 0.52,
      z: -2.2 - (i % 4) * 0.55,
      speed: 0.25 + (i % 5) * 0.07,
      phase: i * 1.1,
    })),
    [],
  )

  useFrame(({ clock }) => {
    const g = groupRef.current
    if (!g) return
    const t = clock.getElapsedTime()
    g.children.forEach((child, idx) => {
      const s = seeds[idx]
      child.position.x = ((s.x + t * s.speed * 1.1 + 4.5) % 9) - 4.5
      child.position.y = 3.8 - ((t * s.speed + s.phase) % 3.4)
      child.rotation.set(t + s.phase, t * 1.3, s.phase)
    })
  })

  return (
    <group ref={groupRef}>
      {seeds.map((s, idx) => (
        <mesh key={idx} position={[s.x, s.y, s.z]} scale={[0.075, 0.045, 0.015]}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshStandardMaterial color="#ffbfd2" roughness={0.6} emissive="#ff9cb8" emissiveIntensity={0.18} />
        </mesh>
      ))}
    </group>
  )
}

/** Disney/Pixar-chibi 3D customer walking up to the window and reacting to steps. */
function Customer3D({ stateRef, customerId }: { stateRef: MutableRefObject<CafeRenderState>; customerId: string }) {
  const rootRef = useRef<THREE.Group>(null)
  const sparkleRef = useRef<THREE.Group>(null)
  const modelUrl = customerId === 'aya' || customerId === 'mio' || customerId === 'hana'
    ? '/assets/cafe/customer-aya.glb'
    : '/assets/cafe/customer-kenji.glb'

  useFrame(({ clock }) => {
    const s = stateRef.current
    const g = rootRef.current
    if (!g) return
    const t = clock.getElapsedTime()
    const p = Math.max(0, Math.min(1, s.customerPresence))
    g.visible = p > 0.02

    // Walk up from deep in the park (-4.0) to right behind the window sill (-1.35)
    const walkBob = s.customerWalking ? Math.abs(Math.sin(t * 9.5)) * 0.09 : Math.sin(t * 2.0) * 0.018
    const happyHop = s.customerMood === 'excited' ? Math.abs(Math.sin(t * 6.5)) * 0.08 : 0
    g.position.set((1 - p) * 0.35, -0.22 + walkBob + happyHop, -4.0 + p * 2.65)
    const sc = 0.64 + p * 0.36
    g.scale.setScalar(sc)
    // Trellis GLBs face -Z by default, so rotate by Math.PI to face the counter
    g.rotation.y = Math.PI + (s.customerWalking
      ? Math.sin(t * 4.8) * 0.08
      : s.customerMood === 'disappointed'
        ? Math.sin(t * 5) * 0.12
        : Math.sin(t * 1.1) * 0.03)

    if (sparkleRef.current) {
      sparkleRef.current.visible = s.customerMood === 'happy' || s.customerMood === 'excited'
      sparkleRef.current.rotation.y = t * 2.2
      sparkleRef.current.position.y = 2.05 + Math.sin(t * 4) * 0.05
    }
  })

  return (
    <group ref={rootRef} position={[0, -0.42, -1.35]}>
      <Suspense fallback={null}>
        <NormalizedGlb url={modelUrl} targetHeight={2.15} />
      </Suspense>
      {/* Joy sparkles */}
      <group ref={sparkleRef} position={[0.58, 2.05, 0.1]} visible={false}>
        <mesh>
          <octahedronGeometry args={[0.1, 0]} />
          <meshStandardMaterial color="#ffe46b" emissive="#ffd940" emissiveIntensity={1.6} />
        </mesh>
      </group>
    </group>
  )
}

/** 3D Maneki-neko lucky cat on the left window ledge (Replicate GLB). */
function ManekiNeko3D() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.getElapsedTime() * 2.6) * 0.035
  })
  return (
    <group ref={ref} position={[-2.42, 0.13, -0.52]} rotation={[0, 0.32, 0]}>
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.56, 0.08, 0.38]} />
        <meshStandardMaterial color="#b0763d" roughness={0.65} />
      </mesh>
      <Suspense fallback={null}>
        <NormalizedGlb url="/assets/cafe/maneki-neko.glb" targetHeight={0.68} position={[0, 0.08, 0]} />
      </Suspense>
    </group>
  )
}

/** 3D Cherry Blossom Vase (Replicate GLB). */
function BlossomVase3D({ position }: { position: [number, number, number] }) {
  return (
    <Suspense fallback={null}>
      <NormalizedGlb url="/assets/cafe/blossom-vase.glb" targetHeight={0.95} position={position} />
    </Suspense>
  )
}

/** Hanging 3D warm lantern with real PointLight & swaying cord. */
function HangingLantern3D({ position, phase, night }: { position: [number, number, number]; phase: number; night: boolean }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.getElapsedTime() * 1.2 + phase) * 0.04
  })
  return (
    <group ref={ref} position={position}>
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.72, 8]} />
        <meshStandardMaterial color="#5c3a1f" roughness={0.8} />
      </mesh>
      {/* Top & bottom wooden caps */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.36, 0.06, 0.36]} />
        <meshStandardMaterial color="#6d4524" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.44, 0]}>
        <boxGeometry args={[0.34, 0.06, 0.34]} />
        <meshStandardMaterial color="#6d4524" roughness={0.7} />
      </mesh>
      {/* Glowing amber glass core */}
      <mesh position={[0, -0.21, 0]}>
        <boxGeometry args={[0.28, 0.42, 0.28]} />
        <meshStandardMaterial
          color="#ffe38a"
          emissive="#ffbe44"
          emissiveIntensity={night ? 2.4 : 1.5}
          roughness={0.25}
        />
      </mesh>
      <pointLight
        position={[0, -0.22, 0.2]}
        color="#ffcf70"
        intensity={night ? 5.5 : 2.8}
        distance={6.5}
        decay={2}
      />
    </group>
  )
}

/** 3D Bamboo Chasen Whisk + live reactive vessel on the center prep mat. */
function PrepStation3D({ stateRef }: { stateRef: MutableRefObject<CafeRenderState> }) {
  const vesselGroupRef = useRef<THREE.Group>(null)
  const liquidRef = useRef<THREE.Mesh>(null)
  const foamRef = useRef<THREE.Mesh>(null)
  const whiskRef = useRef<THREE.Group>(null)
  const steamRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const s = stateRef.current
    const t = clock.getElapsedTime()

    if (vesselGroupRef.current) {
      vesselGroupRef.current.position.z = 0.06 - s.serveSlide * 0.55
      vesselGroupRef.current.rotation.y = s.bowlAngle
    }

    const done = s.completedSteps
    const prog = s.actionProgress
    const active = s.activeStepVisual

    // Live liquid fill height inside chawan or glass
    if (liquidRef.current) {
      const isBowl = s.recipe.vessel === 'bowl'
      const visible = isBowl
        ? done >= 1 || active === 'sift' || active === 'hotWater'
        : done >= 1 || active !== null
      liquidRef.current.visible = visible
      const fill = Math.min(1, Math.max(0.18, (done + prog * 0.85) / (s.recipe.steps.length - 1)))
      liquidRef.current.scale.y = fill
      liquidRef.current.position.y = isBowl ? 0.14 + fill * 0.14 : 0.08 + fill * 0.34
    }

    if (foamRef.current) {
      const showFoam = s.recipe.vessel === 'bowl'
        ? done >= 3 || active === 'whisk' || active === 'foam'
        : done >= 4 || active === 'pourMatcha'
      foamRef.current.visible = showFoam
      foamRef.current.rotation.y = t * 1.4
    }

    // Bamboo whisk animates inside the bowl during whisk/foam, otherwise rests beside mat
    if (whiskRef.current) {
      const whisking = active === 'whisk' || active === 'foam'
      if (whisking) {
        whiskRef.current.position.set(
          s.cursorX * 0.16 + Math.sin(t * 22) * 0.06,
          0.46 + Math.cos(t * 18) * 0.02,
          0.06 + s.cursorY * 0.08,
        )
        whiskRef.current.rotation.set(0.15, t * 4, Math.sin(t * 16) * 0.16)
      } else {
        whiskRef.current.position.set(0.72, 0.28, -0.05)
        whiskRef.current.rotation.set(0, 0, 0)
      }
    }

    // Gentle rising 3D steam puffs on hot drinks
    if (steamRef.current) {
      const hotReady = s.recipe.vessel === 'bowl' && (done >= 2 || active === 'hotWater')
      steamRef.current.visible = hotReady
      steamRef.current.children.forEach((p, idx) => {
        const phase = (t * 0.65 + idx * 0.33) % 1
        p.position.y = 0.56 + phase * 0.55
        p.position.x = Math.sin(t * 2 + idx * 2) * 0.07
        const sc = Math.sin(phase * Math.PI) * 0.11
        p.scale.setScalar(Math.max(0.001, sc))
      })
    }
  })

  const isBowl = stateRef.current.recipe.vessel === 'bowl'

  return (
    <group position={[0.1, 0.12, 0.15]}>
      {/* Center wooden + sage prep mat */}
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 0.05, 1.15]} />
        <meshStandardMaterial color="#b3783f" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.052, 0]} receiveShadow>
        <boxGeometry args={[2.32, 0.015, 0.98]} />
        <meshStandardMaterial color="#96a678" roughness={0.82} />
      </mesh>

      {/* Active 3D vessel (forma-3d chawan.glb or iced-glass.glb) */}
      <group ref={vesselGroupRef} position={[0, 0.06, 0.06]}>
        {isBowl ? (
          <>
            <GlbModel url="/assets/cafe/chawan.glb" scale={0.78} />
            <mesh ref={liquidRef} position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.37, 0.25, 0.22, 32]} />
              <meshStandardMaterial color="#7aa336" roughness={0.35} />
            </mesh>
            <mesh ref={foamRef} position={[0, 0.38, 0]} visible={false}>
              <cylinderGeometry args={[0.38, 0.38, 0.03, 32]} />
              <meshStandardMaterial color="#b9db6b" roughness={0.48} />
            </mesh>
          </>
        ) : (
          <>
            <GlbModel url="/assets/cafe/iced-glass.glb" scale={0.82} glass />
            <mesh ref={liquidRef} position={[0, 0.35, 0]}>
              <cylinderGeometry args={[0.27, 0.22, 0.64, 28]} />
              <meshStandardMaterial color={stateRef.current.recipe.layerColor ?? '#fff5df'} roughness={0.25} />
            </mesh>
            <mesh ref={foamRef} position={[0, 0.68, 0]} visible={false}>
              <cylinderGeometry args={[0.28, 0.27, 0.16, 28]} />
              <meshStandardMaterial color="#7aa838" roughness={0.3} />
            </mesh>
          </>
        )}
        {/* Rising 3D steam puffs */}
        <group ref={steamRef} visible={false}>
          {[0, 1, 2].map(i => (
            <mesh key={i}>
              <sphereGeometry args={[1, 10, 10]} />
              <meshStandardMaterial color="#fffdf5" transparent opacity={0.35} roughness={1} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 3D Bamboo Chasen Whisk */}
      <group ref={whiskRef} position={[0.72, 0.28, -0.05]}>
        <mesh position={[0, 0.18, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.085, 0.26, 16]} />
          <meshStandardMaterial color="#dfb35c" roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.06, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.14, 0.26, 18]} />
          <meshStandardMaterial color="#f1cf7a" roughness={0.62} />
        </mesh>
      </group>

      {/* forma-3d Matcha Tin */}
      <GlbModel url="/assets/cafe/matcha-tin.glb" position={[1.05, 0.06, -0.06]} scale={0.68} />
    </group>
  )
}

/** Full 3D Tea-House Counter Scene matching Counter 2.webp. */
function CafeWorld({ stateRef, night, customerId }: { stateRef: MutableRefObject<CafeRenderState>; night: boolean; customerId: string }) {
  const woodTex = useMemo(() => makeWoodTexture('#d89d58', 'rgba(112,64,24,0.22)'), [])
  const darkWoodTex = useMemo(() => makeWoodTexture('#9b6330', 'rgba(64,34,12,0.28)'), [])
  const openTex = useMemo(() => makeOpenTextTexture(), [])
  const towelTex = useMemo(() => makeTowelTexture(), [])
  const openSignRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    if (openSignRef.current) {
      openSignRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 1.1) * 0.03
    }
  })

  return (
    <>
      <color attach="background" args={[night ? '#1a233d' : '#c8dfb8']} />
      {/* Warm Disney/Pixar Golden-Hour Lighting */}
      <hemisphereLight args={[night ? '#7a94d6' : '#fff5dc', night ? '#2c1d12' : '#8a5d36', night ? 0.55 : 1.05]} />
      <directionalLight
        position={[3.5, 5.5, 4.2]}
        intensity={night ? 0.65 : 1.55}
        color={night ? '#b8ccff' : '#fff0cc'}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={4}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0005}
      />

      {/* Painterly Park Backdrop + Drifting 3D Petals */}
      <Suspense fallback={null}>
        <ParkBackdrop night={night} />
      </Suspense>
      <SakuraPetals />

      {/* 3D Expressive Customer */}
      <Customer3D stateRef={stateRef} customerId={customerId} />

      {/* 3D Tea-House Window Frame & Cedar Posts */}
      <group>
        {/* Left & Right Cedar Columns */}
        <mesh position={[-3.35, 1.8, -0.85]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 4.4, 0.55]} />
          <meshStandardMaterial map={darkWoodTex} roughness={0.72} />
        </mesh>
        <mesh position={[3.35, 1.8, -0.85]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 4.4, 0.55]} />
          <meshStandardMaterial map={darkWoodTex} roughness={0.72} />
        </mesh>
        {/* Top Beam */}
        <mesh position={[0, 3.25, -0.85]} castShadow receiveShadow>
          <boxGeometry args={[8.4, 0.65, 0.6]} />
          <meshStandardMaterial map={darkWoodTex} roughness={0.72} />
        </mesh>
        {/* Window Sill */}
        <mesh position={[0, 0.24, -0.85]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 0.16, 0.42]} />
          <meshStandardMaterial map={woodTex} roughness={0.62} />
        </mesh>

        {/* Scalloped Olive-Green Fabric Awning */}
        <group position={[0, 2.95, -0.42]}>
          {Array.from({ length: 11 }, (_, i) => (
            <mesh key={i} position={[-3.6 + i * 0.72, 0, 0]} rotation={[0.22, 0, 0]} castShadow>
              <cylinderGeometry args={[0.36, 0.36, 0.62, 16, 1, false, 0, Math.PI]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#79943d' : '#6c8634'} roughness={0.82} />
            </mesh>
          ))}
          {/* Glowing matcha leaf emblem on center valance */}
          <mesh position={[0, -0.14, 0.26]} rotation={[0, 0, -0.45]}>
            <torusGeometry args={[0.16, 0.025, 10, 24]} />
            <meshStandardMaterial color="#f5f8c8" emissive="#e4ff8f" emissiveIntensity={1.6} />
          </mesh>
        </group>

        {/* Swaying Warm Amber Lanterns */}
        <HangingLantern3D position={[-2.18, 2.55, -0.48]} phase={0} night={night} />
        <HangingLantern3D position={[2.18, 2.55, -0.48]} phase={1.4} night={night} />

        {/* Hanging Wooden "Open" Sign (forma-3d open-sign.glb) */}
        <group ref={openSignRef} position={[2.95, 1.55, -0.45]}>
          <Suspense fallback={null}>
            <GlbModel url="/assets/cafe/open-sign.glb" scale={0.72} />
          </Suspense>
          <mesh position={[0, 0, 0.042]}>
            <planeGeometry args={[0.82, 0.42]} />
            <meshStandardMaterial map={openTex} roughness={0.65} />
          </mesh>
        </group>
      </group>

      {/* Warm Oak Counter Surface & Front Apron */}
      <group>
        <mesh position={[0, 0.02, 0.15]} receiveShadow>
          <boxGeometry args={[9.2, 0.22, 2.15]} />
          <meshStandardMaterial map={woodTex} roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.82, 1.15]} receiveShadow>
          <boxGeometry args={[9.2, 1.6, 0.18]} />
          <meshStandardMaterial map={darkWoodTex} roughness={0.72} />
        </mesh>
        {/* Folded Tea Towel draped over right counter edge */}
        <mesh position={[1.95, 0.14, 0.92]} rotation={[-0.08, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.82, 0.03, 0.56]} />
          <meshStandardMaterial map={towelTex} roughness={0.88} />
        </mesh>
        <mesh position={[1.95, -0.22, 1.22]} castShadow>
          <boxGeometry args={[0.82, 0.72, 0.03]} />
          <meshStandardMaterial map={towelTex} roughness={0.88} />
        </mesh>
      </group>

      {/* Left Sill & Ingredient Tray (forma-3d wooden-tray.glb + existing grocer GLBs) */}
      <ManekiNeko3D />
      <BlossomVase3D position={[-2.95, 0.14, 0.12]} />
      <BlossomVase3D position={[3.05, 0.14, 0.05]} />

      <Suspense fallback={null}>
        <GlbModel url="/assets/cafe/wooden-tray.glb" position={[-1.78, 0.13, 0.06]} scale={0.78} />
        <GlbModel url="/assets/grocer/matcha.glb" position={[-2.14, 0.22, 0.08]} scale={0.44} />
        <GlbModel url="/assets/grocer/sugar.glb" position={[-1.18, 0.22, 0.12]} scale={0.38} />
        {/* Right Side Tableware (forma-3d milk-pitcher, cup-rack, tea-cups) */}
        <GlbModel url="/assets/cafe/milk-pitcher.glb" position={[1.76, 0.13, -0.04]} scale={0.76} />
        <GlbModel url="/assets/cafe/cup-rack.glb" position={[2.46, 0.13, -0.08]} scale={0.78} />
        <GlbModel url="/assets/cafe/tea-cup.glb" position={[2.28, 0.18, -0.06]} scale={0.68} />
        <GlbModel url="/assets/cafe/tea-cup.glb" position={[2.62, 0.51, -0.06]} scale={0.68} />
      </Suspense>

      {/* Live Reactive Center Prep Station */}
      <Suspense fallback={null}>
        <PrepStation3D stateRef={stateRef} />
      </Suspense>

      {/* Soft Disney-Pixar Warm Bloom */}
      <EffectComposer>
        <Bloom mipmapBlur luminanceThreshold={1.0} intensity={night ? 0.55 : 0.32} />
      </EffectComposer>
    </>
  )
}

export function Cafe3DScene({ stateRef, night, customerId }: { stateRef: MutableRefObject<CafeRenderState>; night: boolean; customerId: string }) {
  useEffect(() => {
    // Ensure Three.js scene cleans up smoothly on unmount
  }, [])

  return (
    <div className="cafe-canvas" aria-label="Cozy Matcha 3D Café Counter">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 1.45, 5.45], fov: 44, near: 0.1, far: 40 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
      >
        <CafeWorld stateRef={stateRef} night={night} customerId={customerId} />
      </Canvas>
    </div>
  )
}
