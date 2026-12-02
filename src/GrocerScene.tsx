import { Environment, Html, Lightformer, MeshReflectorMaterial, RoundedBox, useGLTF } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, Vignette } from '@react-three/postprocessing'
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode, type RefObject } from 'react'
import { ACESFilmicToneMapping, Box3, CanvasTexture, Group, InstancedMesh, Material, Matrix4, MathUtils, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three'
import { CART_WIDTH, RACK_CENTER, RACK_SIDE_OFFSET, RACK_SIDE_THICKNESS, WALL_RACK_CENTER, cartItemPosition, grocerCatalog, type Ingredient } from './grocerCatalog'
import { canPlaceCart, nearCheckout, nearExit } from './grocerNavigation'
import { useGrocerStore } from './store'

export type Movement = { up: boolean; down: boolean; left: boolean; right: boolean }
export type ReturnedItem = { ingredient: Ingredient; index: number; sequence: number }
const CART_SCALE = 0.75
const CART_Y = -0.86
const CART_Z = -2.7
const sceneAsset = (name: string) => `/assets/grocer/${name}.glb`

type Props = {
  onAdd: (item: Ingredient) => boolean
  selected: string | null
  onSelect: (id: string) => void
  checkoutAnimation: number
  movement: RefObject<Movement>
  returnedItem: ReturnedItem | null
  onReachCounter: () => void
  onNearExit: (near: boolean) => void
  onReturn: (index: number) => void
}

let woodTexture: CanvasTexture | null = null
function getWoodTexture() {
  if (woodTexture) return woodTexture
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Unable to create wood texture canvas')
  context.fillStyle = '#eadbc0'
  context.fillRect(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < 34; i += 1) {
    const y = (i / 34) * canvas.height
    context.strokeStyle = `rgba(128, 83, 43, ${0.06 + (i % 4) * 0.025})`
    context.lineWidth = 1 + (i % 3)
    context.beginPath()
    context.moveTo(0, y)
    for (let x = 0; x <= canvas.width; x += 24) {
      context.lineTo(x, y + Math.sin(x * 0.06 + i) * (2 + (i % 3)))
    }
    context.stroke()
  }
  woodTexture = new CanvasTexture(canvas)
  woodTexture.wrapS = woodTexture.wrapT = RepeatWrapping
  woodTexture.repeat.set(2, 1)
  woodTexture.colorSpace = SRGBColorSpace
  return woodTexture
}

function Box({ position, size, color, castShadow = true, wooden = false, ...props }: { position: [number, number, number]; size: [number, number, number]; color: string; rotation?: [number, number, number]; castShadow?: boolean; wooden?: boolean }) {
  return <mesh position={position} castShadow={castShadow} receiveShadow {...props}>
    <boxGeometry args={size} /><meshStandardMaterial color={color} map={wooden ? getWoodTexture() : undefined} roughness={wooden ? 0.72 : 0.85} />
  </mesh>
}

class ModelErrorBoundary extends Component<{ path: string; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Unable to load grocery model ${this.props.path}:`, error, info)
  }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

const modelsWithGround = new Set([
  '/assets/grocer/blueberries.glb',
  '/assets/grocer/ice.glb',
  '/assets/grocer/tea-leaves.glb',
  '/assets/grocer/vanilla.glb',
])

type SurfaceKind = 'diffuse' | 'food' | 'glass' | 'metal'

function surfaceKind(path: string): SurfaceKind {
  if (/shopping-cart/.test(path)) return 'metal'
  if (/(water|milk|honey|ice)\.glb/.test(path)) return 'glass'
  if (/(matcha|berries|blueberries|banana|mango|peach|watermelon|tea-leaves|sugar)\.glb/.test(path)) return 'food'
  return 'diffuse'
}

function softenedMaterials(material: Material | Material[], copies: Material[], kind: SurfaceKind = 'diffuse') {
  const adjusted = (Array.isArray(material) ? material : [material]).map(original => {
    const copy = kind === 'food' || kind === 'glass'
      ? new MeshPhysicalMaterial().copy(original)
      : original.clone()
    copies.push(copy)
    if (copy instanceof MeshStandardMaterial) {
      copy.metalness = kind === 'metal' ? 0.5 : 0
      copy.roughness = kind === 'metal' ? 0.3 : kind === 'glass' ? 0.18 : kind === 'food' ? 0.72 : 0.8
    }
    if (copy instanceof MeshPhysicalMaterial) {
      if (kind === 'food') {
        copy.sheen = 0.42
        copy.sheenRoughness = 0.78
        copy.sheenColor.set('#ffe0c2')
        copy.thickness = 0.35
      }
      if (kind === 'glass') {
        copy.transmission = 0.38
        copy.thickness = 0.4
        copy.ior = /water/.test(original.name.toLowerCase()) ? 1.33 : 1.5
      }
    }
    return copy
  })
  return Array.isArray(material) ? adjusted : adjusted[0]
}

function LoadedModel({ path, size, shadow }: { path: string; size: [number, number, number]; shadow: boolean }) {
  const { scene } = useGLTF(path)
  const model = useMemo(() => {
    const clone = scene.clone(true)
    const copies: Material[] = []
    clone.traverse(child => {
      if (!(child instanceof Mesh)) return
      child.castShadow = shadow
      child.receiveShadow = shadow
      child.material = softenedMaterials(child.material, copies, surfaceKind(path))
    })
    const bounds = new Box3().setFromObject(clone)
    const dimensions = bounds.getSize(new Vector3())
    const center = bounds.getCenter(new Vector3())
    if (bounds.isEmpty() || !Number.isFinite(dimensions.length()) || dimensions.length() === 0) {
      throw new Error(`Grocery model has no usable geometry: ${path}`)
    }
    const scale = Math.min(size[0] / dimensions.x, size[1] / dimensions.y, size[2] / dimensions.z)
    return { clone, center, bottom: bounds.min.y, scale, copies }
  }, [scene, path, shadow, size[0], size[1], size[2]])
  useEffect(() => () => { model.copies.forEach(material => material.dispose()) }, [model])
  const sink = modelsWithGround.has(path) ? Math.min(0.08, size[1] * 0.16) : 0
  return <group position={[-model.center.x * model.scale, -model.bottom * model.scale - sink, -model.center.z * model.scale]} scale={model.scale}>
    <primitive object={model.clone} />
  </group>
}

function GroceryModel({ path, size, fallback, shadow = true }: { path: string; size: [number, number, number]; fallback: ReactNode; shadow?: boolean }) {
  return <ModelErrorBoundary key={path} path={path} fallback={fallback}>
    <Suspense fallback={null}><LoadedModel path={path} size={size} shadow={shadow} /></Suspense>
  </ModelErrorBoundary>
}

function LoadedModelCluster({ path, size }: { path: string; size: [number, number, number] }) {
  const { scene } = useGLTF(path)
  const model = useMemo(() => {
    scene.updateMatrixWorld(true)
    const bounds = new Box3().setFromObject(scene)
    const dimensions = bounds.getSize(new Vector3())
    const center = bounds.getCenter(new Vector3())
    if (bounds.isEmpty() || !Number.isFinite(dimensions.length()) || dimensions.length() === 0) {
      throw new Error(`Grocery model has no usable geometry: ${path}`)
    }
    const scale = Math.min(size[0] / dimensions.x, size[1] / dimensions.y, size[2] / dimensions.z)
    const sink = modelsWithGround.has(path) ? Math.min(0.08, size[1] * 0.16) : 0
    const normalize = new Matrix4().makeTranslation(-center.x * scale, -bounds.min.y * scale - sink, -center.z * scale)
      .multiply(new Matrix4().makeScale(scale, scale, scale))
    const copies: Material[] = []
    const meshes: InstancedMesh[] = []
    scene.traverse(child => {
      if (!(child instanceof Mesh)) return
      const mesh = new InstancedMesh(child.geometry, softenedMaterials(child.material, copies, surfaceKind(path)), 3)
      mesh.receiveShadow = true
      const positions = [[-0.42, 0.15], [0.42, 0.15], [0, -0.23]] as const
      positions.forEach(([x, z], index) => {
        const matrix = new Matrix4().makeTranslation(x, 0, z)
          .multiply(new Matrix4().makeRotationY((index - 1) * 0.18))
          .multiply(normalize)
          .multiply(child.matrixWorld)
        mesh.setMatrixAt(index, matrix)
      })
      mesh.computeBoundingSphere()
      meshes.push(mesh)
    })
    return { meshes, copies }
  }, [scene, path, size[0], size[1], size[2]])
  useEffect(() => () => {
    model.meshes.forEach(mesh => mesh.dispose())
    model.copies.forEach(material => material.dispose())
  }, [model])
  return <>{model.meshes.map((mesh, index) => <primitive key={index} object={mesh} dispose={null} />)}</>
}

function Produce({ item }: { item: Ingredient }) {
  if (item.shape === 'bottle' || item.shape === 'jar') {
    const jar = item.shape === 'jar'
    return <group>
      {[-0.52, 0, 0.52].map((x) => <group key={x} position={[x, 0, 0]}>
        <mesh position={[0, 0.34, 0]} castShadow={item.id === 'milk'}><cylinderGeometry args={[jar ? 0.22 : 0.16, jar ? 0.23 : 0.19, 0.62, 12]} /><meshStandardMaterial color={item.color} roughness={item.id === 'milk' ? 0.7 : 0.25} transparent={item.id !== 'milk'} opacity={item.id === 'milk' ? 1 : 0.78} /></mesh>
        <mesh position={[0, 0.69, 0]}><cylinderGeometry args={[0.14, 0.14, 0.1, 12]} /><meshStandardMaterial color={jar ? '#eed293' : item.id === 'water' ? '#649bc0' : '#f8ead2'} /></mesh>
      </group>)}
    </group>
  }
  if (item.shape === 'bowl' || item.shape === 'cubes') {
    return <group>
      <mesh position={[0, 0.12, 0]} castShadow><cylinderGeometry args={[0.65, 0.48, 0.25, 16]} /><meshStandardMaterial color="#c28b49" /></mesh>
      {item.shape === 'bowl' ? <mesh position={[0, 0.3, 0]} castShadow><coneGeometry args={[0.56, 0.38, 12]} /><meshStandardMaterial color={item.color} /></mesh> :
        Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[(i % 3 - 1) * 0.3, 0.31 + (i % 2) * 0.08, (Math.floor(i / 3) - 0.5) * 0.3]} rotation={[0.1 * i, 0.3 * i, 0]} castShadow={item.id !== 'ice'}><boxGeometry args={[0.25, 0.25, 0.25]} /><meshStandardMaterial color={item.color} roughness={item.id === 'ice' ? 0.3 : 0.85} transparent={item.id === 'ice'} opacity={item.id === 'ice' ? 0.8 : 1} /></mesh>)}
    </group>
  }
  return <group>
    {Array.from({ length: item.shape === 'watermelon' ? 3 : 5 }, (_, i) => {
      const x = (i % 3 - 1) * 0.38
      const z = (Math.floor(i / 3) - 0.6) * 0.36
      return <group key={i} position={[x, 0.25, z]}>
        <mesh castShadow scale={item.shape === 'banana' ? [0.85, 0.45, 0.55] : item.id === 'strawberry' ? [0.8, 1, 0.8] : [1, 1, 1]}>
          <sphereGeometry args={[item.shape === 'watermelon' ? 0.34 : 0.25, 12, 8]} /><meshStandardMaterial color={item.color} roughness={0.8} />
        </mesh>
        {(item.id === 'strawberry' || item.id === 'peach' || item.id === 'mango') && <mesh position={[0, 0.24, 0]}><coneGeometry args={[0.11, 0.13, 5]} /><meshStandardMaterial color="#648d3b" /></mesh>}
      </group>
    })}
  </group>
}

function ShelfProduct({ item, upper }: { item: Ingredient; upper: boolean }) {
  const fallback = <group scale={upper ? 0.9 : 1}><Produce item={item} /></group>
  const path = item.glbPath
  if (!path) return fallback
  if (item.id === 'tea' || item.id === 'blueberry') {
    return <GroceryModel path={path} size={upper ? [1.25, 0.68, 0.9] : [1.4, 0.75, 1]} fallback={fallback} />
  }
  return <ModelErrorBoundary key={path} path={path} fallback={fallback}>
    <Suspense fallback={null}><LoadedModelCluster path={path} size={upper ? [0.7, 0.62, 0.54] : [0.78, 0.7, 0.6]} /></Suspense>
  </ModelErrorBoundary>
}

function IngredientBin({ item, selected, onSelect, onAdd, fly }: { item: Ingredient; selected: boolean; onSelect: () => void; onAdd: () => boolean; fly: (point: Vector3, item: Ingredient) => void }) {
  const [hovered, setHovered] = useState(false)
  const group = useRef<Group>(null)
  const lastClick = useRef(0)
  const stock = useGrocerStore(state => state.stock[item.id] ?? 0)
  const supportHeight = Math.max(0, item.shelfPosition[1] - 0.77)
  useFrame((_, delta) => {
    if (group.current) group.current.scale.setScalar(MathUtils.damp(group.current.scale.x, hovered || selected ? 1.05 : 1, 10, delta))
  })
  const click = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    const now = performance.now()
    if (now - lastClick.current < 250) return
    lastClick.current = now
    onSelect()
    if (onAdd()) fly(event.point.clone(), item)
  }
  return <group position={item.shelfPosition}>
    {supportHeight > 0 && <Box position={[0, -0.27 - supportHeight / 2, 0]} size={[1.65, supportHeight, 1.1]} color="#a96c39" wooden />}
    <group ref={group} onPointerOver={(event) => { event.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer' }} onPointerOut={() => { setHovered(false); document.body.style.cursor = '' }} onClick={click}>
    <Box position={[0, -0.15, 0]} size={[1.8, 0.24, 1.25]} color={hovered ? '#d69a58' : '#b6753a'} wooden />
    {stock >= 1 && <ShelfProduct item={item} upper={false} />}
    {stock >= 2 && <group position={[0, 0.8, -0.15]}>
      {[-0.63, 0.63].map(x => <Box key={x} position={[x, -0.41, 0]} size={[0.08, 0.72, 0.08]} color="#a96c39" wooden />)}
      <Box position={[0, -0.05, 0]} size={[1.45, 0.1, 1.05]} color="#bd8046" wooden />
      <ShelfProduct item={item} upper />
    </group>}
    <RoundedBox position={[0, 0.04, 0.72]} args={[1.62, 0.42, 0.08]} radius={0.08} smoothness={3} castShadow={false}>
      <meshStandardMaterial color="#f7dca7" roughness={0.62} />
    </RoundedBox>
    <Html position={[0, 0.14, 0.77]} center transform distanceFactor={4.5} occlude style={{ pointerEvents: 'none' }}>
      <div className={`plaque ${hovered || selected ? 'plaque-active' : ''}`}><span>{item.icon}</span><span>{item.name}<small>✦ {item.price} · {stock ? `${stock} left` : 'Sold out'}</small></span></div>
    </Html>
    </group>
  </group>
}

function StaticShadows() {
  const { gl } = useThree()
  const stock = useGrocerStore(state => state.stock)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
  }, [gl])
  useEffect(() => { gl.shadowMap.needsUpdate = true }, [gl, stock])
  return null
}

function Plant({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return <group position={position} scale={scale}>
    <mesh position={[0, 0.32, 0]} castShadow receiveShadow><cylinderGeometry args={[0.38, 0.27, 0.64, 16]} /><meshStandardMaterial color="#ba7d47" roughness={0.9} /></mesh>
    <mesh position={[0, 0.65, 0]}><cylinderGeometry args={[0.4, 0.38, 0.08, 16]} /><meshStandardMaterial color="#d39a61" roughness={0.85} /></mesh>
    {Array.from({ length: 6 }, (_, stem) => {
      const angle = stem * Math.PI / 3
      const height = 0.72 + (stem % 3) * 0.16
      return <group key={stem} rotation={[0, angle, 0]}>
        <mesh position={[0.08, 0.72, 0]} rotation={[0, 0, -0.25]} castShadow><cylinderGeometry args={[0.025, 0.035, height, 7]} /><meshStandardMaterial color="#5f7f32" roughness={0.95} /></mesh>
        {[-1, 1].map((side, index) => <group key={side} position={[side * 0.2, 0.96 + index * 0.22, 0]} rotation={[side * 0.16, 0, side * -0.55]}>
          <mesh scale={[0.12, 0.38, 0.08]} castShadow><sphereGeometry args={[1, 10, 7]} /><meshStandardMaterial color={(stem + index) % 2 ? '#73933c' : '#8caf4a'} roughness={0.88} /></mesh>
          <mesh position={[0, 0.35, 0]} scale={[0.07, 0.12, 0.06]}><coneGeometry args={[1, 1, 7]} /><meshStandardMaterial color="#88a947" roughness={0.9} /></mesh>
        </group>)}
      </group>
    })}
  </group>
}

function BackShelf({ x }: { x: number }) {
  return <group position={[x, 0, -7.02]}>
    <Box position={[0, 2.1, 0]} size={[1.8, 4.2, 0.25]} color="#8c5c37" wooden />
    {[0.7, 1.8, 2.9, 4].map(y => <Box key={y} position={[0, y, 0.42]} size={[1.85, 0.13, 0.85]} color="#b9814b" wooden />)}
    {[-0.88, 0.88].map(side => <Box key={side} position={[side, 2.1, 0.42]} size={[0.12, 4.25, 0.85]} color="#9b653b" wooden />)}
    {[3.02, 1.92, 0.82].flatMap((y, row) => [-0.5, 0, 0.5].map((x, i) => <group key={`${row}-${i}`} position={[x, y, 0.47]}>
      <ShelfJar row={row} index={i} />
    </group>))}
  </group>
}

function ShelfJar({ row, index }: { row: number; index: number }) {
  return <>
      <mesh position={[0, 0.22, 0]} castShadow><cylinderGeometry args={[0.17, 0.16, 0.42, 12]} /><meshStandardMaterial color={['#9ba765', '#e3b46d', '#c78d57'][(row + index) % 3]} roughness={0.5} /></mesh>
      <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.18, 0.18, 0.07, 12]} /><meshStandardMaterial color="#ead5a9" /></mesh>
      <Box position={[0, 0.23, 0.165]} size={[0.2, 0.16, 0.02]} color="#f4e3ba" castShadow={false} />
  </>
}

function ClerkFallback() {
  const head = useRef<Group>(null)
  const arm = useRef<Group>(null)
  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime
    if (head.current) {
      head.current.position.y = Math.sin(time * 1.6) * 0.025
      head.current.rotation.z = Math.sin(time * 0.8) * 0.035
    }
    if (arm.current) {
      const waving = time % 6 < 1.8
      const target = waving ? 2.35 + Math.sin(time * 8) * 0.3 : 0.45
      arm.current.rotation.z = MathUtils.damp(arm.current.rotation.z, target, 8, delta)
    }
  })
  return <group position={[0, 0.98, -6.75]}>
    <group ref={head}>
      <mesh position={[0, 0.5, 0]} castShadow><sphereGeometry args={[0.42, 16, 12]} /><meshStandardMaterial color="#f0bd95" /></mesh>
      <mesh position={[0, 0.85, 0]}><sphereGeometry args={[0.43, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#805a35" /></mesh>
      <mesh position={[0, 0.96, 0]} scale={[1, 0.48, 1]}><sphereGeometry args={[0.43, 16, 10]} /><meshStandardMaterial color="#d3ae71" roughness={0.9} /></mesh>
      <mesh position={[0, 0.89, 0.16]} scale={[1, 0.18, 0.62]}><sphereGeometry args={[0.45, 16, 8]} /><meshStandardMaterial color="#e5c28a" roughness={0.9} /></mesh>
      {[-0.13, 0.13].map(x => <mesh key={x} position={[x, 0.52, 0.39]}><sphereGeometry args={[0.035, 8, 8]} /><meshStandardMaterial color="#4d3626" /></mesh>)}
      {[-0.25, 0.25].map(x => <mesh key={x} position={[x, 0.4, 0.34]} scale={[1, 0.6, 0.3]}><sphereGeometry args={[0.07, 10, 8]} /><meshStandardMaterial color="#e99c88" /></mesh>)}
      <mesh position={[0, 0.38, 0.397]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.065, 0.012, 6, 12, Math.PI]} /><meshStandardMaterial color="#865044" /></mesh>
    </group>
    <Box position={[0, 0, 0]} size={[0.8, 0.55, 0.4]} color="#78994a" />
    <Box position={[0, 0.05, 0.21]} size={[0.55, 0.38, 0.04]} color="#66883c" castShadow={false} />
    <mesh position={[-0.48, 0.04, 0.12]} rotation={[0, 0, -0.55]}><capsuleGeometry args={[0.11, 0.42, 4, 8]} /><meshStandardMaterial color="#78994a" /></mesh>
    <group ref={arm} position={[0.39, 0.22, 0.12]}>
      <mesh position={[0, -0.23, 0]}><capsuleGeometry args={[0.11, 0.3, 4, 8]} /><meshStandardMaterial color="#78994a" /></mesh>
      <mesh position={[0, -0.46, 0]}><sphereGeometry args={[0.12, 10, 8]} /><meshStandardMaterial color="#f0bd95" /></mesh>
    </group>
  </group>
}

function Clerk() {
  return <ClerkFallback />
}

function RackFallback() {
  return <>
    <Box position={[0, 0.25, 0]} size={[2.05, 0.5, 8.4]} color="#a76836" wooden />
    {[-4.15, 4.15].map(z => <Box key={z} position={[0, 0.62, z]} size={[2.1, 0.65, 0.18]} color="#b77940" wooden />)}
    {[-1, 1].map(side => <Box key={side} position={[side * RACK_SIDE_OFFSET, 0.7, 0]} size={[RACK_SIDE_THICKNESS, 0.9, 8.4]} color="#c08449" wooden />)}
  </>
}

function StoreRoom() {
  return <>
    <color attach="background" args={['#fae1be']} />
    <fog attach="fog" args={['#fae1be', 20, 42]} />
    <ambientLight intensity={0.38} color="#fff1d4" />
    <Environment resolution={64} frames={1}>
      <Lightformer intensity={2.2} color="#ffe0a8" position={[-7, 5, 0]} rotation={[0, Math.PI / 2, 0]} scale={[6, 4, 1]} />
      <Lightformer intensity={2.2} color="#fff4d8" position={[7, 5, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 4, 1]} />
      <Lightformer intensity={1.4} color="#ffd09a" position={[0, 7, 4]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 5, 1]} />
    </Environment>
    <directionalLight position={[15, 6, 5]} intensity={2.8} color="#ffddb0" castShadow shadow-mapSize={[512, 512]} shadow-bias={-0.0001} shadow-normalBias={0.02} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} />
    <directionalLight position={[-5, 5, -2]} intensity={0.32} color="#d8e5ff" />
    <rectAreaLight position={[-8.8, 3, 1]} rotation={[0, Math.PI / 2, 0]} color="#ffe6b3" intensity={3.5} width={5} height={4} />
    <rectAreaLight position={[8.8, 3, 1]} rotation={[0, -Math.PI / 2, 0]} color="#ffe6b3" intensity={3.5} width={5} height={4} />
    <Box position={[0, -0.25, 2.5]} size={[20.5, 0.5, 24.5]} color="#eac498" />
    <mesh position={[0, 0.008, 2.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[20.4, 24.4]} />
      <MeshReflectorMaterial color="#f0cfaa" roughness={0.45} metalness={0.06} resolution={256} blur={[160, 40]} mixBlur={1} mixStrength={0.3} mirror={0.18} depthScale={0.5} minDepthThreshold={0.6} maxDepthThreshold={1.4} />
    </mesh>
    <Box position={[0, 3.2, -9.3]} size={[20, 6.5, 0.35]} color="#d5aa70" />
    <Box position={[0, 6.45, 2.5]} size={[20, 0.3, 24]} color="#bd8c57" castShadow={false} />
    {[-6, 0, 6, 12].map(z => <Box key={z} position={[0, 6.25, z]} size={[20, 0.25, 0.3]} color="#8f623e" castShadow={false} />)}
    {[-10, 10].map(x => <group key={x}>
      <Box position={[x, 0.65, 2.5]} size={[0.35, 1.3, 24]} color="#c99d69" />
      <Box position={[x, 5.1, 2.5]} size={[0.35, 1.8, 24]} color="#ddbb83" />
      {[-8.7, -3.5, 1.5, 6.5, 11.5, 14].map(z => <Box key={z} position={[x, 2.75, z]} size={[0.35, 3, 1.3]} color="#c99d69" />)}
      {[-6, -1, 4, 9].map(z => <group key={z}>
        <mesh position={[x * 0.99, 2.75, z]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[3.7, 2.9]} /><meshStandardMaterial color="#fff0bd" emissive="#ffd995" emissiveIntensity={1.8} side={2} roughness={0.85} /></mesh>
        {[-1.85, 0, 1.85].map(offset => <Box key={offset} position={[x * 0.97, 2.75, z + offset]} size={[0.18, 3.05, 0.12]} color="#aa7748" />)}
        {[1.24, 2.75, 4.26].map(y => <Box key={y} position={[x * 0.97, y, z]} size={[0.18, 0.12, 3.8]} color="#a46d3b" />)}
        <Box position={[x * 0.95, 1.16, z]} size={[0.42, 0.14, 3.95]} color="#c28a50" />
        {[-1.45, -0.72, 0, 0.72, 1.45].map(offset => <mesh key={offset} position={[x * 0.96, 4.29, z + offset]} scale={[0.32, 0.24, 0.43]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#78923c" roughness={0.9} /></mesh>)}
        <mesh position={[x * 0.7, 0.012, z + 0.8]} rotation={[-Math.PI / 2, 0, x < 0 ? -0.2 : 0.2]}><planeGeometry args={[2.8, 2]} /><meshBasicMaterial color="#fff0bb" transparent opacity={0.14} depthWrite={false} /></mesh>
      </group>)}
      <Box position={[x * 0.96, 4.55, 2.5]} size={[0.55, 0.42, 24]} color="#78923c" />
    </group>)}
    {[-RACK_CENTER, RACK_CENTER].map(x => <group key={x} position={[x, 0, 0]}><RackFallback /></group>)}
    <group position={[-4.4, 0, -7.4]} rotation={[0, Math.PI / 2, 0]}>
      <GroceryModel path={sceneAsset('wooden-rack')} size={[1.45, 1.65, 1.15]} fallback={null} />
    </group>
    <group position={[4.4, 0, -7.4]} rotation={[0, -Math.PI / 2, 0]}>
      <GroceryModel path={sceneAsset('wooden-rack')} size={[1.45, 1.65, 1.15]} fallback={null} />
    </group>
    {[-WALL_RACK_CENTER, WALL_RACK_CENTER].map(x => <Box key={x} position={[x, 0.25, 0]} size={[2.2, 0.5, 9.5]} color="#a86e3c" wooden />)}
    <Box position={[0, 3.2, 14.5]} size={[20, 6.5, 0.35]} color="#d5aa70" />
    <Box position={[0, 2.05, 14.27]} size={[3, 4.1, 0.2]} color="#946439" />
    <Box position={[0, 2, 14.13]} size={[2.55, 3.8, 0.15]} color="#a8bd7c" />
    {[-0.85, 0, 0.85].map(x => <Box key={x} position={[x, 2.15, 14.02]} size={[0.1, 3.4, 0.12]} color="#91623b" />)}
    <Box position={[0, 2.25, 14.02]} size={[2.55, 0.1, 0.12]} color="#91623b" />
    <mesh position={[0.93, 1.5, 13.92]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#e9b65b" metalness={0.4} roughness={0.3} /></mesh>
    <Plant position={[-8.8, 0, 9]} /><Plant position={[8.8, 0, 9]} />
    <group position={[0, 0, -2]}>
    <Box position={[0, 0.7, -6.1]} size={[6, 1.4, 1.3]} color="#b87639" wooden />
    <Box position={[0, 1.47, -6.1]} size={[6.3, 0.16, 1.5]} color="#e5b977" wooden />
    <Box position={[0, 4.7, -7]} size={[4.5, 1.5, 0.15]} color="#819642" />
    <group position={[0, 4.7, -6.82]} rotation={[0, 0, -0.12]}>
      <mesh position={[0.12, 0.08, 0]} scale={[0.28, 0.48, 0.08]} rotation={[0, 0, -0.55]}><sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#f5edb0" roughness={0.78} /></mesh>
      <mesh position={[-0.12, -0.06, 0]} scale={[0.22, 0.4, 0.08]} rotation={[0, 0, 0.6]}><sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#f5edb0" roughness={0.78} /></mesh>
      <mesh position={[0, -0.05, 0.03]} rotation={[0, 0, -0.55]}><cylinderGeometry args={[0.025, 0.025, 0.8, 8]} /><meshStandardMaterial color="#f5edb0" roughness={0.8} /></mesh>
    </group>
    <BackShelf x={-3.5} /><BackShelf x={3.5} />
    <Plant position={[-5.3, 0, -6]} scale={0.75} /><Plant position={[5.3, 0, -6]} scale={0.75} />
    <Clerk />
    <Box position={[-1.6, 1.75, -6]} size={[0.8, 0.45, 0.25]} color="#5f5144" />
    <Box position={[-1.6, 1.54, -5.85]} size={[0.95, 0.12, 0.55]} color="#66574b" />
    <Box position={[1.65, 1.87, -5.98]} size={[0.62, 0.75, 0.42]} color="#edd8a8" />
    <mesh position={[1.65, 2.26, -5.98]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.025, 6, 16, Math.PI]} /><meshStandardMaterial color="#b6925d" /></mesh>
    {[-4.5, 4.5].map(x => <group key={x} position={[x, 3.8, -5.8]}>
      <mesh><boxGeometry args={[0.55, 0.8, 0.55]} /><meshStandardMaterial color="#ffe1a0" emissive="#ffc25f" emissiveIntensity={2.8} /></mesh>
      <Box position={[0, 0.47, 0]} size={[0.7, 0.12, 0.7]} color="#795035" />
      <Box position={[0, -0.47, 0]} size={[0.65, 0.12, 0.65]} color="#795035" />
      <pointLight intensity={14} color="#ffbc5f" distance={7} />
    </group>)}
    </group>
  </>
}

function CartFrame() {
  return <>
    <Box position={[0, -0.33, 0]} size={[1.5, 0.06, 1.15]} color="#aab4ae" castShadow={false} />
    {[-0.75, 0.75].map(x => <group key={x}>
      {[-0.5, 0, 0.5].map(z => <Box key={z} position={[x, 0, z]} size={[0.045, 0.68, 0.045]} color="#abb7b5" castShadow={false} />)}
      {[-0.2, 0.08, 0.33].map(y => <Box key={y} position={[x, y, 0]} size={[0.045, 0.045, 1.05]} color="#abb7b5" castShadow={false} />)}
    </group>)}
    {[-0.5, 0.5].map(z => <group key={z}>
      {[-0.5, -0.25, 0, 0.25, 0.5].map(x => <Box key={x} position={[x, 0, z]} size={[0.035, 0.67, 0.035]} color="#abb7b5" castShadow={false} />)}
      {[-0.2, 0.08, 0.33].map(y => <Box key={y} position={[0, y, z]} size={[1.55, 0.045, 0.045]} color="#abb7b5" castShadow={false} />)}
    </group>)}
    {[-0.5, 0.5].map(z => <mesh key={z} position={[0, 0.36, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.055, 0.055, 1.6, 10]} /><meshStandardMaterial color="#d5ddda" metalness={0.55} roughness={0.3} /></mesh>)}
    {[-0.75, 0.75].map(x => <mesh key={x} position={[x, 0.36, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.055, 0.055, 1.05, 10]} /><meshStandardMaterial color="#d5ddda" metalness={0.55} roughness={0.3} /></mesh>)}
    <RoundedBox position={[0, 0.02, 0.585]} args={[1.18, 0.42, 0.06]} radius={0.08} smoothness={3}>
      <meshStandardMaterial color="#78943f" roughness={0.72} />
    </RoundedBox>
    <mesh position={[0, 0.02, 0.625]} rotation={[0, 0, -0.35]} scale={[0.24, 0.16, 0.06]}>
      <sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#dce7aa" roughness={0.8} />
    </mesh>
    <mesh position={[0, 0.02, 0.66]} rotation={[0, 0, 0.85]}>
      <cylinderGeometry args={[0.014, 0.014, 0.38, 8]} /><meshStandardMaterial color="#6c8738" roughness={0.8} />
    </mesh>
  </>
}

function CameraRig({ checkoutAnimation, movement, onReachCounter, onNearExit, onReturn }: Pick<Props, 'checkoutAnimation' | 'movement' | 'onReachCounter' | 'onNearExit' | 'onReturn'>) {
  const { camera, gl } = useThree()
  const cart = useGrocerStore(state => state.cart)
  const keys = useRef(new Set<string>())
  const offset = useRef(0)
  const depth = useRef(9)
  const yaw = useRef(0)
  const pitch = useRef(-0.25)
  const checkoutStart = useRef(0)
  const rig = useRef<Group>(null)
  const rigPosition = useMemo(() => new Vector3(), [])
  const wasNearCounter = useRef(false)
  const wasNearExit = useRef(false)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault()
      keys.current.add(e.key.toLowerCase())
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    const blur = () => keys.current.clear()
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  }, [])
  useEffect(() => {
    let last: { x: number; y: number } | null = null
    const down = (event: PointerEvent) => { last = { x: event.clientX, y: event.clientY } }
    const move = (event: PointerEvent) => {
      if (!last) return
      const nextYaw = yaw.current + (event.clientX - last.x) * 0.004
      if (canPlaceCart(offset.current, depth.current, nextYaw)) yaw.current = nextYaw
      pitch.current = MathUtils.clamp(pitch.current - (event.clientY - last.y) * 0.004, -0.85, 0.65)
      last = { x: event.clientX, y: event.clientY }
    }
    const up = () => { last = null }
    gl.domElement.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      gl.domElement.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [gl])
  useEffect(() => { if (checkoutAnimation) checkoutStart.current = performance.now() }, [checkoutAnimation])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const turn = Number(keys.current.has('d') || keys.current.has('arrowright') || movement.current.right) - Number(keys.current.has('a') || keys.current.has('arrowleft') || movement.current.left)
    const forward = Number(keys.current.has('w') || keys.current.has('arrowup') || movement.current.up) - Number(keys.current.has('s') || keys.current.has('arrowdown') || movement.current.down)
    const nextYaw = yaw.current + turn * dt * 1.35
    if (canPlaceCart(offset.current, depth.current, nextYaw)) yaw.current = nextYaw
    const nextX = offset.current + Math.sin(yaw.current) * forward * dt * 2.8
    const nextZ = depth.current - Math.cos(yaw.current) * forward * dt * 2.8
    if (canPlaceCart(nextX, nextZ, yaw.current)) {
      offset.current = nextX
      depth.current = nextZ
    } else {
      if (canPlaceCart(nextX, depth.current, yaw.current)) offset.current = nextX
      if (canPlaceCart(offset.current, nextZ, yaw.current)) depth.current = nextZ
    }
    const atCounter = nearCheckout(offset.current, depth.current)
    if (atCounter && !wasNearCounter.current) onReachCounter()
    wasNearCounter.current = atCounter
    const atExit = nearExit(offset.current, depth.current)
    if (atExit !== wasNearExit.current) onNearExit(atExit)
    wasNearExit.current = atExit
    const elapsed = (performance.now() - checkoutStart.current) / 1000
    const desiredSlide = checkoutStart.current && elapsed < 1.4 ? Math.sin(Math.PI * elapsed / 1.4) * 0.4 : 0
    const slide = canPlaceCart(offset.current + Math.sin(yaw.current) * desiredSlide, depth.current - Math.cos(yaw.current) * desiredSlide, yaw.current) ? desiredSlide : 0
    camera.position.set(offset.current + Math.sin(yaw.current) * slide, 3.4, depth.current - Math.cos(yaw.current) * slide)
    const cosPitch = Math.cos(pitch.current)
    camera.lookAt(camera.position.x + Math.sin(yaw.current) * cosPitch, camera.position.y + Math.sin(pitch.current), camera.position.z - Math.cos(yaw.current) * cosPitch)
    camera.updateMatrixWorld()
    if (rig.current) {
      rig.current.position.copy(camera.localToWorld(rigPosition.set(0, CART_Y, CART_Z)))
      rig.current.rotation.set(0, -yaw.current, 0)
    }
  })
  return <group ref={rig}>
    <group rotation={[0.65, 0, 0]} scale={CART_SCALE}>
      <CartFrame />
      <mesh position={[0, 0.42, 0.58]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, CART_WIDTH, 12]} /><meshStandardMaterial color="#ac723f" roughness={0.7} /></mesh>
      {[-0.64, 0.64].flatMap(x => [-0.38, 0.38].map(z => <mesh key={`${x}-${z}`} position={[x, -0.43, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.1, 0.1, 0.08, 12]} /><meshStandardMaterial color="#5e625c" roughness={0.8} /></mesh>))}
      {[-0.63, 0.63].map(x => <group key={x} position={[x, 0.44, 0.61]}>
        <mesh position={[x < 0 ? -0.28 : 0.28, -0.35, 0.18]} rotation={[0.3, 0, x < 0 ? -0.58 : 0.58]}><capsuleGeometry args={[0.12, 0.62, 4, 10]} /><meshStandardMaterial color="#f7ebd8" roughness={0.95} /></mesh>
        <mesh scale={[0.13, 0.095, 0.12]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#f6d2aa" roughness={0.75} /></mesh>
        <mesh position={[x < 0 ? 0.11 : -0.11, 0.015, -0.025]} scale={[0.055, 0.055, 0.08]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#f3c9a1" roughness={0.75} /></mesh>
        {[-0.07, 0, 0.07].map(offset => <mesh key={offset} position={[offset, 0.045, -0.065]} scale={[0.042, 0.05, 0.06]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#f7d8b5" roughness={0.75} /></mesh>)}
        <mesh position={[0, -0.045, 0.16]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.11, 0.13, 0.16, 10]} /><meshStandardMaterial color="#f7ebd8" roughness={0.95} /></mesh>
      </group>)}
      {cart.map((entry, index) => {
        const item = grocerCatalog.find(ingredient => ingredient.id === entry.id)
        return item && <group
          key={`${entry.id}-${index}`}
          position={cartItemPosition(index)}
          onClick={(event) => { event.stopPropagation(); onReturn(index) }}
          onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        ><CartProduct item={item} /></group>
      })}
    </group>
  </group>
}

function CartProduct({ item }: { item: Ingredient }) {
  return <group position={[0, 0.02, 0]} scale={1.45}><CartPlaceholder item={item} /></group>
}

function CartPlaceholder({ item }: { item: Ingredient }) {
  const packaged = item.shape === 'bottle' || item.shape === 'jar'
  const count = item.id === 'strawberry' || item.id === 'blueberry' ? 3 : packaged ? 2 : 1
  return <group>{Array.from({ length: count }, (_, index) => <group key={index} position={[(index - (count - 1) / 2) * 0.14, 0, (index % 2) * -0.08]}>
    {packaged ? <>
      <mesh><cylinderGeometry args={[0.075, 0.085, 0.25, 10]} /><meshPhysicalMaterial color={item.color} roughness={0.22} transmission={item.id === 'water' || item.id === 'honey' ? 0.25 : 0} /></mesh>
      <mesh position={[0, 0.145, 0]}><cylinderGeometry args={[0.05, 0.05, 0.045, 10]} /><meshStandardMaterial color={item.id === 'water' ? '#649bc0' : '#f8ead2'} /></mesh>
    </> : item.shape === 'cubes' ? <mesh><boxGeometry args={[0.18, 0.18, 0.18]} /><meshPhysicalMaterial color={item.color} roughness={0.3} transmission={0.15} /></mesh> : <>
      <mesh scale={item.shape === 'banana' ? [0.09, 0.18, 0.07] : [0.105, 0.115, 0.105]} castShadow><sphereGeometry args={[1, 12, 8]} /><meshPhysicalMaterial color={item.color} roughness={0.72} sheen={0.45} sheenRoughness={0.75} /></mesh>
      {(item.id === 'strawberry' || item.id === 'peach' || item.id === 'mango') && <mesh position={[0, 0.12, 0]}><coneGeometry args={[0.045, 0.08, 6]} /><meshStandardMaterial color="#5f8a35" /></mesh>}
      {item.id === 'tea' && <mesh position={[0, 0.05, 0]} rotation={[0.3, 0, 0.4]} scale={[0.15, 0.08, 0.05]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#628a35" roughness={0.9} /></mesh>}
    </>}
  </group>)}</group>
}

type Flight = { point: Vector3; item: Ingredient; id: number; returning: boolean; cartIndex?: number }

function FlyingItem({ flight, onDone }: { flight: Flight; onDone: () => void }) {
  const ref = useRef<Group>(null)
  const start = useRef<number | null>(null)
  const { camera } = useThree()
  const cartPoint = useMemo(() => new Vector3(), [])
  const axis = useMemo(() => new Vector3(1, 0, 0), [])
  useFrame(({ clock }) => {
    if (start.current === null) start.current = clock.elapsedTime
    const t = Math.min((clock.elapsedTime - start.current) / 0.8, 1)
    if (flight.cartIndex !== undefined) {
      cartPoint.set(...cartItemPosition(flight.cartIndex)).multiplyScalar(CART_SCALE).applyAxisAngle(axis, 0.65)
      cartPoint.y += CART_Y
      cartPoint.z += CART_Z
    } else cartPoint.set(0, CART_Y + 0.08, CART_Z)
    camera.localToWorld(cartPoint)
    if (ref.current) {
      ref.current.position.lerpVectors(flight.returning ? cartPoint : flight.point, flight.returning ? flight.point : cartPoint, t)
      ref.current.position.y += Math.sin(t * Math.PI) * 1.5
      ref.current.scale.setScalar(flight.returning ? 1 + t : 2 - t)
    }
    if (t === 1) onDone()
  })
  return <group ref={ref}><CartProduct item={flight.item} /></group>
}

function Scene(props: Props) {
  const [flights, setFlights] = useState<Flight[]>([])
  const nextId = useRef(0)
  useEffect(() => {
    const returned = props.returnedItem
    if (!returned) return
    const item = returned.ingredient
    setFlights(current => [...current, { point: new Vector3(...item.shelfPosition).add(new Vector3(0, 0.4, 0)), item, id: nextId.current++, returning: true, cartIndex: returned.index }])
  }, [props.returnedItem])
  return <>
    <StaticShadows /><StoreRoom /><CameraRig checkoutAnimation={props.checkoutAnimation} movement={props.movement} onReachCounter={props.onReachCounter} onNearExit={props.onNearExit} onReturn={props.onReturn} />
    {grocerCatalog.map(item => <IngredientBin key={item.id} item={item} selected={props.selected === item.id} onSelect={() => props.onSelect(item.id)} onAdd={() => props.onAdd(item)} fly={(point, ingredient) => setFlights(current => [...current, { point, item: ingredient, id: nextId.current++, returning: false }])} />)}
    {flights.map(flight => <FlyingItem key={flight.id} flight={flight} onDone={() => setFlights(current => current.filter(f => f.id !== flight.id))} />)}
  </>
}

export function GrocerScene(props: Props) {
  return <Canvas shadows camera={{ position: [0, 3.4, 9], fov: 55, near: 0.1, far: 60 }} dpr={[0.8, 1.15]} gl={{ antialias: false, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.1; gl.outputColorSpace = SRGBColorSpace; gl.shadowMap.type = PCFSoftShadowMap }}>
    <Scene {...props} />
    <EffectComposer multisampling={0} enableNormalPass>
      <N8AO halfRes quality="performance" aoRadius={0.45} distanceFalloff={0.8} intensity={1.35} color="#3d2410" />
      <Bloom mipmapBlur luminanceThreshold={1.3} luminanceSmoothing={0.35} intensity={0.25} />
      <Vignette offset={0.2} darkness={0.18} />
    </EffectComposer>
  </Canvas>
}
