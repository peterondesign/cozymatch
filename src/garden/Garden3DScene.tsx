import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { useSceneLighting } from '../sceneLighting'
import { GARDEN_PLANTS, stageIndex, type GardenPlantId } from './gardenCatalog'
import { getPlantStatus, type PlantProgress } from './gardenLogic'

const BED_X: Record<GardenPlantId, number> = {
  strawberry: -4.4,
  matcha: 0,
  honey: 4.4,
}

export type GardenFxEvent = {
  plantId: GardenPlantId
  kind: 'water' | 'sparkle' | 'harvest'
  seq: number
}

function makeSignTexture(text: string, tone: 'good' | 'bad' | 'neutral') {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 192
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff5dc'
  ctx.beginPath()
  ctx.roundRect(8, 8, 496, 176, 26)
  ctx.fill()
  ctx.strokeStyle = '#c99555'
  ctx.lineWidth = 10
  ctx.stroke()
  ctx.fillStyle = tone === 'good' ? '#467326' : tone === 'bad' ? '#a64226' : '#65462c'
  ctx.font = '800 32px "Nunito", "Trebuchet MS", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Wrap into up to 2 lines cleanly
  const words = text.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w
    if (ctx.measureText(test).width > 430 && cur) {
      lines.push(cur)
      cur = w
    } else {
      cur = test
    }
  }
  if (cur) lines.push(cur)
  const shown = lines.slice(0, 2)
  shown.forEach((line, i) => {
    const y = shown.length === 1 ? 96 : 72 + i * 48
    ctx.fillText(line, 256, y)
  })

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Smoothly pans camera horizontally across the 3 adjacent garden beds. */
function GardenCamera({ selectedId }: { selectedId: GardenPlantId }) {
  const { camera } = useThree()
  const focusX = useRef(BED_X[selectedId])

  useFrame((_, dt) => {
    const targetX = BED_X[selectedId]
    focusX.current += (targetX - focusX.current) * Math.min(1, dt * 5.5)
    // Shift camera slightly right so the right-side HUD panel never overlaps the hero plant
    camera.position.set(focusX.current + 0.55, 2.55, 5.25)
    camera.lookAt(focusX.current + 0.45, 0.85, 0)
  })
  return null
}

/** Live Park backdrop behind the garden fence (reuses FAL trees + rolling hills + sky). */
function GardenBackdrop({ night }: { night: boolean }) {
  const sakura = useGLTF('/assets/park-v2/fal-tree-1.glb')
  const oak = useGLTF('/assets/park-v2/fal-tree-2.glb')
  const sakuraL = useMemo(() => sakura.scene.clone(true), [sakura.scene])
  const sakuraR = useMemo(() => sakura.scene.clone(true), [sakura.scene])
  const oakC = useMemo(() => oak.scene.clone(true), [oak.scene])

  return (
    <group>
      {/* Ground lawn */}
      <mesh position={[0, -0.02, -4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 44]} />
        <meshStandardMaterial color={night ? '#303f2b' : '#96a958'} roughness={0.94} />
      </mesh>
      {/* Distant rolling hills */}
      <mesh position={[-8, -0.4, -14]} scale={[18, 4.2, 6]}>
        <sphereGeometry args={[1, 20, 12]} />
        <meshStandardMaterial color={night ? '#26344a' : '#9fb46d'} roughness={0.95} />
      </mesh>
      <mesh position={[10, -0.3, -17]} scale={[22, 5.2, 7]}>
        <sphereGeometry args={[1, 20, 12]} />
        <meshStandardMaterial color={night ? '#1f2b46' : '#a8b7d0'} roughness={0.95} />
      </mesh>

      {/* Wooden garden fence behind all 3 raised beds */}
      <group position={[0, 0, -2.1]}>
        {Array.from({ length: 15 }, (_, i) => (
          <mesh key={`fp-${i}`} position={[-10.5 + i * 1.5, 0.58, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 1.18, 0.16]} />
            <meshStandardMaterial color="#b37a46" roughness={0.68} />
          </mesh>
        ))}
        <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
          <boxGeometry args={[21.5, 0.12, 0.08]} />
          <meshStandardMaterial color="#c48a52" roughness={0.66} />
        </mesh>
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[21.5, 0.12, 0.08]} />
          <meshStandardMaterial color="#c48a52" roughness={0.66} />
        </mesh>
      </group>

      {/* Warm garden lanterns along the fence */}
      {[-6.8, -2.2, 2.2, 6.8].map((lx, i) => (
        <group key={`gl-${i}`} position={[lx, 1.18, -2.1]}>
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[0.24, 0.34, 0.24]} />
            <meshStandardMaterial color="#fff3d2" emissive="#ffc66b" emissiveIntensity={night ? 1.8 : 0.35} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <coneGeometry args={[0.24, 0.14, 4]} />
            <meshStandardMaterial color="#6b4426" roughness={0.75} />
          </mesh>
          {night && <pointLight position={[0, 0.25, 0.3]} color="#ffcb74" intensity={2.2} distance={6.5} decay={2} />}
        </group>
      ))}

      {/* Live 3D FAL sakura & oak trees */}
      <primitive object={sakuraL} position={[-8.8, 0, -5.8]} scale={4.2} rotation={[0, 0.5, 0]} />
      <primitive object={oakC} position={[0.4, 0, -7.8]} scale={4.0} rotation={[0, 1.2, 0]} />
      <primitive object={sakuraR} position={[8.6, 0, -5.5]} scale={4.3} rotation={[0, 2.1, 0]} />
    </group>
  )
}

/** In-world 3D wooden picket sign planted beside each raised bed. */
function PicketSign3D({ text, tone }: { text: string; tone: 'good' | 'bad' | 'neutral' }) {
  const tex = useMemo(() => makeSignTexture(text, tone), [text, tone])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <group position={[-1.45, 0, 0.85]} rotation={[0, 0.24, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.1, 0.9, 0.08]} />
        <meshStandardMaterial color="#8f5c31" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.95, 0.04]} castShadow>
        <boxGeometry args={[1.28, 0.52, 0.06]} />
        <meshStandardMaterial color="#b9814c" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.95, 0.075]}>
        <planeGeometry args={[1.2, 0.45]} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  )
}

/** 5-stage 3D Strawberry Plant. */
function StrawberryPlant3D({ stage, sway }: { stage: number; sway: number }) {
  const scale = 0.42 + stage * 0.16
  return (
    <group scale={scale} rotation={[0, 0, sway]}>
      {/* Leafy bush lobes */}
      {[
        [0, 0.35, 0, 0.48],
        [-0.36, 0.28, 0.15, 0.36],
        [0.36, 0.28, 0.12, 0.36],
        [0, 0.3, -0.32, 0.38],
        [-0.22, 0.5, -0.1, 0.32],
        [0.24, 0.48, -0.08, 0.32],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
          <dodecahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#5c9436' : '#6ea842'} roughness={0.82} />
        </mesh>
      ))}
      {/* Stage 2+: white strawberry blossoms */}
      {stage >= 2 &&
        [[-0.34, 0.55, 0.32], [0.32, 0.58, 0.28], [0, 0.72, 0.22]].map(([x, y, z], i) => (
          <mesh key={`bl-${i}`} position={[x, y, z]} castShadow>
            <sphereGeometry args={[0.085, 8, 8]} />
            <meshStandardMaterial color="#fff9eb" roughness={0.7} />
          </mesh>
        ))}
      {/* Stage 3–4: ripe ruby strawberries */}
      {stage >= 3 &&
        [
          [-0.42, 0.38, 0.42],
          [0.38, 0.42, 0.4],
          [0.05, 0.52, 0.46],
          ...(stage >= 4 ? [[-0.18, 0.26, 0.48], [0.22, 0.28, 0.46]] : []),
        ].map(([x, y, z], i) => (
          <mesh key={`sb-${i}`} position={[x, y, z]} rotation={[0.2, 0, i % 2 ? -0.2 : 0.2]} castShadow>
            <coneGeometry args={[0.12, 0.24, 10]} />
            <meshStandardMaterial color="#e03a34" roughness={0.48} />
          </mesh>
        ))}
    </group>
  )
}

/** 5-stage 3D Matcha Tea Shrub. */
function MatchaPlant3D({ stage, sway }: { stage: number; sway: number }) {
  const scale = 0.45 + stage * 0.16
  return (
    <group scale={scale} rotation={[0, 0, sway]}>
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.13, 0.44, 8]} />
        <meshStandardMaterial color="#6e4b2c" roughness={0.85} />
      </mesh>
      {[
        [0, 0.62, 0, 0.52, '#5a8f33'],
        [-0.38, 0.48, 0.14, 0.38, '#6ca33c'],
        [0.38, 0.5, 0.12, 0.38, '#6ca33c'],
        [0, 0.85, -0.05, 0.38, '#88be48'],
      ].map(([x, y, z, r, col], i) => (
        <mesh key={i} position={[x as number, y as number, z as number]} castShadow receiveShadow>
          <dodecahedronGeometry args={[r as number, 1]} />
          <meshStandardMaterial color={col as string} roughness={0.8} />
        </mesh>
      ))}
      {/* Stage 3–4: bright ceremonial matcha leaf shoots */}
      {stage >= 3 &&
        [[-0.25, 0.98, 0.2], [0.24, 0.96, 0.22], [0, 1.15, 0.08], [-0.45, 0.68, 0.28], [0.46, 0.7, 0.26]].map(([x, y, z], i) => (
          <mesh key={`ml-${i}`} position={[x, y, z]} rotation={[0.3, i * 0.8, 0.25]} castShadow>
            <sphereGeometry args={[0.1, 8, 6]} />
            <meshStandardMaterial color="#b4dc58" emissive="#82b832" emissiveIntensity={stage >= 4 ? 0.25 : 0} roughness={0.68} />
          </mesh>
        ))}
    </group>
  )
}

/** 5-stage 3D Wooden Beehive with orbiting bees & golden honey glow. */
function HoneyHive3D({ stage }: { stage: number }) {
  const beesRef = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (beesRef.current) beesRef.current.rotation.y = clock.getElapsedTime() * 1.4
  })
  const tiers = Math.min(3, 1 + Math.floor(stage / 2))
  return (
    <group>
      {/* Stand legs */}
      {[-0.38, 0.38].map((lx) =>
        [-0.32, 0.32].map((lz) => (
          <mesh key={`${lx}-${lz}`} position={[lx, 0.2, lz]} castShadow>
            <boxGeometry args={[0.09, 0.4, 0.09]} />
            <meshStandardMaterial color="#7d4f28" roughness={0.75} />
          </mesh>
        )),
      )}
      {/* Stacked wooden hive supers */}
      {Array.from({ length: tiers }, (_, i) => (
        <mesh key={`tier-${i}`} position={[0, 0.54 + i * 0.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.96, 0.27, 0.84]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#d6a056' : '#c78f46'} roughness={0.65} />
        </mesh>
      ))}
      {/* Entrance slot */}
      <mesh position={[0, 0.48, 0.43]}>
        <boxGeometry args={[0.32, 0.07, 0.03]} />
        <meshStandardMaterial color="#382210" roughness={0.9} />
      </mesh>
      {/* Sloped roof */}
      <mesh position={[0, 0.46 + tiers * 0.3, 0]} castShadow>
        <boxGeometry args={[1.12, 0.1, 1.0]} />
        <meshStandardMaterial color="#8d582e" roughness={0.72} />
      </mesh>
      {/* Stage 3–4: golden honey drip */}
      {stage >= 3 && (
        <mesh position={[0.24, 0.58 + (tiers - 1) * 0.15, 0.43]} castShadow>
          <sphereGeometry args={[stage >= 4 ? 0.13 : 0.09, 10, 10]} />
          <meshStandardMaterial color="#f5b324" emissive="#e89a14" emissiveIntensity={stage >= 4 ? 0.35 : 0.1} roughness={0.25} />
        </mesh>
      )}
      {/* Orbiting bees */}
      <group ref={beesRef} position={[0, 0.95, 0]}>
        {[0, 2.1, 4.2].slice(0, 1 + Math.min(2, stage)).map((a, i) => (
          <mesh key={i} position={[Math.cos(a) * 0.82, Math.sin(a * 2) * 0.16, Math.sin(a) * 0.82]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshStandardMaterial color="#ffcf33" roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** One raised cedar bed + soil + 5-stage plant/hive + 3D picket sign + action FX. */
function GardenBed3D({
  id,
  plant,
  now,
  fx,
}: {
  id: GardenPlantId
  plant: PlantProgress
  now: number
  fx: GardenFxEvent | null
}) {
  const status = getPlantStatus(plant, now)
  const stage = stageIndex(plant.growth)
  const plantRef = useRef<THREE.Group>(null)
  const fxRef = useRef<THREE.Group>(null)
  const fxAge = useRef(99)
  const lastSeq = useRef(-1)

  if (fx && fx.plantId === id && fx.seq !== lastSeq.current) {
    lastSeq.current = fx.seq
    fxAge.current = 0
  }

  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime()
    if (plantRef.current) {
      plantRef.current.rotation.z = Math.sin(t * 1.6 + BED_X[id]) * 0.025
    }
    if (fxRef.current) {
      fxAge.current += dt
      const active = fxAge.current < 1.1
      fxRef.current.visible = active
      if (active) {
        const p = fxAge.current / 1.1
        fxRef.current.position.y = fx?.kind === 'water' ? 1.8 - p * 1.4 : 0.7 + p * 1.5
        fxRef.current.scale.setScalar(1 - p * 0.4)
      }
    }
  })

  const lastActivity = plant.history[0]
  const signText = lastActivity?.text ?? 'Ready for tending'
  const signTone = lastActivity?.tone ?? 'neutral'
  const soilColor = status === 'waiting' ? '#4a301c' : '#6b472b'

  return (
    <group position={[BED_X[id], 0, 0]}>
      {/* Raised cedar bed frame */}
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.55, 0.56, 1.95]} />
        <meshStandardMaterial color="#b87e48" roughness={0.62} />
      </mesh>
      {/* Top chamfered rim planks */}
      <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.72, 0.1, 2.12]} />
        <meshStandardMaterial color="#c98e55" roughness={0.58} />
      </mesh>
      {/* Soil mound (darker & richer when freshly watered) */}
      <mesh position={[0, 0.59, 0]} receiveShadow>
        <boxGeometry args={[2.32, 0.1, 1.72]} />
        <meshStandardMaterial color={soilColor} roughness={status === 'waiting' ? 0.55 : 0.92} />
      </mesh>
      {/* Tiny weeds when maintenance is missed */}
      {status === 'missed' &&
        [[-0.8, 0.5], [0.75, 0.45], [-0.65, -0.45]].map(([wx, wz], i) => (
          <mesh key={`w-${i}`} position={[wx, 0.72, wz]} rotation={[0, i, 0.2]}>
            <coneGeometry args={[0.07, 0.22, 5]} />
            <meshStandardMaterial color="#879440" roughness={0.9} />
          </mesh>
        ))}

      {/* Hero 5-stage plant / beehive */}
      <group ref={plantRef} position={[0, 0.64, 0]}>
        {id === 'strawberry' && <StrawberryPlant3D stage={stage} sway={0} />}
        {id === 'matcha' && <MatchaPlant3D stage={stage} sway={0} />}
        {id === 'honey' && <HoneyHive3D stage={stage} />}
      </group>

      {/* In-world 3D wooden picket sign */}
      <PicketSign3D text={signText} tone={signTone} />

      {/* 3D Micro-animation particle burst (water droplets / golden sparkles / harvest pop) */}
      <group ref={fxRef} visible={false}>
        {[-0.45, -0.2, 0, 0.22, 0.46].map((ox, i) => (
          <mesh key={i} position={[ox, (i % 2) * 0.25, (i % 3 - 1) * 0.22]}>
            <sphereGeometry args={[fx?.kind === 'harvest' ? 0.11 : 0.065, 8, 8]} />
            <meshStandardMaterial
              color={fx?.kind === 'water' ? '#7fd6ff' : '#ffd859'}
              emissive={fx?.kind === 'water' ? '#4fb4eb' : '#ffb830'}
              emissiveIntensity={1.1}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}

export function Garden3DScene({
  selectedId,
  plants,
  now,
  night,
  fx,
}: {
  selectedId: GardenPlantId
  plants: Record<GardenPlantId, PlantProgress>
  now: number
  night: boolean
  fx: GardenFxEvent | null
}) {
  const settings = useSceneLighting((s) => s.profiles.park[night ? 'night' : 'day'])

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ fov: 38, position: [BED_X[selectedId] + 0.55, 2.55, 5.25], near: 0.2, far: 140 }}
      gl={{ antialias: true, toneMapping: THREE.NoToneMapping, toneMappingExposure: settings.exposure }}
    >
      <color attach="background" args={[night ? '#1d2747' : '#e8d8e0']} />
      <fogExp2 attach="fog" args={[night ? '#222d52' : '#ecd9cf', 0.018]} />
      <GardenCamera selectedId={selectedId} />
      <hemisphereLight args={[settings.ambientColor, '#8c9252', (night ? 0.65 : 1.25) * settings.ambient]} />
      <directionalLight
        position={[10, 14, 9]}
        intensity={(night ? 0.7 : 1.85) * settings.sun}
        color={settings.sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <Suspense fallback={null}>
        <GardenBackdrop night={night} />
      </Suspense>
      {GARDEN_PLANTS.map((def) => (
        <GardenBed3D key={def.id} id={def.id} plant={plants[def.id]} now={now} fx={fx} />
      ))}
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={1.05} intensity={night ? 0.45 : 0.22} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette eskil={false} offset={0.28} darkness={0.28} />
      </EffectComposer>
    </Canvas>
  )
}
