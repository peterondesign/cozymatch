import { PerformanceMonitor } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useRef, useState } from 'react'
import { markSceneReady } from '../../sceneLifecycle'
import { ClarityR3FMirror } from '../../clarityCanvasMirror'
import { getSceneDpr, isMobileViewport, isPortraitViewport } from '../../mobilePerf'
import '../ui/styles.css'
import './garden.css'
import type { ParkLook } from '../park/park-look'
import { GARDEN_INGREDIENTS, type GardenStage } from './garden-ingredients'
import { GardenScene, resolveCareTool, type CareToolKind } from './GardenScene'
import { GARDEN_PLANTS, GARDEN_STAGES, stageIndex, type GardenPlantDef, type GardenPlantId } from '../../garden/gardenCatalog'
import { useGardenStore } from '../../garden/gardenStore'
import { useGrocerStore } from '../../store'
import { GARDEN_RULES, getPlantStatus } from '../../garden/gardenLogic'
import { playSfx } from '../../sfx'
import { RewardedAdModal } from '../ads/RewardedAdModal'
import { REWARDED_AD_SECONDS } from '../ads/adCatalog'
import { GardenCropCard } from './GardenCropCard'
import { GameHudBar } from '../../game/GameHudBar'
import { useGameStore } from '../../game/gameStore'
import { STOCK_CAPACITY } from '../../game/gameData'
import * as THREE from 'three'

const LOOKS: { id: ParkLook; label: string }[] = [
  { id: 'colour', label: 'Colour' },
  { id: 'clay', label: 'Clay' },
]

/** The 3D botanical/source model that shows each growable crop */
const CROP_INGREDIENT: Record<GardenPlantId, string> = {
  matcha: 'matcha-powder',
  strawberry: 'strawberries',
  blueberry: 'blueberries',
  peach: 'peach-slices',
  tea: 'tea',
  honey: 'honey',
  banana: 'banana',
  mango: 'mango',
  watermelon: 'watermelon',
  sugar: 'sugar-syrup',
  milk: 'oat-milk',
  water: 'water',
  ice: 'ice-cubes',
}

/** Maps exact 0..100% crop growth onto all 5 living botanical stages (0..4). */
function visualStage(growth: number, harvested: boolean): GardenStage {
  if (harvested) return 0
  return stageIndex(growth) as GardenStage
}

/**
 * The garden. Playable: every crop with its growth, care countdown, rewarded ad, harvest and
 * activity, beside a planter showing the selected crop at its real stage. In the visual system it
 * also keeps the 13-ingredient, 3-stage reference swiper.
 */
export function GardenPage({ playable = false }: { playable?: boolean }) {
  const [look, setLook] = useState<ParkLook>('colour')
  const [dpr, setDpr] = useState(() => getSceneDpr(playable)[1])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<GardenPlantId>('matcha')
  const [notice, setNotice] = useState<string | null>(null)
  const [adPlant, setAdPlant] = useState<GardenPlantDef | null>(null)
  const [careKey, setCareKey] = useState(0)
  const [activeCare, setActiveCare] = useState<{
    def: GardenPlantDef
    actionId: string
    verb: string
    tool: CareToolKind
  } | null>(null)
  const isPro = useGameStore(s => s.isPro)
  const [harvestCelebration, setHarvestCelebration] = useState<{
    id: number
    icon: string
    name: string
    added: number
    total: number
  } | null>(null)
  const [now, setNow] = useState(() => useGardenStore.getState().now())
  const menuOpen = useGameStore(state => state.menuOpen)
  const activeLook = playable ? 'colour' : look
  const plants = useGardenStore(state => state.plants)
  const syncGarden = useGardenStore(state => state.sync)
  const addToPantry = useGrocerStore(state => state.addToPantry)
  const clarityMirrorRef = useRef<HTMLImageElement | null>(null)

  const current = GARDEN_INGREDIENTS[index]
  const selectedPlant = plants[selected]

  // Passive growth, daily ad resets and missed windows catch up every second
  useEffect(() => {
    if (playable && menuOpen) return
    const tick = () => {
      syncGarden()
      setNow(useGardenStore.getState().now())
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [menuOpen, playable, syncGarden])

  const prev = useCallback(() => {
    setIndex(i => (i - 1 + GARDEN_INGREDIENTS.length) % GARDEN_INGREDIENTS.length)
  }, [])

  const next = useCallback(() => {
    setIndex(i => (i + 1) % GARDEN_INGREDIENTS.length)
  }, [])

  useEffect(() => {
    if (playable) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'ArrowRight') next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, playable, prev])

  const say = useCallback((text: string | null | undefined) => setNotice(text ?? null), [])

  const care = useCallback((def: GardenPlantDef, actionId: string) => {
    const result = useGardenStore.getState().maintain(def.id, actionId)
    if (!result.ok) return say(result.reason)
    playSfx('addToCart')
    if (actionId === 'water') useGameStore.getState().recordEvent('water_crop')
    useGameStore.getState().recordEvent('maintain_garden', 1)
    say(`${def.maintenance.find(a => a.id === actionId)?.done ?? 'Tended'}: ${def.name} are growing happily.`)
  }, [say])

  const completeAd = useCallback((target: GardenPlantDef) => {
    setAdPlant(null)
    const result = useGardenStore.getState().watchAd(target.id)
    if (!result.ok) return say(result.reason)
    playSfx('addToCart')
    say(`${target.name} got a +${GARDEN_RULES.adReward}% growth boost!`)
  }, [say])

  const harvest = useCallback((def: GardenPlantDef) => {
    const room = STOCK_CAPACITY - (useGrocerStore.getState().pantry[def.pantryId] ?? 0)
    if (room < def.harvestYield) return say(`Use ${def.harvestYield - room} ${def.rewardName} first. Your crop will wait.`)
    const result = useGardenStore.getState().harvest(def.id)
    if (!result.ok) return say(result.reason)
    const added = addToPantry(def.pantryId, def.harvestYield)
    if (!added.ok) return say(added.message)
    useGameStore.getState().markHarvest(def.pantryId)
    const total = useGrocerStore.getState().pantry[def.pantryId] ?? def.harvestYield
    playSfx('levelUp')
    useGameStore.getState().recordEvent('harvest_garden', 1)
    setHarvestCelebration({
      id: Date.now(),
      icon: def.icon,
      name: def.name,
      added: def.harvestYield,
      total,
    })
    window.setTimeout(() => {
      setHarvestCelebration(prev => (prev && Date.now() - prev.id >= 3400 ? null : prev))
    }, 3600)
    say(`Harvested +${def.harvestYield} ${def.rewardName} — ${total} now in pantry!`)
  }, [addToPantry, say])

  const growAgain = useCallback((def: GardenPlantDef) => {
    const result = useGardenStore.getState().growAgain(def.id)
    say(result.ok ? `${def.name} planted again.` : result.reason)
  }, [say])

  const cropList = (
    <aside className="vs-garden-crops" aria-label="Your crops" inert={!!activeCare}>
      <h2>Your garden</h2>
      {GARDEN_PLANTS.map(def => (
        <GardenCropCard
          key={def.id}
          def={def}
          plant={plants[def.id]}
          status={getPlantStatus(plants[def.id], now)}
          now={now}
          selected={selected === def.id}
          adBusy={adPlant !== null}
          adFree={isPro}
          onSelect={() => setSelected(def.id)}
          onCare={actionId => {
            setSelected(def.id)
            const action = def.maintenance.find(a => a.id === actionId)
            setActiveCare({
              def,
              actionId,
              verb: action?.verb ?? 'Tending',
              tool: resolveCareTool(def.id, actionId),
            })
            setCareKey(k => k + 1)
          }}
          onAd={() => { setSelected(def.id); if (isPro) completeAd(def); else setAdPlant(def) }}
          onHarvest={() => { setSelected(def.id); harvest(def) }}
          onGrowAgain={() => { setSelected(def.id); growAgain(def) }}
        />
      ))}
      {notice && <p className="vs-garden-notice" role="status">{notice}</p>}
    </aside>
  )

  const selectedStage = visualStage(selectedPlant.growth, selectedPlant.harvested)
  const selectedDef = GARDEN_PLANTS.find(p => p.id === selected)
  const selectedIng = GARDEN_INGREDIENTS.find(item => item.id === CROP_INGREDIENT[selected])
  const selectedStageLabel = selectedPlant.harvested
    ? 'Harvested'
    : (selectedIng?.stages[selectedStage] ?? GARDEN_STAGES[selectedStage])

  return (
    <div className={`vs-garden vs-garden--${activeLook}${playable ? ' vs-garden--playable' : ''}`}>
      <header className="vs-garden-bar">
        {!playable && <div>
          <h1 className="vs-garden-title">Garden</h1>
          <p className="vs-garden-sub">
            Wooden planter box, sculpted soil, small shovel, 3-stage ingredient swiper and the crop cards
          </p>
        </div>}

        <div className="vs-garden-header-right">
          {playable && <GameHudBar showExitToPark />}
          {!playable && <div className="vs-garden-toggle" role="group" aria-label="Surface look">
            {LOOKS.map(option => (
              <button
                key={option.id}
                type="button"
                aria-pressed={look === option.id}
                onClick={() => setLook(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>}
        </div>
      </header>

      <div className="vs-garden-main">
        <div className="vs-garden-stage">
          {!playable && (
            <div className="vs-garden-stage-labels" aria-hidden="true">
              {current.stages.map((label, sIdx) => (
                <span key={label} className="vs-garden-stage-pill">
                  Stage {sIdx + 1}: {label}
                </span>
              ))}
            </div>
          )}

          {playable && (
            <div className="vs-garden-live-stage" aria-live="polite">
              <span className="vs-garden-live-stage-icon" aria-hidden="true">{selectedDef?.icon}</span>
              <div className="vs-garden-live-stage-text">
                <strong>{selectedDef?.name} · {selectedStageLabel}</strong>
                <div className="vs-garden-live-stage-dots" aria-label={`Growth stage ${selectedStage + 1} of 5`}>
                  {[0, 1, 2, 3, 4].map(st => (
                    <i key={st} className={st <= selectedStage && !selectedPlant.harvested ? 'is-reached' : ''} />
                  ))}
                  <span>Stage {selectedStage + 1}/5</span>
                </div>
              </div>
            </div>
          )}

          {playable && (
            <img
              ref={clarityMirrorRef}
              className="cozy-clarity-canvas-mirror"
              data-clarity-unmask="true"
              aria-hidden="true"
              alt=""
              hidden
            />
          )}
          <Canvas
            frameloop={playable && menuOpen ? 'never' : 'always'}
            shadows={isMobileViewport() ? true : 'soft'}
            dpr={isMobileViewport() ? Math.min(dpr, 1.5) : dpr}
            camera={{ fov: isPortraitViewport() ? 44 : 32, near: 0.2, far: 60, position: playable ? [0, 3.9, 8.6] : [0, 3.2, 6.8] }}
            gl={{ alpha: !playable, antialias: true, preserveDrawingBuffer: !playable, powerPreference: isMobileViewport() ? 'default' : 'high-performance' }}
            onCreated={({ gl }) => {
              gl.outputColorSpace = THREE.SRGBColorSpace
              gl.toneMapping = THREE.ACESFilmicToneMapping
              gl.toneMappingExposure = 1
              gl.domElement.addEventListener('webglcontextlost', event => {
                event.preventDefault()
                console.warn('[GardenPage] WebGL context lost')
              })
              if (playable) requestAnimationFrame(() => requestAnimationFrame(markSceneReady))
            }}
            role="img"
            aria-label={playable ? `Garden planter with ${selectedDef?.name} (${selectedStageLabel})` : `Garden planter box showing 5 stages of ${current.name}`}
          >
            {playable && <ClarityR3FMirror targetRef={clarityMirrorRef} />}
            <PerformanceMonitor
              onDecline={() => setDpr(value => Math.max(isMobileViewport() ? 1 : 0.75, value - 0.25))}
              onIncline={() => setDpr(value => Math.min(getSceneDpr(playable)[1], value + 0.25))}
            />
            <GardenScene
              look={activeLook}
              ingredientId={playable ? CROP_INGREDIENT[selected] : current.id}
              stage={playable ? selectedStage : undefined}
              careKey={activeCare ? careKey : 0}
              careTool={activeCare?.tool ?? 'water'}
              onCareComplete={() => {
                if (activeCare) care(activeCare.def, activeCare.actionId)
                setActiveCare(null)
              }}
            />
          </Canvas>

          {activeCare && (
            <button className="garden-pour-cancel" onClick={() => setActiveCare(null)}>
              {activeCare.verb}: {activeCare.def.name} · Cancel
            </button>
          )}
          {harvestCelebration && (
            <div key={harvestCelebration.id} className="vs-garden-harvest-banner" role="status" aria-live="polite">
              <div className="vs-garden-harvest-burst" aria-hidden="true">✨ {harvestCelebration.icon} ✨</div>
              <div className="vs-garden-harvest-body">
                <strong>Harvested +{harvestCelebration.added} {harvestCelebration.name}!</strong>
                <div className="vs-garden-pantry-mini">
                  <span>Pantry inventory</span>
                  <div className="vs-garden-pantry-track">
                    <div
                      className="vs-garden-pantry-fill"
                      style={{ width: `${Math.min(100, Math.round((harvestCelebration.total / STOCK_CAPACITY) * 100))}%` }}
                    />
                  </div>
                  <b>{harvestCelebration.total}</b>
                </div>
              </div>
            </div>
          )}
        </div>

        {cropList}
      </div>

      {!playable && <footer className="vs-garden-swiper">
        <div className="vs-garden-swiper-nav">
          <button type="button" className="vs-garden-nav-btn" onClick={prev} aria-label="Previous ingredient">
            ◀ Prev
          </button>
          <div className="vs-garden-current-name">
            {index + 1} / {GARDEN_INGREDIENTS.length} · {current.name}
          </div>
          <button type="button" className="vs-garden-nav-btn" onClick={next} aria-label="Next ingredient">
            Next ▶
          </button>
        </div>

        <div className="vs-garden-pills" role="group" aria-label="Select ingredient">
          {GARDEN_INGREDIENTS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className="vs-garden-pill"
              aria-pressed={idx === index}
              onClick={() => setIndex(idx)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </footer>}

      <RewardedAdModal
        open={!isPro && adPlant !== null}
        durationSeconds={REWARDED_AD_SECONDS}
        rewardLabel={`Claim +${GARDEN_RULES.adReward}% growth`}
        onComplete={() => { if (adPlant) completeAd(adPlant) }}
        onPremiumClick={playable ? () => {
          setAdPlant(null)
          useGameStore.getState().openMenu('premium')
        } : undefined}
      />
    </div>
  )
}
