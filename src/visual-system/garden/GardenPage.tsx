import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useState } from 'react'
import '../ui/styles.css'
import './garden.css'
import type { ParkLook } from '../park/park-look'
import { GARDEN_INGREDIENTS } from './garden-ingredients'
import { GardenScene } from './GardenScene'
import { GARDEN_PLANTS, GARDEN_STAGES, stageIndex, type GardenPlantId } from '../../garden/gardenCatalog'
import { useGardenStore } from '../../garden/gardenStore'
import { useGrocerStore } from '../../store'
import { formatGrowth, getPlantStatus } from '../../garden/gardenLogic'
import { playSfx } from '../../sfx'
import { GameHudBar } from '../../game/GameHudBar'
import { useGameStore } from '../../game/gameStore'

const LOOKS: { id: ParkLook; label: string }[] = [
  { id: 'colour', label: 'Colour' },
  { id: 'clay', label: 'Clay' },
]

/** Design-system Garden showcase: handcrafted planter box, soil, small shovel & 13-ingredient 3-stage swiper. */
export function GardenPage({ playable = false }: { playable?: boolean }) {
  const [look, setLook] = useState<ParkLook>('colour')
  const [index, setIndex] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const [now, setNow] = useState(() => useGardenStore.getState().now())
  const menuOpen = useGameStore(state => state.menuOpen)
  const activeLook = playable ? 'colour' : look
  const plants = useGardenStore(state => state.plants)
  const syncGarden = useGardenStore(state => state.sync)
  const maintain = useGardenStore(state => state.maintain)
  const harvest = useGardenStore(state => state.harvest)
  const growAgain = useGardenStore(state => state.growAgain)
  const addToPantry = useGrocerStore(state => state.addToPantry)

  const current = GARDEN_INGREDIENTS[index]
  const matchingPlant = GARDEN_PLANTS.find(plant =>
    (plant.id === 'matcha' && current.id === 'matcha-powder') ||
    (plant.id === 'strawberry' && current.id === 'strawberries') ||
    (plant.id === 'blueberry' && current.id === 'blueberries') ||
    (plant.id === 'peach' && current.id === 'peach-slices') ||
    (plant.id === 'tea' && current.id === 'tea') ||
    (plant.id === 'honey' && current.id === 'honey')
  )
  const plantProgress = matchingPlant ? plants[matchingPlant.id as GardenPlantId] : null
  const status = plantProgress ? getPlantStatus(plantProgress, now) : null
  const growth = plantProgress?.growth ?? 0

  useEffect(() => {
    syncGarden()
  }, [syncGarden])

  useEffect(() => {
    if (playable && menuOpen) return
    const updateNow = () => setNow(useGardenStore.getState().now())
    updateNow()
    const id = window.setInterval(updateNow, 1000)
    return () => window.clearInterval(id)
  }, [menuOpen, playable])

  const prev = useCallback(() => {
    setIndex(i => (i - 1 + GARDEN_INGREDIENTS.length) % GARDEN_INGREDIENTS.length)
  }, [])

  const next = useCallback(() => {
    setIndex(i => (i + 1) % GARDEN_INGREDIENTS.length)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (playable && menuOpen) return
      if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'ArrowRight') next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen, next, playable, prev])

  const handlePrimaryAction = useCallback(() => {
    if (!matchingPlant) {
      setNotice('This ingredient is available in the visual stage reference, but it is not yet a growable game plant.')
      return
    }
    const garden = useGardenStore.getState()
    const currentStatus = getPlantStatus(garden.plants[matchingPlant.id], garden.now())
    if (currentStatus === 'ready') {
      const result = harvest(matchingPlant.id)
      if (result.ok) {
        addToPantry(matchingPlant.pantryId, matchingPlant.harvestYield)
        playSfx('checkout')
        setNotice(`Harvested ${matchingPlant.harvestYield} ${matchingPlant.rewardName}.`)
      } else {
        setNotice(result.reason ?? null)
      }
      return
    }
    if (currentStatus === 'harvested') {
      const result = growAgain(matchingPlant.id)
      setNotice(result.ok ? 'Growing again.' : result.reason ?? null)
      return
    }
    const result = maintain(matchingPlant.id, matchingPlant.maintenance[0].id)
    if (result.ok) {
      playSfx('addToCart')
      setNotice(`${matchingPlant.maintenance[0].done}.`)
    } else {
      setNotice(result.reason ?? null)
    }
  }, [addToPantry, growAgain, harvest, maintain, matchingPlant])

  return (
    <div className={`vs-garden vs-garden--${activeLook}${playable ? ' vs-garden--playable' : ''}`}>
      <header className="vs-garden-bar">
        {!playable && <div>
          <h1 className="vs-garden-title">Garden</h1>
          <p className="vs-garden-sub">
            Wooden planter box, sculpted soil, small shovel &amp; 3-stage ingredient growth swiper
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

      <div className="vs-garden-stage">
        <div className="vs-garden-stage-labels" aria-hidden="true">
          {current.stages.map((label, sIdx) => (
            <span key={label} className="vs-garden-stage-pill">
              Stage {sIdx + 1}: {label}
            </span>
          ))}
        </div>

        <Canvas
          frameloop={playable && menuOpen ? 'never' : 'always'}
          shadows="soft"
          dpr={playable ? [1, 1.25] : [1, 2]}
          camera={{ fov: 32, near: 0.2, far: 60, position: [0, 3.1, 6.2] }}
          gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
          role="img"
          aria-label={`Garden planter box showing 3 stages of ${current.name}`}
        >
          <GardenScene look={activeLook} ingredientId={current.id} />
        </Canvas>
      </div>

      <footer className="vs-garden-swiper">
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
        {matchingPlant && plantProgress && (
          <div className="vs-garden-live-row">
            <button type="button" className="vs-garden-live-btn" onClick={handlePrimaryAction}>
              {status === 'ready'
                ? 'Harvest'
                : status === 'harvested'
                  ? 'Grow Again'
                  : matchingPlant.maintenance[0].verb}
            </button>
            <span className="vs-garden-live-progress">
              {formatGrowth(growth)}% · {GARDEN_STAGES[stageIndex(growth)]}
            </span>
          </div>
        )}
        {notice && (
          <div className="vs-garden-notice" role="status">
            {notice}
          </div>
        )}
      </footer>
    </div>
  )
}
