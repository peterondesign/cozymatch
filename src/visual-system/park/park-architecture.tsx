import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ComponentType } from 'react'
import * as THREE from 'three'
import {
  createFoliagePuff,
  createOrganicRock,
  createOrganicTrunk,
  createRoundedBox,
} from './park-geometry'
import {
  getAwningTexture,
  getChalkboardTexture,
  getPlasterTexture,
  getWoodPlankTexture,
  ParkMat,
  useParkLanternLights,
  useParkLook,
} from './park-look'

// ═══════════════════════════════════════════════════════════════════════════════
// Shared Handcrafted Clay-Miniature Geometries (Zero Sharp Boxes, Zero Facets)
// ═══════════════════════════════════════════════════════════════════════════════

let archCache: {
  // Matcha Cart
  cartPlinth: THREE.BufferGeometry
  cartWall: THREE.BufferGeometry
  cartCounterBody: THREE.BufferGeometry
  cartCounterTop: THREE.BufferGeometry
  cartAwning: THREE.BufferGeometry
  cartRoof: THREE.BufferGeometry
  cartSignPanel: THREE.BufferGeometry
  // Grocer
  grocerPlinth: THREE.BufferGeometry
  grocerWall: THREE.BufferGeometry
  grocerMullionV: THREE.BufferGeometry
  grocerMullionH: THREE.BufferGeometry
  grocerAwning: THREE.BufferGeometry
  grocerBin: THREE.BufferGeometry
  grocerPedestal: THREE.BufferGeometry
  grocerArchRoof: THREE.BufferGeometry
  grocerGableFill: THREE.BufferGeometry
  grocerLeaf: THREE.BufferGeometry
  // Bridge & Furniture
  benchSeat: THREE.BufferGeometry
  benchBack: THREE.BufferGeometry
  benchLegFront: THREE.BufferGeometry
  benchLegBack: THREE.BufferGeometry
  gardenSoil: THREE.BufferGeometry
  gardenPost: THREE.BufferGeometry
  gardenRailX: THREE.BufferGeometry
  gardenRailZ: THREE.BufferGeometry
  lampBase: THREE.BufferGeometry
  lampPost: THREE.BufferGeometry
  // Foliage & Rocks
  puffA: THREE.BufferGeometry
  puffB: THREE.BufferGeometry
  puffC: THREE.BufferGeometry
  trunkA: THREE.BufferGeometry
  trunkB: THREE.BufferGeometry
  boulderA: THREE.BufferGeometry
  boulderB: THREE.BufferGeometry
  cropHead: THREE.BufferGeometry
} | null = null

function getArchGeoms() {
  if (archCache) return archCache

  // Pitched beveled roof for Matcha Cart (smooth rounded ridge peak, zero NaN bevel normals)
  const cartRoofShape = new THREE.Shape()
  cartRoofShape.moveTo(-1.38, -0.06)
  cartRoofShape.lineTo(1.38, -0.06)
  cartRoofShape.lineTo(1.38, 0.04)
  cartRoofShape.lineTo(0.14, 0.68)
  cartRoofShape.quadraticCurveTo(0, 0.75, -0.14, 0.68)
  cartRoofShape.lineTo(-1.38, 0.04)
  cartRoofShape.closePath()
  const cartRoof = new THREE.ExtrudeGeometry(cartRoofShape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 16,
  })
  cartRoof.center()
  cartRoof.computeVertexNormals()

  // Barrel-vault smoothly beveled roof for Grocer
  const archShape = new THREE.Shape()
  const w = 2.82
  const h = 1.18
  archShape.moveTo(-w, -0.22)
  archShape.quadraticCurveTo(0, h * 1.56, w, -0.22)
  archShape.lineTo(w, 0.04)
  archShape.quadraticCurveTo(0, h * 1.96, -w, 0.04)
  archShape.closePath()
  const grocerArchRoof = new THREE.ExtrudeGeometry(archShape, {
    depth: 3.50,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 5,
    curveSegments: 32,
  })
  grocerArchRoof.center()
  grocerArchRoof.computeVertexNormals()

  const gableShape = new THREE.Shape()
  gableShape.moveTo(-2.52, -0.05)
  gableShape.lineTo(2.52, -0.05)
  gableShape.lineTo(2.52, 0.05)
  gableShape.quadraticCurveTo(0, 1.92, -2.52, 0.05)
  gableShape.closePath()
  const grocerGableFill = new THREE.ExtrudeGeometry(gableShape, {
    depth: 3.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 28,
  })
  grocerGableFill.center()
  grocerGableFill.computeVertexNormals()

  const leafShape = new THREE.Shape()
  leafShape.moveTo(0, 0)
  leafShape.quadraticCurveTo(0.24, 0.14, 0.14, 0.44)
  leafShape.quadraticCurveTo(-0.08, 0.30, 0, 0)
  const grocerLeaf = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 4,
  })
  grocerLeaf.computeVertexNormals()

  // Smooth lathed lamp post base
  const lampPath = new THREE.Path()
  lampPath.moveTo(0, 0)
  lampPath.lineTo(0.20, 0)
  lampPath.bezierCurveTo(0.20, 0.12, 0.14, 0.20, 0.11, 0.34)
  lampPath.lineTo(0, 0.34)
  const lampBase = new THREE.LatheGeometry(lampPath.getPoints(14), 24)
  lampBase.computeVertexNormals()

  const lampPost = new THREE.CylinderGeometry(0.052, 0.078, 1.56, 20)

  archCache = {
    cartPlinth: createRoundedBox(2.44, 0.16, 1.72, 0.06),
    cartWall: createRoundedBox(2.24, 1.88, 1.28, 0.10),
    cartCounterBody: createRoundedBox(2.20, 0.94, 0.60, 0.08),
    cartCounterTop: createRoundedBox(2.34, 0.12, 0.72, 0.05),
    cartAwning: createRoundedBox(2.28, 0.11, 0.72, 0.045),
    cartRoof,
    cartSignPanel: createRoundedBox(0.66, 0.90, 0.07, 0.03),
    grocerPlinth: createRoundedBox(5.42, 0.18, 3.58, 0.07),
    grocerWall: createRoundedBox(5.02, 2.20, 3.00, 0.14),
    grocerMullionV: createRoundedBox(0.11, 1.80, 0.10, 0.03),
    grocerMullionH: createRoundedBox(3.86, 0.11, 0.10, 0.03),
    grocerAwning: createRoundedBox(4.12, 0.12, 0.90, 0.05),
    grocerBin: createRoundedBox(1.18, 0.58, 0.58, 0.07),
    grocerPedestal: createRoundedBox(0.50, 0.48, 0.50, 0.07),
    grocerArchRoof,
    grocerGableFill,
    grocerLeaf,
    benchSeat: createRoundedBox(1.52, 0.10, 0.50, 0.04),
    benchBack: createRoundedBox(1.52, 0.30, 0.09, 0.038),
    benchLegFront: createRoundedBox(0.10, 0.46, 0.10, 0.035),
    benchLegBack: createRoundedBox(0.10, 0.88, 0.10, 0.035),
    gardenSoil: createRoundedBox(2.42, 0.38, 1.94, 0.10),
    gardenPost: createRoundedBox(0.15, 0.74, 0.15, 0.045),
    gardenRailX: createRoundedBox(2.62, 0.11, 0.08, 0.032),
    gardenRailZ: createRoundedBox(0.08, 0.11, 2.12, 0.032),
    lampBase,
    lampPost,
    puffA: createFoliagePuff(1.0, 1.1),
    puffB: createFoliagePuff(1.0, 2.7),
    puffC: createFoliagePuff(1.0, 4.3),
    trunkA: createOrganicTrunk(1.65, 0.36, 0.19, 0.08, 0.05),
    trunkB: createOrganicTrunk(1.75, 0.34, 0.18, -0.07, 0.06),
    boulderA: createOrganicRock(0.75, 0.48, 0.68, 2.2, 0.38),
    boulderB: createOrganicRock(0.55, 0.38, 0.50, 4.8, 0.35),
    cropHead: createFoliagePuff(0.24, 3.1),
  }

  return archCache
}

// ═══════════════════════════════════════════════════════════════════════════════
// Interchangeable Matcha Cart Slot Interface (swappable for future cart upgrades)
// ═══════════════════════════════════════════════════════════════════════════════

export interface MatchaCartSlotProps {
  position?: [number, number, number]
  rotationY?: number
  lanternGlow: number
}

/**
 * Hero Ultra-High-Fidelity Starter Matcha Kiosk crafted to match Park_v2.webp closeup:
 * - Warm chestnut-brown wood-plank gabled roof with beveled ridge beam & fascia trim
 * - Glowing neon-cream Matcha Cup-with-Bent-Straw emblem on the roof slope
 * - Scalloped sage-and-cream striped canvas awning
 * - Warm honey-oak 3-panel counter with rounded overhanging counter top
 * - Countertop iced drink cup with domed lid & straw, golden peach pile & friendly barista inside
 * - Hanging left eave lantern + right cream stucco wall lantern
 * - Terracotta potted herb bush, sage park bin & rounded A-frame chalkboard with chalk menu
 */
export function StarterMatchaCart({
  position = [11.4, 0, -6.2],
  rotationY = -0.36,
  lanternGlow,
}: MatchaCartSlotProps) {
  const lights = useParkLanternLights()
  const look = useParkLook()
  const isClay = look === 'clay'
  const g = useMemo(() => getArchGeoms(), [])
  const awningTex = useMemo(() => getAwningTexture(look, '#809b60'), [look])
  const cedarTex = useMemo(() => getWoodPlankTexture(look, 'cedar'), [look])
  const honeyTex = useMemo(() => getWoodPlankTexture(look, 'honey'), [look])
  const plasterTex = useMemo(() => getPlasterTexture(look), [look])
  const chalkTex = useMemo(() => getChalkboardTexture(look), [look])

  // Glowing neon-cream outline cup-with-straw tube geometry for roof emblem
  const neonCupGeoms = useMemo(() => {
    const cupPts = [
      new THREE.Vector3(-0.20, 0.16, 0),
      new THREE.Vector3(-0.15, -0.22, 0),
      new THREE.Vector3(0.0, -0.25, 0),
      new THREE.Vector3(0.15, -0.22, 0),
      new THREE.Vector3(0.20, 0.16, 0),
    ]
    const cupOutline = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cupPts), 24, 0.026, 10, false)
    const lidPts = [
      new THREE.Vector3(-0.24, 0.17, 0),
      new THREE.Vector3(0, 0.20, 0),
      new THREE.Vector3(0.24, 0.17, 0),
    ]
    const lidOutline = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lidPts), 14, 0.026, 10, false)
    const strawPts = [
      new THREE.Vector3(0.01, 0.19, 0),
      new THREE.Vector3(0.05, 0.38, 0),
      new THREE.Vector3(0.20, 0.43, 0),
    ]
    const strawOutline = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strawPts), 14, 0.024, 10, false)
    const ridgeBeam = createRoundedBox(2.96, 0.12, 0.16, 0.04)
    const roofSlope = createRoundedBox(2.86, 0.11, 1.38, 0.04)
    const counterPanel = createRoundedBox(0.56, 0.62, 0.04, 0.015)
    return { cupOutline, lidOutline, strawOutline, ridgeBeam, roofSlope, counterPanel }
  }, [])

  const scallopCount = 10

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Warm cream stucco side & back walls */}
      <mesh geometry={g.cartWall} position={[0, 1.08, -0.22]} castShadow receiveShadow>
        <ParkMat role="kioskWall" map={plasterTex} />
      </mesh>

      {/* Dark timber corner posts framing the kiosk */}
      {[
        [-1.14, 1.08, 0.42],
        [1.14, 1.08, 0.42],
        [-1.14, 1.08, -0.84],
        [1.14, 1.08, -0.84],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]} castShadow receiveShadow>
          <boxGeometry args={[0.13, 2.08, 0.13]} />
          <ParkMat role="woodDark" />
        </mesh>
      ))}

      {/* Warm illuminated interior backdrop */}
      <mesh position={[0, 1.48, 0.36]}>
        <planeGeometry args={[2.04, 0.88]} />
        <meshStandardMaterial
          color={isClay ? '#888888' : '#e8cda5'}
          emissive={isClay ? '#ffffff' : '#ffcb80'}
          emissiveIntensity={0.28 + lanternGlow * 1.15}
          roughness={0.85}
        />
      </mesh>

      {/* Friendly Barista NPC standing behind the counter (matching Park_v2.webp closeup!) */}
      <group position={[0.24, 1.08, 0.22]}>
        {/* Cream shirt torso + olive apron */}
        <mesh position={[0, 0.16, 0]} castShadow>
          <capsuleGeometry args={[0.16, 0.22, 10, 16]} />
          <meshStandardMaterial color={isClay ? '#d4d4d4' : '#f3e2ce'} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.14, 0.08]} castShadow>
          <boxGeometry args={[0.24, 0.30, 0.12]} />
          <meshStandardMaterial color={isClay ? '#858585' : '#656c58'} roughness={0.78} />
        </mesh>
        {/* Head + smiling eyes + barista cap */}
        <mesh position={[0, 0.50, 0]} castShadow>
          <sphereGeometry args={[0.155, 20, 16]} />
          <meshStandardMaterial color={isClay ? '#cfcfcf' : '#f4c3a0'} roughness={0.58} />
        </mesh>
        <mesh position={[0.05, 0.51, 0.135]}>
          <sphereGeometry args={[0.016, 10, 8]} />
          <meshStandardMaterial color="#251d1a" roughness={0.3} />
        </mesh>
        <mesh position={[-0.05, 0.51, 0.135]}>
          <sphereGeometry args={[0.016, 10, 8]} />
          <meshStandardMaterial color="#251d1a" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.61, 0.01]} rotation={[-0.12, 0, 0]} castShadow>
          <sphereGeometry args={[0.16, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color={isClay ? '#9d9d9d' : '#c6985e'} roughness={0.76} />
        </mesh>
      </group>

      {/* Honey-oak paneled front counter with 3 recessed wood panels & rounded top */}
      <mesh geometry={g.cartCounterBody} position={[0, 0.50, 0.48]} castShadow receiveShadow>
        <ParkMat role="woodLight" map={honeyTex} />
      </mesh>
      {[-0.66, 0.0, 0.66].map((x, idx) => (
        <mesh key={idx} geometry={neonCupGeoms.counterPanel} position={[x, 0.48, 0.78]} castShadow>
          <ParkMat role="woodDark" />
        </mesh>
      ))}
      <mesh geometry={g.cartCounterTop} position={[0, 0.98, 0.50]} castShadow receiveShadow>
        <ParkMat role="woodLight" map={honeyTex} />
      </mesh>

      {/* Hero Countertop Prop 1: Tall Iced Matcha/Mango Drink Cup with Domed Lid & Straw */}
      <group position={[-0.58, 1.24, 0.58]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.145, 0.105, 0.36, 22]} />
          <meshStandardMaterial color={isClay ? '#c2c2c2' : '#e09a4e'} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.18, 0]} castShadow>
          <sphereGeometry args={[0.148, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color={isClay ? '#e5e5e5' : '#f5f2ec'} transparent opacity={0.82} roughness={0.18} />
        </mesh>
        <mesh position={[0.04, 0.34, 0]} rotation={[0, 0, -0.25]} castShadow>
          <capsuleGeometry args={[0.018, 0.24, 8, 10]} />
          <meshStandardMaterial color={isClay ? '#dedede' : '#f4eee2'} roughness={0.5} />
        </mesh>
      </group>

      {/* Hero Countertop Prop 2: Cluster of Fresh Warm Peaches / Citrus */}
      <group position={[0.74, 1.12, 0.56]}>
        {[
          [-0.09, 0, 0.02],
          [0.09, 0, 0.02],
          [0.0, 0.11, -0.02],
        ].map(([x, y, z], idx) => (
          <mesh key={idx} position={[x, y, z]} castShadow>
            <sphereGeometry args={[0.095, 16, 14]} />
            <meshStandardMaterial color={isClay ? '#c9c9c9' : '#e89d42'} roughness={0.52} />
          </mesh>
        ))}
      </group>

      {/* Warm Chestnut Wood-Plank Gabled Roof (2 pitched slopes + beveled ridge beam + gable fill) */}
      <group position={[0, 2.48, -0.14]}>
        <mesh geometry={g.cartRoof} position={[0, -0.10, 0]} scale={[0.88, 0.92, 0.92]} castShadow receiveShadow>
          <ParkMat role="kioskRoof" map={cedarTex} />
        </mesh>
        {/* Front & back overhanging plank roof planes */}
        <mesh geometry={neonCupGeoms.roofSlope} position={[0, 0.04, 0.52]} rotation={[0.48, 0, 0]} castShadow receiveShadow>
          <ParkMat role="kioskRoof" map={cedarTex} />
        </mesh>
        <mesh geometry={neonCupGeoms.roofSlope} position={[0, 0.04, -0.52]} rotation={[-0.48, 0, 0]} castShadow receiveShadow>
          <ParkMat role="kioskRoof" map={cedarTex} />
        </mesh>
        {/* Raised beveled ridge beam */}
        <mesh geometry={neonCupGeoms.ridgeBeam} position={[0, 0.38, 0]} castShadow>
          <ParkMat role="woodDark" />
        </mesh>

        {/* Glowing Neon-Cream Matcha Cup-with-Straw Sign proudly mounted on the front roof slope! */}
        <group position={[0, 0.14, 0.88]} rotation={[-0.48, 0, 0]} scale={1.18}>
          <mesh geometry={neonCupGeoms.cupOutline}>
            <meshStandardMaterial
              color="#fff8e8"
              emissive="#ffe8b0"
              emissiveIntensity={0.95 + lanternGlow * 2.1}
              roughness={0.2}
            />
          </mesh>
          <mesh geometry={neonCupGeoms.lidOutline}>
            <meshStandardMaterial
              color="#fff8e8"
              emissive="#ffe8b0"
              emissiveIntensity={0.95 + lanternGlow * 2.1}
              roughness={0.2}
            />
          </mesh>
          <mesh geometry={neonCupGeoms.strawOutline}>
            <meshStandardMaterial
              color="#fff8e8"
              emissive="#ffe8b0"
              emissiveIntensity={0.95 + lanternGlow * 2.1}
              roughness={0.2}
            />
          </mesh>
        </group>
      </group>

      {/* Scalloped Sage-and-Cream Striped Canvas Awning */}
      <group position={[0, 1.94, 0.76]}>
        <mesh rotation={[0.42, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.52, 0.08, 0.88]} />
          <ParkMat role="kioskWall" map={awningTex} />
        </mesh>
        {/* Rounded scalloped front valance tabs */}
        {Array.from({ length: scallopCount }).map((_, idx) => {
          const x = -1.13 + (idx + 0.5) * (2.26 / scallopCount)
          const isSage = idx % 2 === 1
          return (
            <mesh key={idx} position={[x, -0.22, 0.38]} rotation={[0.12, 0, 0]} castShadow>
              <cylinderGeometry args={[0.115, 0.115, 0.055, 16, 1, false, 0, Math.PI]} />
              <meshStandardMaterial
                color={isClay ? (isSage ? '#969696' : '#dfdfdf') : (isSage ? '#809b60' : '#f4ead6')}
                roughness={0.82}
              />
            </mesh>
          )
        })}
      </group>

      {/* Left Hanging Eave Lantern */}
      <group position={[-1.32, 1.56, 0.82]}>
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.22, 8]} />
          <ParkMat role="metalDark" />
        </mesh>
        <mesh>
          <capsuleGeometry args={[0.095, 0.14, 10, 16]} />
          <meshStandardMaterial
            color="#fff6dc"
            emissive="#ffbe55"
            emissiveIntensity={0.55 + lanternGlow * 2.6}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <coneGeometry args={[0.13, 0.08, 12]} />
          <ParkMat role="metalDark" />
        </mesh>
      </group>

      {/* Right Stucco Wall Lantern */}
      <group position={[1.22, 1.48, -0.10]}>
        <mesh>
          <capsuleGeometry args={[0.10, 0.16, 10, 16]} />
          <meshStandardMaterial
            color="#fff6dc"
            emissive="#ffbe55"
            emissiveIntensity={0.55 + lanternGlow * 2.6}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <coneGeometry args={[0.14, 0.08, 12]} />
          <ParkMat role="metalDark" />
        </mesh>
        {lights && lanternGlow > 0.05 && (
          <pointLight color="#ffbe62" intensity={lanternGlow * 3.8} distance={9.5} decay={2} />
        )}
      </group>

      {/* Terracotta Potted Lush Herb Bush on Left */}
      <group position={[-1.44, 0, 0.56]}>
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.21, 0.48, 22]} />
          <meshStandardMaterial color={isClay ? '#a8a8a8' : '#b87b52'} roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.46, 0]} castShadow>
          <torusGeometry args={[0.275, 0.035, 10, 22]} />
          <meshStandardMaterial color={isClay ? '#a8a8a8' : '#b87b52'} roughness={0.82} />
        </mesh>
        <mesh geometry={g.puffA} position={[0, 0.68, 0]} scale={0.34} castShadow><ParkMat role="bush" /></mesh>
        <mesh geometry={g.puffB} position={[0.18, 0.62, 0.12]} scale={0.23} castShadow><ParkMat role="foliageLight" /></mesh>
        <mesh geometry={g.puffC} position={[-0.16, 0.64, -0.10]} scale={0.24} castShadow><ParkMat role="foliageMain" /></mesh>
      </group>

      {/* Sage-Green Park Bin beside Left Wall */}
      <group position={[-2.05, 0, 0.15]}>
        <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.22, 0.19, 0.68, 18]} />
          <ParkMat role="grocerRoof" />
        </mesh>
        <mesh position={[0, 0.68, 0]} castShadow>
          <torusGeometry args={[0.20, 0.035, 10, 18]} />
          <ParkMat role="grocerRoof" />
        </mesh>
      </group>

      {/* Rounded Honey-Oak A-Frame Chalkboard Menu Sign on Right */}
      <group position={[1.66, 0, 0.52]} rotation={[0, 0.28, 0]}>
        <mesh geometry={g.cartSignPanel} position={[0, 0.48, 0.10]} rotation={[-0.18, 0, 0]} castShadow receiveShadow>
          <ParkMat role="woodLight" map={honeyTex} />
        </mesh>
        <mesh position={[0, 0.48, 0.14]} rotation={[-0.18, 0, 0]}>
          <planeGeometry args={[0.50, 0.72]} />
          <meshStandardMaterial map={chalkTex} roughness={0.9} />
        </mesh>
        <mesh geometry={g.cartSignPanel} position={[0, 0.48, -0.10]} rotation={[0.18, 0, 0]} castShadow receiveShadow>
          <ParkMat role="woodDark" />
        </mesh>
      </group>
    </group>
  )
}

export function MatchaCartSlot({
  CartComponent = StarterMatchaCart,
  ...props
}: MatchaCartSlotProps & { CartComponent?: ComponentType<MatchaCartSlotProps> }) {
  return <CartComponent {...props} />
}

// ═══════════════════════════════════════════════════════════════════════════════
// Fixed Landmark: Cozy Barrel-Vault Grocer Building (upper-left)
// ═══════════════════════════════════════════════════════════════════════════════

export function GrocerBuilding({
  position = [-11.2, 0, -7.8],
  rotationY = 0.24,
  lanternGlow,
}: {
  position?: [number, number, number]
  rotationY?: number
  lanternGlow: number
}) {
  const lights = useParkLanternLights()
  const look = useParkLook()
  const isClay = look === 'clay'
  const g = useMemo(() => getArchGeoms(), [])
  const awningTex = useMemo(() => getAwningTexture(look, '#809862'), [look])
  const plasterTex = useMemo(() => getPlasterTexture(look), [look])
  const honeyTex = useMemo(() => getWoodPlankTexture(look, 'honey'), [look])

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Rounded stone foundation plinth */}
      <mesh geometry={g.grocerPlinth} position={[0, 0.08, 0]} castShadow receiveShadow>
        <ParkMat role="stone" />
      </mesh>

      {/* Softly beveled stucco building walls */}
      <mesh geometry={g.grocerWall} position={[0, 1.20, -0.15]} castShadow receiveShadow>
        <ParkMat role="grocerWall" map={plasterTex} />
      </mesh>

      {/* Deep olive arched gable & smoothly beveled barrel-vault roof */}
      <mesh geometry={g.grocerGableFill} position={[0, 2.70, -0.05]} castShadow receiveShadow>
        <ParkMat role="grocerRoof" />
      </mesh>
      <mesh geometry={g.grocerArchRoof} position={[0, 2.84, 0]} castShadow receiveShadow>
        <ParkMat role="grocerRoof" />
      </mesh>

      {/* Twin-leaf Glowing Neon Grocer Crest */}
      <group position={[0, 2.66, 1.60]} scale={1.32}>
        <mesh geometry={g.grocerLeaf} position={[-0.08, -0.18, 0]} rotation={[0, 0, 0.42]} castShadow>
          <meshStandardMaterial
            color="#fffbe8"
            emissive="#eef7b8"
            emissiveIntensity={0.65 + lanternGlow * 1.6}
            roughness={0.35}
          />
        </mesh>
        <mesh geometry={g.grocerLeaf} position={[0.08, -0.18, 0]} rotation={[0, Math.PI, 0.48]} scale={0.86} castShadow>
          <meshStandardMaterial
            color="#fffbe8"
            emissive="#eef7b8"
            emissiveIntensity={0.65 + lanternGlow * 1.6}
            roughness={0.35}
          />
        </mesh>
      </group>

      {/* Warm Illuminated Interior Storefront with Hanging Pendant Lamps & Produce Displays */}
      <mesh position={[0, 1.14, 1.30]}>
        <planeGeometry args={[3.72, 1.72]} />
        <meshStandardMaterial
          color={isClay ? '#7c7c7c' : '#e6c89d'}
          emissive={isClay ? '#ffffff' : '#ffcb7a'}
          emissiveIntensity={0.32 + lanternGlow * 1.45}
          roughness={0.78}
        />
      </mesh>
      {/* Hanging interior warm pendant lamps */}
      {[-1.25, -0.42, 0.42, 1.25].map((x, idx) => (
        <mesh key={`lamp-${idx}`} position={[x, 1.72, 1.34]}>
          <sphereGeometry args={[0.09, 12, 10]} />
          <meshStandardMaterial color="#fff8e0" emissive="#ffd178" emissiveIntensity={1.1 + lanternGlow * 2.0} />
        </mesh>
      ))}
      {/* Interior tiered wooden produce displays with colorful fruit mounds */}
      {[-1.18, 0.0, 1.18].map((x, idx) => (
        <group key={idx} position={[x, 0.62, 1.35]}>
          <mesh castShadow>
            <boxGeometry args={[0.92, 0.50, 0.10]} />
            <ParkMat role="woodLight" map={honeyTex} />
          </mesh>
          {[-0.28, 0, 0.28].map((fx, fi) => (
            <mesh key={fi} position={[fx, 0.28, 0.02]}>
              <sphereGeometry args={[0.10, 10, 8]} />
              <meshStandardMaterial
                color={isClay ? '#b8b8b8' : (idx === 0 ? '#9ab664' : idx === 1 ? '#e29e4c' : '#d66e5e')}
                roughness={0.68}
              />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 1.14, 1.39]}>
        <planeGeometry args={[3.72, 1.72]} />
        <meshStandardMaterial
          color={isClay ? '#a6a6a6' : '#d4e6ea'}
          transparent
          opacity={0.28}
          roughness={0.12}
          metalness={0.18}
        />
      </mesh>

      {/* Rounded wooden window mullions */}
      {[-1.86, -0.62, 0.62, 1.86].map((x, i) => (
        <mesh key={i} geometry={g.grocerMullionV} position={[x, 1.14, 1.41]} castShadow>
          <ParkMat role="grocerTrim" />
        </mesh>
      ))}
      <mesh geometry={g.grocerMullionH} position={[0, 2.00, 1.41]} castShadow>
        <ParkMat role="grocerTrim" />
      </mesh>

      {/* Side windows */}
      {[-1, 1].map(side => (
        <mesh key={side} position={[side * 2.52, 1.24, 0.15]} rotation={[0, side * (Math.PI / 2), 0]}>
          <planeGeometry args={[1.65, 1.32]} />
          <meshStandardMaterial
            color={isClay ? '#858585' : '#e6c89d'}
            emissive={isClay ? '#e8e8e8' : '#ffbf68'}
            emissiveIntensity={0.25 + lanternGlow * 1.15}
            roughness={0.22}
          />
        </mesh>
      ))}

      {/* Scalloped Striped Front Awning */}
      <group position={[0, 2.08, 1.78]}>
        <mesh rotation={[0.35, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.12, 0.10, 0.90]} />
          <ParkMat role="grocerWall" map={awningTex} />
        </mesh>
        {Array.from({ length: 14 }).map((_, idx) => {
          const x = -1.92 + (idx + 0.5) * (3.84 / 14)
          const isSage = idx % 2 === 1
          return (
            <mesh key={idx} position={[x, -0.18, 0.42]} rotation={[0.12, 0, 0]} castShadow>
              <cylinderGeometry args={[0.135, 0.135, 0.055, 14, 1, false, 0, Math.PI]} />
              <meshStandardMaterial
                color={isClay ? (isSage ? '#969696' : '#dfdfdf') : (isSage ? '#809862' : '#f4ead6')}
                roughness={0.82}
              />
            </mesh>
          )
        })}
      </group>

      {/* Flanking rounded wall lanterns */}
      {[-2.22, 2.22].map((x, idx) => (
        <group key={idx} position={[x, 1.58, 1.46]}>
          <mesh>
            <capsuleGeometry args={[0.095, 0.14, 10, 16]} />
            <meshStandardMaterial
              color="#fff6dc"
              emissive="#ffbe55"
              emissiveIntensity={0.45 + lanternGlow * 2.6}
              roughness={0.28}
            />
          </mesh>
          {lights && lanternGlow > 0.06 && (
            <pointLight color="#ffbe62" intensity={lanternGlow * 3.2} distance={9.0} decay={2} />
          )}
        </group>
      ))}

      {/* Terracotta Potted Topiaries flanking storefront */}
      {[-2.28, 2.28].map((x, idx) => (
        <group key={idx} position={[x, 0, 1.66]}>
          <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.20, 0.48, 20]} />
            <meshStandardMaterial color={isClay ? '#a8a8a8' : '#b87b52'} roughness={0.82} />
          </mesh>
          <mesh geometry={g.puffA} position={[0, 0.66, 0]} scale={0.30} castShadow receiveShadow><ParkMat role="bush" /></mesh>
          <mesh geometry={g.puffC} position={[0.14, 0.60, 0.10]} scale={0.20} castShadow receiveShadow><ParkMat role="foliageLight" /></mesh>
        </group>
      ))}

      {/* Outdoor wooden produce crate packed with red apples & golden lemons! */}
      <group position={[-1.25, 0.36, 1.78]}>
        <mesh geometry={g.grocerBin} castShadow receiveShadow>
          <ParkMat role="woodLight" map={honeyTex} />
        </mesh>
        {[-0.36, -0.18, 0.18, 0.36].map((fx, fi) => (
          <mesh key={fi} position={[fx, 0.30, 0.04]} castShadow>
            <sphereGeometry args={[0.105, 12, 10]} />
            <meshStandardMaterial color={isClay ? '#c4c4c4' : (fi < 2 ? '#d66858' : '#e5b848')} roughness={0.55} />
          </mesh>
        ))}
      </group>

      {/* Miniature Wire Shopping Cart on Right Plaza */}
      <group position={[3.05, 0, 1.15]} rotation={[0, -0.25, 0]}>
        <mesh position={[0, 0.36, 0]} castShadow>
          <boxGeometry args={[0.78, 0.36, 0.46]} />
          <meshStandardMaterial color={isClay ? '#a8a8a8' : '#969c9e'} wireframe />
        </mesh>
        {[-0.28, 0.28].map((wx, wi) =>
          [-0.18, 0.18].map((wz, wj) => (
            <mesh key={`${wi}-${wj}`} position={[wx, 0.08, wz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.07, 0.07, 0.04, 12]} />
              <ParkMat role="metalDark" />
            </mesh>
          )),
        )}
      </group>
    </group>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// Arched Wooden Footbridge (Analytically Sized to Connect Both Banks Flush!)
// ═══════════════════════════════════════════════════════════════════════════════

export function ArchedBridge({
  position = [4.6, 0, 2.55],
  rotationY = 0,
  span = 4.6,
  lanternGlow,
}: {
  position?: [number, number, number]
  rotationY?: number
  span?: number
  lanternGlow: number
}) {
  const lights = useParkLanternLights()
  const plankCount = 16
  const width = 2.05
  const archH = 0.72

  const { plankGeom, railGeom, postGeom } = useMemo(() => {
    const pGeom = createRoundedBox(width, 0.11, span / plankCount - 0.015, 0.035)
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 16; i++) {
      const t = i / 16
      const z = (t - 0.5) * span
      const y = Math.sin(t * Math.PI) * archH + 0.72
      pts.push(new THREE.Vector3(0, y, z))
    }
    const rCurve = new THREE.CatmullRomCurve3(pts)
    const rGeom = new THREE.TubeGeometry(rCurve, 32, 0.065, 12, false)
    const pstGeom = createRoundedBox(0.24, 0.96, 0.24, 0.055)
    return { plankGeom: pGeom, railGeom: rGeom, postGeom: pstGeom }
  }, [span])

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Smoothly beveled arched wooden deck planks */}
      {Array.from({ length: plankCount }).map((_, i) => {
        const t = (i + 0.5) / plankCount
        const z = (t - 0.5) * span
        const y = Math.sin(t * Math.PI) * archH + 0.06
        const slope = Math.cos(t * Math.PI) * (archH * Math.PI / span)
        return (
          <mesh key={i} geometry={plankGeom} position={[0, y, z]} rotation={[-Math.atan(slope), 0, 0]} castShadow receiveShadow>
            <ParkMat role="woodLight" />
          </mesh>
        )
      })}

      {/* Curved smooth handrails + rounded balusters */}
      {[-width * 0.47, width * 0.47].map((x, sideIdx) => (
        <group key={sideIdx} position={[x, 0, 0]}>
          <mesh geometry={railGeom} castShadow>
            <ParkMat role="woodDark" />
          </mesh>
          {[0.14, 0.28, 0.42, 0.58, 0.72, 0.86].map((t, j) => {
            const z = (t - 0.5) * span
            const base = Math.sin(t * Math.PI) * archH + 0.06
            return (
              <mesh key={j} position={[0, base + 0.34, z]} castShadow>
                <capsuleGeometry args={[0.042, 0.54, 8, 12]} />
                <ParkMat role="woodDark" />
              </mesh>
            )
          })}
        </group>
      ))}

      {/* Four softly beveled stone corner posts with warm glowing lanterns */}
      {[
        [-width * 0.47, -span * 0.5],
        [width * 0.47, -span * 0.5],
        [-width * 0.47, span * 0.5],
        [width * 0.47, span * 0.5],
      ].map(([x, z], idx) => (
        <group key={idx} position={[x, 0, z]}>
          <mesh geometry={postGeom} position={[0, 0.44, 0]} castShadow receiveShadow>
            <ParkMat role="stone" />
          </mesh>
          <mesh position={[0, 1.02, 0]} castShadow>
            <capsuleGeometry args={[0.085, 0.08, 10, 16]} />
            <meshStandardMaterial
              color="#fff6dc"
              emissive="#ffbe55"
              emissiveIntensity={0.30 + lanternGlow * 2.8}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[0, 1.16, 0]} castShadow>
            <coneGeometry args={[0.15, 0.11, 16]} />
            <ParkMat role="metalDark" />
          </mesh>
        </group>
      ))}

      {lights && lanternGlow > 0.08 && (
        <pointLight position={[0, 1.65, 0]} color="#ffc168" intensity={lanternGlow * 4.6} distance={10.5} decay={2} />
      )}
    </group>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// Raised Garden Bed, Park Bench, Lamp Post, Multi-Puff Trees & Organic Rocks
// ═══════════════════════════════════════════════════════════════════════════════

export function RaisedGardenBed({ position }: { position: [number, number, number] }) {
  const g = useMemo(() => getArchGeoms(), [])
  const w = 2.52
  const d = 2.02
  return (
    <group position={position} rotation={[0, 0.14, 0]}>
      <mesh geometry={g.gardenSoil} position={[0, 0.22, 0]} castShadow receiveShadow>
        <ParkMat role="soil" />
      </mesh>

      {[
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
        [-w / 2, d / 2],
        [w / 2, d / 2],
        [0, -d / 2],
        [0, d / 2],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={g.gardenPost} position={[x, 0.36, z]} castShadow receiveShadow>
          <ParkMat role="woodDark" />
        </mesh>
      ))}

      {[0.25, 0.54].map((y, idx) => (
        <group key={idx} position={[0, y, 0]}>
          <mesh geometry={g.gardenRailX} position={[0, 0, d / 2]} castShadow><ParkMat role="woodLight" /></mesh>
          <mesh geometry={g.gardenRailX} position={[0, 0, -d / 2]} castShadow><ParkMat role="woodLight" /></mesh>
          <mesh geometry={g.gardenRailZ} position={[w / 2, 0, 0]} castShadow><ParkMat role="woodLight" /></mesh>
          <mesh geometry={g.gardenRailZ} position={[-w / 2, 0, 0]} castShadow><ParkMat role="woodLight" /></mesh>
        </group>
      ))}

      {/* Smooth rounded leafy crop puffs */}
      {[-0.72, 0, 0.72].map((x, ix) =>
        [-0.52, 0.0, 0.52].map((z, iz) => (
          <mesh key={`${ix}-${iz}`} geometry={g.cropHead} position={[x, 0.48, z]} scale={[1.05, 0.78, 1.05]} castShadow>
            <ParkMat role={(ix + iz) % 2 === 0 ? 'cropLeaf' : 'foliageLight'} />
          </mesh>
        )),
      )}
    </group>
  )
}

export function ParkBench({
  position,
  rotationY = 0,
}: {
  position: [number, number, number]
  rotationY?: number
}) {
  const g = useMemo(() => getArchGeoms(), [])
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {[-0.58, 0.58].map((x, i) => (
        <group key={i} position={[x, 0, 0]}>
          <mesh geometry={g.benchLegFront} position={[0, 0.23, 0.17]} castShadow><ParkMat role="woodDark" /></mesh>
          <mesh geometry={g.benchLegBack} position={[0, 0.44, -0.19]} castShadow><ParkMat role="woodDark" /></mesh>
        </group>
      ))}
      <mesh geometry={g.benchSeat} position={[0, 0.46, 0.02]} castShadow receiveShadow>
        <ParkMat role="woodLight" />
      </mesh>
      <mesh geometry={g.benchBack} position={[0, 0.80, -0.19]} rotation={[-0.12, 0, 0]} castShadow receiveShadow>
        <ParkMat role="woodLight" />
      </mesh>
    </group>
  )
}

export function ParkLampPost({
  position,
  lanternGlow,
}: {
  position: [number, number, number]
  lanternGlow: number
}) {
  const lights = useParkLanternLights()
  const g = useMemo(() => getArchGeoms(), [])
  return (
    <group position={position}>
      <mesh geometry={g.lampBase} castShadow receiveShadow>
        <ParkMat role="metalDark" />
      </mesh>
      <mesh geometry={g.lampPost} position={[0, 1.08, 0]} castShadow>
        <ParkMat role="metalDark" />
      </mesh>
      <mesh position={[0, 1.98, 0]} castShadow>
        <capsuleGeometry args={[0.145, 0.14, 12, 20]} />
        <meshStandardMaterial
          color="#fff7df"
          emissive="#ffbd52"
          emissiveIntensity={0.32 + lanternGlow * 2.9}
          roughness={0.24}
        />
      </mesh>
      <mesh position={[0, 2.22, 0]} castShadow>
        <coneGeometry args={[0.26, 0.18, 20]} />
        <ParkMat role="metalDark" />
      </mesh>
      {lights && lanternGlow > 0.08 && (
        <pointLight position={[0, 2.0, 0]} color="#ffc162" intensity={lanternGlow * 3.8} distance={9.5} decay={2} />
      )}
    </group>
  )
}

/**
 * Handcrafted Clay Tree: organic forked trunk + 16 tightly clustered, wide, fluffy
 * rounded cloud-puffs (broad umbrella dome, zero tall pine/balloon silhouette!).
 */
const TREE_PUFF_LAYOUT: [number, number, number, number, 0 | 1 | 2][] = [
  // Dense inner core
  [0.00, 0.12, 0.00, 0.82, 0],
  // Wide lush lower skirt of 8 overlapping rounded foliage clusters
  [-1.02, -0.08, 0.25, 0.58, 1],
  [1.04, -0.06, 0.20, 0.58, 2],
  [-0.58, -0.10, 0.86, 0.56, 0],
  [0.62, -0.08, 0.82, 0.56, 1],
  [0.02, -0.10, 1.02, 0.55, 2],
  [-0.88, -0.06, -0.62, 0.58, 2],
  [0.90, -0.08, -0.58, 0.56, 0],
  [0.00, -0.06, -0.96, 0.56, 1],
  // Soft mid-upper dome ring (wide & cozy)
  [-0.64, 0.36, 0.36, 0.54, 2],
  [0.66, 0.34, 0.32, 0.54, 0],
  [0.02, 0.38, 0.56, 0.52, 1],
  [-0.52, 0.36, -0.44, 0.54, 0],
  [0.54, 0.34, -0.40, 0.52, 2],
  [0.00, 0.36, -0.52, 0.52, 1],
  // Low, broad crown top
  [0.00, 0.56, 0.00, 0.62, 0],
]

export function StylizedTree({
  position,
  scale = 1,
  variant = 'main',
  phase = 0,
}: {
  position: [number, number, number]
  scale?: number
  variant?: 'main' | 'light' | 'blossom'
  phase?: number
}) {
  const crownRef = useRef<THREE.Group>(null)
  const g = useMemo(() => getArchGeoms(), [])
  const puffs = [g.puffA, g.puffB, g.puffC]

  useFrame(({ clock }) => {
    if (crownRef.current) {
      const t = clock.elapsedTime + phase
      crownRef.current.rotation.z = Math.sin(t * 1.1) * 0.024
      crownRef.current.rotation.x = Math.cos(t * 0.85) * 0.015
    }
  })

  const primaryRole = variant === 'blossom' ? 'foliageBlossom' : variant === 'light' ? 'foliageLight' : 'foliageMain'
  const secondaryRole = variant === 'blossom' ? 'foliageBlossom' : variant === 'light' ? 'foliageMain' : 'foliageLight'

  return (
    <group position={position} scale={scale} rotation={[0, phase * 1.3, 0]}>
      {/* Organic tapered trunk + forked branches */}
      <mesh geometry={phase % 2 > 1 ? g.trunkB : g.trunkA} scale={[0.92, 0.88, 0.92]} castShadow receiveShadow>
        <ParkMat role="trunk" />
      </mesh>
      <mesh position={[-0.24, 1.30, 0.06]} rotation={[0.10, 0, 0.52]} castShadow>
        <capsuleGeometry args={[0.11, 0.52, 8, 12]} />
        <ParkMat role="trunk" />
      </mesh>
      <mesh position={[0.25, 1.28, -0.05]} rotation={[-0.10, 0, -0.50]} castShadow>
        <capsuleGeometry args={[0.10, 0.50, 8, 12]} />
        <ParkMat role="trunk" />
      </mesh>
      {/* Broad, squashy-fluffy 16-puff clay canopy */}
      <group ref={crownRef} position={[0.04, 1.82, 0.02]} scale={[1.08, 0.78, 1.08]}>
        {TREE_PUFF_LAYOUT.map(([x, y, z, s, pIdx], idx) => (
          <mesh key={idx} geometry={puffs[pIdx]} position={[x, y, z]} scale={s} castShadow receiveShadow>
            <ParkMat role={idx % 3 === 0 ? primaryRole : secondaryRole} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Multi-puff smooth rounded clay shrub (zero dodecahedrons!). */
export function MossBush({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const g = useMemo(() => getArchGeoms(), [])
  return (
    <group position={position} scale={scale}>
      <mesh geometry={g.puffA} position={[0, 0.34, 0]} scale={[0.56, 0.44, 0.52]} castShadow receiveShadow>
        <ParkMat role="bush" />
      </mesh>
      <mesh geometry={g.puffB} position={[0.34, 0.25, 0.14]} scale={[0.38, 0.32, 0.36]} castShadow receiveShadow>
        <ParkMat role="foliageMain" />
      </mesh>
      <mesh geometry={g.puffC} position={[-0.32, 0.26, -0.10]} scale={[0.40, 0.32, 0.38]} castShadow receiveShadow>
        <ParkMat role="foliageLight" />
      </mesh>
    </group>
  )
}

/** Smooth asymmetric clay meadow boulder. */
export function OrganicBoulder({
  position,
  scale = 1,
  rotationY = 0,
}: {
  position: [number, number, number]
  scale?: number
  rotationY?: number
}) {
  const g = useMemo(() => getArchGeoms(), [])
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh geometry={g.boulderA} position={[0, 0.18, 0]} castShadow receiveShadow>
        <ParkMat role="stone" />
      </mesh>
      <mesh geometry={g.boulderB} position={[0.55, 0.12, 0.28]} rotation={[0, 1.2, 0]} castShadow receiveShadow>
        <ParkMat role="stone" />
      </mesh>
    </group>
  )
}

export function FlowerCluster({ position, phase = 0 }: { position: [number, number, number]; phase?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.8 + phase) * 0.05
    }
  })

  return (
    <group ref={ref} position={position}>
      {[
        [-0.18, 0, 0.08],
        [0.18, 0, -0.06],
      ].map(([x, y, z], idx) => (
        <group key={idx} position={[x, y + 0.06, z]}>
          {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((a, p) => (
            <mesh key={p} position={[Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075]} scale={[1, 0.55, 1]}>
              <sphereGeometry args={[0.052, 12, 10]} />
              <ParkMat role="flowerPetal" />
            </mesh>
          ))}
          <mesh position={[0, 0.02, 0]}>
            <sphereGeometry args={[0.042, 12, 10]} />
            <ParkMat role="flowerCenter" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function GrassTuft({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      {[-0.28, 0, 0.28].map((rot, idx) => (
        <mesh key={idx} position={[rot * 0.20, 0.14, (idx - 1) * 0.05]} rotation={[0.12, idx * 0.6, rot]} castShadow>
          <capsuleGeometry args={[0.045, 0.22, 8, 10]} />
          <ParkMat role="foliageMain" />
        </mesh>
      ))}
    </group>
  )
}

/** Pulsing golden ground ring highlighting interactive portals (Grocer, Matcha Café, Garden). */
export function PortalRing({ position }: { position: [number, number, number] }) {
  const pulseRef = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!pulseRef.current) return
    const p = (clock.elapsedTime * 0.65) % 1
    pulseRef.current.scale.setScalar(0.88 + p * 0.55)
    ;(pulseRef.current.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.65
  })
  return (
    <group position={position}>
      {/* Steady glowing golden ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.24, 36]} />
        <meshBasicMaterial color="#ffd966" transparent opacity={0.72} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Expanding golden pulse halo */}
      <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.26, 36]} />
        <meshBasicMaterial color="#ffe794" transparent opacity={0.45} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Soft continuous layered distant mountain/hill silhouette matching Park_v2.webp's dreamy horizon. */
export function DistantHorizonHills() {
  const look = useParkLook()
  const isClay = look === 'clay'

  const { farRidge, midRidge } = useMemo(() => {
    const buildRidge = (radius: number, baseH: number, amp1: number, amp2: number, phase: number) => {
      const segs = 64
      const positions: number[] = []
      const indices: number[] = []
      for (let i = 0; i <= segs; i++) {
        const t = i / segs
        // Gentle arc wrapping behind the park from left to right
        const angle = THREE.MathUtils.lerp(-Math.PI * 0.42, Math.PI * 0.42, t)
        const x = Math.sin(angle) * radius
        const z = -Math.cos(angle) * radius
        const edgeFade = Math.sin(t * Math.PI)
        const h =
          baseH +
          (Math.sin(t * Math.PI * 3.2 + phase) * amp1 +
            Math.cos(t * Math.PI * 5.8 - phase) * amp2) *
            edgeFade
        positions.push(x, -1.5, z)
        positions.push(x, Math.max(0.5, h), z)
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2
        const b = a + 1
        const c = a + 2
        const d = a + 3
        indices.push(a, c, d, a, d, b)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      g.setIndex(indices)
      g.computeVertexNormals()
      return g
    }

    return {
      farRidge: buildRidge(62, 6.2, 2.8, 1.1, 0.7),
      midRidge: buildRidge(52, 3.8, 1.9, 0.8, 2.2),
    }
  }, [])

  return (
    <group>
      <mesh geometry={farRidge}>
        <meshStandardMaterial color={isClay ? '#8d8d8d' : '#a8b3be'} roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={midRidge}>
        <meshStandardMaterial color={isClay ? '#9a9a9a' : '#aeb99a'} roughness={1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
