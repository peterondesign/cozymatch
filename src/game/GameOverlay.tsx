import { useEffect, useRef } from 'react'
import { cafeAudio } from '../cafe/audio'
import { isNight, saveNight } from '../sceneLifecycle'
import { playSfx, setSfxVolume } from '../sfx'
import { startCozyAudio, updateCozyAudioLevels } from './ambientAudio'
import { sceneFromPath } from './gameData'
import { useGameStore } from './gameStore'
import { OnboardingModal } from './OnboardingModal'
import { PauseMenu } from './PauseMenu'
import { isSupabaseConfigured, syncSaveToCloud } from './supabaseSync'
import './menu.css'

const AUTOSAVE_INTERVAL_MS = 5000

/**
 * Global game controller mounted once at the root in main.tsx.
 * Handles Escape key pause toggle, audio volume sync, in-game clock,
 * scene visit objective tracking, debounced cloud sync, onboarding, and pause menu.
 */
export function GameOverlay() {
  const onboarded = useGameStore(s => s.onboarded)
  const menuOpen = useGameStore(s => s.menuOpen)
  const activeMenuScreen = useGameStore(s => s.activeMenuScreen)
  const audio = useGameStore(s => s.audio)
  const levelUpToast = useGameStore(s => s.levelUpToast)
  const recoveryCode = useGameStore(s => s.recoveryCode)

  const toggleMenu = useGameStore(s => s.toggleMenu)
  const setActiveMenuScreen = useGameStore(s => s.setActiveMenuScreen)
  const setCurrentScene = useGameStore(s => s.setCurrentScene)
  const recordEvent = useGameStore(s => s.recordEvent)
  const tickClock = useGameStore(s => s.tickClock)
  const clearLevelUpToast = useGameStore(s => s.clearLevelUpToast)
  const markSynced = useGameStore(s => s.markSynced)
  const setSyncStatus = useGameStore(s => s.setSyncStatus)

  const syncInFlightRef = useRef(false)

  // Track current scene & fire visit objective events
  useEffect(() => {
    const scene = sceneFromPath(window.location.pathname)
    setCurrentScene(scene)
    if (scene === 'grocer') recordEvent('visit_grocer', 1)
    if (scene === 'garden') recordEvent('visit_garden', 1)
  }, [setCurrentScene, recordEvent])

  // Sync SFX & Café audio volume immediately when settings change
  useEffect(() => {
    const sfxLevel = audio.sfx / 100
    setSfxVolume(sfxLevel)
    cafeAudio.volume = sfxLevel
    updateCozyAudioLevels(audio.music, audio.ambient)
  }, [audio.sfx, audio.music, audio.ambient])

  // Unlock subtle procedural BGM + Ambient loop on first user gesture
  useEffect(() => {
    const unlock = () => {
      const { music, ambient } = useGameStore.getState().audio
      startCozyAudio(music, ambient)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  // In-game clock moves 40x faster than real time (40 game minutes per real minute = 40/60 game min per sec)
  // and smoothly drives the global day/night transition around dusk (18:30) and dawn (06:30).
  useEffect(() => {
    if (!onboarded || menuOpen) return
    const id = window.setInterval(() => {
      if (document.hidden) return
      tickClock(40 / 60)
      const mins = useGameStore.getState().inGameMinutes
      const shouldBeNight = mins >= 18 * 60 + 30 || mins < 6 * 60 + 30
      if (shouldBeNight !== isNight()) saveNight(shouldBeNight)
    }, 1000)
    return () => window.clearInterval(id)
  }, [onboarded, menuOpen, tickClock])

  // Escape key toggles pause menu (or navigates back to main menu from a sub-screen)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return
      if (!onboarded) return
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
  }, [onboarded, menuOpen, activeMenuScreen, toggleMenu, setActiveMenuScreen])

  // Auto-dismiss level-up celebration toast
  useEffect(() => {
    if (!levelUpToast) return
    playSfx('levelUp')
    const id = window.setTimeout(clearLevelUpToast, 4200)
    return () => window.clearTimeout(id)
  }, [levelUpToast, clearLevelUpToast])

  // Cloud autosave every 5 seconds (plus immediate sync on load & page hide)
  useEffect(() => {
    if (!onboarded || !isSupabaseConfigured()) return

    const runSync = async (keepalive = false) => {
      if (syncInFlightRef.current && !keepalive) return
      syncInFlightRef.current = true
      if (!keepalive) setSyncStatus('syncing')
      const snap = useGameStore.getState().exportSnapshot()
      const res = await syncSaveToCloud(recoveryCode, snap, { keepalive })
      syncInFlightRef.current = false
      if (res.ok) {
        markSynced()
      } else if (!keepalive) {
        setSyncStatus('error', res.error)
      }
    }

    // Immediate initial sync so the account is backed up right away
    void runSync()

    // Autosave every 5 seconds while tab is active
    const intervalId = window.setInterval(() => {
      if (!document.hidden) void runSync()
    }, AUTOSAVE_INTERVAL_MS)

    const onVisibility = () => {
      if (document.hidden) void runSync(true)
    }
    const onPageHide = () => {
      void runSync(true)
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
      <PauseMenu />
      {levelUpToast && (
        <div className="cozy-levelup-toast" role="status" aria-live="polite">
          <span className="cozy-levelup-ico" aria-hidden="true">🎉</span>
          <div>
            <strong>Level {levelUpToast.level} Complete!</strong>
            <small>Earned ✦ +{levelUpToast.rewardGold} gold bonus</small>
          </div>
        </div>
      )}
    </>
  )
}
