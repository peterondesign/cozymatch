import { useEffect, useRef, useState } from 'react'
import { useAnimatedNumber } from '../Hud'
import { playSfx } from '../sfx'
import { useGrocerStore } from '../store'
import { formatInGameTime } from './gameData'
import { getLevelCompletion, useGameStore } from './gameStore'

type Props = {
  /** When true (Grocer3D), renders id="coins" so the imperative grocer script can drive the number directly. */
  grocerManaged?: boolean
  /** Optional coin delta pop (e.g. +45 in Café). */
  earnedPop?: { key: number; amount: number }
  /** Optional extra controls rendered just before the Gold pill (e.g. Café mute/exit buttons). */
  extraLeft?: React.ReactNode
}

export function GameHudBar({ grocerManaged = false, earnedPop, extraLeft }: Props) {
  const coins = useGrocerStore(s => s.coins)
  const displayCoins = useAnimatedNumber(coins)
  const currentLevel = useGameStore(s => s.currentLevel)
  const objectiveProgress = useGameStore(s => s.objectiveProgress)
  const inGameMinutes = useGameStore(s => s.inGameMinutes)
  const openMenu = useGameStore(s => s.openMenu)
  const menuOpen = useGameStore(s => s.menuOpen)

  const [popoverOpen, setPopoverOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)

  const levelInfo = getLevelCompletion(currentLevel, objectiveProgress)
  const formattedTime = formatInGameTime(inGameMinutes)
  const isEvening = (inGameMinutes % 1440) >= 18 * 60 || (inGameMinutes % 1440) < 6 * 60

  useEffect(() => {
    if (!popoverOpen) return
    const onOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverOpen(false)
      }
    }
    window.addEventListener('mousedown', onOutside)
    return () => window.removeEventListener('mousedown', onOutside)
  }, [popoverOpen])

  useEffect(() => {
    if (menuOpen) setPopoverOpen(false)
  }, [menuOpen])

  const formattedGold = displayCoins.toLocaleString()

  return (
    <div className="cozy-hud-cluster" ref={popoverRef}>
      {extraLeft}

      {/* Gold pill */}
      <div className="cozy-hud-pill cozy-hud-gold" title="Gold balance">
        <span className="cozy-coin-dot" aria-hidden="true" />
        <b id={grocerManaged ? 'coins' : undefined} aria-label="Gold balance">
          {grocerManaged ? coins : formattedGold}
        </b>
        {earnedPop && earnedPop.key > 0 && (
          <em key={earnedPop.key} className="cozy-gold-pop">+{earnedPop.amount}</em>
        )}
      </div>

      {/* Time pill */}
      <div className="cozy-hud-pill cozy-hud-time" title="In-game time">
        <span className="cozy-hud-ico" aria-hidden="true">{isEvening ? '🌙' : '☀️'}</span>
        <span>{formattedTime}</span>
      </div>

      {/* Level pill + Objectives Popover */}
      <div className="cozy-level-wrap">
        <button
          type="button"
          className={`cozy-hud-pill cozy-hud-btn cozy-hud-level${popoverOpen ? ' is-open' : ''}`}
          aria-expanded={popoverOpen}
          aria-haspopup="dialog"
          onMouseEnter={() => playSfx('menuHover')}
          onClick={() => {
            playSfx('menuSelect')
            setPopoverOpen(v => !v)
          }}
        >
          <span className="cozy-level-star" aria-hidden="true">★</span>
          <span>Level {currentLevel}</span>
          <em className="cozy-level-progress-badge">{levelInfo.completedCount}/{levelInfo.totalCount}</em>
        </button>

        {popoverOpen && (
          <div className="cozy-objectives-popover" role="dialog" aria-label={`Level ${currentLevel} objectives`}>
            <div className="cozy-obj-head">
              <div>
                <strong>Level {currentLevel} objectives</strong>
                <small>{levelInfo.def.title}</small>
              </div>
              <span className="cozy-obj-count">
                {levelInfo.completedCount}/{levelInfo.totalCount} completed
              </span>
            </div>
            <div className="cozy-obj-bar">
              <span style={{ width: `${(levelInfo.completedCount / levelInfo.totalCount) * 100}%` }} />
            </div>
            <ul className="cozy-obj-list">
              {levelInfo.items.map(item => (
                <li key={item.id} className={item.completed ? 'is-done' : ''}>
                  <span className="cozy-obj-check" aria-hidden="true">{item.completed ? '✓' : ''}</span>
                  <span className="cozy-obj-label">{item.label}</span>
                  {item.target > 1 && (
                    <em className="cozy-obj-tally">{item.current}/{item.target}</em>
                  )}
                </li>
              ))}
            </ul>
            <div className="cozy-obj-foot">
              <span>Reward: <b>✦ {levelInfo.def.rewardGold} gold</b></span>
              <button
                type="button"
                className="cozy-obj-journey-btn"
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => {
                  playSfx('menuSelect')
                  setPopoverOpen(false)
                  openMenu('levels')
                }}
              >
                All levels →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Menu button */}
      <button
        type="button"
        className="cozy-hud-pill cozy-hud-btn cozy-hud-menu-btn"
        aria-label="Open pause menu (Escape)"
        onMouseEnter={() => playSfx('menuHover')}
        onClick={() => {
          playSfx('menuOpen')
          openMenu('main')
        }}
      >
        <span className="cozy-hamburger" aria-hidden="true">
          <i /><i /><i />
        </span>
        <span className="cozy-menu-label">Menu</span>
        <kbd className="cozy-esc-key">Esc</kbd>
      </button>
    </div>
  )
}
