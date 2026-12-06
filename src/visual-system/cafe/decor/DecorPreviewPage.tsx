import { Bounds, ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Bloom, EffectComposer, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { CAFE_UPGRADES } from '../../../game/gameData'
import { LookContext } from '../stall/look'
import { StallFrame } from '../stall/props'
import { DECOR_IDS, DecorItem } from './decor'

/** Items that hang from or wrap the stall are shown on it, so the thumbnail reads at a glance. */
const ON_STALL = new Set(['exterior_fairy', 'exterior_ivy', 'interior_lanterns', 'exterior_chandelier'])

/**
 * Studio render of a single decoration, used to make shop thumbnails from the real 3D component.
 * `?item=<upgrade id>`; without it, every decoration is listed.
 */
export function DecorPreviewPage() {
  const id = new URLSearchParams(location.search).get('item')
  if (!id) {
    return (
      <main style={{ padding: 24, fontFamily: 'system-ui' }}>
        <h1>Café decorations</h1>
        <ul>
          {DECOR_IDS.map(item => (
            <li key={item}><a href={`?item=${item}`}>{CAFE_UPGRADES.find(u => u.id === item)?.name ?? item}</a></li>
          ))}
        </ul>
      </main>
    )
  }
  return (
    <div style={{ width: '100vw', height: '100vh', background: 'radial-gradient(circle at 50% 40%, #fbf3e4, #ecdcc0)' }}>
      <Canvas shadows dpr={2} camera={{ fov: 24, position: [3.2, 2.6, 8.5], near: 0.1, far: 100 }} gl={{ alpha: true, antialias: true }}>
        <LookContext.Provider value="colour">
          <Environment resolution={128} frames={1}>
            <Lightformer form="rect" intensity={2.2} color="#fff1dc" position={[0, 9, 4]} target={[0, 1, 0]} scale={[14, 10, 1]} />
            <Lightformer form="rect" intensity={1.4} color="#ffd9a6" position={[-9, 4, 5]} target={[0, 1, 0]} scale={[8, 8, 1]} />
          </Environment>
          <directionalLight castShadow position={[-4, 9, 7]} intensity={2.2} color="#ffe8cc" shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003}>
            <orthographicCamera attach="shadow-camera" args={[-8, 8, 8, -8, 1, 40]} />
          </directionalLight>
          {ON_STALL.has(id) && <group>{<StallFrame />}</group>}
          <Bounds fit clip margin={ON_STALL.has(id) ? 1.05 : 1.25}>
            <DecorItem id={id} />
          </Bounds>
          <ContactShadows position={[0, ON_STALL.has(id) || id === 'exterior_ferns' ? 0.001 : -1.059, 0]} scale={20} blur={2.4} opacity={0.35} far={6} />
        </LookContext.Provider>
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.6} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
