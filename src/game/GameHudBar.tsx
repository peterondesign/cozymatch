import { useEffect, useRef, useState } from 'react'
import { useAnimatedNumber } from '../Hud'
import { playSfx } from '../sfx'
import { useGrocerStore } from '../store'
import { DISCORD_URL, formatInGameTime, openTallyContact } from './gameData'
import { getLevelCompletion, useGameStore } from './gameStore'
import { UiButton } from '../visual-system/ui/Button'
import { HudChip } from '../visual-system/ui/HudChip'
import { CoinIcon, MoonIcon, SunIcon, CoreIcon, MenuIcon } from '../visual-system/ui/icons'
import { PremiumHudChip } from '../visual-system/ads/PremiumOffer'
import { ActiveGoldBoost } from './ActiveGoldBoost'
import { fetchCloudOnlineCount, getLiveOnlineCount, isSupabaseConfigured } from './supabaseSync'
import { marketPrice } from './riverside'
import { grocerCatalog } from '../grocerCatalog'
import { useTranslation } from '../i18n'

type Props = {
  /** When true (the grocery store), renders id="coins" so the imperative grocer script can drive the number directly. */
  grocerManaged?: boolean
  /** Optional coin delta pop (e.g. +45 in Café). */
  earnedPop?: { key: number; amount: number }
  /** Optional extra controls rendered just before the Gold pill (e.g. Café mute/exit buttons). */
  extraLeft?: React.ReactNode
  showExitToPark?: boolean
}

export function GameHudBar({ grocerManaged = false, earnedPop, extraLeft, showExitToPark = false }: Props) {
  const { t, formatNumber } = useTranslation()
  const coins = useGrocerStore(s => s.coins)
  const displayCoins = useAnimatedNumber(coins)
  const currentLevel = useGameStore(s => s.currentLevel)
  const objectiveProgress = useGameStore(s => s.objectiveProgress)
  const inGameMinutes = useGameStore(s => s.inGameMinutes)
  const openMenu = useGameStore(s => s.openMenu)
  const menuOpen = useGameStore(s => s.menuOpen)
  const isPro = useGameStore(s => s.isPro)
  const onboarded = useGameStore(s => s.onboarded)
  const [hint] = useState(() => showExitToPark && !localStorage.getItem('cozy-park-discovered'))
  useEffect(() => {
    if (!showExitToPark && onboarded) localStorage.setItem('cozy-park-discovered', '1')
  }, [showExitToPark, onboarded])

  const [popoverOpen, setPopoverOpen] = useState(false)
  const [onlineVisible, setOnlineVisible] = useState(true)
  const popoverRef = useRef<HTMLDivElement>(null)

  const levelInfo = getLevelCompletion(currentLevel, objectiveProgress)
  const formattedTime = formatInGameTime(inGameMinutes)
  const isEvening = (inGameMinutes % 1440) >= 18 * 60 || (inGameMinutes % 1440) < 6 * 60
  const [onlineCount, setOnlineCount] = useState(getLiveOnlineCount())

  useEffect(() => {
    let cancelled = false
    if (!isSupabaseConfigured()) {
      setOnlineCount(getLiveOnlineCount())
      return
    }
    const refreshPresence = () => {
      void fetchCloudOnlineCount().then(res => {
        if (!cancelled) {
          setOnlineCount(res.ok
            ? res.count + getLiveOnlineCount()
            : getLiveOnlineCount())
        }
      })
    }
    refreshPresence()
    const intervalId = window.setInterval(refreshPresence, 30000)
    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [])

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

  const formattedGold = formatNumber(displayCoins)

  return (
    <div className={`cozy-hud-cluster${showExitToPark ? ' has-return' : ''}`} ref={popoverRef}>
      {showExitToPark && <a className={`cozy-park-return${hint && onboarded ? ' is-new' : ''}`} href="/park">
        <span aria-hidden="true">←</span> {t('hud.backToPark')}
      </a>}
      {grocerManaged && !isPro && <button className="cozy-market-note" type="button" onClick={() => openMenu('premium')}>
        {t('hud.proMarketNote', { base: grocerCatalog[0].price, sale: marketPrice(grocerCatalog[0].price) })}
      </button>}
      {extraLeft}

      {/* Gold pill */}
      <span className="cozy-coin-target-wrap" data-coin-target="true">
        <HudChip variant="cocoa" icon={<CoinIcon size={28} />}>
          <b id={grocerManaged ? 'coins' : undefined} aria-label={t('hud.goldBalance')}>
            {grocerManaged ? coins : formattedGold}
          </b>
          {earnedPop && earnedPop.key > 0 && (
            <em key={earnedPop.key} className="cozy-gold-pop">+{earnedPop.amount}</em>
          )}
        </HudChip>
      </span>

      {/* Conversation gold multiplier, counting down beside the balance it boosts */}
      <ActiveGoldBoost />

      {onlineVisible && (
        <button
          type="button"
          className="cozy-hud-pill cozy-hud-online-pill"
          aria-label={t('hud.onlineAria', { count: onlineCount })}
          onMouseEnter={() => playSfx('menuHover')}
          onClick={() => {
            playSfx('menuSelect')
            openMenu('leaderboard')
          }}
        >
          <span className="cozy-online-dot" aria-hidden="true" />
          <span>{t('hud.onlineCount', { count: onlineCount })}</span>
          <span className="cozy-online-close" aria-label={t('hud.closeOnlineAria')} onClick={e => {
            e.stopPropagation()
            setOnlineVisible(false)
          }}>×</span>
        </button>
      )}

      <a
        className="cozy-hud-pill cozy-hud-discord-pill"
        href={DISCORD_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('hud.joinDiscordAria')}
        onMouseEnter={() => playSfx('menuHover')}
        onClick={() => playSfx('menuSelect')}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M7.1 17.7c1.1.7 2.3 1.1 3.6 1.3l.8-1.1c-.3-.1-.6-.2-.9-.4l.3-.3c3.4.7 6.7.7 10.1 0l.3.3c-.3.2-.6.3-.9.4l.8 1.1c1.3-.2 2.5-.6 3.6-1.3l-2.2-9.2c-1.1-.5-2.2-.9-3.3-1.1l-.4.8c-1.2-.2-2.4-.2-3.6 0l-.4-.8c-1.1.2-2.2.6-3.3 1.1l-2.2 9.2Z" fill="currentColor" transform="translate(-3 1) scale(.98)" />
          <circle cx="9" cy="12" r="1.4" fill="#5865F2" />
          <circle cx="15" cy="12" r="1.4" fill="#5865F2" />
        </svg>
        <span>{t('hud.joinDiscord')}</span>
      </a>

      <button
        type="button"
        className="cozy-hud-pill cozy-hud-contact-pill"
        aria-label={t('hud.contactAria')}
        onMouseEnter={() => playSfx('menuHover')}
        onClick={() => {
          playSfx('menuSelect')
          openTallyContact()
        }}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3" fill="#fffaf0" stroke="#5b3925" strokeWidth="1.8" />
          <path d="M5.5 7.5L12 12.5L18.5 7.5" stroke="#5b3925" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>{t('hud.contact')}</span>
      </button>

      {/* Time pill */}
      <HudChip variant="cream" icon={isEvening ? <MoonIcon size={22} /> : <SunIcon size={22} />}>
        <span className="cozy-hud-time-text">{formattedTime}</span>
      </HudChip>

      {/* Level pill + Objectives Popover */}
      <div className="cozy-level-wrap">
        <UiButton
          variant="tertiary"
          className={`cozy-hud-pill cozy-hud-btn cozy-hud-level${popoverOpen ? ' is-open' : ''}`}
          icon={<CoreIcon id="sprout" size={24} />}
          aria-expanded={popoverOpen}
          aria-haspopup="dialog"
          onMouseEnter={() => playSfx('menuHover')}
          onClick={() => {
            playSfx('menuSelect')
            setPopoverOpen(v => !v)
          }}
        >
          <span className="cozy-level-full">{t('common.level', { level: currentLevel })}</span>
          <span className="cozy-level-short" aria-hidden="true">{t('common.levelShort', { level: currentLevel })}</span>
          <em className="cozy-level-progress-badge">{levelInfo.completedCount}/{levelInfo.totalCount}</em>
        </UiButton>

        {popoverOpen && (
          <div className="cozy-objectives-popover" role="dialog" aria-label={t('hud.objectivesTitle', { level: currentLevel })}>
            <div className="cozy-obj-head">
              <div>
                <strong>{t('hud.objectivesTitle', { level: currentLevel })}</strong>
                <small>{levelInfo.def.title}</small>
              </div>
              <span className="cozy-obj-count">
                {t('hud.objectivesCompleted', { done: levelInfo.completedCount, total: levelInfo.totalCount })}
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
              <span>{t('hud.reward')} <b>✦ {levelInfo.def.rewardGold} {t('common.gold')}</b></span>
              <UiButton
                variant="tertiary"
                className="cozy-obj-journey-btn"
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => {
                  playSfx('menuSelect')
                  setPopoverOpen(false)
                  openMenu('levels')
                }}
              >
                {t('hud.allLevels')}
              </UiButton>
            </div>
          </div>
        )}
      </div>

      {/* Tiny Premium pill */}
      <PremiumHudChip
        onClick={() => {
          playSfx('menuOpen')
          openMenu('premium')
        }}
      />

      {/* Menu button */}
      <UiButton
        variant="tertiary"
        className="cozy-hud-pill cozy-hud-btn cozy-hud-menu-btn"
        aria-label={t('hud.menuAria')}
        icon={<MenuIcon size={22} />}
        onMouseEnter={() => playSfx('menuHover')}
        onClick={() => {
          playSfx('menuOpen')
          openMenu('main')
        }}
      >
        <span className="cozy-menu-label">{t('hud.menu')}</span>
        <kbd className="cozy-esc-key">Esc</kbd>
      </UiButton>
    </div>
  )
}
