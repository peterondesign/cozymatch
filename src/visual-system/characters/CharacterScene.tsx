import { Environment, Lightformer } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Bloom, DepthOfField, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { coveGeometry } from '../cafe/stall/geometry'
import { Character } from './character-props'
import { CHARACTER_PROFILES } from './character-geometry'
import { CharacterLookContext, Mat, RIG, type CharacterLook } from './character-look'

function Effects({ look }: { look: CharacterLook }) {
  const depthOfField = useRef<DepthOfFieldEffect>(null)

  useFrame(() => {
    if (!depthOfField.current) return
    depthOfField.current.bokehScale = 0.3
    depthOfField.current.cocMaterial.worldFocusRange = 15
  })

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO halfRes quality="medium" aoRadius={0.75} distanceFalloff={0.7} intensity={2.4} />
      <DepthOfField ref={depthOfField} target={[0, 0.8, 0]} worldFocusRange={15} bokehScale={0.3} resolutionScale={0.5} />
      <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={RIG[look].bloom} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
    </EffectComposer>
  )
}

export function CharacterScene({ look }: { look: CharacterLook }) {
  const rig = RIG[look]
  const cove = useMemo(() => coveGeometry(-1.06, 110, 25, -8, 6, 25), [])

  return (
    <CharacterLookContext.Provider value={look}>
      <color attach="background" args={[rig.background]} />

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
        <orthographicCamera attach="shadow-camera" args={[-10, 10, 8, -5, 1, 32]} />
      </directionalLight>

      {/* Backdrop */}
      <mesh geometry={cove} receiveShadow>
        <Mat role="backdrop" />
      </mesh>

      {/* Character lineup - arranged horizontally for good visibility */}
      <group>
        {CHARACTER_PROFILES.map((profile, index) => {
          const totalChars = CHARACTER_PROFILES.length
          const spread = totalChars > 1 ? 2.2 : 0
          const xPos = (index - (totalChars - 1) / 2) * spread
          return (
            <group key={profile.id} position={[xPos, 0, 0]}>
              <Character profile={profile} position={[0, 0.05, 0]} animationState="idle" scale={0.85} />
            </group>
          )
        })}
      </group>

      <Effects look={look} />
    </CharacterLookContext.Provider>
  )
}
