import { useEffect, useMemo, useState } from 'react'
import { playSfx } from '../sfx'
import { useGrocerStore } from '../store'
import {
  AVATARS,
  CAFE_UPGRADES,
  CONTACT_US_URL,
  INVENTORY_CATALOG,
  LEVELS,
  RIVAL_LEADERBOARD_PLAYERS,
  avatarSrc,
  getStockInfo,
  scenePath,
  type UpgradeCategory,
} from './gameData'
import {
  getEarnedInWindow,
  getLevelCompletion,
  useGameStore,
  type MenuScreen,
} from './gameStore'
import {
  fetchCloudLeaderboard,
  isSupabaseConfigured,
  restoreSaveFromCloud,
  syncSaveToCloud,
  type CloudLeaderboardRow,
} from './supabaseSync'
import { UpgradePreviewArt } from './UpgradePreviewArt'
import { UiButton, UiIconButton } from '../visual-system/ui/Button'
import { UiImage } from '../visual-system/ui/Image'
import { InventorySlot, type InventoryBarTone } from '../visual-system/ui/components/InventorySlot'
import { CoreIcon, PlayIcon, ArrowLeftIcon, CloseIcon, type CoreIconId } from '../visual-system/ui/icons'
import { SatchelIcon } from '../visual-system/ui/components/UiChromeIcons'
import teaJarImg from '../visual-system/ui/assets/inventory/tea-jar.png'
import pinkFlowerImg from '../visual-system/ui/assets/personalise/pink-flower.png'
import matchaPowderImg from '../visual-system/ui/assets/inventory/matcha-powder.png'
import teaLeavesImg from '../visual-system/ui/assets/inventory/tea-leaves.png'
import sugarCubesImg from '../visual-system/ui/assets/inventory/sugar-cubes.png'
import fruitImg from '../visual-system/ui/assets/inventory/fruit.png'
import milkImg from '../visual-system/ui/assets/inventory/milk.png'
import waterImg from '../visual-system/ui/assets/inventory/water.png'
import iceCubesImg from '../visual-system/ui/assets/inventory/ice-cubes.png'

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

const INVENTORY_IMAGES: Record<string, string> = {
  matcha: matchaPowderImg,
  tea: teaLeavesImg,
  sugar: sugarCubesImg,
  strawberry: fruitImg,
  blueberry: fruitImg,
  banana: fruitImg,
  mango: fruitImg,
  peach: fruitImg,
  watermelon: fruitImg,
  milk: milkImg,
  water: waterImg,
  ice: iceCubesImg,
  honey: teaJarImg,
}

function inventoryBarTone(level: string): InventoryBarTone {
  if (level === 'well') return 'green'
  if (level === 'moderate') return 'olive'
  if (level === 'low') return 'orange'
  return 'red'
}

type MenuNavItem = {
  id: MenuScreen | 'contact' | 'resume'
  title: string
  subtitle: string
  group: 'primary' | 'utility'
}

const MAIN_NAV: MenuNavItem[] = [
  { id: 'resume', title: 'Resume', subtitle: 'Continue your café journey', group: 'primary' },
  { id: 'upgrades', title: 'Café upgrades', subtitle: 'Make your café your own', group: 'primary' },
  { id: 'levels', title: 'Level journey', subtitle: 'Choose your next chapter', group: 'primary' },
  { id: 'settings', title: 'Settings', subtitle: 'Personalise your experience', group: 'primary' },
  { id: 'inventory', title: 'Inventory', subtitle: 'Manage your ingredients', group: 'utility' },
  { id: 'leaderboard', title: 'Leaderboard', subtitle: 'See how other players are doing', group: 'utility' },
  { id: 'account', title: 'Account', subtitle: 'Manage and sync your progress', group: 'utility' },
  { id: 'contact', title: 'Contact us', subtitle: 'Get help or share feedback', group: 'utility' },
]

function CoreMenuIcon({ itemId }: { itemId: MenuNavItem['id'] }) {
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
  const menuOpen = useGameStore(s => s.menuOpen)
  const screen = useGameStore(s => s.activeMenuScreen)
  const setScreen = useGameStore(s => s.setActiveMenuScreen)
  const closeMenu = useGameStore(s => s.closeMenu)

  const playerName = useGameStore(s => s.playerName)
  const avatarId = useGameStore(s => s.avatarId)
  const recoveryCode = useGameStore(s => s.recoveryCode)
  const currentLevel = useGameStore(s => s.currentLevel)
  const completedLevels = useGameStore(s => s.completedLevels)
  const objectiveProgress = useGameStore(s => s.objectiveProgress)
  const currentScene = useGameStore(s => s.currentScene)
  const audio = useGameStore(s => s.audio)
  const ownedUpgrades = useGameStore(s => s.ownedUpgrades)
  const equippedUpgrades = useGameStore(s => s.equippedUpgrades)
  const earningsHistory = useGameStore(s => s.earningsHistory)
  const lastSyncedAt = useGameStore(s => s.lastSyncedAt)
  const syncState = useGameStore(s => s.syncState)
  const syncError = useGameStore(s => s.syncError)

  const selectLevel = useGameStore(s => s.selectLevel)
  const buyUpgrade = useGameStore(s => s.buyUpgrade)
  const equipUpgrade = useGameStore(s => s.equipUpgrade)
  const setAudio = useGameStore(s => s.setAudio)
  const updateProfile = useGameStore(s => s.updateProfile)
  const markSynced = useGameStore(s => s.markSynced)
  const applyRestoredSnapshot = useGameStore(s => s.applyRestoredSnapshot)
  const resetAllGameData = useGameStore(s => s.resetAllGameData)

  const coins = useGrocerStore(s => s.coins)
  const pantry = useGrocerStore(s => s.pantry)

  // Local sub-screen UI state
  const [upgradeTab, setUpgradeTab] = useState<'size' | 'personalisation'>('size')
  const [upgradeNotice, setUpgradeNotice] = useState<string | null>(null)
  const [leaderPeriod, setLeaderPeriod] = useState<'24h' | '7d'>('24h')
  const [cloudRows, setCloudRows] = useState<CloudLeaderboardRow[] | null>(null)
  const [leaderLoading, setLeaderLoading] = useState(false)
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false)
  const [nameDraft, setNameDraft] = useState(playerName)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [restoreInput, setRestoreInput] = useState('')
  const [restoreFeedback, setRestoreFeedback] = useState<{ kind: 'idle' | 'loading' | 'ok' | 'error'; text?: string }>({ kind: 'idle' })

  useEffect(() => { setNameDraft(playerName) }, [playerName])

  useEffect(() => {
    if (!menuOpen || screen !== 'leaderboard') return
    if (!isSupabaseConfigured()) {
      setCloudRows(null)
      return
    }
    let cancelled = false
    setLeaderLoading(true)
    void fetchCloudLeaderboard(leaderPeriod === '24h' ? 24 : 168).then(res => {
      if (cancelled) return
      setLeaderLoading(false)
      if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
        setCloudRows(res.data)
      } else {
        setCloudRows(null)
      }
    })
    return () => { cancelled = true }
  }, [menuOpen, screen, leaderPeriod])

  const leaderboardEntries = useMemo(() => {
    const myEarned = getEarnedInWindow(earningsHistory, leaderPeriod === '24h' ? DAY_MS : WEEK_MS)
    if (cloudRows && cloudRows.length > 0) {
      const mapped = cloudRows.map(r => ({
        id: r.player_id,
        displayName: r.display_name,
        avatarId: r.avatar_id,
        level: r.current_level,
        goldEarned: Number(r.gold_earned) || 0,
        isYou: r.display_name === playerName && r.avatar_id === avatarId,
      }))
      if (!mapped.some(e => e.isYou)) {
        mapped.push({
          id: 'you',
          displayName: playerName,
          avatarId,
          level: currentLevel,
          goldEarned: myEarned,
          isYou: true,
        })
      }
      return mapped.sort((a, b) => b.goldEarned - a.goldEarned)
    }

    const rivals = RIVAL_LEADERBOARD_PLAYERS.map(r => ({
      id: r.id,
      displayName: r.displayName,
      avatarId: r.avatarId,
      level: r.level,
      goldEarned: leaderPeriod === '24h' ? r.gold24h : r.gold7d,
      isYou: false,
    }))
    rivals.push({
      id: 'you',
      displayName: playerName,
      avatarId,
      level: currentLevel,
      goldEarned: myEarned,
      isYou: true,
    })
    return rivals.sort((a, b) => b.goldEarned - a.goldEarned)
  }, [cloudRows, earningsHistory, leaderPeriod, playerName, avatarId, currentLevel])

  if (!menuOpen) return null

  const maxUnlocked = Math.min(
    LEVELS.length,
    Math.max(currentLevel, ...(completedLevels.length ? completedLevels.map(l => l + 1) : [1])),
  )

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
      window.open(CONTACT_US_URL, '_blank', 'noopener,noreferrer')
      return
    }
    setScreen(item.id)
  }

  const handleSelectLevel = (level: number) => {
    if (level > maxUnlocked) return
    playSfx('menuSelect')
    const wasCurrent = level === currentLevel
    selectLevel(level)
    if (wasCurrent) {
      // Restore player's saved location without restarting the level
      const savedPath = scenePath(currentScene)
      if (window.location.pathname.toLowerCase() !== savedPath) {
        window.location.assign(savedPath)
      }
    }
  }

  const handleUpgradeAction = (upgradeId: string) => {
    const owned = ownedUpgrades.includes(upgradeId)
    if (owned) {
      playSfx('menuSelect')
      equipUpgrade(upgradeId)
      const upg = CAFE_UPGRADES.find(u => u.id === upgradeId)
      setUpgradeNotice(upg ? `Updated ${upg.name} in your café.` : null)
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
    const res = await syncSaveToCloud(recoveryCode, useGameStore.getState().exportSnapshot())
    setSyncing(false)
    if (res.ok) {
      playSfx('copy')
      markSynced()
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
      window.setTimeout(() => window.location.assign(targetPath), 700)
    }
  }

  const sizeUpgrades = CAFE_UPGRADES.filter(u => u.category === 'size')
  const personalisationGroups: { category: Exclude<UpgradeCategory, 'size'>; title: string; subtitle: string }[] = [
    { category: 'seating', title: 'Seating', subtitle: 'Chairs, benches and tables' },
    { category: 'lighting', title: 'Lighting', subtitle: 'Lanterns and decorative lights' },
    { category: 'greenery', title: 'Greenery', subtitle: 'Plants, flowers and shrubs' },
  ]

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

          <UiIconButton
            label="Resume game"
            className="cozy-close-btn"
            onMouseEnter={() => playSfx('menuHover')}
            onClick={handleClose}
          >
            <CloseIcon size={22} />
          </UiIconButton>
        </header>

        {/* MAIN MENU */}
        {screen === 'main' && (
          <div className="cozy-menu-body">
            <div className="cozy-menu-decor" aria-hidden="true">
              <UiImage className="cozy-menu-flower" src={pinkFlowerImg} alt="" />
              <UiImage className="cozy-menu-teapot" src={teaJarImg} alt="" />
            </div>

            <nav className="cozy-main-nav" aria-label="Main menu navigation">
              {MAIN_NAV.map(item => (
                <UiButton
                  key={item.id}
                  variant={item.id === 'resume' ? 'primary' : item.group === 'primary' ? 'secondary' : 'tertiary'}
                  aria-label={item.title}
                  className="cozy-nav-card"
                  icon={item.id === 'resume' ? <PlayIcon size={16} /> : <CoreMenuIcon itemId={item.id} />}
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={() => handleNavClick(item)}
                >
                  <span className="cozy-nav-content">
                    <span className="cozy-nav-text">
                      <strong>{item.title}</strong>
                      <small>{item.subtitle}</small>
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
              <p>Choose a level to continue playing. Your current location, pantry, and progress are preserved.</p>
            </div>

            <div className="cozy-level-grid">
              {LEVELS.map(lvl => {
                const isCompleted = completedLevels.includes(lvl.level)
                const isCurrent = lvl.level === currentLevel
                const isLocked = lvl.level > maxUnlocked
                const progress = getLevelCompletion(lvl.level, objectiveProgress)

                return (
                  <UiButton
                    key={lvl.level}
                    variant="tertiary"
                    disabled={isLocked}
                    className={`cozy-level-card${isCurrent ? ' is-current' : isCompleted ? ' is-completed' : ' is-locked'}`}
                    onMouseEnter={() => { if (!isLocked) playSfx('menuHover') }}
                    onClick={() => handleSelectLevel(lvl.level)}
                  >
                    <span className="cozy-level-num">{lvl.level}</span>
                    <strong className="cozy-level-name">{lvl.title}</strong>
                    <span className="cozy-level-status">
                      {isCurrent ? `Current · ${progress.completedCount}/${progress.totalCount}` : isCompleted ? '✓ Completed' : '🔒 Locked'}
                    </span>
                  </UiButton>
                )
              })}
            </div>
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
                      total={20}
                      image={INVENTORY_IMAGES[item.id] ?? matchaPowderImg}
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
                      total={20}
                      image={INVENTORY_IMAGES[item.id] ?? matchaPowderImg}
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
              <UiButton
                variant="tertiary"
                role="tab"
                aria-selected={upgradeTab === 'size'}
                className={upgradeTab === 'size' ? 'is-active' : ''}
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => { playSfx('menuSelect'); setUpgradeTab('size') }}
              >
                Café size
              </UiButton>
              <UiButton
                variant="tertiary"
                role="tab"
                aria-selected={upgradeTab === 'personalisation'}
                className={upgradeTab === 'personalisation' ? 'is-active' : ''}
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => { playSfx('menuSelect'); setUpgradeTab('personalisation') }}
              >
                Café personalisation
              </UiButton>
            </div>

            {upgradeNotice && <div className="cozy-inline-alert is-ok">{upgradeNotice}</div>}

            {upgradeTab === 'size' ? (
              <div className="cozy-upgrade-grid">
                {sizeUpgrades.map(upg => {
                  const owned = ownedUpgrades.includes(upg.id)
                  const equipped = equippedUpgrades.size === upg.id
                  const canAfford = coins >= upg.price
                  return (
                    <article key={upg.id} className={`cozy-upg-card${equipped ? ' is-equipped' : ''}`} onMouseEnter={() => playSfx('menuHover')}>
                      <UpgradePreviewArt kind={upg.previewKind} />
                      <div className="cozy-upg-meta">
                        <strong>{upg.name}</strong>
                        <small>{upg.subtitle}</small>
                      </div>
                      <div className="cozy-upg-foot">
                        <span className="cozy-upg-price">{owned ? (equipped ? 'Equipped' : 'Owned') : `✦ ${upg.price}`}</span>
                        <UiButton
                          variant={equipped ? 'tertiary' : owned ? 'secondary' : 'primary'}
                          className={`cozy-upg-btn${equipped ? ' is-equipped' : owned ? ' is-owned' : ''}`}
                          disabled={!owned && !canAfford}
                          onClick={() => handleUpgradeAction(upg.id)}
                        >
                          {equipped ? 'Equipped ✓' : owned ? 'Equip' : 'Purchase'}
                        </UiButton>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="cozy-upgrade-sections">
                {personalisationGroups.map(group => {
                  const items = CAFE_UPGRADES.filter(u => u.category === group.category)
                  return (
                    <section key={group.category} className="cozy-upg-section">
                      <div className="cozy-upg-section-head">
                        <h3>{group.title}</h3>
                        <span>{group.subtitle}</span>
                      </div>
                      <div className="cozy-upgrade-grid">
                        {items.map(upg => {
                          const owned = ownedUpgrades.includes(upg.id)
                          const equipped = equippedUpgrades[group.category] === upg.id
                          const canAfford = coins >= upg.price
                          return (
                            <article key={upg.id} className={`cozy-upg-card${equipped ? ' is-equipped' : ''}`} onMouseEnter={() => playSfx('menuHover')}>
                              <UpgradePreviewArt kind={upg.previewKind} />
                              <div className="cozy-upg-meta">
                                <strong>{upg.name}</strong>
                                <small>{upg.subtitle}</small>
                              </div>
                              <div className="cozy-upg-foot">
                                <span className="cozy-upg-price">{owned ? (equipped ? 'Equipped' : 'Owned') : `✦ ${upg.price}`}</span>
                                <UiButton
                                  variant={equipped ? 'tertiary' : owned ? 'secondary' : 'primary'}
                                  className={`cozy-upg-btn${equipped ? ' is-equipped' : owned ? ' is-owned' : ''}`}
                                  disabled={!owned && !canAfford}
                                  onClick={() => handleUpgradeAction(upg.id)}
                                >
                                  {equipped ? 'Equipped ✓' : owned ? 'Equip' : 'Purchase'}
                                </UiButton>
                              </div>
                            </article>
                          )
                        })}
                      </div>
                    </section>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* LEADERBOARD */}
        {screen === 'leaderboard' && (
          <div className="cozy-menu-body">
            <div className="cozy-screen-head">
              <h2>Leaderboard</h2>
              <p>Ranked by total gold earned in the selected period — spending gold on upgrades never lowers your rank.</p>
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

            {leaderLoading && <p className="cozy-muted-note">Refreshing café rankings…</p>}

            <div className="cozy-leader-table" role="table" aria-label="Player rankings">
              <div className="cozy-leader-row is-head" role="row">
                <span role="columnheader">Rank</span>
                <span role="columnheader">Player</span>
                <span role="columnheader">Level</span>
                <span role="columnheader">Gold earned</span>
              </div>
              {leaderboardEntries.map((entry, idx) => {
                const rank = idx + 1
                const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : String(rank)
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
                    </span>
                    <span role="cell">Lv. {entry.level}</span>
                    <span className="cozy-gold-cell" role="cell">✦ {entry.goldEarned.toLocaleString()}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {screen === 'settings' && (
          <div className="cozy-menu-body">
            <div className="cozy-screen-head">
              <h2>Settings</h2>
              <p>Preferences save automatically across sessions.</p>
            </div>

            <section className="cozy-settings-card">
              <h3>Audio</h3>
              <label className="cozy-slider-row">
                <div><span>Background music</span><strong>{audio.music}%</strong></div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={audio.music}
                  onChange={e => setAudio({ music: Number(e.target.value) })}
                />
              </label>
              <label className="cozy-slider-row">
                <div><span>Sound effects</span><strong>{audio.sfx}%</strong></div>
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
                <div><span>Ambient sounds</span><strong>{audio.ambient}%</strong></div>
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
              <h3>Avatar</h3>
              <div className="cozy-avatar-row">
                <UiImage className="cozy-settings-avatar" src={avatarSrc(avatarId)} alt={playerName} />
                <div className="cozy-avatar-row-copy">
                  <strong>Your character</strong>
                  <small>Customise your name and appearance</small>
                </div>
                <UiButton
                  variant="secondary"
                  className="cozy-btn-secondary"
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={() => { playSfx('menuSelect'); setAvatarPickerOpen(v => !v) }}
                >
                  {avatarPickerOpen ? 'Done' : 'Customise'}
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

            <section className="cozy-settings-card is-danger">
              <h3>Game data</h3>
              {!deleteConfirmOpen ? (
                <div className="cozy-danger-row">
                  <div>
                    <strong>Delete game history</strong>
                    <small>Reset level, gold, inventory, upgrades, and garden timers on this device.</small>
                  </div>
                  <UiButton
                    variant="tertiary"
                    className="cozy-btn-danger"
                    onMouseEnter={() => playSfx('menuHover')}
                    onClick={() => { playSfx('menuBack'); setDeleteConfirmOpen(true) }}
                  >
                    Delete game history
                  </UiButton>
                </div>
              ) : (
                <div className="cozy-danger-confirm">
                  <p><strong>Are you sure?</strong> This action is irreversible and clears all local café progress.</p>
                  <div className="cozy-danger-actions">
                    <UiButton
                      variant="secondary"
                      className="cozy-btn-secondary"
                      onClick={() => { playSfx('menuBack'); setDeleteConfirmOpen(false) }}
                    >
                      Cancel
                    </UiButton>
                    <UiButton
                      variant="tertiary"
                      className="cozy-btn-danger"
                      onClick={() => {
                        playSfx('menuClose')
                        resetAllGameData()
                        setDeleteConfirmOpen(false)
                      }}
                    >
                      Yes, delete everything
                    </UiButton>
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
                <small className="cozy-sync-status">
                  {!isSupabaseConfigured()
                    ? '💾 Saved locally on this device (restart dev server to load .env)'
                    : syncState === 'syncing'
                      ? '☁️ Syncing to cloud…'
                      : syncState === 'error'
                        ? `⚠️ Cloud sync error: ${syncError ?? 'Check connection'}`
                        : lastSyncedAt
                          ? `☁️ Autosave (5s) · Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                          : '☁️ Autosave (5s) · Connecting…'}
                </small>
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
                  }}
                >
                  Save name
                </UiButton>
              </div>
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
                {syncMessage && <span className="cozy-sync-msg">{syncMessage}</span>}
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
          </div>
        )}
      </div>
    </div>
  )
}
