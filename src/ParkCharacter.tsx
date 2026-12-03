import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BufferGeometry, CanvasTexture, Group, MathUtils, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Look = {
  skin: string
  hair: string
  top: string
  bottom: string
  hairStyle: 'bun' | 'short' | 'pigtails' | 'cap' | 'straw'
  accent?: string
  dress?: boolean
  apron?: boolean
  reads?: boolean
  satchel?: boolean
}

export const looks: Record<string, Look> = {
  player: { skin: '#f6cfa9', hair: '#5a3524', top: '#b5d38f', bottom: '#6f9a4a', hairStyle: 'bun', dress: true, accent: '#fff2cf', satchel: true },
  'kids-a-boy': { skin: '#f3c9a2', hair: '#3b2a20', top: '#4d9fe0', bottom: '#46587a', hairStyle: 'short', accent: '#ffffff' },
  'kids-a-girl': { skin: '#f3c9a2', hair: '#5b3328', top: '#f492b4', bottom: '#f492b4', hairStyle: 'pigtails', dress: true, accent: '#fff0f4' },
  hiker: { skin: '#eebb92', hair: '#5a4632', top: '#a7a874', bottom: '#3f5f7a', hairStyle: 'cap', accent: '#8a7a50' },
  gardener: { skin: '#f6cfa9', hair: '#8a6240', top: '#f6f0da', bottom: '#4f8a3f', hairStyle: 'straw', apron: true },
  reader: { skin: '#f6cfa9', hair: '#4a2a1e', top: '#e7a6a6', bottom: '#7c5a8f', hairStyle: 'bun', dress: true, accent: '#fff0e0', reads: true },
}

/** Mutable simulation state shared between the sim loop and the renderer. */
export type Actor = {
  id: string
  look: string
  x: number
  y: number
  z: number
  visible: boolean
  yaw: number
  /** 0..1 smoothed pose blends */
  walk: number
  sit: number
  wave: number
  work: number
  /** advances while walking */
  phase: number
  time: number
}

export const newActor = (id: string, look: string, x: number, z: number, yaw = 0): Actor => ({ id, look, x, y: 0, z, visible: true, yaw, walk: 0, sit: 0, wave: 0, work: 0, phase: 0, time: Math.random() * 10 })

export const CHAR_SCALE = 1.12
const SIT_DROP = 0.05

let shadowTexture: CanvasTexture | null = null
function blobShadow() {
  if (shadowTexture) return shadowTexture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
  g.addColorStop(0, 'rgba(60,40,20,0.5)')
  g.addColorStop(0.6, 'rgba(60,40,20,0.2)')
  g.addColorStop(1, 'rgba(60,40,20,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  shadowTexture = new CanvasTexture(canvas)
  shadowTexture.colorSpace = SRGBColorSpace
  return shadowTexture
}

const mat = (color: string, roughness = 0.7) => new MeshStandardMaterial({ color, roughness })

/** Critically damped settling avoids pushing the seated body through the slats. */
function spring(state: { v: number; x: number }, target: number, dt: number, k = 120, c = 22) {
  state.v += ((target - state.x) * k - state.v * c) * dt
  state.x += state.v * dt
  return state.x
}

export function Chibi({ actor }: { actor: Actor }) {
  const look = looks[actor.look]
  const root = useRef<Group>(null)
  const body = useRef<Group>(null)
  const torso = useRef<Group>(null)
  const head = useRef<Group>(null)
  const eyes = useRef<Group>(null)
  const armL = useRef<Group>(null)
  const armR = useRef<Group>(null)
  const foreL = useRef<Group>(null)
  const foreR = useRef<Group>(null)
  const legL = useRef<Group>(null)
  const legR = useRef<Group>(null)
  const shinL = useRef<Group>(null)
  const shinR = useRef<Group>(null)
  const skirt = useRef<Group>(null)
  const tailL = useRef<Group>(null)
  const tailR = useRef<Group>(null)
  const bun = useRef<Group>(null)
  const can = useRef<Group>(null)
  const sitSpring = useRef({ x: actor.sit, v: 0 })
  const nextBlink = useRef(1 + Math.random() * 3)

  const m = useMemo(() => ({
    skin: mat(look.skin, 0.62), hair: mat(look.hair, 0.55), top: mat(look.top, 0.8), bottom: mat(look.bottom, 0.85),
    accent: mat(look.accent ?? '#ffffff', 0.8), shoe: mat('#7a523a', 0.6), sole: mat('#f1e3c8', 0.9), eye: mat('#2a1a12', 0.25),
    white: new MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6, roughness: 0.2 }),
    blush: new MeshStandardMaterial({ color: '#f58a85', roughness: 1, transparent: true, opacity: 0.55 }),
    mouth: mat('#b5524a', 0.5), cap: mat(look.accent ?? '#8a7a50', 0.9), straw: mat('#e9ca75', 0.9), leaf: mat('#6fbf5a', 0.7),
  }), [look])
  const shadowMap = useMemo(blobShadow, [])
  useLayoutEffect(() => {
    const replacements: { group: Group; meshes: Mesh[]; merged: Mesh }[] = []
    root.current?.traverse(group => {
      if (!(group instanceof Group)) return
      const buckets = new Map<MeshStandardMaterial, Mesh[]>()
      for (const child of group.children) {
        if (!(child instanceof Mesh) || !(child.material instanceof MeshStandardMaterial) || child.material.transparent) continue
        const bucket = buckets.get(child.material) ?? []
        bucket.push(child)
        buckets.set(child.material, bucket)
      }
      for (const [material, meshes] of buckets) {
        if (meshes.length < 2) continue
        const parts: BufferGeometry[] = meshes.map(mesh => {
          mesh.updateMatrix()
          return (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrix)
        })
        const geometry = mergeGeometries(parts, false)
        parts.forEach(part => part.dispose())
        if (!geometry) throw new Error(`Unable to batch ${actor.id}'s character geometry`)
        const merged = new Mesh(geometry, material)
        group.add(merged)
        meshes.forEach(mesh => { mesh.visible = false })
        replacements.push({ group, meshes, merged })
      }
    })
    root.current?.traverse(node => { if (node instanceof Mesh) node.castShadow = false })
    return () => {
      replacements.forEach(({ group, meshes, merged }) => {
        group.remove(merged); merged.geometry.dispose()
        meshes.forEach(mesh => { mesh.visible = true })
      })
    }
  }, [actor.id])

  useFrame((_, dt) => {
    const a = actor
    dt = Math.min(dt, 0.05)
    a.time += dt
    if (!root.current || !body.current) return
    root.current.visible = a.visible
    if (!a.visible) return
    root.current.position.set(a.x, a.y, a.z)
    root.current.rotation.y = a.yaw
    const t = a.time
    const w = a.walk
    const sitC = MathUtils.clamp(spring(sitSpring.current, a.sit, dt), 0, 1)
    const idle = (1 - w) * (1 - a.sit)
    const lean = Math.sin(MathUtils.clamp(a.sit, 0, 1) * Math.PI) * 0.32
    const swing = Math.sin(a.phase) * 0.78 * w * (1 - a.sit)
    const kneeL = (0.08 + Math.max(0, -Math.cos(a.phase)) * 0.85) * w * (1 - a.sit)
    const kneeR = (0.08 + Math.max(0, Math.cos(a.phase)) * 0.85) * w * (1 - a.sit)
    const bob = Math.abs(Math.cos(a.phase)) * 0.055 * w * (1 - a.sit)

    body.current.position.y = bob + Math.sin(t * 2.1) * 0.007 * idle - SIT_DROP * sitC
    body.current.position.z = -0.07 * sitC
    body.current.rotation.y = -Math.sin(a.phase) * 0.14 * w + Math.sin(t * 0.6) * 0.03 * idle
    body.current.rotation.z = Math.sin(a.phase) * 0.045 * w + Math.sin(t * 0.8) * 0.02 * idle
    body.current.rotation.x = 0.09 * w + lean - 0.06 * sitC
    if (torso.current) torso.current.scale.set(1 + Math.sin(t * 2.1) * 0.012 * idle, 1 + Math.sin(t * 2.1 + 0.5) * 0.018 * idle, 1)

    if (head.current) {
      const glance = Math.sin(t * 0.7) * 0.18 * (idle + a.sit * 0.6) + Math.sin(t * 0.23) * 0.1 * a.sit
      head.current.rotation.y = glance - body.current.rotation.y * 0.8
      head.current.rotation.x = -0.12 + 0.04 * Math.sin(a.phase * 2) * w - lean * 0.7 + Math.sin(t * 0.5) * 0.03
      head.current.rotation.z = Math.sin(t * 6) * 0.03 * a.wave - Math.sin(a.phase) * 0.03 * w + 0.05 * a.wave
    }

    if (eyes.current) {
      nextBlink.current -= dt
      const blink = nextBlink.current < 0 && nextBlink.current > -0.12 ? 0.12 : 1
      if (nextBlink.current < -0.12) nextBlink.current = 2.5 + Math.random() * 3
      eyes.current.scale.y = Math.min(blink, a.wave > 0.5 ? 0.35 : 1)
    }

    if (legL.current && legR.current && shinL.current && shinR.current) {
      const kick = Math.sin(t * 2.6) * 0.16 * a.sit
      legL.current.rotation.x = MathUtils.lerp(swing, -1.5, sitC)
      legR.current.rotation.x = MathUtils.lerp(-swing, -1.5, sitC)
      legL.current.rotation.z = 0.03 * sitC
      legR.current.rotation.z = -0.03 * sitC
      shinL.current.rotation.x = MathUtils.lerp(kneeL, 1.5 + kick, sitC)
      shinR.current.rotation.x = MathUtils.lerp(kneeR, 1.5 - kick, sitC)
    }

    if (armL.current && armR.current && foreL.current && foreR.current) {
      const armSit = look.reads ? -0.95 : -0.45
      const foreSit = look.reads ? -1.45 : -1.05
      armL.current.rotation.x = MathUtils.lerp(-swing * 0.8 + 0.04, armSit, a.sit)
      armL.current.rotation.z = MathUtils.lerp(-0.1 - 0.05 * w, -0.12, a.sit)
      armR.current.rotation.x = MathUtils.lerp(swing * 0.8 + 0.04, armSit, a.sit)
      armR.current.rotation.z = MathUtils.lerp(0.1 + 0.05 * w, 0.12, a.sit)
      foreL.current.rotation.x = MathUtils.lerp(-0.25 - Math.max(0, swing) * 0.5 * w, foreSit, a.sit)
      foreR.current.rotation.x = MathUtils.lerp(-0.25 - Math.max(0, -swing) * 0.5 * w, foreSit, a.sit)
      foreL.current.rotation.z = look.reads ? -0.25 * a.sit : 0
      foreR.current.rotation.z = look.reads ? 0.25 * a.sit : 0
      // gardener: left arm holds the can, right arm waters
      armL.current.rotation.x = MathUtils.lerp(armL.current.rotation.x, -0.35, a.work)
      if (look.hairStyle === 'straw') {
        armR.current.rotation.x = MathUtils.lerp(armR.current.rotation.x, -1.05 + Math.sin(t * 1.4) * 0.12, a.work)
        armR.current.rotation.z = MathUtils.lerp(armR.current.rotation.z, 0.35, a.work)
      }
      // wave: the arm rises overhead and the forearm rocks side to side
      armR.current.rotation.x = MathUtils.lerp(armR.current.rotation.x, -0.15, a.wave)
      armR.current.rotation.z = MathUtils.lerp(armR.current.rotation.z, 2.55 + Math.sin(t * 2) * 0.05, a.wave)
      foreR.current.rotation.x = MathUtils.lerp(foreR.current.rotation.x, -0.1, a.wave)
      foreR.current.rotation.z = MathUtils.lerp(foreR.current.rotation.z, Math.sin(t * 12) * 0.55, a.wave)
    }

    if (skirt.current) {
      skirt.current.rotation.x = Math.sin(a.phase + 0.6) * 0.07 * w - 1.25 * sitC
      skirt.current.scale.set(1 + 0.06 * w, 1, 1 + 0.06 * w - 0.28 * sitC)
    }
    const sway = Math.sin(a.phase * 2 - 0.9) * 0.28 * w + Math.sin(t * 1.3) * 0.04
    if (tailL.current) { tailL.current.rotation.z = -0.25 + sway * 0.7; tailL.current.rotation.x = Math.sin(a.phase * 2) * 0.12 * w }
    if (tailR.current) { tailR.current.rotation.z = 0.25 - sway * 0.7; tailR.current.rotation.x = Math.sin(a.phase * 2 + 0.5) * 0.12 * w }
    if (bun.current) bun.current.position.y = 0.36 + Math.sin(a.phase * 2) * 0.012 * w
    if (can.current) can.current.visible = a.work > 0.05
  })

  return <group ref={root} scale={CHAR_SCALE}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} renderOrder={1}>
      <circleGeometry args={[0.42, 24]} />
      <meshBasicMaterial map={shadowMap} transparent depthWrite={false} toneMapped={false} />
    </mesh>
    <group ref={body}>
      <group ref={torso} position={[0, 0.6, 0]}>
        <mesh castShadow material={m.top}><capsuleGeometry args={[0.16, 0.14, 8, 16]} /></mesh>
        <mesh position={[0, 0.2, 0.03]} rotation={[Math.PI / 2 - 0.2, 0, 0]} material={m.accent}><torusGeometry args={[0.1, 0.028, 8, 20]} /></mesh>
        {look.apron && <mesh position={[0, -0.04, 0.14]} castShadow material={m.bottom}><boxGeometry args={[0.24, 0.32, 0.04]} /></mesh>}
        {look.apron && <mesh position={[0, -0.08, 0.17]} material={m.accent}><boxGeometry args={[0.13, 0.08, 0.02]} /></mesh>}
        {look.satchel && <>
          <mesh position={[0, 0.02, 0]} rotation={[0, 0, 0.75]} material={m.shoe}><torusGeometry args={[0.185, 0.012, 6, 24, Math.PI * 1.1]} /></mesh>
          <mesh position={[-0.2, -0.12, 0.02]} castShadow material={m.shoe}><boxGeometry args={[0.1, 0.13, 0.09]} /></mesh>
        </>}
        {look.hairStyle === 'cap' && <mesh position={[0, 0.02, -0.17]} castShadow material={m.accent}><boxGeometry args={[0.24, 0.3, 0.12]} /></mesh>}
      </group>
      <mesh position={[0, 0.455, 0]} material={m.bottom} castShadow><cylinderGeometry args={[0.162, 0.168, 0.07, 20]} /></mesh>
      {look.dress && <group ref={skirt} position={[0, 0.47, 0]}>
        <mesh position={[0, -0.09, 0]} castShadow material={m.bottom}><cylinderGeometry args={[0.17, 0.3, 0.2, 24]} /></mesh>
        <mesh position={[0, -0.185, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.accent}><torusGeometry args={[0.3, 0.014, 6, 32]} /></mesh>
      </group>}

      <group ref={head} position={[0, 0.99, 0]}>
        <mesh castShadow material={m.skin} scale={[1, 0.94, 0.97]}><sphereGeometry args={[0.3, 32, 24]} /></mesh>
        {[-1, 1].map(sd => <mesh key={`ear${sd}`} position={[sd * 0.295, -0.03, 0]} scale={[0.5, 1, 0.8]} material={m.skin}><sphereGeometry args={[0.05, 10, 8]} /></mesh>)}
        <group ref={eyes} position={[0, -0.025, 0.27]}>
          {[-1, 1].map(sd => <group key={`eye${sd}`} position={[sd * 0.105, 0, -0.008]} rotation={[0, sd * 0.28, 0]}>
            <mesh scale={[0.82, 1.15, 0.45]} material={m.eye}><sphereGeometry args={[0.05, 14, 12]} /></mesh>
            <mesh position={[sd * -0.012, 0.024, 0.02]} material={m.white}><sphereGeometry args={[0.014, 8, 8]} /></mesh>
            <mesh position={[sd * 0.012, -0.018, 0.022]} material={m.white}><sphereGeometry args={[0.007, 6, 6]} /></mesh>
          </group>)}
        </group>
        {[-1, 1].map(sd => <mesh key={`brow${sd}`} position={[sd * 0.105, 0.065, 0.268]} rotation={[0, sd * 0.28, sd * -0.15 + Math.PI / 2]} material={m.hair}><capsuleGeometry args={[0.007, 0.05, 3, 6]} /></mesh>)}
        <mesh position={[0, -0.075, 0.3]} scale={[1, 0.8, 0.8]} material={m.skin}><sphereGeometry args={[0.014, 8, 6]} /></mesh>
        <mesh position={[0, -0.1, 0.287]} rotation={[0.25, 0, Math.PI]} material={m.mouth}><torusGeometry args={[0.026, 0.0065, 6, 14, Math.PI]} /></mesh>
        {[-1, 1].map(sd => <mesh key={`blush${sd}`} position={[sd * 0.18, -0.08, 0.2]} rotation={[0, sd * 0.75, 0]} scale={[1.3, 0.8, 0.3]} material={m.blush}><sphereGeometry args={[0.04, 10, 8]} /></mesh>)}

        <mesh position={[0, 0.0, -0.045]} scale={[1.06, 1, 1.02]} castShadow material={m.hair}><sphereGeometry args={[0.31, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62]} /></mesh>
        <mesh position={[0, -0.08, -0.12]} scale={[1.02, 0.95, 0.85]} castShadow material={m.hair}><sphereGeometry args={[0.3, 20, 14]} /></mesh>
        {look.hairStyle !== 'cap' && look.hairStyle !== 'straw' && [-0.2, -0.1, 0, 0.1, 0.2].map((x, i) => <mesh key={i} position={[x, 0.17 - Math.abs(x) * 0.28, 0.24 - Math.abs(x) * 0.55]} rotation={[0.9, x * -1.6, x * 2.4]} scale={[0.62, 1, 0.45]} castShadow material={m.hair}><capsuleGeometry args={[0.055, 0.1, 4, 8]} /></mesh>)}
        {[-1, 1].map(sd => <mesh key={`lock${sd}`} position={[sd * 0.27, -0.03, 0.08]} rotation={[0.1, 0, sd * -0.12]} scale={[0.7, 1, 0.7]} castShadow material={m.hair}><capsuleGeometry args={[0.04, 0.16, 4, 8]} /></mesh>)}

        {look.hairStyle === 'bun' && <group ref={bun} position={[0, 0.36, -0.06]}>
          <mesh castShadow material={m.hair}><sphereGeometry args={[0.115, 18, 14]} /></mesh>
          <mesh position={[0, -0.07, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.accent}><torusGeometry args={[0.1, 0.016, 6, 18]} /></mesh>
          {look.satchel && <mesh position={[0.1, 0.05, 0.05]} rotation={[0, 0.5, 0.6]} scale={[1, 0.4, 0.6]} material={m.leaf}><sphereGeometry args={[0.07, 10, 8]} /></mesh>}
        </group>}
        {look.hairStyle === 'short' && <mesh position={[0.02, 0.33, 0.06]} rotation={[0.3, 0, -0.5]} castShadow material={m.hair}><coneGeometry args={[0.035, 0.12, 6]} /></mesh>}
        {look.hairStyle === 'pigtails' && ([[-1, tailL], [1, tailR]] as const).map(([sd, ref]) => <group key={`tail${sd}`} ref={ref} position={[sd * 0.26, 0.1, -0.08]}>
          <mesh position={[sd * 0.02, 0, 0]} material={m.accent}><sphereGeometry args={[0.05, 10, 8]} /></mesh>
          <mesh position={[sd * 0.03, -0.13, 0]} castShadow material={m.hair} scale={[1, 1, 0.9]}><capsuleGeometry args={[0.07, 0.14, 6, 10]} /></mesh>
        </group>)}
        {look.hairStyle === 'cap' && <>
          <mesh position={[0, 0.03, 0]} castShadow material={m.cap} scale={[1.02, 1, 1.02]}><sphereGeometry args={[0.315, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.45]} /></mesh>
          <mesh position={[0, 0.115, 0.27]} rotation={[0.18, 0, 0]} castShadow material={m.cap}><boxGeometry args={[0.3, 0.025, 0.17]} /></mesh>
        </>}
        {look.hairStyle === 'straw' && <>
          <mesh position={[0, 0.2, 0]} castShadow material={m.straw}><cylinderGeometry args={[0.2, 0.24, 0.15, 20]} /></mesh>
          <mesh position={[0, 0.275, 0]} castShadow material={m.straw}><sphereGeometry args={[0.2, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.4]} /></mesh>
          <mesh position={[0, 0.115, 0]} castShadow receiveShadow material={m.straw}><cylinderGeometry args={[0.5, 0.52, 0.025, 28]} /></mesh>
          <mesh position={[0, 0.16, 0]} material={m.mouth}><cylinderGeometry args={[0.245, 0.245, 0.04, 20]} /></mesh>
        </>}
      </group>

      {([[-1, armL, foreL], [1, armR, foreR]] as const).map(([sd, arm, fore]) => <group key={`arm${sd}`} ref={arm} position={[sd * 0.2, 0.74, 0]}>
        <mesh position={[0, -0.075, 0]} castShadow material={m.top}><capsuleGeometry args={[0.056, 0.07, 6, 10]} /></mesh>
        <group ref={fore} position={[0, -0.14, 0]}>
          <mesh position={[0, -0.06, 0]} castShadow material={look.apron ? m.top : m.skin}><capsuleGeometry args={[0.047, 0.06, 6, 10]} /></mesh>
          <mesh position={[0, -0.15, 0.005]} castShadow material={m.skin}><sphereGeometry args={[0.056, 12, 10]} /></mesh>
        </group>
      </group>)}
      {look.hairStyle === 'straw' && <group ref={can} position={[-0.33, 0.43, 0.22]}>
        <mesh castShadow><cylinderGeometry args={[0.07, 0.08, 0.12, 12]} /><meshStandardMaterial color="#a8bac2" metalness={0.5} roughness={0.35} /></mesh>
        <mesh position={[0.1, 0.03, 0]} rotation={[0, 0, -0.9]}><cylinderGeometry args={[0.012, 0.018, 0.14, 6]} /><meshStandardMaterial color="#a8bac2" metalness={0.5} roughness={0.35} /></mesh>
      </group>}

      {([[-1, legL, shinL], [1, legR, shinR]] as const).map(([sd, leg, shin]) =>
        <group key={`leg${sd}`} ref={leg} position={[sd * 0.085, 0.42, 0]}>
          <mesh position={[0, -0.09, 0]} castShadow material={look.dress ? m.skin : m.bottom}><capsuleGeometry args={[0.06, 0.08, 6, 10]} /></mesh>
          <group ref={shin} position={[0, -0.19, 0]}>
            <mesh position={[0, -0.06, 0]} castShadow material={m.skin}><capsuleGeometry args={[0.051, 0.06, 6, 10]} /></mesh>
            <mesh position={[0, -0.135, 0.03]} scale={[1, 0.7, 1.4]} castShadow material={m.shoe}><sphereGeometry args={[0.062, 12, 10]} /></mesh>
            <mesh position={[0, -0.168, 0.03]} scale={[1, 0.3, 1.45]} material={m.sole}><sphereGeometry args={[0.063, 12, 8]} /></mesh>
          </group>
        </group>)}
    </group>
  </group>
}
