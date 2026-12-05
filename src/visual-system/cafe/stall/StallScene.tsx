import { Environment, Lightformer } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Bloom, DepthOfField, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { coveGeometry } from './geometry'
import { LookContext, Mat, RIG, type Look } from './look'
import { StallProps } from './props'
import { BOWL, BOWL_NEAR_FOOT, TEA_FAR_EDGE, WhiskStation } from './whisking'
import type { Mode, WhiskState } from './whiskState'

// Stall view: a long lens from slightly above, close to the flat framing of the reference render
const STALL_LOOK = new THREE.Vector3(0, 1.57, 0)
const STALL_DISTANCE = 22
const STALL_ELEVATION = THREE.MathUtils.degToRad(13)
const STALL_POSITION = new THREE.Vector3(
  0,
  STALL_LOOK.y + Math.sin(STALL_ELEVATION) * STALL_DISTANCE,
  Math.cos(STALL_ELEVATION) * STALL_DISTANCE,
)
// Whisk view: over the bowl, looking down into it
const BOWL_LOOK = new THREE.Vector3(BOWL.x + 0.05, BOWL.y + 0.72, BOWL.z - 0.05)
const BOWL_POSITION = new THREE.Vector3(BOWL.x + 0.25, BOWL.y + 3.15, BOWL.z + 3.05)
const BOWL_DISTANCE = BOWL_POSITION.distanceTo(BOWL_LOOK)
const FOCUS: [number, number, number] = [BOWL.x, BOWL.y + 0.66, BOWL.z]

// The whisk view's own axes, and where its two framing points sit in them: [height, depth]
const BOWL_FORWARD = new THREE.Vector3().subVectors(BOWL_LOOK, BOWL_POSITION).normalize()
const BOWL_UP = new THREE.Vector3().crossVectors(BOWL_FORWARD, THREE.Object3D.DEFAULT_UP).normalize().cross(BOWL_FORWARD)
const inView = (point: THREE.Vector3) => {
  const offset = point.clone().sub(BOWL_POSITION)
  return [offset.dot(BOWL_UP), offset.dot(BOWL_FORWARD)] as const
}
const [TEA_Y, TEA_Z] = inView(TEA_FAR_EDGE)
const [FOOT_Y, FOOT_Z] = inView(BOWL_NEAR_FOOT)

const ease = (k: number) => k * k * (3 - 2 * k)
const fovFor = (halfHeight: number, distance: number) => THREE.MathUtils.radToDeg(2 * Math.atan(halfHeight / distance))

/**
 * Lens and vertical shift that put the tea just below the meter and the bowl's foot just above
 * the instruction bar. `clear` is the free band of the stage as [top, bottom] fractions of its height.
 */
function frameBowl(clear: readonly [number, number], aspect: number) {
  const top = 1 - 2 * clear[0]
  const bottom = 1 - 2 * clear[1]
  const fit = (TEA_Y - FOOT_Y) / Math.max(0.3, top * TEA_Z - bottom * FOOT_Z)
  // No closer than a comfortable close-up, and never so tight that the bowl is cut off at the sides
  const tan = Math.max(fit, 0.24, 1.02 / (aspect * BOWL_DISTANCE))
  const shift = (TEA_Y / TEA_Z + FOOT_Y / FOOT_Z - tan * (top + bottom)) / (1 / TEA_Z + 1 / FOOT_Z)
  return { fov: THREE.MathUtils.radToDeg(2 * Math.atan(tan)), shift }
}

/** Glides between the two views, fitting each to the stage so nothing is cropped or hidden by the HUD. */
function CameraRig({ mode, whisk }: { mode: Mode; whisk: WhiskState }) {
  const blend = useRef(0)
  const scratch = useMemo(() => ({ look: new THREE.Vector3(), position: new THREE.Vector3(), target: new THREE.Vector3() }), [])

  useFrame((state, dt) => {
    blend.current = THREE.MathUtils.damp(blend.current, mode === 'whisk' ? 1 : 0, 2.6, Math.min(dt, 0.05))
    const k = ease(blend.current)
    const camera = state.camera as THREE.PerspectiveCamera
    const aspect = state.size.width / state.size.height
    const stallFov = fovFor(Math.max(2.9, 5 / aspect), STALL_DISTANCE)
    const bowl = frameBowl(whisk.clear, aspect)

    scratch.position.copy(BOWL_POSITION).addScaledVector(BOWL_UP, bowl.shift)
    scratch.target.copy(BOWL_LOOK).addScaledVector(BOWL_UP, bowl.shift)
    camera.position.lerpVectors(STALL_POSITION, scratch.position, k)
    camera.lookAt(scratch.look.lerpVectors(STALL_LOOK, scratch.target, k))
    camera.fov = THREE.MathUtils.lerp(stallFov, bowl.fov, k)
    camera.updateProjectionMatrix()
  })
  return null
}

function Effects({ look, mode }: { look: Look; mode: Mode }) {
  const depthOfField = useRef<DepthOfFieldEffect>(null)
  const blend = useRef(0)

  // Everything is sharp in the stall view; the close-up keeps the bowl sharp and lets the rest fall away
  useFrame((_, dt) => {
    blend.current = THREE.MathUtils.damp(blend.current, mode === 'whisk' ? 1 : 0, 3, Math.min(dt, 0.05))
    if (!depthOfField.current) return
    depthOfField.current.bokehScale = blend.current * 3.4
    depthOfField.current.cocMaterial.worldFocusRange = THREE.MathUtils.lerp(14, 4, blend.current)
  })

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO halfRes quality="medium" aoRadius={0.75} distanceFalloff={0.7} intensity={2.4} />
      <DepthOfField ref={depthOfField} target={FOCUS} worldFocusRange={14} bokehScale={0} resolutionScale={0.5} />
      <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={RIG[look].bloom} />
      {/* The composer turns renderer tone mapping off, so it has to happen here */}
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
    </EffectComposer>
  )
}

export function StallScene({ look, mode, whisk }: { look: Look; mode: Mode; whisk: WhiskState }) {
  const rig = RIG[look]
  const cove = useMemo(() => coveGeometry(-1.06), [])

  return (
    <LookContext.Provider value={look}>
      <color attach="background" args={[rig.background]} />
      <CameraRig mode={mode} whisk={whisk} />

      {/* Soft boxes built in code stand in for an HDR photo: a large one overhead, a fill on each side */}
      <Environment key={look} resolution={256} frames={1}>
        <color attach="background" args={[rig.envBase]} />
        <Lightformer form="rect" intensity={rig.envTop} color={rig.envTopColor} position={[0, 9, 3]} target={[0, 1, 0]} scale={[16, 10, 1]} />
        <Lightformer form="rect" intensity={rig.envSide} color={rig.envSideColor} position={[-10, 4, 5]} target={[0, 1.5, 0]} scale={[8, 9, 1]} />
        <Lightformer form="rect" intensity={rig.envSide * 0.35} color={rig.envTopColor} position={[10, 3, 4]} target={[0, 1.5, 0]} scale={[6, 7, 1]} />
      </Environment>
      <directionalLight
        castShadow
        position={[-5.5, 9.5, 7]}
        intensity={rig.key}
        color={rig.keyColor}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      >
        <orthographicCamera attach="shadow-camera" args={[-7.5, 7.5, 7, -4.5, 1, 32]} />
      </directionalLight>

      <mesh geometry={cove} receiveShadow>
        <Mat role="backdrop" />
      </mesh>
      <StallProps />
      <WhiskStation mode={mode} whisk={whisk} />
      <Effects look={look} mode={mode} />
    </LookContext.Provider>
  )
}
