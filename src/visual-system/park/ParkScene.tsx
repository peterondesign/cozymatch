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
  GARDEN_SITE, GROCER_SITE, MARKET_STALLS, SWING_SITE,
  getBridgeLayout,
  sampleParkTerrainY,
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
  computeParkContext,
  createInitialPlayerSim,
  isParkPointBlocked,
  isParkPointWalkable,
  isPointOnBridge,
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
      const r = 44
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
        const base = -18 + ((i * 9 + clock.elapsedTime * (0.22 + i * 0.04)) % 36)
        cloud.position.x = base
      })
    }
  })

  return (
    <group>
      <mesh>
        <sphereGeometry args={[52, 32, 24]} />
        <shaderMaterial ref={matRef} vertexShader={SKY_VERT} fragmentShader={SKY_FRAG} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} />
      </mesh>

      {/* Twinkling starfield at dusk & night */}
      {timeState.nightFactor > 0.08 && (
        <points ref={starsRef} geometry={starGeom}>
          <pointsMaterial color="#fff8e8" size={0.28} transparent opacity={timeState.nightFactor * 0.9} sizeAttenuation depthWrite={false} />
        </points>
      )}

      {/* Soft drifting stylized clouds (visible in both Colour and Clay daytime!) */}
      <group ref={cloudsRef} visible={timeState.daylight > 0.15}>
        {[
          [-14, 12.2, -26, 1.45],
          [0, 13.8, -28, 1.75],
          [13, 11.8, -25, 1.35],
          [-6, 13.0, -32, 1.55],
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

export interface ParkSceneControls {
  toggleBike: () => boolean
  isRiding: () => boolean
  /** Waves; if someone is close enough, starts a conversation and returns their name */
  wave: () => string | null
  interact: () => ParkContextInfo
  toggleSit: () => void
}

function ClickRipple({ clickRef }: { clickRef: RefObject<{ x: number; y: number; z: number; time: number } | null> }) {
  const ringRef = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const mesh = ringRef.current
    const click = clickRef.current
    if (!mesh) return
    if (!click) {
      mesh.visible = false
      return
    }
    const age = clock.elapsedTime - click.time
    if (age > 0.75) {
      mesh.visible = false
      return
    }
    mesh.visible = true
    mesh.position.set(click.x, click.y + 0.08, click.z)
    const p = age / 0.75
    mesh.scale.setScalar(0.35 + p * 1.15)
    ;(mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85
  })
  return (
    <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.32, 0.44, 28]} />
      <meshBasicMaterial color="#ffe488" transparent opacity={0.8} depthWrite={false} toneMapped={false} />
    </mesh>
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
    const key = `${ctx.action ?? ''}:${ctx.portalId ?? ''}:${ctx.benchIndex ?? ''}:${ctx.stall?.name ?? ''}`
    if (key !== lastCtxKey.current) {
      lastCtxKey.current = key
      onContextChange(ctx)
    }
  })

  return null
}

/** Keeps the park overview camera smoothly tracking the owner so they stay almost centered in frame. */
function FollowOwnerCamera({
  actorRef,
  controlsRef,
  active,
}: {
  actorRef: RefObject<PlayableOwnerState>
  controlsRef: RefObject<any>
  active: boolean
}) {
  const desiredTarget = useRef(new THREE.Vector3())
  const delta = useRef(new THREE.Vector3())

  useFrame(({ camera }, dt) => {
    const actor = actorRef.current
    const controls = controlsRef.current
    if (!actor || !controls || !active) return

    const conversation = useConversationStore.getState().phase !== 'idle'
    if (conversation || !controls.enabled) return

    // Follow 88% of the owner's position so they remain nearly centered while keeping park landmarks readable
    const tx = THREE.MathUtils.clamp(actor.x * 0.9, -22, 21)
    const ty = actor.y + 0.85
    const tz = THREE.MathUtils.clamp(actor.z * 0.88, -13, 14)
    desiredTarget.current.set(tx, ty, tz)

    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 4.2)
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
  onWaveTargetChange?: (target: WaveTargetInfo | null) => void
  CartComponent?: ComponentType<MatchaCartSlotProps>
  equippedUpgrades?: { size?: string; decor?: readonly string[] }
  windowView?: boolean
}) {
  const grassTex = useMemo(() => getGrassTexture(look), [look])
  const pathTex = useMemo(() => getPathTexture(look), [look])
  const terrainGeom = useMemo(() => withMeadowColour(createRollingParkTerrainGeometry(112, 92, 128, 108)), [])
  const bridge = useMemo(() => getBridgeLayout(), [])

  const isPro = useGameStore(s => s.isPro)
  const delivery = useGameStore(s => s.isPro && s.riverside.ticket?.stage === 'packed')
  const open = useGameStore(s => marketOpen(s.inGameMinutes))
  const [initialPlayer] = useState(() => createInitialPlayerSim(windowView ? 'tea' : null))
  const simRef = useRef(initialPlayer)
  const actorStateRef = useRef<PlayableOwnerState>({
    x: simRef.current.x,
    y: simRef.current.y,
    z: simRef.current.z,
    yaw: simRef.current.yaw,
    animationState: 'idle',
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
  if (!windowView) exposeDev('__cozyPark', { player: simRef, visitors: visitorsRef, controls: orbitRef, walkable: isParkPointWalkable })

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
  })

  // Wire up imperative Sit / Wave / Interact controls for HUD & keyboard shortcuts
  const leaveSeat = () => {
    const sim = simRef.current
    if (sim.swinging) sim.z = SWING_SITE.z - 1
    sim.swinging = false
    sim.sittingBench = null
  }
  controlsRef.current = {
    toggleBike: () => {
      leaveSeat()
      simRef.current.riding = !simRef.current.riding
      simRef.current.bridgeEntry = 0
      return simRef.current.riding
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
      sim.riding = false
      sim.clickTarget = null
      sim.sittingBench = null
      conversation.begin(target.id, profile.id, profile.name)
      return profile.name
    },
    toggleSit: () => {
      const sim = simRef.current
      sim.riding = false
      if (sim.swinging) return leaveSeat()
      if (sim.sittingBench !== null) {
        sim.sittingBench = null
        return
      }
      // Find nearest bench; if reasonably close, sit directly, else walk to nearest bench
      let nearest = 0
      let bestD = Infinity
      PARK_BENCHES.forEach((b, idx) => {
        const d = Math.hypot(sim.x - b.x, sim.z - b.z)
        if (d < bestD) {
          bestD = d
          nearest = idx
        }
      })
      sim.clickTarget = null
      sim.sittingBench = nearest
    },
    interact: () => {
      const sim = simRef.current
      const ctx = computeParkContext(sim)
      if (ctx.action === 'swing') {
        sim.riding = false
        sim.clickTarget = null
        sim.swinging = true
        sim.x = SWING_SITE.x
        sim.yaw = Math.PI
      }
      if (ctx.action === 'stand') {
        leaveSeat()
      } else if (ctx.action === 'sit' && ctx.benchIndex !== undefined) {
        sim.riding = false
        sim.clickTarget = null
        sim.sittingBench = ctx.benchIndex
      }
      return ctx
    },
  }

  const handleGroundClick = (e: ThreeEvent<MouseEvent>) => {
    // Only respond to crisp clicks (not orbit drags), and never mid-conversation
    if (e.delta > 6 || useConversationStore.getState().phase !== 'idle') return
    e.stopPropagation()
    const pt = e.point
    if (!isParkPointWalkable(pt.x, pt.z)) return
    leaveSeat()
    simRef.current.clickTarget = { x: pt.x, z: pt.z }
    clickMarkerRef.current = { x: pt.x, y: pt.y, z: pt.z, time: clockNowRef.current }
  }

  // Spacious 2x wider winding stone pathways connecting Grocer, Central Meadow, Matcha Cart & BOTH bridge ends flush!
  const { centralLoop, grocerSpur, leftEntrance, kioskSpur, westBridgeSpur, eastBridgePath, marketPath } = useMemo(() => {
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
        new THREE.Vector3(-26.0, 0, 8.8),
        new THREE.Vector3(-18.5, 0, 7.6),
        new THREE.Vector3(-12.2, 0, 6.2),
        new THREE.Vector3(-7.6, 0, 3.4),
        new THREE.Vector3(-5.4, 0, 0.85),
      ],
      1.75,
      false,
      56,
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

    // East bridge exit: starts flush under bridge.eastEnd (-0.35m tuck) and sweeps around south-east meadow
    const eastTuck = bridge.eastEnd.clone().addScaledVector(bridge.crossDir, -0.35)
    const eastLead = bridge.eastEnd.clone().addScaledVector(bridge.crossDir, 1.3)
    const eastPath = buildTerrainPathRibbon(
      [
        eastTuck,
        eastLead,
        new THREE.Vector3(8.6, 0, 6.4),
        new THREE.Vector3(13.8, 0, 6.5),
        new THREE.Vector3(18, 0, 5.8),
        new THREE.Vector3(21.7, 0, 6.7),
      ],
      1.85,
      false,
      48,
    )

    return {
      centralLoop: loop,
      grocerSpur: grocer,
      leftEntrance: entrance,
      kioskSpur: kiosk,
      westBridgeSpur: westSpur,
      eastBridgePath: eastPath,
      marketPath: buildTerrainPathRibbon([
        new THREE.Vector3(8.6, 0, 6.4),
        new THREE.Vector3(13.9, 0, 8.4),
        new THREE.Vector3(14.2, 0, 11.6),
        new THREE.Vector3(11.5, 0, 12.5),
        new THREE.Vector3(7.1, 0, 12),
        new THREE.Vector3(2.7, 0, 12.5),
      ], 1.35, false, 28),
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
        <fog attach="fog" args={[bgColor, windowView ? 120 : 38, windowView ? 420 : 92]} />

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
          <mesh geometry={kioskSpur} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={westBridgeSpur} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={eastBridgePath} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>
          <mesh geometry={marketPath} receiveShadow><ParkMat role="path" map={pathTex} /></mesh>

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
        </group>

        {/* Pulsing Gold Portal Rings at Grocer, Matcha Café, and Garden */}
        {!windowView && PARK_PORTALS.map(portal => (
          <PortalRing key={portal.id} position={atGround(portal.x, portal.z, 0.08)} />
        ))}

        {/* Click-to-Walk Golden Ripple Marker */}
        {!windowView && <ClickRipple clickRef={clickMarkerRef} />}

        {/* Playable Matcha Owner with Floating Gold Star + WASD / DPad / Click-to-Walk Simulation */}
        {!windowView && <>
          <FollowOwnerCamera actorRef={actorStateRef} controlsRef={orbitRef} active={!windowView} />
          <PlayerSimController
            onCross={onCross}
            movementRef={movementRef}
            simRef={simRef}
            actorStateRef={actorStateRef}
            focusRef={focusRef}
            onContextChange={onContextChange}
          />
          <MatchaOwnerCharacter actorRef={actorStateRef} scale={0.96} hideStar={phase !== 'idle'} />
          <Riverside player={simRef} open={open} delivery={delivery} pro={isPro} />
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

        {/* Glowing Park Lamp Posts along the spacious paths (cleanly on dry path edges) */}
        <ParkLampPost position={atGround(-4.6, -4.4)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(5.4, -3.8)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(0.25, 1.95)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(-7.6, 0.9)} lanternGlow={timeState.lanternGlow} />
        <ParkLampPost position={atGround(-6.8, 5.1)} lanternGlow={timeState.lanternGlow} />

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
