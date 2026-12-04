import { useCallback, useEffect, useRef, useState } from 'react'
import { emptyMovement } from './Hud'
import { SceneHud } from './SceneHud'
import { SceneDevPanel } from './SceneDevPanel'
import { ParkDialogueModal } from './levels/LevelBadge'
import { getLevel } from './levels/levelCatalog'
import { useProgressionStore } from './levels/progressionStore'
import { ParkV2Scene, type ParkV2Controls } from './park/ParkV2Scene'
import { IDLE_CONTEXT, type ParkContext, type PortalId } from './park/parkV2Sim'
import { useGrocerStore } from './store'
import { useGameStore } from './game/gameStore'
import { isNight, saveNight } from './sceneLifecycle'
import { playSfx } from './sfx'

const keyMap: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
  a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
}
const overlayModes = ['off', 'half', 'full'] as const

export function Park() {
  const restockShelves = useGrocerStore(state => state.restockShelves)
  const coins = useGrocerStore(state => state.coins)
  const movement = useRef(emptyMovement())
  const controls = useRef<ParkV2Controls | null>(null)
  const [context, setContext] = useState<ParkContext>(IDLE_CONTEXT)
  const canWaveRef = useRef(false)
  canWaveRef.current = context.canWave
  const [notice, setNotice] = useState<string | null>(null)
  const noticeTimer = useRef(0)
  const [night, setNight] = useState(isNight)
  useEffect(() => { saveNight(night) }, [night])
  useEffect(() => {
    const sync = () => setNight(isNight())
    window.addEventListener('cozy-theme-change', sync)
    return () => window.removeEventListener('cozy-theme-change', sync)
  }, [])
  const [overlay, setOverlay] = useState<(typeof overlayModes)[number]>('off')
  const [dialogueOpen, setDialogueOpen] = useState(false)
  useEffect(() => { restockShelves() }, [restockShelves])
  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

  const say = useCallback((message: string) => {
    setNotice(message)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200)
  }, [])

  const enterPortal = useCallback((id: PortalId) => {
    playSfx('portalEnter')
    if (id === 'grocer') {
      const lvl = getLevel(useProgressionStore.getState().currentLevel)
      if (lvl.grocerLocked) {
        say('The Corner Grocer is closed for the holiday! Use your garden & pantry.')
        return
      }
      window.location.assign('/grocer')
    } else if (id === 'tea') window.location.assign('/cafe')
    else if (id === 'garden') window.location.assign('/garden')
    else say('Fresh matcha leaves & herbs are thriving in the garden!')
  }, [say])

  useEffect(() => {
    const set = (event: KeyboardEvent, value: boolean) => {
      const key = event.key.toLowerCase()
      const direction = keyMap[key]
      if (!value && direction) { movement.current[direction] = false; return }
      const gameState = useGameStore.getState()
      if (gameState.menuOpen || !gameState.onboarded) {
        Object.assign(movement.current, emptyMovement())
        return
      }
      if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, button, summary, [contenteditable="true"], .scene-dev') || event.metaKey || event.ctrlKey || event.altKey) return
      if (direction) { event.preventDefault(); movement.current[direction] = value; return }
      if (!value || event.repeat) return
      if (key === 'e' || key === ' ') { event.preventDefault(); controls.current?.interact() }
      if (key === 'f') { controls.current?.wave(); if (canWaveRef.current) setDialogueOpen(true) }
      if (import.meta.env.DEV && key === 'n') setNight(n => !n)
    }
    const down = (e: KeyboardEvent) => set(e, true)
    const up = (e: KeyboardEvent) => set(e, false)
    const reset = () => { Object.assign(movement.current, emptyMovement()) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', reset)
    }
  }, [])

  return <main className={`park${night ? ' park-night' : ''}`}>
    <div className="park-scene">
      <ParkV2Scene night={night} movement={movement} controls={controls} onContext={setContext} onPortal={enterPortal} />
    </div>
    {overlay !== 'off' && <img className={`park-reference park-reference-${overlay}`} src="/assets/reference/park.webp" alt="" aria-hidden="true" />}
    <SceneHud scene="park" coins={coins} notice={notice} movement={movement}>
      <div className="park-actions">
        {context.canWave && <button onClick={() => { playSfx('wave'); controls.current?.wave(); setDialogueOpen(true) }}><kbd>F</kbd> 👋 Wave & Chat</button>}
        {context.action && <button className="park-action-main" onClick={() => { playSfx(context.action === 'sit' ? 'sitBench' : context.action === 'stand' ? 'standUp' : 'uiClick'); controls.current?.interact() }}><kbd>E</kbd> {context.label}</button>}
      </div>
      <div className="movement-hint"><kbd>WASD</kbd> Move · <kbd>E</kbd> Interact / Sit · <kbd>F</kbd> Wave</div>
    </SceneHud>
    <ParkDialogueModal open={dialogueOpen} onClose={() => setDialogueOpen(false)} />
    <SceneDevPanel scene="park">
      <button onClick={() => setOverlay(mode => overlayModes[(overlayModes.indexOf(mode) + 1) % overlayModes.length])}>Reference: {overlay}</button>
    </SceneDevPanel>
  </main>
}
