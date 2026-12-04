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

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

type MenuNavItem = {
  id: MenuScreen | 'contact' | 'resume'
  title: string
  subtitle: string
  icon: string
  group: 'primary' | 'utility'
}

const MAIN_NAV: MenuNavItem[] = [
  { id: 'resume', title: 'Resume', subtitle: 'Continue your café journey', icon: '▶', group: 'primary' },
  { id: 'upgrades', title: 'Café upgrades', subtitle: 'Make your café your own', icon: '🍵', group: 'primary' },
  { id: 'levels', title: 'Level journey', subtitle: 'Choose your next chapter', icon: '📖', group: 'primary' },
  { id: 'settings', title: 'Settings', subtitle: 'Personalise your experience', icon: '⚙', group: 'primary' },
  { id: 'inventory', title: 'Inventory', subtitle: 'Manage your ingredients', icon: '🧺', group: 'utility' },
  { id: 'leaderboard', title: 'Leaderboard', subtitle: 'See how other players are doing', icon: '🏆', group: 'utility' },
  { id: 'account', title: 'Account', subtitle: 'Manage and sync your progress', icon: '☁', group: 'utility' },
  { id: 'contact', title: 'Contact us', subtitle: 'Get help or share feedback', icon: '✉', group: 'utility' },
]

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
            <button
              type="button"
              className="cozy-back-btn"
              onMouseEnter={() => playSfx('menuHover')}
              onClick={handleBack}
            >
              ← Menu
            </button>
          ) : (
            <div className="cozy-menu-main-label">
              <span aria-hidden="true">🍵</span>
              <strong>Main Menu</strong>
            </div>
          )}

          <button
            type="button"
            className="cozy-close-btn"
            aria-label="Resume game"
            onMouseEnter={() => playSfx('menuHover')}
            onClick={handleClose}
          >
            ✕
          </button>
        </header>

        {/* MAIN MENU */}
        {screen === 'main' && (
          <div className="cozy-menu-body">
            <div className="cozy-menu-title">
              <span className="cozy-menu-mark" aria-hidden="true">🍃</span>
              <h1><span>Cozy</span><span>Matcha</span><span>Café</span></h1>
              <p>Take a little break.</p>
            </div>

            <nav className="cozy-main-nav" aria-label="Main menu navigation">
              <div className="cozy-primary-nav">
                {MAIN_NAV.filter(item => item.group === 'primary').map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={`cozy-nav-card is-${item.group}${item.id === 'resume' ? ' is-featured' : ''}`}
                    onMouseEnter={() => playSfx('menuHover')}
                    onClick={() => handleNavClick(item)}
                  >
                    <span className="cozy-nav-ico" aria-hidden="true">{item.icon}</span>
                    <span className="cozy-nav-text">
                      <strong>{item.title}</strong>
                      <small>{item.subtitle}</small>
                    </span>
                    <span className="cozy-nav-arrow" aria-hidden="true">
                      {item.id === 'contact' ? '↗' : item.id === 'resume' ? '' : '›'}
                    </span>
                  </button>
                ))}
              </div>
              <div className="cozy-utility-nav">
                {MAIN_NAV.filter(item => item.group === 'utility').map(item => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.title}
                    className={`cozy-nav-card is-${item.group}`}
                    onMouseEnter={() => playSfx('menuHover')}
                    onClick={() => handleNavClick(item)}
                  >
                    <span className="cozy-nav-ico" aria-hidden="true">{item.icon}</span>
                    <span className="cozy-nav-text">
                      <strong>{item.title}</strong>
                      <small>{item.subtitle}</small>
                    </span>
                    <span className="cozy-nav-arrow" aria-hidden="true">
                      {item.id === 'contact' ? '↗' : '›'}
                    </span>
                  </button>
                ))}
              </div>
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
                  <button
                    key={lvl.level}
                    type="button"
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
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* INVENTORY */}
        {screen === 'inventory' && (
          <div className="cozy-menu-body">
            <div className="cozy-screen-head">
              <h2>Your inventory</h2>
              <p>Automatically updated from grocery runs, garden harvests, and drinks served at the counter.</p>
            </div>

            <div className="cozy-inventory-grid">
              {INVENTORY_CATALOG.map(item => {
                const qty = pantry[item.id] ?? 0
                const stock = getStockInfo(qty)
                return (
                  <article
                    key={item.id}
                    className={`cozy-inv-card is-${stock.level}`}
                    onMouseEnter={() => playSfx('menuHover')}
                  >
                    <div className="cozy-inv-art" style={{ background: `radial-gradient(circle at 35% 30%, #fffdf8, ${item.color}38)` }}>
                      <span aria-hidden="true">{item.icon}</span>
                    </div>
                    <div className="cozy-inv-info">
                      <strong>{item.name}</strong>
                      <span className="cozy-inv-qty">{qty} in stock</span>
                      <div
                        className="cozy-stock-track"
                        role="progressbar"
                        aria-label={`${item.name} stock`}
                        aria-valuemin={0}
                        aria-valuemax={20}
                        aria-valuenow={Math.min(20, qty)}
                      >
                        <span className={`cozy-stock-fill is-${stock.level}`} style={{ width: `${stock.percent}%` }} />
                      </div>
                      <small className={`cozy-stock-label is-${stock.level}`}>{stock.label}</small>
                    </div>
                  </article>
                )
              })}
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
              <button
                type="button"
                role="tab"
                aria-selected={upgradeTab === 'size'}
                className={upgradeTab === 'size' ? 'is-active' : ''}
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => { playSfx('menuSelect'); setUpgradeTab('size') }}
              >
                Café size
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={upgradeTab === 'personalisation'}
                className={upgradeTab === 'personalisation' ? 'is-active' : ''}
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => { playSfx('menuSelect'); setUpgradeTab('personalisation') }}
              >
                Café personalisation
              </button>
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
                        <button
                          type="button"
                          className={`cozy-upg-btn${equipped ? ' is-equipped' : owned ? ' is-owned' : ''}`}
                          disabled={!owned && !canAfford}
                          onClick={() => handleUpgradeAction(upg.id)}
                        >
                          {equipped ? 'Equipped ✓' : owned ? 'Equip' : 'Purchase'}
                        </button>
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
                                <button
                                  type="button"
                                  className={`cozy-upg-btn${equipped ? ' is-equipped' : owned ? ' is-owned' : ''}`}
                                  disabled={!owned && !canAfford}
                                  onClick={() => handleUpgradeAction(upg.id)}
                                >
                                  {equipped ? 'Equipped ✓' : owned ? 'Equip' : 'Purchase'}
                                </button>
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
              <button
                type="button"
                role="tab"
                aria-selected={leaderPeriod === '24h'}
                className={leaderPeriod === '24h' ? 'is-active' : ''}
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => { playSfx('menuSelect'); setLeaderPeriod('24h') }}
              >
                Last 24 hours
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={leaderPeriod === '7d'}
                className={leaderPeriod === '7d' ? 'is-active' : ''}
                onMouseEnter={() => playSfx('menuHover')}
                onClick={() => { playSfx('menuSelect'); setLeaderPeriod('7d') }}
              >
                Last 7 days
              </button>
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
                      <img src={avatarSrc(entry.avatarId)} alt="" />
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
                <img className="cozy-settings-avatar" src={avatarSrc(avatarId)} alt={playerName} />
                <div className="cozy-avatar-row-copy">
                  <strong>Your character</strong>
                  <small>Customise your name and appearance</small>
                </div>
                <button
                  type="button"
                  className="cozy-btn-secondary"
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={() => { playSfx('menuSelect'); setAvatarPickerOpen(v => !v) }}
                >
                  {avatarPickerOpen ? 'Done' : 'Customise'}
                </button>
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
                      <button
                        type="button"
                        className="cozy-btn-secondary"
                        onClick={() => {
                          playSfx('menuSelect')
                          updateProfile({ playerName: nameDraft })
                        }}
                      >
                        Save
                      </button>
                    </div>
                  </label>
                  <div className="cozy-avatar-grid">
                    {AVATARS.map(av => (
                      <button
                        key={av.id}
                        type="button"
                        className={`cozy-avatar-choice${avatarId === av.id ? ' is-selected' : ''}`}
                        onMouseEnter={() => playSfx('menuHover')}
                        onClick={() => {
                          playSfx('menuSelect')
                          updateProfile({ avatarId: av.id })
                        }}
                      >
                        <img src={av.src} alt={av.label} loading="lazy" />
                      </button>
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
                  <button
                    type="button"
                    className="cozy-btn-danger"
                    onMouseEnter={() => playSfx('menuHover')}
                    onClick={() => { playSfx('menuBack'); setDeleteConfirmOpen(true) }}
                  >
                    Delete game history
                  </button>
                </div>
              ) : (
                <div className="cozy-danger-confirm">
                  <p><strong>Are you sure?</strong> This action is irreversible and clears all local café progress.</p>
                  <div className="cozy-danger-actions">
                    <button
                      type="button"
                      className="cozy-btn-secondary"
                      onClick={() => { playSfx('menuBack'); setDeleteConfirmOpen(false) }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="cozy-btn-danger"
                      onClick={() => {
                        playSfx('menuClose')
                        resetAllGameData()
                        setDeleteConfirmOpen(false)
                      }}
                    >
                      Yes, delete everything
                    </button>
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
              <img src={avatarSrc(avatarId)} alt={playerName} />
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

            <section className="cozy-settings-card">
              <h3>Your café recovery code</h3>
              <p className="cozy-muted-note">
                Keep this code somewhere safe. Use it on another device to restore your café, pantry, garden, upgrades, and preferences.
              </p>
              <div className="cozy-code-box">
                <code>{recoveryCode}</code>
                <button
                  type="button"
                  className="cozy-btn-secondary"
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={handleCopyCode}
                >
                  {copiedCode ? '✓ Copied' : 'Copy'}
                </button>
              </div>
              <div className="cozy-sync-actions">
                <button
                  type="button"
                  className="cozy-btn-secondary"
                  disabled={syncing}
                  onMouseEnter={() => playSfx('menuHover')}
                  onClick={handleManualSync}
                >
                  {syncing ? 'Syncing…' : '☁️ Sync progress now'}
                </button>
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
                <button
                  type="submit"
                  className="cozy-btn-primary"
                  disabled={restoreFeedback.kind === 'loading'}
                  onMouseEnter={() => playSfx('menuHover')}
                >
                  {restoreFeedback.kind === 'loading' ? 'Restoring…' : 'Restore progress'}
                </button>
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
