import { useState } from 'react'
import {
  CloseModalButton,
  OrderQualityCard,
  RecipeOrderHeader,
  RecipeProgressRibbon,
  StepInstructionBar,
  type QteStep,
} from './QteChrome'
import { QteArcMeter } from './QteArcMeter'
import { QteLinearMeter } from './QteLinearMeter'
import siftSceneImg from '../assets/qte/sift-matcha-scene.png'
import whiskSceneImg from '../assets/qte/whisk-matcha-scene.png'
import completeSceneImg from '../assets/qte/matcha-complete-scene.png'
import counterStartImg from '../assets/qte/cafe-counter-start.png'
import { AllQteMechanics } from './AllQteMechanics'
import { DrinkIconLibrary } from './DrinkIconLibrary'
import stepLeafPng from '../assets/qte/png-atoms/step-leaf.png'

const RECIPE_STEPS: QteStep[] = [
  { id: 'sift', label: 'Sift Matcha', icon: 'sifter', state: 'active' },
  { id: 'water', label: 'Add Water', icon: 'water', state: 'upcoming' },
  { id: 'whisk', label: 'Whisk', icon: 'whisk', state: 'upcoming' },
  { id: 'serve', label: 'Serve Order', icon: 'cup', state: 'upcoming' },
]

export function QteShowcase() {
  const [currentStepIdx, setCurrentStepIdx] = useState(0)
  const [activeQteTab, setActiveQteTab] = useState<'recipe-flow' | 'qte-library' | 'all-mechanics' | 'drink-library'>('recipe-flow')
  const [libraryQteKind, setLibraryQteKind] = useState<'arc-meter' | 'linear-meter' | 'rhythm-rush' | 'serve-verdict'>('arc-meter')

  const nextStep = () => {
    setCurrentStepIdx(prev => (prev < 3 ? prev + 1 : 0))
  }

  const prevStep = () => {
    setCurrentStepIdx(prev => Math.max(0, prev - 1))
  }

  return (
    <div className="cozy-qte-showcase-container" aria-label="Café QTE Interactive Showcase">
      {/* Sub-navigation */}
      <div className="cozy-qte-subnav">
        <div className="cozy-qte-subnav-title">
          <h3>Drink-Making QTEs (Visual Language 2)</h3>
          <span>Interactive quick-time event meters & recipe steps</span>
        </div>

        <div className="cozy-qte-subnav-buttons">
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeQteTab === 'recipe-flow' ? 'is-active' : ''}`}
            onClick={() => setActiveQteTab('recipe-flow')}
          >
            Live Recipe Flow (4 Stages)
          </button>
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeQteTab === 'qte-library' ? 'is-active' : ''}`}
            onClick={() => setActiveQteTab('qte-library')}
          >
            QTE Meter Library
          </button>
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeQteTab === 'all-mechanics' ? 'is-active' : ''}`}
            onClick={() => setActiveQteTab('all-mechanics')}
          >
            All 8 Mechanic Types
          </button>
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeQteTab === 'drink-library' ? 'is-active' : ''}`}
            onClick={() => setActiveQteTab('drink-library')}
          >
            10 Drink PNG Icons
          </button>
        </div>
      </div>

      {/* MODE 1: Interactive Recipe Preparation Flow (Panels 1 - 4) */}
      {activeQteTab === 'recipe-flow' && (
        <div className="cozy-qte-stage-card">
          {/* Top Preparation Chrome */}
          <div className="cozy-qte-stage-topbar">
            <RecipeOrderHeader recipeName="Traditional Hot Matcha" customerName="Kenji" />
            <RecipeProgressRibbon steps={RECIPE_STEPS} currentStepIndex={currentStepIdx} />
            <CloseModalButton onClick={() => setCurrentStepIdx(0)} />
          </div>

          {/* Central Scene Viewport */}
          <div className="cozy-qte-viewport">
            {/* Stage 0: Café Counter Start */}
            {currentStepIdx === 0 && (
              <div className="cozy-qte-scene-layer">
                <img src={counterStartImg} alt="Café counter view" className="cozy-qte-scene-img" />
                <div className="cozy-qte-center-action">
                  <button type="button" className="cozy-qte-primary-action-btn" onClick={nextStep}>
                    <img src={stepLeafPng} alt="" width={26} height={26} draggable={false} />
                    <span>Start Order</span>
                  </button>
                </div>
              </div>
            )}

            {/* Stage 1: Sift Matcha (Linear Slider QTE) */}
            {currentStepIdx === 1 && (
              <div className="cozy-qte-scene-layer">
                <img src={siftSceneImg} alt="Sifting matcha into bowl" className="cozy-qte-scene-img" />
                <div className="cozy-qte-bottom-widget-anchor">
                  <QteLinearMeter
                    title="Sift Matcha"
                    subtitle="Gently shake to sift a fine powder"
                    onComplete={() => setTimeout(nextStep, 1000)}
                  />
                </div>
              </div>
            )}

            {/* Stage 2: Whisk (Curved Arc Meter QTE) */}
            {currentStepIdx === 2 && (
              <div className="cozy-qte-scene-layer">
                <img src={whiskSceneImg} alt="Whisking matcha with chasen" className="cozy-qte-scene-img" />
                
                {/* Floating Arc Gauge right above the whisk! */}
                <div className="cozy-qte-floating-arc-anchor">
                  <QteArcMeter mode="timing" onSuccess={() => setTimeout(nextStep, 1000)} />
                </div>

                <div className="cozy-qte-bottom-widget-anchor">
                  <StepInstructionBar
                    title="Whisk"
                    subtitle="Keep a steady, gentle rhythm"
                    icon={
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <rect x="10" y="3" width="4" height="6" rx="1.5" fill="#cfab6c" stroke="#492d19" strokeWidth="1.2" />
                        <path d="M9 9C6 13 7 19 9 20H15C17 19 18 13 15 9Z" fill="#e8c783" stroke="#492d19" strokeWidth="1.2" />
                      </svg>
                    }
                    leafScore={2}
                    maxLeaves={3}
                  />
                </div>
              </div>
            )}

            {/* Stage 3: Complete & Serve */}
            {currentStepIdx === 3 && (
              <div className="cozy-qte-scene-layer">
                <img src={completeSceneImg} alt="Completed frothy matcha with wagashi sweet" className="cozy-qte-scene-img" />
                
                <div className="cozy-qte-complete-sparkle-banner">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M12 21C12 21 6 15 6 10C6 5 12 3 18 4C20 10 17 17 12 21Z" fill="#a4ce5e" />
                  </svg>
                  <span>Matcha Complete!</span>
                </div>

                {/* Right side floating quality card */}
                <div className="cozy-qte-floating-quality-anchor">
                  <OrderQualityCard rating={3} verdict="Perfect! ✨" />
                  <button type="button" className="cozy-qte-serve-btn" onClick={() => setCurrentStepIdx(0)}>
                    <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
                      <path d="M3.2 8.5L6.5 11.8L13 4.5" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>Serve Order</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Stage Navigation Controls */}
          <footer className="cozy-qte-stage-footer">
            <button
              type="button"
              className="cozy-ui-action-btn cozy-ui-action-btn--secondary"
              disabled={currentStepIdx === 0}
              onClick={prevStep}
            >
              ← Previous Step
            </button>
            <span className="cozy-qte-step-indicator-text">
              Step {currentStepIdx + 1} of 4: {RECIPE_STEPS[currentStepIdx]?.label || 'Serve'}
            </span>
            <button
              type="button"
              className="cozy-ui-action-btn cozy-ui-action-btn--primary"
              onClick={nextStep}
            >
              {currentStepIdx === 3 ? (
                <>
                  <img src={stepLeafPng} alt="" width={20} height={20} draggable={false} />
                  <span>Restart Order</span>
                </>
              ) : 'Next Step →'}
            </button>
          </footer>
        </div>
      )}

      {/* MODE 2: QTE Component Library */}
      {activeQteTab === 'qte-library' && (
        <div className="cozy-qte-library-grid">
          {/* Library Subtabs */}
          <div className="cozy-qte-library-menu">
            <button
              type="button"
              className={`cozy-qte-library-tab ${libraryQteKind === 'arc-meter' ? 'is-active' : ''}`}
              onClick={() => setLibraryQteKind('arc-meter')}
            >
              Arc Meter (Hold & Release / Timing Tap)
            </button>
            <button
              type="button"
              className={`cozy-qte-library-tab ${libraryQteKind === 'linear-meter' ? 'is-active' : ''}`}
              onClick={() => setLibraryQteKind('linear-meter')}
            >
              Linear Slider (Sift / Fill / Pour)
            </button>
            <button
              type="button"
              className={`cozy-qte-library-tab ${libraryQteKind === 'rhythm-rush' ? 'is-active' : ''}`}
              onClick={() => setLibraryQteKind('rhythm-rush')}
            >
              Rhythm Instruction Bar & Combo
            </button>
            <button
              type="button"
              className={`cozy-qte-library-tab ${libraryQteKind === 'serve-verdict' ? 'is-active' : ''}`}
              onClick={() => setLibraryQteKind('serve-verdict')}
            >
              Order Quality & Serve Button
            </button>
          </div>

          {/* Library Component Showcase Box */}
          <div className="cozy-qte-library-preview-box">
            {libraryQteKind === 'arc-meter' && (
              <div className="cozy-qte-preview-container">
                <div className="cozy-qte-preview-caption">
                  <h4>Curved Arc Gauge (`holdRelease` / `timingTap` / `spinAlign`)</h4>
                  <p>Floating jade arc with target sweet spot and radiating golden sparks.</p>
                </div>
                <QteArcMeter mode="timing" />
              </div>
            )}

            {libraryQteKind === 'linear-meter' && (
              <div className="cozy-qte-preview-container">
                <div className="cozy-qte-preview-caption">
                  <h4>Linear Sliding Meter (`tapFill` / `tapRush` / `dodgeTap`)</h4>
                  <p>Recessed groove with jade gradient fill and sliding leaf puck indicator.</p>
                </div>
                <QteLinearMeter />
              </div>
            )}

            {libraryQteKind === 'rhythm-rush' && (
              <div className="cozy-qte-preview-container">
                <div className="cozy-qte-preview-caption">
                  <h4>Step Instruction Bar & 3-Leaf Combo (`followPulse`)</h4>
                  <p>Bottom floating pill with recessed icon and real-time combo stars/leaves.</p>
                </div>
                <StepInstructionBar
                  title="Whisk to Foam"
                  subtitle="Build velvety jade microfoam"
                  icon={
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <rect x="10" y="3" width="4" height="6" rx="1.5" fill="#cfab6c" stroke="#492d19" strokeWidth="1.2" />
                      <path d="M9 9C6 13 7 19 9 20H15C17 19 18 13 15 9Z" fill="#e8c783" stroke="#492d19" strokeWidth="1.2" />
                    </svg>
                  }
                  leafScore={3}
                  maxLeaves={3}
                />
              </div>
            )}

            {libraryQteKind === 'serve-verdict' && (
              <div className="cozy-qte-preview-container">
                <div className="cozy-qte-preview-caption">
                  <h4>Order Quality Card & Serve Order Button</h4>
                  <p>Post-preparation evaluation with 3 leaves and celebratory sparkles.</p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
                  <OrderQualityCard rating={3} verdict="Perfect! ✨" />
                  <button type="button" className="cozy-qte-serve-btn">
                    <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
                      <path d="M3.2 8.5L6.5 11.8L13 4.5" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>Serve Order</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {activeQteTab === 'all-mechanics' && <AllQteMechanics />}
      {activeQteTab === 'drink-library' && <DrinkIconLibrary />}
    </div>
  )
}
