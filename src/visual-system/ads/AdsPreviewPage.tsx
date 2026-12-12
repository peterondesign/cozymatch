import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useState } from 'react'
import { ParkLanternLightsContext, ParkLookContext, type ParkLook } from '../park/park-look'
import { UiButton } from '../ui/Button'
import '../ui/styles.css'
import { GIRL_MAPS_AD } from './adCatalog'
import { ParkAdBoard3D } from './ParkAdBoard3D'
import { PremiumHudChip, PremiumMenuCard, PremiumShowcase } from './PremiumOffer'
import { RewardedAdModal } from './RewardedAdModal'
import './ads.css'

/**
 * Visual-system showcase for the Ad Display & Premium components:
 * 1. The 3D clay park noticeboard displaying Girl Maps
 * 2. The 30-second unskippable rewarded ad modal
 * 3. The tiny Premium HUD pill, Menu card, and full Premium showcase
 */
export function AdsPreviewPage() {
  const [look, setLook] = useState<ParkLook>('colour')
  const [night, setNight] = useState(false)
  const [adOpen, setAdOpen] = useState(false)
  const [adDuration, setAdDuration] = useState(30)
  const [lastEvent, setLastEvent] = useState<string | null>(null)

  return (
    <main className="vs-ads-preview">
      <header>
        <h1>Ads &amp; Premium</h1>
        <p>Cozy in-world 3D clay noticeboard, 30-second rewarded ad display (Girl Maps), and Premium offer components.</p>
      </header>

      <section className="vs-ads-preview-stage">
        <Canvas shadows dpr={[1, 2]} camera={{ fov: 30, position: [0.6, 2.2, 6.2], near: 0.1, far: 80 }}>
          <color attach="background" args={[night ? '#222b44' : look === 'clay' ? '#24252a' : '#eef1e2']} />
          <ParkLookContext.Provider value={look}>
            <ParkLanternLightsContext.Provider value={true}>
              <Environment resolution={128} frames={1} environmentIntensity={night ? 0.3 : 0.85}>
                <Lightformer form="rect" intensity={1.6} color="#fff4e0" position={[0, 8, 5]} target={[0, 1, 0]} scale={[12, 8, 1]} />
              </Environment>
              <hemisphereLight args={[night ? '#5a72a8' : '#fff6e4', '#7f9a5c', night ? 0.45 : 0.85]} />
              <directionalLight castShadow position={[4, 8, 6]} intensity={night ? 0.6 : 1.9} color={night ? '#9cb8f0' : '#ffe9cc'} />
              <OrbitControls makeDefault target={[0, 1.35, 0]} minDistance={3.2} maxDistance={11} />
              <ParkAdBoard3D
                position={[0, 0, 0]}
                lanternGlow={night ? 1 : 0.15}
                ad={GIRL_MAPS_AD}
                onSelect={() => setLastEvent(`Tapped 3D noticeboard → ${GIRL_MAPS_AD.name}`)}
              />
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <circleGeometry args={[4.5, 48]} />
                <meshStandardMaterial color={look === 'clay' ? '#4a4c54' : night ? '#485d3d' : '#b7d288'} roughness={0.95} />
              </mesh>
              <ContactShadows position={[0, 0.01, 0]} opacity={0.35} scale={8} blur={2.4} far={3} />
            </ParkLanternLightsContext.Provider>
          </ParkLookContext.Provider>
        </Canvas>
        <div className="vs-ads-preview-toolbar">
          <UiButton variant="secondary" onClick={() => setLook(l => (l === 'colour' ? 'clay' : 'colour'))}>
            Look: {look}
          </UiButton>
          <UiButton variant="secondary" onClick={() => setNight(n => !n)}>
            {night ? 'Night' : 'Day'}
          </UiButton>
        </div>
      </section>

      <section className="vs-ads-preview-panel">
        <h2>Rewarded Ad Display (Garden)</h2>
        <div className="vs-ads-preview-row">
          <UiButton variant="primary" onClick={() => { setAdDuration(30); setAdOpen(true) }}>
            Watch 30s Ad (Production)
          </UiButton>
          <UiButton variant="tertiary" onClick={() => { setAdDuration(5); setAdOpen(true) }}>
            Quick 5s Preview
          </UiButton>
        </div>
        {lastEvent && <p className="vs-ads-preview-note">{lastEvent}</p>}

        <h2>HUD Premium Chip</h2>
        <div className="vs-ads-preview-row">
          <PremiumHudChip onClick={() => setLastEvent('Tapped HUD Premium chip')} />
        </div>

        <h2>Menu Premium Card</h2>
        <PremiumMenuCard onClick={() => setLastEvent('Tapped Menu Premium card')} />

        <h2>Premium Screen</h2>
        <PremiumShowcase preview />
      </section>

      <RewardedAdModal
        open={adOpen}
        durationSeconds={adDuration}
        onComplete={() => {
          setAdOpen(false)
          setLastEvent('Ad finished — +25% growth reward claimed!')
        }}
      />
    </main>
  )
}
