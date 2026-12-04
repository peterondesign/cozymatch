import { useState } from 'react'
import { CafeUpgradesCard } from '../components/CafeUpgradesCard'
import { CafeSceneCard } from '../components/CafeSceneCard'
import { PersonaliseCard } from '../components/PersonaliseCard'
import { InventoryCard } from '../components/InventoryCard'
import { QteShowcase } from '../qte/QteShowcase'
import { UiButton, UiIconButton } from '../Button'
import { HudChip, ProgressBar, StatusTag, StepProgress } from '../HudChip'
import {
  ArrowLeftIcon,
  CloseIcon,
  CoinIcon,
  CoreIcon,
  LayersIcon,
  MenuIcon,
  MoonIcon,
  PlayIcon,
  StarIcon,
} from '../icons'

type ViewMode = 'grid' | 'qte' | 'upgrades' | 'scene' | 'personalise' | 'inventory' | 'kit'

export function UiOverviewOrganism() {
  const [activeView, setActiveView] = useState<ViewMode>('grid')

  return (
    <div className="cozy-ui-system-wrapper">
      {/* Top Header Bar */}
      <header className="cozy-ui-system-topbar" aria-label="Visual System Navigation">
        <div className="cozy-ui-system-brand">
          <LayersIcon size={26} />
          <div>
            <h1 className="cozy-ui-system-heading">Cozy Matcha Café • UI System</h1>
            <span className="cozy-ui-system-subheading">Design Components & Game UI Reference</span>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <nav className="cozy-ui-view-switcher" aria-label="Display mode">
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeView === 'grid' ? 'is-active' : ''}`}
            onClick={() => setActiveView('grid')}
          >
            2×2 Screenshot Grid
          </button>
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeView === 'qte' ? 'is-active' : ''}`}
            onClick={() => setActiveView('qte')}
          >
            🍵 Drink QTEs (Visual 2)
          </button>
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeView === 'upgrades' ? 'is-active' : ''}`}
            onClick={() => setActiveView('upgrades')}
          >
            Café Upgrades
          </button>
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeView === 'scene' ? 'is-active' : ''}`}
            onClick={() => setActiveView('scene')}
          >
            Café Scene
          </button>
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeView === 'personalise' ? 'is-active' : ''}`}
            onClick={() => setActiveView('personalise')}
          >
            Personalise
          </button>
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeView === 'inventory' ? 'is-active' : ''}`}
            onClick={() => setActiveView('inventory')}
          >
            Inventory
          </button>
          <button
            type="button"
            className={`cozy-ui-tab-btn ${activeView === 'kit' ? 'is-active' : ''}`}
            onClick={() => setActiveView('kit')}
          >
            UI Kit Tokens
          </button>
        </nav>
      </header>

      {/* Main Content Area */}
      <main className="cozy-ui-content-stage">
        {/* Mode 1: 2x2 Grid matching visual language 5.webp */}
        {activeView === 'grid' && (
          <div className="cozy-ui-quad-composite-grid" aria-label="2x2 Game UI Composite">
            <div className="cozy-ui-quad-cell">
              <CafeUpgradesCard />
            </div>
            <div className="cozy-ui-quad-cell">
              <CafeSceneCard />
            </div>
            <div className="cozy-ui-quad-cell">
              <PersonaliseCard />
            </div>
            <div className="cozy-ui-quad-cell">
              <InventoryCard />
            </div>
          </div>
        )}

        {/* Mode: Drink QTEs matching visual language 2.webp */}
        {activeView === 'qte' && (
          <div className="cozy-ui-focused-view" style={{ maxWidth: 960 }}>
            <QteShowcase />
          </div>
        )}

        {/* Mode 2: Individual Focused Upgrades Screen */}
        {activeView === 'upgrades' && (
          <div className="cozy-ui-focused-view">
            <CafeUpgradesCard />
          </div>
        )}

        {/* Mode 3: Individual Focused Scene Screen */}
        {activeView === 'scene' && (
          <div className="cozy-ui-focused-view">
            <CafeSceneCard />
          </div>
        )}

        {/* Mode 4: Individual Focused Personalise Screen */}
        {activeView === 'personalise' && (
          <div className="cozy-ui-focused-view">
            <PersonaliseCard />
          </div>
        )}

        {/* Mode 5: Individual Focused Inventory Screen */}
        {activeView === 'inventory' && (
          <div className="cozy-ui-focused-view">
            <InventoryCard />
          </div>
        )}

        {/* Mode 6: UI Kit Primitives & Tokens */}
        {activeView === 'kit' && (
          <div className="cozy-ui-board" aria-label="UI System Tokens and Primitives">
            <section className="cozy-ui-top-row" aria-label="Buttons and Icon Buttons">
              <div>
                <h2 className="cozy-ui-section-title">Buttons</h2>
                <div className="cozy-ui-btn-group">
                  <UiButton variant="primary" icon={<PlayIcon size={16} />}>
                    Primary
                  </UiButton>
                  <UiButton variant="secondary">Secondary</UiButton>
                  <UiButton variant="tertiary">Tertiary</UiButton>
                </div>
              </div>

              <div className="cozy-ui-icon-col">
                <h2 className="cozy-ui-section-title">Icon Buttons</h2>
                <div className="cozy-ui-icon-btn-group">
                  <UiIconButton label="Back">
                    <ArrowLeftIcon size={24} />
                  </UiIconButton>
                  <UiIconButton label="Close">
                    <CloseIcon size={24} />
                  </UiIconButton>
                  <UiIconButton label="Menu">
                    <MenuIcon size={24} />
                  </UiIconButton>
                </div>
              </div>
            </section>

            <hr className="cozy-ui-divider" />

            <section aria-label="HUD Chips">
              <h2 className="cozy-ui-section-title">HUD Chips</h2>
              <div className="cozy-ui-chips-row">
                <HudChip variant="cocoa" icon={<CoinIcon size={28} />}>
                  471
                </HudChip>
                <HudChip variant="cream" icon={<MoonIcon size={24} />}>
                  10:18 PM
                </HudChip>
                <HudChip variant="matcha" icon={<StarIcon size={26} />} badge="1/3">
                  Level 3
                </HudChip>
              </div>
            </section>

            <hr className="cozy-ui-divider" />

            <section className="cozy-ui-mid-row" aria-label="Progress and Status Tags">
              <div className="cozy-ui-mid-col">
                <h2 className="cozy-ui-section-title">Progress</h2>
                <ProgressBar value={63} />
              </div>

              <div className="cozy-ui-mid-col">
                <h2 className="cozy-ui-section-title">Step / Task Progress</h2>
                <StepProgress completed={1} total={3} />
              </div>

              <div className="cozy-ui-mid-col">
                <h2 className="cozy-ui-section-title">Status Tags</h2>
                <div className="cozy-ui-tags">
                  <StatusTag variant="completed">Completed</StatusTag>
                  <StatusTag variant="locked">Locked</StatusTag>
                  <StatusTag variant="current">Current</StatusTag>
                </div>
              </div>
            </section>

            <hr className="cozy-ui-divider" />

            <section aria-label="Core Icon Set">
              <h2 className="cozy-ui-section-title">
                <span>Core Icon Set</span>
                <span className="cozy-ui-section-subtitle">(Consistent, Simple, Thematic)</span>
              </h2>
              <div className="cozy-ui-core-icons-grid">
                {[
                  'matcha-bowl',
                  'basket',
                  'sprout',
                  'book',
                  'settings',
                  'profile',
                  'trophy',
                  'lock',
                ].map(id => (
                  <div key={id} className="cozy-ui-core-icon-tile" title={id}>
                    <CoreIcon id={id as any} size={64} />
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
