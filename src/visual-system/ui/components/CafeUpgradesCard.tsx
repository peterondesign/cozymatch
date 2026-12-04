import starterStandImg from '../assets/stands/starter-stand.png'
import matchaCafeImg from '../assets/stands/matcha-cafe.png'
import teaHouseImg from '../assets/stands/tea-house.png'
import {
  BackButton,
  CheckmarkIcon,
  CoinBadgePill,
  LeafSproutIcon,
  LockIcon,
  PriceTag,
} from './UiChromeIcons'

export function CafeUpgradesCard() {
  return (
    <article className="cozy-ui-screen-card cozy-ui-upgrades-card" aria-label="Café Upgrades">
      {/* Modal Header Bar */}
      <header className="cozy-ui-card-header">
        <BackButton label="Back to cafe" />
        <div className="cozy-ui-card-title-group">
          <div className="cozy-ui-card-title-row">
            <LeafSproutIcon size={24} />
            <h2 className="cozy-ui-card-title">Café Upgrades</h2>
          </div>
          <p className="cozy-ui-card-subtitle">Grow your café and unlock more recipes.</p>
        </div>
        <CoinBadgePill amount={471} />
      </header>

      {/* Stand Progression Showcase */}
      <div className="cozy-ui-upgrades-grid">
        {/* Stand 1 */}
        <div className="cozy-ui-stand-column">
          <div className="cozy-ui-stand-art-frame">
            <img src={starterStandImg} alt="Starter Stand" className="cozy-ui-stand-img" />
          </div>
          <h3 className="cozy-ui-stand-title">Starter Stand</h3>
          <div className="cozy-ui-stand-action-slot">
            <button type="button" className="cozy-ui-action-btn cozy-ui-action-btn--equipped">
              <CheckmarkIcon size={14} color="#315017" />
              <span>Equipped</span>
            </button>
          </div>
        </div>

        {/* Step Indicator Arrow */}
        <div className="cozy-ui-progression-arrow" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#d5be9b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </div>

        {/* Stand 2 */}
        <div className="cozy-ui-stand-column">
          <div className="cozy-ui-stand-art-frame">
            <img src={matchaCafeImg} alt="Matcha Café" className="cozy-ui-stand-img" />
          </div>
          <h3 className="cozy-ui-stand-title">Matcha Café</h3>
          <div className="cozy-ui-stand-price">
            <PriceTag amount={300} />
          </div>
          <div className="cozy-ui-stand-action-slot">
            <button type="button" className="cozy-ui-action-btn cozy-ui-action-btn--purchase">
              <span>Purchase</span>
            </button>
          </div>
        </div>

        {/* Step Indicator Arrow */}
        <div className="cozy-ui-progression-arrow" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#d5be9b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </div>

        {/* Stand 3 */}
        <div className="cozy-ui-stand-column">
          <div className="cozy-ui-stand-art-frame">
            <img src={teaHouseImg} alt="Tea House" className="cozy-ui-stand-img" />
          </div>
          <h3 className="cozy-ui-stand-title">Tea House</h3>
          <div className="cozy-ui-stand-price">
            <PriceTag amount={800} />
          </div>
          <div className="cozy-ui-stand-action-slot">
            <button type="button" className="cozy-ui-action-btn cozy-ui-action-btn--locked" disabled aria-label="Locked">
              <LockIcon size={16} />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
