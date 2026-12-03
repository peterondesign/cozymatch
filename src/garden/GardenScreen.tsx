import { useCallback, useEffect, useState } from 'react'
import { markSceneReady } from '../sceneLifecycle'
import { useGrocerStore } from '../store'
import { GARDEN_PLANTS, GARDEN_STAGES, plantStageUrl, stageIndex, type GardenPlantDef, type GardenPlantId } from './gardenCatalog'
import { GARDEN_RULES, formatCountdown, formatGrowth, formatRemaining, getPlantStatus, type PlantStatus } from './gardenLogic'
import { useGardenStore, type GardenResult } from './gardenStore'
import './garden.css'

const AD_DURATION_MS = 1600
const TICK_MS = 1000
const HALF_HOUR_MS = 30 * 60 * 1000
const TWO_HOURS_MS = 2 * 60 * 60 * 1000

type PrimaryCopy = { label: string; support: string; disabled: boolean }

function primaryCopy(def: GardenPlantDef, status: PlantStatus, remainingMs: number): PrimaryCopy {
  const primary = def.maintenance[0]
  switch (status) {
    case 'due': return { label: primary.verb, support: def.needs, disabled: false }
    case 'missed': return { label: `${primary.verb} now`, support: `You missed ${def.missed}`, disabled: false }
    case 'waiting': return { label: `Wait ${formatCountdown(remainingMs)}`, support: `Come back in ${formatRemaining(remainingMs)}.`, disabled: true }
    case 'ready': return { label: 'Harvest', support: 'Ready for harvesting', disabled: false }
    case 'harvested': return { label: 'Grow again', support: 'Ingredients added to inventory', disabled: false }
  }
}

function timeAgo(ms: number) {
  const minutes = Math.floor(ms / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours} h ago` : `${Math.floor(hours / 24)} d ago`
}

function PlantArt({ def, stage }: { def: GardenPlantDef; stage: number }) {
  const src = plantStageUrl(def.id, stage)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const label = `${def.name}, ${GARDEN_STAGES[stage]}`
  if (failedSrc === src) {
    return <div className="garden-plant-placeholder" role="img" aria-label={label}>
      <span>{def.icon}</span><small>{GARDEN_STAGES[stage]}</small>
    </div>
  }
  return <img key={src} className="garden-plant" src={src} alt={label} onError={() => setFailedSrc(src)} />
}

export function GardenScreen() {
  const plants = useGardenStore(state => state.plants)
  const coins = useGrocerStore(state => state.coins)
  const pantry = useGrocerStore(state => state.pantry)
  const [selectedId, setSelectedId] = useState<GardenPlantId>(GARDEN_PLANTS[0].id)
  const [now, setNow] = useState(() => useGardenStore.getState().now())
  const [historyOpen, setHistoryOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [adFor, setAdFor] = useState<GardenPlantId | null>(null)
  const [adProgress, setAdProgress] = useState(0)

  const refresh = useCallback(() => {
    const garden = useGardenStore.getState()
    garden.sync()
    setNow(garden.now())
  }, [])

  useEffect(() => {
    markSceneReady()
    refresh()
    const id = window.setInterval(refresh, TICK_MS)
    return () => window.clearInterval(id)
  }, [refresh])

  useEffect(() => {
    if (!adFor) return
    const started = performance.now()
    const id = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - started) / AD_DURATION_MS)
      setAdProgress(progress)
      if (progress < 1) return
      window.clearInterval(id)
      const result = useGardenStore.getState().watchAd(adFor)
      setNotice(result.ok ? null : result.reason ?? null)
      setAdFor(null)
      refresh()
    }, 50)
    return () => window.clearInterval(id)
  }, [adFor, refresh])

  const index = Math.max(0, GARDEN_PLANTS.findIndex(plant => plant.id === selectedId))
  const def = GARDEN_PLANTS[index]
  const plant = plants[def.id]
  const status = getPlantStatus(plant, now)
  const remaining = Math.max(0, plant.dueAt - now)
  const copy = primaryCopy(def, status, remaining)
  const stage = stageIndex(plant.growth)
  const adsLeft = GARDEN_RULES.adsPerPlantPerDay - plant.adsWatched
  const fullyGrown = status === 'ready' || status === 'harvested'
  const adAvailable = !fullyGrown && adsLeft > 0
  const canMaintain = status === 'due' || status === 'missed'
  const pantryTotal = Object.values(pantry).reduce((sum, count) => sum + count, 0)
  const lastActivity = plant.history[0]
  const signText = notice ?? lastActivity?.text ?? 'Tend this plant to help it grow.'
  const signTone = notice ? 'bad' : lastActivity?.tone ?? 'neutral'
  const nextLabel = status === 'waiting' ? formatCountdown(remaining)
    : status === 'due' || status === 'missed' ? (status === 'due' ? 'Now' : 'Overdue')
      : '—'
  const shownHistory = historyOpen ? plant.history : plant.history.slice(0, 3)

  const select = (step: number) => {
    setSelectedId(GARDEN_PLANTS[(index + step + GARDEN_PLANTS.length) % GARDEN_PLANTS.length].id)
    setNotice(null)
    setHistoryOpen(false)
  }
  const report = (result: GardenResult) => {
    setNotice(result.ok ? null : result.reason ?? 'Something went wrong.')
    refresh()
  }
  const onPrimary = () => {
    const garden = useGardenStore.getState()
    if (status === 'harvested') return report(garden.growAgain(def.id))
    if (status === 'ready') {
      const result = garden.harvest(def.id)
      if (result.ok && result.quantity) useGrocerStore.getState().addToPantry(def.pantryId, result.quantity)
      return report(result)
    }
    report(garden.maintain(def.id, def.maintenance[0].id))
  }

  return <main className="garden">
    <div className="garden-backdrop" aria-hidden="true" />
    <div className="topbar">
      <div className="garden-topbar-left">
        <a className="leave-button" href="/grocer">← Back to Shop</a>
        <div className="title-pill"><span>🌿</span> Matcha Garden</div>
      </div>
      <div className="coin-pill"><span>✦</span> {coins}<small className="garden-pantry">{pantryTotal} in pantry</small></div>
    </div>

    <div className="garden-tabs" role="tablist" aria-label="Ingredients">
      {GARDEN_PLANTS.map(entry => <button key={entry.id} role="tab" aria-selected={entry.id === def.id} className="garden-tab" onClick={() => { setSelectedId(entry.id); setNotice(null); setHistoryOpen(false) }}>
        <span aria-hidden="true">{entry.icon}</span> {entry.name}
      </button>)}
    </div>

    <button className="garden-arrow garden-arrow-left" aria-label="Previous ingredient" onClick={() => select(-1)}>‹</button>
    <button className="garden-arrow garden-arrow-right" aria-label="Next ingredient" onClick={() => select(1)}>›</button>

    <section className="garden-stage" aria-label={`${def.name} plot`}>
      <div className="garden-bed"><div className="garden-soil" /></div>
      <PlantArt key={def.id} def={def} stage={stage} />
      <div className={`garden-sign garden-sign-${signTone}`} role="status">{signText}</div>
    </section>

    <div className="garden-actions">
      <button className="garden-ad" onClick={() => { setNotice(null); setAdProgress(0); setAdFor(def.id) }} disabled={!adAvailable}>
        <span className="garden-ad-icon" aria-hidden="true">▶</span>
        <span><strong>Watch ad</strong><small>{adAvailable ? `+${GARDEN_RULES.adReward}% growth` : fullyGrown ? 'Fully grown' : 'Limit reached today'}</small></span>
      </button>
      <div className="garden-primary">
        <button className="garden-primary-button" onClick={onPrimary} disabled={copy.disabled}>{copy.label}</button>
        {canMaintain && def.maintenance.slice(1).map(action => <button key={action.id} className="garden-chip" onClick={() => report(useGardenStore.getState().maintain(def.id, action.id))}>{action.verb}</button>)}
        <p className="garden-support">{copy.support}</p>
      </div>
    </div>

    <aside className="garden-panel" aria-label={`${def.name} details`}>
      <header className="garden-panel-head">
        <span className="garden-panel-icon" aria-hidden="true">{def.icon}</span>
        <h2>{def.name}</h2>
      </header>
      <div className="garden-row"><span>Growth progress</span><strong className="garden-percent">{formatGrowth(plant.growth)}%</strong></div>
      <div className="garden-progress" role="progressbar" aria-label="Growth progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={plant.growth}><span style={{ width: `${plant.growth}%` }} /></div>
      <div className="garden-row garden-muted"><span>{formatGrowth(plant.growth)}% / 100%</span><span className="garden-stage-pill">{GARDEN_STAGES[stage]}</span></div>
      <div className="garden-row garden-next"><span>Next maintenance</span><strong>{nextLabel}</strong></div>
      <section className="garden-history">
        <div className="garden-row"><h3>Activity history</h3><span className="garden-count">{plant.history.length}</span></div>
        {plant.history.length === 0 ? <p className="garden-muted">No activity yet.</p> : <ul>
          {shownHistory.map(entry => <li key={`${entry.at}-${entry.text}`} className={`tone-${entry.tone}`}><span>{entry.text}</span><time>{timeAgo(now - entry.at)}</time></li>)}
        </ul>}
        {plant.history.length > 3 && <button className="garden-link" onClick={() => setHistoryOpen(!historyOpen)}>{historyOpen ? 'View less ▴' : 'View more ▾'}</button>}
      </section>
      <div className="garden-inventory">
        <span>Inventory</span>
        <strong>{pantry[def.pantryId] ?? 0}</strong>
        <span>{def.rewardName}</span>
      </div>
    </aside>

    {import.meta.env.DEV && <div className="garden-sim" aria-label="Simulation controls">
      <span>SIM</span>
      <button onClick={() => { useGardenStore.getState().advanceClock(HALF_HOUR_MS); refresh() }}>+30m</button>
      <button onClick={() => { useGardenStore.getState().advanceClock(TWO_HOURS_MS); refresh() }}>+2h</button>
      <button onClick={() => { useGardenStore.getState().missWindow(def.id); refresh() }}>Missed</button>
      <button onClick={() => { useGardenStore.getState().reset(); setNotice(null); refresh() }}>Reset</button>
    </div>}

    {adFor && <div className="garden-ad-overlay" role="dialog" aria-modal="true" aria-label="Simulated garden ad">
      <div className="garden-ad-card">
        <span className="garden-ad-badge">Simulated Garden Ad</span>
        <h2>Sunbeam Tea Kettle Co.</h2>
        <p>Brewing warm moments for your cozy tea shop…</p>
        <div className="garden-ad-bar"><span style={{ width: `${adProgress * 100}%` }} /></div>
        <small>Granting +{GARDEN_RULES.adReward}% growth…</small>
      </div>
    </div>}
  </main>
}
