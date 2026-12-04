import { useState } from 'react'
import cafeSceneBg from '../assets/cafe-scene-bg.png'
import pinkFlowerImg from '../assets/personalise/pink-flower.png'
import lanternImg from '../assets/personalise/lantern.png'
import stripedAwningImg from '../assets/personalise/striped-awning.png'
import hangingSignImg from '../assets/personalise/hanging-sign.png'
import matchaBowlWhiskImg from '../assets/personalise/matcha-bowl-whisk.png'
import {
  BackButton,
  CheckmarkIcon,
  CoinBadgePill,
  PaintbrushIcon,
  PriceTag,
} from './UiChromeIcons'

const CAROUSEL_ITEMS = [
  { id: 'flower', name: 'Pink Hydrangea', img: pinkFlowerImg, price: 90 },
  { id: 'lantern', name: 'Warm Lantern', img: lanternImg, price: 110 },
  { id: 'awning', name: 'Striped Awning', img: stripedAwningImg, price: 120 },
  { id: 'sign', name: 'Hanging Cafe Sign', img: hangingSignImg, price: 150 },
  { id: 'bowl', name: 'Matcha Bowl & Whisk', img: matchaBowlWhiskImg, price: 80 },
]

export function PersonaliseCard() {
  const [selectedId, setSelectedId] = useState('awning')
  const selectedItem = CAROUSEL_ITEMS.find(item => item.id === selectedId) ?? CAROUSEL_ITEMS[2]

  return (
    <article className="cozy-ui-screen-card cozy-ui-personalise-card" aria-label="Personalise Screen">
      {/* Background Café View */}
      <div className="cozy-ui-personalise-backdrop">
        <img src={cafeSceneBg} alt="" className="cozy-ui-personalise-bg-img" aria-hidden="true" />
      </div>

      {/* Top Header Bar Overlay */}
      <header className="cozy-ui-card-header cozy-ui-card-header--overlay">
        <BackButton label="Back to cafe" />
        <div className="cozy-ui-card-title-group">
          <div className="cozy-ui-card-title-row">
            <PaintbrushIcon size={24} />
            <h2 className="cozy-ui-card-title">Personalise</h2>
          </div>
          <p className="cozy-ui-card-subtitle">Decorate your café your way.</p>
        </div>
        <CoinBadgePill amount={471} />
      </header>

      {/* Floating Selected Item Preview Card */}
      <div className="cozy-ui-floating-preview-card" aria-label={`Preview ${selectedItem.name}`}>
        <div className="cozy-ui-floating-preview-art">
          <img src={selectedItem.img} alt={selectedItem.name} className="cozy-ui-floating-preview-img" />
        </div>
        <h3 className="cozy-ui-floating-preview-title">{selectedItem.name}</h3>
        <div className="cozy-ui-floating-preview-price">
          <PriceTag amount={selectedItem.price} />
        </div>
        <button type="button" className="cozy-ui-action-btn cozy-ui-action-btn--apply">
          Apply
        </button>
      </div>

      {/* Bottom Carousel Shelf Dock */}
      <div className="cozy-ui-carousel-dock">
        <button type="button" className="cozy-ui-carousel-nav-btn" aria-label="Previous decoration item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4a2e1c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        <div className="cozy-ui-carousel-slots" role="radiogroup" aria-label="Decoration items">
          {CAROUSEL_ITEMS.map(item => {
            const isSelected = item.id === selectedId
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedId(item.id)}
                className={`cozy-ui-carousel-slot ${isSelected ? 'is-selected' : ''}`}
                title={item.name}
              >
                <img src={item.img} alt={item.name} className="cozy-ui-carousel-item-img" />
                {isSelected && (
                  <span className="cozy-ui-slot-check-badge" aria-label="Selected">
                    <CheckmarkIcon size={12} color="#fff" />
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <button type="button" className="cozy-ui-carousel-nav-btn" aria-label="Next decoration item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4a2e1c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </div>
    </article>
  )
}
