import { Environment, Html, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Bloom, DepthOfField, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { isMobileViewport } from '../../mobilePerf'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type RefObject } from 'react'
import * as THREE from 'three'
import type { Movement } from '../../Hud'
import { exposeDev } from '../../game/devHooks'
import { useConversationStore } from '../../game/conversation/conversationStore'
import { lerpAngle } from '../characters/character-animations'
import { GUEST_PROFILES } from '../characters/character-profiles'
import { CharacterLookContext } from '../characters/character-look'
import { playerAnimationFor } from '../conversation/choreography'
import { ConversationCamera, type ConversationFocus } from '../conversation/ConversationCamera'
import { clampedBubblePosition, NPCSpeechBubble } from '../conversation/NPCSpeechBubble'
import { MatchaOwnerCharacter, type PlayableOwnerState } from './MatchaOwnerCharacter'
import { choreographyInput, choreographyKey, ParkVisitors, useChoreographyClock, type ParkVisitorsApi, type WaveTargetInfo } from './ParkVisitors'
import {
  ArchedBridge,
  DistantHorizonHills,
  FlowerCluster,
  GrassTuft,
  GrocerBuilding,
  MatchaCartSlot,
  MossBush,
  OrganicBoulder,
  ParkBench,
  ParkLampPost,
  PortalRing,
  RaisedGardenBed,
  StarterMatchaCart,
  StylizedTree,
  type MatchaCartSlotProps,
} from './park-architecture'
import {
  buildTerrainPathRibbon,
  createRollingParkTerrainGeometry,
  deliveryDestinationFor,
  GARDEN_SITE, GROCER_SITE, MARKET_CENTER, MARKET_STALLS, MILL_SITE, SWING_SITE, SWING_YAW,
  getBridgeLayout,
  sampleParkTerrainY,
  type DeliveryDestId,
  type MarketStall,
} from './park-geometry'
import { ForecourtDecor } from '../cafe/decor/decor'
import { LookContext as StallLookContext } from '../cafe/stall/look'
import { CAFE_GROUND_Y, CAFE_IN_PARK, PARK_SCALE, PARK_YAW, STALL_GROUND } from '../cafe/stall/world'
import { ParkAdBoard3D } from '../ads/ParkAdBoard3D'
import { Riverside } from './Riverside'
import { HillTrain } from './HillTrain'
import { useGameStore } from '../../game/gameStore'
import { marketOpen } from '../../game/riverside'
import { getGrassTexture, getPathTexture, ParkLanternLightsContext, ParkLookContext, ParkMat, useParkLook, type ParkLook } from './park-look'
import {
  BENCH_INTERACT_RADIUS,
  BIKE_INTERACT_RADIUS,
  computeParkContext,
  createInitialPlayerSim,
  findParkPath,
  isParkPointBlocked,
  isParkPointWalkable,
  isPointOnBridge,
  mountOrDismountBike,
  PARK_BENCHES,
  PARK_PORTALS,
  stepPlayerSim,
  type ParkContextInfo,
  type ParkPlayerSim,
} from './park-sim'
import type { ParkTimeState } from './park-time'
import { ParkWater } from './park-water'

// ── Dynamic 24-Hour Sky Dome Shader ──────────────────────────────────────────

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uBottomColor;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform float uDaylight;
  uniform float uNightFactor;
  uniform float uClay;
  varying vec3 vWorldDir;

  float sq(float x) { return x * x; }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;
    vec3 col = h >= 0.0
      ? mix(uHorizonColor, uTopColor, smoothstep(0.0, 0.62, h))
      : mix(uHorizonColor, uBottomColor, smoothstep(0.0, -0.35, h));

    // Warm sun halo & disc when above horizon
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunGlow = sq(sq(sunDot)) * 0.45 * uDaylight;
    float sunDisc = smoothstep(0.9965, 0.9992, sunDot) * 1.4 * uDaylight;
    col += vec3(1.0, 0.88, 0.66) * (sunGlow + sunDisc);

    // Cool silver moon halo & disc at night
    float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
    float moonGlow = sq(sq(sq(moonDot))) * 0.35 * uNightFactor;
    float moonDisc = smoothstep(0.9975, 0.9994, moonDot) * 1.2 * uNightFactor;
    col += vec3(0.84, 0.90, 1.0) * (moonGlow + moonDisc);

    if (uClay > 0.5) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = vec3(lum * 0.55 + 0.08);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

function ParkSkyDome({ timeState }: { timeState: ParkTimeState }) {
  const look = useParkLook()
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const starsRef = useRef<THREE.Points>(null)
  const cloudsRef = useRef<THREE.Group>(null)

  const uniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color('#4a9be8') },
      uHorizonColor: { value: new THREE.Color('#c9ecff') },
      uBottomColor: { value: new THREE.Color('#eaf6eb') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4) },
      uMoonDir: { value: new THREE.Vector3(-0.4, 0.6, -0.5) },
      uDaylight: { value: 1 },
      uNightFactor: { value: 0 },
      uClay: { value: 0 },
    }),
    [],
  )

  const starGeom = useMemo(() => {
    const count = 240
    const positions = new Float32Array(count * 3)
    let seed = 9182
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2
      const phi = rand() * Math.PI * 0.42
      const r = 82
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r
      positions[i * 3 + 1] = Math.cos(phi) * r
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return g
  }, [])

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTopColor.value.copy(timeState.skyTop)
      matRef.current.uniforms.uHorizonColor.value.copy(timeState.skyHorizon)
      matRef.current.uniforms.uBottomColor.value.copy(timeState.skyBottom)
      matRef.current.uniforms.uSunDir.value.set(...timeState.sunPos).normalize()
      matRef.current.uniforms.uMoonDir.value.set(...timeState.moonPos).normalize()
      matRef.current.uniforms.uDaylight.value = timeState.daylight
      matRef.current.uniforms.uNightFactor.value = timeState.nightFactor
      matRef.current.uniforms.uClay.value = look === 'clay' ? 1 : 0
    }
    if (starsRef.current) {
      starsRef.current.rotation.y = clock.elapsedTime * 0.008
    }
    if (cloudsRef.current) {
      cloudsRef.current.children.forEach((cloud, i) => {
        const base = -34 + ((i * 15 + clock.elapsedTime * (0.22 + i * 0.04)) % 68)
        cloud.position.x = base
      })
    }
  })

  return (
    <group>
      <mesh>
        <sphereGeometry args={[98, 32, 24]} />
        <shaderMaterial ref={matRef} vertexShader={SKY_VERT} fragmentShader={SKY_FRAG} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} />
      </mesh>

      {/* Twinkling starfield at dusk & night */}
      {timeState.nightFactor > 0.08 && (
        <points ref={starsRef} geometry={starGeom}>
          <pointsMaterial color="#fff8e8" size={0.42} transparent opacity={timeState.nightFactor * 0.9} sizeAttenuation depthWrite={false} />
        </points>
      )}

      {/* Soft drifting stylized clouds (visible in both Colour and Clay daytime!) */}
      <group ref={cloudsRef} visible={timeState.daylight > 0.15}>
        {[
          [-24, 17.5, -48, 2.0],
          [0, 19.2, -52, 2.3],
          [22, 16.8, -46, 1.9],
          [-10, 18.2, -56, 2.1],
        ].map(([x, y, z, s], idx) => (
          <group key={idx} position={[x, y, z]} scale={s}>
            <mesh position={[0, 0, 0]}><sphereGeometry args={[1.05, 18, 14]} /><meshStandardMaterial color={look === 'clay' ? '#e6e6e6' : '#fffaf2'} roughness={0.95} transparent opacity={0.86 * timeState.daylight} /></mesh>
            <mesh position={[-0.95, -0.15, 0.1]}><sphereGeometry args={[0.78, 16, 12]} /><meshStandardMaterial color={look === 'clay' ? '#e6e6e6' : '#fffaf2'} roughness={0.95} transparent opacity={0.86 * timeState.daylight} /></mesh>
            <mesh position={[0.92, -0.18, -0.05]}><sphereGeometry args={[0.82, 16, 12]} /><meshStandardMaterial color={look === 'clay' ? '#e6e6e6' : '#fffaf2'} roughness={0.95} transparent opacity={0.86 * timeState.daylight} /></mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

// ── Ambient Life: Fireflies (Night) & Fluttering Butterflies (Day) ───────────

function ParkAmbientLife({ timeState }: { timeState: ParkTimeState }) {
  const look = useParkLook()
  const firefliesRef = useRef<THREE.Group>(null)
  const butterfliesRef = useRef<THREE.Group>(null)

  const fireflySeeds = useMemo(
    () =>
      Array.from({ length: 18 }).map((_, i) => ({
        x: -6 + ((i * 3.7) % 13),
        y: 0.55 + ((i * 0.43) % 1.4),
        z: -3.5 + ((i * 2.9) % 8.5),
        speed: 0.7 + (i % 5) * 0.22,
        phase: i * 1.37,
      })),
    [],
  )

  const butterflySeeds = useMemo(
    () =>
      Array.from({ length: 6 }).map((_, i) => ({
        cx: -4.5 + i * 2.1,
        cz: -1.5 + (i % 3) * 2.2,
        r: 0.9 + (i % 3) * 0.45,
        y: 0.85 + (i % 2) * 0.45,
        speed: 0.65 + (i % 3) * 0.2,
        phase: i * 1.9,
        color: i % 2 === 0 ? '#ffe484' : '#ffd1e3',
      })),
    [],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (firefliesRef.current) {
      firefliesRef.current.children.forEach((child, i) => {
        const s = fireflySeeds[i]
        child.position.set(
          s.x + Math.sin(t * s.speed + s.phase) * 0.75,
          s.y + Math.sin(t * s.speed * 1.6 + s.phase) * 0.28,
          s.z + Math.cos(t * s.speed * 0.9 + s.phase) * 0.75,
        )
        const pulse = 0.55 + 0.45 * Math.sin(t * 3.8 + s.phase)
        child.scale.setScalar(pulse * Math.max(0.01, timeState.nightFactor))
      })
    }
    if (butterfliesRef.current) {
      butterfliesRef.current.children.forEach((child, i) => {
        const s = butterflySeeds[i]
        const a = t * s.speed + s.phase
        child.position.set(
          s.cx + Math.cos(a) * s.r,
          s.y + Math.sin(t * 3.4 + s.phase) * 0.18,
          s.cz + Math.sin(a) * s.r,
        )
        child.rotation.y = -a
        const wingFlap = Math.abs(Math.sin(t * 14 + s.phase)) * 0.7 + 0.3
        child.scale.set(1, wingFlap, 1)
      })
    }
  })

  return (
    <group>
      {/* Glowing fireflies drifting over meadows & river at dusk/night */}
      <group ref={firefliesRef} visible={timeState.nightFactor > 0.08}>
        {fireflySeeds.map((_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.055, 8, 6]} />
            <meshStandardMaterial
              color="#fff6b3"
              emissive="#ffe066"
              emissiveIntensity={3.2}
              roughness={0.2}
            />
          </mesh>
        ))}
      </group>

      {/* Fluttering daytime butterflies */}
      <group ref={butterfliesRef} visible={look === 'colour' && timeState.daylight > 0.25}>
        {butterflySeeds.map((s, i) => (
          <group key={i}>
            <mesh position={[0.05, 0, 0]} rotation={[0, 0, 0.3]}>
              <circleGeometry args={[0.065, 8]} />
              <meshStandardMaterial color={s.color} side={THREE.DoubleSide} roughness={0.6} />
            </mesh>
            <mesh position={[-0.05, 0, 0]} rotation={[0, 0, -0.3]}>
              <circleGeometry args={[0.065, 8]} />
              <meshStandardMaterial color={s.color} side={THREE.DoubleSide} roughness={0.6} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

// ── Playable Character Controller & Click-to-Walk Ripple ────────────────────

export interface DeliveryTelemetry {
  dist: number
  relativeAngleDeg: number
  destName: string
  customer: string
  readyToDeliver: boolean
}

export interface ParkSceneControls {
  toggleBike: () => boolean
  setBike: (riding: boolean, force?: boolean) => boolean
  walkToBike: () => void
  isRiding: () => boolean
  /** Waves; if someone is close enough, starts a conversation and returns their name */
  wave: () => string | null
  interact: () => ParkContextInfo
  toggleSit: () => void
}

/** Shows both the crisp click ripple and soft golden destination beacon + breadcrumbs along the A* route. */
function ClickRipple({
  clickRef,
  simRef,
}: {
  clickRef: RefObject<{ x: number; y: number; z: number; time: number } | null>
  simRef: RefObject<ParkPlayerSim>
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const beaconRef = useRef<THREE.Mesh>(null)
  const dotsRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const mesh = ringRef.current
    const click = clickRef.current
    if (mesh) {
      if (!click || t - click.time > 0.75) {
        mesh.visible = false
      } else {
        const p = (t - click.time) / 0.75
        mesh.visible = true
        mesh.position.set(click.x, click.y + 0.08, click.z)
        mesh.scale.setScalar(0.35 + p * 1.15)
        ;(mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85
      }
    }

    const sim = simRef.current
    const path = sim?.clickPath
    const goal = path && path.length > 0 ? path[path.length - 1] : null
    if (beaconRef.current) {
      if (!goal) {
        beaconRef.current.visible = false
      } else {
        beaconRef.current.visible = true
        const gy = isPointOnBridge(goal.x, goal.z).y
        beaconRef.current.position.set(goal.x, gy + 0.07, goal.z)
        const pulse = 0.85 + Math.sin(t * 5.2) * 0.18
        beaconRef.current.scale.setScalar(pulse)
      }
    }

    if (dotsRef.current) {
      const dots = dotsRef.current.children
      if (!sim || !path || path.length === 0) {
        for (const d of dots) d.visible = false
      } else {
        const poly = [{ x: sim.x, z: sim.z }, ...path]
        const segLengths: number[] = []
        let totalLen = 0
        for (let i = 0; i < poly.length - 1; i++) {
          const l = Math.hypot(poly[i + 1].x - poly[i].x, poly[i + 1].z - poly[i].z)
          segLengths.push(l)
          totalLen += l
        }
        const count = Math.min(dots.length, Math.max(0, Math.floor(totalLen / 1.35)))
        for (let i = 0; i < dots.length; i++) {
          const dot = dots[i]
          if (i >= count) {
            dot.visible = false
            continue
          }
          const targetDist = ((i + 0.7) / (count + 0.4)) * totalLen
          let acc = 0
          let px = sim.x
          let pz = sim.z
          for (let s = 0; s < segLengths.length; s++) {
            if (acc + segLengths[s] >= targetDist && segLengths[s] > 0.001) {
              const frac = (targetDist - acc) / segLengths[s]
              px = poly[s].x + (poly[s + 1].x - poly[s].x) * frac
              pz = poly[s].z + (poly[s + 1].z - poly[s].z) * frac
              break
            }
            acc += segLengths[s]
          }
          dot.visible = true
          dot.position.set(px, isPointOnBridge(px, pz).y + 0.08, pz)
          dot.scale.setScalar(0.85 + Math.sin(t * 4.5 - i * 0.6) * 0.2)
        }
      }
    }
  })

  return (
    <group>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.32, 0.44, 28]} />
        <meshBasicMaterial color="#ffe488" transparent opacity={0.8} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={beaconRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.24, 0.36, 24]} />
        <meshBasicMaterial color="#ffd55a" transparent opacity={0.78} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={dotsRef}>
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
            <circleGeometry args={[0.11, 14]} />
            <meshBasicMaterial color="#ffe89c" transparent opacity={0.62} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** 3D golden guidance arrow floating ahead of the cyclist, routing naturally across the bridge to the delivery customer. */
function DeliveryGuideArrow({
  active,
  simRef,
  destId,
  customer,
  onTelemetry,
}: {
  active: boolean
  simRef: RefObject<ParkPlayerSim>
  destId?: DeliveryDestId
  customer: string
  onTelemetry?: (t: DeliveryTelemetry | null) => void
}) {
  const arrowRef = useRef<THREE.Group>(null)
  const routeRef = useRef<{ x: number; z: number }[]>([])
  const lastPlanAt = useRef(-10)
  const lastEmitAt = useRef(-10)
  const smoothYaw = useRef(0)

  const arrowGeom = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0.52)
    shape.lineTo(0.34, -0.14)
    shape.lineTo(0.14, -0.06)
    shape.lineTo(0.14, -0.44)
    shape.lineTo(-0.14, -0.44)
    shape.lineTo(-0.14, -0.06)
    shape.lineTo(-0.34, -0.14)
    shape.closePath()
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.025,
      bevelSegments: 2,
    })
    g.center()
    g.rotateX(Math.PI / 2)
    return g
  }, [])

  useEffect(() => {
    if (!active) onTelemetry?.(null)
  }, [active, onTelemetry])

  useFrame(({ clock }, dt) => {
    const group = arrowRef.current
    const sim = simRef.current
    if (!active || !sim || !group) {
      if (group) group.visible = false
      return
    }
    const dest = deliveryDestinationFor(destId)
    const t = clock.elapsedTime
    const dist = Math.hypot(dest.x - sim.x, dest.z - sim.z)

    // Recompute river-aware A* guidance ~4x/sec so the arrow always points cleanly toward the bridge when needed
    if (t - lastPlanAt.current > 0.25) {
      lastPlanAt.current = t
      routeRef.current = findParkPath({ x: sim.x, z: sim.z }, { x: dest.x, z: dest.z })
    }

    // Pick a waypoint at least ~1.4m ahead along the route so the arrow turns smoothly into corners
    let aim = { x: dest.x, z: dest.z }
    for (const wp of routeRef.current) {
      if (Math.hypot(wp.x - sim.x, wp.z - sim.z) > 1.35) {
        aim = wp
        break
      }
    }
    const targetYaw = Math.atan2(aim.x - sim.x, aim.z - sim.z)
    smoothYaw.current = lerpAngle(smoothYaw.current, targetYaw, 1 - Math.exp(-Math.min(dt, 0.05) * 9))

    const ready = dist <= 3.3
    group.visible = !ready
    if (!ready) {
      // Hover slightly ahead of the cyclist's forward arc so it's unmistakable in third-person chase view
      const aheadDist = sim.riding ? 1.55 : 1.15
      const bob = Math.sin(t * 4.4) * 0.1
      group.position.set(
        sim.x + Math.sin(smoothYaw.current) * aheadDist,
        sim.y + (sim.riding ? 1.72 : 2.15) + bob,
        sim.z + Math.cos(smoothYaw.current) * aheadDist,
      )
      group.rotation.set(0, smoothYaw.current, 0)
    }

    if (onTelemetry && t - lastEmitAt.current > 0.16) {
      lastEmitAt.current = t
      const refYaw = sim.steerCameraYaw ?? sim.yaw
      let rel = ((smoothYaw.current - refYaw + Math.PI) % (Math.PI * 2)) - Math.PI
      if (rel < -Math.PI) rel += Math.PI * 2
      onTelemetry({
        dist: Math.round(dist),
        relativeAngleDeg: Math.round((-rel * 180) / Math.PI),
        destName: dest.name,
        customer,
        readyToDeliver: ready,
      })
    }
  })

  return (
    <group ref={arrowRef} visible={false}>
      <mesh geometry={arrowGeom} castShadow>
        <meshStandardMaterial
          color="#ffd44f"
          emissive="#ff9f1c"
          emissiveIntensity={1.35}
          metalness={0.45}
          roughness={0.22}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

function PlayerSimController({
  onCross,
  movementRef,
  simRef,
  actorStateRef,
  focusRef,
  onContextChange,
}: {
  onCross?: () => void
  movementRef: RefObject<Movement>
  simRef: RefObject<ParkPlayerSim>
  actorStateRef: RefObject<PlayableOwnerState>
  focusRef: RefObject<ConversationFocus | null>
  onContextChange: (ctx: ParkContextInfo) => void
}) {
  const lastCtxKey = useRef('')
  const clock = useChoreographyClock()

  useFrame(({ clock: frameClock }, dt) => {
    const sim = simRef.current
    const move = movementRef.current
    const actor = actorStateRef.current
    if (!sim || !move || !actor) return

    const conversation = useConversationStore.getState()
    if (conversation.phase !== 'idle') {
      // In conversation: rooted to the spot, turned towards the other person, gesturing along
      sim.clickTarget = null
      sim.sittingBench = null
      sim.walkSpeed = 0
      sim.y = isPointOnBridge(sim.x, sim.z).y
      const focus = focusRef.current
      if (focus && conversation.phase !== 'parting') {
        sim.yaw = lerpAngle(sim.yaw, Math.atan2(focus.npc.x - sim.x, focus.npc.z - sim.z), 1 - Math.exp(-Math.min(dt, 0.05) * 6))
      }
      sim.animationState = playerAnimationFor(choreographyInput(clock(choreographyKey(), frameClock.elapsedTime)))
    } else {
      stepPlayerSim(sim, move, dt)
      if (sim.crossedByBike) {
        sim.crossedByBike = false
        onCross?.()
      }
    }
    actor.x = sim.x
    actor.y = sim.y
    actor.z = sim.z
    actor.yaw = sim.yaw
    actor.animationState = sim.animationState
    actor.walkSpeed = sim.walkSpeed

    const ctx = computeParkContext(sim)
    const key = `${ctx.action ?? ''}:${ctx.portalId ?? ''}:${ctx.benchIndex ?? ''}:${ctx.stall?.name ?? ''}:${ctx.nearBike ? 1 : 0}`
    if (key !== lastCtxKey.current) {
      lastCtxKey.current = key
      onContextChange(ctx)
    }
  })

  return null
}

/**
 * Overview tracker + Third-Person Bike Chase Camera + Scenic Swing Overlook Camera.
 * Smoothly blends behind the cyclist during deliveries, frames the panoramic river/bridge/waterfall/café
 * vista while riding the Riverside Swing, and glides cleanly back to the cozy overview camera when done.
 */
function FollowOwnerCamera({
  actorRef,
  simRef,
  controlsRef,
  active,
  chaseMode,
}: {
  actorRef: RefObject<PlayableOwnerState>
  simRef: RefObject<ParkPlayerSim>
  controlsRef: RefObject<any>
  active: boolean
  chaseMode: boolean
}) {
  const desiredTarget = useRef(new THREE.Vector3())
  const desiredPos = useRef(new THREE.Vector3())
  const delta = useRef(new THREE.Vector3())
  const savedOffset = useRef<THREE.Vector3 | null>(null)
  const wasChasing = useRef(false)
  const wasSwinging = useRef(false)
  const chaseYaw = useRef(0)
  const restoring = useRef(false)

  useFrame(({ camera }, dt) => {
    const actor = actorRef.current
    const sim = simRef.current
    const controls = controlsRef.current
    if (!actor || !sim || !controls || !active) return

    const conversation = useConversationStore.getState().phase !== 'idle'
    if (conversation || !controls.enabled) {
      sim.steerCameraYaw = null
      return
    }

    const clampedDt = Math.min(dt, 0.05)

    // Scenic Swing Overlook: glides gently behind the swing to frame the river, lantern bridge, waterfall & café
    if (sim.swinging) {
      sim.steerCameraYaw = null
      if (!wasSwinging.current) {
        if (!wasChasing.current) savedOffset.current = camera.position.clone().sub(controls.target)
        wasSwinging.current = true
        wasChasing.current = false
        restoring.current = false
      }
      const fwdX = -Math.sin(SWING_YAW)
      const fwdZ = -Math.cos(SWING_YAW)
      const rightX = Math.cos(SWING_YAW)
      const rightZ = -Math.sin(SWING_YAW)
      const baseGround = sampleParkTerrainY(SWING_SITE.x, SWING_SITE.z)
      // Gently breathe with the swing's arc while keeping the full park panorama serene & steady
      const sway = (actor.z - SWING_SITE.z) * 0.22
      desiredPos.current.set(
        SWING_SITE.x - fwdX * (4.35 - sway) + rightX * 1.18,
        baseGround + 2.55,
        SWING_SITE.z - fwdZ * (4.35 - sway) + rightZ * 1.18,
      )
      desiredTarget.current.set(
        SWING_SITE.x + fwdX * 11.2,
        baseGround + 1.55,
        SWING_SITE.z + fwdZ * 11.2,
      )
      const k = 1 - Math.exp(-clampedDt * 3.6)
      camera.position.lerp(desiredPos.current, k)
      controls.target.lerp(desiredTarget.current, k)
      controls.update()
      return
    }

    if (wasSwinging.current) {
      wasSwinging.current = false
      restoring.current = true
    }

    if (chaseMode) {
      if (!wasChasing.current) {
        savedOffset.current = camera.position.clone().sub(controls.target)
        chaseYaw.current = actor.yaw
        wasChasing.current = true
        restoring.current = false
      }
      // Gently follow bike heading when moving so sharp turns feel cinematic & never dizzying
      const yawRate = actor.walkSpeed > 0.35 ? 3.4 : 1.1
      chaseYaw.current = lerpAngle(chaseYaw.current, actor.yaw, 1 - Math.exp(-clampedDt * yawRate))

      const fwdX = Math.sin(chaseYaw.current)
      const fwdZ = Math.cos(chaseYaw.current)
      const camDist = 6.2 + Math.min(1.1, actor.walkSpeed * 0.14)
      const camX = actor.x - fwdX * camDist
      const camZ = actor.z - fwdZ * camDist
      const groundUnderCam = sampleParkTerrainY(camX, camZ)
      const camY = Math.max(actor.y + 3.05, groundUnderCam + 2.2)

      desiredPos.current.set(camX, camY, camZ)
      desiredTarget.current.set(actor.x + fwdX * 2.6, actor.y + 1.12, actor.z + fwdZ * 2.6)

      const kPos = 1 - Math.exp(-clampedDt * 5.2)
      const kTgt = 1 - Math.exp(-clampedDt * 7.5)
      camera.position.lerp(desiredPos.current, kPos)
      controls.target.lerp(desiredTarget.current, kTgt)
      controls.update()

      // Steer relative to actual camera look heading so Up/W always rides forward!
      sim.steerCameraYaw = Math.atan2(
        controls.target.x - camera.position.x,
        controls.target.z - camera.position.z,
      )
      return
    }

    sim.steerCameraYaw = null
    if (wasChasing.current) {
      wasChasing.current = false
      restoring.current = true
    }

    // Expanded overview tracking across the full riverside world
    const tx = THREE.MathUtils.clamp(actor.x * 0.92, -26, 29)
    const ty = actor.y + 0.85
    const tz = THREE.MathUtils.clamp(actor.z * 0.92, -13, 25)
    desiredTarget.current.set(tx, ty, tz)

    if (restoring.current && savedOffset.current) {
      desiredPos.current.copy(desiredTarget.current).add(savedOffset.current)
      const k = 1 - Math.exp(-clampedDt * 4.5)
      controls.target.lerp(desiredTarget.current, k)
      camera.position.lerp(desiredPos.current, k)
      controls.update()
      if (camera.position.distanceTo(desiredPos.current) < 0.25) {
        restoring.current = false
      }
      return
    }

    const k = 1 - Math.exp(-clampedDt * 4.2)
    delta.current.subVectors(desiredTarget.current, controls.target).multiplyScalar(k)
    controls.target.add(delta.current)
    camera.position.add(delta.current)
    controls.update()
  })

  return null
}

// ── Complete 2x Wider Handcrafted Clay Park Scene ────────────────────────────

const EMPTY_DECOR: readonly string[] = []

/**
 * Broad, non-repeating patches of sunnier and cooler grass baked into vertex colours, so the
 * tiled grass texture never reads as a pattern from the park camera.
 */
function withMeadowColour(geometry: THREE.BufferGeometry) {
  const position = geometry.attributes.position
  const colours = new Float32Array(position.count * 3)
  const sunny = new THREE.Color('#fff4d0')
  const cool = new THREE.Color('#c8dcb4')
  const colour = new THREE.Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i)
    const n = Math.sin(x * 0.13 + 1.7) * Math.cos(z * 0.11 - 0.4) * 0.55
      + Math.sin(x * 0.29 - z * 0.21 + 2.3) * 0.3
      + Math.sin(x * 0.61 + z * 0.47) * 0.15
    const k = n * 0.5 + 0.5
    colour.setRGB(1, 1, 1).lerp(n > 0 ? sunny : cool, Math.abs(n) * 0.55).multiplyScalar(0.94 + k * 0.1)
    colours.set([colour.r, colour.g, colour.b], i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
  return geometry
}

/** Café decorations placed in stall coordinates, carried to where the café stands in the park. */
function CafeForecourt({ decor, look }: { decor: readonly string[]; look: ParkLook }) {
  return (
    <group position={[CAFE_IN_PARK.x, CAFE_GROUND_Y, CAFE_IN_PARK.z]} rotation={[0, -PARK_YAW, 0]} scale={1 / PARK_SCALE}>
      <group position={[0, -STALL_GROUND, 0]}>
        <StallLookContext.Provider value={look}>
          <ForecourtDecor decor={decor} />
        </StallLookContext.Provider>
      </group>
    </group>
  )
}

/** Scenery the conversation camera must not end up inside */
const CAMERA_BLOCKERS: { x: number; z: number; r: number }[] = [
  { x: -3.6, z: -9.8, r: 2.6 }, { x: 4.2, z: -9.2, r: 2.8 }, { x: -16.2, z: -0.8, r: 2.8 }, { x: 21, z: -9, r: 2.9 },
  { x: -10, z: 10.6, r: 2.6 }, { x: -20, z: -12, r: 3 }, { x: 1.2, z: -13.6, r: 2.2 },
  ...MARKET_STALLS.map(({x,z}) => ({ x,z,r: 2 })),
  { x: -4.6, z: -4.4, r: 0.7 }, { x: 5.4, z: -3.8, r: 0.7 }, { x: 0.25, z: 1.95, r: 0.7 }, { x: -7.6, z: 0.9, r: 0.7 }, { x: -6.8, z: 5.1, r: 0.7 },
  // Benches
  { x: 1.4, z: -2.9, r: 1.4 }, { x: 11.5, z: 3.8, r: 1.4 },
  // Park ad noticeboard between the grocer and café
  { x: 0.25, z: -7.65, r: 1.85 },
  // The bridge's four lantern posts
  ...(() => {
    const bridge = getBridgeLayout()
    const half = 2.05 * 0.47
    return [-1, 1].flatMap(end => [-1, 1].map(side => ({
      x: bridge.center.x + bridge.crossDir.x * bridge.span * 0.5 * end + bridge.crossDir.z * half * side,
      z: bridge.center.z + bridge.crossDir.z * bridge.span * 0.5 * end - bridge.crossDir.x * half * side,
      r: 0.9,
    })))
  })(),
]

function isCameraSpotClear(x: number, z: number, y: number, sightline = false) {
  if (sampleParkTerrainY(x, z) > y - (sightline ? 0.3 : 0.9)) return false
  if (sightline) return CAMERA_BLOCKERS.every(b => Math.hypot(x - b.x, z - b.z) > b.r * 0.6)
  // Never inside a building or the bridge's railings; hovering over the low river is fine
  if (isParkPointBlocked(x, z) || isPointOnBridge(x, z).onBridge) return false
  return CAMERA_BLOCKERS.every(b => Math.hypot(x - b.x, z - b.z) > b.r)
}

function focusTarget(focus: ConversationFocus | null): [number, number, number] | undefined {
  if (!focus) return undefined
  return [(focus.player.x + focus.npc.x) / 2, Math.max(focus.player.y, focus.npc.y) + 1.05, (focus.player.z + focus.npc.z) / 2]
}

const PLAYER_BUBBLE_BOUNDS = clampedBubblePosition({ top: 140, side: 60, bottom: 200 })

/**
 * The player's chosen line. The player is nearest the camera in a conversation shot, so the bubble
 * sits beside their head, on the side away from the other person, rather than above the frame.
 */
function PlayerSpeech({ actorRef, focusRef }: { actorRef: RefObject<PlayableOwnerState>; focusRef: RefObject<ConversationFocus | null> }) {
  const groupRef = useRef<THREE.Group>(null)
  const [side, setSide] = useState<'left' | 'right'>('left')
  const line = useConversationStore(state => (state.phase === 'talking' && state.beat === 'player' ? state.playerLine : null))
  const projected = useMemo(() => ({ player: new THREE.Vector3(), npc: new THREE.Vector3() }), [])
  useFrame(({ camera }) => {
    const actor = actorRef.current
    if (actor && groupRef.current) groupRef.current.position.set(actor.x, actor.y, actor.z)
    const focus = focusRef.current
    if (!line || !focus) return
    projected.player.copy(focus.player).project(camera)
    projected.npc.copy(focus.npc).project(camera)
    const next = projected.player.x < projected.npc.x ? 'left' : 'right'
    if (next !== side) setSide(next)
  })
  return (
    <group ref={groupRef}>
      {line && (
        <Html position={[0, 1.42, 0]} zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }} calculatePosition={PLAYER_BUBBLE_BOUNDS}>
          <div className={`vs-speech-anchor is-beside is-${side}`}>
            <NPCSpeechBubble key={line} name="You" text={line} speaker="player" />
          </div>
        </Html>
      )}
    </group>
  )
}

export function ParkScene({
  onCross,
  look,
  timeState,
  movementRef,
  controlsRef,
  onContextChange,
  onDeliveryTelemetry,
  onOpenMarketStall,
  onCompleteDelivery,
  onRidingChange,
  CartComponent = StarterMatchaCart,
  equippedUpgrades,
  windowView = false,
  onWaveTargetChange,
}: {
  onCross?: () => void
  look: ParkLook
  timeState: ParkTimeState
  movementRef: RefObject<Movement>
  controlsRef: RefObject<ParkSceneControls | null>
  onContextChange: (ctx: ParkContextInfo) => void
  onDeliveryTelemetry?: (t: DeliveryTelemetry | null) => void
  onOpenMarketStall?: (stall: MarketStall) => void
  onCompleteDelivery?: () => void
  onRidingChange?: (riding: boolean) => void
  onWaveTargetChange?: (target: WaveTargetInfo | null) => void
  CartComponent?: ComponentType<MatchaCartSlotProps>
  equippedUpgrades?: { size?: string; decor?: readonly string[] }
  windowView?: boolean
}) {
  const grassTex = useMemo(() => getGrassTexture(look), [look])
  const pathTex = useMemo(() => getPathTexture(look), [look])
  const terrainGeom = useMemo(() => withMeadowColour(createRollingParkTerrainGeometry(156, 132, 148, 128)), [])
  const bridge = useMemo(() => getBridgeLayout(), [])

  const isPro = useGameStore(s => s.isPro)
  const ticket = useGameStore(s => s.riverside.ticket)
  const delivery = isPro && ticket?.stage === 'packed'
  const deliveryDest = (ticket?.dest ?? 'swings') as DeliveryDestId
  const deliveryCustomer = ticket?.customer ?? 'Sora'
  const open = useGameStore(s => marketOpen(s.inGameMinutes))
  const [initialPlayer] = useState(() => createInitialPlayerSim(windowView ? 'tea' : null))
  const simRef = useRef(initialPlayer)
  const [ridingState, setRidingState] = useState(initialPlayer.riding)
  const pendingStallRef = useRef<MarketStall | null>(null)
  const pendingBikeMountRef = useRef(false)
  const actorStateRef = useRef<PlayableOwnerState>({
    x: simRef.current.x,
    y: simRef.current.y,
    z: simRef.current.z,
    yaw: simRef.current.yaw,
    animationState: initialPlayer.animationState,
    walkSpeed: 0,
  })
  const clickMarkerRef = useRef<{ x: number; y: number; z: number; time: number } | null>(null)
  const clockNowRef = useRef(0)
  const visitorsRef = useRef<ParkVisitorsApi | null>(null)
  const focusRef = useRef<ConversationFocus | null>(null)
  const orbitRef = useRef<any>(null)
  const phase = useConversationStore(state => state.phase)
  const conversing = !windowView && (phase === 'talking' || phase === 'outcome')
  const [framed, setFramed] = useState(false)
  // The background blur is a nicety: it switches off for good if the frame rate cannot afford it
  const [blurAffordable, setBlurAffordable] = useState(true)
  const cameraEngaged = useRef(false)
  if (conversing) cameraEngaged.current = true
  if (!windowView) exposeDev('__cozyPark', { player: simRef, visitors: visitorsRef, controls: orbitRef, walkable: isParkPointWalkable, findPath: findParkPath })

  useEffect(() => {
    onRidingChange?.(ridingState)
  }, [ridingState, onRidingChange])

  const onCameraSettled = useCallback((state: 'framed' | 'restored') => {
    setFramed(state === 'framed')
    if (state === 'restored') {
      cameraEngaged.current = false
      if (useConversationStore.getState().phase === 'parting') useConversationStore.getState().end()
    }
  }, [])

  // Walked away before the camera ever moved in: there is nothing to restore, so finish up directly
  useEffect(() => {
    if (phase !== 'parting' || cameraEngaged.current) return
    const timer = window.setTimeout(() => useConversationStore.getState().end(), 900)
    return () => window.clearTimeout(timer)
  }, [phase])
  useEffect(() => {
    if (!conversing) setFramed(false)
  }, [conversing])

  useFrame(({ clock }) => {
    clockNowRef.current = clock.elapsedTime
    const sim = simRef.current
    const pending = pendingStallRef.current
    if (pending) {
      const frontX = pending.x + Math.sin(pending.yaw) * 1.38
      const frontZ = pending.z + Math.cos(pending.yaw) * 1.38
      if (Math.hypot(sim.x - frontX, sim.z - frontZ) < 1.95) {
        pendingStallRef.current = null
        sim.clickPath = []
        sim.clickTarget = null
        onOpenMarketStall?.(pending)
      } else if (sim.clickPath.length === 0 && !sim.clickTarget) {
        pendingStallRef.current = null
      }
    }
    if (pendingBikeMountRef.current) {
      if (Math.hypot(sim.x - sim.bikeX, sim.z - sim.bikeZ) <= BIKE_INTERACT_RADIUS) {
        pendingBikeMountRef.current = false
        if (mountOrDismountBike(sim, true)) setRidingState(true)
      } else if (sim.clickPath.length === 0 && !sim.clickTarget) {
        pendingBikeMountRef.current = false
      }
    }
  })

  // Wire up imperative Sit / Wave / Interact / Bike controls for HUD & keyboard shortcuts
  const leaveSeat = useCallback(() => {
    const sim = simRef.current
    if (sim.swinging) {
      sim.x = SWING_SITE.x - Math.sin(SWING_YAW) * 1.35
      sim.z = SWING_SITE.z - Math.cos(SWING_YAW) * 1.35
      sim.y = sampleParkTerrainY(sim.x, sim.z) + 0.04
    }
    sim.swinging = false
    sim.sittingBench = null
  }, [])

  const walkToPoint = useCallback((x: number, z: number) => {
    const sim = simRef.current
    const path = findParkPath({ x: sim.x, z: sim.z }, { x, z })
    if (!path.length) return false
    leaveSeat()
    sim.clickPath = path
    const finalPt = path[path.length - 1]
    sim.clickTarget = finalPt
    clickMarkerRef.current = {
      x: finalPt.x,
      y: isPointOnBridge(finalPt.x, finalPt.z).y,
      z: finalPt.z,
      time: clockNowRef.current,
    }
    return true
  }, [leaveSeat])

  const handleSelectBike = useCallback(() => {
    if (useConversationStore.getState().phase !== 'idle') return
    const sim = simRef.current
    if (sim.riding) return
    pendingStallRef.current = null
    if (Math.hypot(sim.x - sim.bikeX, sim.z - sim.bikeZ) <= BIKE_INTERACT_RADIUS) {
      leaveSeat()
      if (mountOrDismountBike(sim, true)) setRidingState(true)
      return
    }
    pendingBikeMountRef.current = true
    walkToPoint(sim.bikeX, sim.bikeZ)
  }, [leaveSeat, walkToPoint])

  controlsRef.current = {
    toggleBike: () => {
      const sim = simRef.current
      if (sim.riding) {
        mountOrDismountBike(sim, false)
        setRidingState(false)
        return false
      }
      if (Math.hypot(sim.x - sim.bikeX, sim.z - sim.bikeZ) > BIKE_INTERACT_RADIUS) {
        return false
      }
      leaveSeat()
      const mounted = mountOrDismountBike(sim, true)
      setRidingState(mounted)
      return mounted
    },
    setBike: (riding: boolean, force = false) => {
      const sim = simRef.current
      if (riding) leaveSeat()
      const next = mountOrDismountBike(sim, riding, force)
      setRidingState(next)
      return next
    },
    walkToBike: () => {
      handleSelectBike()
    },
    isRiding: () => simRef.current.riding,
    wave: () => {
      const sim = simRef.current
      const conversation = useConversationStore.getState()
      if (conversation.phase !== 'idle') return null
      sim.waveTimer = 2.0
      const target = visitorsRef.current?.waveTarget()
      if (!target || !visitorsRef.current?.engage(target.id)) return null
      const profile = GUEST_PROFILES[target.profileIndex]
      leaveSeat()
      if (sim.riding) {
        mountOrDismountBike(sim, false)
        setRidingState(false)
      }
      sim.clickTarget = null
      sim.clickPath = []
      sim.sittingBench = null
      conversation.begin(target.id, profile.id, profile.name)
      return profile.name
    },
    toggleSit: () => {
      const sim = simRef.current
      if (sim.swinging) return leaveSeat()
      if (sim.sittingBench !== null) {
        sim.sittingBench = null
        return
      }
      // Strictly proximity-gated: only sit when actually beside a park bench
      let nearest = -1
      let bestD = Infinity
      PARK_BENCHES.forEach((b, idx) => {
        const d = Math.hypot(sim.x - b.x, sim.z - b.z)
        if (d <= BENCH_INTERACT_RADIUS && d < bestD) {
          bestD = d
          nearest = idx
        }
      })
      if (nearest < 0) return
      if (sim.riding) {
        mountOrDismountBike(sim, false)
        setRidingState(false)
      }
      sim.clickTarget = null
      sim.clickPath = []
      sim.sittingBench = nearest
    },
    interact: () => {
      const sim = simRef.current
      const ctx = computeParkContext(sim)
      if (ctx.action === 'bike') {
        leaveSeat()
        if (mountOrDismountBike(sim, true)) setRidingState(true)
      } else if (ctx.action === 'swing') {
        if (sim.riding) {
          mountOrDismountBike(sim, false)
          setRidingState(false)
        }
        sim.clickTarget = null
        sim.clickPath = []
        sim.swinging = true
        sim.x = SWING_SITE.x
        sim.z = SWING_SITE.z
        sim.yaw = Math.PI + SWING_YAW
      } else if (ctx.action === 'stand') {
        leaveSeat()
      } else if (ctx.action === 'sit' && ctx.benchIndex !== undefined) {
        if (sim.riding) {
          mountOrDismountBike(sim, false)
          setRidingState(false)
        }
        sim.clickTarget = null
        sim.clickPath = []
        sim.sittingBench = ctx.benchIndex
      }
      return ctx
    },
  }

  const handleGroundClick = (e: ThreeEvent<MouseEvent>) => {
    // Only respond to crisp clicks (not orbit drags), and never mid-conversation
    if (e.delta > 6 || useConversationStore.getState().phase !== 'idle') return
    e.stopPropagation()
    pendingStallRef.current = null
    pendingBikeMountRef.current = false
    walkToPoint(e.point.x, e.point.z)
  }

  const handleSelectStall = useCallback((stall: MarketStall) => {
    if (useConversationStore.getState().phase !== 'idle') return
    const sim = simRef.current
    const frontX = stall.x + Math.sin(stall.yaw) * 1.38
    const frontZ = stall.z + Math.cos(stall.yaw) * 1.38
    pendingBikeMountRef.current = false
    if (Math.hypot(sim.x - frontX, sim.z - frontZ) < 2.2) {
      onOpenMarketStall?.(stall)
      return
    }
    pendingStallRef.current = stall
    walkToPoint(frontX, frontZ)
  }, [onOpenMarketStall, walkToPoint])

  const handleSelectDelivery = useCallback(() => {
    if (!delivery || useConversationStore.getState().phase !== 'idle') return
    const dest = deliveryDestinationFor(deliveryDest)
    const sim = simRef.current
    if (Math.hypot(sim.x - dest.x, sim.z - dest.z) <= 3.5) {
      onCompleteDelivery?.()
      return
    }
    walkToPoint(dest.x, dest.z)
  }, [delivery, deliveryDest, onCompleteDelivery, walkToPoint])

  // Spacious winding stone pathways across the expanded riverside world:
  // Grocer, Central Meadow, Matcha Cart, Windmill Lane, Waterfall Overlook, Swings, and distant Market Square!
  const { centralLoop, grocerSpur, leftEntrance, millLane, kioskSpur, westBridgeSpur, eastBridgePath, swingTrail, marketPromenade } = useMemo(() => {
    const loop = buildTerrainPathRibbon(
      [
        new THREE.Vector3(-0.6, 0, -4.45),
        new THREE.Vector3(4.35, 0, -3.10),
        new THREE.Vector3(4.55, 0, 0.35),
        new THREE.Vector3(-0.25, 0, 2.55),
        new THREE.Vector3(-5.65, 0, 0.95),
        new THREE.Vector3(-5.85, 0, -2.85),
      ],
      1.75,
      true,
      96,
    )

    const grocer = buildTerrainPathRibbon(
      [
        new THREE.Vector3(-13, 0, -7.4),
        new THREE.Vector3(-8.2, 0, -3.4),
        new THREE.Vector3(-5.7, 0, -2.35),
      ],
      2.05,
      false,
      32,
    )

    const entrance = buildTerrainPathRibbon(
      [
        new THREE.Vector3(-27.0, 0, 8.8),
        new THREE.Vector3(-18.5, 0, 7.6),
        new THREE.Vector3(-12.2, 0, 6.2),
        new THREE.Vector3(-7.6, 0, 3.4),
        new THREE.Vector3(-5.4, 0, 0.85),
      ],
      1.75,
      false,
      56,
    )

    const mill = buildTerrainPathRibbon(
      [
        new THREE.Vector3(-14.2, 0, 5.2),
        new THREE.Vector3(-18.6, 0, 5.4),
        new THREE.Vector3(MILL_SITE.x + 2.4, 0, MILL_SITE.z + 2.8),
      ],
      1.45,
      false,
      28,
    )

    const kiosk = buildTerrainPathRibbon(
      [
        new THREE.Vector3(4.25, 0, -2.25),
        new THREE.Vector3(7.45, 0, -3.15),
        new THREE.Vector3(13.8, 0, -6),
      ],
      1.70,
      false,
      36,
    )

    // West bridge approach: connects central loop straight into bridge.westEnd (+0.35m tuck under ramp)
    const westTuck = bridge.westEnd.clone().addScaledVector(bridge.crossDir, 0.35)
    const westMid = bridge.westEnd.clone().addScaledVector(bridge.crossDir, -1.2)
    const westSpur = buildTerrainPathRibbon(
      [
        new THREE.Vector3(2.25, 0, 1.35),
        westMid,
        westTuck,
      ],
      1.85,
      false,
      24,
    )

    // East bridge exit: sweeps east toward Waterfall Overlook
    const eastTuck = bridge.eastEnd.clone().addScaledVector(bridge.crossDir, -0.35)
    const eastLead = bridge.eastEnd.clone().addScaledVector(bridge.crossDir, 1.3)
    const eastPath = buildTerrainPathRibbon(
      [
        eastTuck,
        eastLead,
        new THREE.Vector3(8.6, 0, 6.4),
        new THREE.Vector3(14.5, 0, 6.5),
        new THREE.Vector3(19.6, 0, 5.4),
        new THREE.Vector3(23.8, 0, 4.9),
      ],
      1.85,
      false,
      48,
    )

    // Scenic overlook stone spur branching gently from the east riverside path right to the Swing Set
    const swings = buildTerrainPathRibbon(
      [
        new THREE.Vector3(8.6, 0, 6.4),
        new THREE.Vector3(8.9, 0, 8.3),
        new THREE.Vector3(SWING_SITE.x - 0.15, 0, SWING_SITE.z - 0.45),
      ],
      1.45,
      false,
      24,
    )

    // Scenic distant promenade winding south from the east meadow through the arch into Market Square
    const market = buildTerrainPathRibbon(
      [
        new THREE.Vector3(12.2, 0, 6.5),
        new THREE.Vector3(15.2, 0, 10.6),
        new THREE.Vector3(16.8, 0, 15.6),
        new THREE.Vector3(21.4, 0, 18.0),
        new THREE.Vector3(26.6, 0, 21.8),
        new THREE.Vector3(24.6, 0, 23.6),
        new THREE.Vector3(17.0, 0, 23.4),
        new THREE.Vector3(9.0, 0, 23.6),
      ],
      1.7,
      false,
      64,
    )

    return {
      centralLoop: loop,
      grocerSpur: grocer,
      leftEntrance: entrance,
      millLane: mill,
      kioskSpur: kiosk,
      westBridgeSpur: westSpur,
      eastBridgePath: eastPath,
      swingTrail: swings,
      marketPromenade: market,
    }
  }, [bridge])

  const bgColor = look === 'clay' ? '#1c1d20' : `#${timeState.fogColor.getHexString()}`
  const bridgeBaseY = useMemo(
    () => Math.max(sampleParkTerrainY(bridge.westEnd.x, bridge.westEnd.z), sampleParkTerrainY(bridge.eastEnd.x, bridge.eastEnd.z)),
    [bridge],
  )

  const atGround = (x: number, z: number, offset = 0): [number, number, number] => [x, sampleParkTerrainY(x, z) + offset, z]

  return (
    <ParkLookContext.Provider value={look}>
      <ParkLanternLightsContext.Provider value={!windowView}>
      <CharacterLookContext.Provider value={look}>
        <color attach="background" args={[bgColor]} />
        <fog attach="fog" args={[bgColor, windowView ? 120 : 58, windowView ? 420 : 155]} />

        <ParkSkyDome timeState={timeState} />

        {/* Seen from inside the café, the host scene owns reflections, the key light and post-processing */}
        {!windowView && <Environment resolution={256} frames={1} environmentIntensity={look === 'clay' ? 0.82 : 0.14 + timeState.daylight * 0.78}>
          <color attach="background" args={[look === 'clay' ? '#707070' : '#89a8b8']} />
          <Lightformer form="rect" intensity={1.2} color="#ffffff" position={[0, 18, 6]} target={[0, 0, 0]} scale={[32, 18, 1]} />
          <Lightformer form="rect" intensity={0.65} color="#ffe7c8" position={[-18, 8, 10]} target={[0, 0, 0]} scale={[16, 10, 1]} />
        </Environment>}

        <hemisphereLight
          args={[
            look === 'clay' ? '#d8d8d8' : timeState.hemiSky,
            look === 'clay' ? '#4a4a4a' : timeState.hemiGround,
            look === 'clay' ? 0.92 : timeState.hemiIntensity * (0.35 + 0.65 * timeState.daylight),
          ]}
        />

        {!windowView && <directionalLight
          castShadow
          position={timeState.sunPos}
          intensity={look === 'clay' ? 1.85 : timeState.sunIntensity}
          color={look === 'clay' ? '#ffffff' : timeState.sunColor}
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.035}
        >
          <orthographicCamera attach="shadow-camera" args={[-24, 24, 20, -18, 1, 64]} />
        </directionalLight>}

        {!windowView && (
          <OrbitControls
            makeDefault
            ref={orbitRef}
            target={[0.0, 0.85, -1.6]}
            minDistance={10}
            maxDistance={46}
            minPolarAngle={0.30}
            maxPolarAngle={Math.PI / 2 - 0.08}
            enableDamping
          />
        )}
        {!windowView && <PerformanceMonitor onDecline={() => setBlurAffordable(false)} />}
        {!windowView && (
          <ConversationCamera active={conversing} focusRef={focusRef} isClear={isCameraSpotClear} onSettled={onCameraSettled} />
        )}

        {/* Continuous Gently Rolling Park Terrain with Carved River Valley (Click-to-Walk enabled) */}
        <mesh geometry={terrainGeom} receiveShadow onClick={handleGroundClick}>
          <ParkMat role="grass" map={grassTex} vertexColors={look === 'colour'} />
        </mesh>

        {/* Soft Layered Distant Horizon Hills matching Park_v2.webp */}
        <DistantHorizonHills />
        {!windowView && <HillTrain glow={timeState.lanternGlow} />}

        {/* Terrain-Conforming Softly Beveled Stone Pathways & Forecourts */}
        <group onClick={handleGroundClick}>
          <mesh geometry={centralLoop} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={grocerSpur} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={leftEntrance} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={millLane} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={kioskSpur} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={westBridgeSpur} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={eastBridgePath} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={swingTrail} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={marketPromenade} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>

          {/* Grocer rounded stone forecourt */}
          <mesh position={atGround(-10.4, -5.8, 0.04)} rotation={[-Math.PI / 2, 0, 0.24]} receiveShadow>
            <circleGeometry args={[3.4, 36]} />
            <ParkMat role="path" map={pathTex} />
          </mesh>
          {/* Matcha Cart rounded stone forecourt */}
          <mesh position={atGround(11.0, -5.2, 0.04)} rotation={[-Math.PI / 2, 0, -0.36]} receiveShadow>
            <circleGeometry args={[2.8, 32]} />
            <ParkMat role="path" map={pathTex} />
          </mesh>
          {/* Distant Riverside Farmer's Market Square cobblestone plaza */}
          <mesh position={atGround(MARKET_CENTER.x, MARKET_CENTER.z, 0.04)} rotation={[-Math.PI / 2, 0, 0]} scale={[1.65, 0.65, 1]} receiveShadow>
            <circleGeometry args={[6.4, 42]} />
            <ParkMat role="path" map={pathTex} />
          </mesh>
        </group>

        {/* Pulsing Gold Portal Rings at Grocer, Matcha Café, and Garden */}
        {!windowView && PARK_PORTALS.map(portal => (
          <PortalRing key={portal.id} position={atGround(portal.x, portal.z, 0.08)} />
        ))}

        {/* Click-to-Walk Golden Ripple Marker & A* Breadcrumb Trail */}
        {!windowView && <ClickRipple clickRef={clickMarkerRef} simRef={simRef} />}

        {/* Playable Matcha Owner with Floating Gold Star + WASD / DPad / Click-to-Walk Simulation */}
        {!windowView && <>
          <FollowOwnerCamera
            actorRef={actorStateRef}
            simRef={simRef}
            controlsRef={orbitRef}
            active={!windowView}
            chaseMode={delivery && ridingState}
          />
          <PlayerSimController
            onCross={onCross}
            movementRef={movementRef}
            simRef={simRef}
            actorStateRef={actorStateRef}
            focusRef={focusRef}
            onContextChange={onContextChange}
          />
          <DeliveryGuideArrow
            active={delivery}
            simRef={simRef}
            destId={deliveryDest}
            customer={deliveryCustomer}
            onTelemetry={onDeliveryTelemetry}
          />
          <MatchaOwnerCharacter
            actorRef={actorStateRef}
            scale={0.96}
            hideStar={phase !== 'idle'}
            carryingDelivery={delivery}
          />
          <Riverside
            player={simRef}
            open={open}
            delivery={delivery}
            deliveryDest={deliveryDest}
            deliveryCustomer={deliveryCustomer}
            pro={isPro}
            onSelectStall={handleSelectStall}
            onSelectDelivery={handleSelectDelivery}
            onSelectBike={handleSelectBike}
          />
          <PlayerSpeech actorRef={actorStateRef} focusRef={focusRef} />
        </>}

        {/* Flowing Reflective River, Rounded Organic Pebble Banks & Stepping Stones */}
        <ParkWater timeState={timeState} />

        {/* Fixed Landmark: Cozy Barrel-Vault Grocer Building (wide, low-slung horizontal pavilion matching Park_v2.webp) */}
        <group position={atGround(GROCER_SITE.x, GROCER_SITE.z)} scale={[1.48, 1.12, 1.25]}>
          <GrocerBuilding position={[0, 0, 0]} rotationY={0.24} lanternGlow={timeState.lanternGlow} />
        </group>

        {/* Interchangeable Matcha Cart Slot (upper-right, swappable component!) */}
        {/* From inside the café the player stands in this cart, so it is not drawn */}
        {!windowView && <group position={atGround(CAFE_IN_PARK.x, CAFE_IN_PARK.z)} scale={[1.32, 1.10, 1.18]}>
          <MatchaCartSlot
            CartComponent={CartComponent}
            position={[0, 0, 0]}
            rotationY={CAFE_IN_PARK.yaw}
            lanternGlow={timeState.lanternGlow}
            size={equippedUpgrades?.size ?? 'size_small'}
            decor={equippedUpgrades?.decor ?? EMPTY_DECOR}
          />
        </group>}

        {/* The player's outdoor café decorations, on the café's own forecourt */}
        <CafeForecourt decor={equippedUpgrades?.decor ?? EMPTY_DECOR} look={look} />

        {/* Arched Wooden Footbridge Analytically Aligned Flush to Both Riverbanks & Paths */}
        <ArchedBridge
          position={[bridge.center.x, bridgeBaseY, bridge.center.z]}
          rotationY={bridge.rotationY}
          span={bridge.span}
          lanternGlow={timeState.lanternGlow}
        />

        {/* Raised Garden Bed (lower-left meadow) */}
        <RaisedGardenBed position={atGround(GARDEN_SITE.x, GARDEN_SITE.z)} />

        {/* Park Benches (central meadow & south-east meadow) */}
        <ParkBench position={atGround(1.4, -2.9)} rotationY={-0.25} />
        <ParkBench position={atGround(11.5, 3.8)} rotationY={-0.42} />

        {/* Glowing Park Lamp Posts along the spacious paths & Market Promenade */}
        <ParkLampPost position={atGround(-4.6, -4.4)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(5.4, -3.8)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(0.25, 1.95)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(-7.6, 0.9)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(-6.8, 5.1)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(13.6, 12.6)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(20.4, 14.4)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(6.4, 23.8)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(27.8, 23.8)} lanternGlow={timeState.lanternGlow} />

        {/* Multi-Puff Handcrafted Clay Trees — Matcha Cart area kept completely clear & unobstructed! */}
        <StylizedTree position={atGround(-3.6, -9.8)} scale={1.12} variant="main" phase={0.0} />
        <StylizedTree position={atGround(4.2, -9.2)} scale={1.22} variant="blossom" phase={1.4} />
        {/* 3D Clay Community Noticeboard nestled between the Grocer and Café near the trees */}
        {!isPro && <ParkAdBoard3D position={atGround(0.25, -7.65)} rotationY={-0.06} lanternGlow={timeState.lanternGlow} scale={1.08} />}
        <StylizedTree position={atGround(-16.2, -0.8)} scale={1.22} variant="light" phase={2.7} />
        <StylizedTree position={atGround(21, -9)} scale={1.26} variant="blossom" phase={3.9} />
        <StylizedTree position={atGround(-10, 10.6)} scale={1.14} variant="main" phase={5.1} />
        <StylizedTree position={atGround(-20, -12)} scale={1.34} variant="light" phase={0.9} />
        <StylizedTree position={atGround(1.2, -13.6)} scale={0.94} variant="light" phase={4.4} />
        {/* Expansive southern & eastern grove framing the distant Market Square & Swings */}
        <StylizedTree position={atGround(6.2, 15.6)} scale={1.18} variant="blossom" phase={1.9} />
        <StylizedTree position={atGround(29.8, 16.4)} scale={1.25} variant="main" phase={3.1} />
        <StylizedTree position={atGround(29.4, 26.2)} scale={1.2} variant="light" phase={0.6} />
        <StylizedTree position={atGround(4.8, 26.8)} scale={1.16} variant="main" phase={4.8} />
        <StylizedTree position={atGround(-27.2, 11.4)} scale={1.28} variant="blossom" phase={2.2} />

        {/* Smooth Multi-Puff Moss Bushes & Rounded Asymmetric Boulders */}
        <MossBush position={atGround(-2.1, -1.4)} scale={1.15} />
        <MossBush position={atGround(9.4, 3.2)} scale={1.12} />
        <MossBush position={atGround(-11.0, 7.6)} scale={1.22} />
        <MossBush position={atGround(6.4, 8.2)} scale={0.96} />

        <OrganicBoulder position={atGround(-0.9, -0.4)} scale={0.95} rotationY={0.4} />
        <OrganicBoulder position={atGround(10.1, 2.6)} scale={0.82} rotationY={1.7} />
        <OrganicBoulder position={atGround(-18.5, 4.8)} scale={0.88} rotationY={2.5} />

        {/* Scattered Flower Clusters & Soft Grass Tufts */}
        {[
          [-3.4, -0.2],
          [-3.8, 4.2],
          [7.4, -4.4],
          [7.2, 4.8],
          [-14.0, 4.2],
          [-12.6, 8.2],
          [3.2, 8.8],
          [0.2, -2.6],
        ].map(([x, z], i) => (
          <FlowerCluster key={i} position={atGround(x, z)} phase={i * 0.9} />
        ))}

        {[
          [-0.2, -2.5],
          [2.8, -2.0],
          [-2.2, 4.6],
          [-4.8, 5.4],
          [12.8, 5.6],
          [-7.2, 8.6],
        ].map(([x, z], i) => (
          <GrassTuft key={i} position={atGround(x, z)} scale={1.0 + (i % 3) * 0.14} />
        ))}

        {/* Park visitors on purposeful walks; omit in café windowView so no duplicate NPC walks away behind the counter */}
        {!windowView && <ParkVisitors playerRef={actorStateRef} apiRef={visitorsRef} focusRef={focusRef} onWaveTargetChange={onWaveTargetChange} />}

        {/* Butterflies by day, glowing fireflies by night */}
        <ParkAmbientLife timeState={timeState} />

        {!windowView && !isMobileViewport() && <EffectComposer multisampling={0} enableNormalPass={false}>
          <N8AO halfRes quality="performance" aoRadius={0.65} distanceFalloff={0.7} intensity={1.35} />
          <Bloom
            mipmapBlur
            luminanceThreshold={0.86}
            luminanceSmoothing={0.25}
            intensity={look === 'clay' ? 0.06 : timeState.bloomIntensity}
          />
          {/* A gentle background blur once the conversation is framed */}
          {framed && blurAffordable ? <DepthOfField target={focusTarget(focusRef.current)} worldFocusRange={2.6} bokehScale={2.4} resolutionScale={0.5} /> : <></>}
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <SMAA />
        </EffectComposer>}
      </CharacterLookContext.Provider>
      </ParkLanternLightsContext.Provider>
    </ParkLookContext.Provider>
  )
}
