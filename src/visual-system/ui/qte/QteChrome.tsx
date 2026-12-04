import type { ReactNode } from 'react'
import stepBowlPng from '../assets/qte/png-atoms/step-bowl.png'
import stepSifterPng from '../assets/qte/png-atoms/step-sifter.png'
import stepDropPng from '../assets/qte/png-atoms/step-drop.png'
import stepWhiskPng from '../assets/qte/png-atoms/step-whisk.png'
import stepCupPng from '../assets/qte/png-atoms/step-cup.png'
import stepLeafPng from '../assets/qte/png-atoms/step-leaf.png'

export function RecipeOrderHeader({
  recipeName = 'Traditional Hot Matcha',
  customerName = 'Kenji',
}: {
  recipeName?: string
  customerName?: string
}) {
  return (
    <div className="cozy-qte-order-header" aria-label={`Recipe: ${recipeName} for ${customerName}`}>
      <div className="cozy-qte-order-icon-slot">
        {/* Matcha Bowl Icon */}
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <ellipse cx="16" cy="12" rx="10" ry="3.5" fill="#8da44b" stroke="#52351c" strokeWidth="1.5" />
          <path d="M6 12C6.5 22 25.5 22 26 12" fill="#718838" stroke="#52351c" strokeWidth="1.5" />
          <ellipse cx="16" cy="11.5" rx="8.5" ry="2.6" fill="#a4c45b" />
          <path d="M11 20H21" stroke="#482e18" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
      <div className="cozy-qte-order-text">
        <span className="cozy-qte-order-title">{recipeName}</span>
        <span className="cozy-qte-order-customer">for {customerName}</span>
      </div>
    </div>
  )
}

export type QteStep = {
  id: string
  label: string
  icon: 'sifter' | 'water' | 'whisk' | 'cup' | 'honey' | 'ice'
  state: 'completed' | 'active' | 'upcoming'
}

export function RecipeProgressRibbon({
  steps,
  currentStepIndex,
}: {
  steps: QteStep[]
  currentStepIndex: number
}) {
  return (
    <nav className="cozy-qte-progress-ribbon" aria-label="Drink preparation steps">
      {steps.map((step, idx) => {
        const isCompleted = idx < currentStepIndex
        const isActive = idx === currentStepIndex
        const isLast = idx === steps.length - 1

        return (
          <div key={step.id} className="cozy-qte-ribbon-item">
            {/* Step Node */}
            <div
              className={`cozy-qte-ribbon-node ${
                isActive ? 'is-active' : isCompleted ? 'is-completed' : 'is-upcoming'
              }`}
              title={`${step.label} (${isCompleted ? 'Done' : isActive ? 'Current' : 'Upcoming'})`}
            >
              <span className="cozy-qte-node-icon">
                {step.icon === 'sifter' && (
                  <img src={stepSifterPng} alt="" draggable={false} />
                )}
                {step.icon === 'water' && (
                  <img src={stepDropPng} alt="" draggable={false} />
                )}
                {step.icon === 'whisk' && (
                  <img src={stepWhiskPng} alt="" draggable={false} />
                )}
                {step.icon === 'cup' && (
                  <img src={stepCupPng} alt="" draggable={false} />
                )}
                {step.icon === 'honey' && (
                  <img src={stepDropPng} alt="" draggable={false} />
                )}
                {step.icon === 'ice' && (
                  <img src={stepCupPng} alt="" draggable={false} />
                )}
              </span>

              {/* Completed checkmark badge */}
              {isCompleted && (
                <span className="cozy-qte-node-check" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M2.5 6.5L5 9L9.5 3.5" stroke="#315617" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              )}
            </div>
            <span className="cozy-qte-ribbon-label">{step.label}</span>

            {/* Connecting Track Line */}
            {!isLast && (
              <div
                className={`cozy-qte-ribbon-line ${isCompleted ? 'is-completed' : ''}`}
                aria-hidden="true"
              />
            )}
          </div>
        )
      })}
    </nav>
  )
}

export function CloseModalButton({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className="cozy-qte-close-btn" aria-label="Cancel recipe">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#462b19" strokeWidth="3" strokeLinecap="round">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
  )
}

export function StepInstructionBar({
  title,
  subtitle,
  icon,
  leafScore = 3,
  maxLeaves = 3,
}: {
  title: string
  subtitle: string
  icon: ReactNode
  leafScore?: number
  maxLeaves?: number
}) {
  return (
    <div className="cozy-qte-instruction-bar" aria-label={`Current Step: ${title}`}>
      <div className="cozy-qte-instruction-icon-slot">
        {icon}
      </div>

      <div className="cozy-qte-instruction-text">
        <h3 className="cozy-qte-instruction-title">{title}</h3>
        <p className="cozy-qte-instruction-subtitle">{subtitle}</p>
      </div>

      {/* Accuracy / Rhythm Combo Leaves */}
      <div className="cozy-qte-combo-leaves" aria-label={`Combo rating: ${leafScore} of ${maxLeaves}`}>
        {Array.from({ length: maxLeaves }, (_, idx) => {
          const isFilled = idx < leafScore
          return (
            <span key={idx} className={`cozy-qte-combo-leaf ${isFilled ? 'is-filled' : 'is-empty'}`}>
              <img src={stepLeafPng} alt="" width={26} height={26} draggable={false} style={{ filter: isFilled ? undefined : 'grayscale(1) opacity(.45)' }} />
            </span>
          )
        })}
      </div>
    </div>
  )
}

export function OrderQualityCard({
  rating = 3,
  verdict = 'Perfect! ✨',
}: {
  rating?: number
  verdict?: string
}) {
  return (
    <div className="cozy-qte-quality-card" aria-label={`Order Quality: ${verdict}`}>
      <h3 className="cozy-qte-quality-title">Order Quality</h3>
      
      <div className="cozy-qte-quality-leaves" aria-label={`${rating} of 3 leaves`}>
        {Array.from({ length: 3 }, (_, idx) => (
          <span key={idx} className="cozy-qte-quality-leaf-item">
            <img src={idx < rating ? stepLeafPng : stepLeafPng} alt="" width={34} height={34} draggable={false} style={{ filter: idx < rating ? undefined : 'grayscale(1) opacity(.45)' }} />
          </span>
        ))}
      </div>

      <hr className="cozy-qte-quality-divider" />

      <div className="cozy-qte-quality-verdict">{verdict}</div>
    </div>
  )
}
