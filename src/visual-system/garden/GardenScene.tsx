import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { isMobileViewport } from '../../mobilePerf'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createPovHandMaterials, createPovHandRigGeometries } from '../povHand'
import { createRoundedBox } from '../park/park-geometry'
import { getWoodPlankTexture, type ParkLook } from '../park/park-look'
import { IngredientStageModel, type GardenStage } from './garden-ingredients'
import type { GardenPlantId } from '../../garden/gardenCatalog'

export type CareToolKind =
  | 'water'
  | 'ladle'
  | 'prune'
  | 'fertilise'
  | 'weeds'
  | 'smoker'
  | 'brush'
  | 'chill'

export function resolveCareTool(plantId: GardenPlantId, actionId: string): CareToolKind {
  if (actionId === 'water' && (plantId === 'water' || plantId === 'ice')) return 'ladle'
  if (actionId === 'prune') return 'prune'
  if (actionId === 'fertilise') return 'fertilise'
  if (actionId === 'weeds') return 'weeds'
  if (actionId === 'inspect' || actionId === 'maintain') return 'smoker'
  if (actionId === 'clean') return 'brush'
  if (actionId === 'chill') return 'chill'
  return 'water'
}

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
  caring = false,
}: {
  ingredientId: string
  stage: GardenStage
  x: number
  clay: boolean
  scale?: number
  caring?: boolean
}) {
  const ref = useRef<THREE.Group>(null)
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  useFrame(({ clock }) => {
    if (!ref.current || reduced) return
    const t = clock.elapsedTime
    ref.current.scale.y = scale * (caring ? 1 + Math.sin(t * 14) * 0.055 : 1)
    ref.current.rotation.z = caring ? Math.sin(t * 11) * 0.048 : 0
    ref.current.position.y = 0.96 + Math.sin(t * 1.8 + stage * 0.9) * 0.014
    ref.current.rotation.y = Math.sin(t * 0.65 + stage) * 0.14
  })
  return (
    <group ref={ref} position={[x, 0.96, 0]} scale={scale}>
      <IngredientStageModel ingredientId={ingredientId} stage={stage} clay={clay} />
    </group>
  )
}

function PovHand({
  position,
  rotation,
  clay = false,
}: {
  position: [number, number, number]
  rotation: [number, number, number]
  clay?: boolean
}) {
  const rig = useMemo(() => createPovHandRigGeometries(1, 'tool', 1.15), [])
  const mats = useMemo(() => createPovHandMaterials(clay), [clay])

  useEffect(() => {
    return () => {
      rig.skin.dispose()
      rig.sleeve.dispose()
      rig.cuff.dispose()
      rig.nails.dispose()
      mats.skin.dispose()
      mats.nail.dispose()
      mats.sleeve.dispose()
      mats.cuff.dispose()
    }
  }, [rig, mats])

  return (
    <group position={position} rotation={rotation} scale={2.05}>
      <mesh geometry={rig.sleeve} material={mats.sleeve} castShadow />
      <mesh geometry={rig.cuff} material={mats.cuff} castShadow />
      <mesh geometry={rig.skin} material={mats.skin} castShadow />
      <mesh geometry={rig.nails} material={mats.nail} />
    </group>
  )
}

/**
 * Unified 3D POV care-tool animation: glides the camera in close and animates the exact
 * real-world gardening tool for the chosen care action (watering can, bamboo ladle, pruning
 * shears, compost scoop, weeding trowel, copper bee smoker, scrub brush, or frost fan).
 */
function CareToolAnimation({
  trigger,
  tool,
  look,
  onComplete,
}: {
  trigger: number
  tool: CareToolKind
  look: ParkLook
  onComplete?: () => void
}) {
  const groupRef = useRef<THREE.Group>(null)
  const particlesRef = useRef<THREE.Group>(null)
  const bladeTopRef = useRef<THREE.Mesh>(null)
  const bladeBotRef = useRef<THREE.Mesh>(null)
  const groundEffectRef = useRef<THREE.Mesh>(null)
  const animRef = useRef({ active: false, t: 0, lastTrigger: 0 })
  const home = useMemo(() => new THREE.Vector3(), [])
  const close = useMemo(() => new THREE.Vector3(0.42, 3.28, 3.65), [])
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
    const dur = 1.95
    if (!trigger || st.t >= dur) {
      st.active = false
      g.visible = false
      camera.position.copy(home)
      camera.lookAt(0, 0.95, 0)
      if (trigger) onComplete?.()
      else if (groundEffectRef.current) groundEffectRef.current.visible = false
      return
    }
    g.visible = true
    const p = st.t / dur
    const enter = Math.min(1, p / 0.18)
    const exit = p > 0.82 ? 1 - (p - 0.82) / 0.18 : 1
    const vis = Math.min(enter, exit)
    const ease = vis * vis * (3 - 2 * vis)
    const activePhase = p >= 0.16 && p <= 0.84

    if (!reduced) {
      camera.position.lerpVectors(home, close, ease)
      camera.lookAt(0.18 * ease, 0.95 + 0.56 * ease, 0)
    }

    if (groundEffectRef.current) {
      const showPatch = (tool === 'water' || tool === 'fertilise' || tool === 'chill') && p > 0.28
      groundEffectRef.current.visible = showPatch
      if (showPatch) {
        groundEffectRef.current.scale.setScalar(Math.min(1.15, Math.max(0.05, (p - 0.28) * 2.1)))
      }
    }

    // Per-tool realistic hand & instrument kinematics
    if (tool === 'water') {
      const tilt = activePhase ? 0.58 + Math.sin(st.t * 10) * 0.05 : 0
      g.position.set(THREE.MathUtils.lerp(2.4, 1.04, ease), THREE.MathUtils.lerp(3.1, 2.12, ease), 0.44)
      g.rotation.set(0, -0.15, tilt)
    } else if (tool === 'ladle') {
      const tilt = activePhase ? 0.65 + Math.sin(st.t * 7) * 0.08 : -0.15
      g.position.set(THREE.MathUtils.lerp(2.3, 0.92, ease), THREE.MathUtils.lerp(3.0, 2.08, ease), 0.36)
      g.rotation.set(0.1, -0.2, tilt)
    } else if (tool === 'prune') {
      const sweep = activePhase ? Math.sin(st.t * 5.2) * 0.38 : 0
      const bob = activePhase ? Math.cos(st.t * 10.4) * 0.12 : 0
      g.position.set(THREE.MathUtils.lerp(2.2, 0.68 + sweep, ease), THREE.MathUtils.lerp(2.8, 1.88 + bob, ease), 0.52)
      g.rotation.set(0.18, -0.28, 0.24 + sweep * 0.2)
      const snip = activePhase ? Math.abs(Math.sin(st.t * 13)) * 0.42 : 0.2
      if (bladeTopRef.current) bladeTopRef.current.rotation.z = 0.12 + snip
      if (bladeBotRef.current) bladeBotRef.current.rotation.z = -0.12 - snip
    } else if (tool === 'fertilise') {
      const shake = activePhase ? Math.sin(st.t * 16) * 0.18 : 0
      g.position.set(THREE.MathUtils.lerp(2.3, 0.72 + shake, ease), THREE.MathUtils.lerp(3.0, 2.02, ease), 0.42)
      g.rotation.set(0.14, -0.12, activePhase ? 0.72 + shake * 0.5 : 0.1)
    } else if (tool === 'weeds') {
      const cycle = activePhase ? ((st.t * 1.9) % 1) : 0
      const digDown = Math.sin(cycle * Math.PI)
      const side = Math.floor(st.t * 1.9) % 2 === 0 ? -0.35 : 0.35
      g.position.set(THREE.MathUtils.lerp(2.2, 0.45 + side * 0.55, ease), THREE.MathUtils.lerp(2.7, 1.65 - digDown * 0.36, ease), 0.48)
      g.rotation.set(0.25, -0.2, 0.45 - digDown * 0.55)
    } else if (tool === 'smoker') {
      const puff = activePhase ? Math.sin(st.t * 9) * 0.08 : 0
      g.position.set(THREE.MathUtils.lerp(2.3, 0.98, ease), THREE.MathUtils.lerp(2.9, 1.86 + puff, ease), 0.48)
      g.rotation.set(0.08, -0.24, 0.22 + puff * 1.4)
    } else if (tool === 'brush') {
      const angle = st.t * 11
      const rx = activePhase ? Math.cos(angle) * 0.26 : 0
      const rz = activePhase ? Math.sin(angle) * 0.18 : 0
      g.position.set(THREE.MathUtils.lerp(2.2, 0.28 + rx, ease), THREE.MathUtils.lerp(2.7, 1.48, ease), 0.32 + rz)
      g.rotation.set(0.35, -0.18, 0.12 + rx * 0.3)
    } else {
      // chill frost fan
      const wave = activePhase ? Math.sin(st.t * 12) * 0.36 : 0
      g.position.set(THREE.MathUtils.lerp(2.3, 0.88, ease), THREE.MathUtils.lerp(2.9, 2.02, ease), 0.45)
      g.rotation.set(0.15 + wave * 0.35, -0.22, 0.32 + wave)
    }
    g.scale.setScalar(0.85 * ease + 0.15)

    // Per-tool particle physics
    if (particlesRef.current) {
      particlesRef.current.visible = activePhase
      particlesRef.current.children.forEach((child, idx) => {
        const phase = (st.t * (tool === 'smoker' ? 1.15 : tool === 'prune' ? 1.55 : 2.3) + idx * 0.14) % 1
        const s = Math.sin(phase * Math.PI)
        if (tool === 'water' || tool === 'ladle') {
          child.position.set(
            -0.64 - phase * 0.92 + ((idx % 3) - 1) * 0.06,
            0.22 - phase * 0.62,
            ((idx % 2) - 0.5) * 0.12,
          )
          child.scale.set(0.75 * s, 1.45 * s, 0.75 * s)
        } else if (tool === 'prune') {
          // Clipped green leaf snippets fluttering downward
          child.position.set(
            -0.46 + Math.sin(phase * 6 + idx) * 0.24,
            0.05 - phase * 0.92,
            Math.cos(phase * 5 + idx) * 0.18,
          )
          child.rotation.set(phase * 5 + idx, phase * 4, phase * 6)
          child.scale.setScalar(0.9 * s)
        } else if (tool === 'fertilise') {
          // Rich dark compost & gold nutrient granules raining down
          child.position.set(
            -0.44 - phase * 0.52 + ((idx % 4) - 1.5) * 0.11,
            0.08 - phase * 0.88,
            (((idx * 3) % 5) - 2) * 0.07,
          )
          child.scale.setScalar(0.85 * s)
        } else if (tool === 'weeds') {
          // Plucked weed tufts & soil crumbs popping upward and away
          child.position.set(
            -0.36 + (idx % 2 === 0 ? -1 : 1) * phase * 0.42,
            -0.25 + Math.sin(phase * Math.PI) * 0.62,
            ((idx % 3) - 1) * 0.12,
          )
          child.rotation.set(0, idx, phase * 4)
          child.scale.setScalar(0.95 * s)
        } else if (tool === 'smoker') {
          // Gentle calming white smoke puffs drifting across the hive & rising
          child.position.set(
            -0.55 - phase * 0.82,
            0.14 + phase * 0.52 + Math.sin(idx + phase * 4) * 0.08,
            ((idx % 3) - 1) * 0.14,
          )
          child.scale.setScalar((0.45 + phase * 1.25) * s)
        } else if (tool === 'brush') {
          // Sparkling clean water droplets & shine stars flying off scrubbed stones
          const a = idx * 0.85 + st.t * 3
          child.position.set(
            -0.28 + Math.cos(a) * phase * 0.45,
            -0.16 + Math.sin(phase * Math.PI) * 0.36,
            Math.sin(a) * phase * 0.35,
          )
          child.scale.setScalar(0.85 * s)
        } else {
          // Swirling crystalline frost snowflakes drifting down onto the ice tray
          const a = idx * 0.72 + phase * 5.2
          child.position.set(
            -0.55 - phase * 0.48 + Math.cos(a) * 0.24,
            0.18 - phase * 0.72,
            Math.sin(a) * 0.24,
          )
          child.rotation.set(phase * 4, phase * 3, idx)
          child.scale.setScalar(0.95 * s)
        }
      })
    }
  })

  const groundPatchColor =
    tool === 'fertilise' ? '#2c1e12' : tool === 'chill' ? '#bceeff' : '#35261a'

  return (
    <>
      <mesh ref={groundEffectRef} position={[0.04, 1.042, 0.08]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <circleGeometry args={[0.42, 28]} />
        <meshStandardMaterial
          color={groundPatchColor}
          transparent
          opacity={tool === 'chill' ? 0.55 : 0.68}
          roughness={tool === 'chill' ? 0.12 : 0.35}
        />
      </mesh>

      <group ref={groupRef} visible={false}>
        <PovHand position={[0.42, 0.05, 0.06]} rotation={[0.22, Math.PI / 2 + 0.34, -0.18]} clay={isClay} />

        {/* 1. WATERING CAN */}
        {tool === 'water' && (
          <>
            <mesh castShadow>
              <cylinderGeometry args={[0.26, 0.30, 0.52, 20]} />
              <meshStandardMaterial color={isClay ? '#a8a8a8' : '#6ca862'} roughness={0.42} metalness={0.12} />
            </mesh>
            <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.26, 0.03, 10, 24]} />
              <meshStandardMaterial color={isClay ? '#8f8f8f' : '#e8c468'} roughness={0.35} metalness={0.35} />
            </mesh>
            <mesh position={[0.28, 0.05, 0]} rotation={[0, 0, -0.15]} castShadow>
              <torusGeometry args={[0.18, 0.032, 10, 20, Math.PI * 1.35]} />
              <meshStandardMaterial color={isClay ? '#9a9a9a' : '#578c4f'} roughness={0.45} />
            </mesh>
            <mesh position={[-0.42, 0.04, 0]} rotation={[0, 0, 0.75]} castShadow>
              <cylinderGeometry args={[0.045, 0.085, 0.58, 12]} />
              <meshStandardMaterial color={isClay ? '#a8a8a8' : '#6ca862'} roughness={0.42} />
            </mesh>
            <mesh position={[-0.64, 0.24, 0]} rotation={[0, 0, 0.75]} castShadow>
              <cylinderGeometry args={[0.11, 0.055, 0.09, 14]} />
              <meshStandardMaterial color={isClay ? '#c0c0c0' : '#f2c85b'} roughness={0.3} metalness={0.45} />
            </mesh>
          </>
        )}

        {/* 2. BAMBOO LADLE (HISHAKU) FOR SPRING WATER & ICE REFILL */}
        {tool === 'ladle' && (
          <>
            <mesh position={[-0.08, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.032, 0.036, 0.92, 10]} />
              <meshStandardMaterial color={isClay ? '#b0b0b0' : '#c4a65e'} roughness={0.62} />
            </mesh>
            <mesh position={[-0.56, 0.04, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.16, 0.28, 18]} />
              <meshStandardMaterial color={isClay ? '#a4a4a4' : '#b2924c'} roughness={0.58} />
            </mesh>
            <mesh position={[-0.56, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.155, 18]} />
              <meshStandardMaterial color="#80dcff" roughness={0.1} transparent opacity={0.88} />
            </mesh>
          </>
        )}

        {/* 3. PRUNING SHEARS (SECATEURS) WITH ARTICULATED SNIPPING BLADES */}
        {tool === 'prune' && (
          <>
            <mesh position={[0.08, 0.09, 0]} rotation={[0, 0, -0.25]} castShadow>
              <capsuleGeometry args={[0.042, 0.34, 8, 12]} />
              <meshStandardMaterial color={isClay ? '#9a9a9a' : '#d25b42'} roughness={0.52} />
            </mesh>
            <mesh position={[0.08, -0.09, 0]} rotation={[0, 0, 0.25]} castShadow>
              <capsuleGeometry args={[0.042, 0.34, 8, 12]} />
              <meshStandardMaterial color={isClay ? '#9a9a9a' : '#d25b42'} roughness={0.52} />
            </mesh>
            <mesh position={[-0.14, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.055, 0.055, 0.05, 12]} />
              <meshStandardMaterial color="#e6c45a" metalness={0.55} roughness={0.28} />
            </mesh>
            <mesh ref={bladeTopRef} position={[-0.36, 0.05, 0.01]} castShadow>
              <boxGeometry args={[0.42, 0.065, 0.022]} />
              <meshStandardMaterial color="#d0dae0" metalness={0.68} roughness={0.22} />
            </mesh>
            <mesh ref={bladeBotRef} position={[-0.36, -0.05, -0.01]} castShadow>
              <boxGeometry args={[0.42, 0.065, 0.022]} />
              <meshStandardMaterial color="#b6c2ca" metalness={0.68} roughness={0.25} />
            </mesh>
          </>
        )}

        {/* 4. WOODEN COMPOST SCOOP FOR FERTILISING */}
        {tool === 'fertilise' && (
          <>
            <mesh position={[0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.055, 0.36, 8, 12]} />
              <meshStandardMaterial color={isClay ? '#b2b2b2' : '#c08a52'} roughness={0.7} />
            </mesh>
            <mesh position={[-0.34, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.16, 0.14, 0.42, 16, 1, false, 0, Math.PI]} />
              <meshStandardMaterial color={isClay ? '#a0a0a0' : '#a87442'} roughness={0.72} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[-0.34, 0.05, 0]} scale={[1.2, 0.55, 0.9]}>
              <sphereGeometry args={[0.14, 12, 10]} />
              <meshStandardMaterial color="#4a311e" roughness={0.95} />
            </mesh>
          </>
        )}

        {/* 5. WEEDING HAND TROWEL */}
        {tool === 'weeds' && (
          <>
            <mesh position={[0.10, 0.04, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.058, 0.34, 8, 14]} />
              <meshStandardMaterial color={isClay ? '#b2b2b2' : '#c89056'} roughness={0.7} />
            </mesh>
            <mesh position={[-0.14, 0.04, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.16, 12]} />
              <meshStandardMaterial color="#7f898e" metalness={0.45} roughness={0.35} />
            </mesh>
            <mesh position={[-0.38, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1.0, 1.0, 0.35]} castShadow>
              <coneGeometry args={[0.15, 0.42, 12]} />
              <meshStandardMaterial color="#94a0a6" metalness={0.5} roughness={0.32} />
            </mesh>
          </>
        )}

        {/* 6. COPPER BEE SMOKER FOR HIVE INSPECT & MAINTAIN */}
        {tool === 'smoker' && (
          <>
            <mesh position={[-0.16, 0.02, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.18, 0.38, 18]} />
              <meshStandardMaterial color={isClay ? '#a8a8a8' : '#c87846'} metalness={0.52} roughness={0.32} />
            </mesh>
            <mesh position={[-0.32, 0.22, 0]} rotation={[0, 0, 0.72]} castShadow>
              <coneGeometry args={[0.16, 0.32, 16]} />
              <meshStandardMaterial color={isClay ? '#9a9a9a' : '#b8683a'} metalness={0.52} roughness={0.34} />
            </mesh>
            {/* Squeeze bellows */}
            <mesh position={[0.12, -0.02, 0]} rotation={[0, 0, -0.2]} castShadow>
              <boxGeometry args={[0.24, 0.28, 0.16]} />
              <meshStandardMaterial color={isClay ? '#888888' : '#6a442a'} roughness={0.85} />
            </mesh>
          </>
        )}

        {/* 7. BAMBOO SCRUB BRUSH FOR SPRING STONES */}
        {tool === 'brush' && (
          <>
            <mesh position={[-0.12, 0.04, 0]} castShadow>
              <boxGeometry args={[0.52, 0.09, 0.22]} />
              <meshStandardMaterial color={isClay ? '#b0b0b0' : '#c89b5a'} roughness={0.68} />
            </mesh>
            <mesh position={[-0.18, -0.07, 0]} castShadow>
              <boxGeometry args={[0.42, 0.14, 0.20]} />
              <meshStandardMaterial color={isClay ? '#d0d0d0' : '#efe3c6'} roughness={0.92} />
            </mesh>
          </>
        )}

        {/* 8. FROST CRYSTAL COOLING FAN FOR CHILLING ICE */}
        {tool === 'chill' && (
          <>
            <mesh position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.032, 0.036, 0.38, 10]} />
              <meshStandardMaterial color={isClay ? '#a8a8a8' : '#b89460'} roughness={0.65} />
            </mesh>
            <mesh position={[-0.34, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.12]} castShadow>
              <cylinderGeometry args={[0.28, 0.06, 0.44, 16]} />
              <meshStandardMaterial color={isClay ? '#c0c0c0' : '#c4eeff'} emissive="#4eb8f6" emissiveIntensity={0.28} roughness={0.2} />
            </mesh>
          </>
        )}

        {/* Per-action 3D animated particles */}
        <group ref={particlesRef}>
          {Array.from({ length: 12 }).map((_, i) => (
            <mesh key={i}>
              {tool === 'water' || tool === 'ladle' ? (
                <>
                  <sphereGeometry args={[0.052, 10, 8]} />
                  <meshStandardMaterial color="#8fd8ff" emissive="#5ec6ff" emissiveIntensity={0.45} transparent opacity={0.88} roughness={0.12} />
                </>
              ) : tool === 'prune' ? (
                <>
                  <boxGeometry args={[0.11, 0.02, 0.07]} />
                  <meshStandardMaterial color={i % 2 === 0 ? '#68b842' : '#90d856'} roughness={0.55} />
                </>
              ) : tool === 'fertilise' ? (
                <>
                  <dodecahedronGeometry args={[0.042, 0]} />
                  <meshStandardMaterial color={i % 3 === 0 ? '#d8a642' : '#4a301a'} roughness={0.9} />
                </>
              ) : tool === 'weeds' ? (
                <>
                  <coneGeometry args={[0.065, 0.16, 6]} />
                  <meshStandardMaterial color={i % 2 === 0 ? '#4e8a34' : '#6c4d32'} roughness={0.85} />
                </>
              ) : tool === 'smoker' ? (
                <>
                  <sphereGeometry args={[0.095, 10, 8]} />
                  <meshStandardMaterial color="#f6f8fa" transparent opacity={0.56} roughness={0.95} depthWrite={false} />
                </>
              ) : tool === 'brush' ? (
                <>
                  <octahedronGeometry args={[0.048, 0]} />
                  <meshStandardMaterial color="#c8f2ff" emissive="#76d8ff" emissiveIntensity={0.55} transparent opacity={0.9} />
                </>
              ) : (
                <>
                  <octahedronGeometry args={[0.06, 0]} />
                  <meshStandardMaterial color="#dff8ff" emissive="#64ccff" emissiveIntensity={0.62} transparent opacity={0.9} roughness={0.08} />
                </>
              )}
            </mesh>
          ))}
        </group>
      </group>
    </>
  )
}

export function GardenScene({
  look,
  ingredientId,
  stage,
  careKey = 0,
  careTool = 'water',
  onCareComplete,
}: {
  onCareComplete?: () => void
  look: ParkLook
  ingredientId: string
  /** Show just this growth stage (0..4), centred (playable garden); otherwise all five side by side */
  stage?: GardenStage
  /** Increment to play the tailored 3D POV care-tool animation */
  careKey?: number
  careTool?: CareToolKind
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
        enabled={!careKey}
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

      {/* Handcrafted Wooden Planter Box + Soil + Small Shovel + Per-Action POV Care Tool */}
      <PlanterBox look={look} />
      <SmallGardenShovel look={look} />
      <CareToolAnimation trigger={careKey} tool={careTool} look={look} onComplete={onCareComplete} />

      {stage === undefined ? (
        <>
          {/* All 5 Stages of the Selected Crop Displayed Side-by-Side */}
          {([0, 1, 2, 3, 4] as GardenStage[]).map((st, idx) => (
            <FloatingStageItem
              key={st}
              ingredientId={ingredientId}
              stage={st}
              x={(idx - 2) * 0.96}
              clay={isClay}
              scale={0.84}
            />
          ))}
        </>
      ) : (
        <FloatingStageItem
          key={`${ingredientId}-${stage}`}
          ingredientId={ingredientId}
          stage={stage}
          x={0}
          clay={isClay}
          scale={1.75}
          caring={!!careKey}
        />
      )}

      {!isMobileViewport() && <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO halfRes quality="medium" aoRadius={0.55} distanceFalloff={0.6} intensity={2.0} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <SMAA />
      </EffectComposer>}
    </>
  )
}
