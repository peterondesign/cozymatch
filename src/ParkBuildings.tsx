import { RoundedBox, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Suspense, useMemo, useRef } from 'react'
import { Box3, Group, Mesh, PointLight, Vector3 } from 'three'
import { At, darkWood, lampBrightness, nightRef, useCanvasTexture } from './parkShared'

useGLTF.preload('/assets/park/grocer-pavilion.glb')
useGLTF.preload('/assets/grocer/shopping-cart.glb')

function GroundedGlb({ url, targetHeight, position = [0, 0, 0], rotation = [0, 0, 0] }: {
  url: string
  targetHeight: number
  position?: [number, number, number]
  rotation?: [number, number, number]
}) {
  const { scene } = useGLTF(url)
  const normalized = useMemo(() => {
    const root = new Group()
    const cloned = scene.clone(true)
    cloned.traverse((obj) => {
      if ((obj as Mesh).isMesh) {
        const mesh = obj as Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
    const box = new Box3().setFromObject(cloned)
    const size = new Vector3()
    const center = new Vector3()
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

function Pot({ position, scale = 1, color = '#c9714a' }: { position: [number, number, number]; scale?: number; color?: string }) {
  return <group position={position} scale={scale}>
    <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.24, 0.17, 0.4, 14]} /><meshStandardMaterial color={color} roughness={0.8} /></mesh>
    <mesh position={[0, 0.41, 0]}><cylinderGeometry args={[0.26, 0.26, 0.05, 14]} /><meshStandardMaterial color={color} roughness={0.8} /></mesh>
    {[[0, 0.65, 0, 0.3], [-0.17, 0.55, 0.05, 0.22], [0.17, 0.57, -0.05, 0.22], [0.02, 0.8, 0.02, 0.2]].map(([x, y, z, r], i) => (
      <mesh key={i} position={[x, y, z]} castShadow><icosahedronGeometry args={[r, 2]} /><meshStandardMaterial color={i % 2 ? '#6f9642' : '#85ab54'} roughness={0.9} /></mesh>
    ))}
  </group>
}

export function TeaHouse() {
  const light = useRef<PointLight>(null)
  const cupIconTex = useCanvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.strokeStyle = '#fff9d6'
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(w * 0.56, h * 0.14); ctx.lineTo(w * 0.52, h * 0.34); ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(w * 0.28, h * 0.34); ctx.lineTo(w * 0.72, h * 0.34)
    ctx.moveTo(w * 0.34, h * 0.34); ctx.lineTo(w * 0.40, h * 0.84)
    ctx.lineTo(w * 0.60, h * 0.84); ctx.lineTo(w * 0.66, h * 0.34)
    ctx.stroke()
  }, 128, 128)
  useFrame(() => {
    if (light.current) light.current.intensity = (3.2 + nightRef.current * 14) * lampBrightness.current
  })
  const cedar = <meshStandardMaterial color="#b37a47" roughness={0.82} />
  const roofMat = <meshStandardMaterial color="#8f5d34" roughness={0.78} />
  const darkMat = <meshStandardMaterial color={darkWood} roughness={0.85} />
  const strips = 7
  const stripW = 2.6 / strips

  return <At px={[1190, 225]} rotY={-0.16} scale={[1.05, 1.05, 1.05]}>
    {/* Compact wooden Matcha Tea Kiosk matching Park_final.webp */}
    <RoundedBox args={[2.9, 2.05, 2.1]} radius={0.06} position={[0, 1.04, 0]} castShadow receiveShadow>{cedar}</RoundedBox>
    <mesh position={[0, 1.25, 0.96]}>
      <planeGeometry args={[2.25, 0.92]} />
      <meshStandardMaterial color="#ffe2a8" emissive="#ffb959" emissiveIntensity={0.7} />
    </mesh>
    {/* Friendly barista inside */}
    <group position={[0, 0.98, 0.86]}>
      <mesh position={[0, 0.14, 0]} castShadow><capsuleGeometry args={[0.16, 0.16, 8, 12]} /><meshStandardMaterial color="#f5ebd6" roughness={0.8} /></mesh>
      <mesh position={[0, 0.44, 0]} castShadow><sphereGeometry args={[0.18, 16, 16]} /><meshStandardMaterial color="#f5cfa8" roughness={0.6} /></mesh>
      <mesh position={[0, 0.52, -0.02]}><sphereGeometry args={[0.185, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} /><meshStandardMaterial color="#5c3a24" roughness={0.75} /></mesh>
    </group>
    <RoundedBox args={[2.55, 0.1, 0.55]} radius={0.03} position={[0, 0.86, 1.12]} castShadow receiveShadow><meshStandardMaterial color="#d39b5e" roughness={0.75} /></RoundedBox>
    <mesh position={[-0.65, 1.02, 1.15]} castShadow><cylinderGeometry args={[0.07, 0.055, 0.2, 12]} /><meshStandardMaterial color="#8bb84a" roughness={0.3} /></mesh>
    <mesh position={[0.62, 0.96, 1.15]} castShadow><sphereGeometry args={[0.12, 12, 12]} /><meshStandardMaterial color="#f2a23a" roughness={0.5} /></mesh>

    {/* Striped green & cream awning */}
    <group position={[0, 1.88, 1.24]} rotation={[0.35, 0, 0]}>
      {Array.from({ length: strips }, (_, i) => (
        <mesh key={i} position={[-1.3 + stripW * (i + 0.5), 0, 0]} castShadow>
          <boxGeometry args={[stripW - 0.01, 0.06, 0.72]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#6e9444' : '#f7eed4'} roughness={0.85} />
        </mesh>
      ))}
    </group>

    {/* Pitched cedar gable roof + glowing neon matcha cup emblem */}
    <group position={[0, 2.08, 0]}>
      <mesh position={[-0.86, 0.42, 0]} rotation={[0, 0, 0.46]} castShadow receiveShadow><boxGeometry args={[1.95, 0.12, 2.55]} />{roofMat}</mesh>
      <mesh position={[0.86, 0.42, 0]} rotation={[0, 0, -0.46]} castShadow receiveShadow><boxGeometry args={[1.95, 0.12, 2.55]} />{roofMat}</mesh>
      <mesh position={[0, 0.44, 0]} castShadow><cylinderGeometry args={[0.06, 0.06, 2.56, 8]} />{darkMat}</mesh>
      <mesh position={[0, 0.32, 1.06]}><coneGeometry args={[1.45, 0.75, 4]} />{cedar}</mesh>
      <mesh position={[0, 0.42, 1.29]}>
        <planeGeometry args={[0.72, 0.72]} />
        <meshBasicMaterial map={cupIconTex} transparent toneMapped={false} />
      </mesh>
    </group>

    {/* Warm wall sconces */}
    {[-1.22, 1.22].map(x => (
      <mesh key={x} position={[x, 1.48, 1.12]}>
        <boxGeometry args={[0.16, 0.24, 0.16]} />
        <meshStandardMaterial color="#ffe498" emissive="#ffbe4a" emissiveIntensity={1.6} />
      </mesh>
    ))}

    {/* A-frame chalkboard menu sign on the right */}
    <group position={[1.92, 0.42, 0.92]} rotation={[0, -0.25, 0]}>
      <mesh position={[0, 0, 0.12]} rotation={[-0.18, 0, 0]} castShadow><boxGeometry args={[0.56, 0.82, 0.05]} />{darkMat}</mesh>
      <mesh position={[0, 0, -0.12]} rotation={[0.18, 0, 0]} castShadow><boxGeometry args={[0.56, 0.82, 0.05]} />{darkMat}</mesh>
      <mesh position={[0, 0.02, 0.15]} rotation={[-0.18, 0, 0]}><planeGeometry args={[0.44, 0.66]} /><meshStandardMaterial color="#343d34" roughness={0.9} /></mesh>
    </group>

    {/* Potted shrub & small green trash bin on the left */}
    <Pot position={[-1.48, 0, 1.1]} scale={0.78} />
    <mesh position={[-2.05, 0.32, 0.55]} castShadow><cylinderGeometry args={[0.2, 0.18, 0.64, 12]} /><meshStandardMaterial color="#678548" roughness={0.75} /></mesh>
    <pointLight ref={light} position={[0, 1.45, 1.65]} color="#ffbe64" distance={7.5} decay={1.7} intensity={3.2} />
  </At>
}

export function GrocerStall() {
  const light = useRef<PointLight>(null)
  useFrame(() => {
    if (light.current) light.current.intensity = (3.6 + nightRef.current * 14) * lampBrightness.current
  })
  return <At px={[205, 168]} rotY={0.14} scale={[1, 1, 1]}>
    {/* Replicate arched-roof Grocer Pavilion GLB matching Park_final.webp */}
    <Suspense fallback={null}>
      <GroundedGlb url="/assets/park/grocer-pavilion.glb" targetHeight={3.45} rotation={[0, Math.PI, 0]} />
      <GroundedGlb url="/assets/grocer/shopping-cart.glb" targetHeight={0.85} position={[2.85, 0, 0.85]} rotation={[0, -0.45, 0]} />
    </Suspense>
    <pointLight ref={light} position={[0, 1.6, 1.85]} color="#ffcb78" distance={8.5} decay={1.7} intensity={3.6} />
  </At>
}
