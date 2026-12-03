import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import { Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, Object3D, PointLight, Shape, ShapeGeometry, Vector2 } from 'three'
import { benches, flowerBed, gardenFence, seatFor, toWorld, type Px } from './parkLayout'
import { GrocerStall, TeaHouse } from './ParkBuildings'
import { At, darkWood, nightRef, sand, useGlow, wood } from './parkShared'

export { nightRef }

function Lamp({ px }: { px: Px }) {
  const glow = useGlow(0.9, 1.8)
  const light = useRef<PointLight>(null)
  useFrame(() => { if (light.current) light.current.intensity = nightRef.current * 14 })
  const iron = <meshStandardMaterial color="#4a3526" roughness={0.6} metalness={0.3} />
  return <At px={px} scale={[0.8, 0.74, 0.8]}>
    <mesh position={[0, 0.15, 0]} castShadow receiveShadow><cylinderGeometry args={[0.26, 0.32, 0.3, 14]} /><meshStandardMaterial color="#cfc9bb" roughness={0.95} /></mesh>
    <mesh position={[0, 1.15, 0]} castShadow><cylinderGeometry args={[0.055, 0.08, 1.9, 10]} />{iron}</mesh>
    <mesh position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.085, 0.03, 6, 14]} />{iron}</mesh>
    <mesh position={[0, 2.22, 0]} castShadow material={glow}><cylinderGeometry args={[0.2, 0.15, 0.5, 8]} /></mesh>
    {[0, 1, 2, 3].map(k => <mesh key={k} position={[Math.cos(k * Math.PI / 2 + 0.78) * 0.19, 2.22, Math.sin(k * Math.PI / 2 + 0.78) * 0.19]}><boxGeometry args={[0.03, 0.52, 0.03]} />{iron}</mesh>)}
    <mesh position={[0, 2.57, 0]} castShadow><coneGeometry args={[0.3, 0.22, 8]} />{iron}</mesh>
    <mesh position={[0, 2.72, 0]}><sphereGeometry args={[0.05, 8, 6]} />{iron}</mesh>
    <pointLight ref={light} position={[0, 2.2, 0]} color="#ffbe5e" distance={8} decay={1.6} intensity={0} />
  </At>
}

/** Cherry blossom tree built from layered soft blobs plus a few darker undersides. */
function CherryTree({ px, scale = 1 }: { px: Px; scale?: number }) {
  const blobs = useMemo(() => {
    const out: { p: [number, number, number]; r: number; c: string }[] = []
    const cols = ['#f9b6cf', '#f59ac0', '#fbc7da', '#f48fb6', '#fdd5e3']
    const base: [number, number, number, number][] = [[0, 3.2, 0, 1.25], [-1, 2.8, 0.3, 0.95], [1, 2.9, -0.2, 1], [0.1, 3.95, 0.1, 0.95], [-0.3, 2.6, 1, 0.85], [0.6, 3.3, 0.9, 0.8], [-0.8, 3.5, -0.6, 0.85], [0.9, 3.7, 0.3, 0.7], [-0.1, 2.7, -0.9, 0.8]]
    base.forEach(([x, y, z, r], i) => {
      out.push({ p: [x, y, z], r, c: cols[i % cols.length] })
      out.push({ p: [x * 1.15 + 0.2, y + 0.35, z * 1.1], r: r * 0.55, c: cols[(i + 2) % cols.length] })
    })
    return out
  }, [])
  return <At px={px} scale={0.58}>
    <group scale={scale}>
      <mesh position={[0, 0.9, 0]} rotation={[0, 0, 0.06]} castShadow><cylinderGeometry args={[0.15, 0.28, 1.9, 10]} /><meshStandardMaterial color="#8b5a3a" roughness={0.95} /></mesh>
      <mesh position={[-0.45, 1.9, 0]} rotation={[0, 0, 0.8]} castShadow><cylinderGeometry args={[0.06, 0.11, 1.0, 8]} /><meshStandardMaterial color="#8b5a3a" roughness={0.95} /></mesh>
      <mesh position={[0.45, 1.95, 0.1]} rotation={[0, 0, -0.75]} castShadow><cylinderGeometry args={[0.05, 0.1, 0.9, 8]} /><meshStandardMaterial color="#8b5a3a" roughness={0.95} /></mesh>
      {blobs.map((b, i) => <mesh key={i} position={b.p} scale={[1, 0.88, 1]} castShadow receiveShadow><icosahedronGeometry args={[b.r, 3]} /><meshStandardMaterial color={b.c} roughness={0.9} /></mesh>)}
    </group>
  </At>
}

function Bush({ px, scale = 1 }: { px: Px; scale?: number }) {
  const lobes: [number, number, number, number][] = [[0, 0.4, 0, 0.55], [-0.38, 0.3, 0.1, 0.38], [0.36, 0.32, -0.08, 0.4], [0.05, 0.28, 0.35, 0.34], [0.0, 0.62, -0.05, 0.3]]
  return <At px={px} scale={scale}>
    {lobes.map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[1, 0.8, 1]} castShadow receiveShadow><icosahedronGeometry args={[r, 3]} /><meshStandardMaterial color={['#6fae3c', '#7fbd45', '#62a336', '#86c64e', '#78b840'][i]} roughness={0.95} /></mesh>)}
    {scale > 0.9 && [[0.25, 0.55, 0.3], [-0.3, 0.45, 0.3], [0.1, 0.7, 0.2]].map(([x, y, z], i) => <mesh key={`f${i}`} position={[x, y, z]}><icosahedronGeometry args={[0.055, 1]} /><meshStandardMaterial color={['#ffffff', '#ffd6e6', '#fff1a8'][i]} roughness={0.8} /></mesh>)}
  </At>
}

function Rock({ px, scale = 1 }: { px: Px; scale?: number }) {
  return <At px={px}>
    <mesh position={[0, 0.12 * scale, 0]} scale={[scale, scale * 0.65, scale * 0.85]} rotation={[0, px[0] % 3, 0]} castShadow receiveShadow><icosahedronGeometry args={[0.32, 2]} /><meshStandardMaterial color="#a7a69a" roughness={1} /></mesh>
    <mesh position={[0.28 * scale, 0.06 * scale, 0.1 * scale]} scale={[scale * 0.5, scale * 0.35, scale * 0.45]} castShadow><icosahedronGeometry args={[0.25, 2]} /><meshStandardMaterial color="#b5b4a8" roughness={1} /></mesh>
    <mesh position={[-0.1 * scale, 0.25 * scale, 0]} scale={[scale * 0.3, scale * 0.1, scale * 0.3]}><icosahedronGeometry args={[0.3, 1]} /><meshStandardMaterial color="#8fb860" roughness={1} /></mesh>
  </At>
}

function Bench({ id }: { id: string }) {
  const bench = benches.find(b => b.id === id)!
  const seat = seatFor(bench)
  const p = toWorld([bench.u, bench.v])
  const slat = <meshStandardMaterial color={wood} roughness={0.8} />
  const iron = <meshStandardMaterial color="#3d2d22" roughness={0.55} metalness={0.35} />
  return <group position={[p.x, 0, p.z]} rotation={[0, seat.yaw, 0]}>
    {[-0.17, 0, 0.17].map(z => <RoundedBox key={z} args={[1.35, 0.05, 0.14]} radius={0.02} position={[0, 0.395, z]} castShadow receiveShadow>{slat}</RoundedBox>)}
    {[0.55, 0.69, 0.83].map((y, i) => <RoundedBox key={y} args={[1.35, 0.11, 0.04]} radius={0.015} position={[0, y, -0.25 - i * 0.025]} rotation={[-0.14, 0, 0]} castShadow>{slat}</RoundedBox>)}
    {[-0.58, 0.58].map(x => <group key={x} position={[x, 0, 0]}>
      <mesh position={[0, 0.2, 0.0]} castShadow><boxGeometry args={[0.06, 0.4, 0.46]} />{iron}</mesh>
      <mesh position={[0, 0.65, -0.26]} rotation={[-0.14, 0, 0]} castShadow><boxGeometry args={[0.06, 0.52, 0.05]} />{iron}</mesh>
      <mesh position={[0, 0.5, 0.0]} castShadow><boxGeometry args={[0.07, 0.05, 0.52]} />{iron}</mesh>
    </group>)}
  </group>
}

/** Cherry petals drifting down across the park. */
function Petals({ count = 60 }: { count?: number }) {
  const mesh = useRef<import('three').InstancedMesh>(null)
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: ((i * 37) % 100) / 100, z: ((i * 61) % 100) / 100, speed: 0.12 + ((i * 17) % 10) / 80, phase: i * 1.7 })), [count])
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    seeds.forEach((s, i) => {
      const fall = (t * s.speed + s.phase) % 1
      dummy.position.set(-12 + s.x * 24 + Math.sin(t * 0.6 + s.phase) * 0.8 + fall * 1.5, 4.2 - fall * 4.1, -7 + s.z * 15)
      dummy.rotation.set(t * 1.3 + s.phase, t * 0.9, t * 1.1 + i)
      dummy.scale.setScalar(0.06 + (i % 3) * 0.01)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(i, dummy.matrix)
    })
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
    <circleGeometry args={[1, 6]} />
    <meshStandardMaterial color="#ffc6dc" side={DoubleSide} roughness={0.8} emissive="#ff9fc0" emissiveIntensity={0.15} />
  </instancedMesh>
}

/** Soft warm fireflies that fade in at night. */
function Fireflies({ count = 26 }: { count?: number }) {
  const mesh = useRef<import('three').InstancedMesh>(null)
  const material = useMemo(() => new MeshBasicMaterial({ color: '#ffe48a', transparent: true, opacity: 0, toneMapped: false, depthWrite: false }), [])
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: ((i * 53) % 100) / 100, z: ((i * 29) % 100) / 100, phase: i * 2.3 })), [count])
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    material.opacity = nightRef.current * 0.9
    seeds.forEach((s, i) => {
      dummy.position.set(-11 + s.x * 22 + Math.sin(t * 0.5 + s.phase) * 0.9, 0.6 + (Math.sin(t * 0.7 + s.phase) + 1) * 0.5, -6 + s.z * 13 + Math.cos(t * 0.4 + s.phase) * 0.8)
      dummy.scale.setScalar(0.045 + 0.02 * Math.sin(t * 3 + s.phase))
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(i, dummy.matrix)
    })
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, count]} material={material} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /></instancedMesh>
}

function FlowerBed() {
  const flowers = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ a: i * 2.4, r: 0.15 + (i % 5) * 0.2, h: 0.14 + (i % 3) * 0.05 })), [])
  return <At px={flowerBed}>
    <mesh position={[0, 0.12, 0]} castShadow receiveShadow><cylinderGeometry args={[1.55, 1.65, 0.14, 28]} /><meshStandardMaterial color="#6f9f45" roughness={0.9} /></mesh>
    <mesh position={[0, 0.18, 0]} receiveShadow><cylinderGeometry args={[1.45, 1.5, 0.1, 28]} /><meshStandardMaterial color="#86c04a" roughness={0.9} /></mesh>
    {flowers.map((f, i) => <group key={i} position={[Math.cos(f.a) * f.r * 1.7, 0.2, Math.sin(f.a) * f.r * 1.7]}>
      <mesh position={[0, f.h / 2, 0]}><sphereGeometry args={[0.1, 8, 6]} /><meshStandardMaterial color="#fffdf5" roughness={0.7} /></mesh>
      <mesh position={[0, f.h / 2 + 0.07, 0]}><sphereGeometry args={[0.06, 6, 6]} /><meshStandardMaterial color="#f4c542" /></mesh>
      <mesh position={[0, f.h / 2 - 0.16, 0]}><sphereGeometry args={[0.13, 6, 5]} /><meshStandardMaterial color="#5f9f3a" /></mesh>
    </group>)}
  </At>
}

function Plaza() {
  return <At px={[445, 108]}>
    <mesh position={[0, 0.03, 0]} receiveShadow scale={[1, 1, 0.82]}><cylinderGeometry args={[2.9, 3, 0.08, 36]} /><meshStandardMaterial color={sand} roughness={0.95} /></mesh>
    <mesh position={[0, 0.3, -1.4]} castShadow receiveShadow><boxGeometry args={[3.6, 0.5, 0.5]} /><meshStandardMaterial color="#e5e0d2" roughness={0.9} /></mesh>
    <mesh position={[-1.9, 0.28, -1.15]} rotation={[0, 0.5, 0]} castShadow><boxGeometry args={[0.9, 0.45, 0.45]} /><meshStandardMaterial color="#e5e0d2" roughness={0.9} /></mesh>
    <mesh position={[1.9, 0.28, -1.15]} rotation={[0, -0.5, 0]} castShadow><boxGeometry args={[0.9, 0.45, 0.45]} /><meshStandardMaterial color="#e5e0d2" roughness={0.9} /></mesh>
  </At>
}

function Flowers() {
  const spots = useMemo(() => {
    const out: [number, number, string][] = []
    const cols = ['#ff8fb5', '#ffe066', '#ffffff', '#c9a0ff']
    let seed = 7
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 70; i++) out.push([60 + r() * 1240, 60 + r() * 640, cols[i % 4]])
    return out
  }, [])
  return <group>{spots.map(([u, v, c], i) => <At key={i} px={[u, v]}><mesh position={[0, 0.1, 0]}><icosahedronGeometry args={[0.07, 0]} /><meshStandardMaterial color={c} flatShading /></mesh><mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.01, 0.01, 0.08, 4]} /><meshStandardMaterial color="#4f8f34" /></mesh></At>)}</group>
}

function Tufts() {
  const spots = useMemo(() => {
    const out: [number, number][] = []
    let seed = 11
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 60; i++) out.push([30 + r() * 1300, 40 + r() * 700])
    return out
  }, [])
  return <group>{spots.map(([u, v], i) => <At key={i} px={[u, v]}>{[-0.08, 0, 0.08].map(x => <mesh key={x} position={[x, 0.1, 0]} rotation={[0, 0, x * 3]}><coneGeometry args={[0.035, 0.22, 4]} /><meshStandardMaterial color="#5c9c2e" /></mesh>)}</At>)}</group>
}

function Lantern({ px }: { px: Px }) {
  const glow = useGlow(0.5, 1.6)
  return <At px={px}>
    <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.04, 0.05, 1, 6]} /><meshStandardMaterial color={darkWood} /></mesh>
    <mesh position={[0, 1.12, 0]} castShadow material={glow}><boxGeometry args={[0.3, 0.34, 0.3]} /></mesh>
    <mesh position={[0, 1.36, 0]}><coneGeometry args={[0.26, 0.18, 4]} /><meshStandardMaterial color={darkWood} /></mesh>
  </At>
}

function Steps({ px }: { px: Px }) {
  return <At px={px}><mesh position={[0, 0.03, 0]} receiveShadow><cylinderGeometry args={[0.28, 0.3, 0.06, 8]} /><meshStandardMaterial color="#c9b595" roughness={1} /></mesh></At>
}

function Arch() {
  const blooms = useMemo(() => Array.from({ length: 16 }, (_, i) => { const t = (i / 15) * Math.PI; return [Math.cos(t) * 1.15, Math.sin(t) * 1.35 + 0.15, (i % 3 - 1) * 0.1] as const }), [])
  return <At px={[1022, 520]} rotY={0.25} scale={[0.8, 0.72, 0.8]}>
    <mesh position={[0, 1.5, 0]} castShadow><torusGeometry args={[1.2, 0.14, 8, 24, Math.PI]} /><meshStandardMaterial color={wood} roughness={0.85} /></mesh>
    {[-1.2, 1.2].map(x => <mesh key={x} position={[x, 0.75, 0]} castShadow><boxGeometry args={[0.28, 1.5, 0.28]} /><meshStandardMaterial color={wood} /></mesh>)}
    <group position={[0, 1.5, 0]}>
      {blooms.map(([x, y, z], i) => <group key={i} position={[x, y, z]}>
        <mesh><icosahedronGeometry args={[0.2, 0]} /><meshStandardMaterial color="#4f9a38" flatShading /></mesh>
        {i % 2 === 0 && <mesh position={[0.05, 0.12, 0.17]}><sphereGeometry args={[0.1, 6, 6]} /><meshStandardMaterial color="#fffdf2" /></mesh>}
      </group>)}
    </group>
  </At>
}

function Garden() {
  const posts = useMemo(() => {
    const out: { x: number; z: number; yaw: number }[] = []
    for (let i = 0; i < gardenFence.length - 1; i++) {
      const a = toWorld(gardenFence[i])
      const b = toWorld(gardenFence[i + 1])
      const length = Math.hypot(b.x - a.x, b.z - a.z)
      const count = Math.max(1, Math.round(length / 0.8))
      for (let k = 0; k < count; k++) out.push({ x: a.x + ((b.x - a.x) * k) / count, z: a.z + ((b.z - a.z) * k) / count, yaw: Math.atan2(b.x - a.x, b.z - a.z) })
    }
    return out
  }, [])
  const rails = useMemo(() => gardenFence.slice(0, -2).map((_, i) => {
    const a = toWorld(gardenFence[i])
    const b = toWorld(gardenFence[i + 1])
    return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(b.x - a.x, b.z - a.z), length: Math.hypot(b.x - a.x, b.z - a.z) }
  }), [])
  const tomatoes = useMemo(() => Array.from({ length: 9 }, (_, i) => [-0.9 + (i % 3) * 0.9, 0.55, -0.2 + Math.floor(i / 3) * 0.28] as const), [])
  return <>
    <At px={[190, 548]} rotY={0.5}>
      <mesh position={[0, 0.06, 0]} receiveShadow><boxGeometry args={[4.8, 0.08, 3.2]} /><meshStandardMaterial color="#86b948" roughness={1} /></mesh>
    </At>
    {posts.map((p, i) => <mesh key={i} position={[p.x, 0.38, p.z]} castShadow><boxGeometry args={[0.1, 0.76, 0.1]} /><meshStandardMaterial color={wood} roughness={0.9} /></mesh>)}
    {rails.map((r, i) => [0.28, 0.55].map(h => <mesh key={`${i}-${h}`} position={[r.x, h, r.z]} rotation={[0, r.yaw, 0]} castShadow><boxGeometry args={[0.07, 0.08, r.length]} /><meshStandardMaterial color={wood} roughness={0.9} /></mesh>))}
    <At px={[318, 590]} rotY={0.85}>
      <mesh position={[0, 1, 0]} castShadow><torusGeometry args={[0.6, 0.06, 6, 14, Math.PI]} /><meshStandardMaterial color={wood} /></mesh>
      {[-0.6, 0.6].map(x => <mesh key={x} position={[x, 0.5, 0]} castShadow><boxGeometry args={[0.1, 1, 0.1]} /><meshStandardMaterial color={wood} /></mesh>)}
    </At>
    <At px={[150, 505]} rotY={0.5} scale={[0.8, 0.7, 0.8]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow><boxGeometry args={[2.4, 0.6, 1.1]} /><meshStandardMaterial color={wood} roughness={0.9} /></mesh>
      <mesh position={[0, 0.58, 0]}><boxGeometry args={[2.2, 0.05, 0.9]} /><meshStandardMaterial color="#5a3a24" /></mesh>
      {tomatoes.map(([x, y, z], i) => <mesh key={i} position={[x, y + 0.12, z]} castShadow><sphereGeometry args={[0.15, 8, 8]} /><meshStandardMaterial color="#e8412f" roughness={0.5} /></mesh>)}
    </At>
    <At px={[212, 560]} rotY={0.5} scale={[0.8, 0.7, 0.8]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow><boxGeometry args={[2.4, 0.6, 1.1]} /><meshStandardMaterial color={wood} roughness={0.9} /></mesh>
      <mesh position={[0, 0.58, 0]}><boxGeometry args={[2.2, 0.05, 0.9]} /><meshStandardMaterial color="#5a3a24" /></mesh>
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[-0.8 + (i % 4) * 0.55, 0.75, -0.2 + Math.floor(i / 4) * 0.4]} rotation={[0, i, 0]} castShadow><icosahedronGeometry args={[0.24, 0]} /><meshStandardMaterial color={i % 2 ? '#5fa83a' : '#7bbd45'} flatShading /></mesh>)}
    </At>
  </>
}

function Bridge() {
  const a = toWorld([1005, 585])
  const b = toWorld([1345, 705])
  const length = Math.hypot(b.x - a.x, b.z - a.z)
  const yaw = Math.atan2(b.x - a.x, b.z - a.z)
  const segments = 12
  const arc = (t: number) => Math.sin(t * Math.PI) * 0.6 + 0.1
  return <group position={[(a.x + b.x) / 2, 0, (a.z + b.z) / 2]} rotation={[0, yaw, 0]}>
    {Array.from({ length: segments }, (_, i) => {
      const t0 = i / segments
      const t1 = (i + 1) / segments
      const t = (t0 + t1) / 2
      const tilt = Math.atan2(arc(t1) - arc(t0), length / segments)
      return <mesh key={i} position={[0, arc(t) - 0.08, (t - 0.5) * length]} rotation={[-tilt, 0, 0]} castShadow receiveShadow><boxGeometry args={[2.1, 0.16, length / segments + 0.05]} /><meshStandardMaterial color="#efc58f" roughness={0.9} /></mesh>
    })}
    {[-1.1, 1.1].map(x => <group key={x}>
      {Array.from({ length: segments + 1 }, (_, i) => {
        const t = i / segments
        return <mesh key={i} position={[x, arc(t) + 0.22, (t - 0.5) * length]} castShadow><boxGeometry args={[0.1, 0.45, 0.1]} /><meshStandardMaterial color={wood} /></mesh>
      })}
      {Array.from({ length: segments }, (_, i) => {
        const t0 = i / segments
        const t1 = (i + 1) / segments
        const tilt = Math.atan2(arc(t1) - arc(t0), length / segments)
        return <mesh key={`r${i}`} position={[x, arc((t0 + t1) / 2) + 0.46, ((t0 + t1) / 2 - 0.5) * length]} rotation={[-tilt, 0, 0]} castShadow><boxGeometry args={[0.1, 0.1, length / segments + 0.05]} /><meshStandardMaterial color="#b98150" /></mesh>
      })}
    </group>)}
    {[-1.1, 1.1].map(x => <mesh key={x} position={[x, -0.4, 0]} castShadow><boxGeometry args={[0.2, 0.9, 0.2]} /><meshStandardMaterial color={darkWood} /></mesh>)}
  </group>
}

const riverOutline: Px[] = [[600, 830], [860, 735], [990, 690], [1005, 640], [1110, 630], [1230, 560], [1365, 495], [1520, 430], [1520, 900]]

function River() {
  const material = useRef<MeshStandardMaterial>(null)
  const geometry = useMemo(() => {
    const shape = new Shape(riverOutline.map(px => { const p = toWorld(px); return new Vector2(p.x, -p.z) }))
    return new ShapeGeometry(shape)
  }, [])
  useFrame(({ clock }) => { if (material.current) material.current.emissiveIntensity = 0.14 + Math.sin(clock.elapsedTime * 1.2) * 0.04 })
  return <mesh geometry={geometry} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <meshStandardMaterial ref={material} color="#3fa7e4" emissive="#1c7fc0" roughness={0.25} metalness={0.05} />
  </mesh>
}

export function ParkProps() {
  return <group>
    <Plaza />
    <GrocerStall />
    <TeaHouse />
    <Garden />
    <Arch />
    <Bridge />
    <FlowerBed />
    {benches.map(b => <Bench key={b.id} id={b.id} />)}
    {([[373, 112], [738, 202], [453, 422], [924, 600], [1125, 527]] as Px[]).map(px => <Lamp key={px.join()} px={px} />)}
    <CherryTree px={[1012, 108]} scale={1.1} />
    <CherryTree px={[82, 372]} scale={1.15} />
    {([[838, 80, 1.2], [490, 268, 1], [372, 285, 0.8], [815, 258, 1.1], [676, 285, 0.7], [105, 690, 1.35], [740, 612, 0.9], [770, 608, 0.8], [1312, 335, 1.2], [1100, 188, 0.7], [1282, 200, 0.7], [205, 372, 0.9], [228, 378, 0.8], [645, 332, 0.6], [852, 372, 0.6], [940, 333, 0.55]] as [number, number, number][]).map(([u, v, s]) => <Bush key={`${u}-${v}`} px={[u, v]} scale={s} />)}
    {([[625, 44, 1.4], [1062, 133, 0.9], [1088, 132, 0.8], [1170, 515, 1.2]] as [number, number, number][]).map(([u, v, s]) => <Rock key={`${u}-${v}`} px={[u, v]} scale={s} />)}
    <Petals />
    <Fireflies />
    <Tufts />
    <Flowers />
    {([[1100, 290], [1260, 300], [1235, 165], [1130, 170]] as Px[]).map(px => <Lantern key={px.join()} px={px} />)}
    {([[1180, 300], [1195, 318], [1210, 336], [60, 150], [140, 90], [610, 120], [980, 560]] as Px[]).map(px => <Steps key={px.join()} px={px} />)}
    <CherryTree px={[1300, 110]} scale={0.9} />
    <CherryTree px={[470, 60]} scale={0.95} />
    <CherryTree px={[900, 40]} scale={0.8} />
    <CherryTree px={[30, 560]} scale={0.9} />
    <River />
  </group>
}
