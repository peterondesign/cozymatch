import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { isMobileViewport } from '../../mobilePerf'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createRoundedBox } from '../park/park-geometry'
import { getWoodPlankTexture, type ParkLook } from '../park/park-look'
import { IngredientStageModel } from './garden-ingredients'

// ── Handcrafted Planter Box, Sculpted Soil & Small Garden Shovel ─────────────

function PlanterBox({ look }: { look: ParkLook }) {
  const isClay = look === 'clay'
  const woodTex = useMemo(() => getWoodPlankTexture(look, 'honey'), [look])

  const geoms = useMemo(() => {
    const frontBackWall = createRoundedBox(4.85, 0.92, 0.20, 0.055)
    const sideWall = createRoundedBox(0.20, 0.92, 1.95, 0.055)
    const cornerPost = createRoundedBox(0.28, 1.04, 0.28, 0.065)
    const topRimFB = createRoundedBox(5.05, 0.14, 0.28, 0.045)
    const topRimSide = createRoundedBox(0.28, 0.14, 2.08, 0.045)
    const soilBed = createRoundedBox(4.52, 0.68, 1.66, 0.14)
    return { frontBackWall, sideWall, cornerPost, topRimFB, topRimSide, soilBed }
  }, [])

  return (
    <group position={[0, 0, 0]}>
      {/* Wooden Planter Walls */}
      <mesh geometry={geoms.frontBackWall} position={[0, 0.46, 0.92]} castShadow receiveShadow>
        <meshStandardMaterial color={isClay ? '#b8b8b8' : '#ffffff'} map={isClay ? undefined : woodTex} roughness={0.78} />
      </mesh>
      <mesh geometry={geoms.frontBackWall} position={[0, 0.46, -0.92]} castShadow receiveShadow>
        <meshStandardMaterial color={isClay ? '#b8b8b8' : '#ffffff'} map={isClay ? undefined : woodTex} roughness={0.78} />
      </mesh>
      <mesh geometry={geoms.sideWall} position={[-2.36, 0.46, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={isClay ? '#b2b2b2' : '#ffffff'} map={isClay ? undefined : woodTex} roughness={0.78} />
      </mesh>
      <mesh geometry={geoms.sideWall} position={[2.36, 0.46, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={isClay ? '#b2b2b2' : '#ffffff'} map={isClay ? undefined : woodTex} roughness={0.78} />
      </mesh>

      {/* Four Rounded Corner Posts */}
      {[
        [-2.38, -0.92],
        [2.38, -0.92],
        [-2.38, 0.92],
        [2.38, 0.92],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={geoms.cornerPost} position={[x, 0.52, z]} castShadow receiveShadow>
          <meshStandardMaterial color={isClay ? '#8f8f8f' : '#8a5d3b'} roughness={0.8} />
        </mesh>
      ))}

      {/* Softly Beveled Top Rim */}
      <mesh geometry={geoms.topRimFB} position={[0, 0.96, 0.92]} castShadow receiveShadow>
        <meshStandardMaterial color={isClay ? '#a4a4a4' : '#a87648'} roughness={0.76} />
      </mesh>
      <mesh geometry={geoms.topRimFB} position={[0, 0.96, -0.92]} castShadow receiveShadow>
        <meshStandardMaterial color={isClay ? '#a4a4a4' : '#a87648'} roughness={0.76} />
      </mesh>
      <mesh geometry={geoms.topRimSide} position={[-2.36, 0.96, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={isClay ? '#a4a4a4' : '#a87648'} roughness={0.76} />
      </mesh>
      <mesh geometry={geoms.topRimSide} position={[2.36, 0.96, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={isClay ? '#a4a4a4' : '#a87648'} roughness={0.76} />
      </mesh>

      {/* Rich Sculpted Soil Bed + 3 Softly Mounded Planting Spots */}
      <mesh geometry={geoms.soilBed} position={[0, 0.56, 0]} receiveShadow>
        <meshStandardMaterial color={isClay ? '#6a6a6a' : '#5e422e'} roughness={0.96} />
      </mesh>
      {[-1.45, 0, 1.45].map((x, idx) => (
        <mesh key={idx} position={[x, 0.88, 0]} scale={[1.18, 0.28, 1.05]} receiveShadow>
          <sphereGeometry args={[0.56, 22, 14]} />
          <meshStandardMaterial color={isClay ? '#747474' : '#6c4d36'} roughness={0.96} />
        </mesh>
      ))}
    </group>
  )
}

/** Small handcrafted wooden-handle garden trowel resting beside the planter box. */
function SmallGardenShovel({ look }: { look: ParkLook }) {
  const isClay = look === 'clay'
  const bladeGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.14, 0.26)
    s.lineTo(0.14, 0.26)
    s.quadraticCurveTo(0.16, -0.05, 0, -0.28)
    s.quadraticCurveTo(-0.16, -0.05, -0.14, 0.26)
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 4,
    })
    g.center()
    g.computeVertexNormals()
    return g
  }, [])

  return (
    <group position={[2.95, 0.42, 0.72]} rotation={[0.45, -0.55, -0.38]}>
      {/* Wooden handle */}
      <mesh position={[0, 0.34, 0]} castShadow>
        <capsuleGeometry args={[0.068, 0.38, 10, 16]} />
        <meshStandardMaterial color={isClay ? '#b2b2b2' : '#c6925c'} roughness={0.72} />
      </mesh>
      {/* Metal ferrule neck */}
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.048, 0.048, 0.16, 14]} />
        <meshStandardMaterial color={isClay ? '#888888' : '#7f898e'} roughness={0.38} metalness={0.35} />
      </mesh>
      {/* Rounded metal scoop blade */}
      <mesh geometry={bladeGeom} position={[0, -0.22, 0.02]} rotation={[0.14, 0, 0]} castShadow>
        <meshStandardMaterial color={isClay ? '#909090' : '#8c979c'} roughness={0.35} metalness={0.4} />
      </mesh>
    </group>
  )
}

function FloatingStageItem({
  ingredientId,
  stage,
  x,
  clay,
  scale = 1.18,
  watering = false,
}: {
  ingredientId: string
  stage: 0 | 1 | 2
  x: number
  clay: boolean
  scale?: number
  watering?: boolean
}) {
  const ref = useRef<THREE.Group>(null)
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  useFrame(({ clock }) => {
    if (!ref.current || reduced) return
    const t = clock.elapsedTime
    ref.current.scale.y = scale * (watering ? 1 + Math.sin(t * 15) * 0.06 : 1)
    ref.current.rotation.z = watering ? Math.sin(t * 12) * 0.055 : 0
    ref.current.position.y = 0.98 + Math.sin(t * 2.0 + stage * 1.1) * 0.035
    ref.current.rotation.y = Math.sin(t * 0.8 + stage) * 0.18
  })
  return (
    <group ref={ref} position={[x, 0.98, 0]} scale={scale}>
      <IngredientStageModel ingredientId={ingredientId} stage={stage} clay={clay} />
    </group>
  )
}

/** Animated 3D watering can that swoops in, tilts over the planter, and pours water droplets. */
function WateringCanAnimation({ trigger, look, onWatered }: { trigger: number; look: ParkLook; onWatered?: () => void }) {
  const groupRef = useRef<THREE.Group>(null)
  const dropsRef = useRef<THREE.Group>(null)
  const animRef = useRef({ active: false, t: 0, lastTrigger: 0 })
  const home = useMemo(() => new THREE.Vector3(), [])
  const close = useMemo(() => new THREE.Vector3(0.4, 3.35, 3.65), [])
  const wet = useRef<THREE.Mesh>(null)
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const isClay = look === 'clay'

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.12)
    const st = animRef.current
    if (trigger > st.lastTrigger) {
      st.lastTrigger = trigger
      st.active = true
      st.t = 0
      home.copy(camera.position)
    }
    const g = groupRef.current
    if (!g) return
    if (!st.active) {
      g.visible = false
      return
    }
    st.t += dt
    const dur = 1.9
    if (!trigger || st.t >= dur) {
      st.active = false
      g.visible = false
      camera.position.copy(home)
      camera.lookAt(0, 0.95, 0)
      if (trigger) onWatered?.()
      else if (wet.current) wet.current.visible = false
      return
    }
    g.visible = true
    const p = st.t / dur
    // Smooth enter (0..0.2), pour & tilt (0.2..0.8), exit (0.8..1.0)
    const enter = Math.min(1, p / 0.2)
    const exit = p > 0.8 ? 1 - (p - 0.8) / 0.2 : 1
    const vis = Math.min(enter, exit)
    const ease = vis * vis * (3 - 2 * vis)
    if (!reduced) {
      camera.position.lerpVectors(home, close, ease)
      camera.lookAt(0.22 * ease, 0.95 + 0.65 * ease, 0)
    }
    if (wet.current) {
      wet.current.visible = p > 0.3
      wet.current.scale.setScalar(Math.min(1, Math.max(0, (p - 0.3) * 2)))
    }
    const pouring = p >= 0.18 && p <= 0.82
    const tilt = pouring ? 0.58 + Math.sin(st.t * 10) * 0.05 : 0

    g.position.set(THREE.MathUtils.lerp(2.4, 1.05, ease), THREE.MathUtils.lerp(3.2, 2.13, ease), 0.44)
    g.rotation.set(0, -0.15, tilt)
    g.scale.setScalar(0.85 * ease + 0.15)

    if (dropsRef.current) {
      dropsRef.current.visible = pouring
      dropsRef.current.children.forEach((child, idx) => {
        const phase = ((st.t * 2.4 + idx * 0.17) % 1)
        child.position.set(
          -0.64 - phase * 0.95 + (idx % 3 - 1) * 0.06,
          0.24 - phase * 0.57,
          ((idx % 2) - 0.5) * 0.12,
        )
        const s = Math.sin(phase * Math.PI)
        child.scale.set(0.8 * s, 1.45 * s, 0.8 * s)
      })
    }
  })

  return (
    <>
    <mesh ref={wet} position={[0.08, 1.039, 0.13]} rotation={[-Math.PI/2, 0, 0]} visible={false}>
      <circleGeometry args={[0.38, 28]} />
      <meshStandardMaterial color="#35261a" transparent opacity={0.65} roughness={0.28} />
    </mesh>
    <group ref={groupRef} visible={false}>
      <group position={[0.47, 0, 0.04]} rotation={[0, -0.6, -1.15]}>
        <mesh position={[0.43, -0.04, 0.12]} rotation={[0,0,1.55]}>
          <capsuleGeometry args={[0.15, 0.52, 6, 16]} />
          <meshStandardMaterial color="#fff0cf" />
        </mesh>
        <mesh><sphereGeometry args={[0.155, 18, 14]} /><meshStandardMaterial color="#ce8862" /></mesh>
        {[-1,0,1,2].map(i => <mesh key={i} position={[-0.08, i*0.064, 0.085]} rotation={[0.2,0,1.6]}>
          <capsuleGeometry args={[0.04,0.115,5,10]} /><meshStandardMaterial color="#e4a079" />
        </mesh>)}
      </group>
      {/* Can body */}
      <mesh castShadow>
        <cylinderGeometry args={[0.26, 0.30, 0.52, 20]} />
        <meshStandardMaterial color={isClay ? '#a8a8a8' : '#6ca862'} roughness={0.42} metalness={0.12} />
      </mesh>
      {/* Top rim */}
      <mesh position={[0, 0.26, 0]} rotation={[Math.PI/2,0,0]} castShadow>
        <torusGeometry args={[0.26, 0.03, 10, 24]} />
        <meshStandardMaterial color={isClay ? '#8f8f8f' : '#e8c468'} roughness={0.35} metalness={0.35} />
      </mesh>
      {/* Curved back handle */}
      <mesh position={[0.28, 0.05, 0]} rotation={[0, 0, -0.15]} castShadow>
        <torusGeometry args={[0.18, 0.032, 10, 20, Math.PI * 1.35]} />
        <meshStandardMaterial color={isClay ? '#9a9a9a' : '#578c4f'} roughness={0.45} />
      </mesh>
      {/* Long angled spout */}
      <mesh position={[-0.42, 0.04, 0]} rotation={[0, 0, 0.75]} castShadow>
        <cylinderGeometry args={[0.045, 0.085, 0.58, 12]} />
        <meshStandardMaterial color={isClay ? '#a8a8a8' : '#6ca862'} roughness={0.42} />
      </mesh>
      {/* Golden watering rose head */}
      <mesh position={[-0.64, 0.24, 0]} rotation={[0, 0, 0.75]} castShadow>
        <cylinderGeometry args={[0.11, 0.055, 0.09, 14]} />
        <meshStandardMaterial color={isClay ? '#c0c0c0' : '#f2c85b'} roughness={0.3} metalness={0.45} />
      </mesh>
      {/* Animated pouring water droplets */}
      <group ref={dropsRef}>
        {Array.from({ length: 10 }).map((_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color="#8fd8ff" emissive="#5ec6ff" emissiveIntensity={0.45} transparent opacity={0.88} roughness={0.15} />
          </mesh>
        ))}
      </group>
    </group>
    </>
  )
}

export function GardenScene({ look, ingredientId, stage, wateringKey = 0, onWatered }: {
  onWatered?: () => void
  look: ParkLook
  ingredientId: string
  /** Show just this growth stage, centred (the playable garden); otherwise all three side by side */
  stage?: 0 | 1 | 2
  /** Increment to play the 3D watering can pouring animation */
  wateringKey?: number
}) {
  const isClay = look === 'clay'

  return (
    <>
      <color attach="background" args={[isClay ? '#1b1c20' : '#efe5d4']} />

      <Environment resolution={256} frames={1}>
        <color attach="background" args={[isClay ? '#727272' : '#a8967d']} />
        <Lightformer form="rect" intensity={1.7} color="#ffffff" position={[0, 10, 4]} target={[0, 1, 0]} scale={[14, 10, 1]} />
        <Lightformer form="rect" intensity={1.0} color={isClay ? '#ffffff' : '#ffe6c4'} position={[-8, 5, 6]} target={[0, 1, 0]} scale={[8, 8, 1]} />
      </Environment>

      <directionalLight
        castShadow
        position={[-4.5, 9.0, 7.0]}
        intensity={isClay ? 2.0 : 2.25}
        color={isClay ? '#ffffff' : '#fff2dc'}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      >
        <orthographicCamera attach="shadow-camera" args={[-6, 6, 5, -4, 1, 25]} />
      </directionalLight>

      <OrbitControls
        enabled={!wateringKey}
        makeDefault
        target={[0, 0.95, 0]}
        minDistance={3.5}
        maxDistance={12}
        maxPolarAngle={Math.PI / 2 - 0.05}
        enableDamping
      />

      {/* Soft studio floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[18, 48]} />
        <meshStandardMaterial color={isClay ? '#2c2d32' : '#e6d8c0'} roughness={0.95} />
      </mesh>

      {/* Handcrafted Wooden Planter Box + Soil + Small Shovel + Watering Can */}
      <PlanterBox look={look} />
      <SmallGardenShovel look={look} />
      <WateringCanAnimation trigger={wateringKey} look={look} onWatered={onWatered} />

      {stage === undefined ? (
        <>
          {/* All 3 Stages of the Selected Ingredient Displayed Side-by-Side */}
          <FloatingStageItem ingredientId={ingredientId} stage={0} x={-1.45} clay={isClay} />
          <FloatingStageItem ingredientId={ingredientId} stage={1} x={0} clay={isClay} />
          <FloatingStageItem ingredientId={ingredientId} stage={2} x={1.45} clay={isClay} />
        </>
      ) : (
        <FloatingStageItem key={`${ingredientId}-${stage}`} ingredientId={ingredientId} stage={stage} x={0} clay={isClay} scale={1.75} watering={!!wateringKey} />
      )}

      {!isMobileViewport() && <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO halfRes quality="medium" aoRadius={0.55} distanceFalloff={0.6} intensity={2.0} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <SMAA />
      </EffectComposer>}
    </>
  )
}
