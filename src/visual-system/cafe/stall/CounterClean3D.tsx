import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { playSfx } from '../../../sfx'
import { createPovHandMaterials, createPovHandRigGeometries } from '../../povHand'
import { useLook } from './look'

export interface CounterMessSpec {
  id: string
  x: number
  z: number
  radius: number
  kind: 'matcha-puddle' | 'berry-splash' | 'milk-ring' | 'powder-dust' | 'honey-drip' | 'cup-ring' | 'tea-splash'
  color: string
  gloss: number
  rot: number
}

export const COUNTER_MESSES: readonly CounterMessSpec[] = [
  { id: 'matcha-left', x: -1.78, z: 0.24, radius: 0.34, kind: 'matcha-puddle', color: '#5f8b36', gloss: 0.92, rot: 0.4 },
  { id: 'berry-mid-l', x: -0.96, z: -0.34, radius: 0.30, kind: 'berry-splash', color: '#c8485a', gloss: 0.88, rot: 1.1 },
  { id: 'milk-center', x: -0.14, z: 0.38, radius: 0.36, kind: 'milk-ring', color: '#f6eedb', gloss: 0.85, rot: -0.3 },
  { id: 'powder-mid-r', x: 0.72, z: -0.22, radius: 0.32, kind: 'powder-dust', color: '#7ea844', gloss: 0.12, rot: 0.8 },
  { id: 'honey-right', x: 1.48, z: 0.36, radius: 0.30, kind: 'honey-drip', color: '#dfa02c', gloss: 0.98, rot: 2.1 },
  { id: 'ring-far-r', x: 1.94, z: -0.36, radius: 0.28, kind: 'cup-ring', color: '#6b4728', gloss: 0.78, rot: 0.1 },
  { id: 'tea-far-l', x: -1.52, z: -0.44, radius: 0.29, kind: 'tea-splash', color: '#a86934', gloss: 0.84, rot: 1.7 },
]

export interface CounterCleanProgress {
  cleaned: number
  total: number
  ratio: number
  done: boolean
}

const SUDS_COUNT = 26
const SPARKLE_COUNT = 16

/** Build an irregular organic puddle shape sitting flush on the counter wood. */
function createOrganicSpillGeometry(seed: number, lobes = 5): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  const steps = 40
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const r =
      1 +
      Math.sin(a * lobes + seed * 2.1) * 0.18 +
      Math.cos(a * (lobes - 2) - seed * 1.4) * 0.12 +
      Math.sin(a * (lobes + 3) + seed * 3.7) * 0.06
    const px = Math.cos(a) * r
    const py = Math.sin(a) * r
    if (i === 0) shape.moveTo(px, py)
    else shape.lineTo(px, py)
  }
  const geo = new THREE.ShapeGeometry(shape, 16)
  geo.rotateX(-Math.PI / 2)
  return geo
}

/** Four-point diamond sparkle star geometry for polished wood glints. */
function createSparkleGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape()
  const outer = 0.11
  const inner = 0.024
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i / 8) * Math.PI * 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  s.closePath()
  return new THREE.ShapeGeometry(s)
}

/**
 * In-world 3D counter cleaning directly on the real wooden café counter (`y = 0`).
 * Players wipe across real 3D spills using an anatomically sculpted POV hand & folded microfiber
 * cloth, generating foaming suds, golden sparkles, and a visibly gleaming polished wood finish.
 */
export function CounterCleanStation({
  active,
  wipeNextSignal = 0,
  onProgress,
  onComplete,
}: {
  active: boolean
  wipeNextSignal?: number
  onProgress?: (p: CounterCleanProgress) => void
  onComplete?: () => void
}) {
  const look = useLook()
  const isClay = look === 'clay'

  const handRig = useMemo(() => createPovHandRigGeometries(1, 'cloth', 1.35), [])
  const handMats = useMemo(() => createPovHandMaterials(isClay), [isClay])
  const spillGeos = useMemo(
    () => COUNTER_MESSES.map((_, i) => createOrganicSpillGeometry(i + 1.3, 4 + (i % 3))),
    [],
  )
  const sparkleGeo = useMemo(createSparkleGeometry, [])

  useEffect(() => {
    return () => {
      handRig.skin.dispose()
      handRig.sleeve.dispose()
      handRig.cuff.dispose()
      handRig.nails.dispose()
      handMats.skin.dispose()
      handMats.nail.dispose()
      handMats.sleeve.dispose()
      handMats.cuff.dispose()
      spillGeos.forEach(g => g.dispose())
      sparkleGeo.dispose()
    }
  }, [handRig, handMats, spillGeos, sparkleGeo])

  const handGroupRef = useRef<THREE.Group>(null)
  const clothRef = useRef<THREE.Group>(null)
  const messRefs = useRef<(THREE.Group | null)[]>([])
  const gleamRef = useRef<THREE.Mesh>(null)
  const sheenRef = useRef<THREE.Mesh>(null)
  const sudsRef = useRef<THREE.InstancedMesh>(null)
  const sparklesRef = useRef<THREE.Group>(null)

  const state = useRef({
    scrub: COUNTER_MESSES.map(() => 0),
    cleanedFlags: COUNTER_MESSES.map(() => false),
    targetX: 1.25,
    targetZ: 0.72,
    handX: 1.25,
    handZ: 0.72,
    velX: 0,
    velZ: 0,
    pressing: false,
    pointerInside: false,
    autoWipeIdx: -1,
    autoWipeT: 0,
    done: false,
    doneTime: 0,
    completedFired: false,
    lastSignal: 0,
    lastReportedCount: -1,
    suds: Array.from({ length: SUDS_COUNT }, () => ({
      x: 0, y: 0, z: 0, vy: 0, life: 0, maxLife: 0.55, size: 0.03,
    })),
    sudsCursor: 0,
    sudsCooldown: 0,
    sparkles: Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
      x: ((i % 8) - 3.5) * 0.62,
      y: 0.06,
      z: (Math.floor(i / 8) - 0.5) * 0.75,
      life: 0,
      maxLife: 0.85,
    })),
    sparkleCursor: 0,
  })

  // Reset spills whenever cleaning mode becomes active
  useEffect(() => {
    const s = state.current
    if (!active) return
    s.scrub = COUNTER_MESSES.map(() => 0)
    s.cleanedFlags = COUNTER_MESSES.map(() => false)
    s.targetX = 1.25
    s.targetZ = 0.72
    s.handX = 1.25
    s.handZ = 0.72
    s.velX = 0
    s.velZ = 0
    s.pressing = false
    s.pointerInside = false
    s.autoWipeIdx = -1
    s.done = false
    s.doneTime = 0
    s.completedFired = false
    s.lastReportedCount = 0
    s.suds.forEach(p => { p.life = 0 })
    s.sparkles.forEach(sp => { sp.life = 0 })
    onProgress?.({ cleaned: 0, total: COUNTER_MESSES.length, ratio: 0, done: false })
  }, [active, onProgress])

  // Keyboard accessibility: pressing Space triggers a smooth 3D hand sweep onto the next dirty spill
  useEffect(() => {
    const s = state.current
    if (!active || wipeNextSignal === s.lastSignal) return
    s.lastSignal = wipeNextSignal
    const nextIdx = s.cleanedFlags.findIndex(c => !c)
    if (nextIdx >= 0) {
      s.autoWipeIdx = nextIdx
      s.autoWipeT = 0
    }
  }, [active, wipeNextSignal])

  const dummy = useMemo(() => new THREE.Object3D(), [])

  const spawnSuds = (x: number, z: number, count: number) => {
    const s = state.current
    for (let k = 0; k < count; k++) {
      const p = s.suds[s.sudsCursor % SUDS_COUNT]
      s.sudsCursor += 1
      p.x = x + (Math.random() - 0.5) * 0.28
      p.y = 0.018 + Math.random() * 0.025
      p.z = z + (Math.random() - 0.5) * 0.24
      p.vy = 0.16 + Math.random() * 0.26
      p.maxLife = 0.42 + Math.random() * 0.32
      p.life = p.maxLife
      p.size = 0.018 + Math.random() * 0.022
    }
  }

  const spawnSparkles = (x: number, z: number, count: number) => {
    const s = state.current
    for (let k = 0; k < count; k++) {
      const sp = s.sparkles[s.sparkleCursor % SPARKLE_COUNT]
      s.sparkleCursor += 1
      sp.x = x + (Math.random() - 0.5) * 0.46
      sp.y = 0.05 + Math.random() * 0.14
      sp.z = z + (Math.random() - 0.5) * 0.42
      sp.maxLife = 0.72 + Math.random() * 0.35
      sp.life = sp.maxLife
    }
  }

  const handleCounterPointer = (e: ThreeEvent<PointerEvent>, pressed: boolean) => {
    if (!active) return
    e.stopPropagation()
    const s = state.current
    s.pointerInside = true
    s.autoWipeIdx = -1
    if (pressed) s.pressing = true
    s.targetX = THREE.MathUtils.clamp(e.point.x, -2.45, 2.45)
    s.targetZ = THREE.MathUtils.clamp(e.point.z, -0.78, 0.92)
  }

  useFrame(({ clock, camera }, rawDt) => {
    if (!active) return
    const dt = Math.min(rawDt, 0.05)
    const t = clock.elapsedTime
    const s = state.current

    // Automated smooth scrub arc for keyboard Space accessibility
    if (s.autoWipeIdx >= 0) {
      const mess = COUNTER_MESSES[s.autoWipeIdx]
      s.autoWipeT += dt
      const p = Math.min(1, s.autoWipeT / 0.48)
      const wobble = Math.sin(p * Math.PI * 3) * 0.18
      s.targetX = mess.x + wobble
      s.targetZ = mess.z + Math.cos(p * Math.PI * 3) * 0.1
      s.pressing = true
      if (p >= 1) {
        s.autoWipeIdx = -1
        s.pressing = false
      }
    }

    // Smoothly track pointer across the wooden counter surface
    const prevX = s.handX
    const prevZ = s.handZ
    const follow = 1 - Math.exp(-22 * dt)
    s.handX = THREE.MathUtils.lerp(s.handX, s.targetX, follow)
    s.handZ = THREE.MathUtils.lerp(s.handZ, s.targetZ, follow)
    const vx = (s.handX - prevX) / Math.max(dt, 0.004)
    const vz = (s.handZ - prevZ) / Math.max(dt, 0.004)
    s.velX = THREE.MathUtils.lerp(s.velX, vx, 1 - Math.exp(-14 * dt))
    s.velZ = THREE.MathUtils.lerp(s.velZ, vz, 1 - Math.exp(-14 * dt))
    const speed = Math.hypot(s.velX, s.velZ)

    // Position the sculpted 3D hand + folded microfiber cloth right on the wooden counter!
    if (handGroupRef.current) {
      const idleHover = !s.pointerInside && s.autoWipeIdx < 0
      const pressDip = s.pressing || speed > 0.35 ? 0.012 : 0
      const idleBob = idleHover ? Math.sin(t * 2.4) * 0.018 : 0
      handGroupRef.current.position.set(
        s.handX + 0.04,
        0.092 - pressDip + idleBob,
        s.handZ + 0.16,
      )
      // Organic scrubbing wrist roll & subtle pitch into the wood as you wipe
      const roll = THREE.MathUtils.clamp(-s.velX * 0.045, -0.22, 0.22)
      const yaw = -0.14 + THREE.MathUtils.clamp(s.velX * 0.032, -0.18, 0.18)
      const pitch = 0.08 + THREE.MathUtils.clamp(s.velZ * 0.025, -0.12, 0.14)
      handGroupRef.current.rotation.set(pitch, yaw, roll)
    }

    if (clothRef.current) {
      // Microfiber cloth gently squishes & shifts slightly under scrubbing friction
      const squish = s.pressing || speed > 0.5 ? 0.86 : 1
      clothRef.current.scale.set(1.0 + (1 - squish) * 0.25, squish, 1.0 + (1 - squish) * 0.2)
    }

    // Scrub nearby spills whenever the cloth sweeps over them
    let cleanedCount = 0
    let totalProgress = 0
    const activelyWiping = speed > 0.18 || s.pressing || s.autoWipeIdx >= 0

    COUNTER_MESSES.forEach((mess, idx) => {
      const dist = Math.hypot(s.handX - mess.x, s.handZ - mess.z)
      if (!s.cleanedFlags[idx] && activelyWiping && dist < mess.radius + 0.34) {
        const proximity = 1 - dist / (mess.radius + 0.34)
        const rate = (2.1 + Math.min(3.5, speed * 0.9)) * (0.45 + proximity * 0.75)
        s.scrub[idx] = Math.min(1, s.scrub[idx] + rate * dt)
        s.sudsCooldown -= dt
        if (s.sudsCooldown <= 0) {
          s.sudsCooldown = 0.055
          spawnSuds(s.handX, s.handZ, 2)
        }
        if (s.scrub[idx] >= 1) {
          s.cleanedFlags[idx] = true
          spawnSparkles(mess.x, mess.z, 4)
          spawnSuds(mess.x, mess.z, 5)
          playSfx('addToCart')
        }
      }

      if (s.cleanedFlags[idx]) cleanedCount += 1
      totalProgress += s.scrub[idx]

      const group = messRefs.current[idx]
      if (group) {
        const remain = Math.max(0, 1 - s.scrub[idx])
        group.visible = remain > 0.015
        const scale = 0.22 + remain * 0.78
        group.scale.set(scale, 1, scale)
        group.traverse(obj => {
          if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshPhysicalMaterial) {
            obj.material.opacity = remain * 0.92
          }
        })
      }
    })

    // Emit gentle soap suds even while polishing clean counter wood
    if (speed > 1.35) {
      s.sudsCooldown -= dt
      if (s.sudsCooldown <= 0) {
        s.sudsCooldown = 0.075
        spawnSuds(s.handX, s.handZ, 1)
      }
    }

    const ratio = totalProgress / COUNTER_MESSES.length
    if (cleanedCount !== s.lastReportedCount) {
      s.lastReportedCount = cleanedCount
      const nowDone = cleanedCount === COUNTER_MESSES.length
      onProgress?.({ cleaned: cleanedCount, total: COUNTER_MESSES.length, ratio, done: nowDone })
      if (nowDone && !s.done) {
        s.done = true
        s.doneTime = 0
        playSfx('levelUp')
        // Celebratory sparkle sweep across the newly polished wooden counter!
        for (let i = 0; i < SPARKLE_COUNT; i++) {
          const sp = s.sparkles[i]
          sp.x = -2.2 + (i / (SPARKLE_COUNT - 1)) * 4.4
          sp.y = 0.08 + (i % 3) * 0.08
          sp.z = ((i % 4) - 1.5) * 0.42
          sp.maxLife = 0.95
          sp.life = 0.95
        }
      }
    }

    // Gleaming polished clearcoat sheen grows brighter as the counter gets cleaned!
    if (sheenRef.current) {
      const mat = sheenRef.current.material as THREE.MeshPhysicalMaterial
      mat.opacity = 0.03 + ratio * 0.19
      mat.roughness = THREE.MathUtils.lerp(0.32, 0.04, ratio)
    }

    // Celebratory golden specular shine wave sweeping across the real counter wood
    if (gleamRef.current) {
      if (s.done) {
        s.doneTime += dt
        const wave = Math.min(1, s.doneTime / 0.85)
        gleamRef.current.visible = wave < 1
        gleamRef.current.position.x = THREE.MathUtils.lerp(-3.2, 3.2, wave)
        ;(gleamRef.current.material as THREE.MeshBasicMaterial).opacity = Math.sin(wave * Math.PI) * 0.52
        if (s.doneTime >= 0.95 && !s.completedFired) {
          s.completedFired = true
          onComplete?.()
        }
      } else {
        gleamRef.current.visible = false
      }
    }

    // Animate rising pearlescent soap suds
    if (sudsRef.current) {
      for (let i = 0; i < SUDS_COUNT; i++) {
        const p = s.suds[i]
        if (p.life > 0) {
          p.life -= dt
          p.y += p.vy * dt
          const frac = Math.max(0, p.life / p.maxLife)
          const pop = Math.sin(frac * Math.PI)
          dummy.position.set(p.x, p.y, p.z)
          dummy.scale.setScalar(p.size * pop)
        } else {
          dummy.scale.setScalar(0)
        }
        dummy.updateMatrix()
        sudsRef.current.setMatrixAt(i, dummy.matrix)
      }
      sudsRef.current.instanceMatrix.needsUpdate = true
    }

    // Animate gleaming 4-point golden counter sparkles (billboarded toward camera)
    if (sparklesRef.current) {
      sparklesRef.current.children.forEach((child, i) => {
        const sp = s.sparkles[i]
        if (sp.life > 0) {
          sp.life -= dt
          sp.y += 0.16 * dt
          const frac = Math.max(0, sp.life / sp.maxLife)
          const twinkle = Math.sin(frac * Math.PI)
          child.visible = true
          child.position.set(sp.x, sp.y, sp.z)
          child.quaternion.copy(camera.quaternion)
          child.rotateZ(t * 2.4 + i)
          child.scale.setScalar(0.35 + twinkle * 1.15)
        } else {
          child.visible = false
        }
      })
    }
  })

  if (!active) return null

  return (
    <group>
      {/* Full-counter invisible raycast scrubbing plane right over the wooden counter */}
      <mesh
        position={[0, 0.03, 0.08]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerDown={e => handleCounterPointer(e, true)}
        onPointerMove={e => handleCounterPointer(e, e.buttons > 0)}
        onPointerUp={() => { state.current.pressing = false }}
        onPointerLeave={() => {
          state.current.pressing = false
          state.current.pointerInside = false
        }}
      >
        <planeGeometry args={[6.4, 2.5]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Progressive glossy polished wood sheen overlay across the real counter surface */}
      <mesh ref={sheenRef} position={[0, 0.003, 0.02]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[5.4, 2.15]} />
        <meshPhysicalMaterial
          color="#fffaf0"
          transparent
          opacity={0.04}
          roughness={0.28}
          metalness={0.05}
          clearcoat={1}
          clearcoatRoughness={0.04}
          depthWrite={false}
        />
      </mesh>

      {/* Celebratory shine sweep gliding across the polished wood upon completion */}
      <mesh ref={gleamRef} position={[-3.2, 0.008, 0.02]} rotation={[-Math.PI / 2, 0, -0.22]} visible={false} renderOrder={4}>
        <planeGeometry args={[1.05, 2.35]} />
        <meshBasicMaterial color="#fff8da" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>

      {/* 7 layered 3D spills & cup rings resting right on the real wooden counter */}
      {COUNTER_MESSES.map((mess, i) => (
        <group
          key={mess.id}
          ref={el => { messRefs.current[i] = el }}
          position={[mess.x, 0.005, mess.z]}
          rotation={[0, mess.rot, 0]}
        >
          {mess.kind === 'cup-ring' ? (
            <>
              <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
                <ringGeometry args={[mess.radius * 0.7, mess.radius, 36]} />
                <meshPhysicalMaterial
                  color={mess.color}
                  transparent
                  opacity={0.86}
                  roughness={0.14}
                  clearcoat={mess.gloss}
                  clearcoatRoughness={0.08}
                  depthWrite={false}
                />
              </mesh>
              <mesh position={[mess.radius * 0.72, 0.001, 0.08]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
                <circleGeometry args={[0.045, 16]} />
                <meshPhysicalMaterial
                  color={mess.color}
                  transparent
                  opacity={0.82}
                  roughness={0.14}
                  clearcoat={mess.gloss}
                  depthWrite={false}
                />
              </mesh>
            </>
          ) : (
            <>
              <mesh geometry={spillGeos[i]} scale={[mess.radius, 1, mess.radius * 0.84]} renderOrder={2}>
                <meshPhysicalMaterial
                  color={mess.color}
                  transparent
                  opacity={mess.kind === 'powder-dust' ? 0.76 : 0.88}
                  roughness={mess.kind === 'powder-dust' ? 0.92 : 0.1}
                  clearcoat={mess.gloss}
                  clearcoatRoughness={0.06}
                  depthWrite={false}
                />
              </mesh>
              {/* Small satellite splash droplets around each puddle */}
              {[0, 1, 2].map(d => {
                const a = d * 2.1 + i
                const r = mess.radius * (1.12 + d * 0.14)
                return (
                  <mesh
                    key={d}
                    position={[Math.cos(a) * r, 0.001, Math.sin(a) * r * 0.8]}
                    rotation={[-Math.PI / 2, 0, 0]}
                    renderOrder={2}
                  >
                    <circleGeometry args={[0.036 + (d % 2) * 0.018, 14]} />
                    <meshPhysicalMaterial
                      color={mess.color}
                      transparent
                      opacity={0.82}
                      roughness={mess.kind === 'powder-dust' ? 0.92 : 0.12}
                      clearcoat={mess.gloss}
                      depthWrite={false}
                    />
                  </mesh>
                )
              })}
            </>
          )}
        </group>
      ))}

      {/* Anatomically sculpted 3D POV hand & forearm gripping a folded sage-and-cream microfiber cloth */}
      <group ref={handGroupRef} position={[1.29, 0.092, 0.88]} scale={2.15}>
        <mesh geometry={handRig.sleeve} material={handMats.sleeve} castShadow />
        <mesh geometry={handRig.cuff} material={handMats.cuff} castShadow />
        <mesh geometry={handRig.skin} material={handMats.skin} castShadow />
        <mesh geometry={handRig.nails} material={handMats.nail} />

        {/* Cushioned folded microfiber polishing cloth tucked snugly beneath the palm & fingers */}
        <group ref={clothRef} position={[-0.015, -0.044, -0.075]} rotation={[0, -0.18, 0]}>
          <RoundedBox args={[0.24, 0.036, 0.22]} radius={0.016} smoothness={4} castShadow receiveShadow>
            <meshStandardMaterial color={isClay ? '#d4d4d4' : '#9ed0a8'} roughness={0.88} />
          </RoundedBox>
          {/* Upper folded corner & cream stitched hem for cozy tactile depth */}
          <RoundedBox
            args={[0.21, 0.022, 0.19]}
            radius={0.01}
            smoothness={3}
            position={[0.01, 0.016, 0.008]}
            rotation={[0, 0.12, 0]}
            castShadow
          >
            <meshStandardMaterial color={isClay ? '#c2c2c2' : '#c6e8c8'} roughness={0.86} />
          </RoundedBox>
          <mesh position={[0, -0.016, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.105, 0.005, 6, 24]} />
            <meshStandardMaterial color={isClay ? '#b5b5b5' : '#fff5d8'} roughness={0.8} />
          </mesh>
        </group>
      </group>

      {/* Rising pearlescent soap suds */}
      <instancedMesh ref={sudsRef} args={[undefined, undefined, SUDS_COUNT]} frustumCulled={false} renderOrder={3}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshPhysicalMaterial
          color="#ffffff"
          transparent
          opacity={0.78}
          roughness={0.08}
          clearcoat={1}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Gleaming 4-point golden polish sparkles */}
      <group ref={sparklesRef}>
        {Array.from({ length: SPARKLE_COUNT }, (_, i) => (
          <mesh key={i} geometry={sparkleGeo} visible={false} renderOrder={5}>
            <meshBasicMaterial color={i % 2 === 0 ? '#fffbe0' : '#ffd85c'} transparent opacity={0.95} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
