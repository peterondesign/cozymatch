import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { coveGeometry } from '../cafe/stall/geometry'
import { Character } from './character-props'
import { CHARACTER_PROFILES } from './character-geometry'
import { CharacterLookContext, Mat, RIG, type CharacterLook } from './character-look'
import type { AnimationState, Direction8 } from './character-animations'

export type CharacterViewMode = 'lineup' | 'turnaround'

const TURNAROUND_ANGLES: { label: string; x: number; rotY: number }[] = [
  { label: 'Front', x: -3.0, rotY: 0 },
  { label: 'Three-Quarter (45°)', x: -1.0, rotY: Math.PI / 4 },
  { label: 'Side (90°)', x: 1.0, rotY: Math.PI / 2 },
  { label: 'Back (180°)', x: 3.0, rotY: Math.PI },
]

function Effects({ look, isTurnaround }: { look: CharacterLook; isTurnaround: boolean }) {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO halfRes quality="medium" aoRadius={0.45} distanceFalloff={0.6} intensity={isTurnaround ? 2.2 : 2.0} />
      <Bloom mipmapBlur luminanceThreshold={0.94} luminanceSmoothing={0.2} intensity={RIG[look].bloom} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
    </EffectComposer>
  )
}

function TurnaroundCameraFit() {
  const { camera, size } = useThree()
  useEffect(() => {
    if (camera instanceof THREE.OrthographicCamera) {
      // Fit 8.2 world units wide x 2.15 world units tall with comfortable top/bottom margin
      const zoomX = size.width / 8.2
      const zoomY = size.height / 2.15
      camera.zoom = Math.min(zoomX, zoomY)
      camera.position.set(0, 0.78, 10)
      camera.lookAt(0, 0.78, 0)
      camera.updateProjectionMatrix()
    }
  }, [camera, size.width, size.height])
  return null
}

/** Soft circular floor pedestal glow matching the turnaround reference sheet. */
function TurnaroundFloorDisc({ x }: { x: number }) {
  const tex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 128
    const ctx = canvas.getContext('2d')!
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60)
    grad.addColorStop(0, 'rgba(200,200,200,0.45)')
    grad.addColorStop(0.55, 'rgba(130,130,130,0.18)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])

  return (
    <mesh position={[x, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.15, 0.72]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  )
}

export function CharacterScene({
  look,
  viewMode,
  selectedIndex,
  animationState,
  direction,
}: {
  look: CharacterLook
  viewMode: CharacterViewMode
  selectedIndex: number
  animationState: AnimationState
  direction: Direction8
}) {
  const rig = RIG[look]
  const isTurnaround = viewMode === 'turnaround'
  const cove = useMemo(() => coveGeometry(0, 110, 25, -8, 6, 25), [])
  const activeProfile = CHARACTER_PROFILES[selectedIndex] ?? CHARACTER_PROFILES[0]

  return (
    <CharacterLookContext.Provider value={look}>
      <color attach="background" args={[isTurnaround ? rig.turnaroundBg : rig.background]} />

      <Environment key={`${look}-${viewMode}`} resolution={256} frames={1}>
        <color attach="background" args={[rig.envBase]} />
        <Lightformer form="rect" intensity={rig.envTop} color={rig.envTopColor} position={[0, 9, 4]} target={[0, 1, 0]} scale={[18, 10, 1]} />
        <Lightformer form="rect" intensity={rig.envSide} color={rig.envSideColor} position={[-9, 4, 6]} target={[0, 1, 0]} scale={[8, 9, 1]} />
        <Lightformer form="rect" intensity={rig.envSide * 0.45} color={rig.envTopColor} position={[9, 3, 5]} target={[0, 1, 0]} scale={[6, 7, 1]} />
      </Environment>

      <directionalLight
        castShadow
        position={[-4.5, 8.5, 7.5]}
        intensity={rig.key}
        color={rig.keyColor}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
      >
        <orthographicCamera attach="shadow-camera" args={[-8, 8, 6, -4, 1, 28]} />
      </directionalLight>

      {isTurnaround ? (
        <>
          <TurnaroundCameraFit />
          {/* Soft rim light from behind-top to sculpt hair & clothing silhouette */}
          <directionalLight position={[2.5, 6, -6]} intensity={0.75} color="#ffffff" />
          <group>
            {TURNAROUND_ANGLES.map(view => (
              <group key={view.label}>
                <TurnaroundFloorDisc x={view.x} />
                <Character
                  profile={activeProfile}
                  position={[view.x, 0, 0]}
                  rotationY={view.rotY}
                  animationState="idle"
                  staticPose
                />
              </group>
            ))}
          </group>
        </>
      ) : (
        <>
          <OrbitControls
            makeDefault
            target={[0, 0.82, 0]}
            minDistance={2.2}
            maxDistance={12}
            maxPolarAngle={Math.PI / 2 - 0.03}
            enableDamping
          />
          <mesh geometry={cove} receiveShadow>
            <Mat role="backdrop" />
          </mesh>
          <group>
            {CHARACTER_PROFILES.map((profile, index) => {
              // Two staggered rows so the whole cast fits: back row offset by half a step
              const perRow = Math.ceil(CHARACTER_PROFILES.length / 2)
              const row = index < perRow ? 0 : 1
              const col = row === 0 ? index : index - perRow
              const xPos = (col - (perRow - 1) / 2) * 1.05 + (row ? 0.52 : 0)
              return (
                <Character
                  key={profile.id}
                  profile={profile}
                  position={[xPos, 0, row ? -1.1 : 0.4]}
                  animationState={animationState}
                  direction={direction}
                />
              )
            })}
          </group>
        </>
      )}

      <Effects look={look} isTurnaround={isTurnaround} />
    </CharacterLookContext.Provider>
  )
}
