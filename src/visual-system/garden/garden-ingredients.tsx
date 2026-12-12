import { useMemo } from 'react'
import * as THREE from 'three'
import { buildLathe, buildVariableTube } from '../characters/character-geometry'
import { createRoundedBox } from '../park/park-geometry'

export type GardenStage = 0 | 1 | 2 | 3 | 4

export interface GardenIngredientDef {
  id: string
  name: string
  stages: [string, string, string, string, string]
}

export const GARDEN_INGREDIENTS: GardenIngredientDef[] = [
  { id: 'matcha-powder', name: 'Matcha Tea Bush', stages: ['Tea Seedling', 'Young Leaves', 'Leafy Shrub', 'Shaded Blossoms', 'Emerald Flush'] },
  { id: 'strawberries', name: 'Strawberries', stages: ['Rosette Sprout', 'Leafy Runners', 'White Blossoms', 'Green Berries', 'Ripe Strawberries'] },
  { id: 'blueberries', name: 'Blueberries', stages: ['Woody Shoot', 'Leafy Bush', 'Bell Blossoms', 'Blush Berries', 'Ripe Blueberries'] },
  { id: 'peach-slices', name: 'Peach Tree', stages: ['Pit Sprout', 'Leafy Sapling', 'Pink Blossoms', 'Green Peaches', 'Ripe Peaches'] },
  { id: 'mango', name: 'Mango Tree', stages: ['Bronze Shoot', 'Tropical Crown', 'Flower Panicles', 'Green Mangoes', 'Ripe Mangoes'] },
  { id: 'tea', name: 'Green Tea Shrub', stages: ['Tea Shoot', 'Forked Stems', 'Jade Buds', 'Camellia Blooms', 'Plucking Tips'] },
  { id: 'banana', name: 'Banana Palm', stages: ['Cigar Sucker', 'Paddle Leaves', 'Arching Fronds', 'Purple Blossom', 'Golden Bunch'] },
  { id: 'watermelon', name: 'Watermelon Vine', stages: ['Vine Sprout', 'Lobed Runners', 'Yellow Blooms', 'Baby Melon', 'Striped Melon'] },
  { id: 'sugar-syrup', name: 'Sugar Cane', stages: ['Cane Shoot', 'Young Stalks', 'Segmented Culms', 'Feathery Plumes', 'Sweet Golden Cane'] },
  { id: 'oat-milk', name: 'Oat Patch', stages: ['Grass Blades', 'Green Oat Turf', 'Jointed Stalks', 'Nodding Panicles', 'Golden Oat Sheaves'] },
  { id: 'honey', name: 'Apiary Beehive', stages: ['Cedar Hive Box', 'Scout Bees', 'Wax Comb Frames', 'Stacked Super', 'Overflowing Honey'] },
  { id: 'water', name: 'Mountain Spring', stages: ['Mossy Basin', 'Bamboo Trickle', 'Rising Pool', 'Sparkling Well', 'Overflowing Spring'] },
  { id: 'ice-cubes', name: 'Frost Ice Basin', stages: ['Cold Slate Basin', 'Frost Rim', 'Freezing Sheet', 'Forming Cubes', 'Crystal Ice Blocks'] },
]

// ── Shared Reusable Sculpted Geometries & Canvas Textures ────────────────────

let cache: {
  leaf: THREE.BufferGeometry
  longLeaf: THREE.BufferGeometry
  broadFrond: THREE.BufferGeometry
  droplet: THREE.BufferGeometry
  slateBasin: THREE.BufferGeometry
  iceCube: THREE.BufferGeometry
  bananaFinger: THREE.BufferGeometry
  mangoFruit: THREE.BufferGeometry
  melonTex: THREE.CanvasTexture
  berryTex: THREE.CanvasTexture
  mangoTex: THREE.CanvasTexture
  peachTex: THREE.CanvasTexture
} | null = null

function getGeoms() {
  if (cache) return cache

  // Classic ovate botanical leaf
  const leafShape = new THREE.Shape()
  leafShape.moveTo(0, 0)
  leafShape.quadraticCurveTo(0.18, 0.13, 0.01, 0.42)
  leafShape.quadraticCurveTo(-0.18, 0.14, 0, 0)
  const leaf = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 3,
    curveSegments: 12,
  })
  leaf.center()
  leaf.computeVertexNormals()

  // Lanceolate leaf (mango, peach, cane)
  const longShape = new THREE.Shape()
  longShape.moveTo(0, 0)
  longShape.quadraticCurveTo(0.11, 0.22, 0, 0.58)
  longShape.quadraticCurveTo(-0.11, 0.22, 0, 0)
  const longLeaf = new THREE.ExtrudeGeometry(longShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 12,
  })
  longLeaf.center()
  longLeaf.computeVertexNormals()

  // Broad banana frond
  const frondShape = new THREE.Shape()
  frondShape.moveTo(0, 0)
  frondShape.quadraticCurveTo(0.24, 0.28, 0.14, 0.68)
  frondShape.quadraticCurveTo(0, 0.78, -0.14, 0.68)
  frondShape.quadraticCurveTo(-0.24, 0.28, 0, 0)
  const broadFrond = new THREE.ExtrudeGeometry(frondShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 14,
  })
  broadFrond.center()
  broadFrond.computeVertexNormals()

  // Glossy teardrop droplet
  const droplet = buildLathe(p => {
    p.moveTo(0, 0)
    p.bezierCurveTo(0.22, 0.0, 0.26, 0.24, 0.12, 0.46)
    p.quadraticCurveTo(0.03, 0.58, 0, 0.66)
  }, 24, 12)

  // Stone chill basin & faceted ice cube
  const slateBasin = createRoundedBox(0.96, 0.24, 0.66, 0.08)
  const iceCube = createRoundedBox(0.22, 0.22, 0.22, 0.045)

  // Curved single banana finger (grouped into hands)
  const bananaFinger = buildVariableTube(
    [
      new THREE.Vector3(0, 0.18, 0),
      new THREE.Vector3(0.06, 0.08, 0.02),
      new THREE.Vector3(0.11, -0.04, 0.03),
      new THREE.Vector3(0.10, -0.16, 0.01),
      new THREE.Vector3(0.04, -0.24, -0.01),
    ],
    t => {
      const m = Math.sin(t * Math.PI)
      const r = 0.022 + 0.038 * Math.pow(Math.max(0, m), 0.6)
      return [r, r * 0.9]
    },
    16,
    10,
    true,
  )

  // Plump teardrop mango fruit (lathe)
  const mangoFruit = buildLathe(p => {
    p.moveTo(0, -0.18)
    p.bezierCurveTo(0.13, -0.18, 0.16, -0.02, 0.13, 0.10)
    p.bezierCurveTo(0.10, 0.18, 0.04, 0.22, 0, 0.23)
  }, 20, 12)

  // Striped heirloom watermelon texture
  const mCanvas = document.createElement('canvas')
  mCanvas.width = 256
  mCanvas.height = 128
  const mCtx = mCanvas.getContext('2d')!
  mCtx.fillStyle = '#5ea847'
  mCtx.fillRect(0, 0, 256, 128)
  mCtx.fillStyle = '#245222'
  for (let i = 0; i < 8; i++) {
    mCtx.fillRect(i * 32 + 5, 0, 13, 128)
  }
  const melonTex = new THREE.CanvasTexture(mCanvas)
  melonTex.colorSpace = THREE.SRGBColorSpace

  // Speckled strawberry texture
  const bCanvas = document.createElement('canvas')
  bCanvas.width = 128
  bCanvas.height = 128
  const bCtx = bCanvas.getContext('2d')!
  bCtx.fillStyle = '#dc3a2c'
  bCtx.fillRect(0, 0, 128, 128)
  bCtx.fillStyle = '#f8da78'
  for (let y = 12; y < 120; y += 20) {
    for (let x = 10; x < 120; x += 22) {
      bCtx.beginPath()
      bCtx.arc(x + ((y / 20) % 2) * 10, y, 2.5, 0, Math.PI * 2)
      bCtx.fill()
    }
  }
  const berryTex = new THREE.CanvasTexture(bCanvas)
  berryTex.colorSpace = THREE.SRGBColorSpace

  // Sunset mango gradient texture (coral blush -> golden yellow -> hints of lime)
  const mgCanvas = document.createElement('canvas')
  mgCanvas.width = 64
  mgCanvas.height = 128
  const mgCtx = mgCanvas.getContext('2d')!
  const mgGrad = mgCtx.createLinearGradient(0, 0, 0, 128)
  mgGrad.addColorStop(0, '#e8523e')
  mgGrad.addColorStop(0.45, '#f59e30')
  mgGrad.addColorStop(0.85, '#f4c838')
  mgGrad.addColorStop(1, '#9cc44a')
  mgCtx.fillStyle = mgGrad
  mgCtx.fillRect(0, 0, 64, 128)
  const mangoTex = new THREE.CanvasTexture(mgCanvas)
  mangoTex.colorSpace = THREE.SRGBColorSpace

  // Blushing peach texture
  const pCanvas = document.createElement('canvas')
  pCanvas.width = 64
  pCanvas.height = 128
  const pCtx = pCanvas.getContext('2d')!
  const pGrad = pCtx.createLinearGradient(0, 0, 0, 128)
  pGrad.addColorStop(0, '#e86862')
  pGrad.addColorStop(0.5, '#f6a27c')
  pGrad.addColorStop(1, '#f8d288')
  pCtx.fillStyle = pGrad
  pCtx.fillRect(0, 0, 64, 128)
  const peachTex = new THREE.CanvasTexture(pCanvas)
  peachTex.colorSpace = THREE.SRGBColorSpace

  cache = {
    leaf,
    longLeaf,
    broadFrond,
    droplet,
    slateBasin,
    iceCube,
    bananaFinger,
    mangoFruit,
    melonTex,
    berryTex,
    mangoTex,
    peachTex,
  }
  return cache
}

// ── Shared Botanical Sub-Components ──────────────────────────────────────────

function ClayMat({
  color,
  clay,
  roughness = 0.65,
  metalness = 0,
  transparent = false,
  opacity = 1,
  emissive,
  emissiveIntensity = 0,
  map,
}: {
  color: string
  clay: boolean
  roughness?: number
  metalness?: number
  transparent?: boolean
  opacity?: number
  emissive?: string
  emissiveIntensity?: number
  map?: THREE.Texture
}) {
  return (
    <meshStandardMaterial
      color={clay ? '#c6c6c6' : (map ? '#ffffff' : color)}
      roughness={roughness}
      metalness={clay ? 0 : metalness}
      transparent={transparent}
      opacity={opacity}
      emissive={clay ? '#000000' : (emissive ?? '#000000')}
      emissiveIntensity={clay ? 0 : emissiveIntensity}
      map={clay ? undefined : map}
    />
  )
}

function Sprout({
  clay,
  leafColor = '#7ec04c',
  stemColor = '#6ca844',
  seedColor,
}: {
  clay: boolean
  leafColor?: string
  stemColor?: string
  seedColor?: string
}) {
  const g = useMemo(() => getGeoms(), [])
  return (
    <group>
      <mesh position={[0, 0.05, 0]} scale={[1.15, 0.34, 1.15]} castShadow receiveShadow>
        <sphereGeometry args={[0.26, 18, 12]} />
        <ClayMat color="#6d4c32" clay={clay} roughness={0.94} />
      </mesh>
      {seedColor && (
        <mesh position={[0.06, 0.08, 0.08]} rotation={[0.4, 0.6, 0.3]} scale={[1, 0.72, 1.35]} castShadow>
          <sphereGeometry args={[0.09, 12, 10]} />
          <ClayMat color={seedColor} clay={clay} roughness={0.82} />
        </mesh>
      )}
      <mesh position={[0, 0.18, 0]} castShadow>
        <capsuleGeometry args={[0.032, 0.18, 8, 10]} />
        <ClayMat color={stemColor} clay={clay} />
      </mesh>
      <mesh geometry={g.leaf} position={[-0.12, 0.32, 0]} rotation={[0.14, 0, 0.88]} scale={0.62} castShadow>
        <ClayMat color={leafColor} clay={clay} />
      </mesh>
      <mesh geometry={g.leaf} position={[0.12, 0.32, 0]} rotation={[0.14, 0, -0.88]} scale={0.62} castShadow>
        <ClayMat color={leafColor} clay={clay} />
      </mesh>
    </group>
  )
}

function Blossom({
  clay,
  position,
  petalColor = '#fffaf0',
  centerColor = '#f5c84c',
  scale = 1,
}: {
  clay: boolean
  position: [number, number, number]
  petalColor?: string
  centerColor?: string
  scale?: number
}) {
  return (
    <group position={position} scale={scale}>
      {[0, 1.26, 2.51, 3.77, 5.03].map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * 0.068, 0, Math.sin(a) * 0.068]} scale={[1, 0.48, 1]} castShadow>
          <sphereGeometry args={[0.044, 10, 8]} />
          <ClayMat color={petalColor} clay={clay} />
        </mesh>
      ))}
      <mesh position={[0, 0.015, 0]}>
        <sphereGeometry args={[0.036, 10, 8]} />
        <ClayMat color={centerColor} clay={clay} />
      </mesh>
    </group>
  )
}

function HoneyBee({
  clay,
  position,
  rotationY = 0,
}: {
  clay: boolean
  position: [number, number, number]
  rotationY?: number
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh scale={[1.3, 0.85, 0.85]} castShadow>
        <sphereGeometry args={[0.055, 12, 10]} />
        <ClayMat color="#f6c232" clay={clay} roughness={0.42} />
      </mesh>
      <mesh position={[0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.048, 0.048, 0.036, 10]} />
        <ClayMat color="#2d241c" clay={clay} roughness={0.6} />
      </mesh>
      <mesh position={[-0.01, 0.05, 0.03]} rotation={[0.5, 0, 0.25]} scale={[0.9, 0.2, 1.4]}>
        <sphereGeometry args={[0.038, 8, 8]} />
        <ClayMat color="#f4fbff" clay={clay} transparent opacity={0.78} roughness={0.2} />
      </mesh>
      <mesh position={[-0.01, 0.05, -0.03]} rotation={[-0.5, 0, 0.25]} scale={[0.9, 0.2, 1.4]}>
        <sphereGeometry args={[0.038, 8, 8]} />
        <ClayMat color="#f4fbff" clay={clay} transparent opacity={0.78} roughness={0.2} />
      </mesh>
    </group>
  )
}

// ── Main Renderer for All 13 Crops × 5 Real Botanical/Source Stages ──────────

export function IngredientStageModel({
  ingredientId,
  stage,
  clay,
}: {
  ingredientId: string
  stage: GardenStage
  clay: boolean
}) {
  const g = useMemo(() => getGeoms(), [])

  switch (ingredientId) {
    // ── 1. MATCHA (Shade-Grown Camellia sinensis Uji Tea Bush) ───────────────
    case 'matcha-powder': {
      if (stage === 0) return <Sprout clay={clay} leafColor="#6cb846" seedColor="#8b6642" />
      const bushScale = stage === 1 ? 0.62 : stage === 2 ? 0.86 : stage === 3 ? 1.0 : 1.12
      return (
        <group>
          {/* Woody tea stems */}
          <mesh position={[0, 0.16 * bushScale, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.068, 0.32 * bushScale, 10]} />
            <ClayMat color="#6d5038" clay={clay} roughness={0.85} />
          </mesh>
          {/* Tiered tea foliage canopy */}
          {(stage >= 1 ? [
            [0, 0.34, 0, 0.28, '#3f8432'],
            [-0.18, 0.28, 0.08, 0.21, '#4d9638'],
            [0.18, 0.28, -0.06, 0.22, '#4d9638'],
          ] : []).map(([x, y, z, r, c], i) => (
            <mesh key={i} position={[(x as number) * bushScale, (y as number) * bushScale, (z as number) * bushScale]} scale={[1.18, 0.82, 1.12]} castShadow>
              <sphereGeometry args={[(r as number) * bushScale, 16, 12]} />
              <ClayMat color={c as string} clay={clay} roughness={0.72} />
            </mesh>
          ))}
          {/* Extra lush rounded hedge volume in stage 2+ */}
          {stage >= 2 && [
            [0, 0.44, 0.14, 0.18],
            [-0.22, 0.36, -0.1, 0.17],
            [0.22, 0.38, 0.12, 0.17],
          ].map(([x, y, z, r], i) => (
            <mesh key={i} position={[x * bushScale, y * bushScale, z * bushScale]} castShadow>
              <sphereGeometry args={[r * bushScale, 14, 12]} />
              <ClayMat color="#56a63e" clay={clay} roughness={0.68} />
            </mesh>
          ))}
          {/* Stage 3: Bamboo Uji shade-cloth stakes + white camellia blossoms */}
          {stage >= 3 && (
            <>
              {[[-0.44, -0.26], [0.44, -0.26], [-0.44, 0.26], [0.44, 0.26]].map(([px, pz], i) => (
                <mesh key={i} position={[px, 0.44, pz]} castShadow>
                  <cylinderGeometry args={[0.018, 0.022, 0.88, 8]} />
                  <ClayMat color="#a88c52" clay={clay} roughness={0.78} />
                </mesh>
              ))}
              <mesh position={[0, 0.86, 0]} castShadow>
                <boxGeometry args={[0.96, 0.03, 0.60]} />
                <ClayMat color="#36442c" clay={clay} transparent opacity={stage === 4 ? 0.42 : 0.62} roughness={0.92} />
              </mesh>
              <Blossom clay={clay} position={[-0.22, 0.56, 0.18]} scale={0.9} />
              <Blossom clay={clay} position={[0.20, 0.58, 0.14]} scale={0.85} />
            </>
          )}
          {/* Stage 4: Glowing tender vibrant-emerald Tencha spring-flush tips! */}
          {stage === 4 && [
            [-0.24, 0.64, 0.08, 0.45],
            [0, 0.70, 0.02, 0.05],
            [0.24, 0.64, 0.10, -0.45],
            [-0.12, 0.66, -0.14, 0.3],
            [0.14, 0.66, -0.12, -0.3],
          ].map(([x, y, z, rz], i) => (
            <mesh key={i} geometry={g.leaf} position={[x, y, z]} rotation={[0.25, i * 0.7, rz]} scale={0.76} castShadow>
              <ClayMat color="#9ae64e" clay={clay} emissive="#5ea824" emissiveIntensity={0.22} roughness={0.48} />
            </mesh>
          ))}
        </group>
      )
    }

    // ── 2. STRAWBERRIES (Creeping Strawberry Rosette & Berry Patch) ──────────
    case 'strawberries': {
      if (stage === 0) return <Sprout clay={clay} leafColor="#6eb442" />
      const leafAngles = stage === 1 ? [0, 1.57, 3.14, 4.71] : [0, 1.05, 2.09, 3.14, 4.19, 5.24]
      return (
        <group>
          {/* Low lush strawberry leaf mound */}
          {leafAngles.map((a, i) => (
            <mesh
              key={i}
              geometry={g.leaf}
              position={[Math.cos(a) * 0.22, 0.20 + (i % 2) * 0.08, Math.sin(a) * 0.22]}
              rotation={[0.68, -a + Math.PI / 2, 0]}
              scale={stage >= 2 ? 0.94 : 0.76}
              castShadow
            >
              <ClayMat color={i % 2 === 0 ? '#509436' : '#64ab42'} clay={clay} roughness={0.68} />
            </mesh>
          ))}
          {stage >= 2 && (
            <mesh position={[0, 0.22, 0]} scale={[1.25, 0.68, 1.25]} castShadow>
              <sphereGeometry args={[0.22, 16, 12]} />
              <ClayMat color="#488832" clay={clay} roughness={0.74} />
            </mesh>
          )}
          {/* Stage 2 & 3: White 5-petal strawberry blossoms */}
          {stage >= 2 && (
            <>
              <Blossom clay={clay} position={[-0.14, 0.42, 0.14]} scale={0.95} />
              <Blossom clay={clay} position={[0.16, 0.44, 0.08]} scale={0.9} />
              {stage === 2 && <Blossom clay={clay} position={[0, 0.48, -0.10]} scale={0.85} />}
            </>
          )}
          {/* Stage 3: Pale green & blushing unripe strawberries */}
          {stage === 3 && [
            [-0.26, 0.16, 0.18, '#a6cc62'],
            [0.24, 0.16, 0.18, '#e89684'],
            [0.02, 0.14, 0.28, '#bcd46a'],
          ].map(([x, y, z, col], i) => (
            <mesh key={i} position={[x as number, y as number, z as number]} scale={[0.85, 1.15, 0.85]} castShadow>
              <sphereGeometry args={[0.11, 14, 12]} />
              <ClayMat color={col as string} clay={clay} roughness={0.55} />
            </mesh>
          ))}
          {/* Stage 4: Plump ruby-red speckled ripe strawberries overflowing the mound! */}
          {stage === 4 && [
            [-0.26, 0.18, 0.20, 0.24],
            [0.25, 0.19, 0.19, -0.22],
            [0.0, 0.16, 0.30, 0.06],
            [-0.16, 0.24, -0.20, 0.18],
            [0.20, 0.22, -0.18, -0.2],
          ].map(([x, y, z, rz], i) => (
            <group key={i} position={[x, y, z]} rotation={[0.12, 0, rz]}>
              <mesh scale={[0.9, 1.2, 0.9]} castShadow>
                <sphereGeometry args={[0.145, 16, 14]} />
                <ClayMat color="#dc3a2c" clay={clay} map={g.berryTex} roughness={0.42} />
              </mesh>
              <mesh position={[0, 0.15, 0]} scale={[1.1, 0.35, 1.1]}>
                <coneGeometry args={[0.09, 0.08, 6]} />
                <ClayMat color="#4f9236" clay={clay} />
              </mesh>
            </group>
          ))}
        </group>
      )
    }

    // ── 3. BLUEBERRIES (Woody Vaccinium Shrub) ───────────────────────────────
    case 'blueberries': {
      if (stage === 0) return <Sprout clay={clay} stemColor="#84523a" leafColor="#62a246" />
      const s = stage === 1 ? 0.68 : stage === 2 ? 0.86 : stage === 3 ? 0.98 : 1.1
      return (
        <group>
          {/* Multi-branched woody shrub stems */}
          {[[-0.08, 0.18, 0.26], [0.08, -0.16, -0.24], [0, 0, 0.04]].map(([x, rz, rx], i) => (
            <mesh key={i} position={[x * s, 0.24 * s, 0]} rotation={[rx, 0, rz]} castShadow>
              <cylinderGeometry args={[0.022, 0.036, 0.48 * s, 8]} />
              <ClayMat color="#7b523c" clay={clay} roughness={0.86} />
            </mesh>
          ))}
          {/* Rounded blueberry shrub foliage clusters */}
          {[
            [0, 0.44, 0, 0.24, '#4c8e3c'],
            [-0.20, 0.38, 0.08, 0.18, '#5aa246'],
            [0.20, 0.38, -0.06, 0.18, '#5aa246'],
            [0.02, 0.36, 0.16, 0.16, '#62aa4c'],
          ].map(([x, y, z, r, c], i) => (
            <mesh key={i} position={[(x as number) * s, (y as number) * s, (z as number) * s]} castShadow>
              <sphereGeometry args={[(r as number) * s, 14, 12]} />
              <ClayMat color={c as string} clay={clay} roughness={0.72} />
            </mesh>
          ))}
          {/* Stage 2: Dainty hanging white-pink bell blossoms */}
          {stage === 2 && [
            [-0.22, 0.34, 0.16],
            [0.18, 0.36, 0.18],
            [0, 0.48, 0.18],
            [-0.08, 0.44, -0.18],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} castShadow>
              <cylinderGeometry args={[0.032, 0.048, 0.08, 10]} />
              <ClayMat color="#fff0f4" clay={clay} roughness={0.5} />
            </mesh>
          ))}
          {/* Stage 3: Ripening green & violet-blush berries */}
          {stage === 3 && [
            [-0.24, 0.38, 0.16, '#a4cc64'],
            [-0.14, 0.48, 0.18, '#7e78b8'],
            [0.20, 0.40, 0.16, '#a4cc64'],
            [0.10, 0.32, 0.22, '#706eb2'],
            [0.0, 0.56, 0.12, '#8b84c0'],
          ].map(([x, y, z, col], i) => (
            <mesh key={i} position={[x as number, y as number, z as number]} castShadow>
              <sphereGeometry args={[0.072, 12, 10]} />
              <ClayMat color={col as string} clay={clay} roughness={0.45} />
            </mesh>
          ))}
          {/* Stage 4: Abundant deep indigo blueberries with powdery silver bloom */}
          {stage === 4 && [
            [-0.26, 0.42, 0.18],
            [-0.16, 0.54, 0.20],
            [-0.18, 0.34, 0.24],
            [0.22, 0.44, 0.18],
            [0.14, 0.34, 0.24],
            [0.24, 0.52, -0.06],
            [0.02, 0.62, 0.14],
            [-0.04, 0.46, 0.28],
            [0.06, 0.52, -0.18],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} castShadow>
              <sphereGeometry args={[0.088, 14, 12]} />
              <ClayMat color={i % 2 === 0 ? '#4050a8' : '#5364be'} clay={clay} roughness={0.38} />
            </mesh>
          ))}
        </group>
      )
    }

    // ── 4. PEACHES (Miniature Flowering & Fruiting Peach Sapling) ────────────
    case 'peach-slices': {
      if (stage === 0) return <Sprout clay={clay} seedColor="#b2744a" leafColor="#72b248" />
      const h = stage === 1 ? 0.68 : stage === 2 ? 0.86 : stage === 3 ? 0.98 : 1.12
      return (
        <group>
          {/* Tapered sapling trunk & Y-branches */}
          <mesh position={[0, 0.28 * h, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.075, 0.56 * h, 12]} />
            <ClayMat color="#7d563c" clay={clay} roughness={0.85} />
          </mesh>
          <mesh position={[-0.12 * h, 0.48 * h, 0]} rotation={[0, 0, 0.52]} castShadow>
            <cylinderGeometry args={[0.026, 0.042, 0.34 * h, 10]} />
            <ClayMat color="#7d563c" clay={clay} roughness={0.85} />
          </mesh>
          <mesh position={[0.12 * h, 0.50 * h, 0.02]} rotation={[0, 0, -0.48]} castShadow>
            <cylinderGeometry args={[0.026, 0.042, 0.32 * h, 10]} />
            <ClayMat color="#7d563c" clay={clay} roughness={0.85} />
          </mesh>
          {/* Leafy crown */}
          {[
            [0, 0.68, 0, 0.26, '#589c3e'],
            [-0.22, 0.58, 0.06, 0.21, '#68ad48'],
            [0.22, 0.60, -0.04, 0.21, '#68ad48'],
          ].map(([x, y, z, r, c], i) => (
            <mesh key={i} position={[(x as number) * h, (y as number) * h, (z as number) * h]} castShadow>
              <sphereGeometry args={[(r as number) * h, 16, 12]} />
              <ClayMat color={c as string} clay={clay} roughness={0.7} />
            </mesh>
          ))}
          {/* Stage 2 & 3: Rosy pink peach blossoms */}
          {stage >= 2 && stage <= 3 && [
            [-0.26, 0.58, 0.16],
            [0.24, 0.62, 0.14],
            [0.0, 0.78, 0.14],
            [-0.10, 0.72, -0.14],
            [0.14, 0.54, 0.18],
          ].map(([x, y, z], i) => (
            <Blossom key={i} clay={clay} position={[x * h, y * h, z * h]} petalColor="#ffb8cc" centerColor="#f5c048" scale={0.95} />
          ))}
          {/* Stage 3: Small fuzzy green unripe peaches */}
          {stage === 3 && [
            [-0.22, 0.46, 0.16],
            [0.20, 0.48, 0.14],
            [0.02, 0.54, 0.22],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} castShadow>
              <sphereGeometry args={[0.095, 14, 12]} />
              <ClayMat color="#a2c85e" clay={clay} roughness={0.78} />
            </mesh>
          ))}
          {/* Stage 4: Plump golden-rose blushing ripe peaches hanging from branches! */}
          {stage === 4 && [
            [-0.26, 0.52, 0.18],
            [0.25, 0.56, 0.16],
            [0.02, 0.62, 0.26],
            [-0.14, 0.72, -0.16],
            [0.16, 0.74, -0.12],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} scale={[1.05, 0.98, 1.0]} castShadow>
              <sphereGeometry args={[0.135, 16, 14]} />
              <ClayMat color="#f6a27c" clay={clay} map={g.peachTex} roughness={0.58} />
            </mesh>
          ))}
        </group>
      )
    }

    // ── 5. MANGO (Dedicated Tropical Mango Sapling with Bronze Flush Leaves) ──
    case 'mango': {
      if (stage === 0) return <Sprout clay={clay} leafColor="#c6623e" stemColor="#8e623a" seedColor="#d4b888" />
      const h = stage === 1 ? 0.72 : stage === 2 ? 0.88 : stage === 3 ? 1.0 : 1.12
      return (
        <group>
          {/* Sturdy tropical trunk */}
          <mesh position={[0, 0.30 * h, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.082, 0.60 * h, 12]} />
            <ClayMat color="#755238" clay={clay} roughness={0.86} />
          </mesh>
          {/* Drooping glossy lanceolate mango leaves */}
          {[0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4].map((a, i) => (
            <mesh
              key={i}
              geometry={g.longLeaf}
              position={[Math.cos(a) * 0.24 * h, (0.58 + (i % 2) * 0.10) * h, Math.sin(a) * 0.24 * h]}
              rotation={[0.92, -a + Math.PI / 2, 0]}
              scale={0.85 * h}
              castShadow
            >
              <ClayMat color={i % 3 === 0 && stage <= 2 ? '#b8623c' : '#3a8436'} clay={clay} roughness={0.44} />
            </mesh>
          ))}
          <mesh position={[0, 0.68 * h, 0]} scale={[1.15, 0.78, 1.15]} castShadow>
            <sphereGeometry args={[0.24 * h, 16, 12]} />
            <ClayMat color="#408e3a" clay={clay} roughness={0.52} />
          </mesh>
          {/* Stage 2: Upright cream-gold mango flower panicles */}
          {stage === 2 && [[-0.14, 0.84, 0.06], [0.14, 0.86, -0.04], [0, 0.92, 0.12]].map(([x, y, z], i) => (
            <mesh key={i} position={[x * h, y * h, z * h]} castShadow>
              <coneGeometry args={[0.065, 0.24, 10]} />
              <ClayMat color="#f6e49e" clay={clay} roughness={0.75} />
            </mesh>
          ))}
          {/* Stage 3: Hanging slender green mangoes */}
          {stage === 3 && [
            [-0.24, 0.42, 0.16, 0.18],
            [0.24, 0.44, 0.14, -0.18],
            [0.0, 0.40, 0.24, 0.05],
          ].map(([x, y, z, rz], i) => (
            <mesh key={i} geometry={g.mangoFruit} position={[x, y, z]} rotation={[0, 0, rz]} scale={0.68} castShadow>
              <ClayMat color="#7cb442" clay={clay} roughness={0.42} />
            </mesh>
          ))}
          {/* Stage 4: Lush sunset-coral & gold ripe teardrop mangoes! */}
          {stage === 4 && [
            [-0.26, 0.44, 0.18, 0.2],
            [0.26, 0.46, 0.16, -0.2],
            [0.02, 0.42, 0.28, 0.04],
            [-0.12, 0.48, -0.22, -0.12],
          ].map(([x, y, z, rz], i) => (
            <mesh key={i} geometry={g.mangoFruit} position={[x, y, z]} rotation={[0.1, i * 0.6, rz]} scale={0.94} castShadow>
              <ClayMat color="#f59e30" clay={clay} map={g.mangoTex} roughness={0.34} />
            </mesh>
          ))}
        </group>
      )
    }

    // ── 6. TEA LEAVES (Aromatic Green Tea Camellia Shrub) ────────────────────
    case 'tea': {
      if (stage === 0) return <Sprout clay={clay} leafColor="#78be4a" />
      const s = stage === 1 ? 0.68 : stage === 2 ? 0.86 : stage === 3 ? 1.0 : 1.12
      return (
        <group>
          {[-0.1, 0, 0.1].map((x, i) => (
            <mesh key={i} position={[x * s, 0.20 * s, (i - 1) * 0.04]} rotation={[0, 0, -x * 1.4]} castShadow>
              <cylinderGeometry args={[0.022, 0.036, 0.40 * s, 8]} />
              <ClayMat color="#6c5238" clay={clay} roughness={0.85} />
            </mesh>
          ))}
          {[0, 0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6].map((a, i) => (
            <mesh
              key={i}
              geometry={g.leaf}
              position={[Math.cos(a) * 0.24 * s, (0.34 + (i % 3) * 0.08) * s, Math.sin(a) * 0.24 * s]}
              rotation={[0.52, -a + Math.PI / 2, 0]}
              scale={0.78 * s}
              castShadow
            >
              <ClayMat color={i % 2 === 0 ? '#4e9638' : '#6cb446'} clay={clay} roughness={0.5} />
            </mesh>
          ))}
          {stage >= 2 && (
            <mesh position={[0, 0.38 * s, 0]} scale={[1.15, 0.82, 1.15]} castShadow>
              <sphereGeometry args={[0.20 * s, 14, 12]} />
              <ClayMat color="#468c34" clay={clay} roughness={0.62} />
            </mesh>
          )}
          {stage >= 3 && (
            <>
              <Blossom clay={clay} position={[-0.22 * s, 0.48 * s, 0.16 * s]} scale={1.0} />
              <Blossom clay={clay} position={[0.20 * s, 0.50 * s, 0.14 * s]} scale={0.95} />
              <Blossom clay={clay} position={[0.0, 0.56 * s, -0.14 * s]} scale={0.9} />
            </>
          )}
          {/* Stage 4: Fresh glossy two-leaves-and-a-bud silver-green plucking tips */}
          {stage === 4 && [[-0.20, 0.62, 0.08], [0, 0.68, 0.04], [0.22, 0.62, 0.06], [0.04, 0.64, -0.14]].map(([x, y, z], i) => (
            <group key={i} position={[x, y, z]}>
              <mesh geometry={g.leaf} position={[-0.07, 0.04, 0]} rotation={[0.2, 0, 0.65]} scale={0.55} castShadow>
                <ClayMat color="#a2e056" clay={clay} roughness={0.38} />
              </mesh>
              <mesh geometry={g.leaf} position={[0.07, 0.04, 0]} rotation={[0.2, 0, -0.65]} scale={0.55} castShadow>
                <ClayMat color="#a2e056" clay={clay} roughness={0.38} />
              </mesh>
              <mesh position={[0, 0.08, 0]} castShadow>
                <coneGeometry args={[0.026, 0.11, 8]} />
                <ClayMat color="#c8f078" clay={clay} emissive="#76b834" emissiveIntensity={0.2} />
              </mesh>
            </group>
          ))}
        </group>
      )
    }

    // ── 7. BANANA (Tropical Banana Palm with Blossom Bell & Golden Hand) ─────
    case 'banana': {
      if (stage === 0) {
        return (
          <group>
            <mesh position={[0, 0.05, 0]} scale={[1.15, 0.34, 1.15]} receiveShadow>
              <sphereGeometry args={[0.26, 16, 12]} />
              <ClayMat color="#6d4c32" clay={clay} roughness={0.94} />
            </mesh>
            {/* Rolled cigar banana sucker shoot */}
            <mesh position={[0, 0.24, 0]} rotation={[0, 0, -0.08]} castShadow>
              <coneGeometry args={[0.075, 0.42, 12]} />
              <ClayMat color="#82c44c" clay={clay} roughness={0.55} />
            </mesh>
          </group>
        )
      }
      const h = stage === 1 ? 0.62 : stage === 2 ? 0.84 : stage === 3 ? 0.98 : 1.1
      const frondCount = stage === 1 ? 3 : 5
      return (
        <group>
          {/* Layered green-brown banana pseudostem */}
          <mesh position={[0, 0.30 * h, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.125, 0.60 * h, 14]} />
            <ClayMat color="#6f8442" clay={clay} roughness={0.78} />
          </mesh>
          {/* Arching broad banana fronds */}
          {Array.from({ length: frondCount }).map((_, i) => {
            const a = (i / frondCount) * Math.PI * 2 + 0.3
            return (
              <mesh
                key={i}
                geometry={g.broadFrond}
                position={[Math.cos(a) * 0.30 * h, 0.60 * h, Math.sin(a) * 0.30 * h]}
                rotation={[1.05, -a + Math.PI / 2, 0]}
                scale={0.78 * h}
                castShadow
              >
                <ClayMat color={i % 2 === 0 ? '#5ca63e' : '#6eb848'} clay={clay} roughness={0.52} />
              </mesh>
            )
          })}
          {/* Stage 3: Hanging deep-purple banana flower heart + tiny green fingers */}
          {stage === 3 && (
            <group position={[0.18, 0.44, 0.14]}>
              <mesh position={[0, -0.18, 0]} rotation={[Math.PI, 0, 0]} castShadow>
                <coneGeometry args={[0.085, 0.24, 12]} />
                <ClayMat color="#7d2c48" clay={clay} roughness={0.58} />
              </mesh>
              {[-0.08, 0, 0.08].map((dx, i) => (
                <mesh key={i} geometry={g.bananaFinger} position={[dx, 0.02, 0.04]} rotation={[0, dx * 3, 0]} scale={0.55} castShadow>
                  <ClayMat color="#8bc44c" clay={clay} roughness={0.55} />
                </mesh>
              ))}
            </group>
          )}
          {/* Stage 4: Full golden-yellow curved banana hand hanging from stalk! */}
          {stage === 4 && (
            <group position={[0.16, 0.48, 0.14]} rotation={[0.1, 0.4, 0]}>
              {[-0.10, -0.05, 0, 0.05, 0.10].map((dx, i) => (
                <mesh key={i} geometry={g.bananaFinger} position={[dx, 0, Math.abs(dx) * 0.25]} rotation={[0, dx * 2.2, 0.12]} scale={0.96} castShadow>
                  <ClayMat color="#f6d23c" clay={clay} roughness={0.44} />
                </mesh>
              ))}
              <mesh position={[0, -0.28, 0.02]} rotation={[Math.PI, 0, 0]} castShadow>
                <coneGeometry args={[0.055, 0.14, 10]} />
                <ClayMat color="#7d2c48" clay={clay} roughness={0.62} />
              </mesh>
            </group>
          )}
        </group>
      )
    }

    // ── 8. WATERMELON (Sprawling Melon Vine & Striped Heirloom Fruit) ────────
    case 'watermelon': {
      if (stage === 0) return <Sprout clay={clay} leafColor="#62aa42" />
      return (
        <group>
          {/* Creeping vine stem across the soil */}
          <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0.25]} castShadow>
            <torusGeometry args={[0.26, 0.026, 8, 22, stage === 1 ? Math.PI * 1.1 : Math.PI * 1.8]} />
            <ClayMat color="#4e8c36" clay={clay} roughness={0.78} />
          </mesh>
          {/* Broad lobed vine leaves */}
          {(stage === 1
            ? [[-0.24, 0.12, 0.12], [0.22, 0.12, -0.10], [0, 0.14, 0.22]]
            : [[-0.32, 0.14, 0.14], [0.30, 0.14, -0.12], [-0.14, 0.15, -0.26], [0.24, 0.14, 0.22], [-0.26, 0.16, -0.06]]
          ).map(([x, y, z], i) => (
            <mesh key={i} geometry={g.leaf} position={[x, y, z]} rotation={[1.05, i * 1.1, 0]} scale={0.86} castShadow>
              <ClayMat color={i % 2 === 0 ? '#4d9236' : '#5ea642'} clay={clay} roughness={0.68} />
            </mesh>
          ))}
          {/* Stage 2+: Bright yellow trumpet vine blossoms */}
          {stage >= 2 && (
            <>
              <Blossom clay={clay} position={[-0.24, 0.20, 0.20]} petalColor="#ffd846" centerColor="#e89220" scale={0.95} />
              {stage <= 3 && <Blossom clay={clay} position={[0.24, 0.20, 0.14]} petalColor="#ffd846" centerColor="#e89220" scale={0.85} />}
            </>
          )}
          {/* Stage 3: Fist-sized baby striped melon */}
          {stage === 3 && (
            <mesh position={[0.04, 0.18, 0.02]} scale={[1.15, 0.95, 0.98]} castShadow>
              <sphereGeometry args={[0.17, 18, 14]} />
              <ClayMat color="#5ea847" clay={clay} map={g.melonTex} roughness={0.46} />
            </mesh>
          )}
          {/* Stage 4: Plump glossy deeply striped heirloom watermelon + curly tendril! */}
          {stage === 4 && (
            <group position={[0.02, 0.28, 0.0]}>
              <mesh scale={[1.18, 0.96, 1.0]} castShadow receiveShadow>
                <sphereGeometry args={[0.29, 24, 18]} />
                <ClayMat color="#5ea847" clay={clay} map={g.melonTex} roughness={0.36} />
              </mesh>
              <mesh position={[0.04, 0.29, 0]} rotation={[0, 0, -0.45]} castShadow>
                <torusGeometry args={[0.065, 0.02, 8, 16, Math.PI * 1.5]} />
                <ClayMat color="#4e8c36" clay={clay} />
              </mesh>
            </group>
          )}
        </group>
      )
    }

    // ── 9. SUGAR CANE (Segmented Bamboo-Like Sweet Cane Culms) ───────────────
    case 'sugar-syrup': {
      if (stage === 0) return <Sprout clay={clay} leafColor="#82c44e" stemColor="#92b850" />
      const caneCount = stage === 1 ? 3 : stage === 2 ? 4 : 5
      const height = stage === 1 ? 0.44 : stage === 2 ? 0.68 : stage === 3 ? 0.84 : 0.96
      const offsets: [number, number, number][] = [
        [0, 0, 0],
        [-0.14, 0.08, 0.08],
        [0.14, -0.06, -0.08],
        [-0.08, -0.14, 0.05],
        [0.12, 0.12, -0.06],
      ]
      return (
        <group>
          {offsets.slice(0, caneCount).map(([x, z, tilt], i) => (
            <group key={i} position={[x, 0, z]} rotation={[tilt * 0.4, 0, tilt]}>
              {/* Segmented cane stalk */}
              <mesh position={[0, height * 0.5, 0]} castShadow>
                <cylinderGeometry args={[0.036, 0.046, height, 12]} />
                <ClayMat color={stage === 4 ? '#d4c456' : '#7cb84c'} clay={clay} roughness={0.42} />
              </mesh>
              {/* Internode rings */}
              {[0.28, 0.56, 0.82].map((f, rIdx) => (
                <mesh key={rIdx} position={[0, height * f, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.042, 0.01, 6, 12]} />
                  <ClayMat color={stage === 4 ? '#f2e28c' : '#b2cc6c'} clay={clay} />
                </mesh>
              ))}
              {/* Arching ribbon leaves */}
              <mesh geometry={g.longLeaf} position={[0.10, height * 0.82, 0]} rotation={[0.4, 0, -0.95]} scale={0.62} castShadow>
                <ClayMat color="#62a83c" clay={clay} roughness={0.58} />
              </mesh>
              <mesh geometry={g.longLeaf} position={[-0.10, height * 0.72, 0]} rotation={[0.4, 0, 0.95]} scale={0.58} castShadow>
                <ClayMat color="#74ba48" clay={clay} roughness={0.58} />
              </mesh>
              {/* Stage 3 & 4: Silvery-cream feathery cane plumes */}
              {stage >= 3 && (
                <mesh position={[0, height + 0.10, 0]} castShadow>
                  <coneGeometry args={[0.065, 0.22, 10]} />
                  <ClayMat color={stage === 4 ? '#fff4cc' : '#e6dec4'} clay={clay} roughness={0.86} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      )
    }

    // ── 10. OAT MILK (Living Oat Grain Patch: Grass -> Stalks -> Golden Sheaves) ─
    case 'oat-milk': {
      if (stage === 0) return <Sprout clay={clay} leafColor="#72bc44" />
      const stalks = stage === 1 ? 6 : stage === 2 ? 9 : 12
      const h = stage === 1 ? 0.36 : stage === 2 ? 0.56 : stage === 3 ? 0.72 : 0.82
      const stalkCol = stage <= 2 ? '#6ab042' : stage === 3 ? '#b8ba4a' : '#e4b848'
      return (
        <group>
          {Array.from({ length: stalks }).map((_, i) => {
            const a = (i / stalks) * Math.PI * 2 + (i % 2) * 0.2
            const r = 0.08 + (i % 3) * 0.10
            const lean = stage >= 3 ? 0.26 : 0.14
            return (
              <group key={i} position={[Math.cos(a) * r, 0, Math.sin(a) * r]} rotation={[Math.sin(a) * lean, 0, -Math.cos(a) * lean]}>
                <mesh position={[0, h * 0.5, 0]} castShadow>
                  <cylinderGeometry args={[0.014, 0.022, h, 8]} />
                  <ClayMat color={stalkCol} clay={clay} roughness={0.72} />
                </mesh>
                {/* Stage 2+: Oat panicle grain spikelets hanging gracefully */}
                {stage >= 2 && (
                  <group position={[0, h, 0]}>
                    {[[-0.04, 0.04, 0.3], [0.04, 0.0, -0.3], [0, -0.05, 0.15]].map(([dx, dy, rz], k) => (
                      <mesh key={k} position={[dx, dy, 0]} rotation={[0, 0, rz]} scale={[0.55, 1.45, 0.55]} castShadow>
                        <sphereGeometry args={[stage === 4 ? 0.048 : 0.036, 10, 8]} />
                        <ClayMat color={stage === 4 ? '#f2c852' : stage === 3 ? '#d8c85a' : '#94c652'} clay={clay} roughness={0.68} />
                      </mesh>
                    ))}
                  </group>
                )}
              </group>
            )
          })}
          {/* Stage 4: Twine band bundling ripe golden oat sheaf */}
          {stage === 4 && (
            <mesh position={[0, 0.30, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.25, 0.024, 8, 22]} />
              <ClayMat color="#a26c3a" clay={clay} roughness={0.86} />
            </mesh>
          )}
        </group>
      )
    }

    // ── 11. HONEY (Handcrafted Cedar Apiary Beehive & Golden Comb) ───────────
    case 'honey': {
      const hasSuper = stage >= 3
      return (
        <group>
          {/* Cedar hive stand */}
          <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.66, 0.10, 0.56]} />
            <ClayMat color="#8b5e38" clay={clay} roughness={0.85} />
          </mesh>
          {/* Main brood box */}
          <mesh position={[0, 0.26, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.60, 0.32, 0.50]} />
            <ClayMat color="#e2b468" clay={clay} roughness={0.72} />
          </mesh>
          {/* Landing entrance slot */}
          <mesh position={[0, 0.15, 0.255]}>
            <boxGeometry args={[0.22, 0.06, 0.03]} />
            <ClayMat color="#3e2612" clay={clay} />
          </mesh>
          {/* Stage 3+: Stacked honey super box */}
          {hasSuper && (
            <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.60, 0.22, 0.50]} />
              <ClayMat color="#ecc274" clay={clay} roughness={0.68} />
            </mesh>
          )}
          {/* Sloped protective hive roof */}
          <mesh position={[0, hasSuper ? 0.68 : 0.48, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.68, 0.09, 0.58]} />
            <ClayMat color="#5c7d52" clay={clay} roughness={0.68} />
          </mesh>
          {/* Stage 2+: Golden hexagonal honeycomb frame peeking from the side */}
          {stage >= 2 && (
            <group position={[0.32, hasSuper ? 0.48 : 0.30, 0.04]} rotation={[0, Math.PI / 2, 0]}>
              {[[-0.08, 0.04], [0.08, 0.04], [0, -0.06]].map(([x, y], i) => (
                <mesh key={i} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.07, 0.07, 0.04, 6]} />
                  <ClayMat color="#f6be32" clay={clay} roughness={0.32} />
                </mesh>
              ))}
            </group>
          )}
          {/* Stage 4: Glistening amber honey drips overflowing the seams! */}
          {stage === 4 && [
            [-0.18, 0.40, 0.26, 0.14],
            [0.06, 0.38, 0.26, 0.18],
            [0.20, 0.42, 0.26, 0.11],
          ].map(([x, y, z, len], i) => (
            <mesh key={i} position={[x, y, z]} castShadow>
              <capsuleGeometry args={[0.036, len, 8, 12]} />
              <ClayMat color="#f2a21c" clay={clay} emissive="#c46a08" emissiveIntensity={0.22} roughness={0.18} />
            </mesh>
          ))}
          {/* Buzzing honeybees grow in number with hive activity */}
          {stage >= 1 && <HoneyBee clay={clay} position={[-0.24, 0.36, 0.34]} rotationY={0.4} />}
          {stage >= 2 && <HoneyBee clay={clay} position={[0.26, 0.56, 0.28]} rotationY={-0.6} />}
          {stage >= 3 && <HoneyBee clay={clay} position={[0.0, 0.80, 0.22]} rotationY={0.2} />}
          {stage === 4 && <HoneyBee clay={clay} position={[-0.32, 0.68, 0.18]} rotationY={0.9} />}
        </group>
      )
    }

    // ── 12. SPRING WATER (Japanese Bamboo & Mossy Stone Mountain Spring Well) ─
    case 'water': {
      const poolY = stage === 0 ? 0.10 : stage === 1 ? 0.16 : stage === 2 ? 0.24 : stage === 3 ? 0.30 : 0.34
      return (
        <group>
          {/* Ring of smooth mossy river stones forming a basin */}
          {[0, 0.78, 1.57, 2.36, 3.14, 3.93, 4.71, 5.50].map((a, i) => (
            <mesh key={i} position={[Math.cos(a) * 0.34, 0.18, Math.sin(a) * 0.30]} scale={[1.15, 0.82, 0.95]} castShadow receiveShadow>
              <sphereGeometry args={[0.145, 14, 10]} />
              <ClayMat color={i % 3 === 0 ? '#788474' : '#8a908c'} clay={clay} roughness={0.86} />
            </mesh>
          ))}
          {/* Green moss tufts */}
          {[[0.32, 0.26, 0.16], [-0.34, 0.24, -0.14]].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} scale={[1.2, 0.55, 1.0]}>
              <sphereGeometry args={[0.09, 10, 8]} />
              <ClayMat color="#5c9242" clay={clay} roughness={0.9} />
            </mesh>
          ))}
          {/* Rising crystal spring pool */}
          <mesh position={[0, poolY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.31, 24]} />
            <ClayMat
              color={stage >= 3 ? '#5ad2ff' : '#4cb0e4'}
              clay={clay}
              roughness={0.08}
              transparent
              opacity={stage === 0 ? 0.45 : 0.88}
              emissive={stage === 4 ? '#2aa8e8' : undefined}
              emissiveIntensity={stage === 4 ? 0.22 : 0}
            />
          </mesh>
          {/* Stage 1+: Bamboo spring spout (kakehi) */}
          {stage >= 1 && (
            <group position={[-0.30, 0.42, -0.10]}>
              <mesh position={[0, -0.18, 0]} castShadow>
                <cylinderGeometry args={[0.042, 0.048, 0.48, 10]} />
                <ClayMat color="#7ea84c" clay={clay} roughness={0.62} />
              </mesh>
              <mesh position={[0.16, 0.08, 0.04]} rotation={[0, 0, -1.25]} castShadow>
                <cylinderGeometry args={[0.036, 0.042, 0.42, 10]} />
                <ClayMat color="#8eb858" clay={clay} roughness={0.58} />
              </mesh>
            </group>
          )}
          {/* Stage 2+: Flowing glassy stream from bamboo spout into pool */}
          {stage >= 2 && (
            <mesh position={[0.04, (0.48 + poolY) * 0.5, -0.02]} rotation={[0, 0, 0.14]}>
              <cylinderGeometry args={[0.016 + stage * 0.006, 0.024 + stage * 0.008, Math.max(0.14, 0.50 - poolY), 10]} />
              <ClayMat color="#9ce4ff" clay={clay} transparent opacity={0.82} roughness={0.06} />
            </mesh>
          )}
          {/* Stage 3+: Ripples & sparkling water droplets */}
          {stage >= 3 && (
            <mesh position={[0.04, poolY + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.09, 0.16, 20]} />
              <ClayMat color="#e0f8ff" clay={clay} transparent opacity={0.75} roughness={0.1} />
            </mesh>
          )}
          {stage === 4 && [[-0.12, 0.44, 0.16], [0.16, 0.48, 0.12], [0.02, 0.56, -0.08]].map(([x, y, z], i) => (
            <mesh key={i} geometry={g.droplet} position={[x, y, z]} scale={0.18} castShadow>
              <ClayMat color="#a8ecff" clay={clay} emissive="#58c8ff" emissiveIntensity={0.35} roughness={0.08} />
            </mesh>
          ))}
        </group>
      )
    }

    // ── 13. FROST ICE (Carved Slate Chill Basin -> Creeping Frost -> Crystal Blocks) ─
    case 'ice-cubes': {
      return (
        <group position={[0, 0.12, 0]}>
          {/* Carved cool slate basin */}
          <mesh geometry={g.slateBasin} castShadow receiveShadow>
            <ClayMat color="#7d90a4" clay={clay} roughness={0.76} />
          </mesh>
          {/* Stage 0: Still cold water sheet */}
          <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.78, 0.48]} />
            <ClayMat
              color={stage === 0 ? '#5faae0' : stage === 1 ? '#8ecff6' : '#c2ebff'}
              clay={clay}
              roughness={stage >= 2 ? 0.12 : 0.06}
              transparent
              opacity={0.9}
            />
          </mesh>
          {/* Stage 1+: Frost crystals creeping around rim */}
          {stage >= 1 && [[-0.36, 0.16, 0.20], [0.36, 0.16, -0.18], [-0.32, 0.16, -0.20], [0.34, 0.16, 0.20]].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} rotation={[0.2, i, 0.3]} castShadow>
              <octahedronGeometry args={[0.075 + stage * 0.012, 0]} />
              <ClayMat color="#def4ff" clay={clay} roughness={0.14} transparent opacity={0.86} />
            </mesh>
          ))}
          {/* Stage 2+: Half-frozen ice cubes rising */}
          {stage >= 2 && [[-0.22, -0.11], [0.22, -0.11], [-0.22, 0.11], [0.22, 0.11]].map(([x, z], i) => (
            <mesh
              key={i}
              geometry={g.iceCube}
              position={[x, stage === 2 ? 0.14 : 0.21, z]}
              rotation={[0, i * 0.18, 0]}
              scale={stage === 2 ? 0.72 : 1.0}
              castShadow
            >
              <ClayMat
                color={stage >= 3 ? '#b6e6ff' : '#96d4f8'}
                clay={clay}
                roughness={0.08}
                transparent
                opacity={0.84}
                emissive={stage === 4 ? '#52b8f6' : undefined}
                emissiveIntensity={stage === 4 ? 0.18 : 0}
              />
            </mesh>
          ))}
          {/* Stage 4: Stacked gleaming crystal ice block + frost crown! */}
          {stage === 4 && (
            <>
              <mesh geometry={g.iceCube} position={[0, 0.39, 0]} rotation={[0.08, 0.42, -0.06]} scale={1.15} castShadow>
                <ClayMat color="#dcf4ff" clay={clay} roughness={0.06} transparent opacity={0.88} emissive="#64c8ff" emissiveIntensity={0.28} />
              </mesh>
              <mesh position={[0, 0.62, 0]} rotation={[0.4, 0.5, 0.2]} castShadow>
                <octahedronGeometry args={[0.095, 0]} />
                <ClayMat color="#ffffff" clay={clay} emissive="#88dcff" emissiveIntensity={0.45} roughness={0.05} />
              </mesh>
            </>
          )}
        </group>
      )
    }

    default:
      return <Sprout clay={clay} />
  }
}
