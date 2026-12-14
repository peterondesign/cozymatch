import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, DepthOfField, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing'
import { memo, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { coveGeometry } from './geometry'
import { LookContext, Mat, RIG, type Look } from './look'
import { StallProps } from './props'
import { StallDecor } from '../decor/decor'
import { ParkScene, type ParkSceneControls } from '../../park/ParkScene'
import { evaluateParkTime } from '../../park/park-time'
import { emptyMovement, type Movement } from '../../../Hud'
import { useGameStore } from '../../../game/gameStore'
import { isMobileViewport } from '../../../mobilePerf'
import { WhiskStation } from './whisking'
import { PrepStation } from './prep'
import { CafeCustomer, type CustomerReaction } from './customer'
import { STATION } from './vessels'
import { PARK_ORIGIN, PARK_SCALE, PARK_YAW, STALL_GROUND } from './world'
import { currentStep, type Mode, type PrepState } from './prepState'
import { CounterCleanStation, type CounterCleanProgress } from './CounterClean3D'

// Stall view: a long lens from slightly above, close to the flat framing of the reference render
const STALL_LOOK = new THREE.Vector3(0, 1.45, 0)
const STALL_DISTANCE = 22
const STALL_ELEVATION = THREE.MathUtils.degToRad(12)
const STALL_POSITION = new THREE.Vector3(
  0,
  STALL_LOOK.y + Math.sin(STALL_ELEVATION) * STALL_DISTANCE,
  Math.cos(STALL_ELEVATION) * STALL_DISTANCE,
)
// Prep view: close on the vessel. Bowls and cups are seen from higher up so the inside shows;
// a glass is seen from the side so its layers read. The look point sits low to keep the vessel
// in the upper-middle of the frame, clear of the QTE under it.
const PREP_VIEWS = {
  pickup: {
    look: new THREE.Vector3(0, 1.07, -1.22),
    offset: new THREE.Vector3(0.96, 0.75, 6.8),
    halfHeight: 1.36,
  },
  open: {
    look: new THREE.Vector3(STATION.x, STATION.y + 0.5, STATION.z - 0.05),
    offset: new THREE.Vector3(0.12, 4.9, 6.3),
    halfHeight: 1.6,
  },
  glass: {
    look: new THREE.Vector3(STATION.x, STATION.y + 0.85, STATION.z - 0.1),
    offset: new THREE.Vector3(0.15, 2.5, 7.6),
    halfHeight: 1.85,
  },
  // Dedicated intimate culinary angle centered on the chopping board, hands, knife & adjacent vessel
  chop: {
    look: new THREE.Vector3(STATION.x - 0.8, STATION.y + 0.18, STATION.z + 0.32),
    offset: new THREE.Vector3(0.12, 4.6, 2.3),
    halfHeight: 0.76,
  },
  // Over-the-counter scrubbing view framing the full real wooden café counter surface
  clean: {
    look: new THREE.Vector3(0, 0.04, 0.12),
    offset: new THREE.Vector3(0, 4.45, 4.35),
    halfHeight: 1.55,
  },
}
const FOCUS: [number, number, number] = [STATION.x, STATION.y + 0.66, STATION.z]
const TRANSITION_SECONDS = 0.9

const ease = (k: number) => k * k * (3 - 2 * k)
const fovFor = (halfHeight: number, distance: number) => THREE.MathUtils.radToDeg(2 * Math.atan(halfHeight / distance))

/** In-game time rounded to ten minutes, so the lighting follows the clock without re-rendering every tick. */
function useCafeTime() {
  const bucket = useGameStore(state => Math.floor(state.inGameMinutes / 10))
  return useMemo(() => evaluateParkTime(((bucket * 10) / 60) % 24), [bucket])
}

/** The real park around the café, anchored so the stall sits where the Matcha Cart stands. */
const CafeParkWindow = memo(function CafeParkWindow({ decor }: { decor?: readonly string[] }) {
  const movementRef = useRef<Movement>(emptyMovement())
  const controlsRef = useRef<ParkSceneControls | null>(null)
  const timeState = useCafeTime()
  const equipped = useMemo(() => ({ decor }), [decor])

  return (
    <group position={[0, STALL_GROUND, 0]} rotation={[0, PARK_YAW, 0]} scale={PARK_SCALE}>
      <group position={PARK_ORIGIN}>
        <ParkScene
          look="colour"
          timeState={timeState}
          movementRef={movementRef}
          controlsRef={controlsRef}
          onContextChange={() => {}}
          equippedUpgrades={equipped}
          windowView
        />
      </group>
    </group>
  )
})

/** Key light and reflections that follow the park's time of day. */
function CafeLights({ look, playable }: { look: Look; playable: boolean }) {
  const rig = RIG[look]
  const time = useCafeTime()
  const daylight = playable ? time.daylight : 1
  const keyColor = useMemo(
    () => (playable ? new THREE.Color(rig.keyColor).lerp(time.sunColor, 0.55) : new THREE.Color(rig.keyColor)),
    [playable, rig.keyColor, time.sunColor],
  )
  return (
    <>
      <Environment key={look} resolution={128} frames={1} environmentIntensity={0.35 + 0.65 * daylight}>
        <color attach="background" args={[rig.envBase]} />
        <Lightformer form="rect" intensity={rig.envTop} color={rig.envTopColor} position={[0, 9, 3]} target={[0, 1, 0]} scale={[16, 10, 1]} />
        <Lightformer form="rect" intensity={rig.envSide} color={rig.envSideColor} position={[-10, 4, 5]} target={[0, 1.5, 0]} scale={[8, 9, 1]} />
        <Lightformer form="rect" intensity={rig.envSide * 0.35} color={rig.envTopColor} position={[10, 3, 4]} target={[0, 1.5, 0]} scale={[6, 7, 1]} />
      </Environment>
      <directionalLight
        castShadow
        position={[-5.5, 9.5, 7]}
        intensity={rig.key * (0.3 + 0.7 * daylight)}
        color={keyColor}
        shadow-mapSize={playable ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      >
        <orthographicCamera attach="shadow-camera" args={[-7.5, 7.5, 7, -4.5, 1, 32]} />
      </directionalLight>
    </>
  )
}

/**
 * Glides between the stall view and the close-up on the vessel. In the stall view the player can
 * look around within bounds; `resetSignal` glides back to the default framing.
 */
function CameraRig({ mode, prep, resetSignal }: { mode: Mode; prep: PrepState; resetSignal: number }) {
  const camera = useThree(state => state.camera) as THREE.PerspectiveCamera
  const controls = useThree(state => state.controls) as OrbitControlsImpl | null
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const anim = useMemo(() => ({
    t: 1,
    target: 'stall' as Mode,
    fromPosition: new THREE.Vector3(),
    fromLook: new THREE.Vector3(),
    fromFov: 15,
    look: STALL_LOOK.clone(),
    goalPosition: new THREE.Vector3(),
    goalLook: new THREE.Vector3(),
  }), [])

  useEffect(() => {
    anim.fromPosition.copy(camera.position)
    anim.fromLook.copy(controls?.target ?? anim.look)
    anim.fromFov = camera.fov
    anim.target = mode
    anim.t = 0
    if (controls) controls.enabled = false
  }, [mode, resetSignal, camera, controls, anim])

  useFrame((state, dt) => {
    const aspect = state.size.width / state.size.height
    const stallFov = fovFor(Math.max(2.75, 4.9 / aspect), STALL_DISTANCE)
    const activeStep = mode === 'prep' ? currentStep(prep) : null
    const viewKey = mode === 'clean'
      ? 'clean'
      : mode === 'pickup'
        ? 'pickup'
        : activeStep?.action === 'fruit'
          ? 'chop'
          : prep.recipe.vessel === 'glass'
            ? 'glass'
            : 'open'
    const view = PREP_VIEWS[viewKey]
    const presenting = activeStep?.action === 'serve'
    const halfWidth = viewKey === 'clean' ? 2.55 : viewKey === 'chop' ? 0.66 : presenting ? 0.68 : 1.02
    const prepFov = fovFor(Math.max(presenting ? 1.25 : view.halfHeight, halfWidth / aspect), view.offset.length())
    const toPrep = anim.target !== 'stall'
    anim.goalPosition.copy(toPrep ? view.look : STALL_POSITION)
    if (toPrep) anim.goalPosition.add(view.offset)
    anim.goalLook.copy(toPrep ? view.look : STALL_LOOK)
    const goalFov = toPrep ? prepFov : stallFov

    if (anim.t < 1) {
      anim.t = reduced ? 1 : Math.min(1, anim.t + Math.min(dt, 0.15) / TRANSITION_SECONDS)
      const k = ease(anim.t)
      camera.position.lerpVectors(anim.fromPosition, anim.goalPosition, k)
      anim.look.lerpVectors(anim.fromLook, anim.goalLook, k)
      camera.lookAt(anim.look)
      camera.fov = THREE.MathUtils.lerp(anim.fromFov, goalFov, k)
      camera.updateProjectionMatrix()
      if (controls) controls.target.copy(anim.look)
      if (anim.t >= 1 && !toPrep && controls) {
        controls.enabled = true
        controls.update()
      }
      return
    }
    if (toPrep) {
      const follow = reduced ? 1 : 1 - Math.exp(-5.5 * Math.min(dt, 0.15))
      camera.position.lerp(anim.goalPosition, follow)
      anim.look.lerp(anim.goalLook, follow)
      camera.lookAt(anim.look)
      if (Math.abs(camera.fov - goalFov) > 0.02) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, goalFov, follow)
        camera.updateProjectionMatrix()
      }
    } else if (Math.abs(camera.fov - goalFov) > 0.01) {
      camera.fov = goalFov
      camera.updateProjectionMatrix()
    }
  })
  return null
}

function Effects({ look, mode, playable }: { look: Look; mode: Mode; playable: boolean }) {
  const depthOfField = useRef<DepthOfFieldEffect>(null)
  const blend = useRef(0)

  // Everything is sharp in the stall view; the close-up keeps the vessel sharp and lets the rest fall away
  useFrame((_, dt) => {
    blend.current = THREE.MathUtils.damp(blend.current, mode === 'prep' ? 1 : 0, 3, Math.min(dt, 0.05))
    if (!depthOfField.current) return
    depthOfField.current.bokehScale = blend.current * 3.4
    depthOfField.current.cocMaterial.worldFocusRange = THREE.MathUtils.lerp(14, 4, blend.current)
  })

  // Native MSAA on mobile is the low-cost anti-aliasing pass; skip extra composer passes.
  if (isMobileViewport()) return null

  // Ambient occlusion, depth of field and SMAA are the expensive passes; the playable build skips them
  if (playable) {
    return (
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={RIG[look].bloom * 0.55} />
        {/* The composer turns renderer tone mapping off, so it has to happen here */}
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      </EffectComposer>
    )
  }
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO halfRes quality="medium" aoRadius={0.75} distanceFalloff={0.7} intensity={2.4} />
      <DepthOfField ref={depthOfField} target={FOCUS} worldFocusRange={14} bokehScale={0} resolutionScale={0.5} />
      <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={RIG[look].bloom} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
    </EffectComposer>
  )
}

export type StallSceneProps = {
  look: Look
  mode: Mode
  prep: PrepState
  equipped?: { size?: string; decor?: readonly string[] }
  parkWindow?: boolean
  customerVisible?: boolean
  customerIndex?: number
  customerReaction?: CustomerReaction
  onCustomerArrive?: () => void
  onCustomerDepart?: () => void
  playable?: boolean
  cameraReset?: number
  cleanWipeSignal?: number
  onCleanProgress?: (p: CounterCleanProgress) => void
  onCleanComplete?: () => void
}

/** Memoised so HUD updates (patience, scores) never re-render the 3D tree. */
export const StallScene = memo(function StallScene({
  look,
  mode,
  prep,
  equipped,
  parkWindow = false,
  customerVisible = false,
  customerIndex = 0,
  customerReaction = 'none',
  onCustomerArrive,
  onCustomerDepart,
  playable = false,
  cameraReset = 0,
  cleanWipeSignal = 0,
  onCleanProgress,
  onCleanComplete,
}: StallSceneProps) {
  const rig = RIG[look]
  const cove = useMemo(() => coveGeometry(-1.06), [])
  const preparing = mode === 'prep'
  const cleaning = mode === 'clean'

  return (
    <LookContext.Provider value={look}>
      {!parkWindow && <color attach="background" args={[rig.background]} />}
      <CameraRig mode={mode} prep={prep} resetSignal={cameraReset} />
      <OrbitControls
        makeDefault
        target={STALL_LOOK}
        enablePan={false}
        minDistance={17}
        maxDistance={26}
        minAzimuthAngle={-0.3}
        maxAzimuthAngle={0.3}
        minPolarAngle={Math.PI / 2 - 0.42}
        maxPolarAngle={Math.PI / 2 - 0.05}
        rotateSpeed={0.45}
        zoomSpeed={0.6}
        enableDamping
      />
      <CafeLights look={look} playable={playable} />

      {!parkWindow && (
        <mesh geometry={cove} receiveShadow>
          <Mat role="backdrop" />
        </mesh>
      )}
      {parkWindow && <CafeParkWindow decor={equipped?.decor} />}
      {playable && (
        <CafeCustomer
          present={customerVisible}
          profileIndex={customerIndex}
          reaction={customerReaction}
          prep={prep}
          onArrive={onCustomerArrive}
          onDeparted={onCustomerDepart}
        />
      )}
      <StallProps size={equipped?.size} decor={equipped?.decor} />
      <StallDecor decor={equipped?.decor ?? []} />
      {!cleaning && (
        <>
          <WhiskStation prep={prep} active={preparing} />
          <PrepStation prep={prep} active={preparing} />
        </>
      )}
      <CounterCleanStation
        active={cleaning}
        wipeNextSignal={cleanWipeSignal}
        onProgress={onCleanProgress}
        onComplete={onCleanComplete}
      />
      <Effects look={look} mode={mode} playable={playable} />
    </LookContext.Provider>
  )
})
