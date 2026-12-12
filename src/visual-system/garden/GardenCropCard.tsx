import type { GardenPlantDef } from '../../garden/gardenCatalog'
import { GARDEN_STAGES, stageIndex } from '../../garden/gardenCatalog'
import { formatCountdown, formatGrowth, formatRemaining, GARDEN_RULES, type PlantProgress, type PlantStatus } from '../../garden/gardenLogic'
import { formatInGameTimestamp } from '../../game/gameClock'
import { UiButton } from '../ui/Button'

/**
 * One crop in the garden list: how far along it is, what it needs and when, and the actions that
 * move it on (care, a rewarded ad, harvest), with its recent activity folded away underneath.
 */
export function GardenCropCard({
  def,
  plant,
  status,
  now,
  selected,
  adBusy,
  adFree,
  onSelect,
  onCare,
  onAd,
  onHarvest,
  onGrowAgain,
}: {
  def: GardenPlantDef
  plant: PlantProgress
  status: PlantStatus
  now: number
  selected: boolean
  adBusy: boolean
  adFree?: boolean
  onSelect: () => void
  onCare: (actionId: string) => void
  onAd: () => void
  onHarvest: () => void
  onGrowAgain: () => void
}) {
  const care = def.maintenance[0]
  const adsLeft = Math.max(0, GARDEN_RULES.adsPerPlantPerDay - plant.adsWatched)
  const growing = status !== 'ready' && status !== 'harvested'
  const recentHistory = plant.history.slice(0, GARDEN_RULES.historyLimit)
  const nextAt = formatInGameTimestamp(plant.dueAt)
  const message =
    status === 'due' ? def.needs
      : status === 'missed' ? `Missed ${def.missed}. Care for it now to get back on track.`
        : status === 'waiting' ? `Next ${care.verb.toLowerCase()} at ${nextAt} (${formatRemaining(plant.dueAt - now)} in-game)`
          : status === 'ready' ? `Ready to harvest: ${def.harvestYield} ${def.rewardName}`
            : 'Harvested. Plant it again when you are ready.'

  return (
    <article
      className={`vs-crop is-${status}${selected ? ' is-selected' : ''}`}
      onClick={onSelect}
      aria-label={`${def.name}, ${formatGrowth(plant.growth)}% grown`}
    >
      <header className="vs-crop-head">
        <span className="vs-crop-icon" aria-hidden>{def.icon}</span>
        <div className="vs-crop-title">
          <strong>{def.name}</strong>
          <small>{status === 'harvested' ? 'Picked' : GARDEN_STAGES[stageIndex(plant.growth)]}</small>
        </div>
        <span className="vs-crop-growth">{formatGrowth(plant.growth)}%</span>
      </header>

      <div className="vs-crop-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={plant.growth}>
        <b style={{ width: `${plant.growth}%` }} />
        {[25, 50, 75].map(mark => <i key={mark} style={{ left: `${mark}%` }} />)}
      </div>

      <p className="vs-crop-status">{message}</p>

      <div className="vs-crop-actions" onClick={event => event.stopPropagation()}>
        {status === 'ready' && (
          <UiButton variant="primary" onClick={onHarvest}>Harvest +{def.harvestYield}</UiButton>
        )}
        {status === 'harvested' && (
          <UiButton variant="secondary" onClick={onGrowAgain}>Plant again</UiButton>
        )}
        {(status === 'due' || status === 'missed') && (
          <>
            {def.maintenance.map((action, idx) => (
              <UiButton
                key={action.id}
                variant={idx === 0 ? 'primary' : 'secondary'}
                onClick={() => onCare(action.id)}
              >
                {action.verb}
              </UiButton>
            ))}
          </>
        )}
        {status === 'waiting' && (
          <UiButton variant="secondary" disabled aria-label={`${care.verb} available at ${nextAt}`}>
            {care.verb} at {nextAt} · {formatCountdown(plant.dueAt - now)}
          </UiButton>
        )}
        {growing && (
          <UiButton variant="tertiary" className="vs-crop-ad" disabled={adBusy || adsLeft === 0} onClick={onAd}>
            {adBusy ? 'Ad playing…' : adsLeft === 0 ? 'No boosts left today' : `${adFree ? 'PRO boost' : 'Watch ad'} +${GARDEN_RULES.adReward}% · ${adsLeft} left`}
          </UiButton>
        )}
      </div>

      {recentHistory.length > 0 && (
        <details className="vs-crop-history" onClick={event => event.stopPropagation()}>
          <summary>Activity ({recentHistory.length})</summary>
          <ul>
            {recentHistory.map(entry => (
              <li key={`${entry.at}-${entry.text}`} className={`is-${entry.tone}`}>
                <time>{formatInGameTimestamp(entry.at)}</time>
                {entry.text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  )
}
