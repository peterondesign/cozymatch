import { useMemo } from 'react'
import * as THREE from 'three'
import { buildLathe, buildVariableTube } from '../characters/character-geometry'
import { createRoundedBox } from '../park/park-geometry'

export interface GardenIngredientDef {
  id: string
  name: string
  stages: [string, string, string]
}

export const GARDEN_INGREDIENTS: GardenIngredientDef[] = [
  { id: 'matcha-powder', name: 'Matcha Powder', stages: ['Sprout', 'Tea Leaves', 'Matcha Bowl'] },
  { id: 'water', name: 'Water', stages: ['Droplet', 'Spring Bottle', 'Water Bowl'] },
  { id: 'oat-milk', name: 'Oat Milk', stages: ['Oat Grains', 'Oat Mash', 'Milk Pitcher'] },
  { id: 'ice-cubes', name: 'Ice Cubes', stages: ['Water Tray', 'Freezing Tray', 'Ice Cubes'] },
  { id: 'strawberries', name: 'Strawberries', stages: ['Sprout', 'Blossom & Green', 'Ripe Berries'] },
  { id: 'coconut-milk', name: 'Coconut Milk', stages: ['Whole Coconut', 'Half Coconut', 'Coconut Bottle'] },
  { id: 'blueberries', name: 'Blueberries', stages: ['Sprout', 'Ripening', 'Ripe Berries'] },
  { id: 'honey', name: 'Honey', stages: ['Beehive', 'Honeycomb & Bees', 'Honey Jar'] },
  { id: 'peach-slices', name: 'Peach Slices', stages: ['Sprout', 'Whole Peach', 'Peach Slices'] },
  { id: 'sugar-syrup', name: 'Sugar Syrup', stages: ['Sugar Cubes', 'Simmering Bowl', 'Syrup Bottle'] },
  { id: 'tea', name: 'Tea', stages: ['Sprout', 'Fresh Leaves', 'Steeped Cup'] },
  { id: 'banana', name: 'Banana', stages: ['Sprout', 'Mini Palm', 'Ripe Banana'] },
  { id: 'watermelon', name: 'Watermelon', stages: ['Sprout', 'Vine & Blossom', 'Watermelon'] },
]

// ── Shared Reusable Clay Geometries (Token-Conservative & Zero Sharp Primitives) ──

let cache: {
  bowl: THREE.BufferGeometry
  bottle: THREE.BufferGeometry
  pitcher: THREE.BufferGeometry
  leaf: THREE.BufferGeometry
  droplet: THREE.BufferGeometry
  tray: THREE.BufferGeometry
  iceCube: THREE.BufferGeometry
  sugarCube: THREE.BufferGeometry
  banana: THREE.BufferGeometry
  peachSlice: THREE.BufferGeometry
  melonTex: THREE.CanvasTexture
  berryTex: THREE.CanvasTexture
} | null = null

function getGeoms() {
  if (cache) return cache

  // Rounded ceramic bowl (lathe)
  const bowl = buildLathe(p => {
    p.moveTo(0, 0)
    p.lineTo(0.24, 0)
    p.quadraticCurveTo(0.46, 0.08, 0.48, 0.36)
    p.quadraticCurveTo(0.48, 0.42, 0.42, 0.42)
    p.quadraticCurveTo(0.39, 0.42, 0.39, 0.36)
    p.quadraticCurveTo(0.36, 0.14, 0.18, 0.09)
    p.lineTo(0, 0.09)
  }, 36, 12)

  // Corked rounded glass bottle (lathe)
  const bottle = buildLathe(p => {
    p.moveTo(0, 0)
    p.lineTo(0.22, 0)
    p.quadraticCurveTo(0.34, 0.02, 0.34, 0.24)
    p.bezierCurveTo(0.34, 0.46, 0.15, 0.50, 0.15, 0.62)
    p.lineTo(0.18, 0.67)
    p.quadraticCurveTo(0.18, 0.71, 0.13, 0.71)
    p.lineTo(0, 0.71)
  }, 32, 12)

  // Milk pitcher body (lathe)
  const pitcher = buildLathe(p => {
    p.moveTo(0, 0)
    p.lineTo(0.24, 0)
    p.quadraticCurveTo(0.35, 0.06, 0.33, 0.34)
    p.quadraticCurveTo(0.24, 0.56, 0.27, 0.70)
    p.lineTo(0.22, 0.72)
    p.lineTo(0, 0.72)
  }, 32, 12)

  // Sculpted organic rounded leaf
  const leafShape = new THREE.Shape()
  leafShape.moveTo(0, 0)
  leafShape.quadraticCurveTo(0.18, 0.12, 0.02, 0.42)
  leafShape.quadraticCurveTo(-0.18, 0.14, 0, 0)
  const leaf = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 4,
    curveSegments: 14,
  })
  leaf.center()
  leaf.computeVertexNormals()

  // Glossy teardrop water droplet
  const droplet = buildLathe(p => {
    p.moveTo(0, 0)
    p.bezierCurveTo(0.26, 0.0, 0.30, 0.26, 0.14, 0.50)
    p.quadraticCurveTo(0.04, 0.64, 0, 0.72)
  }, 32, 14)

  // Rounded ice tray
  const tray = createRoundedBox(0.92, 0.24, 0.58, 0.08)
  const iceCube = createRoundedBox(0.28, 0.28, 0.28, 0.065)
  const sugarCube = createRoundedBox(0.29, 0.29, 0.29, 0.055)

  // Curved ripe banana
  const banana = buildVariableTube(
    [
      new THREE.Vector3(-0.38, 0.22, 0),
      new THREE.Vector3(-0.18, 0.09, 0),
      new THREE.Vector3(0.10, 0.08, 0),
      new THREE.Vector3(0.34, 0.24, 0),
      new THREE.Vector3(0.42, 0.42, 0),
    ],
    t => {
      const m = Math.sin(t * Math.PI)
      const r = 0.045 + 0.095 * Math.pow(m, 0.65)
      return [r, r * 0.92]
    },
    24,
    14,
    true,
  )

  // Crescent peach slice
  const sliceShape = new THREE.Shape()
  sliceShape.moveTo(-0.36, 0.06)
  sliceShape.quadraticCurveTo(0, -0.26, 0.36, 0.06)
  sliceShape.quadraticCurveTo(0, 0.02, -0.36, 0.06)
  const peachSlice = new THREE.ExtrudeGeometry(sliceShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 5,
    curveSegments: 18,
  })
  peachSlice.center()
  peachSlice.computeVertexNormals()

  // Striped watermelon canvas texture
  const mCanvas = document.createElement('canvas')
  mCanvas.width = 256
  mCanvas.height = 128
  const mCtx = mCanvas.getContext('2d')!
  mCtx.fillStyle = '#5ca348'
  mCtx.fillRect(0, 0, 256, 128)
  mCtx.fillStyle = '#2d5c28'
  for (let i = 0; i < 8; i++) {
    mCtx.fillRect(i * 32 + 6, 0, 12, 128)
  }
  const melonTex = new THREE.CanvasTexture(mCanvas)
  melonTex.colorSpace = THREE.SRGBColorSpace

  // Speckled strawberry canvas texture
  const bCanvas = document.createElement('canvas')
  bCanvas.width = 128
  bCanvas.height = 128
  const bCtx = bCanvas.getContext('2d')!
  bCtx.fillStyle = '#dc4432'
  bCtx.fillRect(0, 0, 128, 128)
  bCtx.fillStyle = '#f5d472'
  for (let y = 12; y < 120; y += 20) {
    for (let x = 10; x < 120; x += 22) {
      bCtx.beginPath()
      bCtx.arc(x + ((y / 20) % 2) * 10, y, 2.6, 0, Math.PI * 2)
      bCtx.fill()
    }
  }
  const berryTex = new THREE.CanvasTexture(bCanvas)
  berryTex.colorSpace = THREE.SRGBColorSpace

  cache = { bowl, bottle, pitcher, leaf, droplet, tray, iceCube, sugarCube, banana, peachSlice, melonTex, berryTex }
  return cache
}

// ── Shared Sub-Components ────────────────────────────────────────────────────

function ClayMat({ color, clay, roughness = 0.65, transparent = false, opacity = 1, map }: {
  color: string
  clay: boolean
  roughness?: number
  transparent?: boolean
  opacity?: number
  map?: THREE.Texture
}) {
  return (
    <meshStandardMaterial
      color={clay ? '#c6c6c6' : (map ? '#ffffff' : color)}
      roughness={roughness}
      transparent={transparent}
      opacity={opacity}
      map={clay ? undefined : map}
    />
  )
}

function Sprout({ clay, withMound = true }: { clay: boolean; withMound?: boolean }) {
  const g = useMemo(() => getGeoms(), [])
  return (
    <group>
      {withMound && (
        <mesh position={[0, 0.06, 0]} scale={[1.15, 0.38, 1.15]} castShadow receiveShadow>
          <sphereGeometry args={[0.32, 20, 14]} />
          <ClayMat color="#7d583c" clay={clay} roughness={0.92} />
        </mesh>
      )}
      <mesh position={[0, 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.042, 0.24, 8, 12]} />
        <ClayMat color="#6ca844" clay={clay} />
      </mesh>
      <mesh geometry={g.leaf} position={[-0.16, 0.44, 0]} rotation={[0.1, 0, 0.85]} scale={0.78} castShadow>
        <ClayMat color="#7ec04c" clay={clay} />
      </mesh>
      <mesh geometry={g.leaf} position={[0.16, 0.44, 0]} rotation={[0.1, 0, -0.85]} scale={0.78} castShadow>
        <ClayMat color="#8acc54" clay={clay} />
      </mesh>
    </group>
  )
}

function CorkedBottle({ clay, liquidColor, liquidOpacity = 0.92 }: { clay: boolean; liquidColor: string; liquidOpacity?: number }) {
  const g = useMemo(() => getGeoms(), [])
  return (
    <group>
      {/* Inner liquid */}
      <mesh position={[0, 0.24, 0]} scale={[0.82, 0.82, 0.82]}>
        <sphereGeometry args={[0.31, 20, 16]} />
        <ClayMat color={liquidColor} clay={clay} roughness={0.22} transparent opacity={liquidOpacity} />
      </mesh>
      {/* Outer glass shell */}
      <mesh geometry={g.bottle} castShadow receiveShadow>
        <ClayMat color="#e4f2f8" clay={clay} roughness={0.14} transparent={!clay} opacity={clay ? 1 : 0.42} />
      </mesh>
      {/* Cork stopper */}
      <mesh position={[0, 0.74, 0]} castShadow>
        <cylinderGeometry args={[0.125, 0.105, 0.14, 18]} />
        <ClayMat color="#c89258" clay={clay} roughness={0.85} />
      </mesh>
    </group>
  )
}

function SmallFlower({ clay, position }: { clay: boolean; position: [number, number, number] }) {
  return (
    <group position={position}>
      {[0, 1.26, 2.51, 3.77, 5.03].map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * 0.085, 0, Math.sin(a) * 0.085]} scale={[1, 0.55, 1]} castShadow>
          <sphereGeometry args={[0.055, 10, 8]} />
          <ClayMat color="#fffaf0" clay={clay} />
        </mesh>
      ))}
      <mesh position={[0, 0.02, 0]}>
        <sphereGeometry args={[0.048, 10, 8]} />
        <ClayMat color="#f5c84c" clay={clay} />
      </mesh>
    </group>
  )
}

// ── Main Renderer for All 13 Ingredients × 3 Stages ─────────────────────────

export function IngredientStageModel({
  ingredientId,
  stage,
  clay,
}: {
  ingredientId: string
  stage: 0 | 1 | 2
  clay: boolean
}) {
  const g = useMemo(() => getGeoms(), [])

  switch (ingredientId) {
    case 'matcha-powder':
      if (stage === 0) return <Sprout clay={clay} withMound={false} />
      if (stage === 1) {
        return (
          <group position={[0, 0.14, 0]}>
            {[
              [-0.22, 0.06, 0.06, 0.85],
              [0.22, 0.06, 0.04, -0.85],
              [0.0, 0.18, -0.05, 0.1],
              [-0.14, 0.14, -0.14, 0.55],
              [0.16, 0.14, -0.12, -0.55],
            ].map(([x, y, z, rz], i) => (
              <mesh key={i} geometry={g.leaf} position={[x, y, z]} rotation={[0.35, i * 0.5, rz]} scale={0.95} castShadow>
                <ClayMat color={i % 2 === 0 ? '#6ca844' : '#82c052'} clay={clay} />
              </mesh>
            ))}
          </group>
        )
      }
      return (
        <group>
          <mesh geometry={g.bowl} castShadow receiveShadow><ClayMat color="#e2c9ad" clay={clay} /></mesh>
          <mesh position={[0, 0.36, 0]} castShadow>
            <coneGeometry args={[0.37, 0.34, 24]} />
            <ClayMat color="#76b83e" clay={clay} roughness={0.88} />
          </mesh>
        </group>
      )

    case 'water':
      if (stage === 0) {
        return <mesh geometry={g.droplet} castShadow><ClayMat color="#6bc6f5" clay={clay} roughness={0.18} /></mesh>
      }
      if (stage === 1) return <CorkedBottle clay={clay} liquidColor="#5ec0f2" />
      return (
        <group>
          <mesh geometry={g.bowl} castShadow receiveShadow><ClayMat color="#e2c9ad" clay={clay} /></mesh>
          <mesh position={[0, 0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.39, 28]} />
            <ClayMat color="#6bc6f5" clay={clay} roughness={0.16} />
          </mesh>
        </group>
      )

    case 'oat-milk':
      if (stage === 0) {
        return (
          <group position={[0, 0.12, 0]}>
            {[
              [-0.18, 0.0, 0.06, 0.4],
              [0.16, 0.0, 0.08, -0.5],
              [0.0, 0.12, -0.02, 0.15],
              [-0.08, 0.02, -0.14, 0.8],
            ].map(([x, y, z, ry], i) => (
              <mesh key={i} position={[x, y, z]} rotation={[0.2, ry, Math.PI / 2]} scale={[0.75, 1.45, 0.65]} castShadow>
                <sphereGeometry args={[0.14, 16, 12]} />
                <ClayMat color="#e2bd7c" clay={clay} roughness={0.78} />
              </mesh>
            ))}
          </group>
        )
      }
      if (stage === 1) {
        return (
          <group>
            <mesh geometry={g.bowl} castShadow receiveShadow><ClayMat color="#e2c9ad" clay={clay} /></mesh>
            <mesh position={[0, 0.32, 0]} scale={[1, 0.25, 1]}>
              <sphereGeometry args={[0.38, 22, 14]} />
              <ClayMat color="#f2dfc0" clay={clay} roughness={0.45} />
            </mesh>
          </group>
        )
      }
      return (
        <group>
          <mesh position={[0, 0.26, 0]} scale={[0.84, 0.88, 0.84]}>
            <cylinderGeometry args={[0.24, 0.30, 0.44, 24]} />
            <ClayMat color="#f5e9d2" clay={clay} roughness={0.4} />
          </mesh>
          <mesh geometry={g.pitcher} castShadow receiveShadow>
            <ClayMat color="#eaf2f6" clay={clay} roughness={0.15} transparent={!clay} opacity={clay ? 1 : 0.42} />
          </mesh>
          <mesh position={[0.34, 0.42, 0]} rotation={[0, 0, -0.1]} castShadow>
            <torusGeometry args={[0.14, 0.036, 10, 20, Math.PI]} />
            <ClayMat color="#dce8ee" clay={clay} roughness={0.2} />
          </mesh>
        </group>
      )

    case 'ice-cubes':
      if (stage === 0) {
        return (
          <group position={[0, 0.14, 0]}>
            <mesh geometry={g.tray} castShadow receiveShadow><ClayMat color="#b4cce4" clay={clay} /></mesh>
            <mesh position={[0, 0.11, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.74, 0.42]} />
              <ClayMat color="#85c4f0" clay={clay} roughness={0.15} />
            </mesh>
          </group>
        )
      }
      if (stage === 1) {
        return (
          <group position={[0, 0.14, 0]}>
            <mesh geometry={g.tray} castShadow receiveShadow><ClayMat color="#b4cce4" clay={clay} /></mesh>
            {[-0.22, 0.22].map((x, ix) =>
              [-0.12, 0.12].map((z, iz) => (
                <mesh key={`${ix}-${iz}`} geometry={g.iceCube} position={[x, 0.12, z]} scale={0.62} castShadow>
                  <ClayMat color="#a2d6fa" clay={clay} roughness={0.18} />
                </mesh>
              )),
            )}
          </group>
        )
      }
      return (
        <group>
          <mesh geometry={g.iceCube} position={[-0.17, 0.14, 0.06]} rotation={[0, 0.2, 0]} castShadow><ClayMat color="#9ad2f8" clay={clay} roughness={0.16} /></mesh>
          <mesh geometry={g.iceCube} position={[0.17, 0.14, 0.04]} rotation={[0, -0.25, 0]} castShadow><ClayMat color="#b0dcfb" clay={clay} roughness={0.16} /></mesh>
          <mesh geometry={g.iceCube} position={[0.0, 0.40, -0.02]} rotation={[0, 0.35, 0]} castShadow><ClayMat color="#c2e5fc" clay={clay} roughness={0.16} /></mesh>
        </group>
      )

    case 'strawberries':
      if (stage === 0) return <Sprout clay={clay} />
      if (stage === 1) {
        return (
          <group>
            <Sprout clay={clay} />
            <SmallFlower clay={clay} position={[0, 0.56, 0.04]} />
            <mesh position={[-0.24, 0.24, 0.08]} scale={[0.85, 1.1, 0.85]} castShadow><sphereGeometry args={[0.12, 14, 12]} /><ClayMat color="#b8d66e" clay={clay} /></mesh>
            <mesh position={[0.24, 0.24, 0.08]} scale={[0.85, 1.1, 0.85]} castShadow><sphereGeometry args={[0.12, 14, 12]} /><ClayMat color="#b8d66e" clay={clay} /></mesh>
          </group>
        )
      }
      return (
        <group>
          <SmallFlower clay={clay} position={[0, 0.56, 0.05]} />
          <mesh geometry={g.leaf} position={[-0.28, 0.42, -0.06]} rotation={[0.2, 0, 0.9]} scale={0.85} castShadow><ClayMat color="#6ca844" clay={clay} /></mesh>
          <mesh geometry={g.leaf} position={[0.28, 0.42, -0.06]} rotation={[0.2, 0, -0.9]} scale={0.85} castShadow><ClayMat color="#6ca844" clay={clay} /></mesh>
          {[-0.22, 0.22].map((x, i) => (
            <mesh key={i} position={[x, 0.24, 0.06]} rotation={[0, 0, i === 0 ? 0.18 : -0.18]} scale={[0.92, 1.18, 0.92]} castShadow>
              <sphereGeometry args={[0.21, 18, 16]} />
              <ClayMat color="#dc4432" clay={clay} map={g.berryTex} />
            </mesh>
          ))}
        </group>
      )

    case 'coconut-milk':
      if (stage === 0) {
        return (
          <group position={[0, 0.34, 0]}>
            <mesh castShadow receiveShadow><sphereGeometry args={[0.34, 24, 18]} /><ClayMat color="#8c5c38" clay={clay} roughness={0.88} /></mesh>
            {[[0.08, 0.14, 0.30], [-0.06, 0.12, 0.31], [0.02, 0.02, 0.33]].map(([x, y, z], i) => (
              <mesh key={i} position={[x, y, z]}><sphereGeometry args={[0.042, 10, 8]} /><ClayMat color="#4d2e18" clay={clay} /></mesh>
            ))}
          </group>
        )
      }
      if (stage === 1) {
        return (
          <group position={[0, 0.28, 0]} rotation={[0.45, 0.3, 0]}>
            <mesh castShadow receiveShadow><sphereGeometry args={[0.34, 24, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5]} /><ClayMat color="#8c5c38" clay={clay} roughness={0.88} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.33, 24]} /><ClayMat color="#f6f2ea" clay={clay} roughness={0.65} /></mesh>
            <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.23, 24]} /><ClayMat color="#e0dad0" clay={clay} roughness={0.7} /></mesh>
          </group>
        )
      }
      return <CorkedBottle clay={clay} liquidColor="#f8f4ea" liquidOpacity={0.96} />

    case 'blueberries':
      if (stage === 0) return <Sprout clay={clay} />
      if (stage === 1) {
        return (
          <group>
            <Sprout clay={clay} />
            {[
              [-0.14, 0.24, 0.12, '#a8cf68'],
              [0.14, 0.26, 0.10, '#5a68b4'],
              [0.02, 0.16, 0.18, '#a8cf68'],
            ].map(([x, y, z, c], i) => (
              <mesh key={i} position={[x as number, y as number, z as number]} castShadow>
                <sphereGeometry args={[0.11, 14, 12]} />
                <ClayMat color={c as string} clay={clay} />
              </mesh>
            ))}
          </group>
        )
      }
      return (
        <group>
          <mesh geometry={g.leaf} position={[-0.32, 0.34, -0.06]} rotation={[0.2, 0, 0.9]} scale={0.85} castShadow><ClayMat color="#6ca844" clay={clay} /></mesh>
          <mesh geometry={g.leaf} position={[0.32, 0.34, -0.06]} rotation={[0.2, 0, -0.9]} scale={0.85} castShadow><ClayMat color="#6ca844" clay={clay} /></mesh>
          {[[-0.16, 0.20, 0.08], [0.16, 0.20, 0.08], [0.0, 0.40, -0.02]].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} castShadow><sphereGeometry args={[0.18, 18, 16]} /><ClayMat color="#5362b0" clay={clay} roughness={0.48} /></mesh>
          ))}
        </group>
      )

    case 'honey':
      if (stage === 0) {
        return (
          <group>
            {[0.14, 0.30, 0.46, 0.60].map((y, i) => (
              <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.28 - i * 0.045, 0.095, 12, 24]} />
                <ClayMat color="#f2b838" clay={clay} roughness={0.62} />
              </mesh>
            ))}
            <mesh position={[0, 0.16, 0.30]}><sphereGeometry args={[0.09, 12, 10]} /><ClayMat color="#4a3018" clay={clay} /></mesh>
          </group>
        )
      }
      if (stage === 1) {
        return (
          <group position={[0, 0.26, 0]}>
            {[[-0.18, 0, 0], [0.18, 0, 0], [0, 0.26, 0], [0, -0.22, 0]].map(([x, y, z], i) => (
              <mesh key={i} position={[x, y, z]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.15, 0.12, 6]} />
                <ClayMat color="#f5bd3a" clay={clay} roughness={0.5} />
              </mesh>
            ))}
            {/* Cute miniature honeybee */}
            <group position={[0.24, 0.34, 0.12]}>
              <mesh scale={[1.25, 0.9, 0.9]} castShadow><sphereGeometry args={[0.09, 12, 10]} /><ClayMat color="#f8c83c" clay={clay} /></mesh>
              <mesh position={[0, 0.08, 0]}><sphereGeometry args={[0.05, 10, 8]} /><ClayMat color="#ffffff" clay={clay} /></mesh>
            </group>
          </group>
        )
      }
      return (
        <group>
          <mesh position={[0, 0.30, 0]} scale={[1.06, 0.92, 1.06]} castShadow><sphereGeometry args={[0.32, 24, 18]} /><ClayMat color="#e89a22" clay={clay} roughness={0.28} /></mesh>
          <mesh position={[0, 0.56, 0]} scale={[1.05, 0.42, 1.05]} castShadow><sphereGeometry args={[0.30, 20, 14]} /><ClayMat color="#f3e5ce" clay={clay} roughness={0.78} /></mesh>
          <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.26, 0.032, 10, 22]} /><ClayMat color="#9c6c42" clay={clay} /></mesh>
        </group>
      )

    case 'peach-slices':
      if (stage === 0) return <Sprout clay={clay} />
      if (stage === 1) {
        return (
          <group position={[0, 0.32, 0]}>
            <mesh position={[-0.08, 0, 0]} scale={[0.92, 1.0, 0.95]} castShadow><sphereGeometry args={[0.28, 20, 16]} /><ClayMat color="#f29b82" clay={clay} roughness={0.62} /></mesh>
            <mesh position={[0.08, 0, 0]} scale={[0.92, 1.0, 0.95]} castShadow><sphereGeometry args={[0.28, 20, 16]} /><ClayMat color="#f6b286" clay={clay} roughness={0.62} /></mesh>
            <mesh geometry={g.leaf} position={[-0.18, 0.30, 0]} rotation={[0.2, 0, 0.9]} scale={0.72} castShadow><ClayMat color="#74b248" clay={clay} /></mesh>
          </group>
        )
      }
      return (
        <group position={[0, 0.24, 0]}>
          <mesh geometry={g.peachSlice} position={[-0.12, 0.06, -0.08]} rotation={[0.15, 0.2, 0.35]} castShadow><ClayMat color="#f8c878" clay={clay} /></mesh>
          <mesh geometry={g.peachSlice} position={[0.12, -0.02, 0.08]} rotation={[0.2, -0.15, 0.18]} castShadow><ClayMat color="#f5a27e" clay={clay} /></mesh>
        </group>
      )

    case 'sugar-syrup':
      if (stage === 0) {
        return (
          <group>
            <mesh geometry={g.sugarCube} position={[-0.17, 0.14, 0.06]} rotation={[0, 0.15, 0]} castShadow><ClayMat color="#f4ead8" clay={clay} roughness={0.82} /></mesh>
            <mesh geometry={g.sugarCube} position={[0.17, 0.14, 0.04]} rotation={[0, -0.2, 0]} castShadow><ClayMat color="#efe2cc" clay={clay} roughness={0.82} /></mesh>
            <mesh geometry={g.sugarCube} position={[0.0, 0.41, -0.02]} rotation={[0, 0.3, 0]} castShadow><ClayMat color="#f7efe0" clay={clay} roughness={0.82} /></mesh>
          </group>
        )
      }
      if (stage === 1) {
        return (
          <group>
            <mesh geometry={g.bowl} castShadow receiveShadow><ClayMat color="#e2c9ad" clay={clay} /></mesh>
            <mesh position={[0, 0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.38, 24]} /><ClayMat color="#dc8e24" clay={clay} roughness={0.22} /></mesh>
            <mesh position={[0.18, 0.44, 0]} rotation={[0, 0, -0.62]} castShadow><capsuleGeometry args={[0.042, 0.36, 8, 12]} /><ClayMat color="#b87e4a" clay={clay} /></mesh>
          </group>
        )
      }
      return <CorkedBottle clay={clay} liquidColor="#e09020" />

    case 'tea':
      if (stage === 0) return <Sprout clay={clay} />
      if (stage === 1) {
        return (
          <group position={[0, 0.22, 0]}>
            {[-0.22, -0.1, 0, 0.1, 0.22].map((x, i) => (
              <mesh key={i} geometry={g.leaf} position={[x, Math.abs(i - 2) * -0.04 + 0.1, 0]} rotation={[0.25, 0, -x * 2.6]} scale={0.92} castShadow>
                <ClayMat color={i % 2 === 0 ? '#6ca844' : '#84c254'} clay={clay} />
              </mesh>
            ))}
          </group>
        )
      }
      return (
        <group>
          <mesh geometry={g.bowl} scale={[0.92, 1.15, 0.92]} castShadow receiveShadow><ClayMat color="#efe2cc" clay={clay} /></mesh>
          <mesh position={[0, 0.40, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.36, 24]} /><ClayMat color="#c87e34" clay={clay} roughness={0.22} /></mesh>
          <mesh position={[0.42, 0.26, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow><torusGeometry args={[0.13, 0.042, 10, 20, Math.PI]} /><ClayMat color="#efe2cc" clay={clay} /></mesh>
        </group>
      )

    case 'banana':
      if (stage === 0) return <Sprout clay={clay} />
      if (stage === 1) {
        return (
          <group>
            <mesh position={[0, 0.24, 0]} castShadow><cylinderGeometry args={[0.08, 0.12, 0.48, 16]} /><ClayMat color="#8a6242" clay={clay} /></mesh>
            {[0, 1.26, 2.51, 3.77, 5.03].map((a, i) => (
              <mesh key={i} geometry={g.leaf} position={[Math.cos(a) * 0.26, 0.48, Math.sin(a) * 0.26]} rotation={[0.9, -a, 0]} scale={0.92} castShadow>
                <ClayMat color="#6ca844" clay={clay} />
              </mesh>
            ))}
            <mesh position={[0.14, 0.30, 0.14]} scale={[0.8, 1.15, 0.8]} castShadow><sphereGeometry args={[0.14, 14, 12]} /><ClayMat color="#8ec454" clay={clay} /></mesh>
          </group>
        )
      }
      return <mesh geometry={g.banana} position={[0, 0.06, 0]} castShadow><ClayMat color="#f6d242" clay={clay} roughness={0.55} /></mesh>

    case 'watermelon':
    default:
      if (stage === 0) return <Sprout clay={clay} />
      if (stage === 1) {
        return (
          <group>
            <mesh position={[0.06, 0.22, 0]} castShadow><sphereGeometry args={[0.22, 20, 16]} /><ClayMat color="#5ca348" clay={clay} map={g.melonTex} /></mesh>
            <mesh geometry={g.leaf} position={[-0.26, 0.22, 0.08]} rotation={[0.4, 0, 0.8]} scale={0.85} castShadow><ClayMat color="#6ca844" clay={clay} /></mesh>
            <SmallFlower clay={clay} position={[-0.18, 0.10, 0.22]} />
          </group>
        )
      }
      return (
        <group position={[0, 0.34, 0]}>
          <mesh castShadow receiveShadow><sphereGeometry args={[0.34, 24, 18]} /><ClayMat color="#5ca348" clay={clay} map={g.melonTex} /></mesh>
          <mesh position={[0.04, 0.36, 0]} rotation={[0, 0, -0.4]} castShadow><torusGeometry args={[0.07, 0.024, 8, 16, Math.PI * 1.4]} /><ClayMat color="#5ca348" clay={clay} /></mesh>
        </group>
      )
  }
}
