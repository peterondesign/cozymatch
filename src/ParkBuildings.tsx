import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import { DoubleSide, Group, Mesh, MeshStandardMaterial, PointLight } from 'three'
import { At, darkWood, drawLeaf, nightRef, sand, useCanvasTexture, useGlow, wood } from './parkShared'

const cream = '#f6ead0'
const slate = '#5b6288'
const matcha = '#6aaa4c'

/** Clay-tile roof pattern, drawn once and tiled over the roof faces. */
function useRoofTexture(base: string, light: string) {
  return useCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, w, h)
    const rows = 6
    for (let r = 0; r < rows; r++) {
      for (let c = -1; c < 5; c++) {
        const x = c * (w / 4) + (r % 2) * (w / 8)
        const y = r * (h / rows)
        const g = ctx.createLinearGradient(0, y, 0, y + h / rows)
        g.addColorStop(0, light)
        g.addColorStop(0.55, base)
        g.addColorStop(1, '#00000033')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.roundRect(x + 2, y + 1, w / 4 - 4, h / rows + 6, 8)
        ctx.fill()
      }
    }
  }, 128, 128, [12, 3])
}

/** Truncated hip roof; `top` is the fraction of the base that remains flat at the top. */
function HipRoof({ hw, hd, h, top = 0.15, texture, trim = darkWood }: { hw: number; hd: number; h: number; top?: number; texture: ReturnType<typeof useRoofTexture>; trim?: string }) {
  const r = Math.SQRT2
  return <group>
    <group scale={[hw, 1, hd]} position={[0, h / 2, 0]}>
      <mesh rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * top, r, h, 4, 1]} />
        <meshStandardMaterial map={texture} roughness={0.7} />
      </mesh>
    </group>
    <group scale={[hw + 0.03, 1, hd + 0.03]} position={[0, 0.05, 0]}>
      <mesh rotation={[0, Math.PI / 4, 0]} castShadow>
        <cylinderGeometry args={[r, r, 0.1, 4, 1]} />
        <meshStandardMaterial color={trim} roughness={0.8} />
      </mesh>
    </group>
    {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => <mesh key={`${sx}${sz}`} position={[sx * (hw + 0.02), 0.16, sz * (hd + 0.02)]} rotation={[sz * -0.5, 0, sx * 0.5]} castShadow>
      <coneGeometry args={[0.1, 0.34, 6]} /><meshStandardMaterial color={trim} roughness={0.7} />
    </mesh>)}
  </group>
}

function LatticeWindow({ position, size, glow }: { position: [number, number, number]; size: [number, number]; glow: MeshStandardMaterial }) {
  const [w, h] = size
  const frame = <meshStandardMaterial color={darkWood} roughness={0.7} />
  return <group position={position}>
    <mesh material={glow}><planeGeometry args={[w, h]} /></mesh>
    {[-1, 1].map(s => <mesh key={`v${s}`} position={[s * w / 2, 0, 0.02]} castShadow><boxGeometry args={[0.07, h + 0.07, 0.07]} />{frame}</mesh>)}
    {[-1, 1].map(s => <mesh key={`h${s}`} position={[0, s * h / 2, 0.02]} castShadow><boxGeometry args={[w + 0.07, 0.07, 0.07]} />{frame}</mesh>)}
    <mesh position={[0, 0, 0.02]}><boxGeometry args={[0.035, h, 0.035]} />{frame}</mesh>
    <mesh position={[0, 0, 0.02]}><boxGeometry args={[w, 0.035, 0.035]} />{frame}</mesh>
    <mesh position={[0, h * 0.25, 0.02]}><boxGeometry args={[w, 0.03, 0.03]} />{frame}</mesh>
    <mesh position={[0, -h * 0.25, 0.02]}><boxGeometry args={[w, 0.03, 0.03]} />{frame}</mesh>
    <RoundedBox args={[w + 0.15, 0.12, 0.2]} radius={0.03} position={[0, -h / 2 - 0.1, 0.08]} castShadow><meshStandardMaterial color={wood} roughness={0.85} /></RoundedBox>
    {Array.from({ length: 5 }, (_, i) => <mesh key={i} position={[-w * 0.38 + i * w * 0.19, -h / 2 - 0.01, 0.12]} castShadow><icosahedronGeometry args={[0.075, 1]} /><meshStandardMaterial color={i % 2 ? '#ff9fbd' : '#ffe27a'} roughness={0.8} /></mesh>)}
  </group>
}

function PaperLantern({ position, color = '#e5503c' }: { position: [number, number, number]; color?: string }) {
  const glow = useGlow(0.5, 2, color, '#ff7a3a')
  const group = useRef<Group>(null)
  useFrame(({ clock }) => { if (group.current) group.current.rotation.z = Math.sin(clock.elapsedTime * 1.3 + position[0]) * 0.05 })
  return <group ref={group} position={position} userData={{ dynamic: true }}>
    <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.006, 0.006, 0.34, 4]} /><meshStandardMaterial color={darkWood} /></mesh>
    <mesh scale={[1, 1.15, 1]} castShadow material={glow}><sphereGeometry args={[0.17, 16, 12]} /></mesh>
    <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.07, 0.07, 0.03, 10]} /><meshStandardMaterial color="#2c2118" /></mesh>
    <mesh position={[0, -0.2, 0]}><cylinderGeometry args={[0.05, 0.05, 0.03, 10]} /><meshStandardMaterial color="#2c2118" /></mesh>
  </group>
}

function Steam({ position }: { position: [number, number, number] }) {
  const puffs = useRef<(Mesh | null)[]>([])
  useFrame(({ clock }) => {
    puffs.current.forEach((puff, i) => {
      if (!puff) return
      const t = (clock.elapsedTime * 0.25 + i / 5) % 1
      puff.position.set(Math.sin(t * 5 + i) * 0.1 + t * 0.35, t * 1.7, Math.cos(t * 4 + i) * 0.05)
      puff.scale.setScalar(0.1 + t * 0.34)
      ;(puff.material as MeshStandardMaterial).opacity = Math.sin(t * Math.PI) * 0.5
    })
  })
  return <group position={position} userData={{ dynamic: true }}>
    {Array.from({ length: 5 }, (_, i) => <mesh key={i} ref={el => { puffs.current[i] = el }}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} roughness={1} /></mesh>)}
  </group>
}

function Bamboo({ position }: { position: [number, number, number] }) {
  const stalks = useMemo(() => [[0, 0, 3.2], [0.22, 0.1, 2.7], [-0.2, 0.08, 2.4], [0.1, -0.2, 2.9], [-0.1, 0.22, 2.1]] as const, [])
  const group = useRef<Group>(null)
  useFrame(({ clock }) => { if (group.current) group.current.rotation.z = Math.sin(clock.elapsedTime * 0.9) * 0.015 })
  return <group position={position} ref={group} userData={{ dynamic: true }}>
    {stalks.map(([x, z, h], i) => <group key={i} position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0]} castShadow><cylinderGeometry args={[0.045, 0.055, h, 8]} /><meshStandardMaterial color={i % 2 ? '#88b84a' : '#7aaa40'} roughness={0.6} /></mesh>
      {[0.3, 0.55, 0.8].map(f => <mesh key={f} position={[0, h * f, 0]}><cylinderGeometry args={[0.06, 0.06, 0.025, 8]} /><meshStandardMaterial color="#5f8f33" /></mesh>)}
      {[0.6, 0.78, 0.92].map((f, k) => <mesh key={f} position={[Math.cos(k * 2 + i) * 0.22, h * f, Math.sin(k * 2 + i) * 0.22]} rotation={[0, k * 2 + i, 1.1]} scale={[1, 1, 0.4]} castShadow><coneGeometry args={[0.07, 0.5, 5]} /><meshStandardMaterial color="#6fb04a" roughness={0.7} side={DoubleSide} /></mesh>)}
    </group>)}
  </group>
}

function StoneLantern({ position }: { position: [number, number, number] }) {
  const glow = useGlow(0.2, 1.8)
  const stone = <meshStandardMaterial color="#b9b4a6" roughness={0.95} />
  return <group position={position}>
    <mesh position={[0, 0.06, 0]} castShadow receiveShadow><cylinderGeometry args={[0.24, 0.28, 0.12, 8]} />{stone}</mesh>
    <mesh position={[0, 0.34, 0]} castShadow><cylinderGeometry args={[0.07, 0.09, 0.45, 8]} />{stone}</mesh>
    <mesh position={[0, 0.62, 0]} castShadow><cylinderGeometry args={[0.2, 0.15, 0.08, 8]} />{stone}</mesh>
    <mesh position={[0, 0.76, 0]} castShadow material={glow}><boxGeometry args={[0.2, 0.2, 0.2]} /></mesh>
    <mesh position={[0, 0.95, 0]} castShadow><coneGeometry args={[0.28, 0.18, 8]} />{stone}</mesh>
    <mesh position={[0, 1.07, 0]}><sphereGeometry args={[0.05, 8, 6]} />{stone}</mesh>
  </group>
}

function Pot({ position, scale = 1, color = '#c9714a', plant = 'shrub' }: { position: [number, number, number]; scale?: number; color?: string; plant?: 'shrub' | 'flowers' }) {
  return <group position={position} scale={scale}>
    <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.24, 0.17, 0.4, 14]} /><meshStandardMaterial color={color} roughness={0.8} /></mesh>
    <mesh position={[0, 0.41, 0]}><cylinderGeometry args={[0.26, 0.26, 0.05, 14]} /><meshStandardMaterial color={color} roughness={0.8} /></mesh>
    {[[0, 0.65, 0, 0.3], [-0.17, 0.55, 0.05, 0.22], [0.17, 0.57, -0.05, 0.22], [0.02, 0.8, 0.02, 0.2]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} castShadow><icosahedronGeometry args={[r, 2]} /><meshStandardMaterial color={i % 2 ? '#5fa83a' : '#74bb48'} roughness={0.9} /></mesh>)}
    {plant === 'flowers' && Array.from({ length: 6 }, (_, i) => <mesh key={`f${i}`} position={[Math.cos(i * 1.1) * 0.22, 0.7 + (i % 3) * 0.08, Math.sin(i * 1.1) * 0.22]}><icosahedronGeometry args={[0.065, 1]} /><meshStandardMaterial color={['#ff9fbd', '#ffe27a', '#ffffff'][i % 3]} roughness={0.8} /></mesh>)}
  </group>
}

export function TeaHouse() {
  const glow = useGlow(0.75, 1.5)
  const roofLow = useRoofTexture(slate, '#7a82a8')
  const roofHigh = useRoofTexture('#4f5679', '#6f77a0')
  const light = useRef<PointLight>(null)
  const noren = useRef<(Group | null)[]>([])
  const sign = useRef<Group>(null)
  const flag = useRef<Group>(null)
  const norenTex = useCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#4f8f46'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#ffffff22'
    ctx.fillRect(0, 0, w, 6)
    drawLeaf(ctx, w / 2, h * 0.5, w * 0.28, '#f6ffe0')
  }, 64, 128)
  const signTex = useCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#f6ead0'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#8a5a34'
    ctx.lineWidth = 10
    ctx.strokeRect(5, 5, w - 10, h - 10)
    drawLeaf(ctx, 52, h / 2, 26, '#5aa245')
    ctx.fillStyle = '#4b3220'
    ctx.font = 'bold 40px "Trebuchet MS", sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('Matcha', 92, h * 0.36)
    ctx.font = 'bold 32px "Trebuchet MS", sans-serif'
    ctx.fillText('Tea House', 92, h * 0.68)
  }, 256, 128)
  const flagTex = useCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#5aa245'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(w * 0.08, 0, 4, h)
    ctx.fillRect(w * 0.92 - 4, 0, 4, h)
    drawLeaf(ctx, w / 2, h * 0.2, 28, '#f6ffe0')
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('MATCHA', w / 2, h * 0.5)
    ctx.fillText('♨', w / 2, h * 0.68)
  }, 128, 256)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (light.current) light.current.intensity = 3 + nightRef.current * 22
    noren.current.forEach((n, i) => { if (n) n.rotation.x = Math.sin(t * 1.6 + i * 0.7) * 0.05 })
    if (sign.current) sign.current.rotation.z = Math.sin(t * 1.1) * 0.05
    if (flag.current) flag.current.rotation.y = Math.sin(t * 2.2) * 0.12
  })
  const woodMat = <meshStandardMaterial color={wood} roughness={0.85} />
  const darkMat = <meshStandardMaterial color={darkWood} roughness={0.85} />
  return <At px={[1190, 225]} rotY={-0.12} scale={[0.98, 0.94, 0.98]}>
    {/* stone terrace */}
    <RoundedBox args={[5.6, 0.2, 4.3]} radius={0.08} smoothness={3} position={[0, 0.1, 0.45]} receiveShadow castShadow><meshStandardMaterial color="#d8b98c" roughness={0.95} /></RoundedBox>
    {/* body */}
    <RoundedBox args={[3.7, 2.2, 2.7]} radius={0.06} smoothness={3} position={[0, 1.32, 0]} castShadow receiveShadow><meshStandardMaterial color={cream} roughness={0.9} /></RoundedBox>
    <RoundedBox args={[3.76, 0.72, 2.76]} radius={0.05} smoothness={3} position={[0, 0.58, 0]} castShadow receiveShadow>{woodMat}</RoundedBox>
    {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * 1.86, 1.32, sz * 1.36]} castShadow>
      <boxGeometry args={[0.16, 2.2, 0.16]} />{darkMat}</mesh>))}
    <RoundedBox args={[3.9, 0.16, 2.9]} radius={0.04} position={[0, 2.4, 0]} castShadow>{darkMat}</RoundedBox>
    <mesh position={[0, 1.7, 1.37]}><boxGeometry args={[3.7, 0.08, 0.06]} />{darkMat}</mesh>
    {/* door, windows, curtain */}
    <RoundedBox args={[0.92, 1.55, 0.1]} radius={0.04} position={[0, 1.0, 1.36]} castShadow>{darkMat}</RoundedBox>
    <mesh position={[0, 1.0, 1.42]}><planeGeometry args={[0.66, 1.3]} /><meshStandardMaterial color="#e8c58a" roughness={0.7} /></mesh>
    <LatticeWindow position={[-1.2, 1.45, 1.37]} size={[0.9, 0.95]} glow={glow} />
    <LatticeWindow position={[1.2, 1.45, 1.37]} size={[0.9, 0.95]} glow={glow} />
    <mesh position={[0, 1.88, 1.5]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.025, 0.025, 1.1, 8]} />{darkMat}</mesh>
    {[-0.34, 0, 0.34].map((x, i) => <group key={x} position={[x, 1.86, 1.5]} ref={el => { noren.current[i] = el }}>
      <mesh position={[0, -0.32, 0]} castShadow><planeGeometry args={[0.3, 0.64]} /><meshStandardMaterial map={norenTex} side={DoubleSide} roughness={1} /></mesh>
    </group>)}
    {/* upper loft + roofs */}
    <group position={[0, 2.3, 0]}>
      <HipRoof hw={2.8} hd={2.2} h={0.72} top={0.55} texture={roofLow} />
    </group>
    <RoundedBox args={[2.5, 0.85, 1.9]} radius={0.05} position={[0, 3.45, 0]} castShadow receiveShadow><meshStandardMaterial color={cream} roughness={0.9} /></RoundedBox>
    <RoundedBox args={[2.56, 0.1, 1.96]} radius={0.03} position={[0, 3.05, 0]}>{darkMat}</RoundedBox>
    <LatticeWindow position={[0, 3.45, 0.96]} size={[1.1, 0.5]} glow={glow} />
    <group position={[0, 3.88, 0]}>
      <HipRoof hw={1.8} hd={1.42} h={0.9} top={0.1} texture={roofHigh} />
    </group>
    <mesh position={[0, 4.95, 0]} castShadow><sphereGeometry args={[0.07, 8, 8]} /><meshStandardMaterial color="#e6b34a" metalness={0.5} roughness={0.35} /></mesh>
    <mesh position={[0, 4.84, 0]} castShadow><cylinderGeometry args={[0.012, 0.02, 0.28, 6]} /><meshStandardMaterial color="#e6b34a" metalness={0.5} roughness={0.35} /></mesh>
    {/* chimney with steam */}
    <RoundedBox args={[0.42, 1.3, 0.42]} radius={0.04} position={[-1.1, 3.1, -0.7]} castShadow><meshStandardMaterial color="#b5876a" roughness={0.9} /></RoundedBox>
    <Steam position={[-1.1, 3.85, -0.7]} />
    {/* veranda */}
    <RoundedBox args={[4.8, 0.14, 1.35]} radius={0.04} position={[0, 0.3, 2.0]} castShadow receiveShadow>{woodMat}</RoundedBox>
    {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-2.2 + i * 0.55, 0.375, 2.0]}><boxGeometry args={[0.012, 0.01, 1.3]} /><meshStandardMaterial color="#6a4526" /></mesh>)}
    {[-1, 1].map(sx => <mesh key={sx} position={[sx * 2.3, 1.35, 2.5]} castShadow><cylinderGeometry args={[0.08, 0.09, 2.1, 10]} />{darkMat}</mesh>)}
    <RoundedBox args={[4.8, 0.1, 0.12]} radius={0.03} position={[0, 0.78, 2.62]} castShadow>{darkMat}</RoundedBox>
    {[-2.2, -1.1, 0, 1.1, 2.2].map(x => <mesh key={x} position={[x, 0.55, 2.62]} castShadow><boxGeometry args={[0.07, 0.42, 0.07]} />{darkMat}</mesh>)}
    <RoundedBox args={[1.4, 0.14, 0.5]} radius={0.04} position={[0, 0.14, 3.05]} castShadow receiveShadow>{woodMat}</RoundedBox>
    {/* sign */}
    <group position={[1.55, 2.3, 2.45]}>
      {[-0.42, 0.42].map(x => <mesh key={x} position={[x, -0.2, 0]}><cylinderGeometry args={[0.008, 0.008, 0.4, 4]} /><meshStandardMaterial color="#2c2118" /></mesh>)}
      <group ref={sign} position={[0, -0.4, 0]}>
        <mesh position={[0, -0.28, 0]} castShadow><boxGeometry args={[1.1, 0.55, 0.06]} />{darkMat}</mesh>
        <mesh position={[0, -0.28, 0.035]}><planeGeometry args={[1.02, 0.5]} /><meshStandardMaterial map={signTex} roughness={0.8} /></mesh>
        <mesh position={[0, -0.28, -0.035]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.02, 0.5]} /><meshStandardMaterial map={signTex} roughness={0.8} /></mesh>
      </group>
    </group>
    {[-1.9, -0.3, 1.0].map(x => <PaperLantern key={x} position={[x, 2.05, 2.5]} color={x === -0.3 ? '#ffe4a0' : '#e5503c'} />)}
    {/* table with parasol */}
    <group position={[-1.5, 0.37, 2.0]}>
      <mesh position={[0, 0.28, 0]} castShadow><cylinderGeometry args={[0.07, 0.1, 0.56, 10]} />{darkMat}</mesh>
      <mesh position={[0, 0.58, 0]} castShadow receiveShadow><cylinderGeometry args={[0.42, 0.42, 0.06, 20]} />{woodMat}</mesh>
      {[[-0.15, 0.1], [0.18, -0.08]].map(([x, z], i) => <group key={i} position={[x, 0.64, z]}>
        <mesh castShadow><cylinderGeometry args={[0.065, 0.045, 0.07, 12]} /><meshStandardMaterial color="#fffaf0" roughness={0.4} /></mesh>
        <mesh position={[0, 0.032, 0]}><cylinderGeometry args={[0.05, 0.05, 0.008, 12]} /><meshStandardMaterial color="#8cc95a" roughness={0.5} /></mesh>
      </group>)}
      <mesh position={[0, 0.66, -0.12]} castShadow><cylinderGeometry args={[0.1, 0.1, 0.03, 12]} /><meshStandardMaterial color="#fffaf0" /></mesh>
      {[[-0.62, 0.1], [0.62, -0.1]].map(([x, z], i) => <mesh key={i} position={[x, 0.2, z]} castShadow><cylinderGeometry args={[0.17, 0.15, 0.34, 12]} /><meshStandardMaterial color="#d9a066" roughness={0.85} /></mesh>)}
    </group>
    {/* garden dressing */}
    <StoneLantern position={[-3.35, 0.22, 2.2]} />
    <Bamboo position={[3.05, 0.22, -0.4]} />
    <Pot position={[-2.45, 0.22, 2.5]} color="#c9714a" plant="flowers" />
    <Pot position={[2.5, 0.22, 2.55]} color="#7e8aa8" />
    <Pot position={[-2.1, 0.22, 1.65]} scale={0.8} color="#d99a62" plant="flowers" />
    <group ref={flag} position={[-3.0, 0, 3.15]}>
      <mesh position={[0, 1.2, 0]} castShadow><cylinderGeometry args={[0.025, 0.03, 2.4, 6]} />{darkMat}</mesh>
      <mesh position={[0.28, 2.25, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, 0.6, 6]} />{darkMat}</mesh>
      <mesh position={[0.28, 1.65, 0]} castShadow><planeGeometry args={[0.5, 1.15]} /><meshStandardMaterial map={flagTex} side={DoubleSide} roughness={0.9} /></mesh>
    </group>
    {[[0.1, 3.6], [-0.35, 4.15], [0.25, 4.7]].map(([x, z], i) => <mesh key={i} position={[x, 0.235, z]} receiveShadow><cylinderGeometry args={[0.26, 0.28, 0.05, 10]} /><meshStandardMaterial color="#cfbf9f" roughness={1} /></mesh>)}
    <pointLight ref={light} position={[0, 1.5, 1.2]} color="#ffb35a" distance={7} decay={1.7} intensity={3} />
  </At>
}

function FruitPile({ kind, position, scale = 1 }: { kind: 'strawberry' | 'mango' | 'blueberry' | 'melon' | 'peach' | 'lettuce'; position: [number, number, number]; scale?: number }) {
  const spots = useMemo(() => {
    const out: [number, number, number][] = []
    out.push([0, 0.17, 0])
    for (let i = 0; i < 6; i++) out.push([Math.cos(i * 1.047) * 0.16, 0.1, Math.sin(i * 1.047) * 0.14])
    for (let i = 0; i < 6; i++) out.push([Math.cos(i * 1.047 + 0.5) * 0.3, 0.03, Math.sin(i * 1.047 + 0.5) * 0.22])
    return out
  }, [])
  const cfg = { strawberry: ['#e5384a', 0.075, [0.9, 1.1, 0.9]], mango: ['#ffb73a', 0.11, [1, 0.85, 1.25]], blueberry: ['#4a5fb8', 0.065, [1, 0.9, 1]], melon: ['#4e9a3a', 0.15, [1, 0.9, 1.15]], peach: ['#f7a278', 0.1, [1, 0.95, 1]], lettuce: ['#7bc24a', 0.13, [1, 0.85, 1]] }[kind] as [string, number, [number, number, number]]
  return <group position={position} scale={scale}>
    {spots.map(([x, y, z], i) => <mesh key={i} position={[x, y + cfg[1] * 0.6, z]} rotation={[0, i, 0]} scale={cfg[2]} castShadow>
      <icosahedronGeometry args={[cfg[1], 2]} /><meshStandardMaterial color={cfg[0]} roughness={kind === 'blueberry' ? 0.35 : 0.55} />
    </mesh>)}
  </group>
}

function Crate({ position, rotY = 0, children }: { position: [number, number, number]; rotY?: number; children?: ReactNode }) {
  return <group position={position} rotation={[0, rotY, 0]}>
    <RoundedBox args={[0.95, 0.38, 0.65]} radius={0.04} position={[0, 0.19, 0]} castShadow receiveShadow><meshStandardMaterial color="#b98150" roughness={0.9} /></RoundedBox>
    {[-0.2, 0, 0.2].map(y => <mesh key={y} position={[0, 0.19 + y * 0.6, 0.331]}><boxGeometry args={[0.96, 0.03, 0.01]} /><meshStandardMaterial color="#8a5a34" /></mesh>)}
    <mesh position={[0, 0.37, 0]}><boxGeometry args={[0.86, 0.02, 0.56]} /><meshStandardMaterial color="#4a2f1a" /></mesh>
    {children}
  </group>
}

export function GrocerStall() {
  const glow = useGlow(0.7, 1.4)
  const awning = useRef<Group>(null)
  const sign = useRef<Group>(null)
  const roofLeaf = useCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#4f8f46'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#f6ead0'
    ctx.lineWidth = 8
    ctx.strokeRect(6, 6, w - 12, h - 12)
    drawLeaf(ctx, 50, h / 2, 26, '#f6ffe0')
    ctx.fillStyle = '#fff8e0'
    ctx.font = 'bold 44px "Trebuchet MS", sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('Grocer', 92, h / 2 + 2)
  }, 256, 128)
  const chalk = useCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#34423a'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#f3f0e0'
    ctx.font = 'bold 40px "Trebuchet MS", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Fresh', w / 2, h * 0.32)
    ctx.fillText('Today!', w / 2, h * 0.58)
    drawLeaf(ctx, w / 2, h * 0.82, 14, '#8ed36a')
  }, 128, 160)
  const planks = useCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#c28a56'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#00000012' : '#ffffff10'
      ctx.fillRect(i * (w / 8), 0, w / 8, h)
      ctx.fillStyle = '#6f4a2a55'
      ctx.fillRect(i * (w / 8), 0, 2, h)
    }
  }, 128, 128, [4, 1])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (awning.current) awning.current.rotation.x = Math.sin(t * 1.2) * 0.004
    if (sign.current) sign.current.rotation.z = Math.sin(t * 1.3 + 1) * 0.04
  })
  const darkMat = <meshStandardMaterial color={darkWood} roughness={0.85} />
  const strips = 9
  const stripW = 4.0 / strips
  const tilt = Math.atan2(0.65, 2.1)
  const slope = Math.hypot(2.1, 0.65)
  return <At px={[205, 168]} rotY={0.1} scale={[0.86, 0.8, 0.86]}>
    <RoundedBox args={[5.0, 0.16, 3.8]} radius={0.06} position={[0, 0.08, 0.2]} receiveShadow castShadow><meshStandardMaterial color={sand} roughness={0.95} /></RoundedBox>
    {/* shop body with glowing back shelves */}
    <RoundedBox args={[3.8, 2.4, 1.0]} radius={0.05} position={[0, 1.36, -1.1]} castShadow receiveShadow><meshStandardMaterial map={planks} roughness={0.9} /></RoundedBox>
    <mesh position={[0, 1.3, -0.59]} material={glow}><planeGeometry args={[3.3, 1.7]} /></mesh>
    {[0.85, 1.4].map(y => <mesh key={y} position={[0, y, -0.45]} castShadow receiveShadow><boxGeometry args={[3.3, 0.06, 0.3]} />{darkMat}</mesh>)}
    {[-1.2, -0.7, -0.2, 0.3, 0.8, 1.25].map((x, i) => <group key={x}>
      <mesh position={[x, 1.02, -0.45]} castShadow><cylinderGeometry args={[0.1, 0.1, 0.28, 12]} /><meshStandardMaterial color={['#7fb85a', '#f0b23a', '#4f8f46', '#e8d9b0', '#f0b23a', '#7fb85a'][i]} roughness={0.35} /></mesh>
      <mesh position={[x, 1.2, -0.45]}><cylinderGeometry args={[0.085, 0.085, 0.04, 12]} /><meshStandardMaterial color="#8a5a34" /></mesh>
      <mesh position={[x + (i % 2 ? 0.2 : -0.1), 1.54, -0.45]} castShadow><boxGeometry args={[0.28, 0.2, 0.2]} /><meshStandardMaterial color={['#f6ead0', '#d9b06a', '#8bb85a'][i % 3]} roughness={0.8} /></mesh>
    </group>)}
    {/* counter */}
    <RoundedBox args={[3.6, 0.85, 0.8]} radius={0.05} position={[0, 0.58, 0.55]} castShadow receiveShadow><meshStandardMaterial color="#b98150" roughness={0.9} /></RoundedBox>
    <RoundedBox args={[3.8, 0.1, 1.0]} radius={0.04} position={[0, 1.03, 0.55]} castShadow receiveShadow><meshStandardMaterial color="#dcae72" roughness={0.8} /></RoundedBox>
    {([['strawberry', -1.3], ['mango', -0.45], ['peach', 0.4], ['blueberry', 1.25]] as const).map(([kind, x]) => <group key={kind} position={[x, 1.08, 0.58]}>
      <mesh position={[0, 0.07, 0]} castShadow><cylinderGeometry args={[0.36, 0.3, 0.14, 18]} /><meshStandardMaterial color="#d6a064" roughness={0.9} /></mesh>
      <FruitPile kind={kind} position={[0, 0.12, 0]} scale={1.05} />
    </group>)}
    {/* floor crates */}
    <Crate position={[-1.4, 0.16, 1.75]} rotY={0.08}><FruitPile kind="lettuce" position={[0, 0.37, 0]} /></Crate>
    <Crate position={[-0.2, 0.16, 1.85]} rotY={-0.05}><FruitPile kind="melon" position={[0, 0.37, 0]} scale={0.9} /></Crate>
    <Crate position={[1.0, 0.16, 1.75]} rotY={0.1}><FruitPile kind="mango" position={[0, 0.37, 0]} /></Crate>
    {/* awning with scalloped edge */}
    <group ref={awning} position={[0, 2.85, -0.3]}>
      {Array.from({ length: strips }, (_, i) => {
        const x = -2 + stripW * (i + 0.5)
        const color = i % 2 ? '#f7f0d6' : matcha
        return <group key={i} position={[x, 0, 0]} rotation={[tilt, 0, 0]}>
          <mesh position={[0, 0, slope / 2]} castShadow receiveShadow><boxGeometry args={[stripW - 0.005, 0.06, slope]} /><meshStandardMaterial color={color} roughness={0.9} /></mesh>
          <mesh position={[0, 0, slope + 0.005]} rotation={[0, 0, 0]} castShadow>
            <cylinderGeometry args={[stripW / 2, stripW / 2, 0.06, 14, 1, false, Math.PI / 2, Math.PI]} />
            <meshStandardMaterial color={color} roughness={0.9} />
          </mesh>
        </group>
      })}
    </group>
    <mesh position={[0, 2.97, -0.4]} castShadow><boxGeometry args={[4.1, 0.1, 0.12]} />{darkMat}</mesh>
    {[-1, 1].map(sx => <mesh key={sx} position={[sx * 1.95, 1.2, 1.5]} castShadow><cylinderGeometry args={[0.07, 0.08, 2.5, 10]} />{darkMat}</mesh>)}
    {[-1, 1].map(sx => <mesh key={`b${sx}`} position={[sx * 1.95, 2.52, 1.6]} rotation={[0, 0, 0]} castShadow><sphereGeometry args={[0.1, 10, 8]} />{darkMat}</mesh>)}
    {/* hanging sign */}
    <group position={[0, 2.55, 1.75]}>
      {[-0.55, 0.55].map(x => <mesh key={x} position={[x, 0.1, 0]}><cylinderGeometry args={[0.008, 0.008, 0.22, 4]} /><meshStandardMaterial color="#2c2118" /></mesh>)}
      <group ref={sign} position={[0, -0.02, 0]}>
        <mesh position={[0, -0.27, 0]} castShadow><boxGeometry args={[1.5, 0.6, 0.06]} />{darkMat}</mesh>
        <mesh position={[0, -0.27, 0.035]}><planeGeometry args={[1.42, 0.55]} /><meshStandardMaterial map={roofLeaf} roughness={0.85} /></mesh>
      </group>
    </group>
    <PaperLantern position={[-1.55, 2.25, 1.45]} color="#ffe4a0" />
    <PaperLantern position={[1.55, 2.25, 1.45]} color="#ffe4a0" />
    {/* chalkboard */}
    <group position={[2.15, 0, 2.1]} rotation={[0, -0.35, 0]}>
      {[-1, 1].map(s => <mesh key={s} position={[0, 0.5, s * 0.12]} rotation={[s * -0.2, 0, 0]} castShadow><boxGeometry args={[0.7, 0.95, 0.05]} />{darkMat}</mesh>)}
      <mesh position={[0, 0.5, 0.15]} rotation={[-0.2, 0, 0]}><planeGeometry args={[0.6, 0.82]} /><meshStandardMaterial map={chalk} roughness={0.9} /></mesh>
    </group>
    <Pot position={[-2.3, 0.16, 1.2]} plant="flowers" color="#d99a62" />
    <Pot position={[2.35, 0.16, 0.3]} scale={0.85} color="#7e8aa8" />
    {[[-2.25, 0.16, -0.2], [2.3, 0.16, -0.5]].map(([x, y, z], i) => <group key={i} position={[x, y, z]}>
      <mesh position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.28, 0.26, 0.6, 14]} /><meshStandardMaterial color="#9a6a3c" roughness={0.9} /></mesh>
      {[0.12, 0.45].map(h => <mesh key={h} position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.275, 0.012, 6, 20]} /><meshStandardMaterial color="#4a2f1a" /></mesh>)}
    </group>)}
  </At>
}
