import { useEffect, useRef } from 'react'
import { cafeAudio } from '../cafe/audio'
import { isNight, saveNight } from '../sceneLifecycle'
import { playSfx, setSfxVolume, unlockSfxAudio } from '../sfx'
import { resumeCozyAudioIfActive, startCozyAudio, suspendCozyAudio, updateCozyAudioLevels } from './ambientAudio'
import { sceneFromPath } from './gameData'
import { applySyncResponse, useGameStore } from './gameStore'
import { OnboardingModal, RecoveryCodeModal } from './OnboardingModal'
import { PauseMenu } from './PauseMenu'
import { isSupabaseConfigured, playerHasPro, syncSaveToCloud } from './supabaseSync'
import { isIosNative, proStore } from '../native/iosBridge'
import './menu.css'
import { GeneralToastViewport } from './GeneralToast'
import { CoinFlight } from './CoinFlight'
import { TallyContactModal } from './TallyContactModal'
import { initCrazyGames, notifyCrazyGamesHappyTime, setCrazyGamesGameplay } from '../crazyGames'
import { useTranslation } from '../i18n'

const AUTOSAVE_INTERVAL_MS = 5000

/**
 * Global game controller mounted once at the root in main.tsx.
 * Handles Escape key pause toggle, audio volume sync, in-game clock,
 * scene visit objective tracking, debounced cloud sync, onboarding, and pause menu.
 */
export function GameOverlay() {
  const { t } = useTranslation()
  const onboarded = useGameStore(s => s.onboarded)
  const menuOpen = useGameStore(s => s.menuOpen)
  const activeMenuScreen = useGameStore(s => s.activeMenuScreen)
  const audio = useGameStore(s => s.audio)
  const levelUpToast = useGameStore(s => s.levelUpToast)
  const recoveryCode = useGameStore(s => s.recoveryCode)
  const recoveryCodeModalSeen = useGameStore(s => s.recoveryCodeModalSeen)
  const recoveryCodeModalPending = useGameStore(s => s.recoveryCodeModalPending)
  const showRecoveryCodeModal = onboarded && recoveryCodeModalPending && !recoveryCodeModalSeen

  const toggleMenu = useGameStore(s => s.toggleMenu)
  const setActiveMenuScreen = useGameStore(s => s.setActiveMenuScreen)
  const setCurrentScene = useGameStore(s => s.setCurrentScene)
  const recordEvent = useGameStore(s => s.recordEvent)
  const tickClock = useGameStore(s => s.tickClock)
  const clearLevelUpToast = useGameStore(s => s.clearLevelUpToast)
  const markRecoveryCodeModalSeen = useGameStore(s => s.markRecoveryCodeModalSeen)
  const markSynced = useGameStore(s => s.markSynced)
  const setSyncStatus = useGameStore(s => s.setSyncStatus)

  const syncInFlightRef = useRef(false)
  const lastSyncSigRef = useRef('')

  useEffect(() => {
    if (!onboarded) return
    let cancelled = false
    const refresh = async () => {
      if (document.hidden) return
      try {
        const owned = (isIosNative() && (await proStore.ownership()).owned === true)
          || (isSupabaseConfigured() && await playerHasPro(recoveryCode))
        if (!cancelled) useGameStore.setState({ isPro: owned })
      } catch (error) {
        console.warn('Could not refresh PRO ownership', error)
      }
    }
    void refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('cozy-pro-changed', refresh)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('cozy-pro-changed', refresh)
    }
  }, [onboarded, recoveryCode])

  // CrazyGames lifecycle is isolated from iOS native builds and is a no-op elsewhere.
  useEffect(() => {
    let cancelled = false
    void initCrazyGames().then(() => {
      if (cancelled) return
      setCrazyGamesGameplay(onboarded && !menuOpen && !showRecoveryCodeModal && !document.hidden)
    })

    const onVisibility = () => {
      setCrazyGamesGameplay(onboarded && !menuOpen && !showRecoveryCodeModal && !document.hidden)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [onboarded, menuOpen, showRecoveryCodeModal])

  // Track current scene & fire visit objective events (including SPA route transitions)
  useEffect(() => {
    const syncScene = () => {
      const scene = sceneFromPath(window.location.pathname)
      setCurrentScene(scene)
      if (scene === 'grocer') recordEvent('visit_grocer', 1)
      if (scene === 'garden') recordEvent('visit_garden', 1)
    }
    syncScene()
    window.addEventListener('popstate', syncScene)
    return () => window.removeEventListener('popstate', syncScene)
  }, [setCurrentScene, recordEvent])

  // Sync SFX & Café audio volume immediately when settings change
  useEffect(() => {
    const sfxLevel = audio.sfx / 100
    setSfxVolume(sfxLevel)
    cafeAudio.volume = sfxLevel
    updateCozyAudioLevels(audio.music, audio.ambient)
  }, [audio.sfx, audio.music, audio.ambient])

  // Unlock subtle procedural BGM + Ambient loop on first user gesture (iOS Safari + Android Chrome)
  useEffect(() => {
    const unlock = () => {
      const { music, ambient } = useGameStore.getState().audio
      unlockSfxAudio()
      startCozyAudio(music, ambient)
      resumeCozyAudioIfActive()
    }
    const onVisibility = () => {
      if (document.hidden) suspendCozyAudio()
      else resumeCozyAudioIfActive()
    }
    window.addEventListener('touchstart', unlock, { passive: true })
    window.addEventListener('touchend', unlock, { passive: true })
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('click', unlock, { passive: true })
    window.addEventListener('keydown', unlock)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('touchstart', unlock)
      window.removeEventListener('touchend', unlock)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('click', unlock)
      window.removeEventListener('keydown', unlock)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  // In-game clock moves 50x faster than real time (25% faster than 40x)
  // and smoothly drives the global day/night transition around sunset (19:00) and sunrise (06:30).
  useEffect(() => {
    if (!onboarded || menuOpen) return
    const id = window.setInterval(() => {
      if (document.hidden) return
      tickClock(50 / 60)
      const mins = useGameStore.getState().inGameMinutes
      const shouldBeNight = mins >= 19 * 60 || mins < 6 * 60 + 30
      if (shouldBeNight !== isNight()) saveNight(shouldBeNight)
    }, 1000)
    return () => window.clearInterval(id)
  }, [onboarded, menuOpen, tickClock])

  // Escape key toggles pause menu (or navigates back to main menu from a sub-screen)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return
      if (!onboarded || showRecoveryCodeModal) return
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) {
        ;(e.target as HTMLElement).blur()
        return
      }
      e.preventDefault()
      if (menuOpen && activeMenuScreen !== 'main') {
        playSfx('menuBack')
        setActiveMenuScreen('main')
        return
      }
      playSfx(menuOpen ? 'menuClose' : 'menuOpen')
      toggleMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onboarded, showRecoveryCodeModal, menuOpen, activeMenuScreen, toggleMenu, setActiveMenuScreen])

  // Auto-dismiss level-up celebration toast
  useEffect(() => {
    if (!levelUpToast) return
    playSfx('levelUp')
    notifyCrazyGamesHappyTime()
    const id = window.setTimeout(clearLevelUpToast, 4200)
    return () => window.clearTimeout(id)
  }, [levelUpToast, clearLevelUpToast])

  // Cloud autosave: sync on mount, whenever state changes, every 5s when dirty, and on page hide
  useEffect(() => {
    if (!onboarded || !isSupabaseConfigured()) return

    const runSync = async (keepalive = false, force = false) => {
      if (syncInFlightRef.current && !keepalive) return
      const snap = useGameStore.getState().exportSnapshot()
      const sig = JSON.stringify(snap)
      if (!force && sig === lastSyncSigRef.current) return
      syncInFlightRef.current = true
      if (!keepalive) setSyncStatus('syncing')
      const res = await syncSaveToCloud(recoveryCode, snap, { keepalive })
      syncInFlightRef.current = false
      if (res.ok) {
        if (res.snapshot) {
          if (applySyncResponse(recoveryCode, snap, res.snapshot)) {
            lastSyncSigRef.current = JSON.stringify(useGameStore.getState().exportSnapshot())
          }
        } else if (useGameStore.getState().recoveryCode === recoveryCode) {
          lastSyncSigRef.current = sig
          markSynced()
        }
      } else if (!keepalive) {
        setSyncStatus('error', res.error)
      }
    }

    // Immediate initial sync so the account is backed up right away
    void runSync(false, true)

    // Autosave every 5 seconds while tab is active (only posts when state changed)
    const intervalId = window.setInterval(() => {
      if (!document.hidden) void runSync(false, true)
    }, AUTOSAVE_INTERVAL_MS)

    const onVisibility = () => {
      if (document.hidden) void runSync(true, false)
    }
    const onPageHide = () => {
      void runSync(true, false)
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [onboarded, recoveryCode, markSynced, setSyncStatus])

  return (
    <>
      {!onboarded && <OnboardingModal />}
      {showRecoveryCodeModal && (
        <RecoveryCodeModal
          recoveryCode={recoveryCode}
          onClose={markRecoveryCodeModalSeen}
        />
      )}
      <PauseMenu />
      <TallyContactModal />
      <GeneralToastViewport />
      <CoinFlight />
      {levelUpToast && (
        <div className="cozy-levelup-toast" role="status" aria-live="polite">
          <span className="cozy-levelup-ico" aria-hidden="true">🎉</span>
          <div>
            <strong>{levelUpToast.level === 15 ? t('hud.allLevelsCompleteToast') : t('hud.levelCompleteToast', { level: levelUpToast.level })}</strong>
            <small>{t('hud.earnedGoldBonus', { amount: levelUpToast.rewardGold })}</small>
          </div>
        </div>
      )}
    </>
  )
}
