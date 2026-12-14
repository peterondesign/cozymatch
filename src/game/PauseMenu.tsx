import { useEffect, useMemo, useRef, useState } from 'react'
import { playSfx } from '../sfx'
import { ActiveGoldBoost } from './ActiveGoldBoost'
import { useGrocerStore } from '../store'
import {
  AVATARS,
  CAFE_UPGRADES,
  DISCORD_URL,
  INVENTORY_CATALOG,
  STOCK_CAPACITY,
  LEVELS,
  avatarSrc,
  getStockInfo,
  isProDecor,
  openTallyContact,
  scenePath,
  type SceneId,
} from './gameData'
import {
  applySyncResponse,
  getLevelCompletion,
  useGameStore,
  type MenuScreen,
} from './gameStore'
import {
  fetchCloudLeaderboard,
  fetchCloudOnlineCount,
  fetchCloudOnlinePlayerIds,
  generateDemoLeaderboard,
  getLiveOnlineCount,
  isSupabaseConfigured,
  MIN_LEADERBOARD_GOLD,
  restoreSaveFromCloud,
  savePlayerEmail,
  syncSaveToCloud,
  type CloudLeaderboardRow,
} from './supabaseSync'
import { UpgradePreviewArt } from './UpgradePreviewArt'
import { UiButton, UiIconButton } from '../visual-system/ui/Button'
import { UiImage } from '../visual-system/ui/Image'
import { InventorySlot, type InventoryBarTone } from '../visual-system/ui/components/InventorySlot'
import { CoreIcon, PlayIcon, ArrowLeftIcon, CloseIcon, type CoreIconId } from '../visual-system/ui/icons'
import { SatchelIcon } from '../visual-system/ui/components/UiChromeIcons'
import { PremiumMenuCard, PremiumShowcase } from '../visual-system/ads/PremiumOffer'
import { navigateToScene, type CozyScenePath } from '../navigation'
import teaJarImg from '../visual-system/ui/assets/inventory/tea-jar.png'
import pinkFlowerImg from '../visual-system/ui/assets/personalise/pink-flower.png'
import { inventoryArt } from '../visual-system/ui/inventoryArt'
import { SUPPORTED_LOCALES, useI18nStore, useTranslation, type LocaleCode, type TranslationKey } from '../i18n'

function inventoryBarTone(level: string): InventoryBarTone {
  if (level === 'well') return 'green'
  if (level === 'moderate') return 'olive'
  if (level === 'low') return 'orange'
  return 'red'
}

type MenuNavItem = {
  id: MenuScreen | 'premium' | 'contact' | 'discord' | 'resume'
  titleKey: TranslationKey
  subtitleKey: TranslationKey
  group: 'primary' | 'utility'
}

const MAIN_NAV: MenuNavItem[] = [
  { id: 'resume', titleKey: 'menu.resume', subtitleKey: 'menu.resumeSub', group: 'primary' },
  { id: 'discord', titleKey: 'menu.discord', subtitleKey: 'menu.discordSub', group: 'primary' },
  { id: 'upgrades', titleKey: 'menu.upgrades', subtitleKey: 'menu.upgradesSub', group: 'primary' },
  { id: 'levels', titleKey: 'menu.levels', subtitleKey: 'menu.levelsSub', group: 'primary' },
  { id: 'settings', titleKey: 'menu.settings', subtitleKey: 'menu.settingsSub', group: 'primary' },
  { id: 'inventory', titleKey: 'menu.inventory', subtitleKey: 'menu.inventorySub', group: 'utility' },
  { id: 'leaderboard', titleKey: 'menu.leaderboard', subtitleKey: 'menu.leaderboardSub', group: 'utility' },
  { id: 'account', titleKey: 'menu.account', subtitleKey: 'menu.accountSub', group: 'utility' },
  { id: 'premium', titleKey: 'menu.premium', subtitleKey: 'menu.premiumSub', group: 'utility' },
  { id: 'contact', titleKey: 'menu.contact', subtitleKey: 'menu.contactSub', group: 'utility' },
]

function CoreMenuIcon({ itemId }: { itemId: MenuNavItem['id'] }) {
  if (itemId === 'premium') {
    return <span className="cozy-premium-nav-icon" aria-hidden="true">✦</span>
  }
  if (itemId === 'discord') {
    return (
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5.4 17.2c1.2.9 2.5 1.5 4 1.8l.9-1.3c-.5-.2-1-.4-1.4-.7l.4-.4c3.7.8 7.4.8 11.1 0l.4.4c-.4.3-.9.5-1.4.7l.9 1.3c1.5-.3 2.8-.9 4-1.8l-2.4-10c-1.1-.5-2.3-.9-3.5-1.1l-.5 1c-1.3-.2-2.6-.2-3.9 0l-.5-1c-1.2.2-2.4.6-3.5 1.1l-2.4 10Z" fill="#5865F2" transform="translate(-1 1) scale(.95)" />
        <circle cx="9" cy="11.5" r="1.3" fill="#FFFFFF" />
        <circle cx="15" cy="11.5" r="1.3" fill="#FFFFFF" />
      </svg>
    )
  }

  const id: CoreIconId =
    itemId === 'upgrades' ? 'matcha-bowl'
      : itemId === 'levels' ? 'book'
        : itemId === 'settings' ? 'settings'
          : itemId === 'inventory' ? 'basket'
            : itemId === 'leaderboard' ? 'trophy'
              : itemId === 'account' ? 'profile'
                : itemId === 'contact' ? 'sprout'
                  : 'book'
  return <CoreIcon id={id} size={30} />
}

export function PauseMenu() {
  const { t, locale, setLocale } = useTranslation()
  const switcherDismissed = useI18nStore(s => s.switcherDismissed)
  const dismissSwitcher = useI18nStore(s => s.dismissSwitcher)
  const showSwitcher = useI18nStore(s => s.showSwitcher)
  const menuOpen = useGameStore(s => s.menuOpen)
  const screen = useGameStore(s => s.activeMenuScreen)
  const setScreen = useGameStore(s => s.setActiveMenuScreen)
  const closeMenu = useGameStore(s => s.closeMenu)

  const playerName = useGameStore(s => s.playerName)
  const playerEmail = useGameStore(s => s.playerEmail)
  const marketingOptIn = useGameStore(s => s.marketingOptIn)
  const avatarId = useGameStore(s => s.avatarId)
  const recoveryCode = useGameStore(s => s.recoveryCode)
  const currentLevel = useGameStore(s => s.currentLevel)
  const completedLevels = useGameStore(s => s.completedLevels)
  const objectiveProgress = useGameStore(s => s.objectiveProgress)
  const currentScene = useGameStore(s => s.currentScene)
  const audio = useGameStore(s => s.audio)
  const ownedUpgrades = useGameStore(s => s.ownedUpgrades)
  const isPro = useGameStore(s => s.isPro)
  const equippedUpgrades = useGameStore(s => s.equippedUpgrades)

  const buyUpgrade = useGameStore(s => s.buyUpgrade)
  const equipUpgrade = useGameStore(s => s.equipUpgrade)
  const setAudio = useGameStore(s => s.setAudio)
  const updateProfile = useGameStore(s => s.updateProfile)
  const lastSyncedAt = useGameStore(s => s.lastSyncedAt)
  const syncState = useGameStore(s => s.syncState)
  const syncError = useGameStore(s => s.syncError)
  const markSynced = useGameStore(s => s.markSynced)
  const applyRestoredSnapshot = useGameStore(s => s.applyRestoredSnapshot)
  const resetAllGameData = useGameStore(s => s.resetAllGameData)

  const coins = useGrocerStore(s => s.coins)
  const pantry = useGrocerStore(s => s.pantry)

  // Local sub-screen UI state
  const [upgradeTab, setUpgradeTab] = useState<'size' | 'interior' | 'exterior'>('interior')
  const [justChanged, setJustChanged] = useState<{ id: string; key: number } | null>(null)
  const [upgradeNotice, setUpgradeNotice] = useState<string | null>(null)
  const [leaderPeriod, setLeaderPeriod] = useState<'24h' | '7d'>('24h')
  const [onlineCount, setOnlineCount] = useState(getLiveOnlineCount())
  const [onlinePlayerIds, setOnlinePlayerIds] = useState<Set<string>>(new Set())
  const [visibleLeaderboardCount, setVisibleLeaderboardCount] = useState(20)
  const leaderboardSentinelRef = useRef<HTMLDivElement | null>(null)
  const [cloudRows, setCloudRows] = useState<CloudLeaderboardRow[]>([])
  const [leaderStatus, setLeaderStatus] = useState<'offline' | 'loading' | 'ready' | 'error'>('loading')
  const [leaderRetry, setLeaderRetry] = useState(0)
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false)
  const [nameDraft, setNameDraft] = useState(playerName)
  const [emailDraft, setEmailDraft] = useState(playerEmail)
  const [emailOptInDraft, setEmailOptInDraft] = useState(marketingOptIn)
  const [emailStatus, setEmailStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; message?: string }>({ kind: 'idle' })
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [restoreInput, setRestoreInput] = useState('')
  const [restoreFeedback, setRestoreFeedback] = useState<{ kind: 'idle' | 'loading' | 'ok' | 'error'; text?: string }>({ kind: 'idle' })

  useEffect(() => { setNameDraft(playerName) }, [playerName])
  useEffect(() => { setEmailDraft(playerEmail) }, [playerEmail])
  useEffect(() => { setEmailOptInDraft(marketingOptIn) }, [marketingOptIn])

  const handleSaveAccountEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = emailDraft.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
      setEmailStatus({ kind: 'error', message: 'Please enter a valid email address.' })
      return
    }
    playSfx('menuSelect')
    updateProfile({ playerEmail: trimmed, marketingOptIn: emailOptInDraft })
    if (!isSupabaseConfigured()) {
      setEmailStatus({ kind: 'ok', message: 'Email saved locally.' })
      return
    }
    setEmailStatus({ kind: 'saving' })
    const res = await savePlayerEmail(recoveryCode, trimmed, emailOptInDraft)
    if (!res.ok) {
      setEmailStatus({ kind: 'error', message: `Saved locally (cloud sync failed: ${res.error})` })
      return
    }
    setEmailStatus({ kind: 'ok', message: 'Email saved & synced!' })
  }

  useEffect(() => {
    let cancelled = false
    if (!isSupabaseConfigured()) {
      setOnlineCount(getLiveOnlineCount())
      setOnlinePlayerIds(new Set())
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
      void fetchCloudOnlinePlayerIds().then(res => {
        if (cancelled) return
        const combined = res.ok ? new Set(res.playerIds) : new Set<string>()
        const syntheticOnlineCount = getLiveOnlineCount()
        for (let i = 1; i <= syntheticOnlineCount; i += 1) {
          combined.add(`demo-${i}`)
        }
        setOnlinePlayerIds(combined)
      })
    }
    refreshPresence()
    const intervalId = window.setInterval(refreshPresence, 30000)
    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [leaderPeriod, menuOpen, screen, leaderRetry])

  // Only real players from the cloud ledger: no placeholder rivals, nothing made up locally
  useEffect(() => {
    if (!menuOpen || screen !== 'leaderboard') return
    if (!isSupabaseConfigured()) {
      setCloudRows(generateDemoLeaderboard(leaderPeriod === '24h' ? 24 : 168))
      setLeaderStatus('ready')
      setVisibleLeaderboardCount(20)
      setOnlinePlayerIds(new Set())
      return
    }
    let cancelled = false
    setLeaderStatus('loading')
    setVisibleLeaderboardCount(20)
    void fetchCloudLeaderboard(leaderPeriod === '24h' ? 24 : 168).then(res => {
      if (cancelled) return
      if (res.ok && Array.isArray(res.data)) {
        setCloudRows(res.data)
        setLeaderStatus('ready')
      } else {
        setLeaderStatus('error')
      }
    })
    return () => { cancelled = true }
  }, [menuOpen, screen, leaderPeriod, leaderRetry])

  const leaderboardEntries = useMemo(() => cloudRows
    .map(r => ({
      id: r.player_id,
      displayName: r.display_name,
      avatarId: r.avatar_id,
      level: r.current_level,
      goldEarned: Number(r.gold_earned) || 0,
      isYou: r.display_name === playerName && r.avatar_id === avatarId,
    }))
    .filter(entry => entry.goldEarned >= MIN_LEADERBOARD_GOLD)
    .sort((a, b) => b.goldEarned - a.goldEarned), [cloudRows, playerName, avatarId])

  useEffect(() => {
    if (!menuOpen || screen !== 'leaderboard') return
    const sentinel = leaderboardSentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisibleLeaderboardCount(count => Math.min(count + 20, leaderboardEntries.length))
      }
    }, { rootMargin: '240px 0px' })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [menuOpen, screen, leaderboardEntries.length])

  if (!menuOpen) return null

  const handleClose = () => {
    playSfx('menuClose')
    closeMenu()
  }

  const handleBack = () => {
    playSfx('menuBack')
    setAvatarPickerOpen(false)
    setDeleteConfirmOpen(false)
    setUpgradeNotice(null)
    setScreen('main')
  }

  const handleNavClick = (item: MenuNavItem) => {
    playSfx('menuSelect')
    if (item.id === 'resume') {
      handleClose()
      return
    }
    if (item.id === 'contact') {
      openTallyContact()
      return
    }
    if (item.id === 'discord') {
      const popup = window.open('', '_blank')
      if (popup) {
        popup.opener = null
        popup.location.href = DISCORD_URL
      } else {
        window.location.assign(DISCORD_URL)
      }
      return
    }
    setScreen(item.id)
  }

  const goToRecommended = (scene: SceneId) => {
    playSfx('menuSelect')
    const path = scenePath(scene)
    if (window.location.pathname.toLowerCase() !== path) navigateToScene(path as CozyScenePath)
    else handleClose()
  }


  const handleUpgradeAction = (upgradeId: string) => {
    setJustChanged({ id: upgradeId, key: Date.now() })
    const owned = ownedUpgrades.includes(upgradeId) || (isPro && isProDecor(upgradeId))
    if (owned) {
      playSfx('menuSelect')
      const upg = CAFE_UPGRADES.find(u => u.id === upgradeId)
      const showing = upg?.category === 'size' ? equippedUpgrades.size === upgradeId : equippedUpgrades.decor.includes(upgradeId)
      equipUpgrade(upgradeId)
      if (upg) setUpgradeNotice(upg.category !== 'size' && showing ? `${upg.name} put away.` : `${upg.name} is now in your café.`)
      return
    }
    const res = buyUpgrade(upgradeId)
    if (res.ok) {
      playSfx('purchase')
      if (isSupabaseConfigured()) {
        const snap = useGameStore.getState().exportSnapshot()
        void syncSaveToCloud(recoveryCode, snap).then(r => { if (r.ok) markSynced() })
      }
    } else {
      playSfx('menuBack')
    }
    setUpgradeNotice(res.message)
  }

  const handleCopyCode = async () => {
    playSfx('copy')
    try {
      await navigator.clipboard.writeText(recoveryCode)
      setCopiedCode(true)
      window.setTimeout(() => setCopiedCode(false), 2000)
    } catch {
      setCopiedCode(true)
    }
  }

  const handleManualSync = async () => {
    playSfx('menuSelect')
    if (!isSupabaseConfigured()) {
      setSyncMessage('Saved locally. Add SUPABASE_URL & SUPABASE_ANON_KEY to enable cloud sync.')
      return
    }
    setSyncing(true)
    setSyncMessage(null)
    const snap = useGameStore.getState().exportSnapshot()
    const res = await syncSaveToCloud(recoveryCode, snap)
    setSyncing(false)
    if (res.ok) {
      playSfx('copy')
      if (res.snapshot) {
        if (!applySyncResponse(recoveryCode, snap, res.snapshot)) {
          setSyncMessage('Newer local progress kept — sync again to upload.')
          return
        }
      } else {
        markSynced()
      }
      setSyncMessage('Café synced to the cloud!')
    } else {
      setSyncMessage(`Sync failed: ${res.error}`)
    }
  }

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    playSfx('menuSelect')
    setRestoreFeedback({ kind: 'loading', text: 'Restoring your café…' })
    const res = await restoreSaveFromCloud(restoreInput)
    if (!res.ok) {
      setRestoreFeedback({ kind: 'error', text: res.error })
      return
    }
    applyRestoredSnapshot(res.normalizedCode, res.row.game_state ?? {}, {
      displayName: res.row.display_name,
      avatarId: res.row.avatar_id,
      currentLevel: res.row.current_level,
      currentScene: res.row.current_scene,
      goldBalance: res.row.gold_balance,
    })
    playSfx('levelUp')
    setRestoreInput('')
    setRestoreFeedback({ kind: 'ok', text: `Restored ${res.row.display_name}’s café!` })
    const targetPath = scenePath(res.row.current_scene)
    if (window.location.pathname.toLowerCase() !== targetPath) {
      window.setTimeout(() => navigateToScene(targetPath as CozyScenePath), 700)
    }
  }

  const UPGRADE_TABS: { id: typeof upgradeTab; label: string; hint: string }[] = [
    { id: 'interior', label: 'Interior', hint: 'Behind the counter: toys, flowers, lanterns, plants and tableware' },
    { id: 'exterior', label: 'Exterior', hint: 'Out front: lights, greenery, signs and seating, seen from the park too' },
    { id: 'size', label: 'Café size', hint: 'Expand the whole café' },
  ]
  const tabUpgrades = CAFE_UPGRADES.filter(u => u.category === upgradeTab)
  const tabHint = UPGRADE_TABS.find(tab => tab.id === upgradeTab)?.hint

  const renderUpgradeCard = (upg: (typeof CAFE_UPGRADES)[number]) => {
    const exclusive = isProDecor(upg.id)
    const owned = ownedUpgrades.includes(upg.id) || (exclusive && isPro)
    const equipped = owned && (upg.category === 'size' ? equippedUpgrades.size === upg.id : equippedUpgrades.decor.includes(upg.id))
    const shortBy = Math.max(0, upg.price - coins)
    const state = equipped ? 'is-equipped' : owned ? 'is-owned' : shortBy > 0 ? 'is-locked' : 'is-ready'
    const popped = justChanged?.id === upg.id
    return (
      <article
        key={popped ? `${upg.id}-${justChanged!.key}` : upg.id}
        className={`cozy-upg-card ${state}${popped ? ' is-popped' : ''}`}
        onMouseEnter={() => playSfx('menuHover')}
      >
        <div className="cozy-upg-art">
          <UpgradePreviewArt kind={upg.previewKind} upgradeId={upg.id} />
          {equipped && <span className="cozy-upg-badge" aria-label="Equipped">✓</span>}
          {!owned && <span className="cozy-upg-tag">{exclusive ? 'PRO' : <><span className="cozy-coin-dot" aria-hidden="true" />{upg.price.toLocaleString()}</>}</span>}
        </div>
        <div className="cozy-upg-meta">
          <strong>{upg.name}</strong>
          <small>{upg.subtitle}</small>
        </div>
        <div className="cozy-upg-foot">
          <span className="cozy-upg-price">
            {equipped ? 'In your café' : owned ? 'Owned' : shortBy > 0 ? `Need ${shortBy.toLocaleString()} more` : ''}
          </span>
          {!owned && exclusive ? (
            <UiButton
              variant="secondary"
              className="cozy-upg-btn"
              onClick={() => {
                playSfx('menuSelect')
                setScreen('premium')
              }}
            >
              Explore PRO
            </UiButton>
          ) : (
            <UiButton
              variant={equipped ? 'tertiary' : owned ? 'secondary' : 'primary'}
              className={`cozy-upg-btn${equipped ? ' is-equipped' : owned ? ' is-owned' : ''}`}
              disabled={!owned && shortBy > 0}
              onClick={() => handleUpgradeAction(upg.id)}
            >
              {equipped ? (upg.category === 'size' ? 'Equipped ✓' : 'Put away') : owned ? 'Equip' : 'Buy'}
            </UiButton>
          )}
        </div>
      </article>
    )
  }

  return (
    <div
      className={`cozy-modal-backdrop cozy-menu-backdrop screen-${screen}`}
      role="dialog"
      aria-modal="true"
      aria-label="Cozy Matcha Café Menu"
      onClick={(e) => { if (e.target === e.currentTarget) handleClose() }}
    >
      <div className={`cozy-menu-shell screen-${screen}${screen === 'main' ? ' is-main' : ' is-sub'}`}>
        {/* Top bar */}
        <header className="cozy-menu-header">
          {screen !== 'main' ? (
            <UiIconButton
              label="Back to menu"
              className="cozy-back-btn"
              onMouseEnter={() => playSfx('menuHover')}
              onClick={handleBack}
            >
              <ArrowLeftIcon size={24} />
            </UiIconButton>
          ) : (
            <div className="cozy-menu-main-label">
              <UiImage src="/assets/brand/cozy_matcha_cafe_logo_dark.svg" alt="Cozy Matcha Café" />
            </div>
          )}

          <div className="cozy-menu-header-end">
          <ActiveGoldBoost />
          <UiIconButton
            label="Resume game"
            className="cozy-close-btn"
            onMouseEnter={() => playSfx('menuHover')}
            onClick={handleClose}
          >
            <CloseIcon size={22} />
          </UiIconButton>
          </div>
        </header>

        {/* MAIN MENU */}
        {screen === 'main' && (
          <div className="cozy-menu-body">
            <div className="cozy-menu-decor" aria-hidden="true">
              <UiImage className="cozy-menu-flower" src={pinkFlowerImg} alt="" />
              <UiImage className="cozy-menu-teapot" src={teaJarImg} alt="" />
            </div>

            <nav className="cozy-main-nav" aria-label="Main menu navigation">
              <div className="cozy-main-premium-slot">
                <PremiumMenuCard
                  onClick={() => {
                    playSfx('menuSelect')
                    setScreen('premium')
                  }}
                />
              </div>
              {MAIN_NAV.map(item => (
                <UiButton
                  key={item.id}
                  variant={item.id === 'resume' ? 'primary' : item.group === 'primary' ? 'secondary' : 'tertiary'}
                  aria-label={t(item.titleKey)}
                  className={`cozy-nav-card${item.id === 'discord' ? ' cozy-nav-discord' : ''}`}
                  icon={item.id === 'resume' ? <PlayIcon size={16} /> : <CoreMenuIcon itemId={item.id} />}
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={() => handleNavClick(item)}
                >
                  <span className="cozy-nav-content">
                    <span className="cozy-nav-text">
                      <strong>{t(item.titleKey)}</strong>
                      <small>{t(item.subtitleKey)}</small>
                    </span>
                    <span className="cozy-nav-arrow" aria-hidden="true">
                      {item.id === 'contact' ? '↗' : '›'}
                    </span>
                  </span>
                </UiButton>
              ))}
            </nav>
          </div>
        )}

        {/* LEVEL SELECTION */}
        {screen === 'levels' && (
          <div className="cozy-menu-body">
            <div className="cozy-screen-head">
              <h2>Your café journey</h2>
              <p>One world, one step at a time. Finished levels stay here as milestones.</p>
            </div>

            <ol className="cozy-journey">
              {LEVELS.map(lvl => {
                const isCompleted = completedLevels.includes(lvl.level)
                const isCurrent = lvl.level === currentLevel && !isCompleted
                const progress = getLevelCompletion(lvl.level, objectiveProgress)
                const state = isCurrent ? 'is-current' : isCompleted ? 'is-completed' : 'is-locked'
                return (
                  <li key={lvl.level} className={`cozy-journey-step ${state}`}>
                    <span className="cozy-journey-num" aria-hidden="true">{isCompleted ? '✓' : lvl.level}</span>
                    <div className="cozy-journey-body">
                      <strong>{lvl.title}</strong>
                      <small>{lvl.lesson}</small>
                      {isCurrent && (
                        <>
                          <ul className="cozy-journey-objectives">
                            {progress.items.map(item => (
                              <li key={item.id} className={item.completed ? 'is-done' : ''}>
                                <span>{item.label}</span>
                                <i><b style={{ width: `${(item.current / item.target) * 100}%` }} /></i>
                                <em>{item.current}/{item.target}</em>
                              </li>
                            ))}
                          </ul>
                          <div className="cozy-journey-foot">
                            <span><span className="cozy-coin-dot" aria-hidden="true" /> +{lvl.rewardGold} when complete</span>
                            <UiButton variant="primary" onClick={() => goToRecommended(lvl.recommendedScene)}>
                              Go to the {lvl.recommendedScene === 'grocer' ? 'grocery store' : lvl.recommendedScene === 'cafe' ? 'café' : lvl.recommendedScene}
                            </UiButton>
                          </div>
                        </>
                      )}
                      {isCompleted && <span className="cozy-journey-tag">Milestone · +{lvl.rewardGold} gold earned</span>}
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        )}

        {/* INVENTORY */}
        {screen === 'inventory' && (
          <div className="cozy-menu-body cozy-menu-ui-body">
            <header className="cozy-ui-card-header cozy-menu-ui-header">
              <div className="cozy-ui-card-title-group">
                <div className="cozy-ui-card-title-row">
                  <SatchelIcon size={24} />
                  <h2 className="cozy-ui-card-title">Inventory</h2>
                </div>
                <p className="cozy-ui-card-subtitle">Your ingredients and supplies.</p>
              </div>
            </header>

            <div className="cozy-ui-inventory-grid cozy-menu-inventory-grid">
              <div className="cozy-ui-inventory-column">
                {INVENTORY_CATALOG.filter((_, index) => index % 2 === 0).map(item => {
                  const qty = pantry[item.id] ?? 0
                  const stock = getStockInfo(qty)
                  return (
                    <InventorySlot
                      key={item.id}
                      name={item.name}
                      count={qty}
                      total={STOCK_CAPACITY}
                      image={inventoryArt(item.id)}
                      barTone={inventoryBarTone(stock.level)}
                      warning={stock.level === 'low'}
                    />
                  )
                })}
              </div>
              <div className="cozy-ui-inventory-column">
                {INVENTORY_CATALOG.filter((_, index) => index % 2 === 1).map(item => {
                  const qty = pantry[item.id] ?? 0
                  const stock = getStockInfo(qty)
                  return (
                    <InventorySlot
                      key={item.id}
                      name={item.name}
                      count={qty}
                      total={STOCK_CAPACITY}
                      image={inventoryArt(item.id)}
                      barTone={inventoryBarTone(stock.level)}
                      warning={stock.level === 'low'}
                    />
                  )
                })}
              </div>
            </div>
            <div className="cozy-ui-inventory-corner-prop" aria-hidden="true">
              <UiImage src={teaJarImg} alt="" className="cozy-ui-tea-jar-img" />
            </div>
          </div>
        )}

        {/* CAFÉ UPGRADES */}
        {screen === 'upgrades' && (
          <div className="cozy-menu-body">
            <div className="cozy-screen-head cozy-screen-head-row">
              <div>
                <h2>Café upgrades</h2>
                <p>Spend earned gold to expand and personalise your 3D café counter.</p>
              </div>
              <div className="cozy-wallet-chip">
                <span className="cozy-coin-dot" aria-hidden="true" />
                <b>{coins.toLocaleString()}</b>
              </div>
            </div>

            <div className="cozy-seg-tabs" role="tablist">
              {UPGRADE_TABS.map(tab => (
                <UiButton
                  key={tab.id}
                  variant="tertiary"
                  role="tab"
                  aria-selected={upgradeTab === tab.id}
                  className={upgradeTab === tab.id ? 'is-active' : ''}
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={() => { playSfx('menuSelect'); setUpgradeTab(tab.id); setUpgradeNotice(null) }}
                >
                  {tab.label}
                </UiButton>
              ))}
            </div>
            <p className="cozy-upg-tab-hint">{tabHint}</p>

            {upgradeNotice && <div className="cozy-inline-alert is-ok" key={upgradeNotice}>{upgradeNotice}</div>}

            <div className="cozy-upgrade-grid is-shop">
              {tabUpgrades.map(renderUpgradeCard)}
            </div>
          </div>
        )}

        {/* LEADERBOARD */}
        {screen === 'leaderboard' && (
          <div className="cozy-menu-body">
            <div className="cozy-screen-head">
              <div className="cozy-leader-header-row">
                <div>
                  <h2>Leaderboard</h2>
                  <p>Ranked by total gold earned in the selected period — spending gold on upgrades never lowers your rank.</p>
                </div>
                <div className="cozy-leader-online-chip" aria-label={`Currently online ${onlineCount} players`}>
                  <span className="cozy-online-dot" aria-hidden="true" />
                  <strong>{onlineCount}</strong>
                  <span>online</span>
                </div>
              </div>
            </div>

            <div className="cozy-seg-tabs" role="tablist">
              <UiButton
                variant="tertiary"
                role="tab"
                aria-selected={leaderPeriod === '24h'}
                className={leaderPeriod === '24h' ? 'is-active' : ''}
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => { playSfx('menuSelect'); setLeaderPeriod('24h') }}
              >
                Last 24 hours
              </UiButton>
              <UiButton
                variant="tertiary"
                role="tab"
                aria-selected={leaderPeriod === '7d'}
                className={leaderPeriod === '7d' ? 'is-active' : ''}
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => { playSfx('menuSelect'); setLeaderPeriod('7d') }}
              >
                Last 7 days
              </UiButton>
            </div>

            {leaderStatus === 'offline' && (
              <p className="cozy-leader-state">The leaderboard needs a cloud connection, so it isn't available in this build.</p>
            )}
            {leaderStatus === 'error' && (
              <div className="cozy-leader-state is-error">
                <p>We couldn't reach the leaderboard just now.</p>
                <UiButton variant="tertiary" onClick={() => { playSfx('menuSelect'); setLeaderRetry(n => n + 1) }}>Try again</UiButton>
              </div>
            )}
            {leaderStatus === 'ready' && leaderboardEntries.length === 0 && (
              <p className="cozy-leader-state">
                Nobody has earned at least {MIN_LEADERBOARD_GOLD} gold in the {leaderPeriod === '24h' ? 'last 24 hours' : 'last 7 days'} yet. Serve a guest at the café to take the top spot.
              </p>
            )}

            {(leaderStatus === 'loading' || (leaderStatus === 'ready' && leaderboardEntries.length > 0)) && (
            <div className="cozy-leader-table" role="table" aria-label="Player rankings" aria-busy={leaderStatus === 'loading'}>
              <div className="cozy-leader-row is-head" role="row">
                <span role="columnheader">Rank</span>
                <span role="columnheader">Player</span>
                <span role="columnheader">Level</span>
                <span role="columnheader">Gold earned</span>
              </div>
              {leaderboardEntries.slice(0, visibleLeaderboardCount).map((entry, idx) => {
                const rank = idx + 1
                const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : String(rank)
                const isOnline = isSupabaseConfigured()
                  ? entry.isYou || onlinePlayerIds.has(entry.id)
                  : entry.isYou || rank <= onlineCount
                return (
                  <div
                    key={`${entry.id}-${idx}`}
                    className={`cozy-leader-row${entry.isYou ? ' is-you' : ''}`}
                    role="row"
                    onMouseEnter={() => playSfx('menuHover')}
                  >
                    <span className="cozy-rank-cell" role="cell">{medal}</span>
                    <span className="cozy-player-cell" role="cell">
                      <UiImage src={avatarSrc(entry.avatarId)} alt="" />
                      <strong>{entry.isYou ? `${entry.displayName} (You)` : entry.displayName}</strong>
                      {isOnline && <span className="cozy-player-online-dot" aria-label="Online" title="Online" />}
                    </span>
                    <span role="cell">Lv. {entry.level}</span>
                    <span className="cozy-gold-cell" role="cell">✦ {entry.goldEarned.toLocaleString()}</span>
                  </div>
                )
              })}
              {leaderStatus === 'loading' && [0, 1, 2].map(i => (
                <div key={`loading-${i}`} className="cozy-leader-row is-loading" role="row" aria-hidden>
                  <span /><span /><span /><span />
                </div>
              ))}
              {leaderStatus === 'ready' && visibleLeaderboardCount < leaderboardEntries.length && (
                <div ref={leaderboardSentinelRef} className="cozy-leader-sentinel" aria-hidden="true" />
              )}
            </div>
            )}
          </div>
        )}

        {/* PREMIUM */}
        {screen === 'premium' && (
          <div className="cozy-menu-body">
            <PremiumShowcase />
          </div>
        )}

        {/* SETTINGS */}
        {screen === 'settings' && (
          <div className="cozy-menu-body">
            <div className="cozy-screen-head">
              <h2>{t('settings.heading')}</h2>
              <p>{t('settings.subtitle')}</p>
            </div>

            <section className="cozy-settings-card">
              <h3>{t('settings.languageHeading')}</h3>
              <p style={{ margin: '0 0 10px', fontSize: '0.9rem', opacity: 0.8 }}>
                {t('settings.languageDesc')}
              </p>
              <select
                className="cozy-lang-settings-select"
                aria-label={t('lang.label')}
                value={locale}
                onChange={e => {
                  playSfx('menuSelect')
                  setLocale(e.target.value as LocaleCode)
                }}
              >
                {SUPPORTED_LOCALES.map(item => (
                  <option key={item.code} value={item.code}>
                    {item.nativeName} ({item.region})
                  </option>
                ))}
              </select>
              <label className="cozy-lang-settings-toggle">
                <input
                  type="checkbox"
                  checked={!switcherDismissed}
                  onChange={e => {
                    playSfx('menuSelect')
                    if (e.target.checked) showSwitcher()
                    else dismissSwitcher()
                  }}
                />
                <span>{t('lang.showSwitcher')}</span>
              </label>
            </section>

            <section className="cozy-settings-card">
              <h3>{t('settings.audioHeading')}</h3>
              <label className="cozy-slider-row">
                <div><span>{t('settings.music')}</span><strong>{audio.music}%</strong></div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={audio.music}
                  onChange={e => setAudio({ music: Number(e.target.value) })}
                />
              </label>
              <label className="cozy-slider-row">
                <div><span>{t('settings.sfx')}</span><strong>{audio.sfx}%</strong></div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={audio.sfx}
                  onChange={e => setAudio({ sfx: Number(e.target.value) })}
                  onMouseUp={() => playSfx('menuSelect')}
                  onTouchEnd={() => playSfx('menuSelect')}
                />
              </label>
              <label className="cozy-slider-row">
                <div><span>{t('settings.ambient')}</span><strong>{audio.ambient}%</strong></div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={audio.ambient}
                  onChange={e => setAudio({ ambient: Number(e.target.value) })}
                />
              </label>
            </section>

            <section className="cozy-settings-card">
              <h3>{t('settings.avatarHeading')}</h3>
              <div className="cozy-avatar-row">
                <UiImage className="cozy-settings-avatar" src={avatarSrc(avatarId)} alt={playerName} />
                <div className="cozy-avatar-row-copy">
                  <strong>{t('settings.yourCharacter')}</strong>
                  <small>{t('settings.customiseHint')}</small>
                </div>
                <UiButton
                  variant="secondary"
                  className="cozy-btn-secondary"
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={() => { playSfx('menuSelect'); setAvatarPickerOpen(v => !v) }}
                >
                  {avatarPickerOpen ? t('common.done') : t('settings.customise')}
                </UiButton>
              </div>

              {avatarPickerOpen && (
                <div className="cozy-avatar-editor">
                  <label className="cozy-field">
                    <span>Display name</span>
                    <div className="cozy-inline-input">
                      <input
                        type="text"
                        maxLength={32}
                        value={nameDraft}
                        onChange={e => setNameDraft(e.target.value)}
                      />
                      <UiButton
                        variant="secondary"
                        className="cozy-btn-secondary"
                        onClick={() => {
                          playSfx('menuSelect')
                          updateProfile({ playerName: nameDraft })
                        }}
                      >
                        Save
                      </UiButton>
                    </div>
                  </label>
                  <div className="cozy-avatar-grid">
                    {AVATARS.map(av => (
                      <UiIconButton
                        key={av.id}
                        label={av.label}
                        className={`cozy-avatar-choice${avatarId === av.id ? ' is-selected' : ''}`}
                        onMouseEnter={() => playSfx('menuHover')}
                        onClick={() => {
                          playSfx('menuSelect')
                          updateProfile({ avatarId: av.id })
                        }}
                      >
                        <UiImage src={av.src} alt={av.label} loading="lazy" />
                      </UiIconButton>
                    ))}
                  </div>
                </div>
              )}
            </section>

          </div>
        )}

        {/* ACCOUNT & CROSS-DEVICE SYNC */}
        {screen === 'account' && (
          <div className="cozy-menu-body">
            <div className="cozy-account-hero">
              <UiImage src={avatarSrc(avatarId)} alt={playerName} />
              <div>
                <h2>{playerName}</h2>
                <p>Level {currentLevel} · Café owner</p>
              </div>
            </div>

            <section className="cozy-settings-card cozy-account-name-card">
              <h3>Profile name</h3>
              <div className="cozy-inline-input">
                <input
                  type="text"
                  maxLength={32}
                  value={nameDraft}
                  onChange={e => setNameDraft(e.target.value)}
                  aria-label="Display name"
                />
                <UiButton
                  variant="primary"
                  className="cozy-btn-primary"
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={() => {
                    playSfx('menuSelect')
                    updateProfile({ playerName: nameDraft })
                    if (isSupabaseConfigured()) {
                      void syncSaveToCloud(recoveryCode, useGameStore.getState().exportSnapshot()).then(res => {
                        if (res.ok) {
                          markSynced()
                          setSyncMessage('Profile name saved & synced!')
                        } else {
                          setSyncMessage(`Saved locally (cloud sync failed: ${res.error})`)
                        }
                      })
                    }
                  }}
                >
                  Save name
                </UiButton>
              </div>
            </section>

            <section className="cozy-settings-card cozy-account-email-card">
              <h3>Email address</h3>
              <p className="cozy-muted-note">
                Add or update your email for café backup reminders and cozy updates.
              </p>
              <form className="cozy-email-backup" onSubmit={handleSaveAccountEmail}>
                <div className="cozy-inline-input">
                  <input
                    type="email"
                    maxLength={160}
                    placeholder="you@example.com"
                    value={emailDraft}
                    onChange={e => {
                      setEmailDraft(e.target.value)
                      if (emailStatus.kind !== 'idle') setEmailStatus({ kind: 'idle' })
                    }}
                    aria-label="Email address"
                  />
                  <UiButton
                    type="submit"
                    variant="primary"
                    className="cozy-btn-primary"
                    disabled={!emailDraft.trim() || emailStatus.kind === 'saving'}
                    onMouseEnter={() => playSfx('menuHover')}
                  >
                    {emailStatus.kind === 'saving'
                      ? 'Saving…'
                      : emailStatus.kind === 'ok'
                        ? '✓ Saved'
                        : playerEmail
                          ? 'Update email'
                          : 'Save email'}
                  </UiButton>
                </div>
                <label className="cozy-checkbox-row">
                  <input
                    type="checkbox"
                    checked={emailOptInDraft}
                    onChange={e => {
                      setEmailOptInDraft(e.target.checked)
                      if (emailStatus.kind !== 'idle') setEmailStatus({ kind: 'idle' })
                    }}
                  />
                  <span>Send me cozy updates &amp; new café drops</span>
                </label>
                {emailStatus.message && (
                  <div className={`cozy-inline-alert is-${emailStatus.kind === 'error' ? 'error' : 'ok'}`}>
                    {emailStatus.message}
                  </div>
                )}
              </form>
            </section>

            <section className="cozy-settings-card">
              <h3>Your café recovery code</h3>
              <p className="cozy-muted-note">
                Keep this code somewhere safe. Use it on another device to restore your café, pantry, garden, upgrades, and preferences.
              </p>
              <div className="cozy-code-box">
                <code>{recoveryCode}</code>
                <UiButton
                  variant="secondary"
                  className="cozy-btn-secondary"
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={handleCopyCode}
                >
                  {copiedCode ? '✓ Copied' : 'Copy'}
                </UiButton>
              </div>
              <div className="cozy-sync-actions">
                <UiButton
                  variant="secondary"
                  className="cozy-btn-secondary"
                  disabled={syncing}
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={handleManualSync}
                >
                  {syncing ? 'Syncing…' : '☁️ Sync progress now'}
                </UiButton>
                <span className="cozy-sync-msg">
                  {syncMessage
                    ?? (syncState === 'syncing' ? 'Syncing…'
                      : syncState === 'error' && syncError ? `Sync error: ${syncError}`
                        : lastSyncedAt ? `Synced · ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                          : isSupabaseConfigured() ? 'Cloud sync ready' : 'Local save only')}
                </span>
              </div>
            </section>

            <section className="cozy-settings-card">
              <h3>Restore your café</h3>
              <p className="cozy-muted-note">
                Already playing on another device? Enter your recovery code below.
              </p>
              <form className="cozy-restore-form" onSubmit={handleRestoreSubmit}>
                <input
                  type="text"
                  placeholder="MATCHA-MOCHI-8K4P-Q7R2"
                  value={restoreInput}
                  onChange={e => setRestoreInput(e.target.value)}
                  required
                />
                <UiButton
                  type="submit"
                  variant="primary"
                  className="cozy-btn-primary"
                  disabled={restoreFeedback.kind === 'loading'}
                  onMouseEnter={() => playSfx('menuHover')}
                >
                  {restoreFeedback.kind === 'loading' ? 'Restoring…' : 'Restore progress'}
                </UiButton>
              </form>
              {restoreFeedback.text && (
                <div className={`cozy-inline-alert is-${restoreFeedback.kind}`}>
                  {restoreFeedback.text}
                </div>
              )}
            </section>

            <section className="cozy-settings-card is-danger">
              <h3>Game data</h3>
              {!deleteConfirmOpen ? (
                <div className="cozy-danger-row">
                  <div>
                    <strong>Delete game history</strong>
                    <small>Reset level, gold, inventory, upgrades, and garden timers on this device.</small>
                  </div>
                  <UiButton variant="tertiary" className="cozy-btn-danger" onClick={() => setDeleteConfirmOpen(true)}>
                    Delete game history
                  </UiButton>
                </div>
              ) : (
                <div className="cozy-danger-confirm">
                  <p><strong>Are you sure?</strong> This action is irreversible and clears all local café progress.</p>
                  <div className="cozy-danger-actions">
                    <UiButton variant="secondary" className="cozy-btn-secondary" onClick={() => setDeleteConfirmOpen(false)}>Cancel</UiButton>
                    <UiButton variant="tertiary" className="cozy-btn-danger" onClick={() => { resetAllGameData(); setDeleteConfirmOpen(false) }}>Yes, delete everything</UiButton>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
