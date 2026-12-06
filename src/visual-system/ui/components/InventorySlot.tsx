import { WarningBadge } from './UiChromeIcons'

export type InventoryBarTone = 'green' | 'olive' | 'orange' | 'red'

export type InventorySlotProps = {
  name: string
  count: number
  total: number
  image: string
  barTone: InventoryBarTone
  warning?: boolean
}

export function InventorySlot({
  name,
  count,
  total,
  image,
  barTone,
  warning = false,
}: InventorySlotProps) {
  const safeTotal = Math.max(1, total)
  const safeCount = Math.max(0, Math.min(safeTotal, count))
  const percentage = Math.round((safeCount / safeTotal) * 100)
  const isOutOfStock = safeCount === 0

  return (
    <div className={`cozy-ui-inventory-item-card${isOutOfStock ? ' is-out-of-stock' : ''}`}>
      <div className="cozy-ui-inventory-item-art">
        <img src={image} alt={name} className="cozy-ui-inventory-item-img" />
        {isOutOfStock && <span className="cozy-ui-inventory-out-overlay">Out of stock</span>}
      </div>

      <div className="cozy-ui-inventory-item-info">
        <div className="cozy-ui-inventory-item-header">
          <span className="cozy-ui-inventory-item-name">{name}</span>
          <span className="cozy-ui-inventory-item-count">
            {safeCount} / {safeTotal}
          </span>
        </div>

        <div className="cozy-ui-inventory-bar-wrapper">
          <div
            className="cozy-ui-inventory-bar-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={safeTotal}
            aria-valuenow={safeCount}
            aria-label={`${name} ${safeCount} of ${safeTotal}`}
          >
            <div
              className={`cozy-ui-inventory-bar-fill cozy-ui-inventory-bar-fill--${barTone}`}
              style={{ width: `${percentage}%` }}
            />
          </div>
          {(warning || isOutOfStock) && <WarningBadge />}
        </div>
      </div>
    </div>
  )
}
